import 'dotenv/config';
import express, { Request, Response } from 'express';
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

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/reviews/summary', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        return res.status(500).json({
          error:
            'No se ha configurado GEMINI_API_KEY en el servidor. Configura la clave en Secrets para generar el análisis con IA.',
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
        model: 'gemini-4-hydrogen',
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
