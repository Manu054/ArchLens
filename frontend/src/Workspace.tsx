import { useState, useEffect } from "react";
import { api, date, go, palette, Run } from "./data";
import {
  Archive,
  Network,
  FolderGit2,
  GitBranch,
  Files,
  CheckCircle2,
  ArrowUpRight,
  Trash2,
  RotateCw,
} from "lucide-react";
export function Metrics({ values }: { values: Record<string, number> }) {
  return (
    <div className="metrics">
      {Object.entries(values).map(([name, value], i) => {
        const Icon = [FolderGit2, Files, Network, CheckCircle2][i % 4];
        return (
          <div className="card" key={name}>
            <div className="row">
              <Icon style={{ color: palette[i % 6] }} />
              {name}
            </div>
            <strong key={value}>{value.toLocaleString()}</strong>
          </div>
        );
      })}
    </div>
  );
}
export function Languages({ runs }: { runs: Run[] }) {
  const totals: Record<string, number> = {};
  runs.forEach((r) =>
    Object.entries(r.stats.languages || {}).forEach(
      ([l, n]) => (totals[l] = (totals[l] || 0) + n),
    ),
  );
  let end = 0;
  const total = Object.values(totals).reduce((a, b) => a + b, 0);
  const stops = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .map(([l, n], i) => {
      const start = end;
      end += (100 * n) / total;
      return { l, n, c: palette[i % 6], start, end };
    });
  return (
    <div className="card stack">
      <h3>Languages</h3>
      {total ? (
        <>
          <div
            className="ring"
            style={{
              background:
                "conic-gradient(" +
                stops
                  .map((x) => x.c + " " + x.start + "% " + x.end + "%")
                  .join(",") +
                ")",
            }}
          >
            <strong>{total}</strong>
          </div>
          {stops.map((x) => (
            <div key={x.l} className="row between">
              <span>
                <i style={{ background: x.c }} />
                {x.l}
              </span>
              {x.n}
            </div>
          ))}
        </>
      ) : (
        <p>Language counts appear after analysis.</p>
      )}
    </div>
  );
}
export function Dashboard({ runs, repos, page, user, refresh }) {
  const [q, search] = useState(""),
    [filter, set] = useState(""),
    [list, view] = useState(false),
    [asc, sort] = useState(false),
    [limit, more] = useState(10);
  const history = page === "history",
    home = page === "dashboard";
  const rows: Run[] = history ? runs : repos;
  const choices = [
    ...new Set(
      rows.flatMap((x) => [x.status, ...Object.keys(x.stats.languages || {})]),
    ),
  ];
  const filtered = rows.filter(
    (r) =>
      r.name.toLowerCase().includes(q.toLowerCase()) &&
      (!filter || r.status === filter || r.stats.languages?.[filter]),
  );
  if (asc) filtered.reverse();
  const sum = (k) => repos.reduce((s, r) => s + (r.stats[k] || 0), 0);
  return (
    <div className="stack">
      {home && (
        <>
          <h2>Welcome back, {user.name.split(" ")[0]}</h2>
          <Metrics
            values={{
              Repositories: repos.length,
              Files: sum("files"),
              Dependencies: sum("dependencies"),
              "Completed runs": runs.filter((r) => r.status === "Complete")
                .length,
            }}
          />
        </>
      )}
      {!runs.length ? (
        <div className="card empty">
          <FolderGit2 />
          <h2>Map your first repository</h2>
          <p>
            Connect a public GitHub project or bring a ZIP from your computer.
          </p>
          <div className="row center">
            <a className="btn primary" href="#new">
              Import repository
            </a>
            <a className="btn" href="#demo/overview">
              Explore sample project
            </a>
          </div>
        </div>
      ) : (
        <div className={home ? "split" : ""}>
          <div className="stack">
            <div className="row">
              <input
                className="grow"
                placeholder="Search repositories"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              <select value={filter} onChange={(e) => set(e.target.value)}>
                <option value="">All results</option>
                {choices.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <button onClick={() => sort(!asc)}>
                {asc ? "Oldest" : "Newest"}
              </button>
              {!history && (
                <button onClick={() => view(!list)}>
                  {list ? "Grid" : "List"}
                </button>
              )}
            </div>
            <div className={list || history || home ? "stack" : "grid2"}>
              {!filtered.length && (
                <p>No matches. Try another name or filter.</p>
              )}
              {filtered.slice(0, limit).map((r) => (
                <article className="card stack" key={r.id}>
                  <div className="row between">
                    <a
                      href={
                        "#run/" +
                        r.id +
                        "/" +
                        (r.status === "Complete" ? "overview" : "progress")
                      }
                      className="row"
                    >
                      <FolderGit2 />
                      {r.name}
                      <ArrowUpRight />
                    </a>
                    <small>{r.status}</small>
                  </div>
                  {!history && r.description && <p>{r.description}</p>}
                  <div className="row muted">
                    <GitBranch />
                    {r.branch} · {date(r.started)}{" "}
                    {r.ended
                      ? " · " + (r.ended - r.started).toFixed(2) + "s"
                      : ""}
                  </div>
                  {r.stats.files && (
                    <>
                      <div className="bar">
                        {Object.entries(r.stats.languages).map(([l, n], i) => (
                          <div
                            title={l + " · " + n}
                            key={l}
                            style={{ flex: n, background: palette[i % 6] }}
                          />
                        ))}
                      </div>
                      <span>
                        {Object.keys(r.stats.languages).join(", ")} ·{" "}
                        {r.stats.files} files · {r.stats.dependencies}{" "}
                        dependencies
                      </span>
                    </>
                  )}
                  <div className="row">
                    {r.status === "Complete" && (
                      <a className="btn" href={"#run/" + r.id + "/explorer"}>
                        Open explorer
                      </a>
                    )}
                    {!!r.ended && (
                      <button onClick={() => repeat(r)}>
                        <RotateCw />
                        {r.status === "Complete" ? "Reanalyze" : "Retry"}
                      </button>
                    )}
                    {!history && (
                      <button
                        aria-label="Delete repository"
                        onClick={async () => {
                          if (
                            confirm(
                              "Delete " + r.name + " and all its analyses?",
                            )
                          ) {
                            await api("repos/" + r.repo, {}, "DELETE");
                            refresh();
                          }
                        }}
                      >
                        <Trash2 />
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {filtered.length > limit && (
              <button onClick={() => more(limit + 10)}>Load more</button>
            )}
          </div>
          {home && (
            <div className="stack">
              <Languages runs={repos} />
              <div className="card stack">
                <h3>Recent activity</h3>
                {runs.slice(0, 4).map((r) => (
                  <a key={r.id} href={"#run/" + r.id + "/progress"}>
                    {r.name} · {r.status}
                    <p>{date(r.started)}</p>
                  </a>
                ))}
                <a href="#history">All analysis history →</a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
export async function repeat(run: Run) {
  if (!run.url && run.status !== "Complete") return go("new");
  go("run/" + (await api("repos/" + run.repo, {})) + "/progress");
}
export function Import() {
  const [zip, choose] = useState(false),
    [file, upload] = useState<File>(),
    [url, change] = useState(""),
    [meta, set] = useState<any>(),
    [busy, wait] = useState(false),
    [err, error] = useState("");
  function select(f: File) {
    if (!f || !f.name.toLowerCase().endsWith(".zip") || f.size > 12582912) {
      error("Choose a ZIP under 12 MiB");
      return;
    }
    upload(f);
    error("");
  }
  async function submit(e) {
    e.preventDefault();
    wait(true);
    error("");
    try {
      if (!zip && !meta) {
        set(await api("github?url=" + encodeURIComponent(url)));
        return;
      }
      const body = new FormData(e.currentTarget);
      if (zip && file) body.set("file", file);
      else {
        body.set("url", url);
        body.set("description", meta.description || "");
      }
      for (const key of ["links", "symbols"])
        body.set(key, String(body.has(key)));
      go("run/" + (await api("repos", body)) + "/progress");
    } catch (e) {
      error(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <form onSubmit={submit} className="card stack narrow">
      <small>01 / Source</small>
      <div className="grid2">
        {["Public GitHub", "Upload ZIP"].map((s, i) => (
          <button
            type="button"
            key={s}
            className={zip === !!i ? "active" : ""}
            onClick={() => {
              choose(!!i);
              error("");
            }}
          >
            {i ? <Archive /> : <FolderGit2 />}
            {s}
          </button>
        ))}
      </div>
      {zip ? (
        <label
          className="drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            select(e.dataTransfer.files[0]);
          }}
        >
          {file?.name || "Drop a ZIP here or browse · 12 MiB max"}
          <input
            type="file"
            accept=".zip"
            onChange={(e) => select(e.target.files![0])}
          />
          {file && (
            <button type="button" onClick={() => upload(undefined)}>
              Remove
            </button>
          )}
        </label>
      ) : (
        <label>
          Repository URL
          <input
            required
            type="url"
            placeholder="https://github.com/owner/project"
            value={url}
            onChange={(e) => {
              change(e.target.value);
              set(undefined);
            }}
          />
        </label>
      )}
      {(zip ? file : meta) && (
        <>
          <label>
            Repository name
            <input
              key={zip ? file?.name : url}
              required
              name="name"
              defaultValue={zip ? file?.name.slice(0, -4) : meta.name}
            />
          </label>
          {!zip && (
            <>
              <p>
                {meta.description} · {meta.language}
              </p>
              <label>
                Branch
                <select name="branch" defaultValue={meta.branch}>
                  {meta.branches.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <small>02 / Analysis</small>
          <p>File structure and language detection included</p>
          <label>
            <input type="checkbox" name="symbols" defaultChecked /> Extract
            classes and functions
          </label>
          <label>
            <input type="checkbox" name="links" defaultChecked /> Resolve
            dependencies
          </label>
          <p>
            Python, JavaScript and TypeScript support symbol extraction. Other
            supported languages show file structure only.
          </p>
        </>
      )}
      {err && <p role="alert">{err}</p>}
      <button disabled={busy || (zip && !file)} className="primary">
        {busy
          ? "Connecting…"
          : !zip && !meta
            ? "Fetch branches"
            : "Analyze repository →"}
      </button>
    </form>
  );
}
export function Progress({ run: r, refresh }) {
  useEffect(() => {
    if (r.status === "Complete") go("run/" + r.id + "/overview");
  }, [r.status]);
  return (
    <div className="stack card narrow">
      <img src="/logo.svg" width="55" className="float" />
      <h2>
        {r.status} · {r.progress}%
      </h2>
      <progress value={r.progress} max="100" />
      {[
        "Queued",
        ...(r.url ? ["Fetching repository"] : []),
        "Extracting files",
        "Detecting languages",
        "Parsing source and imports",
        "Constructing graph",
        "Saving analysis",
      ].map((s, i, a) => (
        <span key={s} className={a.indexOf(r.status) >= i ? "accent" : "muted"}>
          {i + 1} · {s}
        </span>
      ))}
      <details open>
        <summary>Processing details</summary>
        {r.detail} · {((r.ended || Date.now() / 1000) - r.started).toFixed(1)}s
      </details>
      {r.ended ? (
        <button onClick={() => repeat(r)}>Retry</button>
      ) : (
        <button
          onClick={async () => {
            await api("cancel/" + r.id, {});
            refresh();
          }}
        >
          Cancel
        </button>
      )}
    </div>
  );
}
