import React from 'react';
import { CheckCircle2, Info, AlertTriangle, BellRing, X } from 'lucide-react';
import { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss?: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-3 left-3 right-3 sm:top-auto sm:left-auto sm:bottom-6 sm:right-6 z-50 flex flex-col gap-2.5 pointer-events-none sm:max-w-sm">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-2xl shadow-2xl border animate-[fadeIn_0.2s_ease-out] ${
            toast.isPush
              ? 'bg-[#170c33] text-white border-[#9c7afe]/60 ring-2 ring-[#6844c7]/35'
              : 'bg-[#0b041d] text-white border-[#6844c7]/35'
          }`}
        >
          <div className="mt-0.5 shrink-0">
            {toast.isPush ? (
              <div className="w-8 h-8 rounded-xl bg-[#6844c7] flex items-center justify-center shadow-sm">
                <BellRing className="w-4 h-4 text-white" />
              </div>
            ) : toast.variant === 'warning' ? (
              <AlertTriangle className="w-5 h-5 text-[#ffdadc]" />
            ) : toast.variant === 'info' ? (
              <Info className="w-5 h-5 text-[#9c7afe]" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-[#9c7afe]" />
            )}
          </div>

          <div className="flex flex-col flex-1 min-w-0">
            {toast.isPush && (
              <span className="text-[9px] font-black uppercase tracking-widest text-[#c4b0ff] mb-0.5">
                Notificación Push • CALIFORNIA
              </span>
            )}
            <span className="text-[13px] font-bold leading-snug text-white">
              {toast.title}
            </span>
            <span className="text-[11px] text-[#cec0e4] leading-relaxed">
              {toast.subtitle || 'CALIFORNIA Librería'}
            </span>
          </div>

          {onDismiss && (
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Cerrar notificación"
              className="p-1 rounded-lg text-[#cec0e4] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
};
