import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileDown,
  PackageCheck,
  PackagePlus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { Order, OrderPushNotification, Product, PushNotificationStatus, UserAccount } from '../types';
import {
  BrowserPushPermission,
  PUSH_STATUS_LABELS,
  getBrowserPushPermission,
  requestBrowserPushPermission,
} from '../utils/pushNotifications';
import { downloadOrderReceiptPdf } from '../utils/pdfReceipt';

interface PushNotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: UserAccount;
  notifications: OrderPushNotification[];
  orders: Order[];
  products: Product[];
  stockAlerts: string[];
  pushEnabled: boolean;
  onTogglePushEnabled: (enabled: boolean) => void;
  onToggleStockAlert: (product: Product) => void;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onClearNotifications: () => void;
  onTestPush: () => void;
  onTestStockPush: () => void;
  onOpenProductSku: (sku: string) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onShowToast: (
    title: string,
    subtitle?: string,
    variant?: 'success' | 'info' | 'warning',
    isPush?: boolean
  ) => void;
}

const STATUS_ICON_META: Record<
  PushNotificationStatus,
  {
    badge: string;
    iconBg: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  pago_confirmado: {
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
    iconBg: 'bg-emerald-600',
    Icon: CreditCard,
  },
  stock_disponible: {
    badge: 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300',
    iconBg: 'bg-amber-600',
    Icon: PackagePlus,
  },
  preparacion: {
    badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
    iconBg: 'bg-[#6844c7]',
    Icon: PackageCheck,
  },
  enviado: {
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
    iconBg: 'bg-sky-600',
    Icon: Truck,
  },
  completado: {
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
    iconBg: 'bg-emerald-600',
    Icon: CheckCircle2,
  },
};

