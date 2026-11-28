import React, { useEffect, useState } from 'react';
import {
  Headphones,
  MessageSquare,
  HelpCircle,
  Send,
  X,
  CheckCircle2,
  ChevronDown,
  Truck,
  Tag,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { Order, SupportTicket, UserAccount } from '../types';
import { PROMO_COUPONS } from '../utils/recommendations';

export type SupportTab = 'chat' | 'faq' | 'ticket';

interface SupportWidgetProps {
  isOpen: boolean;
  initialTab?: SupportTab;
  onOpen: (tab?: SupportTab) => void;
  onClose: () => void;
  orders: Order[];
  account: UserAccount;
  tickets: SupportTicket[];
  onCreateTicket: (ticket: Omit<SupportTicket, 'id' | 'createdAt' | 'status'>) => SupportTicket;
  onShowToast: (title: string, subtitle?: string, variant?: 'success' | 'info' | 'warning') => void;
}

interface ChatMessage {
  id: string;
  sender: 'agent' | 'user';
  text: string;
  time: string;
}

const FAQS = [
  {
    q: '¿Cuánto demora el envío en Lima y provincias?',
    a: 'En Lima Metropolitana y Callao entregamos en 24h hábiles (gratis desde S/ 150). A provincias (Arequipa, Cusco, Trujillo y todo el Perú) enviamos por Olva Courier en 48–72h con empaque reforzado.',
  },
  {
    q: '¿Cómo funciona el Retiro en Tienda sin costo?',
    a: 'Al finalizar tu compra selecciona "Retiro en Tienda", elige sede Miraflores, San Borja o Surco (Av. Caminos del Inca), y tu pedido estará listo para recoger en 2 horas sin costo de envío.',
  },
  {
    q: '¿Qué cupones de descuento están vigentes hoy?',
    a: 'Puedes usar BIENVENIDA (S/ 5 OFF), LECTURA15 (S/ 15 OFF desde S/ 60), MANGA20 (20% OFF) o CALIFORNIA10 (10% OFF) directamente en el Checkout.',
  },
  {
    q: '¿Emiten Boleta o Factura Electrónica SUNAT?',
    a: 'Sí. En el paso 2 del Checkout eliges Boleta (DNI) o Factura (RUC + Razón Social). Apenas confirmas el pago puedes descargar el PDF oficial con cálculo automático de Op. Gravada e IGV (18%).',
  },
  {
    q: '¿Qué pasa si un tomo llega con daño de imprenta?',
    a: 'Todos los libros y mangas tienen garantía de cambio inmediato dentro de los 7 días calendario. Escríbenos en la pestaña "Enviar Consulta" indicando tu número de orden.',
  },
];

export const SupportWidget: React.FC<SupportWidgetProps> = ({
  isOpen,
  initialTab = 'chat',
  onOpen,
  onClose,
  orders,
  account,
  tickets,
  onCreateTicket,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<SupportTab>(initialTab);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'agent',
      text: `¡Hola${account.isSignedIn ? ` ${account.fullName.split(' ')[0]}` : ''}! Soy Sofía del equipo de Atención al Lector de CALIFORNIA Perú. ¿En qué podemos ayudarte hoy? Puedes consultar sobre envíos, cupones o escribir el código de tu pedido (ej. ${orders[0]?.id || 'CAL-2026-091'}).`,
      time: 'Ahora',
    },
  ]);

  const [ticketName, setTicketName] = useState(account.isSignedIn ? account.fullName : '');
  const [ticketEmail, setTicketEmail] = useState(account.isSignedIn ? account.email : '');
  const [ticketTopic, setTicketTopic] = useState<SupportTicket['topic']>('Consulta');
  const [ticketMessage, setTicketMessage] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (account.isSignedIn) {
      setTicketName(account.fullName);
      setTicketEmail(account.email);
    }
  }, [account]);

  const buildReplyForQuery = (raw: string): string => {
    const q = raw.toLowerCase();

    // Check if user mentioned an order ID
    const orderMatch = raw.toUpperCase().match(/CAL-\d{4}-\d+/);
    if (orderMatch) {
      const found = orders.find((o) => o.id.toUpperCase() === orderMatch[0]);
      if (found) {
        return `Encontré tu orden #${found.id}: estado actual "${found.status.toUpperCase()}" · Total S/ ${found.total.toFixed(2)} (${found.paymentMethod}) · Entrega: ${found.address}, ${found.district}.`;
      }
      return `No encontré la orden ${orderMatch[0]} en tu sesión actual. Verifica el código en "Mi Cuenta -> Mis Pedidos".`;
    }

    if (q.includes('cupon') || q.includes('cupón') || q.includes('descuento') || q.includes('promo')) {
      return `Cupones activos hoy: ${PROMO_COUPONS.map((c) => `${c.code} (${c.label})`).join(' · ')}. Aplícalos en el Checkout antes de pagar.`;
    }
    if (q.includes('envio') || q.includes('envío') || q.includes('demora') || q.includes('lima') || q.includes('provincia')) {
      return 'Los envíos en Lima Metropolitana y Callao llegan en 24h (S/ 10, ¡GRATIS desde S/ 150!). A provincias llegan en 48–72h vía Olva Courier (S/ 18). También tenemos Retiro Gratis en tienda en 2 horas.';
    }
    if (q.includes('pago') || q.includes('yape') || q.includes('tarjeta') || q.includes('plin')) {
      return 'Aceptamos Tarjeta VISA/Mastercard (hasta 3 cuotas sin intereses), Billetera Digital Yape/Plin QR y Pago Contra Entrega en efectivo o POS móvil.';
    }
    if (q.includes('pedido') || q.includes('orden') || q.includes('rastrear') || q.includes('estado')) {
      const latest = orders[0];
      if (latest) {
        return `Tu pedido más reciente es #${latest.id} ("${latest.itemsSummary}"), actualmente en estado "${latest.status}". Puedes ver el detalle y descargar su PDF en "Mi Cuenta -> Mis Pedidos".`;
      }
      return 'Aún no registras pedidos en esta sesión. Una vez confirmes una compra verás su seguimiento en tiempo real aquí y en Mi Cuenta.';
    }
    if (q.includes('cambio') || q.includes('devolucion') || q.includes('devolución') || q.includes('reclamo') || q.includes('garantia')) {
      return 'Ofrecemos garantía de cambio gratuito dentro de 7 días si un libro o manga presenta defecto de imprenta. Puedes registrar tu solicitud en la pestaña "Enviar Consulta".';
    }
    return 'Gracias por escribirnos. Puedes usar los botones rápidos arriba, consultar tu orden (#CAL-2026-...) o abrir un ticket en la pestaña "Enviar Consulta" para atención personalizada.';
  };

  const sendChatText = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const nowLabel = new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: clean,
      time: nowLabel,
    };
    const replyText = buildReplyForQuery(clean);
    const agentMsg: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      sender: 'agent',
      text: replyText,
      time: nowLabel,
    };
    setMessages((prev) => [...prev, userMsg, agentMsg]);
    setChatInput('');
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketName.trim() || !ticketEmail.trim() || !ticketMessage.trim()) {
      onShowToast('Completa todos los campos del ticket', undefined, 'warning');
      return;
    }
    const created = onCreateTicket({
      name: ticketName.trim(),
      email: ticketEmail.trim(),
      topic: ticketTopic,
      message: ticketMessage.trim(),
    });
    setTicketMessage('');
    onShowToast(
      `Ticket #${created.id} registrado`,
      'Nuestro equipo responderá a tu correo en menos de 2h hábiles.'
    );
  };

  return (
    <>
      {/* Floating Support Trigger (Bottom Right) */}
      <button
        type="button"
        onClick={() => onOpen('chat')}
        aria-label="Abrir Atención al Cliente"
        className="fixed bottom-5 right-5 z-30 flex items-center gap-2 px-4 py-3 rounded-full bg-[#6844c7] hover:bg-[#5028ad] text-white shadow-[0_10px_28px_rgba(104,68,199,0.45)] transition-all cursor-pointer min-h-[44px]"
      >
        <Headphones className="w-4 h-4 shrink-0" />
        <span className="text-[13px] font-bold hidden sm:inline">Atención al Lector</span>
      </button>

      {/* Support Center Drawer / Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <div
            className="fixed inset-0 bg-[#0b041d]/60 backdrop-blur-xs"
            onClick={onClose}
          />
          <div className="relative z-10 w-full sm:max-w-lg bg-white dark:bg-[#140b29] border border-[#efeeea] dark:border-[#2d214a] rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            {/* Top Banner */}
            <div className="bg-[#241b36] dark:bg-[#0d061c] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#6844c7] flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-[16px] font-extrabold leading-tight">
                    Centro de Atención al Usuario
                  </h2>
                  <p className="text-[11px] text-[#cec0e4]">
                    Soporte CALIFORNIA Perú · Lun–Sáb 09:00 a 21:00
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar centro de atención"
                className="p-2 rounded-lg text-[#cec0e4] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="px-4 pt-2 bg-[#fbf9f5] dark:bg-[#191030] border-b border-[#efeeea] dark:border-[#2d214a] flex items-center gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                className={`px-3.5 py-2.5 text-[12px] font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'chat'
                    ? 'border-[#6844c7] text-[#6844c7] dark:text-[#c4b0ff]'
                    : 'border-transparent text-[#49454d] dark:text-[#cec0e4]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chat de Ayuda</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('faq')}
                className={`px-3.5 py-2.5 text-[12px] font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'faq'
                    ? 'border-[#6844c7] text-[#6844c7] dark:text-[#c4b0ff]'
                    : 'border-transparent text-[#49454d] dark:text-[#cec0e4]'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Preguntas Frecuentes</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ticket')}
                className={`px-3.5 py-2.5 text-[12px] font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'ticket'
                    ? 'border-[#6844c7] text-[#6844c7] dark:text-[#c4b0ff]'
                    : 'border-transparent text-[#49454d] dark:text-[#cec0e4]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Enviar Consulta ({tickets.length})</span>
              </button>
            </div>

            {/* Body */}
            {activeTab === 'chat' && (
              <div className="flex-1 flex flex-col min-h-0">
                {/* Quick Prompt Chips */}
                <div className="px-4 py-2.5 bg-[#fbf9f5] dark:bg-[#120926] border-b border-[#efeeea] dark:border-[#2d214a] flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {[
                    { icon: Truck, label: 'Tiempos de envío', q: '¿Cuánto demora el envío?' },
                    { icon: Tag, label: 'Cupones activos', q: '¿Qué cupones de descuento hay?' },
                    { icon: Clock, label: 'Estado de pedido', q: 'Quiero rastrear mi último pedido' },
                  ].map((chip) => {
                    const Icon = chip.icon;
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => sendChatText(chip.q)}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#2d214a] text-[11px] font-bold text-[#1b1c1a] dark:text-white hover:border-[#6844c7] transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Icon className="w-3 h-3 text-[#6844c7] dark:text-[#c4b0ff]" />
                        <span>{chip.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Chat Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#fbf9f5] dark:bg-[#0f0722]">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        msg.sender === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                          msg.sender === 'user'
                            ? 'bg-[#6844c7] text-white rounded-br-xs'
                            : 'bg-white dark:bg-[#1d1338] text-[#1b1c1a] dark:text-[#f5f3ef] border border-[#efeeea] dark:border-[#2d214a] rounded-bl-xs'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="text-[10px] text-[#7a757d] dark:text-[#a89bc2] mt-1 px-1">
                        {msg.sender === 'agent' ? 'Sofía · Soporte' : 'Tú'} · {msg.time}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Chat Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendChatText(chatInput);
                  }}
                  className="p-3 bg-white dark:bg-[#140b29] border-t border-[#efeeea] dark:border-[#2d214a] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Escribe tu duda o #CAL-2026-..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white placeholder:text-[#7a757d] focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                  />
                  <button
                    type="submit"
                    aria-label="Enviar mensaje"
                    className="p-2.5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white transition-colors cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'faq' && (
              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {FAQS.map((item, idx) => {
                  const expanded = openFaqIdx === idx;
                  return (
                    <div
                      key={item.q}
                      className="rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(expanded ? null : idx)}
                        className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <span className="text-[13px] font-bold text-[#0b041d] dark:text-white">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#6844c7] dark:text-[#c4b0ff] shrink-0 transition-transform ${
                            expanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {expanded && (
                        <div className="px-4 pb-3.5 text-[12px] text-[#49454d] dark:text-[#cec0e4] leading-relaxed border-t border-[#efeeea]/70 dark:border-[#2d214a] pt-2.5">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'ticket' && (
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                <form onSubmit={handleSubmitTicket} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                        Nombre completo
                      </label>
                      <input
                        type="text"
                        required
                        value={ticketName}
                        onChange={(e) => setTicketName(e.target.value)}
                        placeholder="Tu nombre"
                        className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                        Correo de respuesta
                      </label>
                      <input
                        type="email"
                        required
                        value={ticketEmail}
                        onChange={(e) => setTicketEmail(e.target.value)}
                        placeholder="correo@ejemplo.pe"
                        className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Motivo de atención
                    </label>
                    <select
                      value={ticketTopic}
                      onChange={(e) => setTicketTopic(e.target.value as SupportTicket['topic'])}
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    >
                      <option value="Consulta">Consulta sobre producto o stock</option>
                      <option value="Seguimiento de Pedido">Seguimiento de Pedido</option>
                      <option value="Garantía / Cambio">Garantía / Cambio editorial</option>
                      <option value="Reclamo">Libro de Reclamaciones Virtual</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#1b1c1a] dark:text-[#f5f3ef]">
                      Detalle de tu solicitud
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      placeholder="Cuéntanos en qué podemos ayudarte o indica tu código de pedido..."
                      className="w-full px-3 py-2 rounded-xl bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#e4e2de] dark:border-[#342657] text-[13px] text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 px-4 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[13px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Enviar Solicitud de Atención</span>
                  </button>
                </form>

                {tickets.length > 0 && (
                  <div className="pt-3 border-t border-[#efeeea] dark:border-[#2d214a] space-y-2">
                    <h4 className="text-[12px] font-bold text-[#0b041d] dark:text-white">
                      Tus tickets registrados ({tickets.length})
                    </h4>
                    <div className="space-y-2 max-h-36 overflow-y-auto">
                      {tickets.map((t) => (
                        <div
                          key={t.id}
                          className="p-2.5 rounded-lg bg-[#fbf9f5] dark:bg-[#1d1338] border border-[#efeeea] dark:border-[#2d214a] text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-[#6844c7] dark:text-[#c4b0ff]">
                              #{t.id} · {t.topic}
                            </span>
                            <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                              {t.status}
                            </span>
                          </div>
                          <p className="text-[#49454d] dark:text-[#cec0e4] line-clamp-1 mt-0.5">
                            {t.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
