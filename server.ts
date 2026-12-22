import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { AnalyzeRequestPayload } from './src/types/verification.ts';
import { runVerificationPipeline } from './server/pipeline.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const distPath = path.resolve(__dirname, 'dist');
const isProduction =
  process.env.NODE_ENV === 'production' ||
  (process.env.npm_lifecycle_event === 'start' && fs.existsSync(path.join(distPath, 'index.html')));

function isAllowedExtensionOrAppOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  if (origin.startsWith('chrome-extension://')) return true;
  if (process.env.APP_URL && origin === process.env.APP_URL.replace(/\/+$/, '')) return true;
  if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) return true;
  return false;
}

async function createServer() {
  const app = express();

  app.use(express.json({ limit: '28mb' }));

  // Scoped CORS for the CipherPol Chrome extension & same-origin app
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (isAllowedExtensionOrAppOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin!);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.get('/api/health', (_req, res) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      status: 'ok',
      service: 'CipherPol Multimodal Verification API',
      pipeline: '4-stage / 10-agent SSE',
      geminiConfigured,
    });
  });

  // Live SSE streaming verification endpoint
  app.post('/api/analyze/stream', async (req, res) => {
    const payload = (req.body ?? {}) as AnalyzeRequestPayload;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const abortController = new AbortController();
    let closed = false;

    // In Node 18+/22+ Express POST handlers, req.on('close') fires as soon as
    // the request body finishes reading. Listening on res.on('close') tracks
    // actual client disconnects before the response ends.
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
        abortController.abort();
      }
    });

    const keepAlive = setInterval(() => {
      if (!closed && !res.writableEnded) {
        res.write(': keep-alive\n\n');
      }
    }, 12000);

    const writeEvent = (data: unknown) => {
      if (closed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    try {
      await runVerificationPipeline(payload, writeEvent, abortController.signal);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unexpected server error during verification.';
      console.error('[CipherPol /api/analyze/stream error]', error);
      writeEvent({ type: 'error', error: message });
    } finally {
      clearInterval(keepAlive);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Standard JSON verification endpoint (used by Chrome extension and direct API callers)
  app.post('/api/analyze', async (req, res) => {
    try {
      const payload = (req.body ?? {}) as AnalyzeRequestPayload;
      const report = await runVerificationPipeline(payload, () => {
        // Non-streaming endpoint collects final report directly
      });
      return res.json({ report });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unexpected server error during verification.';
      const lower = message.toLowerCase();
      const status =
        message.includes('Please enter') ||
        message.includes('Please upload') ||
        message.includes('Unsupported') ||
        message.includes('exceeds') ||
        message.includes('Malformed') ||
        message.includes('empty')
          ? 400
          : message.includes('GEMINI_API_KEY')
            ? 503
            : lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')
              ? 429
              : 500;
      console.error('[CipherPol /api/analyze error]', error);
      return res.status(status).json({ error: message });
    }
  });

  if (isProduction) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CipherPol server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start CipherPol server:', err);
  process.exit(1);
});
