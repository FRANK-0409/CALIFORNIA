import React, { useState } from 'react';
import { X, BookOpenCheck, CheckCircle2, FileText } from 'lucide-react';
import { Order, SupportTicket, UserAccount } from '../types';

interface ComplaintsBookModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: UserAccount;
  orders: Order[];
  onCreateTicket: (ticket: {
    name: string;
    email: string;
    topic: SupportTicket['topic'];
    message: string;
  }) => SupportTicket;
  onShowToast: (
    title: string,
    subtitle?: string,
    variant?: 'success' | 'info' | 'warning'
  ) => void;
}

export const ComplaintsBookModal: React.FC<ComplaintsBookModalProps> = ({
  isOpen,
  onClose,
  account,
  orders,
  onCreateTicket,
  onShowToast,
}) => {
  const [claimType, setClaimType] = useState<'Reclamo' | 'Queja'>('Reclamo');
  const [fullName, setFullName] = useState(account.fullName || '');
  const [docNumber, setDocNumber] = useState(account.documentNumber || '');
  const [email, setEmail] = useState(account.email || '');
  const [phone, setPhone] = useState(account.phone || '');
  const [orderRef, setOrderRef] = useState(orders[0]?.id || '');
  const [amountClaimed, setAmountClaimed] = useState('');
  const [detail, setDetail] = useState('');
  const [consumerRequest, setConsumerRequest] = useState('');
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !docNumber.trim() || !email.trim() || !detail.trim()) {
      onShowToast(
        'Completa los campos obligatorios',
        'Nombre, documento, correo y detalle del reclamo son requeridos.',
        'warning'
      );
      return;
    }

    const folio = `LR-2026-${String(Date.now()).slice(-5)}`;
    const summaryMessage = [
      `[${claimType.toUpperCase()} INDECOPI #${folio}]`,
      `DNI/CE: ${docNumber.trim()} | Tel: ${phone.trim() || 'N/A'}`,
      orderRef.trim() ? `Pedido ref: #${orderRef.trim()}` : null,
      amountClaimed.trim() ? `Monto reclamado: S/ ${amountClaimed.trim()}` : null,
      `Detalle: ${detail.trim()}`,
      consumerRequest.trim() ? `Pedido del consumidor: ${consumerRequest.trim()}` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    onCreateTicket({
      name: fullName.trim(),
      email: email.trim(),
      topic: 'Reclamo',
      message: summaryMessage,
    });

    setSubmittedCode(folio);
    onShowToast(
      'Hoja de Reclamación registrada',
      `Código ${folio} — Se atenderá en máx. 15 días hábiles según Ley N.° 29571.`
    );
  };

  const resetAndClose = () => {
    setSubmittedCode(null);
    setDetail('');
    setConsumerRequest('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0b041d]/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={resetAndClose}
    >
      <div
        className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#efeeea] dark:border-[#2d214a] pb-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl bg-[#6844c7] text-white flex items-center justify-center shrink-0">
              <BookOpenCheck className="w-6 h-6" />
            </span>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#6844c7] dark:text-[#c4b0ff] block">
                INDECOPI • D.S. N.° 011-2011-PCM
              </span>
              <h3 className="text-[19px] font-extrabold text-[#0b041d] dark:text-white">
                Libro de Reclamaciones Virtual
              </h3>
              <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                CALIFORNIA LIBROS &amp; MANGA S.A.C. • RUC: 20609912341 • Av. Larco 840, Miraflores
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg text-[#49454d] dark:text-[#cec0e4] hover:bg-[#efeeea] dark:hover:bg-[#241b36] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedCode ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <span className="font-mono text-[13px] font-extrabold text-[#6844c7] dark:text-[#c4b0ff]">
                HOJA DE RECLAMACIÓN #{submittedCode}
              </span>
              <h4 className="text-[20px] font-extrabold text-[#0b041d] dark:text-white">
                Constancia registrada correctamente
              </h4>
              <p className="text-[13px] text-[#49454d] dark:text-[#cec0e4] max-w-md mx-auto">
                Tu {claimType.toLowerCase()} ha sido derivado al área de Atención al Consumidor. Recibirás respuesta formal al correo{' '}
                <strong className="text-[#0b041d] dark:text-white">{email}</strong> en un plazo máximo de 15 días hábiles.
              </p>
            </div>
            <button
              type="button"
              onClick={resetAndClose}
              className="px-6 py-2.5 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white text-[13px] font-bold cursor-pointer"
            >
              Entendido
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-[13px]">
            <div className="grid grid-cols-2 gap-2.5">
              {(['Reclamo', 'Queja'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setClaimType(type)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    claimType === type
                      ? 'bg-[#e8ddff]/45 dark:bg-[#231545] border-[#6844c7]'
                      : 'bg-[#f5f3ef] dark:bg-[#0b041d] border-[#e4e2de] dark:border-[#2d214a]'
                  }`}
                >
                  <span className="font-extrabold text-[#0b041d] dark:text-white block">
                    {type}
                  </span>
                  <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                    {type === 'Reclamo'
                      ? 'Disconformidad relacionada a los productos o compra.'
                      : 'Malestar respecto a la atención al público.'}
                  </span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ej. Valeria Quispe Torres"
                  className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2 text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                  DNI / CE *
                </label>
                <input
                  type="text"
                  required
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  placeholder="72849102"
                  className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2 font-mono text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                  Correo electrónico *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu-correo@gmail.com"
                  className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2 text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="987654321"
                  className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2 font-mono text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                  N° de Pedido (opcional)
                </label>
                <input
                  type="text"
                  value={orderRef}
                  onChange={(e) => setOrderRef(e.target.value)}
                  placeholder="CAL-2026-..."
                  className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2 font-mono text-[#0b041d] dark:text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                  Monto reclamado S/ (opcional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.50"
                  value={amountClaimed}
                  onChange={(e) => setAmountClaimed(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2 font-mono text-[#0b041d] dark:text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                Detalle del {claimType.toLowerCase()} *
              </label>
              <textarea
                rows={3}
                required
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                placeholder="Describe lo sucedido con el producto, envío o atención..."
                className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2 text-[#0b041d] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6844c7]/30 resize-none"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#49454d] dark:text-[#cec0e4] block mb-1">
                Pedido concreto del consumidor
              </label>
              <input
                type="text"
                value={consumerRequest}
                onChange={(e) => setConsumerRequest(e.target.value)}
                placeholder="Ej. Cambio de ejemplar, reembolso o reposición..."
                className="w-full bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2 text-[#0b041d] dark:text-white focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <span className="text-[11px] text-[#7a757d] dark:text-[#a89bc2] flex items-center gap-1">
                <FileText className="w-3.5 h-3.5" />
                Se genera hoja numerada al instante
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="px-4 py-2 rounded-xl bg-[#efeeea] dark:bg-[#241b36] text-[#0b041d] dark:text-white font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#6844c7] hover:bg-[#5028ad] text-white font-bold cursor-pointer"
                >
                  Enviar Hoja
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
