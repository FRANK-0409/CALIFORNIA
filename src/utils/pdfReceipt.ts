import { Order, Product } from '../types';

export async function downloadOrderReceiptPdf(order: Order): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const isFactura = order.documentType === 'factura';
  const serialNumber = order.id.replace(/\D/g, '').slice(-5).padStart(5, '0');
  const docLabel = isFactura
    ? `FACTURA ELECTRONICA F001-${serialNumber}`
    : `BOLETA DE VENTA ELECTRONICA B001-${serialNumber}`;

  // Header Banner
  doc.setFillColor(36, 27, 54);
  doc.rect(0, 0, 210, 38, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('CALIFORNIA', 16, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(232, 221, 255);
  doc.text('LIBROS & MANGA • PERU | RUC: 20609912341', 16, 24);
  doc.text('Av. Larco 840, Miraflores — Lima, Peru', 16, 30);

  // Right Document Box
  doc.setFillColor(104, 68, 199);
  doc.roundedRect(126, 8, 68, 22, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(docLabel, 160, 16, { align: 'center' });
  doc.setFontSize(11);
  doc.text(`ORDEN #${order.id}`, 160, 24, { align: 'center' });

  // Customer Info Section
  let y = 50;
  doc.setFillColor(245, 243, 239);
  doc.roundedRect(14, y - 5, 182, 42, 3, 3, 'F');

  doc.setTextColor(11, 4, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DATOS DEL CLIENTE Y ENTREGA', 18, y + 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(40, 40, 40);

  y += 9;
  doc.text(`Cliente: ${order.customerName}`, 18, y);
  doc.text(`${isFactura ? 'RUC' : 'DNI'}: ${order.documentNumber}`, 130, y);

  y += 6.5;
  if (order.businessName) {
    doc.text(`Razon Social: ${order.businessName}`, 18, y);
    y += 6.5;
  }
  doc.text(`Correo: ${order.email}`, 18, y);
  doc.text(`Telefono: ${order.phone}`, 130, y);

  y += 6.5;
  const deliveryText =
    order.deliveryMode === 'retiro'
      ? `Retiro en Tienda: ${order.address}`
      : `Direccion: ${order.address}, ${order.district} (${order.department})`;
  doc.text(deliveryText.slice(0, 92), 18, y);

  y += 6.5;
  doc.text(`Metodo de Pago: ${order.paymentMethod}`, 18, y);
  doc.text(`Fecha: ${order.dateLabel}`, 130, y);

  // Table Header
  y = 102;
  doc.setFillColor(11, 4, 29);
  doc.rect(14, y, 182, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('CANT.', 18, y + 6);
  doc.text('SKU', 35, y + 6);
  doc.text('DESCRIPCION DEL PRODUCTO', 60, y + 6);
  doc.text('P. UNIT', 152, y + 6, { align: 'right' });
  doc.text('IMPORTE', 192, y + 6, { align: 'right' });

  y += 14;
  doc.setTextColor(27, 28, 26);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  order.items.forEach((item) => {
    const lineTotal = item.price * item.qty;
    doc.text(String(item.qty), 21, y);
    doc.text(item.sku, 35, y);
    doc.text(item.title.slice(0, 44), 60, y);
    doc.text(`S/ ${item.price.toFixed(2)}`, 152, y, { align: 'right' });
    doc.text(`S/ ${lineTotal.toFixed(2)}`, 192, y, { align: 'right' });

    doc.setDrawColor(235, 232, 228);
    doc.line(14, y + 3, 196, y + 3);
    y += 9;
  });

  // Totals Breakdown (SUNAT IGV 18% included in total)
  y += 6;
  const taxableProducts = Math.max(0, order.subtotal - order.discount);
  const opGravada = taxableProducts / 1.18;
  const igv = taxableProducts - opGravada;

  doc.setFillColor(245, 243, 239);
  doc.roundedRect(114, y, 82, order.discount > 0 ? 52 : 46, 3, 3, 'F');

  let lineY = y + 8;
  doc.setFontSize(9.5);
  doc.setTextColor(73, 69, 77);
  doc.text('Op. Gravada (Prod.):', 120, lineY);
  doc.text(`S/ ${opGravada.toFixed(2)}`, 190, lineY, { align: 'right' });

  lineY += 7;
  doc.text('IGV (18%):', 120, lineY);
  doc.text(`S/ ${igv.toFixed(2)}`, 190, lineY, { align: 'right' });

  if (order.discount > 0) {
    lineY += 7;
    doc.text('Descuento cupon:', 120, lineY);
    doc.text(`- S/ ${order.discount.toFixed(2)}`, 190, lineY, { align: 'right' });
  }

  lineY += 7;
  doc.text('Envio:', 120, lineY);
  doc.text(order.shipping === 0 ? 'Gratis' : `S/ ${order.shipping.toFixed(2)}`, 190, lineY, {
    align: 'right',
  });

  doc.setDrawColor(202, 196, 205);
  doc.line(120, lineY + 4, 190, lineY + 4);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(11, 4, 29);
  doc.text('TOTAL PAGADO:', 120, lineY + 13);
  doc.text(`S/ ${order.total.toFixed(2)}`, 190, lineY + 13, { align: 'right' });

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(122, 117, 125);
  doc.text(
    'Representacion impresa del Comprobante Electronico SUNAT • CALIFORNIA Libros & Manga Peru.',
    105,
    280,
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

  doc.setFillColor(36, 27, 54);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('CALIFORNIA — REPORTE DE INVENTARIO Y VENTAS', 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(232, 221, 255);
  const totalRev = orders.reduce((acc, o) => acc + o.total, 0);
  const totalStock = products.reduce((acc, p) => acc + p.stock, 0);
  doc.text(
    `SKUs Activos: ${products.length}   |   Stock Total: ${totalStock} u.   |   Ordenes: ${orders.length}   |   Ventas: S/ ${totalRev.toFixed(2)}`,
    14,
    24
  );

  let y = 42;
  doc.setFillColor(11, 4, 29);
  doc.rect(14, y, 182, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('SKU', 17, y + 5.5);
  doc.text('TITULO', 40, y + 5.5);
  doc.text('CATEGORIA', 124, y + 5.5);
  doc.text('PRECIO', 164, y + 5.5, { align: 'right' });
  doc.text('STOCK', 190, y + 5.5, { align: 'right' });

  y += 13;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(27, 28, 26);

  products.forEach((p) => {
    if (y > 272) {
      doc.addPage();
      y = 20;
    }
    doc.text(p.sku, 17, y);
    doc.text(p.shortTitle.slice(0, 40), 40, y);
    doc.text(p.categoryLabel, 124, y);
    doc.text(`S/ ${p.price.toFixed(2)}`, 164, y, { align: 'right' });
    doc.text(`${p.stock} u.`, 190, y, { align: 'right' });
    doc.setDrawColor(238, 235, 230);
    doc.line(14, y + 2.5, 196, y + 2.5);
    y += 7.5;
  });

  doc.save('Reporte-CALIFORNIA-Peru.pdf');
}
