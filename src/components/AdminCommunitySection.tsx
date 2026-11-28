import React, { useMemo, useState } from 'react';
import {
  Users,
  Search,
  MessageSquare,
  Star,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Order, ProductReview, StoredUserAccount, SupportTicket } from '../types';
import { AvatarImage } from './BrandLogo';

interface AdminCustomersSectionProps {
  registeredUsers: StoredUserAccount[];
  orders: Order[];
}

export const AdminCustomersSection: React.FC<AdminCustomersSectionProps> = ({
  registeredUsers,
  orders,
}) => {
  const [query, setQuery] = useState('');

  const userRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return registeredUsers
      .map((user) => {
        const emailLower = user.email.trim().toLowerCase();
        const userOrders = orders.filter(
          (o) => o.email.trim().toLowerCase() === emailLower
        );
        const totalSpent = userOrders.reduce((acc, o) => acc + o.total, 0);
        return {
          user,
          orderCount: userOrders.length,
          totalSpent,
        };
      })
      .filter(({ user }) => {
        if (!q) return true;
        return (
          user.fullName.toLowerCase().includes(q) ||
          user.email.toLowerCase().includes(q) ||
          user.district.toLowerCase().includes(q)
        );
      });
  }, [registeredUsers, orders, query]);

  return (
    <section className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl shadow-sm overflow-hidden">
      <div className="p-5 border-b border-[#efeeea] dark:border-[#2d214a] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#e8ddff] dark:bg-[#311f5e] text-[#310082] dark:text-[#e8ddff] flex items-center justify-center">
            <Users className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-[17px] font-bold text-[#0b041d] dark:text-white">
              Usuarios &amp; Clientes Registrados ({registeredUsers.length})
            </h3>
            <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
              Historial de cuentas, roles asignados y facturación acumulada por cliente
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 bg-[#f5f3ef] dark:bg-[#0b041d] rounded-xl px-3.5 py-2 w-full sm:w-72">
          <Search className="w-4 h-4 text-[#49454d] dark:text-[#cec0e4] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente, correo o distrito..."
            className="w-full bg-transparent text-[13px] text-[#0b041d] dark:text-white focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#f5f3ef] dark:bg-[#120926] text-[11px] font-extrabold uppercase tracking-wider text-[#49454d] dark:text-[#cec0e4]">
              <th className="py-3.5 px-5">Usuario</th>
              <th className="py-3.5 px-4">Rol</th>
              <th className="py-3.5 px-4">Ubicación &amp; Teléfono</th>
              <th className="py-3.5 px-4">Pedidos</th>
              <th className="py-3.5 px-5 text-right">Total Comprado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#efeeea] dark:divide-[#2d214a] text-[13px]">
            {userRows.map(({ user, orderCount, totalSpent }) => {
              const isAdminUser = user.role === 'admin';
              return (
                <tr
                  key={user.email}
                  className="hover:bg-[#fbf9f5] dark:hover:bg-[#1e133b]"
                >
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <AvatarImage
                        src={user.avatarUrl}
                        name={user.fullName}
                        className="w-9 h-9 rounded-full"
                        textClassName="text-[11px]"
                      />
                      <div>
                        <span className="font-bold text-[#0b041d] dark:text-white block">
                          {user.fullName}
                        </span>
                        <span className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                          {user.email}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                        isAdminUser
                          ? 'bg-[#6844c7] text-white'
                          : 'bg-[#efeeea] dark:bg-[#241b36] text-[#0b041d] dark:text-[#e8ddff]'
                      }`}
                    >
                      {isAdminUser && <ShieldCheck className="w-3 h-3" />}
                      {isAdminUser ? 'Administrador' : 'Cliente'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                    <span className="block text-[#0b041d] dark:text-white font-semibold">
                      {user.district ? `${user.district}, ${user.department}` : user.department}
                    </span>
                    <span>{user.phone || 'Sin teléfono'}</span>
                  </td>
                  <td className="py-3.5 px-4 font-bold text-[#0b041d] dark:text-white tabular-nums">
                    {orderCount}
                  </td>
                  <td className="py-3.5 px-5 text-right font-extrabold text-[#6844c7] dark:text-[#c4b0ff] tabular-nums">
                    S/. {totalSpent.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};

interface AdminSupportReviewsSectionProps {
  tickets: SupportTicket[];
  reviews: ProductReview[];
  onUpdateTicketStatus?: (ticketId: string, status: SupportTicket['status']) => void;
  onDeleteReview?: (reviewId: string) => void;
}

export const AdminSupportReviewsSection: React.FC<AdminSupportReviewsSectionProps> = ({
  tickets,
  reviews,
  onUpdateTicketStatus,
  onDeleteReview,
}) => {
  return (
    <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* Support Tickets */}
      <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-[16px] font-extrabold text-[#0b041d] dark:text-white">
                Tickets de Atención al Lector ({tickets.length})
              </h3>
              <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                Consultas, reclamos y seguimiento enviados desde la tienda
              </p>
            </div>
          </div>
        </div>

        {tickets.length === 0 ? (
          <div className="rounded-xl bg-[#f5f3ef] dark:bg-[#0b041d] p-6 text-center text-[13px] text-[#49454d] dark:text-[#cec0e4]">
            No hay tickets de soporte pendientes.
          </div>
        ) : (
          <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
            {tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="rounded-xl bg-[#f5f3ef] dark:bg-[#0b041d] p-4 space-y-2 border border-transparent dark:border-[#2d214a]"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono text-[11px] font-bold text-[#6844c7] dark:text-[#c4b0ff]">
                    #{ticket.id} · {ticket.topic}
                  </span>
                  {onUpdateTicketStatus && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTicketStatus(
                          ticket.id,
                          ticket.status === 'Recibido' ? 'En atención' : 'Recibido'
                        )
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                        ticket.status === 'En atención'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {ticket.status === 'En atención' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      <span>{ticket.status}</span>
                    </button>
                  )}
                </div>
                <p className="text-[13px] text-[#0b041d] dark:text-white">{ticket.message}</p>
                <p className="text-[11px] text-[#49454d] dark:text-[#cec0e4]">
                  {ticket.name} ({ticket.email}) · {ticket.createdAt}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Reviews Moderation */}
      <div className="bg-white dark:bg-[#170e2e] border border-transparent dark:border-[#2d214a] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#e8ddff] dark:bg-[#311f5e] text-[#6844c7] dark:text-[#c4b0ff] flex items-center justify-center">
              <Star className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-[16px] font-extrabold text-[#0b041d] dark:text-white">
                Moderación de Reseñas ({reviews.length})
              </h3>
              <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">
                Supervisa valoraciones y comentarios de la comunidad
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
          {reviews.slice(0, 25).map((rev) => (
            <div
              key={rev.id}
              className="rounded-xl bg-[#f5f3ef] dark:bg-[#0b041d] p-4 flex items-start justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-[13px] text-[#0b041d] dark:text-white">
                    {rev.authorName}
                  </span>
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e8ddff] dark:bg-[#311f5e] text-[#310082] dark:text-[#e8ddff]">
                    {rev.sku}
                  </span>
                  <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    ★ {rev.rating}/5
                  </span>
                </div>
                <p className="text-[12px] text-[#49454d] dark:text-[#cec0e4]">{rev.comment}</p>
                <span className="text-[10px] text-[#7a757d] dark:text-[#a89bc2] block">
                  {rev.dateLabel}
                  {rev.verifiedPurchase ? ' · Compra verificada' : ''}
                </span>
              </div>
              {onDeleteReview && (
                <button
                  type="button"
                  onClick={() => onDeleteReview(rev.id)}
                  title="Eliminar reseña"
                  className="p-2 rounded-lg bg-white dark:bg-[#170e2e] hover:bg-[#ffdad6] text-[#49454d] dark:text-[#cec0e4] hover:text-[#ba1a1a] transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
