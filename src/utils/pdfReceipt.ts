import QRCode from 'qrcode';
import { Order, Product } from '../types';

const ISSUER_RUC = '20609912341';

function isDigitalOrder(order: Order): boolean {
  return Boolean(
    order.department === 'Entrega Digital (PDF)' ||
      order.pickupStore?.includes('Digital PDF') ||
      order.address?.includes('PDF digital')
  );
}

function formatOrderTimestamp(order: Order): { display: string; isoDate: string } {
  const date = order.createdAt ? new Date(order.createdAt) : new Date();
  if (Number.isNaN(date.getTime())) {
    return {
      display: order.dateLabel || 'Fecha reciente',
      isoDate: new Date().toISOString().slice(0, 10),
    };
  }
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return {
    display: `${dd}/${mm}/${yyyy} ${hh}:${min}`,
    isoDate: `${yyyy}-${mm}-${dd}`,
  };
}

function integerToSpanishWords(num: number): string {
  const n = Math.floor(Math.max(0, num));
  if (n === 0) return 'CERO';

  const units = [
    '',
    'UNO',
    'DOS',
    'TRES',
    'CUATRO',
    'CINCO',
    'SEIS',
    'SIETE',
    'OCHO',
    'NUEVE',
    'DIEZ',
    'ONCE',
    'DOCE',
    'TRECE',
    'CATORCE',
    'QUINCE',
    'DIECISEIS',
    'DIECISIETE',
    'DIECIOCHO',
    'DIECINUEVE',
    'VEINTE',
    'VEINTIUNO',
    'VEINTIDOS',
    'VEINTITRES',
    'VEINTICUATRO',
    'VEINTICINCO',
    'VEINTISEIS',
    'VEINTISIETE',
    'VEINTIOCHO',
    'VEINTINUEVE',
  ];
  const tens = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const hundreds = [
    '',
    'CIENTO',
    'DOSCIENTOS',
    'TRESCIENTOS',
    'CUATROCIENTOS',
    'QUINIENTOS',
    'SEISCIENTOS',
    'SETECIENTOS',
    'OCHOCIENTOS',
    'NOVECIENTOS',
  ];

  const underThousand = (val: number): string => {
    if (val === 0) return '';
    if (val === 100) return 'CIEN';
    const h = Math.floor(val / 100);
    const rem = val % 100;
    const hPart = hundreds[h];
    let rPart = '';
    if (rem > 0 && rem < 30) {
      rPart = units[rem];
    } else if (rem >= 30) {
      const t = Math.floor(rem / 10);
      const u = rem % 10;
      rPart = u > 0 ? `${tens[t]} Y ${units[u]}` : tens[t];
    }
    return [hPart, rPart].filter(Boolean).join(' ');
  };

  if (n < 1000) return underThousand(n);

  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  const parts: string[] = [];

  if (millions === 1) parts.push('UN MILLON');
  else if (millions > 1) parts.push(`${underThousand(millions)} MILLONES`);

  if (thousands === 1) parts.push('MIL');
  else if (thousands > 1) parts.push(`${underThousand(thousands)} MIL`);

  if (rest > 0) parts.push(underThousand(rest));
  return parts.join(' ');
}

function amountToSpanishWords(amount: number): string {
  const safe = Math.max(0, Number(amount) || 0);
  const whole = Math.floor(safe);
  const cents = Math.round((safe - whole) * 100);
  const adjustedWhole = cents === 100 ? whole + 1 : whole;
  const adjustedCents = cents === 100 ? 0 : cents;
  return `SON: ${integerToSpanishWords(adjustedWhole)} CON ${String(adjustedCents).padStart(2, '0')}/100 SOLES`;
}

function computeSimpleHash(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `${hex}-${seed.length.toString(16).toUpperCase().padStart(2, '0')}CAL`;
}

