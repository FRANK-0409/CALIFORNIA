import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  ThumbsUp,
  AlertCircle,
  RefreshCw,
  TrendingUp,
  CheckCircle2,
  Info,
  Loader2,
  Tag,
} from 'lucide-react';
import { Product, ProductReview } from '../types';

export interface CommunitySentimentSummary {
  overallSentiment: 'Muy Positivo' | 'Positivo' | 'Mixto' | 'Crítico';
  sentimentScore: number;
  positivePercent: number;
  neutralPercent: number;
  negativePercent: number;
  summary: string;
  pros: string[];
  cons: string[];
  keywords: string[];
}

interface CommunityReviewsSummaryProps {
  product: Product;
  reviews: ProductReview[];
}

const SENTIMENT_STYLES: Record<
  CommunitySentimentSummary['overallSentiment'],
  { badge: string; bar: string }
> = {
  'Muy Positivo': {
    badge:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
    bar: 'text-emerald-600 dark:text-emerald-400',
  },
  Positivo: {
    badge:
      'bg-[#e8ddff] text-[#311f5e] dark:bg-[#311f5e] dark:text-[#e8ddff] border-[#c4b0ff]/60 dark:border-[#6844c7]/50',
    bar: 'text-[#6844c7] dark:text-[#c4b0ff]',
  },
  Mixto: {
    badge:
      'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
    bar: 'text-amber-600 dark:text-amber-400',
  },
  Crítico: {
    badge:
      'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
    bar: 'text-rose-600 dark:text-rose-400',
  },
};

function buildLocalSentimentFallback(
  product: Product,
  reviews: ProductReview[]
): CommunitySentimentSummary {
  const total = reviews.length;
  const posCount = reviews.filter((r) => r.rating >= 4).length;
  const neuCount = reviews.filter((r) => r.rating === 3).length;
  const negCount = reviews.filter((r) => r.rating <= 2).length;
  const positivePercent = Math.round((posCount / total) * 100);
  const neutralPercent = Math.round((neuCount / total) * 100);
  const negativePercent = Math.max(0, 100 - positivePercent - neutralPercent);
  const avgStars =
    reviews.reduce((sum, r) => sum + r.rating, 0) / Math.max(1, total);
  const sentimentScore = Math.min(100, Math.max(0, Math.round((avgStars / 5) * 100)));
  const overallSentiment: CommunitySentimentSummary['overallSentiment'] =
    avgStars >= 4.5
      ? 'Muy Positivo'
      : avgStars >= 3.6
      ? 'Positivo'
      : avgStars >= 2.5
      ? 'Mixto'
      : 'Crítico';

  const pros = reviews
    .filter((r) => r.rating >= 4)
    .slice(0, 3)
    .map((r) => `${r.authorName}: "${r.comment.slice(0, 90)}${r.comment.length > 90 ? '…' : ''}"`);
  const cons = reviews
    .filter((r) => r.rating <= 3)
    .slice(0, 2)
    .map((r) => `${r.authorName}: "${r.comment.slice(0, 90)}${r.comment.length > 90 ? '…' : ''}"`);

  const verifiedCount = reviews.filter((r) => r.verifiedPurchase).length;
  return {
    overallSentiment,
    sentimentScore,
    positivePercent,
    neutralPercent,
    negativePercent,
    summary: `Basado en ${total} ${total === 1 ? 'reseña escrita' : 'reseñas escritas'} (${verifiedCount} con compra verificada), la obra "${product.shortTitle}" mantiene una valoración media de ${avgStars.toFixed(1)}/5 estrellas entre los lectores de CALIFORNIA.`,
    pros: pros.length > 0 ? pros : ['Valoración favorable sobre la edición y calidad del ejemplar.'],
    cons,
    keywords: [product.categoryLabel, ...product.genre.split(/[,/·]+/).map((g) => g.trim()).filter(Boolean).slice(0, 3)],
  };
}

