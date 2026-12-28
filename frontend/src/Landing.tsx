import { useState } from "react";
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
const items = [
  ["React Frontend", CodeXml, "#67d9fc"],
  ["API Gateway", Network, "#b99cff"],
  ["Auth Service", ShieldCheck, "#7fe2bd"],
  ["Order Service", Box, "#b99cff"],
  ["PostgreSQL", Database, "#75adff"],
  ["Redis Cache", HardDrive, "#ff987d"],
] as const;
export function Art() {
  const [hover, set] = useState(-1);
  return (
    <div className="art">
      <svg
        viewBox="0 0 1040 338"
        role="img"
        aria-label="Interactive sample architecture"
      >
        <defs>
          <linearGradient id="plate" x2=".35" y2="1">
            <stop stopColor="#c5abff" />
            <stop offset=".42" stopColor="#8855f5" />
            <stop offset="1" stopColor="#48249a" />
          </linearGradient>
          <linearGradient id="side">
            <stop stopColor="#371e78" />
            <stop offset=".49" stopColor="#ab86ff" />
            <stop offset=".52" stopColor="#6c3ed6" />
            <stop offset="1" stopColor="#2f1662" />
          </linearGradient>
          <pattern
            id="dots"
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="10" cy="10" r=".95" fill="currentColor" opacity=".21" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#dots)" opacity=".7" />
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            d="M520 80L710 174 520 268 330 174Z"
            fill="none"
            stroke="#9d77ff"
            strokeOpacity=".19"
            transform={
              "translate(520 174) scale(" +
              (1 + i * 0.22) +
              ") translate(-520 -174)"
            }
          />
        ))}
        {items.map(([name, Icon, c], i) => {
          const j = i % 3,
            right = i > 2,
            x = right ? (j === 1 ? 820 : 764) : j === 1 ? 40 : 96,
            y = 58 + j * 110;
          const path =
            "M" +
            (right ? x : x + 180) +
            " " +
            y +
            " h" +
            (right ? -48 : 48) +
            " C" +
            (right ? 640 : 400) +
            " " +
            y +
            " " +
            (right ? 680 : 360) +
            " 168 520 168";
          return (
            <g
              key={i}
              style={{
                opacity: hover < 0 || hover === i ? 1 : 0.28,
                transition: "opacity .3s",
              }}
              onMouseOver={() => set(i)}
              onMouseLeave={() => set(-1)}
            >
              <path
                id={"line" + i}
                d={path}
                stroke={c}
                fill="none"
                strokeWidth={hover === i ? 2 : 1.2}
                opacity=".68"
              />
              <circle
                r="3"
                fill={c}
                style={{ filter: "drop-shadow(0 0 5px " + c + ")" }}
              >
                <animateMotion
                  dur={3 + (i % 3) + "s"}
                  repeatCount="indefinite"
                  path={path}
                />
              </circle>
              <g transform={"translate(" + x + " " + (y - 27) + ")"}>
                <rect
                  width="180"
                  height="54"
                  rx="12"
                  fill="var(--card)"
                  stroke={hover === i ? c : "var(--line)"}
                />
                <rect
                  x="11"
                  y="10"
                  width="34"
                  height="34"
                  rx="8"
                  fill={c}
                  opacity=".12"
                />
                <Icon x={17} y={16} width={22} height={22} color={c} />
                <text
                  x="55"
                  y="32"
                  fill="currentColor"
                  fontSize="14"
                  fontWeight="550"
                >
                  {name}
                </text>
                <circle cx={right ? 0 : 180} cy={27} r="3" fill={c} />
              </g>
            </g>
          );
        })}
        <g className="float">
          {[2, 1, 0].map((i) => (
            <g
              key={i}
              transform={"translate(520 " + (132 + i * 34) + ")"}
              style={{ filter: "drop-shadow(0 8px 14px #7a41fb80)" }}
            >
              <path
                d="M-110 0V14Q-110 20 -100 25L-12 69Q0 75 12 69L100 25Q110 20 110 14V0"
                fill="url(#side)"
                stroke="#bb94ff"
              />
              <path
                d="M-100 -9L-12 -53Q0 -59 12 -53L100 -9Q120 0 100 10L12 54Q0 60 -12 54L-100 10Q-120 0 -100 -9"
                fill={i ? "#352066" : "url(#plate)"}
                stroke="#dcc6ff"
                strokeWidth="2"
              />
            </g>
          ))}
          <path
            d="M480 145L520 105 560 145 520 131"
            stroke="white"
            strokeWidth="8"
            strokeLinejoin="round"
            strokeLinecap="round"
            fill="none"
          />
          <ellipse
            cx="520"
            cy="133"
            rx="10"
            ry="6"
            fill="#855aff"
            stroke="white"
            strokeWidth="5"
          />
        </g>
      </svg>
    </div>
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
    "AI Assistant",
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
        <a className="chip" href="#demo/assistant">
          <span className="dot" /> AI-powered architecture intelligence{" "}
          <ChevronRight />
        </a>
        <h1>
          See the architecture
          <br />
          <em>behind your code.</em>
        </h1>
        <p>
          Turn complex repositories into interactive architecture maps. <br />
          Explore dependencies, understand changes, and navigate with
          confidence.
        </p>
        <div className="row center">
          <a href={start} className="btn primary">
            Analyze a repository <ArrowRight />
          </a>
          <a href="#demo/explorer" className="btn">
            <Play /> Explore live demo
          </a>
        </div>
        <Art />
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
          <Art />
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
