import React from 'react';
import {
  Truck,
  CreditCard,
  ShieldCheck,
  HelpCircle,
  FileText,
  BadgeCheck,
  Bookmark,
  Globe,
  MessageSquare,
  Mail,
} from 'lucide-react';
import { CategoryKey, PageRoute } from '../types';
import { BrandLogo } from './BrandLogo';
import type { SupportTab } from './SupportWidget';

interface StoreFooterProps {
  onNavigate: (route: PageRoute, category?: CategoryKey | 'all') => void;
  onOpenSupport: (tab?: SupportTab) => void;
  onOpenComplaintsBook?: () => void;
}

export const StoreFooter: React.FC<StoreFooterProps> = ({
  onNavigate,
  onOpenSupport,
  onOpenComplaintsBook,
}) => {
  return (
    <footer className="w-full bg-[#f5f3ef] dark:bg-[#120926] mt-10 border-t border-[#e4e2de]/60 dark:border-[#241b36] transition-colors">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-12 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
          {/* Column 1: Brand */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <BrandLogo variant="constellation" className="h-11 w-auto" />
            </div>
            <p className="text-[14px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed">
              Librería independiente de referencia en Perú. Especialistas en manga de importación, novelas ligeras, novela gráfica y selección editorial de culto.
            </p>
            <div className="flex items-center gap-3 text-[#6844c7] dark:text-[#c4b0ff] pt-1">
              <button
                type="button"
                aria-label="Favoritos"
                onClick={() => onNavigate('catalogo', 'all')}
                className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer"
              >
                <Bookmark className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Web"
                onClick={() => onNavigate('inicio')}
                className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Atención al Lector"
                onClick={() => onOpenSupport('chat')}
                className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Enviar Consulta"
                onClick={() => onOpenSupport('ticket')}
                className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer"
              >
                <Mail className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Column 2: Catalogo Curado */}
          <div>
            <h4 className="text-[17px] font-bold text-[#0b041d] dark:text-white mb-4">
              Catálogo Curado
            </h4>
            <ul className="space-y-2 text-[#49454d] dark:text-[#cec0e4] text-[14px]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalogo', 'mangas')}
                  className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Mangas Populares &amp; Seinen
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalogo', 'novelas-ligeras')}
                  className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Novelas Ligeras (Light Novels)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalogo', 'comics')}
                  className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Cómics y Novelas Gráficas
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalogo', 'libros')}
                  className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Ficción &amp; Literatura Contemporánea
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('catalogo', 'accesorios')}
                  className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Separadores &amp; Accesorios
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('ofertas')}
                  className="hover:text-[#0b041d] dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  Ofertas de Temporada
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Atencion & Envios */}
          <div>
            <h4 className="text-[17px] font-bold text-[#0b041d] dark:text-white mb-4">
              Atención &amp; Envíos
            </h4>
            <ul className="space-y-2.5 text-[#49454d] dark:text-[#cec0e4] text-[14px]">
              <li className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#6844c7] dark:text-[#9c7afe] shrink-0" />
                <span>Envíos a Lima y provincias</span>
              </li>
              <li className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#6844c7] dark:text-[#9c7afe] shrink-0" />
                <span>Pago tienda (Tarjeta / Yape / Plin)</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#6844c7] dark:text-[#9c7afe] shrink-0" />
                <span>Garantía de empaque seguro</span>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenSupport('faq')}
                  className="hover:text-[#0b041d] dark:hover:text-white transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-[#6844c7] dark:text-[#9c7afe] shrink-0" />
                  <span>Preguntas Frecuentes (FAQ)</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenSupport('ticket')}
                  className="hover:text-[#0b041d] dark:hover:text-white transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#6844c7] dark:text-[#9c7afe] shrink-0" />
                  <span>Atención al Cliente &amp; Consultas</span>
                </button>
              </li>
              {onOpenComplaintsBook && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenComplaintsBook}
                    className="hover:text-[#0b041d] dark:hover:text-white transition-colors flex items-center gap-2 cursor-pointer font-bold text-[#6844c7] dark:text-[#c4b0ff]"
                  >
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>Libro de Reclamaciones Virtual</span>
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* Column 4: Tipo de Comercio & Proyecto */}
          <div className="space-y-4">
            <h4 className="text-[17px] font-bold text-[#0b041d] dark:text-white mb-4">
              Tipo de Comercio &amp; Proyecto
            </h4>
            <div className="bg-[#efeeea] dark:bg-[#1b1133] p-4 rounded-xl space-y-2 border border-transparent dark:border-[#2d214a]">
              <span className="text-[11px] font-bold bg-[#9c7afe] text-[#310082] px-2.5 py-0.5 rounded-full inline-block">
                Comercio B2C Omnicanal
              </span>
              <p className="text-[13px] font-semibold text-[#0b041d] dark:text-white">
                Venta directa al consumidor (Retail Editorial) con envío nacional y retiro en tienda.
              </p>
              <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                CALIFORNIA Lima · Venta B2C · Comprobantes Boleta / Factura SUNAT.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Row */}
        <div className="pt-8 mt-4 border-t border-[#e4e2de] dark:border-[#241b36] flex flex-col md:flex-row items-center justify-between gap-4 text-[13px] font-semibold text-[#49454d] dark:text-[#cec0e4]">
          <div className="flex items-center gap-2">
            <BadgeCheck className="w-4 h-4 text-[#6844c7] dark:text-[#9c7afe]" />
            <span>Copyright © CALIFORNIA 2026. Todos los derechos reservados.</span>
          </div>
          <div className="flex items-center gap-4">
            <span>
              Moneda oficial: <strong className="text-[#0b041d] dark:text-white">Soles (S/.)</strong>
            </span>
            <span>Lima, Perú</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