export const CommunityReviewsSummary: React.FC<CommunityReviewsSummaryProps> = ({
  product,
  reviews,
}) => {
  const [summaryData, setSummaryData] = useState<CommunitySentimentSummary | null>(null);
  const [isAiPowered, setIsAiPowered] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cacheRef = useRef<Record<string, CommunitySentimentSummary>>({});
  const cacheKey = `${product.sku}::${reviews.length}::${reviews[0]?.id || 'none'}`;

  const fetchSummary = useCallback(
    async (forceRefresh = false) => {
      if (reviews.length === 0) {
        setSummaryData(null);
        setErrorMsg(null);
        return;
      }

      if (!forceRefresh && cacheRef.current[cacheKey]) {
        setSummaryData(cacheRef.current[cacheKey]);
        setErrorMsg(null);
        return;
      }

      setIsLoading(true);
      setErrorMsg(null);

      try {
        const res = await fetch('/api/reviews/summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productTitle: product.title,
            categoryLabel: product.categoryLabel,
            rating: product.rating,
            reviews: reviews.map((r) => ({
              authorName: r.authorName,
              rating: r.rating,
              comment: r.comment,
              verifiedPurchase: r.verifiedPurchase,
              dateLabel: r.dateLabel,
            })),
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.fallback || typeof data?.summary !== 'string' || !data.summary.trim()) {
          throw new Error(
            typeof data?.error === 'string' && data.error.trim()
              ? data.error
              : `No se pudo generar el resumen (HTTP ${res.status}).`
          );
        }

        const normalized: CommunitySentimentSummary = {
          overallSentiment: data.overallSentiment || 'Positivo',
          sentimentScore: Math.min(100, Math.max(0, Number(data.sentimentScore) || 0)),
          positivePercent: Math.min(100, Math.max(0, Number(data.positivePercent) || 0)),
          neutralPercent: Math.min(100, Math.max(0, Number(data.neutralPercent) || 0)),
          negativePercent: Math.min(100, Math.max(0, Number(data.negativePercent) || 0)),
          summary: String(data.summary || ''),
          pros: Array.isArray(data.pros) ? data.pros : [],
          cons: Array.isArray(data.cons) ? data.cons : [],
          keywords: Array.isArray(data.keywords) ? data.keywords : [],
        };

        cacheRef.current[cacheKey] = normalized;
        setSummaryData(normalized);
        setIsAiPowered(true);
      } catch {
        const localFallback = buildLocalSentimentFallback(product, reviews);
        cacheRef.current[cacheKey] = localFallback;
        setSummaryData(localFallback);
        setIsAiPowered(false);
        setErrorMsg(null);
      } finally {
        setIsLoading(false);
      }
    },
    [cacheKey, product, reviews]
  );

  useEffect(() => {
    void fetchSummary(false);
  }, [fetchSummary]);

  if (reviews.length === 0) {
    return (
      <div className="rounded-2xl bg-gradient-to-br from-[#f5f3ef] to-[#efeeea] dark:from-[#120926] dark:to-[#1a1033] border border-[#e4e2de] dark:border-[#2d214a] p-5">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#6844c7]/15 dark:bg-[#6844c7]/30 text-[#6844c7] dark:text-[#c4b0ff] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#0b041d] dark:text-white">
                Lo que dice la comunidad
              </h3>
              <p className="text-[11px] text-[#7a757d] dark:text-[#a89bc2]">
                Análisis de sentimiento y resumen automático con IA
              </p>
            </div>
          </div>
        </div>
        <p className="text-[13px] text-[#49454d] dark:text-[#cec0e4] mt-2">
          Este título aún no tiene reseñas publicadas. Sé el primero en opinar abajo para que la IA genere el análisis de sentimiento de la comunidad.
        </p>
      </div>
    );
  }

  const sentimentStyle = summaryData
    ? SENTIMENT_STYLES[summaryData.overallSentiment] || SENTIMENT_STYLES.Positivo
    : SENTIMENT_STYLES.Positivo;

  const totalPct = summaryData
    ? summaryData.positivePercent +
      summaryData.neutralPercent +
      summaryData.negativePercent
    : 100;
  const posWidth =
    summaryData && totalPct > 0
      ? Math.round((summaryData.positivePercent / totalPct) * 100)
      : 0;
  const neuWidth =
    summaryData && totalPct > 0
      ? Math.round((summaryData.neutralPercent / totalPct) * 100)
      : 0;
  const negWidth = summaryData ? Math.max(0, 100 - posWidth - neuWidth) : 0;

  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#f8f5ff] via-[#fbf9f5] to-[#f5f3ef] dark:from-[#1c1138] dark:via-[#140b29] dark:to-[#120926] border border-[#d9ccf7] dark:border-[#392763] p-5 sm:p-6 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#6844c7] text-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[16px] font-extrabold text-[#0b041d] dark:text-white">
                Lo que dice la comunidad
              </h3>
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#6844c7]/15 dark:bg-[#6844c7]/35 text-[#5028ad] dark:text-[#e8ddff]">
                {isAiPowered ? 'Resumen IA' : 'Análisis Comunidad'}
              </span>
            </div>
            <p className="text-[11px] text-[#49454d] dark:text-[#a89bc2]">
              Análisis de sentimiento sobre {reviews.length}{' '}
              {reviews.length === 1 ? 'reseña de lector' : 'reseñas de lectores'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchSummary(true)}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#241b36] border border-[#e4e2de] dark:border-[#3c2c61] text-[12px] font-bold text-[#0b041d] dark:text-white hover:border-[#6844c7] transition-colors cursor-pointer disabled:opacity-60"
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6844c7]" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
          )}
          <span>{isLoading ? 'Analizando...' : 'Actualizar resumen'}</span>
        </button>
      </div>

      {/* Loading State */}
      {isLoading && !summaryData && (
        <div className="py-5 flex flex-col items-center justify-center gap-2 text-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#6844c7] dark:text-[#c4b0ff]" />
          <p className="text-[13px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
            Analizando opiniones y sentimiento con Gemini IA...
          </p>
        </div>
      )}

      {/* Error State */}
      {errorMsg && !isLoading && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-rose-800 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="text-[12px] leading-relaxed">
              <strong className="block font-bold">
                No se pudo generar el resumen inteligente
              </strong>
              <span>{errorMsg}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchSummary(true)}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-bold shrink-0 cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* AI Sentiment Analysis Body */}
      {summaryData && (
        <div className="space-y-4">
          {/* Score & Sentiment Distribution Bar */}
          <div className="bg-white/90 dark:bg-[#0b041d]/80 rounded-xl p-4 border border-[#efeeea] dark:border-[#2d214a] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className={`w-4 h-4 ${sentimentStyle.bar}`} />
                <span className="text-[12px] font-bold text-[#49454d] dark:text-[#cec0e4]">
                  Sentimiento general:
                </span>
                <span
                  className={`text-[12px] font-black px-2.5 py-0.5 rounded-full border ${sentimentStyle.badge}`}
                >
                  {summaryData.overallSentiment}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <ThumbsUp className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                <span className="text-[14px] font-black text-[#0b041d] dark:text-white tabular-nums">
                  {summaryData.sentimentScore}/100
                </span>
                <span className="text-[11px] text-[#7a757d] dark:text-[#a89bc2]">
                  índice positivo
                </span>
              </div>
            </div>

            {/* Segmented Sentiment Bar */}
            <div className="space-y-1.5">
              <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-[#efeeea] dark:bg-[#241b36]">
                {posWidth > 0 && (
                  <div
                    className="h-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${posWidth}%` }}
                  />
                )}
                {neuWidth > 0 && (
                  <div
                    className="h-full bg-amber-400 transition-all duration-500"
                    style={{ width: `${neuWidth}%` }}
                  />
                )}
                {negWidth > 0 && (
                  <div
                    className="h-full bg-rose-500 transition-all duration-500"
                    style={{ width: `${negWidth}%` }}
                  />
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#49454d] dark:text-[#cec0e4] tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Positivo: {posWidth}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  Neutral: {neuWidth}%
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  Crítico: {negWidth}%
                </span>
              </div>
            </div>
          </div>

          {/* Narrative Summary */}
          <p className="text-[13.5px] leading-relaxed text-[#1b1c1a] dark:text-[#f5f3ef] font-medium">
            {summaryData.summary}
          </p>

          {/* Pros & Considerations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {summaryData.pros.length > 0 && (
              <div className="rounded-xl bg-white/80 dark:bg-[#0b041d]/60 border border-emerald-200/70 dark:border-emerald-900/50 p-3.5 space-y-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
                  Lo que más destacan
                </span>
                <ul className="space-y-1.5">
                  {summaryData.pros.map((pro, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-[12px] text-[#1b1c1a] dark:text-[#e8ddff]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{pro}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-xl bg-white/80 dark:bg-[#0b041d]/60 border border-[#e4e2de] dark:border-[#2d214a] p-3.5 space-y-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#6844c7] dark:text-[#c4b0ff] block">
                Aspectos a considerar
              </span>
              {summaryData.cons.length > 0 ? (
                <ul className="space-y-1.5">
                  {summaryData.cons.map((con, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-[12px] text-[#49454d] dark:text-[#cec0e4]"
                    >
                      <Info className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                      <span>{con}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4] flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>Sin objeciones relevantes reportadas hasta ahora por los lectores.</span>
                </p>
              )}
            </div>
          </div>

          {/* Topic Keywords */}
          {summaryData.keywords.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-bold text-[#7a757d] dark:text-[#a89bc2] inline-flex items-center gap-1 mr-1">
                <Tag className="w-3 h-3" /> Temas clave:
              </span>
              {summaryData.keywords.map((kw, idx) => (
                <span
                  key={idx}
                  className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white dark:bg-[#241b36] border border-[#e4e2de] dark:border-[#3a2a5e] text-[#49454d] dark:text-[#e8ddff]"
                >
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
