import { FileInfo, Run } from "./data";
const paths = [
  "web/store.tsx",
  "api/gateway.ts",
  "services/auth.ts",
  "services/orders.ts",
  "services/payments.ts",
  "services/inventory.ts",
  "storage/postgres.ts",
  "storage/redis.ts",
  "services/notify.ts",
  "services/mail.ts",
];
const names = [
  "Store",
  "checkout",
  "authenticate",
  "placeOrder",
  "charge",
  "reserve",
  "query",
  "cache",
  "notify",
  "sendMail",
];
export function snapshot(version = 2): FileInfo[] {
  const edges = [
    [1],
    [2, 3],
    [7, 6],
    [4, 5, 6, version === 2 ? 8 : 9],
    version ? [6, 7] : [6],
    [6],
    [],
    [],
    [7],
    [],
  ];
  return paths.flatMap((path, i) => {
    if (i === (version === 2 ? 9 : 8)) return [];
    const links = edges[i].map((n) => paths[n]);
    const imports = edges[i].map(
      (n) =>
        "import { " + names[n] + " } from '../" + paths[n].split(".")[0] + "'",
    );
    const body = edges[i].map((n) => "  await " + names[n] + "(order)");
    const code = [
      ...imports,
      "",
      "export async function " + names[i] + "(order: string) {",
      '  if (!order) throw Error("Missing order")',
      ...body,
      "  return order",
      "}",
    ].join("\n");
    return [
      {
        path,
        links,
        imports,
        language: "TypeScript",
        lines: code.split("\n").length,
        code,
        symbols: [
          { kind: "Function", line: imports.length + 2, name: names[i] },
        ],
        unknown: [],
        error: "",
      },
    ];
  });
}
export const sample = snapshot();
export const demo: Run = {
  id: 0,
  repo: 0,
  name: "CommerceHub",
  branch: "main",
  started: 0,
  ended: 0,
  url: "",
  status: "Complete",
  progress: 100,
  detail: "",
  description: "Sample storefront and checkout services",
  stats: {
    files: sample.length,
    dependencies: sample.flatMap((f) => f.links).length,
    functions: sample.length,
    classes: 0,
    lines: sample.reduce((s, f) => s + f.lines, 0),
    languages: { TypeScript: sample.length },
  },
};
