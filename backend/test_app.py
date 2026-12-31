import os, tempfile, io, zipfile
from fastapi.testclient import TestClient
from unittest.mock import patch
import pytest
from sqlalchemy import create_engine
import main
from models import Base, DB
from analyze import extract, parse


@pytest.fixture
def client(tmp_path):
    original = DB.kw["bind"]
    engine = create_engine("sqlite:///" + str(tmp_path / "test.db"))
    Base.metadata.create_all(engine)
    DB.configure(bind=engine)
    with TestClient(main.app, headers={"X-ArchLens": "1"}) as c:
        yield c
    engine.dispose()
    DB.configure(bind=original)


def archive(files):
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w") as z:
        for p, c in files.items():
            z.writestr(p, c)
    return data.getvalue()


def register(c, email="test@example.org"):
    creds = dict(name="Tester", email=email, password="test-password")
    assert c.post("/api/register", json=creds).status_code == 200
    return creds


def test_analysis_and_isolation(client):
    c = client
    assert c.get("/api/runs").status_code == 401
    creds = register(c)
    data = archive(
        {
            "app.py": "from lib import greet",
            "lib.py": "class A: pass\ndef greet(): pass",
            "secrets.py": "ignored",
        }
    )
    rid = c.post(
        "/api/repos", data={"name": "demo"}, files={"file": ("project.zip", data)}
    ).json()
    run = c.get("/api/runs").json()[0]
    assert run["status"] == "Complete"
    assert run["stats"]["dependencies"] == 1 and run["stats"]["classes"] == 1
    path = f"/api/runs/{rid}"
    assert len(c.get(path).json()) == 2
    repo = "/api/repos/" + str(run["repo"])
    assert c.post(repo).status_code == 200
    c.post("/api/logout")
    assert c.get(path).status_code == 401
    register(c, "other@example.org")
    assert c.get(path).status_code == 404
    assert c.delete(repo).status_code == 404
    c.post("/api/logout")
    assert c.post("/api/login", json=creds).is_success
    assert len(c.get("/api/runs").json()) == 2
    assert c.delete(repo).is_success
    assert c.get("/api/runs").json() == []


def test_reset_and_expiry(client, monkeypatch, capsys):
    monkeypatch.setenv("DEV_MAIL", "1")
    monkeypatch.delenv("SMTP_HOST", raising=False)
    creds = register(client)
    assert client.post("/api/mail/reset", json=creds).is_success
    token = capsys.readouterr().out.strip().split("/")[-1]
    payload = dict(token=token, password="changed-test")
    assert client.post("/api/confirm/reset", json=payload).is_success
    assert client.post("/api/confirm/reset", json=payload).status_code == 401
    assert client.get("/api/me").status_code == 401
    assert client.post("/api/login", json=creds).status_code == 401


def test_parser():
    with pytest.raises(ValueError):
        extract(archive({"../foo.py": "pass"}))
    assert parse("a.ts", "import {a} from './b';", {"b.ts"})["links"] == ["b.ts"]
    assert parse("pkg/a.py", "from . import b", {"pkg/b.py"})["links"] == ["pkg/b.py"]


def test_github_snapshot(client):
    register(client)
    with patch("main.github", return_value=archive({"demo-main/lib.py": "pass"})):
        client.post(
            "/api/repos",
            data={
                "name": "demo",
                "url": "https://github.com/example/demo",
                "branch": "main",
            },
        )
        assert client.get("/api/runs").json()[0]["stats"]["files"] == 1


def test_oauth_state(client, monkeypatch):
    monkeypatch.setenv("GITHUB_CLIENT_ID", "example")
    monkeypatch.setenv("GITHUB_CLIENT_SECRET", "local")
    start = client.get("/api/oauth/start", follow_redirects=False)
    assert "github.com/login/oauth/authorize" in start.headers["location"]
    invalid = client.get(
        "/api/oauth/callback?code=example&state=wrong", follow_redirects=False
    )
    assert invalid.headers["location"] == "/#login/denied"
    assert client.get("/api/me").status_code == 401


def test_cycle_and_src_layout():
    paths = {"src/app.py", "src/account.py"}
    assert parse("src/app.py", "import account", paths)["links"] == ["src/account.py"]
    assert parse("src/account.py", "import app", paths)["links"] == ["src/app.py"]


def test_snapshot_views(client):
    register(client)
    data = archive(
        {"a.py": "import b\nif True: pass", "b.py": "import a", "c.py": "import b"}
    )
    rid = client.post(
        "/api/repos", data={"name": "loop"}, files={"file": ("loop.zip", data)}
    ).json()
    root = f"/api/runs/{rid}"
    small = client.get(root + "/map").json()
    assert len(small) == 3 and all(set(f) == {"path", "links"} for f in small)
    metrics = client.get(root + "/quality").json()["files"]
    assert {f["path"] for f in metrics if f["cycle"]} == {"a.py", "b.py"}
    assert sum(f["decisions"] for f in metrics) == 1
    assert next(f for f in metrics if f["path"] == "b.py")["incoming"] == 2
    register(client, "other@example.com")
    for route in ["/map", "/quality"]:
        assert client.get(root + route).status_code == 404


def test_bad_imports_do_not_queue_runs(client):
    register(client)
    upload = {"file": ("project.zip", archive({"lib.py": "pass"}))}
    url = "https://github.com/example/demo"
    for fields, files in [
        ({"name": "   "}, upload),
        ({"name": "demo", "url": url}, upload),
        ({"name": "demo"}, {"file": ("bad.zip", b"no archive")}),
        ({"name": "demo", "url": "https://example.org/demo"}, None),
        ({"name": "demo", "url": url, "branch": "../main"}, None),
        ({"name": "demo"}, None),
    ]:
        assert client.post("/api/repos", data=fields, files=files).status_code == 400
    assert client.get("/api/runs").json() == []
