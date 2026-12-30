// Runtime: Vercel Node.js Serverless Function (NOT Edge middleware).
// All password hashing/verification (scrypt / bcrypt) and Node crypto run exclusively here.
import type { Request, Response } from 'express';
import { createExpressApp } from '../server/app.js';

let cachedApp: ReturnType<typeof createExpressApp> | null = null;

function getApp() {
  if (!cachedApp) {
    cachedApp = createExpressApp();
  }
  return cachedApp;
}

export default function handler(req: Request, res: Response) {
  try {
    const app = getApp();
    return app(req, res);
  } catch (err) {
    const safeName = err instanceof Error ? err.name : 'Error';
    const safeCode =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    console.error('[kova-api] Handler error:', safeName, safeCode);
    if (!res.headersSent) {
      res.status(500).json({
        error:
          'The authentication server encountered an unexpected error. Please check server logs and try again.',
        code: 'API_HANDLER_ERROR',
      });
    }
  }
}
