/**
 * Verifies the runtime dependency rule: published packages must declare zero
 * runtime dependencies, and built bundles must not import bare specifiers
 * outside the workspace packages.
 *
 * Run after `pnpm build`. Exits non-zero on violation.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const packagesDir = join(root, "packages");

const ALLOWED_BARE_IMPORTS = new Set([
  "@verityjs/signals",
  "@verityjs/assessment",
  "@verityjs/transport",
  "@verityjs/browser",
]);

let failures = 0;

function fail(message) {
  failures += 1;
  console.error(`FAIL  ${message}`);
}

for (const dir of readdirSync(packagesDir)) {
  const pkgDir = join(packagesDir, dir);
  const pkgPath = join(pkgDir, "package.json");
  if (!existsSync(pkgPath)) continue;

  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));

  const runtimeDeps = Object.keys(pkg.dependencies ?? {});
  const illegal = runtimeDeps.filter((d) => !ALLOWED_BARE_IMPORTS.has(d));
  if (illegal.length > 0) {
    fail(`${pkg.name}: declares third-party runtime dependencies: ${illegal.join(", ")}`);
  }

  const distDir = join(pkgDir, "dist");
  if (!existsSync(distDir)) continue;

  for (const file of readdirSync(distDir)) {
    if (!/\.(js|mjs|cjs)$/.test(file)) continue;
    const code = readFileSync(join(distDir, file), "utf8");
    const importPattern = /(?:from|import|require)\s*\(?\s*["']([^"'.][^"']*)["']/g;
    let match;
    while ((match = importPattern.exec(code)) !== null) {
      const specifier = match[1];
      if (specifier.startsWith("node:")) {
        fail(
          `${pkg.name}/${file}: imports node builtin "${specifier}" (runtime must be browser-safe)`,
        );
      } else if (!ALLOWED_BARE_IMPORTS.has(specifier) && !specifier.startsWith("@verityjs/")) {
        fail(`${pkg.name}/${file}: imports external specifier "${specifier}"`);
      }
    }
  }
}

if (failures > 0) {
  console.error(`\n${failures} runtime dependency violation(s) found.`);
  process.exit(1);
}
console.log("Runtime dependency check passed: zero third-party runtime dependencies.");
