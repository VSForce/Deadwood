import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach } from "vitest";

const owned = new Set<string>();
afterEach(() => {
  for (const path of owned) rmSync(path, { recursive: true, force: true });
  owned.clear();
});

export function project(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), "ghostcode-"));
  owned.add(root);
  for (const [name, source] of Object.entries(files)) {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  }
  return root;
}