export const PushNotificationsModal: React.FC<PushNotificationsModalProps> = ({
  isOpen,
  onClose,
  account,
  notifications,
  orders,
  products,
  stockAlerts,
  pushEnabled,
  onTogglePushEnabled,
  onToggleStockAlert,
  onMarkAsRead,
  onMarkAllAsRead,
  onClearNotifications,
  onTestPush,
  onTestStockPush,
  onOpenProductSku,
  onOpenAuth,
  onShowToast,
}) => {
  const [browserPerm, setBrowserPerm] = useState<BrowserPushPermission>(() =>
    getBrowserPushPermission()
  );
  const [requestingPerm, setRequestingPerm] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setBrowserPerm(getBrowserPushPermission());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;
  const watchedProducts = products.filter((p) => stockAlerts.includes(p.sku));

  const handleEnableBrowserPush = async () => {
    setRequestingPerm(true);
    const result = await requestBrowserPushPermission();
    setBrowserPerm(result);
    setRequestingPerm(false);

    if (result === 'granted') {
      onTogglePushEnabled(true);
      onShowToast(
        'Notificaciones Push activadas en tu dispositivo',
        'Te avisaremos al instante cuando pagues, cambie tu pedido o vuelva stock de un manga esperado.',
        'success',
        true
      );
    } else if (result === 'denied') {
      onShowToast(
        'Permiso bloqueado por el navegador',
        'Seguirás recibiendo alertas emergentes en pantalla y en tu campana CALIFORNIA.',
        'info'
      );
    } else {
      onShowToast(
        'Notificaciones Push listas en la app',
        'Recibirás alertas en pantalla al pagar o cuando regrese stock de tus mangas.',
        'info'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#0b041d]/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-xl bg-white dark:bg-[#140b29] border border-[#efeeea] dark:border-[#2d214a] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#241b36] dark:bg-[#0e0720] text-white flex items-center justify-between gap-4 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#6844c7] flex items-center justify-center shrink-0 relative">
              <Bell className="w-5 h-5 text-white" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#e1596f] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-[17px] font-extrabold truncate">
                Centro de Notificaciones Push
              </h2>
              <p className="text-[11px] text-[#cec0e4] truncate">
                {account.isSignedIn
                  ? `${account.email} · Pagos, pedidos y reposición de stock`
                  : 'Avisos en tiempo real de pagos, pedidos y stock de mangas'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar notificaciones"
            className="p-2 rounded-lg text-[#cec0e4] hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {!account.isSignedIn ? (
          <div className="p-8 text-center space-y-5 overflow-y-auto">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-[#e8ddff] dark:bg-[#241b36] flex items-center justify-center text-[#6844c7] dark:text-[#c4b0ff]">
              <BellRing className="w-8 h-8" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h3 className="text-[18px] font-extrabold text-[#0b041d] dark:text-white">
                Recibe avisos en tu celular o PC
              </h3>
              <p className="text-[13px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed">
                Inicia sesión o crea una cuenta para guardar tu historial de avisos:{' '}
                <strong className="text-[#0b041d] dark:text-white">Pago confirmado</strong>,{' '}
                <strong className="text-[#0b041d] dark:text-white">Reposición de stock de mangas</strong> y estado{' '}
                <strong className="text-[#0b041d] dark:text-white">Preparado / Enviado / Entregado</strong>.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth('login');
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[13px] font-bold transition-colors cursor-pointer"
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth('register');
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#eae8e4] dark:bg-[#241b36] hover:bg-[#dedbd5] dark:hover:bg-[#31244a] text-[#1b1c1a] dark:text-white text-[13px] font-bold transition-colors cursor-pointer"
              >
                Crear Cuenta Gratis
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Push Settings Card */}
            <div className="p-4 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a] space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[13px] font-extrabold text-[#0b041d] dark:text-white">
                      Alertas Push en Celular y Navegador
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        pushEnabled
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-[#e4e2de] text-[#49454d] dark:bg-[#241b36] dark:text-[#cec0e4]'
                      }`}
                    >
                      {pushEnabled ? 'Activa' : 'Pausada'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                    Avisos automáticos al confirmar un pago, cambiar tu envío o llegar nuevo stock.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onTogglePushEnabled(!pushEnabled)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer ${
                    pushEnabled
                      ? 'bg-[#eae8e4] dark:bg-[#241b36] text-[#1b1c1a] dark:text-[#f5f3ef] hover:bg-[#dedbd5]'
                      : 'bg-[#6844c7] text-white hover:bg-[#5028ad]'
                  }`}
                >
                  {pushEnabled ? (
                    <>
                      <BellOff className="w-3.5 h-3.5" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-3.5 h-3.5" />
                      <span>Reactivar</span>
                    </>
                  )}
                </button>
              </div>

              <div className="pt-2.5 border-t border-[#efeeea] dark:border-[#2d214a] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 text-[11px]">
                  {browserPerm === 'granted' ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      Dispositivo autorizado (Web Push + Service Worker)
                    </span>
                  ) : browserPerm === 'denied' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      Push nativo bloqueado; usando banners en vivo dentro de la app
                    </span>
                  ) : (
                    <span className="text-[#49454d] dark:text-[#cec0e4] font-medium">
                      Toca para activar notificaciones emergentes en tu celular o navegador
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {browserPerm !== 'granted' && browserPerm !== 'unsupported' && (
                    <button
                      type="button"
                      disabled={requestingPerm}
                      onClick={handleEnableBrowserPush}
                      className="px-3 py-1.5 rounded-lg bg-[#6844c7] hover:bg-[#5028ad] text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {requestingPerm ? 'Solicitando...' : 'Activar en dispositivo'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onTestPush}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#140b29] border border-[#e4e2de] dark:border-[#342657] hover:border-[#6844c7] text-[#6844c7] dark:text-[#c4b0ff] text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    <span>Probar Pedido</span>
                  </button>
                  <button
                    type="button"
                    onClick={onTestStockPush}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300/70 dark:border-amber-700/60 hover:border-amber-500 text-amber-900 dark:text-amber-200 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <PackagePlus className="w-3 h-3" />
                    <span>Simular Stock</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Watched Out-of-Stock Items Strip */}
            {watchedProducts.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#f5f3ef] dark:bg-[#191030] border border-[#e4e2de] dark:border-[#2d214a] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-[#0b041d] dark:text-white flex items-center gap-1.5">
                    <BellRing className="w-3.5 h-3.5 text-[#6844c7] dark:text-[#c4b0ff]" />
                    <span>Obras esperando reposición ({watchedProducts.length})</span>
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {watchedProducts.map((wp) => (
                    <div
                      key={wp.sku}
                      className="inline-flex items-center gap-1.5 bg-white dark:bg-[#0e0720] border border-[#e4e2de] dark:border-[#2d214a] rounded-lg px-2.5 py-1 text-[11px]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenProductSku(wp.sku);
                        }}
                        className="font-bold text-[#0b041d] dark:text-white hover:text-[#6844c7] dark:hover:text-[#c4b0ff] cursor-pointer truncate max-w-[180px]"
                      >
                        {wp.shortTitle}
                      </button>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                          wp.stock > 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-[#efeeea] text-[#49454d] dark:bg-[#241b36] dark:text-[#cec0e4]'
                        }`}
                      >
                        {wp.stock > 0 ? `${wp.stock} u.` : 'Agotado'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleStockAlert(wp)}
                        aria-label={`Quitar alerta de ${wp.shortTitle}`}
                        className="text-[#7a757d] hover:text-[#ba1a1a] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Notification List Header */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[12px] font-extrabold text-[#0b041d] dark:text-white">
                Bandeja de Alertas ({notifications.length})
              </span>
              {notifications.length > 0 && (
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllAsRead}
                      className="text-[11px] font-bold text-[#6844c7] dark:text-[#c4b0ff] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Marcar leídas</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClearNotifications}
                    className="text-[11px] font-semibold text-[#7a757d] hover:text-[#ba1a1a] flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Limpiar</span>
                  </button>
                </div>
              )}
            </div>

            {/* Notifications List */}
            {notifications.length === 0 ? (
              <div className="py-10 text-center space-y-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-dashed border-[#cac4cd] dark:border-[#342657]">
                <Sparkles className="w-8 h-8 mx-auto text-[#9c7afe]" />
                <p className="text-[13px] font-bold text-[#0b041d] dark:text-white">
                  No tienes notificaciones nuevas todavía
                </p>
                <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4] max-w-sm mx-auto px-4">
                  Recibirás avisos automáticos al confirmar tu pago, cuando tu pedido cambie de estado o cuando vuelva el stock de un manga que estás esperando.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {notifications.map((notif) => {
                  const meta = STATUS_ICON_META[notif.status] || STATUS_ICON_META.preparacion;
                  const Icon = meta.Icon;
                  const relatedOrder = notif.orderId
                    ? orders.find((o) => o.id === notif.orderId)
                    : undefined;
                  const relatedProduct = notif.sku
                    ? products.find((p) => p.sku === notif.sku)
                    : undefined;
                  return (
                    <div
                      key={notif.id}
                      onClick={() => {
                        if (!notif.read) onMarkAsRead(notif.id);
                      }}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                        notif.read
                          ? 'bg-[#fbf9f5] dark:bg-[#191030] border-[#efeeea] dark:border-[#2d214a]'
                          : 'bg-[#e8ddff]/35 dark:bg-[#271b48] border-[#6844c7]/40 shadow-xs'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-9 h-9 rounded-xl ${meta.iconBg} text-white flex items-center justify-center shrink-0 mt-0.5`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[13px] font-extrabold text-[#0b041d] dark:text-white">
                                {notif.title}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.badge}`}
                              >
                                {PUSH_STATUS_LABELS[notif.status] || notif.status}
                              </span>
                              {!notif.read && (
                                <span className="w-2 h-2 rounded-full bg-[#e1596f]" title="No leída" />
                              )}
                            </div>
                            <span className="text-[10px] text-[#7a757d] dark:text-[#a89bc2] shrink-0">
                              {notif.createdAt}
                            </span>
                          </div>

                          <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed">
                            {notif.body}
                          </p>

                          {relatedOrder && (
                            <div className="pt-1 flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono font-bold text-[#6844c7] dark:text-[#c4b0ff]">
                                #{relatedOrder.id} · S/ {relatedOrder.total.toFixed(2)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!notif.read) onMarkAsRead(notif.id);
                                  downloadOrderReceiptPdf(relatedOrder);
                                  onShowToast(
                                    'Comprobante descargado',
                                    `PDF de orden #${relatedOrder.id} guardado.`,
                                    'success'
                                  );
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#140b29] border border-[#e4e2de] dark:border-[#342657] hover:border-[#6844c7] text-[#0b041d] dark:text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <FileDown className="w-3 h-3 text-[#6844c7] dark:text-[#c4b0ff]" />
                                <span>Comprobante</span>
                              </button>
                            </div>
                          )}

                          {relatedProduct && (
                            <div className="pt-1 flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono font-bold text-[#6844c7] dark:text-[#c4b0ff]">
                                {relatedProduct.sku} · S/ {relatedProduct.price.toFixed(2)} ({relatedProduct.stock} u.)
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!notif.read) onMarkAsRead(notif.id);
                                  onClose();
                                  onOpenProductSku(relatedProduct.sku);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#6844c7] hover:bg-[#5028ad] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>Ver manga</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
