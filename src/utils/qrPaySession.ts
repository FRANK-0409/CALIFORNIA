import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { WalletBrand } from './qrGenerator';

export interface QrPaySession {
  sessionId: string;
  refCode: string;
  wallet: WalletBrand;
  amount: number;
  itemsSummary: string;
  customerName: string;
  status: 'pending' | 'paid' | 'expired';
  operationCode?: string;
  expiresAt: number;
}

interface SupabaseQrSessionRow {
  session_id: string;
  ref_code: string;
  wallet: string;
  amount: number | string;
  items_summary: string;
  customer_name: string;
  status: 'pending' | 'paid' | 'expired';
  operation_code?: string | null;
  expires_at: string;
}

function mapSupabaseRow(row: SupabaseQrSessionRow): QrPaySession {
  return {
    sessionId: row.session_id,
    refCode: row.ref_code,
    wallet: row.wallet === 'Plin' ? 'Plin' : 'Yape',
    amount: Number(row.amount || 0),
    itemsSummary: row.items_summary,
    customerName: row.customer_name,
    status: row.status,
    operationCode: row.operation_code || undefined,
    expiresAt: new Date(row.expires_at).getTime(),
  };
}

function pickSingleRow(data: unknown): SupabaseQrSessionRow | null {
  if (!data) return null;
  if (Array.isArray(data)) {
    return (data[0] as SupabaseQrSessionRow | undefined) || null;
  }
  return data as SupabaseQrSessionRow;
}

export async function createQrPaySession(input: {
  wallet: WalletBrand;
  amount: number;
  refCode: string;
  itemsSummary: string;
  customerName: string;
}): Promise<QrPaySession> {
  if (isSupabaseConfigured && supabase) {
    const { data: authData } = await supabase.auth.getSession();
    if (authData.session) {
      const { data, error } = await supabase.rpc('create_qr_pay_session', {
        p_wallet: input.wallet,
        p_amount: input.amount,
        p_ref_code: input.refCode,
        p_items_summary: input.itemsSummary,
        p_customer_name: input.customerName,
      });
      if (!error) {
        const row = pickSingleRow(data);
        if (row) return mapSupabaseRow(row);
      } else {
        console.warn('[createQrPaySession] Supabase RPC fallback:', error.message);
      }
    }
  }

  const res = await fetch('/api/qr-pay/sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as QrPaySession & { error?: string };
  if (!res.ok || !data.sessionId) {
    throw new Error(data.error || 'No se pudo iniciar la sesión de pago QR.');
  }
  return data;
}

export async function getQrPaySession(sessionId: string): Promise<QrPaySession> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('get_qr_pay_session', {
      p_session_id: sessionId,
    });
    if (!error) {
      const row = pickSingleRow(data);
      if (row) return mapSupabaseRow(row);
    }
  }

  const res = await fetch(`/api/qr-pay/sessions/${encodeURIComponent(sessionId)}`);
  const data = (await res.json()) as QrPaySession & { error?: string };
  if (!res.ok || !data.sessionId) {
    throw new Error(data.error || 'Sesión de pago QR no encontrada o expirada.');
  }
  return data;
}

export async function confirmQrPaySession(
  sessionId: string,
  wallet: WalletBrand
): Promise<QrPaySession> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('confirm_qr_pay_session', {
      p_session_id: sessionId,
      p_wallet: wallet,
    });
    if (!error) {
      const row = pickSingleRow(data);
      if (row) return mapSupabaseRow(row);
    } else if (!error.message?.toLowerCase().includes('could not find the function')) {
      throw new Error(error.message);
    }
  }

  const res = await fetch(
    `/api/qr-pay/sessions/${encodeURIComponent(sessionId)}/confirm`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wallet }),
    }
  );
  const data = (await res.json()) as QrPaySession & { error?: string };
  if (!res.ok || !data.sessionId) {
    throw new Error(data.error || 'No se pudo autorizar el pago.');
  }
  return data;
}
