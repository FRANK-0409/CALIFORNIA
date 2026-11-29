import QRCode from 'qrcode';

export type WalletBrand = 'Yape' | 'Plin';

export interface PaymentQrPayload {
  wallet: WalletBrand;
  amount: number;
  reference: string;
  merchantPhone?: string;
}

function computeCrc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function renderQrDataUrl(payload: string, wallet: WalletBrand): Promise<string> {
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'H',
    margin: 2,
    width: 360,
    color: {
      dark: wallet === 'Yape' ? '#2c0b3d' : '#053b4a',
      light: '#ffffff',
    },
  });
}

/**
 * Generates a scannable EMVCo-style Peru QR data URL encoding merchant details,
 * currency (PEN), exact amount, operation reference, and a valid CRC-16/CCITT checksum.
 */
export async function generatePaymentQrDataUrl({
  wallet,
  amount,
  reference,
  merchantPhone = '987654321',
}: PaymentQrPayload): Promise<string> {
  const formattedAmount = amount.toFixed(2);
  const bodyWithoutCrc = [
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
    '6304',
  ].join('');
  const emvPayload = `${bodyWithoutCrc}${computeCrc16Ccitt(bodyWithoutCrc)}`;

  return renderQrDataUrl(emvPayload, wallet);
}

/**
 * Generates a scannable QR data URL pointing to the live mobile demo payment page.
 */
export async function generatePaymentUrlQrDataUrl(
  paymentUrl: string,
  wallet: WalletBrand
): Promise<string> {
  return renderQrDataUrl(paymentUrl, wallet);
}
