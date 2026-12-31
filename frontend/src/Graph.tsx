import { useEffect, useState, useMemo, lazy, Suspense, useRef } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Position,
  MarkerType,
  Viewport,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import dagre from "@dagrejs/dagre";
import { toPng } from "html-to-image";
import { Maximize, Download, FileCode2, RotateCw, Folder } from "lucide-react";
import { download, short, related, palette, FileInfo } from "./data";
const Code = lazy(() => import("./Code"));
export function Graph({
  files,
  selected = "",
  pick,
  colors = {},
  sync,
  change,
}: {
  files: FileInfo[];
  selected?: string;
  pick: Function;
  colors?: Record<string, string>;
  sync?: Viewport;
  change?: (v: Viewport) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [reset, set] = useState(0);
  const visible = useMemo(() => {
    const nearby = files.find((f) => f.path === selected);
    return files.length <= 80
      ? files
      : [...files].sort((a, b) => rank(b) - rank(a)).slice(0, 80);
    function rank(f) {
      return f === nearby
        ? 3
        : f.links.includes(selected) || nearby?.links.includes(f.path)
          ? 2
          : 0;
    }
  }, [files, files.length > 80 ? selected : ""]);
  const { nodes, edges } = useMemo(() => {
    const g = new dagre.graphlib.Graph()
      .setGraph({ rankdir: "TB", nodesep: 18, ranksep: 45 })
      .setDefaultEdgeLabel(() => ({}));
    visible.forEach((f) => g.setNode(f.path, { width: 170, height: 66 }));
    const edges = visible.flatMap((f) =>
      f.links
        .filter((t) => g.hasNode(t))
        .map((target) => {
          g.setEdge(f.path, target);
          const active = target === selected || f.path === selected;
          const stroke = active ? "#b89aff" : "#707795";
          return {
            id: JSON.stringify([f.path, target]),
            source: f.path,
            target,
            animated: active,
            style: {
              stroke,
              strokeWidth: active ? 2.5 : 1.5,
              opacity: selected && !active ? 0.4 : 1,
            },
            markerEnd: { type: MarkerType.ArrowClosed, color: stroke },
          };
        }),
    );
    dagre.layout(g);
    const nodes = visible.map((f) => {
      const { x, y } = g.node(f.path),
        on = selected === f.path,
        c =
          colors[f.path] ||
          palette[
            ["web", "api", "storage", "services"].indexOf(
              f.path.split("/")[0],
            ) + 1
          ];
      return {
        id: f.path,
        data: {
          label: (
            <div title={f.path} className="node">
              <div className="row">
                <FileCode2 color={c} />
                {short(f.path)}
              </div>
              <span>
                {f.language} · {f.links.length}{" "}
                {f.links.length === 1 ? "import" : "imports"}
              </span>
            </div>
          ),
        },
        position: { x: x - 85, y: y - 33 },
        sourcePosition: Position.Bottom,
        targetPosition: Position.Top,
        style: {
          width: 170,
          height: 66,
          background: "var(--card)",
          color: "var(--text)",
          borderRadius: 11,
          border: "1px solid " + c,
          boxShadow: on ? "0 0 0 3px " + c + "66,0 0 30px " + c + "44" : "none",
          opacity:
            !selected ||
            on ||
            f.links.includes(selected) ||
            visible.find((x) => x.path === selected)?.links.includes(f.path) ||
            colors[f.path]
              ? 1
              : 0.76,
        },
      };
    });
    return { edges, nodes };
  }, [visible, selected, JSON.stringify(colors)]);
  useEffect(() => {
    (ref.current as any)?.flow?.setNodes((old) =>
      old.map((n) => ({
        ...nodes.find((x) => x.id === n.id),
        position: n.position,
      })),
    );
  }, [nodes]);
  return (
    <div className="canvas" ref={ref}>
      <ReactFlow
        key={reset + "-" + visible.map((f) => f.path).join("|")}
        defaultNodes={nodes}
        edges={edges}
        nodesConnectable={false}
        deleteKeyCode={null}
        onNodeClick={(_, n) => pick(n.id)}
        minZoom={0.06}
        maxZoom={2}
        fitViewOptions={{ padding: 0.17, maxZoom: 1.25 }}
        fitView={!sync}
        viewport={sync}
        onViewportChange={change}
        onInit={(inst) => {
          inst.setNodes(nodes);
          (ref.current as any).flow = inst;
        }}
      >
        <Background color="#76799566" gap={20} />
        <Controls showInteractive={false} />
        <MiniMap
          style={{ width: 110, height: 75 }}
          pannable
          zoomable
          nodeColor="#a78bfa"
          maskColor="#7773"
        />
      </ReactFlow>
      <div className="tools row">
        {files.length > 80 && "80 nearest files"}
        <button title="Reset layout" onClick={() => set(reset + 1)}>
          <RotateCw />
        </button>
        <button
          title="Fullscreen"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : ref.current?.requestFullscreen()
          }
        >
          <Maximize />
        </button>
        <button
          title="Export PNG"
          onClick={async () =>
            download(
              "architecture.png",
              await toPng(ref.current!, {
                filter: (n) => !n.classList?.contains("tools"),
                skipFonts: true,
              }),
            )
          }
        >
          <Download />
        </button>
      </div>
    </div>
  );
}
export function Explorer({
  files,
  selected,
  pick,
  base,
  page,
}: {
  files: FileInfo[];
  selected: string;
  pick: Function;
  base: string;
  page: string;
}) {
  const [q, search] = useState(""),
    [lang, filter] = useState(""),
    [mode, set] = useState("File"),
    [line, show] = useState(0),
    [table, view] = useState(false);
  const f = files.find((x) => x.path === selected) || files[0];
  const deps = page === "dependencies";
  const incoming = related(files, f.path);
  const outgoing = useMemo(() => {
    const paths = new Map([[f.path, [f.path]]]);
    const index = new Map(files.map((x) => [x.path, x]));
    for (const [p, path] of paths)
      for (const t of index.get(p)?.links || [])
        if (!paths.has(t)) paths.set(t, [...path, t]);
    return paths;
  }, [files, f]);
  const cycles = [...outgoing.keys()].filter(
    (p) => p !== f.path && incoming.has(p),
  );
  const groups: Record<string, FileInfo[]> = {};
  for (const x of files) {
    if (
      (lang && x.language !== lang) ||
      ![x.path, ...x.symbols.map((s) => s.name)]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()) ||
      (["Function", "Class"].includes(mode) &&
        !x.symbols.some((s) => s.kind === mode))
    )
      continue;
    const folder = x.path.split("/").slice(0, -1).join("/") || "Root";
    (groups[folder] ??= []).push(x);
  }
  const select = (p, n = 0) => {
    pick(p);
    show(n);
  };
  return (
    <div className="stack">
      <div className="row">
        <input
          className="grow"
          placeholder="Search files or symbols"
          onChange={(e) => search(e.target.value)}
        />
        <select onChange={(e) => filter(e.target.value)}>
          <option value="">All languages</option>
          {[...new Set(files.map((x) => x.language))].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <select onChange={(e) => set(e.target.value)}>
          {["File", "Module", "Class", "Function"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        {deps && (
          <button onClick={() => view(!table)}>
            {table ? "Graph" : "Table"}
          </button>
        )}
      </div>
      <div className="explorer">
        <div className="card tree">
          <small>{mode} explorer</small>
          {Object.entries(groups).map(([dir, rows]) => (
            <details key={dir} open={mode !== "Module" || !!q}>
              <summary>
                <Folder />
                {dir}
              </summary>
              {rows.map((x) => (
                <div key={x.path}>
                  <button
                    className={x === f ? "active" : "ghost"}
                    onClick={() => select(x.path)}
                  >
                    {short(x.path)}
                  </button>
                  {x.symbols
                    .filter((s) => mode === s.kind || x === f)
                    .map((s, i) => (
                      <button
                        className="ghost muted"
                        key={i}
                        onClick={() => select(x.path, s.line)}
                      >
                        ↳ {s.name}
                      </button>
                    ))}
                </div>
              ))}
            </details>
          ))}
          {!Object.keys(groups).length && <p>No matches</p>}
        </div>
        {table ? (
          <div className="card stack scroll">
            <h3>Paths from {short(f.path)}</h3>
            {[...outgoing].slice(1).map(([p, a]) => (
              <button key={p} onClick={() => select(p)}>
                {a.length === 2 ? "Direct" : "Indirect"} ·{" "}
                {a.map(short).join(" → ")}
              </button>
            ))}
            {outgoing.size === 1 && "No internal imports"}
          </div>
        ) : (
          <Graph
            files={files}
            selected={f.path}
            pick={select}
            colors={Object.fromEntries(cycles.map((x) => [x, "#fb7185"]))}
          />
        )}
        <div className="card tree stack">
          <small>Inspector</small>
          <h3>{short(f.path)}</h3>
          <code>{f.path}</code>
          <p>
            {f.language} · {f.lines} lines · {f.symbols.length} symbols
          </p>
          <button className="primary" onClick={() => show(1)}>
            View source
          </button>
          {cycles.length > 0 && (
            <p role="alert">Cycle includes {cycles.map(short).join(", ")}</p>
          )}
          {["Incoming", "Outgoing"].map((label, i) => (
            <div key={label}>
              <small>{label}</small>
              {(i
                ? f.links
                : files
                    .filter((x) => x.links.includes(f.path))
                    .map((x) => x.path)
              ).map((p) => (
                <button key={p} onClick={() => select(p)}>
                  {short(p)}
                </button>
              ))}
            </div>
          ))}
          <p>
            {incoming.size - 1} dependents · {outgoing.size - 1} reachable files
          </p>
          <details>
            <summary>Imports ({f.imports.length})</summary>
            <pre>{f.imports.join("\n")}</pre>
          </details>
          {f.unknown.length > 0 && (
            <p>External or unresolved · {f.unknown.join(", ")}</p>
          )}
          {f.error && <p>{f.error}</p>}
          <a href={base + (deps ? "explorer" : "dependencies")}>
            {deps ? "Explore architecture" : "Trace dependencies"}
          </a>
          <a href={base + "impact"}>Analyze impact</a>
          <a href="#demo/assistant">Ask AI · Demo</a>
        </div>
      </div>
      {line > 0 && (
        <div className="overlay" onClick={() => show(0)}>
          <div
            className="card stack modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row between">
              {f.path}
              <button onClick={() => show(0)}>Close</button>
            </div>
            <Suspense fallback="Loading editor…">
              <Code value={f.code} language={f.language} line={line} />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  );
}
