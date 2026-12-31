import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig, motion } from "motion/react";
import {
  LayoutDashboard,
  History,
  FolderGit2,
  Plus,
  Settings,
  LogOut,
  PanelLeft,
  Search,
  Bell,
  BookOpen,
  LifeBuoy,
  Boxes,
  X,
} from "lucide-react";
import { Account } from "./Account";
import { Landing, features, Brand, Theme } from "./Landing";
import { Run, User, FileInfo, api, go } from "./data";
import { demo, sample } from "./demo";
import { Dashboard, Progress, Import } from "./Workspace";
import { Explorer } from "./Graph";
import {
  Assistant,
  Impact,
  Overview,
  Docs,
  Quality,
  LiveQuality,
  LiveVersions,
  Versions,
} from "./Insights";
import "@fontsource-variable/inter";
import "./style.css";
import "./studio.css";
const pages = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["repositories", "Repositories", FolderGit2],
  ["history", "Analysis history", History],
  ["overview", "Overview", Boxes],
  ...features.map(([s, I, d, p]) => [p, s, I] as const),
  ["docs", "Documentation", BookOpen],
  ["settings", "Settings", Settings],
  ["help", "Help", LifeBuoy],
] as const;
const help = [
  [
    "Getting started",
    "Create an account and click New analysis. For an instant tour, open the CommerceHub demo.",
  ],
  [
    "Importing code",
    "Paste a public GitHub repository URL, select a branch, or upload a ZIP under 12 MiB. Remove credentials first. Only supported UTF-8 source files are included.",
  ],
  [
    "Reading a map",
    "An arrow points from an importing file to its dependency. Select a file, then choose Dependencies to see indirect paths and cycles.",
  ],
  [
    "Keyboard shortcuts",
    "Ctrl or ⌘ + K opens navigation. Escape closes the search panel.",
  ],
  [
    "Why are files missing?",
    "Generated folders, hidden paths, large files and unsupported formats are excluded. Check coverage in Overview.",
  ],
  [
    "Terms and privacy notice",
    "Only upload code you are authorized to analyze. This prototype stores profile information and analyzed source snapshots in its database until you delete them. Remove repositories from Repositories or delete your account in Settings.",
  ],
];
function App() {
  const [hash, route] = useState(location.hash.slice(1)),
    [light, theme] = useState(localStorage.theme !== "dark"),
    [user, save] = useState<User | null>(),
    [runs, load] = useState<Run[]>([]),
    [files, data] = useState<FileInfo[]>([]),
    [selected, pick] = useState(""),
    [toast, notify] = useState(""),
    [error, fail] = useState(""),
    [version, bump] = useState(0),
    [menu, collapse] = useState(false),
    [modal, set] = useState(""),
    [query, search] = useState("");
  const [part, token, sub] = hash.split("/"),
    demoMode = part === "demo",
    real = part === "run",
    page = (real ? sub : demoMode ? token : part) || "";
  const run = demoMode ? demo : runs.find((r) => r.id === Number(token));
  const base = demoMode ? "#demo/" : "#run/" + token + "/";
  const repos = runs.filter(
    (r, i) => runs.findIndex((x) => x.repo === r.repo) === i,
  );
  const refresh = () => bump((v) => v + 1);
  const toggle = () => theme(!light);
  const problem = (e) => notify(String(e.reason || e));
  useEffect(() => {
    document.documentElement.classList.toggle("light", light);
    localStorage.theme = light ? "light" : "dark";
  }, [light]);
  useEffect(() => {
    const nav = () => {
      route(location.hash.slice(1));
      set("");
      collapse(false);
      fail("");
      window.scrollTo(0, 0);
    };
    const keys = (e) => {
      if (e.key === "Escape") set("");
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        search("");
        set("Search");
      }
    };
    window.addEventListener("hashchange", nav);
    window.addEventListener("keydown", keys);
    window.addEventListener("unhandledrejection", problem);
    api("me")
      .then(save)
      .catch(() => save(null));
  }, []);
  useEffect(() => {
    const t = setTimeout(() => notify(""), 4300);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    let active = true,
      t;
    if (!user) {
      load([]);
      return;
    }
    async function reload() {
      try {
        const rows: Run[] = await api("runs");
        if (active) {
          load(rows);
          if (rows.some((x) => !x.ended)) t = setTimeout(reload, 700);
        }
      } catch (e) {
        if (active) fail(String(e));
      }
    }
    reload();
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [user, version, hash]);
  useEffect(() => {
    let active = true;
    data([]);
    pick("");
    if (real && user && run?.status === "Complete")
      api("runs/" + run.id)
        .then((x) => {
          if (active) data(x);
        })
        .catch((e) => active && fail(String(e)));
    return () => {
      active = false;
    };
  }, [real, token, user?.id, run?.status, version]);
  const dataset = demoMode ? sample : files;
  const open = (path) => {
    pick(path);
    go(base.slice(1) + "explorer");
  };
  const title =
    pages.find((x) => x[0] === page)?.[1] ||
    {
      new: "New analysis",
      progress: "Analysis progress",
      onboarding: "Welcome",
    }[page] ||
    "Page not found";
  const link = (p: string) => {
    if (p === "assistant") return "#demo/" + p;
    if (
      [
        "overview",
        "explorer",
        "dependencies",
        "impact",
        "docs",
        "versions",
        "quality",
      ].includes(p)
    ) {
      const last = runs.find((x) => x.status === "Complete");
      return (
        (real || demoMode ? base : last ? "#run/" + last.id + "/" : "#demo/") +
        p
      );
    }
    return "#" + p;
  };
  const loading = <div className="empty pulse">Loading workspace…</div>;
  const account = (
    <Account
      key={page}
      {...{ page, token, user: user || undefined, save, notify }}
    />
  );
  const missing = (
    <div className="card">
      <h2>Page unavailable</h2>
      <a href="#">Return home</a>
    </div>
  );
  function content() {
    if (error)
      return (
        <div className="card">
          {error}
          <button
            onClick={() => {
              fail("");
              refresh();
            }}
          >
            Retry
          </button>{" "}
          <a href="#login">Sign in</a>
        </div>
      );
    if (page === "help")
      return (
        <div className="stack">
          {help.map(([q, a]) => (
            <details key={q} className="card" open>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
          <a href="#demo/explorer">Explore demo →</a>
        </div>
      );
    if (page === "new") return <Import />;
    if (page === "settings") return account;
    if (["dashboard", "repositories", "history"].includes(page))
      return <Dashboard {...{ repos, runs, user, page, refresh }} />;
    if (real && !run)
      return (
        <div className="card">
          Looking up this analysis… <a href="#history">Check history</a>
        </div>
      );
    if (!run) return missing;
    if (page === "progress" || run.status !== "Complete")
      return <Progress {...{ run, refresh }} />;
    if (!dataset.length) return loading;
    const props = { files: dataset, run, open, base, selected, pick, page };
    switch (page) {
      case "overview":
        return <Overview {...props} />;
      case "explorer":
      case "dependencies":
        return <Explorer {...props} />;
      case "impact":
        return <Impact {...props} />;
      case "versions":
        return demoMode ? (
          <Versions />
        ) : (
          <LiveVersions key={run.id} {...{ run, runs, files }} />
        );
      case "quality":
        return demoMode ? (
          <Quality />
        ) : (
          <LiveQuality key={run.id} {...{ run, open }} />
        );
      case "assistant":
        return demoMode ? <Assistant open={open} /> : missing;
      case "docs":
        return <Docs {...props} />;
      default:
        return missing;
    }
  }
  function render() {
    if (!hash) return <Landing {...{ light, toggle, user }} />;
    if (["login", "signup", "forgot", "reset", "verify"].includes(part))
      return account;
    if (user === undefined) return loading;
    if (!user && !demoMode && page !== "help")
      return (
        <Account key="login" page="login" token="" {...{ save, notify }} />
      );
    if (page === "onboarding") return account;
    return (
      <div className={"shell " + (menu ? "mini" : "")}>
        <aside>
          <Brand />
          <a className="btn primary" href={user ? "#new" : "#signup"}>
            <Plus />
            <span>New analysis</span>
          </a>
          {pages.map(([p, s, I], i) => (
            <div key={p}>
              {[0, 3, 11].includes(i) && (
                <small>
                  {i === 0 ? "Workspace" : i === 3 ? "Intelligence" : "Account"}
                </small>
              )}
              <a
                className={"item " + (page === p ? "active" : "")}
                title={s}
                href={link(p)}
              >
                <I />
                <span>{s}</span>
              </a>
            </div>
          ))}
          {user && (
            <button
              onClick={async () => {
                await api("logout", {});
                save(null);
                go("");
              }}
            >
              <LogOut />
              <span>Sign out</span>
            </button>
          )}
        </aside>
        <div className="workspace">
          <header className="row">
            <button
              className="ghost"
              aria-label="Toggle sidebar"
              onClick={() => collapse(!menu)}
            >
              <PanelLeft />
            </button>
            <select
              aria-label="Workspace"
              value={run?.id ?? -1}
              onChange={(e) =>
                go(
                  +e.target.value < 0
                    ? "dashboard"
                    : +e.target.value
                      ? "run/" + e.target.value + "/overview"
                      : "demo/overview",
                )
              }
            >
              <option value="-1">My workspace</option>
              <option value="0">CommerceHub · Demo</option>
              {repos
                .filter((r) => r.status === "Complete")
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} / {r.branch}
                  </option>
                ))}
              {real && run && !repos.includes(run) && (
                <option value={run.id}>
                  {run.name} #{run.id}
                </option>
              )}
            </select>
            <div className="grow" />
            <button
              title="Search"
              onClick={() => {
                search("");
                set("Search");
              }}
            >
              <Search />
              <span>Search workspace</span>
              <kbd>Ctrl K</kbd>
            </button>
            <Theme {...{ light, toggle }} />
            <button
              className="ghost"
              title="Notifications"
              onClick={() => set("Notifications")}
            >
              <Bell />
            </button>
            <a className="avatar" href={user ? "#settings" : "#login"}>
              {user?.name[0].toUpperCase() || "G"}
            </a>
          </header>
          <motion.main
            key={hash}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="row between heading">
              <h1>{page === "dashboard" ? "Workspace overview" : title}</h1>
              {demoMode ? (
                <a href={user ? "#dashboard" : "#signup"} className="chip">
                  Demo · CommerceHub / main ↗
                </a>
              ) : (
                ["repositories", "history"].includes(page) && (
                  <a className="btn primary" href="#new">
                    <Plus /> New analysis
                  </a>
                )
              )}
            </div>
            {content()}
          </motion.main>
        </div>
        {modal && (
          <div className="overlay" onClick={() => set("")}>
            <div
              className="card stack modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="row between">
                <h3>{modal}</h3>
                <button onClick={() => set("")}>
                  <X />
                </button>
              </div>
              {modal === "Search" ? (
                <>
                  <input
                    autoFocus
                    placeholder="Find pages and repositories"
                    onChange={(e) => search(e.target.value)}
                  />
                  {[
                    ...pages.map(([p, s]) => [s, link(p)]),
                    ...repos.map((r) => [r.name, "#run/" + r.id + "/overview"]),
                  ]
                    .filter(([s]) =>
                      s.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map(([s, l]) => (
                      <a key={l} href={l} onClick={() => set("")}>
                        {s}
                      </a>
                    ))}
                </>
              ) : !runs.length || user?.preferences.notifications === "off" ? (
                "No notifications"
              ) : (
                runs.slice(0, 6).map((r) => (
                  <a key={r.id} href={"#run/" + r.id + "/progress"}>
                    {r.name} · {r.status}
                  </a>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
  return (
    <MotionConfig reducedMotion="user">
      {render()}
      {toast && (
        <div className="card toast" role="status">
          {toast}
        </div>
      )}
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
