import QRCode from 'qrcode';

export type WalletBrand = 'Yape' | 'Plin';

export interface PaymentQrPayload {
  wallet: WalletBrand;
  amount: number;
  reference: string;
  merchantPhone?: string;
}

/**
 * Generates a realistic, high-density scannable EMVCo-style Peru QR data URL
 * encoding merchant details, currency (PEN), exact amount, and operation reference.
 */
export async function generatePaymentQrDataUrl({
  wallet,
  amount,
  reference,
  merchantPhone = '987654321',
}: PaymentQrPayload): Promise<string> {
  const formattedAmount = amount.toFixed(2);
  const emvPayload = [
    '000201',
    '010212',
    `26380010PE.BCP.${wallet.toUpperCase()}0111+51${merchantPhone}`,
    '52045942', // Book Stores MCC
    '5303604', // ISO 4217 PEN
    `54${String(formattedAmount.length).padStart(2, '0')}${formattedAmount}`,
    '5802PE',
    '5926CALIFORNIA LIBROS MANGA SAC',
    '6004LIMA',
    `62140510${reference}`,
    '6304A9F2',
  ].join('');

  return QRCode.toDataURL(emvPayload, {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 360,
    color: {
      dark: wallet === 'Yape' ? '#2c0b3d' : '#053b4a',
      light: '#ffffff',
    },
  });
}
