import {
  Maximize2,
  Smartphone,
  Box,
  GitBranch,
  FolderGit2,
  FileCode2,
  Database,
  ShieldCheck,
  CodeXml,
  CloudUpload,
  Network,
  ShoppingBag,
  ChevronRight,
  ArrowUpRight,
  Clock,
  Plus,
  Check,
  Activity,
  Layers,
  Braces,
  Server,
} from "lucide-react";
export function Diagram() {
  const rows = [
    ["Storefront", "React", CodeXml, 50, 74],
    ["Mobile app", "React Native", Smartphone, 50, 254],
    ["API gateway", "FastAPI", Braces, 330, 74],
    ["Auth service", "OAuth 2.0", ShieldCheck, 330, 254],
    ["Database", "PostgreSQL", Database, 610, 74],
    ["Cache", "Redis", Layers, 610, 254],
  ];
  const routes = [
    "M250 114H330",
    "M250 294 H271 Q290 294 290 275 V133 Q290 114 309 114 H330",
    "M430 154 V254",
    "M530 114H610",
    "M530 294H610",
    "M530 114 H551 Q570 114 570 133 V275 Q570 294 589 294 H610",
  ];
  return (
    <svg
      role="img"
      aria-label="Sample CommerceHub service map"
      className="diagram"
      viewBox="0 0 900 410"
    >
      {routes.map((d, i) => (
        <g key={i}>
          <path
            d={d}
            stroke={i === 1 || i === 5 ? "#388864" : "#96b6a7"}
            strokeWidth="2.2"
            fill="none"
          />
          <circle r="4" fill="#278760">
            <animateMotion dur="3s" path={d} repeatCount="indefinite" />
          </circle>
        </g>
      ))}
      {rows.map(([name, sub, Icon, x, y]: any, i) => (
        <g key={name} transform={"translate(" + x + " " + y + ")"}>
          <rect width="200" height="80" rx="11" y="4" fill="#153e360b" />
          <rect
            width="200"
            height="80"
            rx="11"
            fill={i === 2 ? "#eef8ed" : "white"}
            stroke={i === 2 ? "#519166" : "#cbd8d3"}
            strokeWidth={i === 2 ? 2.2 : 1.5}
          />
          <rect
            x="14"
            y="18"
            width="43"
            height="44"
            rx="10"
            fill={
              [
                "#e6eefc",
                "#f2eafd",
                "#d4ebd7",
                "#fcf0d6",
                "#e5effa",
                "#fce8e1",
              ][i]
            }
          />
          <Icon
            x={23}
            y={27}
            width={25}
            height={25}
            color={
              [
                "#3565ac",
                "#8256bf",
                "#226645",
                "#ab7419",
                "#2f69a6",
                "#b95336",
              ][i]
            }
          />
          <text x={68} y={36} fontSize="17" fontWeight="610" fill="#1e302a">
            {name}
          </text>
          <text x={68} y={57} fontSize="14" fill="#63736c">
            {sub}
          </text>
          {i > 1 && i !== 3 && (
            <circle
              cx="0"
              cy="40"
              r="4"
              fill="#fff"
              stroke="#468263"
              strokeWidth="2"
            />
          )}
          {i < 4 && (
            <circle
              cx="200"
              cy="40"
              r="4"
              fill="#fff"
              stroke="#468263"
              strokeWidth="2"
            />
          )}
        </g>
      ))}
    </svg>
  );
}
export function MapCard() {
  return (
    <div className="card map">
      <div className="row between">
        <span className="row">
          <FolderGit2 /> CommerceHub · Demo{" "}
          <span className="muted branch">
            <GitBranch /> main
          </span>
        </span>
        <span className="row muted">
          <a aria-label="Explore sample graph" href="#demo/explorer">
            <Maximize2 />
          </a>
        </span>
      </div>
      <Diagram />
      <div className="row between">
        <span className="row muted">
          <i /> 6 components · 6 connections
        </span>
        <a className="row" href="#demo/explorer">
          Open explorer <ArrowUpRight />
        </a>
      </div>
    </div>
  );
}
