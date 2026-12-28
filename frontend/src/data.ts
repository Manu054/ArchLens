export type FileInfo = {
  path: string;
  language: string;
  code: string;
  lines: number;
  links: string[];
  symbols: { name: string; line: number; kind: string }[];
  imports: string[];
  unknown: string[];
  error: string;
};
export type Run = {
  id: number;
  repo: number;
  name: string;
  branch: string;
  status: string;
  started: number;
  ended: number;
  detail: string;
  description: string;
  url: string;
  progress: number;
  stats: {
    skipped?: number;
    files: number;
    dependencies: number;
    classes: number;
    functions: number;
    lines: number;
    languages: Record<string, number>;
  };
};
export type User = {
  id: number;
  name: string;
  email: string;
  verified: boolean;
  preferences: Record<string, string>;
};
export async function api(
  path: string,
  body?: any,
  method = body ? "POST" : "GET",
) {
  const form = body instanceof FormData;
  const r = await fetch("/api/" + path, {
    method,
    headers: {
      "X-ArchLens": "1",
      ...(form ? {} : { "Content-Type": "application/json" }),
    },
    body: form ? body : JSON.stringify(body),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok)
    throw Error(
      typeof data?.detail == "string"
        ? data.detail
        : "Request failed. Check the server and try again.",
    );
  return data;
}
export function go(path: string) {
  location.hash = path;
}
export function download(name: string, url: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
export function related(files: FileInfo[], start: string) {
  const distances = new Map([[start, 0]]);
  for (const [p, d] of distances)
    for (const f of files)
      if (f.links.includes(p) && !distances.has(f.path))
        distances.set(f.path, d + 1);
  return distances;
}
export const short = (s: string) => s.split("/").pop()!;
export const palette = [
  "#ac8afa",
  "#6adcf8",
  "#51d7b1",
  "#f0b867",
  "#f28ba1",
  "#8899fa",
];
export const date = (time: number) =>
  time ? new Date(time * 1000).toLocaleString() : "Sample snapshot";
