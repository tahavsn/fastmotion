import path from "node:path";
import { createRequire } from "node:module";
import { createServer, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";

const VIRTUAL = "virtual:fastmotion-entry";
// Resolve the runtime from the renderer's own install, so a project only needs `fastmotion`
// (and react) as dependencies, however its package manager lays out node_modules.
const RUNTIME = createRequire(import.meta.url).resolve("@fastmotion/core/runtime");
const RESOLVED = "\0" + VIRTUAL;

const HTML = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>fastmotion</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/@id/${VIRTUAL}"></script>
  </body>
</html>`;

/** Serves a generated page that mounts the composition exported by `entry`. */
function fastmotionEntry(entry: string): Plugin {
  return {
    name: "fastmotion-entry",
    resolveId(id) {
      if (id === VIRTUAL) return RESOLVED;
    },
    load(id) {
      if (id !== RESOLVED) return;
      return [
        `import { mount } from ${JSON.stringify(RUNTIME)};`,
        `import comp from ${JSON.stringify(entry)};`,
        `if (!comp || !comp.component) throw new Error("fastmotion: ${path.basename(entry)} must default-export defineComposition({...})");`,
        `mount(comp);`,
      ].join("\n");
    },
    configureServer(server) {
      // Registered before Vite's own middlewares: the project has no index.html of its own.
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] !== "/") return next();
        server
          .transformIndexHtml(req.url, HTML)
          .then((html) => {
            res.setHeader("content-type", "text/html");
            res.end(html);
          })
          .catch(next);
      });
    },
  };
}

export interface StartedServer {
  url: string;
  close(): Promise<void>;
  vite: ViteDevServer;
}

export interface ServerOptions {
  port?: number;
  open?: boolean;
  /** Hot reload. Off for renders, so a file save can never reload a page mid-render. */
  hmr?: boolean;
}

export async function startServer(entry: string, { port = 0, open = false, hmr = true }: ServerOptions = {}): Promise<StartedServer> {
  const abs = path.resolve(entry);
  const vite = await createServer({
    configFile: false,
    root: path.dirname(abs),
    logLevel: "warn",
    clearScreen: false,
    plugins: [react(), fastmotionEntry(abs)],
    // Bound to localhost only; strict fs checks would block linked fastmotion checkouts.
    server: { port, strictPort: port !== 0, open, host: "127.0.0.1", hmr, watch: hmr ? {} : null, fs: { strict: false } },
    optimizeDeps: {
      // Pre-bundle up front, so Vite never reloads the page mid-render after finding new deps.
      include: ["react", "react-dom", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime"],
    },
    // One React for the whole page: the composition's and the runtime's must be the same copy.
    resolve: { dedupe: ["react", "react-dom"] },
  });
  await vite.listen();
  const addr = vite.httpServer?.address();
  if (!addr || typeof addr === "string") throw new Error("fastmotion: could not determine dev server address");
  return { url: `http://127.0.0.1:${addr.port}/`, close: () => vite.close(), vite };
}
