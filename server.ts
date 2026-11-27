import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_MODEL = 'gemini-2.5-flash-image';
const MAX_RETRIES = 3;

function createAiClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/generate-effect', async (req: Request, res: Response) => {
    const { prompt, inputFile } = req.body ?? {};

    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Bitte gib eine Beschreibung für den Effekt ein.' });
      return;
    }

    if (typeof inputFile !== 'string' || !inputFile.includes(',')) {
      res.status(400).json({ error: 'Ungültiges Bildformat.' });
      return;
    }

    const ai = createAiClient();
    if (!ai) {
      res.status(500).json({
        error: 'Gemini API-Schlüssel fehlt. Bitte prüfe deine Konfiguration unter Settings > Secrets.',
      });
      return;
    }

    const [header, base64Data] = inputFile.split(',');
    const mimeMatch = header.match(/data:(image\/[a-zA-Z0-9.+-]+);base64/);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

    let lastError: unknown = null;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: DEFAULT_MODEL,
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt.trim() },
                {
                  inlineData: {
                    data: base64Data,
                    mimeType,
                  },
                },
              ],
            },
          ],
        });

        const parts = response.candidates?.[0]?.content?.parts ?? [];
        const imagePart = parts.find((p) => p.inlineData?.data);

        if (!imagePart?.inlineData?.data) {
          throw new Error('Die KI konnte für diesen Effekt kein Bild zurückgeben.');
        }

        const outMime = imagePart.inlineData.mimeType || 'image/png';
        res.json({
          image: `data:${outMime};base64,${imagePart.inlineData.data}`,
        });
        return;
      } catch (err) {
        lastError = err;
        const message = err instanceof Error ? err.message : String(err);
        if (
          message.includes('API_KEY_INVALID') ||
          message.includes('PERMISSION_DENIED') ||
          message.includes('403') ||
          message.includes('400')
        ) {
          break;
        }
        if (attempt < MAX_RETRIES - 1) {
          await new Promise((resolve) =>
            setTimeout(resolve, 1000 * Math.pow(2, attempt))
          );
        }
      }
    }

    const errMessage =
      lastError instanceof Error ? lastError.message : 'Unbekannter Fehler bei der Bildgenerierung.';
    res.status(502).json({ error: errMessage });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CRAzY PFS FotoBOX server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
