// A result is stale when the code or configuration that produced it changed.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Follow relative imports from an experiment file, so an engine change only
// makes the experiments that use it stale.
export function sourceHash(entry) {
  const seen = new Map();
  const visit = (file) => {
    if (seen.has(file)) return;
    const text = readFileSync(file, "utf8");
    seen.set(file, text);
    for (const m of text.matchAll(/from "(\.[^"]+)"/g)) visit(join(dirname(file), m[1]));
  };
  visit(entry);
  const h = createHash("sha256");
  for (const file of [...seen.keys()].sort()) h.update(file.slice(ROOT.length)).update(seen.get(file));
  return h.digest("hex").slice(0, 16);
}

export function experimentFile(id) {
  const name = readdirSync(join(ROOT, "experiments")).find((f) => f.startsWith(id.toLowerCase() + "-"));
  return join(ROOT, "experiments", name);
}
