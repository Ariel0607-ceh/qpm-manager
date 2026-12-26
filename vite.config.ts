import path from "path"
import { Readable } from 'node:stream'
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"
import { inspectAttr } from 'kimi-plugin-inspect-react'
import qpm from './api/qpm.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [inspectAttr(), react(), {
    name: 'qpm-local-api',
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), '');
      for (const key of ['DATABASE_URL', 'QPM_ADMIN_USERNAME', 'QPM_ADMIN_PASSWORD']) {
        if (env[key]) process.env[key] ??= env[key];
      }
      server.middlewares.use('/api/qpm', async (incoming, outgoing) => {
        try {
          const headers = new Headers();
          for (const [key, value] of Object.entries(incoming.headers)) {
            if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
          }
          const method = incoming.method ?? 'GET';
          const init: RequestInit & { duplex?: 'half' } = { method, headers };
          if (method !== 'GET' && method !== 'HEAD') {
            init.body = Readable.toWeb(incoming) as RequestInit['body'];
            init.duplex = 'half';
          }
          const request = new Request(`http://${incoming.headers.host}/api/qpm`, init);
          const response = await qpm.fetch(request);
          outgoing.statusCode = response.status;
          response.headers.forEach((value, key) => outgoing.setHeader(key, value));
          outgoing.end(Buffer.from(await response.arrayBuffer()));
        } catch {
          outgoing.statusCode = 500;
          outgoing.end('QPM API request failed');
        }
      });
    },
  }],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
