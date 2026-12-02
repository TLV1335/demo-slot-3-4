import type { IncomingMessage, ServerResponse } from "node:http";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf-8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

function createVercelAdapter(
  req: IncomingMessage,
  res: ServerResponse,
  query: Record<string, string>,
  body: unknown,
) {
  const vercelReq = Object.assign(req, { query, body });
  const vercelRes = {
    status(code: number) {
      res.statusCode = code;
      return vercelRes;
    },
    json(payload: unknown) {
      if (!res.headersSent) {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
      }
      res.end(JSON.stringify(payload));
      return vercelRes;
    },
  };
  return { vercelReq, vercelRes };
}

function localApiPlugin(): Plugin {
  return {
    name: "roombook-local-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlStr = req.url ?? "";
        if (!urlStr.startsWith("/api/")) {
          next();
          return;
        }

        const parsedUrl = new URL(urlStr, "http://localhost");
        const pathname = parsedUrl.pathname;
        const query: Record<string, string> = {};
        parsedUrl.searchParams.forEach((v, k) => {
          query[k] = v;
        });

        try {
          const body = req.method === "POST" ? await readJsonBody(req) : {};
          const { vercelReq, vercelRes } = createVercelAdapter(req, res, query, body);

          if (pathname === "/api/rooms") {
            const mod = await server.ssrLoadModule("/api/rooms.ts");
            await mod.default(vercelReq, vercelRes);
            return;
          }

          if (pathname === "/api/bookings") {
            const mod = await server.ssrLoadModule("/api/bookings/index.ts");
            await mod.default(vercelReq, vercelRes);
            return;
          }

          if (pathname === "/api/my-bookings") {
            const mod = await server.ssrLoadModule("/api/my-bookings.ts");
            await mod.default(vercelReq, vercelRes);
            return;
          }

          const cancelMatch = pathname.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
          if (cancelMatch?.[1]) {
            vercelReq.query.id = decodeURIComponent(cancelMatch[1]);
            const mod = await server.ssrLoadModule("/api/bookings/[id]/cancel.ts");
            await mod.default(vercelReq, vercelRes);
            return;
          }

          res.statusCode = 404;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ error: `Unknown API route: ${pathname}` }));
        } catch (err) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : "Internal local API error",
            }),
          );
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  Object.assign(process.env, env);

  return {
    plugins: [react(), localApiPlugin()],
  };
});
