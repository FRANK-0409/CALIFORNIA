declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let gaInitialized = false;

/**
 * Inicializa Google Analytics 4 si existe VITE_GA_MEASUREMENT_ID.
 * Vercel Analytics (<Analytics />) se monta directamente en App.tsx.
 */
export function initGoogleAnalytics(): void {
  if (gaInitialized || typeof window === 'undefined') return;
  const measurementId = (import.meta.env?.VITE_GA_MEASUREMENT_ID || '').trim();
  if (!measurementId) return;

  gaInitialized = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, { send_page_view: false });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
}

export function trackPageView(path: string, title?: string): void {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'page_view', {
      page_path: path,
      page_title: title || document.title,
    });
  }
}

export function trackEcommerceEvent(
  eventName:
    | 'view_item'
    | 'add_to_cart'
    | 'search'
    | 'begin_checkout'
    | 'purchase'
    | 'add_to_wishlist',
  params?: Record<string, string | number | boolean | undefined>
): void {
  if (typeof window === 'undefined') return;
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params || {});
  }
}
