import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Loader2, ShieldCheck, Smartphone, AlertTriangle } from 'lucide-react';

interface QrSessionData {
  sessionId: string;
  refCode: string;
  wallet: 'Yape' | 'Plin';
  amount: number;
  itemsSummary: string;
  customerName: string;
  status: 'pending' | 'paid' | 'expired';
  operationCode?: string;
  expiresAt: number;
}

interface MobileQrPayPageProps {
  sessionId: string;
}

export const MobileQrPayPage: React.FC<MobileQrPayPageProps> = ({ sessionId }) => {
  const [session, setSession] = useState<QrSessionData | null>(null);
  const [wallet, setWallet] = useState<'Yape' | 'Plin'>('Yape');
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/qr-pay/sessions/${encodeURIComponent(sessionId)}`)
      .then(async (res) => {
        const data = (await res.json()) as QrSessionData & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'No se encontró esta sesión de pago QR.');
        }
        if (active) {
          setSession(data);
          setWallet(data.wallet === 'Plin' ? 'Plin' : 'Yape');
          setErrorMsg('');
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : 'No se pudo cargar la sesión de pago.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sessionId]);

  const handleConfirmPayment = async () => {
    if (!session || confirming) return;
    setConfirming(true);
    setErrorMsg('');
    try {
      const res = await fetch(
        `/api/qr-pay/sessions/${encodeURIComponent(session.sessionId)}/confirm`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ wallet }),
        }
      );
      const data = (await res.json()) as QrSessionData & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo autorizar el pago.');
      }
      setSession(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al confirmar el pago.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b041d] text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-[#140b29] border border-[#2d214a] shadow-2xl overflow-hidden">
        {/* Top brand bar */}
        <div className="bg-gradient-to-r from-[#6844c7] to-[#4b2ca3] px-5 py-4 flex items-center justify-between">
          <div>
            <span className="inline-block px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-extrabold uppercase tracking-wider text-white mb-1">
              Pasarela Móvil · Demo
            </span>
            <h1 className="text-sm font-extrabold tracking-tight text-white">
              CALIFORNIA LIBROS &amp; MANGA S.A.C.
            </h1>
          </div>
          <Smartphone className="w-6 h-6 text-[#e8ddff] shrink-0" />
        </div>

        <div className="p-5 space-y-4">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#cec0e4]">
              <Loader2 className="w-7 h-7 animate-spin text-[#c4b0ff]" />
              <p className="text-xs font-semibold">Cargando orden de pago...</p>
            </div>
          ) : errorMsg && !session ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h2 className="text-base font-extrabold text-white">QR no disponible</h2>
              <p className="text-xs text-[#cec0e4]">{errorMsg}</p>
            </div>
          ) : session?.status === 'expired' ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center">
                <Clock className="w-6 h-6" />
              </div>
              <h2 className="text-base font-extrabold text-white">Código QR expirado</h2>
              <p className="text-xs text-[#cec0e4]">
                Presiona <strong>Renovar QR</strong> en la tienda para generar uno nuevo.
              </p>
            </div>
          ) : session?.status === 'paid' ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 block">
                  Autorización exitosa ({session.wallet})
                </span>
                <h2 className="text-xl font-black text-white">¡Pago confirmado!</h2>
              </div>

              <div className="rounded-2xl bg-[#0b041d] border border-[#2d214a] p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#cec0e4]">
                  <span>Comercio</span>
                  <span className="font-bold text-white">CALIFORNIA Libros</span>
                </div>
                <div className="flex items-center justify-between text-[#cec0e4]">
                  <span>Monto pagado</span>
                  <span className="font-mono font-extrabold text-white">
                    S/ {session.amount.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#cec0e4]">
                  <span>N° de operación</span>
                  <span className="font-mono font-bold text-emerald-300">
                    {session.operationCode}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#cec0e4]">
                  <span>Referencia</span>
                  <span className="font-mono text-white">{session.refCode}</span>
                </div>
              </div>

              <p className="text-xs text-[#cec0e4] leading-relaxed">
                Tu computadora ya recibió la confirmación automáticamente. Puedes cerrar esta pestaña.
              </p>
            </div>
          ) : session ? (
            <>
              <div className="rounded-2xl bg-[#0b041d] border border-[#2d214a] p-4 text-center space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#a89bc2] block">
                  Monto exacto a pagar
                </span>
                <div className="text-4xl font-black tracking-tight text-white tabular-nums">
                  S/ {session.amount.toFixed(2)}
                </div>
                <span className="text-[11px] font-mono text-[#c4b0ff] block">
                  Ref. {session.refCode}
                </span>
              </div>

              <div className="rounded-xl bg-[#1d1238] border border-[#2d214a] p-3 text-xs space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#a89bc2] block">
                  Detalle del pedido
                </span>
                <p className="text-[#f5f3ef] font-semibold line-clamp-2">{session.itemsSummary}</p>
              </div>

              {/* Wallet choice */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-[#cec0e4] block">
                  Billetera simulada:
                </span>
                <div className="grid grid-cols-2 gap-1.5 bg-[#0b041d] p-1 rounded-xl border border-[#2d214a]">
                  <button
                    type="button"
                    onClick={() => setWallet('Yape')}
                    className={`py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                      wallet === 'Yape'
                        ? 'bg-[#742284] text-white shadow'
                        : 'text-[#a89bc2] hover:text-white'
                    }`}
                  >
                    Yape (Demo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setWallet('Plin')}
                    className={`py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                      wallet === 'Plin'
                        ? 'bg-[#00A5B5] text-white shadow'
                        : 'text-[#a89bc2] hover:text-white'
                    }`}
                  >
                    Plin (Demo)
                  </button>
                </div>
              </div>

              {errorMsg && (
                <p className="text-xs text-amber-300 bg-amber-500/15 border border-amber-400/30 rounded-lg px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="button"
                disabled={confirming}
                onClick={handleConfirmPayment}
                className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-extrabold text-sm shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {confirming ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Autorizando pago...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Pagar S/ {session.amount.toFixed(2)}</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#a89bc2]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#c4b0ff]" />
                <span>Simulación interactiva sincronizada con la tienda</span>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
