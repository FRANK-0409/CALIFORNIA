import 'dotenv/config';
import express, { Request, Response } from 'express';
import os from 'os';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface ReviewPayloadItem {
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase?: boolean;
  dateLabel?: string;
}

interface ReviewSummaryRequestBody {
  productTitle?: string;
  categoryLabel?: string;
  rating?: number;
  reviews?: ReviewPayloadItem[];
}

interface QrPaySession {
  sessionId: string;
  refCode: string;
  wallet: 'Yape' | 'Plin';
  amount: number;
  itemsSummary: string;
  customerName: string;
  status: 'pending' | 'paid' | 'expired';
  operationCode?: string;
  createdAt: number;
  expiresAt: number;
  paidAt?: number;
}

const qrPaySessions = new Map<string, QrPaySession>();

function getLocalLanIp(): string | null {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    const entries = interfaces[name] || [];
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        return entry.address;
      }
    }
  }
  return null;
}

function pruneExpiredQrSessions() {
  const now = Date.now();
  for (const [id, session] of qrPaySessions.entries()) {
    if (now - session.createdAt > 30 * 60 * 1000) {
      qrPaySessions.delete(id);
    } else if (session.status === 'pending' && now > session.expiresAt) {
      session.status = 'expired';
    }
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/reviews/summary', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.status(200).json({
          configured: false,
          fallback: true,
        });
      }

      const body = (req.body || {}) as ReviewSummaryRequestBody;
      const productTitle = String(body.productTitle || '').trim();
      const categoryLabel = String(body.categoryLabel || 'Obra').trim();
      const productRating = Number(body.rating || 5);
      const reviews = Array.isArray(body.reviews) ? body.reviews : [];

      if (!productTitle) {
        return res.status(400).json({
          error: 'Falta el título del producto para analizar sus reseñas.',
        });
      }

      if (reviews.length === 0) {
        return res.status(400).json({
          error: 'Este producto aún no cuenta con reseñas para resumir.',
        });
      }

      const formattedReviews = reviews
        .slice(0, 40)
        .map((r, idx) => {
          const stars = Math.min(5, Math.max(1, Number(r.rating) || 5));
          const verified = r.verifiedPurchase ? ' [Compra verificada]' : '';
          return `${idx + 1}. ${r.authorName || 'Lector'} (${stars}/5${verified}): "${String(r.comment || '').trim()}"`;
        })
        .join('\n');

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          `Analiza las siguientes reseñas reales de clientes en Perú para el producto "${productTitle}" (Categoría: ${categoryLabel}, Calificación promedio: ${productRating.toFixed(1)}/5).`,
          `Reseñas de la comunidad:\n${formattedReviews}`,
          `Genera en español natural y objetivo un resumen para el bloque "Lo que dice la comunidad", evaluando el sentimiento general, porcentajes aproximados (que sumen 100), puntos fuertes destacados por los compradores, aspectos a considerar o mejoras mencionadas (si no hay críticas, devuelve lista vacía o un detalle menor mencionado) y palabras clave temáticas.`,
        ].join('\n\n'),
        config: {
          systemInstruction:
            'Eres un analista de reseñas de e-commerce literario en Perú (CALIFORNIA Libros & Manga). Responde exclusivamente con datos fieles a las reseñas proporcionadas, en español claro, conciso y útil para compradores.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallSentiment: {
                type: Type.STRING,
                enum: ['Muy Positivo', 'Positivo', 'Mixto', 'Crítico'],
              },
              sentimentScore: {
                type: Type.NUMBER,
                description: 'Puntuación de sentimiento de 0 a 100.',
              },
              positivePercent: {
                type: Type.NUMBER,
                description: 'Porcentaje de reseñas positivas (0 a 100).',
              },
              neutralPercent: {
                type: Type.NUMBER,
                description: 'Porcentaje de reseñas neutrales (0 a 100).',
              },
              negativePercent: {
                type: Type.NUMBER,
                description: 'Porcentaje de reseñas críticas o negativas (0 a 100).',
              },
              summary: {
                type: Type.STRING,
                description: 'Resumen de 2 a 3 oraciones de lo que opina la comunidad.',
              },
              pros: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Entre 2 y 4 puntos positivos mencionados en las reseñas.',
              },
              cons: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Entre 0 y 3 puntos a considerar o críticas mencionadas.',
              },
              keywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Entre 3 y 5 etiquetas cortas sobre los temas más mencionados.',
              },
            },
            required: [
              'overallSentiment',
              'sentimentScore',
              'positivePercent',
              'neutralPercent',
              'negativePercent',
              'summary',
              'pros',
              'cons',
              'keywords',
            ],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        return res.status(502).json({
          error: 'El modelo de IA devolvió una respuesta vacía.',
        });
      }

      const parsed = JSON.parse(rawText);
      return res.json(parsed);
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : 'Error inesperado al consultar el análisis de reseñas con Gemini.';
      const statusCode =
        typeof (error as { status?: number })?.status === 'number'
          ? (error as { status: number }).status
          : 500;
      console.error('[/api/reviews/summary] Error:', error);
      return res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
        error: message,
      });
    }
  });

  app.get('/api/qr-pay/network', (_req: Request, res: Response) => {
    const lanIp = getLocalLanIp();
    return res.json({
      lanIp,
      port: PORT,
      originHint: lanIp ? `http://${lanIp}:${PORT}` : null,
    });
  });

  app.post('/api/qr-pay/sessions', (req: Request, res: Response) => {
    pruneExpiredQrSessions();
    const body = (req.body || {}) as {
      wallet?: string;
      amount?: number;
      refCode?: string;
      itemsSummary?: string;
      customerName?: string;
    };

    const amount = Number(body.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'El monto debe ser mayor a S/ 0.00.' });
    }

    const wallet = body.wallet === 'Plin' ? 'Plin' : 'Yape';
    const sessionId = crypto.randomBytes(6).toString('hex');
    const now = Date.now();
    const session: QrPaySession = {
      sessionId,
      refCode: String(body.refCode || `CAL-${Math.floor(1000 + Math.random() * 9000)}`).trim(),
      wallet,
      amount: Number(amount.toFixed(2)),
      itemsSummary: String(body.itemsSummary || 'Pedido en CALIFORNIA Libros & Manga').slice(0, 180),
      customerName: String(body.customerName || 'Cliente CALIFORNIA').slice(0, 80),
      status: 'pending',
      createdAt: now,
      expiresAt: now + 10 * 60 * 1000,
    };

    qrPaySessions.set(sessionId, session);
    return res.status(201).json(session);
  });

  app.get('/api/qr-pay/sessions/:sessionId', (req: Request, res: Response) => {
    pruneExpiredQrSessions();
    const sessionId = String(req.params.sessionId || '').trim();
    const session = qrPaySessions.get(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Sesión de pago QR no encontrada o expirada.' });
    }
    return res.json(session);
  });

  app.post('/api/qr-pay/sessions/:sessionId/confirm', (req: Request, res: Response) => {
    pruneExpiredQrSessions();
    const sessionId = String(req.params.sessionId || '').trim();
    const session = qrPaySessions.get(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Sesión de pago QR no encontrada o expirada.' });
    }
    if (session.status === 'expired') {
      return res.status(410).json({ error: 'Este QR ya expiró. Renuévalo en la tienda.' });
    }

    const body = (req.body || {}) as { wallet?: string };
    if (body.wallet === 'Yape' || body.wallet === 'Plin') {
      session.wallet = body.wallet;
    }

    if (session.status !== 'paid') {
      session.status = 'paid';
      session.operationCode = String(Math.floor(100000 + Math.random() * 900000));
      session.paidAt = Date.now();
    }

    return res.json(session);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CALIFORNIA server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
