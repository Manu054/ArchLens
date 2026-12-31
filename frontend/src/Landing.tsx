import { Diagram, MapCard } from "./Diagram";

import {
  ArrowRight,
  Play,
  Sun,
  Moon,
  Database,
  Layers,
  Network,
  CodeXml,
  GitCompare,
  Activity,
  MessagesSquare,
  Route,
  Server,
  ShieldCheck,
  Box,
  Workflow,
  HardDrive,
  ChevronRight,
} from "lucide-react";
import { motion } from "motion/react";
export function Brand() {
  return (
    <a className="brand" href="#">
      <img width="36" src="/logo.svg" />
      <span>
        Arch<b>Lens</b>
      </span>
    </a>
  );
}
export function Theme({ light, toggle }) {
  return (
    <button className="ghost" aria-label="Switch theme" onClick={toggle}>
      {light ? <Moon /> : <Sun />}
    </button>
  );
}
export const features = [
  [
    "Architecture Explorer",
    Layers,
    "Navigate files, classes and functions on a connected map.",
    "explorer",
  ],
  [
    "Dependencies",
    Workflow,
    "Trace imports and uncover circular paths.",
    "dependencies",
  ],
  [
    "Change Impact",
    Route,
    "Find callers that may need a second look.",
    "impact",
  ],
  [
    "Version Comparison",
    GitCompare,
    "Compare structural changes between snapshots.",
    "versions",
  ],
  [
    "Code Quality",
    Activity,
    "Locate tightly coupled files and review suggestions.",
    "quality",
  ],
  [
    "AI Assistant · Demo",
    MessagesSquare,
    "Ask sample questions with source references.",
    "assistant",
  ],
] as const;
export function Landing({ light, toggle, user }) {
  const start = user ? "#new" : "#signup";
  return (
    <div className="landing">
      <nav>
        <Brand />
        <div className="row navlinks">
          {["Features", "How it works"].map((s, i) => (
            <button
              className="ghost"
              key={s}
              onClick={() =>
                document
                  .getElementById("sec" + i)
                  ?.scrollIntoView({ behavior: "smooth" })
              }
            >
              {s}
            </button>
          ))}
          <a href="#demo/explorer">Live demo</a>
          <a href="#help">Docs</a>
        </div>
        <div className="row">
          <Theme {...{ light, toggle }} />
          <a href={user ? "#dashboard" : "#login"}>
            {user ? "Dashboard" : "Sign in"}
          </a>
          <a className="btn primary" href={start}>
            Get started <ArrowRight />
          </a>
        </div>
      </nav>
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="hero"
      >
        <div className="copy">
          <small>Architecture explorer</small>
          <h1>
            Your codebase,
            <br />
            <em>mapped.</em>
          </h1>
          <p>
            Turn a repository into an interactive architecture map. Trace
            dependencies and see which files a change could affect.
          </p>
          <div className="row">
            <a className="btn primary" href={start}>
              Analyze a repository <ArrowRight />
            </a>
            <a className="btn" href="#demo/explorer">
              <Play /> Explore demo
            </a>
          </div>
        </div>
        <MapCard />
        <div className="grid3 foot">
          {[
            [
              Layers,
              "Map your architecture",
              "Explore modules, files and functions.",
            ],
            [
              Network,
              "Trace dependencies",
              "Follow imports across your project.",
            ],
            [
              Route,
              "Assess change impact",
              "Identify files that may need retesting.",
            ],
          ].map(([Icon, t, d]: any) => (
            <div key={t}>
              <Icon />
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </div>{" "}
      </motion.section>
      <section id="sec0">
        <small>CAPABILITIES</small>
        <h2>Explore your code from every angle.</h2>
        <div className="grid3">
          {features.map(([s, I, d, p], i) => (
            <a key={s} className="card" href={"#demo/" + p}>
              <I style={{ color: ["#9d82ff", "#58c7df", "#40bb91"][i % 3] }} />
              <h3>{s} ↗</h3>
              <p>{d}</p>
              <svg viewBox="0 0 250 60">
                {Array.from({ length: 7 }, (_, j) => (
                  <rect
                    key={j}
                    x={10 + j * 34}
                    y={25 + Math.sin(i + j) * 15}
                    rx="5"
                    width="24"
                    height="22"
                    fill="currentColor"
                    opacity={0.2 + j / 10}
                  />
                ))}
              </svg>
            </a>
          ))}
        </div>
      </section>
      <section id="sec1">
        <small>HOW IT WORKS</small>
        <h2>From repository to architecture.</h2>
        <div className="grid3">
          {[
            "Connect GitHub or upload a ZIP",
            "Parse symbols and imports",
            "Explore your architecture",
          ].map((s, i) => (
            <h3 key={s}>
              <b>0{i + 1} / </b>
              {s}
            </h3>
          ))}
        </div>
        <div className="card">
          <div className="row">
            <Server /> CommerceHub / Interactive demo
          </div>
          <Diagram />
          <a className="btn" href="#demo/overview">
            Open sample workspace <ArrowRight />
          </a>
        </div>
        <h2>Understand your next codebase faster.</h2>
        <a className="btn primary" href={start}>
          Get started <ArrowRight />
        </a>
      </section>
      <nav>
        <Brand />
        <a href="#help">Documentation</a>
      </nav>
    </div>
  );
}