export async function downloadOrderReceiptPdf(order: Order): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const isFactura = order.documentType === 'factura';
  const serialCode = isFactura ? 'F001' : 'B001';
  const serialNumber = order.id.replace(/\D/g, '').slice(-5).padStart(5, '0');
  const docTypeSunat = isFactura ? '01' : '03';
  const docLabel = isFactura
    ? `FACTURA ELECTRONICA ${serialCode}-${serialNumber}`
    : `BOLETA DE VENTA ${serialCode}-${serialNumber}`;
  const { display: issuedAtDisplay, isoDate } = formatOrderTimestamp(order);
  const digitalDelivery = isDigitalOrder(order);

  const taxableProducts = Math.max(0, order.subtotal - order.discount);
  const opGravada = taxableProducts / 1.18;
  const igv = taxableProducts - opGravada;

  // SUNAT-format QR payload
  const clientDocType = isFactura ? '6' : '1';
  const sunatHash = computeSimpleHash(`${order.id}|${order.total.toFixed(2)}|${order.documentNumber}`);
  const sunatQrPayload = [
    ISSUER_RUC,
    docTypeSunat,
    serialCode,
    serialNumber,
    igv.toFixed(2),
    order.total.toFixed(2),
    isoDate,
    clientDocType,
    order.documentNumber || '00000000',
    sunatHash,
  ].join('|');

  let qrDataUrl = '';
  try {
    qrDataUrl = await QRCode.toDataURL(sunatQrPayload, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 240,
      color: { dark: '#0b041d', light: '#ffffff' },
    });
  } catch {
    qrDataUrl = '';
  }

  // Header Banner
  doc.setFillColor(36, 27, 54);
  doc.rect(0, 0, 210, 38, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('CALIFORNIA', 16, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(232, 221, 255);
  doc.text(`CALIFORNIA LIBROS & MANGA S.A.C. | RUC: ${ISSUER_RUC}`, 16, 23);
  doc.text('Av. Larco 840, Miraflores - Lima, Perú', 16, 29);

  // Right Document Box
  doc.setFillColor(104, 68, 199);
  doc.roundedRect(122, 7, 74, 24, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(docLabel, 159, 15, { align: 'center' });
  doc.setFontSize(10.5);
  doc.text(`ORDEN #${order.id}`, 159, 22, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Emisión: ${issuedAtDisplay}`, 159, 27.5, { align: 'center' });

  // Dynamic Customer Info Card
  const deliveryLine = digitalDelivery
    ? `Modalidad: Entrega Digital (PDF) - Envío a ${order.email}`
    : order.deliveryMode === 'retiro'
      ? `Retiro en Tienda: ${order.pickupStore || order.address}`
      : `Dirección: ${order.address}, ${order.district} (${order.department})`;

  const wrappedDelivery = doc.splitTextToSize(deliveryLine, 172);
  const trackingLine = order.trackingCode
    ? `Rastreo (${order.courierName || 'Courier'}): ${order.trackingCode}`
    : '';

  const infoLinesCount =
    3 + (order.businessName ? 1 : 0) + wrappedDelivery.length + (trackingLine ? 1 : 0);
  const cardHeight = 14 + infoLinesCount * 6;

  let y = 46;
  doc.setFillColor(245, 243, 239);
  doc.roundedRect(14, y, 182, cardHeight, 3, 3, 'F');

  doc.setTextColor(11, 4, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DATOS DEL CLIENTE Y ENTREGA', 18, y + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(40, 40, 40);

  let infoY = y + 14.5;
  doc.text(`Cliente: ${order.customerName}`, 18, infoY);
  doc.text(`${isFactura ? 'RUC' : 'DNI'}: ${order.documentNumber}`, 132, infoY);

  if (order.businessName) {
    infoY += 6;
    doc.text(`Razón Social: ${order.businessName.slice(0, 72)}`, 18, infoY);
  }

  infoY += 6;
  doc.text(`Correo: ${order.email}`, 18, infoY);
  doc.text(`Teléfono: ${order.phone}`, 132, infoY);

  infoY += 6;
  doc.text(wrappedDelivery, 18, infoY);
  infoY += wrappedDelivery.length * 5.2;

  doc.text(`Método de Pago: ${order.paymentMethod}`, 18, infoY + 0.8);
  doc.text(`Estado: ${order.status.toUpperCase()}`, 132, infoY + 0.8);

  if (trackingLine) {
    infoY += 6.5;
    doc.text(trackingLine, 18, infoY);
  }

  // Table Helper
  const drawTableHeader = (startY: number) => {
    doc.setFillColor(11, 4, 29);
    doc.rect(14, startY, 182, 9, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('CANT.', 18, startY + 6);
    doc.text('SKU', 34, startY + 6);
    doc.text('DESCRIPCIÓN DEL PRODUCTO', 60, startY + 6);
    doc.text('P. UNIT', 156, startY + 6, { align: 'right' });
    doc.text('IMPORTE', 192, startY + 6, { align: 'right' });
    return startY + 14;
  };

  y = drawTableHeader(y + cardHeight + 7);

  doc.setTextColor(27, 28, 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);

  order.items.forEach((item) => {
    if (y > 225) {
      doc.addPage();
      y = drawTableHeader(20);
      doc.setTextColor(27, 28, 26);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
    }

    const lineTotal = item.price * item.qty;
    const titleWrapped = doc.splitTextToSize(item.title, 74).slice(0, 2);
    doc.text(String(item.qty), 20, y);
    doc.text(item.sku.slice(0, 14), 34, y);
    doc.text(titleWrapped, 60, y);
    doc.text(`S/ ${item.price.toFixed(2)}`, 156, y, { align: 'right' });
    doc.text(`S/ ${lineTotal.toFixed(2)}`, 192, y, { align: 'right' });

    const rowHeight = titleWrapped.length > 1 ? 12.5 : 8.5;
    doc.setDrawColor(235, 232, 228);
    doc.line(14, y + rowHeight - 4.5, 196, y + rowHeight - 4.5);
    y += rowHeight;
  });

  // Ensure enough room for totals + QR footer
  if (y > 218) {
    doc.addPage();
    y = 24;
  } else {
    y += 5;
  }

  // Left: SUNAT QR + Amount in words
  if (qrDataUrl) {
    doc.setDrawColor(220, 215, 232);
    doc.roundedRect(14, y, 36, 36, 2, 2, 'D');
    doc.addImage(qrDataUrl, 'PNG', 16, y + 2, 32, 32);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(11, 4, 29);
  const wordsLines = doc.splitTextToSize(amountToSpanishWords(order.total), 62);
  doc.text(wordsLines, 54, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(95, 90, 105);
  doc.text(`Hash SUNAT: ${sunatHash}`, 54, y + 18);
  doc.text('Representación impresa del', 54, y + 24);
  doc.text('Comprobante Electrónico.', 54, y + 28.5);
  doc.text(`Autorizado mediante SUNAT`, 54, y + 33);

  // Right: Totals Breakdown Box
  const totalsBoxHeight = order.discount > 0 ? 48 : 42;
  doc.setFillColor(245, 243, 239);
  doc.roundedRect(120, y, 76, totalsBoxHeight, 3, 3, 'F');

  let lineY = y + 8;
  doc.setFontSize(9);
  doc.setTextColor(73, 69, 77);
  doc.text('Op. Gravada (Prod.):', 124, lineY);
  doc.text(`S/ ${opGravada.toFixed(2)}`, 192, lineY, { align: 'right' });

  lineY += 6.5;
  doc.text('IGV (18%):', 124, lineY);
  doc.text(`S/ ${igv.toFixed(2)}`, 192, lineY, { align: 'right' });

  if (order.discount > 0) {
    lineY += 6.5;
    doc.text('Descuento cupón:', 124, lineY);
    doc.text(`- S/ ${order.discount.toFixed(2)}`, 192, lineY, { align: 'right' });
  }

  lineY += 6.5;
  doc.text('Envío:', 124, lineY);
  doc.text(
    order.shipping === 0 ? (digitalDelivery ? 'Digital (S/ 0)' : 'Gratis') : `S/ ${order.shipping.toFixed(2)}`,
    192,
    lineY,
    { align: 'right' }
  );

  doc.setDrawColor(202, 196, 205);
  doc.line(124, lineY + 3.5, 192, lineY + 3.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(11, 4, 29);
  doc.text('TOTAL PAGADO:', 124, lineY + 11.5);
  doc.text(`S/ ${order.total.toFixed(2)}`, 192, lineY + 11.5, { align: 'right' });

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(122, 117, 125);
  doc.text(
    'CALIFORNIA Libros & Manga Perú - Consultas y postventa en californialibros.pe',
    105,
    284,
    { align: 'center' }
  );

  const filePrefix = isFactura ? 'Factura' : 'Boleta';
  doc.save(`${filePrefix}-${order.id}.pdf`);
}

export async function downloadAdminInventoryPdf(
  products: Product[],
  orders: Order[]
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const totalRev = orders.reduce((acc, o) => acc + o.total, 0);
  const totalStock = products.reduce((acc, p) => acc + p.stock, 0);
  const inventoryValue = products.reduce((acc, p) => acc + p.price * p.stock, 0);
  const lowStockCount = products.filter((p) => p.stock <= 5).length;

  // Header
  doc.setFillColor(36, 27, 54);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.text('CALIFORNIA - REPORTE DE INVENTARIO Y VENTAS', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(232, 221, 255);
  doc.text(
    `Generado: ${new Date().toLocaleString('es-PE')}   |   SKUs: ${products.length}   |   Stock bajo (<=5): ${lowStockCount}`,
    14,
    24
  );

  // KPI Summary Cards
  const kpiY = 40;
  const kpis = [
    { label: 'Ventas Totales', value: `S/ ${totalRev.toFixed(2)}` },
    { label: 'Órdenes Registradas', value: `${orders.length} pedidos` },
    { label: 'Unidades en Stock', value: `${totalStock} u.` },
    { label: 'Valorizado Inventario', value: `S/ ${inventoryValue.toFixed(2)}` },
  ];
  kpis.forEach((kpi, idx) => {
    const x = 14 + idx * 46.5;
    doc.setFillColor(245, 243, 239);
    doc.roundedRect(x, kpiY, 43.5, 17, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(95, 90, 105);
    doc.text(kpi.label, x + 3, kpiY + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(11, 4, 29);
    doc.text(kpi.value, x + 3, kpiY + 13);
  });

  // Payment methods breakdown strip
  const methodTotals: Record<string, { count: number; total: number }> = {};
  orders.forEach((o) => {
    const key = o.paymentMethod;
    if (!methodTotals[key]) methodTotals[key] = { count: 0, total: 0 };
    methodTotals[key].count += 1;
    methodTotals[key].total += o.total;
  });
  const methodSummaryText =
    Object.entries(methodTotals)
      .map(([method, info]) => `${method}: ${info.count} (S/ ${info.total.toFixed(2)})`)
      .join('   |   ') || 'Sin ventas registradas aún';

  doc.setFillColor(249, 247, 255);
  doc.roundedRect(14, 61, 182, 11, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(80, 40, 173);
  doc.text('Desglose por método:', 17, 68);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(45, 42, 51);
  doc.text(methodSummaryText.slice(0, 105), 48, 68);

  const drawInventoryHeader = (startY: number) => {
    doc.setFillColor(11, 4, 29);
    doc.rect(14, startY, 182, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text('SKU', 17, startY + 5.5);
    doc.text('TÍTULO', 42, startY + 5.5);
    doc.text('CATEGORÍA', 122, startY + 5.5);
    doc.text('PRECIO', 164, startY + 5.5, { align: 'right' });
    doc.text('STOCK', 192, startY + 5.5, { align: 'right' });
    return startY + 13;
  };

  let y = drawInventoryHeader(78);

  products.forEach((p) => {
    if (y > 274) {
      doc.addPage();
      y = drawInventoryHeader(18);
    }

    const isLow = p.stock <= 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(27, 28, 26);
    doc.text(p.sku.slice(0, 14), 17, y);
    doc.text(p.shortTitle.slice(0, 38), 42, y);
    doc.text(p.categoryLabel.slice(0, 18), 122, y);
    doc.text(`S/ ${p.price.toFixed(2)}`, 164, y, { align: 'right' });

    if (isLow) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(185, 28, 28);
      doc.text(`${p.stock} u. (BAJO)`, 192, y, { align: 'right' });
    } else {
      doc.setTextColor(27, 28, 26);
      doc.text(`${p.stock} u.`, 192, y, { align: 'right' });
    }

    doc.setDrawColor(238, 235, 230);
    doc.line(14, y + 2.5, 196, y + 2.5);
    y += 7.5;
  });

  doc.save('Reporte-CALIFORNIA-Peru.pdf');
}

export async function downloadDigitalEditionPdf(
  order: Order,
  catalogProducts: Product[] = []
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const items = order.items.length > 0 ? order.items : [];
  const { display: issuedAtDisplay } = formatOrderTimestamp(order);

  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (index > 0) doc.addPage();
    const product = catalogProducts.find((p) => p.sku === item.sku);

    let licenseQrUrl = '';
    try {
      const payload = `CALIFORNIA|LICENCIA-DIGITAL|${order.id}|${item.sku}|${order.email}`;
      licenseQrUrl = await QRCode.toDataURL(payload, {
        errorCorrectionLevel: 'M',
        margin: 1,
        width: 220,
        color: { dark: '#241b36', light: '#ffffff' },
      });
    } catch {
      licenseQrUrl = '';
    }

    // Top Editorial Banner
    doc.setFillColor(36, 27, 54);
    doc.rect(0, 0, 210, 42, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text('CALIFORNIA LIBROS & MANGA', 16, 17);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(232, 221, 255);
    doc.text('EDICIÓN DIGITAL PDF - LICENCIA PERSONAL DE LECTURA', 16, 25);
    doc.text(
      `Orden #${order.id}  |  Emisión: ${issuedAtDisplay}  |  Titular: ${order.customerName}`,
      16,
      33
    );

    // Title Banner
    doc.setFillColor(104, 68, 199);
    doc.roundedRect(14, 50, 182, 30, 3, 3, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    const wrappedTitle = doc.splitTextToSize(item.title, 170).slice(0, 2);
    doc.text(wrappedTitle, 20, 60);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(232, 221, 255);
    doc.text(
      `Autor: ${item.author}   |   SKU: ${item.sku}   |   Licencias adquiridas: ${item.qty}`,
      20,
      74
    );

    // Metadata Card + License QR
    const metaY = 88;
    doc.setFillColor(245, 243, 239);
    doc.roundedRect(14, metaY, 182, 42, 3, 3, 'F');

    doc.setTextColor(11, 4, 29);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('FICHA EDITORIAL Y LICENCIA', 20, metaY + 9);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(55, 52, 61);
    doc.text(`Editorial: ${product?.publisher || 'CALIFORNIA Editorial'}`, 20, metaY + 17);
    doc.text(`Categoría: ${product?.categoryLabel || 'Lectura Digital'}`, 20, metaY + 24);
    doc.text(`Idioma: ${product?.language || 'Español'}`, 20, metaY + 31);
    doc.text(`ISBN: ${product?.isbn || '978-612-0000-00-0'}`, 20, metaY + 38);

    if (licenseQrUrl) {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(154, metaY + 4, 34, 34, 2, 2, 'F');
      doc.addImage(licenseQrUrl, 'PNG', 156, metaY + 6, 30, 30);
    }

    // Synopsis
    let y = 142;
    doc.setTextColor(11, 4, 29);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Sinopsis de la obra', 16, y);

    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(45, 42, 51);
    const synopsisText =
      product?.synopsis ||
      'Edición digital autorizada para lectura personal desde computadora, tablet o teléfono móvil.';
    const wrappedSynopsis = doc.splitTextToSize(synopsisText, 178);
    doc.text(wrappedSynopsis, 16, y);

    y += wrappedSynopsis.length * 5.5 + 10;
    doc.setFillColor(249, 247, 255);
    doc.setDrawColor(208, 194, 244);
    doc.roundedRect(14, y, 182, 50, 3, 3, 'FD');
    doc.setTextColor(80, 40, 173);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('CAPÍTULO DE INICIO - LECTURA EN DISPOSITIVO', 20, y + 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(55, 52, 61);
    const readerNote = doc.splitTextToSize(
      `Gracias por adquirir "${item.title}" en formato digital PDF en CALIFORNIA Libros & Manga. Este documento certifica tu licencia personal e intransferible asociada a ${order.email} (Comprobante ${order.id}). Escanea el código QR superior para validar la autenticidad de tu ejemplar.`,
      170
    );
    doc.text(readerNote, 20, y + 19);

    // Footer
    doc.setFontSize(8.5);
    doc.setTextColor(122, 117, 125);
    doc.text(
      `CALIFORNIA Libros & Manga Perú - Página ${index + 1} de ${items.length} - Uso personal`,
      105,
      284,
      { align: 'center' }
    );
  }

  doc.save(`Edicion-Digital-${order.id}.pdf`);
}
