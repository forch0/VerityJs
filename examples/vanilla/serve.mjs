/**
 * Minimal static file server for the demo. Serves the repository root so the
 * import map in index.html can reach the built package bundles. No
 * dependencies; not for production use.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, normalize, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const port = Number(process.env.PORT ?? 8080);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  if (url.pathname === "/" || url.pathname === "") {
    // Redirect rather than serving in place, so relative asset paths
    // (./main.js) resolve under /examples/vanilla/ instead of /.
    res.writeHead(302, { location: "/examples/vanilla/index.html" });
    res.end();
    return;
  }
  const path = url.pathname;
  // Prevent directory traversal.
  const filePath = normalize(join(root, path));
  if (!filePath.startsWith(normalize(root))) {
    res.writeHead(403).end("forbidden");
    return;
  }
  try {
    const body = await readFile(filePath);
    res.writeHead(200, { "content-type": TYPES[extname(filePath)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
});

server.listen(port, () => {
  console.log(`VerityJS demo → http://localhost:${port}`);
});
