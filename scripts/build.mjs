import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { build } from "esbuild";

const output = "apps/vscode/dist";
const mcp = "apps/mcp/dist/deadwood-mcp.cjs";
mkdirSync("dist", { recursive: true });
mkdirSync(output, { recursive: true });
const inputs = new Set();
async function bundle(source, outfile) {
  const { metafile } = await build({
    entryPoints: [source],
    outfile,
    metafile: true,
    platform: "node",
    target: "node22",
    format: "cjs",
    bundle: true,
    external: ["vscode"],
    legalComments: "inline",
    minifyWhitespace: true,
  });
  for (const path of Object.keys(metafile.inputs)) inputs.add(path);
}

await bundle("apps/mcp/src/index.ts", mcp);
copyFileSync(mcp, join(output, "deadwood-mcp.cjs"));
copyFileSync("docs/assets/deadwood.png", join(output, "deadwood.png"));
copyFileSync("LICENSE", "apps/vscode/LICENSE");
await bundle("apps/vscode/src/extension.ts", join(output, "extension.cjs"));
await bundle("apps/vscode/src/worker.ts", join(output, "worker.cjs"));

const packages = new Set();
const notices = [readFileSync("LICENSE", "utf8")];
for (const input of inputs) {
  if (!input.includes("node_modules/")) continue;
  let folder = dirname(input);
  while (folder !== dirname(folder)) {
    const manifest = join(folder, "package.json");
    if (existsSync(manifest) && JSON.parse(readFileSync(manifest, "utf8")).name) break;
    folder = dirname(folder);
  }
  if (packages.has(folder)) continue;
  packages.add(folder);
  const pkg = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
  const names = [
    "LICENSE",
    "LICENSE.txt",
    "LICENSE.md",
    "LICENSE-MIT",
    "LICENSE-MIT.txt",
    "LICENSE-MIT.md",
    "LICENSE.txt.md",
    "license",
    "license.md",
    "LICENCE",
    "NOTICE",
    "NOTICE.txt",
    "ThirdPartyNoticeText.txt",
  ];
  const texts = names
    .filter((n) => existsSync(join(folder, n)))
    .map((n) => readFileSync(join(folder, n), "utf8"));
  if (!texts.length) throw new Error(`Missing dependency notice for ${pkg.name}`);
  notices.push([pkg.name, pkg.version, ...new Set(texts)].join("\n"));
}
writeFileSync(join(output, "THIRD-PARTY-NOTICES.txt"), notices.join("\n\n"));
copyFileSync(join(output, "THIRD-PARTY-NOTICES.txt"), "apps/mcp/dist/THIRD-PARTY-NOTICES.txt");
