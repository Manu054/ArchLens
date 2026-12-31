import { useEffect, useState, lazy, Suspense, useMemo } from "react";
import Markdown from "react-markdown";
import { Graph } from "./Graph";
import { sample, snapshot } from "./demo";
import { api, FileInfo, download, related, short, Run, date } from "./data";
import { Metrics, Languages, repeat } from "./Workspace";
import { Sparkles, ArrowUpRight } from "lucide-react";
const Code = lazy(() => import("./Code"));
export function Overview({
  run,
  files,
  base,
  open,
}: {
  run: Run;
  files: FileInfo[];
  base: string;
  open: Function;
}) {
  const s = run.stats;
  const top = files
    .map((f) => ({
      path: f.path,
      n: f.links.length + files.filter((x) => x.links.includes(f.path)).length,
    }))
    .sort((a, b) => b.n - a.n);
  return (
    <div className="stack">
      <div className="row between">
        <div>
          <h2>{run.name}</h2>
          <p>
            {run.description} · {run.branch} · {date(run.started)}
          </p>
        </div>
        {!!run.id && <button onClick={() => repeat(run)}>Reanalyze</button>}
        <a className="btn primary" href={base + "explorer"}>
          Open explorer <ArrowUpRight />
        </a>
      </div>
      <Metrics
        values={{
          Files: s.files,
          Lines: s.lines,
          Classes: s.classes,
          Functions: s.functions,
          Dependencies: s.dependencies,
          Directories: new Set(
            files.map((f) => f.path.split("/").slice(0, -1).join("/")),
          ).size,
        }}
      />
      <div className="split">
        <Graph files={files} pick={open} />
        <div className="stack">
          <Languages runs={[run]} />
          <div className="card stack">
            <h3>Most connected</h3>
            {top.slice(0, 4).map((x) => (
              <button key={x.path} onClick={() => open(x.path)}>
                {short(x.path)} · {x.n}
              </button>
            ))}
          </div>
        </div>
      </div>
      <details className="card">
        <summary>
          Analysis coverage · {s.skipped || 0} skipped ·{" "}
          {files.filter((f) => f.error).length} limited
        </summary>
        {files.map((f) => (
          <p key={f.path}>
            <button onClick={() => open(f.path)}>{f.path}</button> {f.error} ·{" "}
            {f.unknown.length} unresolved or external
          </p>
        ))}
      </details>
    </div>
  );
}
export function Impact({
  files,
  selected,
  pick,
}: {
  files: FileInfo[];
  selected: string;
  pick: Function;
}) {
  const [type, set] = useState("Modify function"),
    [version, update] = useState(0);
  const f =
    files.find((x) => x.path === selected) ||
    files.find((x) => x.path === "services/payments.ts") ||
    files[0];
  const reach = related(files, f.path);
  return (
    <div className="stack">
      <div className="row">
        <select value={f.path} onChange={(e) => pick(e.target.value)}>
          {files.map((x) => (
            <option key={x.path} value={x.path}>
              {x.path} · {x.symbols.map((s) => s.name).join(", ")}
            </option>
          ))}
        </select>
        <select onChange={(e) => set(e.target.value)}>
          {[
            "Modify function",
            "Delete function",
            "Change signature",
            "Modify class",
            "Remove module",
            "Modify API endpoint",
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <button className="primary" onClick={() => update(version + 1)}>
          Analyze impact
        </button>
      </div>
      <p>
        {type} in {short(f.path)} · Potential file-level impact inferred from
        imports. All scenarios use the same reachability estimate. Runtime
        failures are unconfirmed.
      </p>
      <Metrics
        values={{
          Direct: [...reach.values()].filter((x) => x === 1).length,
          Indirect: [...reach.values()].filter((x) => x > 1).length,
          "API paths": [...reach.keys()].filter((x) => /api\//.test(x)).length,
          "Test paths": [...reach.keys()].filter((x) => /test/i.test(x)).length,
        }}
      />
      <div key={version} className="stack ripple">
        <Graph
          files={files}
          selected={f.path}
          pick={pick}
          colors={Object.fromEntries(
            [...reach].map(([p, n]) => [
              p,
              n === 0 ? "#ac8afa" : n === 1 ? "#fb7185" : "#fbbf24",
            ]),
          )}
        />
        {reach.size === 1 && <p>No other analyzed file imports this file.</p>}
        {[...reach].slice(1).map(([p, n]) => (
          <div
            className="card"
            key={p}
            style={{ animationDelay: n * 0.12 + "s" }}
          >
            <b>
              {n === 1 ? "Direct" : "Indirect"} · {n} hops
            </b>{" "}
            {p} →{" "}
            {files
              .find((x) => x.path === p)
              ?.links.find((t) => reach.get(t) === n - 1)}
          </div>
        ))}
      </div>
    </div>
  );
}
type QualityRow = {
  path: string;
  lines: number;
  incoming: number;
  outgoing: number;
  cycle: boolean;
  decisions: number | null;
  unresolved: number;
};
export function LiveQuality({
  run,
  open,
}: {
  run: Run;
  open: (path: string) => void;
}) {
  const [report, set] = useState<{
    dependencies: boolean;
    files: QualityRow[];
  }>();
  const [err, fail] = useState("");
  const [onlyCycles, filter] = useState(false);
  useEffect(() => {
    let active = true;
    api("runs/" + run.id + "/quality")
      .then((data) => active && set(data))
      .catch((e) => active && fail(String(e)));
    return () => {
      active = false;
    };
  }, [run.id]);
  if (!report) return <p>{err || "Reading dependencies…"}</p>;
  const cycles = report.files.filter((f) => f.cycle);
  return (
    <div className="stack">
      <Metrics
        values={{
          Files: report.files.length,
          Lines: run.stats.lines,
          ...(report.dependencies
            ? {
                "Internal imports": run.stats.dependencies,
                "Files in cycles": cycles.length,
              }
            : {}),
        }}
      />
      <div className="card stack">
        <div className="row between">
          <h2>Module coupling</h2>
          {!!cycles.length && (
            <button onClick={() => filter(!onlyCycles)}>
              {onlyCycles ? "Show all files" : "Show cycles only"}
            </button>
          )}
        </div>
        <p>
          {report.dependencies
            ? "Review circular imports first. Changes to files with many dependents may affect several parts of the project."
            : "Dependency resolution was off for this analysis. Import again with Resolve dependencies enabled to see coupling."}
        </p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>File</th>
                <th>Dependents</th>
                <th>Imports</th>
                <th>In cycle</th>
                <th>Decision points</th>
                <th>Lines</th>
              </tr>
            </thead>
            <tbody>
              {(onlyCycles ? cycles : report.files).map((f) => (
                <tr key={f.path}>
                  <td>
                    <button onClick={() => open(f.path)}>
                      {f.path}
                      <ArrowUpRight />
                    </button>
                  </td>
                  <td>{report.dependencies ? f.incoming : "—"}</td>
                  <td>{report.dependencies ? f.outgoing : "—"}</td>
                  <td>
                    {report.dependencies ? (f.cycle ? "Yes" : "No") : "—"}
                  </td>
                  <td>{f.decisions ?? "—"}</td>
                  <td>{f.lines}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Counts cover resolved internal imports. Decision points count Python
          conditions, loops, exception handlers and boolean branches. A dash
          means unavailable.
        </p>
      </div>
    </div>
  );
}
export function LiveVersions({
  run,
  runs,
  files,
}: {
  run: Run;
  runs: Run[];
  files: FileInfo[];
}) {
  const choices = runs.filter((r) => r.status === "Complete");
  const [start, setStart] = useState(
    choices.find((r) => r.repo === run.repo && r.id !== run.id)?.id ??
      choices.find((r) => r.id !== run.id)?.id,
  );
  const [end, setEnd] = useState(run.id);
  const [pair, set] = useState<{
    start: number;
    end: number;
    data: FileInfo[][];
  }>();
  const [error, fail] = useState("");
  useEffect(() => {
    let active = true;
    fail("");
    if (start && start !== end) {
      const load = (id: number) =>
        id === run.id ? Promise.resolve(files) : api("runs/" + id);
      Promise.all([load(start), load(end)])
        .then((data) => active && set({ start, end, data }))
        .catch((e) => active && fail(String(e)));
    }
    return () => {
      active = false;
    };
  }, [start, end, files, run.id]);
  if (choices.length < 2)
    return (
      <div className="card stack">
        <h2>Compare two analyses</h2>
        <p>
          Import another branch or a revised ZIP to compare it with {run.name}.
        </p>
        <a href="#new">Import another snapshot →</a>
      </div>
    );
  const label = (r: Run) => r.name + " / " + r.branch + " · #" + r.id;
  const select = (value, change) => (
    <select value={value} onChange={(e) => change(+e.target.value)}>
      {choices.map((r) => (
        <option key={r.id} value={r.id}>
          {label(r)}
        </option>
      ))}
    </select>
  );
  return (
    <div className="stack">
      <div className="card row">
        <label>Base snapshot{select(start, setStart)}</label>
        <label>Target snapshot{select(end, setEnd)}</label>
        <p>
          Files are matched by relative path. Choose snapshots of the same
          project for a meaningful comparison.
        </p>
      </div>
      {start === end ? (
        <p>Choose two different snapshots.</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : pair && pair.start === start && pair.end === end ? (
        <Versions
          key={start + "-" + end}
          data={pair.data}
          labels={[start, end].map((id) =>
            label(choices.find((r) => r.id === id)!),
          )}
        />
      ) : (
        <p>Loading snapshots…</p>
      )}
    </div>
  );
}
export function Versions({
  data,
  labels,
}: { data?: FileInfo[][]; labels?: string[] } = {}) {
  const [from, a] = useState(0),
    [to, b] = useState(data ? 1 : 2),
    [mode, set] = useState("Unified"),
    [focus, pick] = useState("services/orders.ts"),
    [sync, move] = useState({ x: 15, y: 18, zoom: 0.32 });
  const [old, next, all, states] = useMemo(() => {
    const old = data?.[from] ?? snapshot(from),
      next = data?.[to] ?? snapshot(to);
    const all = [
      ...next,
      ...old.filter((x) => !next.some((y) => x.path === y.path)),
    ];
    const states = all.map((f) => {
      const left = old.find((x) => x.path === f.path),
        right = next.find((x) => x.path === f.path);
      return {
        ...f,
        left,
        right,
        state: !left
          ? "Added"
          : !right
            ? "Removed"
            : left.code === right.code
              ? "Unchanged"
              : "Modified",
      };
    });
    return [old, next, all, states] as const;
  }, [from, to, data]);
  const item = states.find((f) => f.path === focus) || states[0];
  const colors = {
    Added: "#34d399",
    Removed: "#fb7185",
    Modified: "#fbbf24",
    Unchanged: "#818ba2",
  };
  const branches = labels ?? [
    "release · a82f31",
    "develop · b72e14",
    "main · c840da",
  ];
  const select = (v, fn) => (
    <select value={v} onChange={(e) => fn(+e.target.value)}>
      {branches.map((x, i) => (
        <option value={i} key={x}>
          {x}
        </option>
      ))}
    </select>
  );
  const diff = (l: FileInfo[], r: FileInfo[]) =>
    l.reduce(
      (sum, f) =>
        sum +
        f.links.filter(
          (t) => !r.find((x) => x.path === f.path)?.links.includes(t),
        ).length,
      0,
    );
  return (
    <div className="stack">
      <div className="row">
        {!data && (
          <>
            {select(from, a)} → {select(to, b)}
          </>
        )}
        <button
          className="primary"
          onClick={() => {
            set("Unified");
            pick(
              states.find((x) => x.state !== "Unchanged")?.path || all[0].path,
            );
          }}
        >
          {data ? "Focus first change" : "Compare versions"}
        </button>
      </div>
      <Metrics
        values={{
          ...Object.fromEntries(
            Object.keys(colors).map((k) => [
              k,
              states.filter((x) => x.state === k).length,
            ]),
          ),
          "New links": diff(next, old),
          "Removed links": diff(old, next),
        }}
      />
      <div className="row">
        {["Unified", "Side by side", "Table"].map((x) => (
          <button
            key={x}
            className={mode === x ? "active" : ""}
            onClick={() => set(x)}
          >
            {x}
          </button>
        ))}
        {!data && (
          <label>
            Target timeline
            <input
              type="range"
              min="0"
              max="2"
              value={to}
              onChange={(e) => b(+e.target.value)}
            />
          </label>
        )}
      </div>
      <div className="row">
        {Object.entries(colors).map(([k, c]) => (
          <span key={k}>
            <i style={{ background: c }} />
            {k}
          </span>
        ))}
      </div>
      {mode === "Unified" ? (
        <Graph
          files={all}
          pick={pick}
          selected={focus}
          colors={Object.fromEntries(
            states.map((x) => [x.path, colors[x.state]]),
          )}
        />
      ) : mode === "Table" ? (
        states.map((x) => (
          <button key={x.path} onClick={() => pick(x.path)}>
            {x.path} · {x.state}
          </button>
        ))
      ) : (
        <div className="grid2">
          {[old, next].map((files, i) => (
            <div key={i}>
              <p>{branches[i ? to : from]}</p>
              <Graph
                {...{ files, pick, sync, change: move }}
                selected={focus}
              />
            </div>
          ))}
        </div>
      )}
      <h3>
        {item.path} · {item.state}
      </h3>
      <Suspense fallback="Loading diff…">
        <Code
          language={item.language}
          original={item.left?.code || ""}
          value={item.right?.code || ""}
        />
      </Suspense>
    </div>
  );
}
export function Quality() {
  const [high, set] = useState(false);
  return (
    <div className="stack">
      <h2>Module coupling</h2>
      <p>
        Each bar counts outgoing internal imports. This example flags files with
        three or more imports for review. Complexity counts one entry plus each
        conditional branch in these sample functions.
      </p>
      <label>
        <input type="checkbox" checked={high} onChange={() => set(!high)} />{" "}
        Review items only
      </label>
      {sample
        .filter((f) => !high || f.links.length >= 3)
        .map((f) => (
          <details className="card" key={f.path}>
            <summary>
              {f.path} · {f.links.length} imports ·{" "}
              {f.links.length >= 3 ? "Review" : "Low"}
              <div className="bar">
                <div
                  style={{
                    width: f.links.length * 25 + "%",
                    background: f.links.length >= 3 ? "#fb7185" : "#a78bfa",
                  }}
                />
              </div>
            </summary>
            <p>
              {f.lines} lines · Cyclomatic complexity{" "}
              {1 + (f.code.match(/if \(/g) || []).length}.{" "}
              {f.links.length >= 3
                ? "Several services change independently. Consider separating notification delivery from checkout to simplify testing."
                : "No coupling warning."}
            </p>
            <pre>{f.code}</pre>
          </details>
        ))}
    </div>
  );
}
const qa = [
  [
    "How does checkout work?",
    "gateway.ts coordinates authentication and order placement. The order service then charges, reserves stock, writes to storage and sends a notification.",
    1,
  ],
  [
    "How does authentication work?",
    "The sample auth module calls cache and query. It only checks for a nonempty order and does not implement real identity checks.",
    2,
  ],
  [
    "Which services depend on Redis?",
    "Authentication, payments and notifications import Redis directly. Orders depend on it indirectly.",
    7,
  ],
  [
    "What changed since release?",
    "Orders switched from mail to notifications. Payments now import Redis as well.",
    3,
  ],
  [
    "Which file has the most imports?",
    "The orders module has four outgoing dependencies. Review the payment and notification boundaries first.",
    3,
  ],
] as const;
export function Assistant({ open }) {
  const [history, add] = useState<number[]>([]),
    [query, set] = useState("");
  const ask = (i) => {
    add([...history, i]);
    set("");
  };
  return (
    <div className="split">
      <div className="stack card">
        <Sparkles />
        <h2>Ask CommerceHub</h2>
        <p>Guided demo · Prewritten answers, no live AI connection.</p>
        {history.map((i, j) => {
          const [q, a, n] = qa[i],
            f = sample[n];
          return (
            <div className="stack reply" key={j} id={"msg" + j}>
              <b>{q}</b>
              <Markdown>{a}</Markdown>
              <pre>{f.code}</pre>
              <div className="row">
                <button onClick={() => open(f.path)}>
                  {f.path} · L{f.symbols[0].line} ↗
                </button>
                <button onClick={() => navigator.clipboard.writeText(a)}>
                  Copy
                </button>
              </div>
            </div>
          );
        })}
        <input
          placeholder="Filter sample questions"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        {qa.map(
          ([q], i) =>
            q.toLowerCase().includes(query.toLowerCase()) && (
              <button key={q} onClick={() => ask(i)}>
                {q}
              </button>
            ),
        )}
      </div>
      <div className="card stack">
        <h3>Conversation</h3>
        {history.map((i, j) => (
          <button
            key={j}
            onClick={() => document.getElementById("msg" + j)?.scrollIntoView()}
          >
            {qa[i][0]}
          </button>
        ))}
        <button onClick={() => add([])}>New conversation</button>
      </div>
    </div>
  );
}
export function Docs({ files, run }: { files: FileInfo[]; run: Run }) {
  const generate = () =>
    [
      "# " + run.name,
      "## Overview",
      files.length + " source files on " + run.branch,
      "## Languages",
      Object.keys(run.stats.languages).join(", "),
      "## Modules",
      ...files.flatMap((f) => [
        "### " + f.path,
        f.language + " · " + f.lines + " lines",
        "Symbols — " +
          (f.symbols.map((s) => s.name + " (L" + s.line + ")").join(", ") ||
            "None extracted"),
        "Imports — " + (f.links.join(", ") || "No internal dependencies"),
      ]),
    ].join("\n\n");
  const [doc, set] = useState(generate),
    [edit, toggle] = useState(false),
    [q, search] = useState("");
  return (
    <div className="stack">
      <div className="row">
        <button onClick={() => toggle(!edit)}>
          {edit ? "Preview" : "Edit Markdown"}
        </button>
        <button onClick={() => set(generate())}>Regenerate</button>
        <button onClick={() => navigator.clipboard.writeText(doc)}>Copy</button>
        <button
          onClick={() =>
            download(
              "Architecture.md",
              "data:text/markdown;charset=utf-8," + encodeURIComponent(doc),
            )
          }
        >
          Download .md
        </button>
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      <div className="explorer docs">
        <div className="card tree">
          <input
            placeholder="Find module"
            onChange={(e) => search(e.target.value)}
          />
          {files
            .filter((f) => f.path.includes(q))
            .map((f) => (
              <button
                key={f.path}
                onClick={() => {
                  toggle(false);
                  requestAnimationFrame(() =>
                    document.getElementById(f.path)?.scrollIntoView(),
                  );
                }}
              >
                {f.path}
              </button>
            ))}
        </div>
        {edit ? (
          <textarea value={doc} onChange={(e) => set(e.target.value)} />
        ) : (
          <article className="card markdown">
            <Markdown
              disallowedElements={["img", "a"]}
              unwrapDisallowed
              components={{
                h3: ({ children }) => <h3 id={String(children)}>{children}</h3>,
              }}
            >
              {doc}
            </Markdown>
          </article>
        )}
      </div>
    </div>
  );
}
