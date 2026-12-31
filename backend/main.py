import io, time, zipfile, httpx, logging
from collections import Counter
from pathlib import Path
from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    Form,
    UploadFile,
    BackgroundTasks,
    Request,
)
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from models import DB, Base, engine, Repo, Run, Source, Symbol, Dependency
from auth import current, db, router
from oauth import router as oauth_router
from insights import router as insights_router
from analyze import github, github_slug, extract, parse, LIMIT

app = FastAPI(title="ArchLens")
app.include_router(router)
app.include_router(oauth_router)
app.include_router(insights_router)


@app.middleware("http")
async def guard(request: Request, call_next):
    if (
        request.method not in ("GET", "HEAD")
        and request.headers.get("x-archlens") != "1"
    ):
        return JSONResponse({"detail": "Missing X-ArchLens header"}, 403)
    return await call_next(request)


def analyze(rid, data=None):
    with DB() as s:
        r = s.get(Run, rid)
        if not r:
            return
        repo = s.get(Repo, r.repo)

        def stage(label, n):
            s.refresh(r)
            if r.status == "Cancelled":
                raise InterruptedError
            r.status = label
            r.progress = n
            s.commit()

        try:
            if repo.url:
                stage("Fetching repository", 5)
                data = github(repo.url, repo.branch)
            if data:
                stage("Extracting files", 15)
                paths, skip = extract(data, bool(repo.url))
            else:
                last = (
                    s.query(Run)
                    .filter_by(repo=r.repo, status="Complete")
                    .order_by(Run.id.desc())
                    .first()
                )
                if not last:
                    raise ValueError("Upload a fresh ZIP to retry")
                paths = {
                    x.path: x.data["code"]
                    for x in s.query(Source).filter_by(run=last.id)
                }
                skip = last.stats["skipped"]
            stage("Detecting languages", 25)
            files = []
            for i, (path, code) in enumerate(paths.items()):
                if i % 20 == 0:
                    stage("Parsing source and imports", 30 + int(50 * i / len(paths)))
                    r.detail = f"{i} / {len(paths)} files"
                files.append(parse(path, code, paths, **repo.options))
            stage("Constructing graph", 85)
            counts = Counter(x["kind"] for f in files for x in f["symbols"])
            stats = dict(
                files=len(files),
                lines=sum(f["lines"] for f in files),
                dependencies=sum(len(f["links"]) for f in files),
                classes=counts["Class"],
                functions=counts["Function"],
                languages=dict(Counter(f["language"] for f in files)),
                skipped=skip,
            )
            stage("Saving analysis", 94)
            for f in files:
                syms = f.pop("symbols")
                links = f.pop("links")
                src = Source(run=rid, path=f["path"], data=f)
                s.add(src)
                s.flush()
                s.add_all(
                    [Symbol(source=src.id, data=x) for x in syms]
                    + [Dependency(source=src.id, target=t) for t in links]
                )
            s.refresh(r)
            if r.status == "Cancelled":
                return
            r.stats = stats
            r.progress = 100
            r.detail = ""
            r.status = "Complete"
        except InterruptedError:
            return
        except Exception as e:
            s.rollback()
            r = s.get(Run, rid)
            if not r:
                return
            r.status = "Failed"
            r.detail = (
                str(e)
                if type(e) == ValueError
                else "Could not read ZIP or fetch public branch"
            )
            logging.exception("Analysis failed")
        r.ended = time.time()
        s.commit()


def owned(s, u, id):
    repo = s.query(Repo).filter_by(owner=u.id, id=id).first()
    if not repo:
        raise HTTPException(404, "Repository unavailable")
    return repo


@app.get("/api/github")
def metadata(url: str, u=Depends(current)):
    try:
        return github(url)
    except (ValueError, httpx.HTTPError):
        raise HTTPException(400, "Check the public GitHub URL or API rate limit")


def queue(s, repo, bg, data=None):
    r = Run(repo=repo.id)
    s.add(r)
    s.commit()
    bg.add_task(analyze, r.id, data)
    return r.id


@app.post("/api/repos")
def create(
    bg: BackgroundTasks,
    name: str = Form(..., max_length=120),
    branch: str = Form("ZIP"),
    url: str = Form(""),
    description: str = Form(""),
    symbols: bool = Form(True),
    links: bool = Form(True),
    file: UploadFile | None = None,
    u=Depends(current),
    s=Depends(db),
):
    name, url, branch = name.strip(), url.strip(), branch.strip()
    if not name:
        raise HTTPException(400, "Enter a repository name")
    if bool(url) == (file is not None):
        raise HTTPException(400, "Choose either a GitHub repository or a ZIP")
    data = None
    if file is not None:
        branch = "ZIP"
        data = file.file.read(LIMIT + 1)
        if len(data) > LIMIT or not zipfile.is_zipfile(io.BytesIO(data)):
            raise HTTPException(400, "Upload a valid ZIP up to 12 MiB")
    else:
        try:
            github_slug(url, branch)
        except ValueError as exc:
            raise HTTPException(400, str(exc)) from exc
    repo = Repo(
        owner=u.id,
        name=name,
        branch=branch,
        url=url,
        description=description,
        options=dict(symbols=symbols, links=links),
    )
    s.add(repo)
    s.flush()
    return queue(s, repo, bg, data)


@app.post("/api/repos/{id}")
def repeat(id: int, bg: BackgroundTasks, u=Depends(current), s=Depends(db)):
    return queue(s, owned(s, u, id), bg)


@app.delete("/api/repos/{id}")
def remove(id: int, u=Depends(current), s=Depends(db)):
    s.delete(owned(s, u, id))
    s.commit()


@app.get("/api/runs")
def history(u=Depends(current), s=Depends(db)):
    return [
        dict(
            id=r.id,
            repo=p.id,
            name=p.name,
            branch=p.branch,
            url=p.url,
            description=p.description,
            status=r.status,
            stats=r.stats,
            started=r.started,
            ended=r.ended,
            progress=r.progress,
            detail=r.detail,
        )
        for r, p in s.query(Run, Repo)
        .join(Repo)
        .filter(Repo.owner == u.id)
        .order_by(Run.id.desc())
    ]


@app.post("/api/cancel/{id}")
def cancel(id: int, u=Depends(current), s=Depends(db)):
    r = s.get(Run, id)
    if not r:
        raise HTTPException(404)
    owned(s, u, r.repo)
    if not r.ended:
        r.status = "Cancelled"
        r.ended = time.time()
        s.commit()


@app.get("/api/runs/{id}")
def result(id: int, u=Depends(current), s=Depends(db)):
    run = s.get(Run, id)
    if not run:
        raise HTTPException(404)
    owned(s, u, run.repo)
    files = {
        f.id: dict(**f.data, symbols=[], links=[])
        for f in s.query(Source).filter_by(run=id)
    }
    for x in s.query(Symbol).join(Source).filter(Source.run == id):
        files[x.source]["symbols"].append(x.data)
    for x in s.query(Dependency).join(Source).filter(Source.run == id):
        files[x.source]["links"].append(x.target)
    return list(files.values())


dist = Path(__file__).resolve().parents[1] / "frontend/dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True))
