import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createExpressApp } from './server/app.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function createServer() {
  const app = createExpressApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      const MIME_TYPES: Record<string, string> = {
        '.html': 'text/html; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.mjs': 'application/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.txt': 'text/plain; charset=utf-8',
        '.xml': 'application/xml; charset=utf-8',
        '.avif': 'image/avif',
        '.webp': 'image/webp',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.mp4': 'video/mp4',
        '.webm': 'video/webm',
      };

      const setStaticCacheHeader = (res: Response, reqPath: string) => {
        if (
          reqPath.startsWith('/assets/opt/') ||
          /^\/assets\/[^/]+-[a-zA-Z0-9_-]{6,}\.(js|css|woff2?|avif|webp)$/.test(reqPath)
        ) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (reqPath.startsWith('/assets/') || reqPath.startsWith('/src/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=2592000');
        } else if (reqPath === '/robots.txt' || reqPath === '/sitemap.xml') {
          res.setHeader('Cache-Control', 'public, max-age=86400');
        } else if (reqPath === '/' || reqPath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache, max-age=0, must-revalidate');
        }
      };

      app.use((req: Request, res: Response, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          next();
          return;
        }
        const cleanPath = decodeURIComponent(req.path);
        const relPath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
        const resolved = path.resolve(distDir, relPath);
        if (!resolved.startsWith(distDir + path.sep) && resolved !== distDir) {
          next();
          return;
        }
        if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
          next();
          return;
        }

        const ext = path.extname(resolved).toLowerCase();
        const mime = MIME_TYPES[ext];
        if (mime) {
          res.setHeader('Content-Type', mime);
        }
        setStaticCacheHeader(res, cleanPath);

        const acceptEncoding = String(req.headers['accept-encoding'] || '');
        if (acceptEncoding.includes('br') && fs.existsSync(`${resolved}.br`)) {
          res.setHeader('Content-Encoding', 'br');
          res.setHeader('Vary', 'Accept-Encoding');
          res.sendFile(`${resolved}.br`);
          return;
        }
        if (acceptEncoding.includes('gzip') && fs.existsSync(`${resolved}.gz`)) {
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.sendFile(`${resolved}.gz`);
          return;
        }
        next();
      });

      app.use(
        express.static(distDir, {
          setHeaders(res, filePath) {
            const rel = '/' + path.relative(distDir, filePath).replace(/\\/g, '/');
            setStaticCacheHeader(res, rel);
          },
        })
      );

      app.get('*', (req: Request, res: Response) => {
        const indexFile = path.join(distDir, 'index.html');
        res.setHeader('Cache-Control', 'no-cache, max-age=0, must-revalidate');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        const acceptEncoding = String(req.headers['accept-encoding'] || '');
        if (acceptEncoding.includes('br') && fs.existsSync(`${indexFile}.br`)) {
          res.setHeader('Content-Encoding', 'br');
          res.setHeader('Vary', 'Accept-Encoding');
          res.sendFile(`${indexFile}.br`);
          return;
        }
        if (acceptEncoding.includes('gzip') && fs.existsSync(`${indexFile}.gz`)) {
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.sendFile(`${indexFile}.gz`);
          return;
        }
        res.sendFile(indexFile);
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KOVA Atelier fashion store server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start KOVA Atelier server:', err);
  process.exit(1);
});
