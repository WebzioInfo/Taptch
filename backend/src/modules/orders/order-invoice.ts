import PDFDocument = require('pdfkit');
import * as fs from 'fs';
import * as path from 'path';

let cachedLogoBuffer: Buffer | null | undefined;
function getTaptchLogoBuffer(): Buffer | null {
  if (cachedLogoBuffer !== undefined) return cachedLogoBuffer;
  const candidates = [
    path.resolve(process.cwd(), '../frontend/public/assets/brand/taptch-logo-black.png'),
    path.resolve(process.cwd(), 'frontend/public/assets/brand/taptch-logo-black.png'),
    path.resolve(__dirname, '../../../../frontend/public/assets/brand/taptch-logo-black.png'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        cachedLogoBuffer = fs.readFileSync(p);
        return cachedLogoBuffer;
      }
    } catch {
      // continue
    }
  }
  cachedLogoBuffer = null;
  return null;
}

function getTaptchLogoDataUri(): string | null {
  const buf = getTaptchLogoBuffer();
  return buf ? `data:image/png;base64,${buf.toString('base64')}` : null;
}

export interface InvoiceLineItem {
  index: number;
  description: string;
  hsnSac: string;
  quantity: number;
  unitPriceInr: number;
  taxableValueInr: number;
  gstRatePercent: number;
  gstAmountInr: number;
  lineTotalInr: number;
}

export interface OrderInvoiceData {
  invoiceNumber: string;
  invoiceDate: string;
  orderNumber: string;
  orderDate: string;
  paymentMode: string;
  paymentStatus: string;
  seller: {
    legalName: string;
    address: string;
    gstin: string;
    state: string;
    stateCode: string;
    email: string;
    phone: string;
    terms?: string;
    missingConfigWarning?: string | null;
  };
  buyer: {
    name: string;
    phone: string;
    email: string;
    address: string;
    state: string;
    pincode: string;
    stateCode: string;
  };
  items: InvoiceLineItem[];
  isIntraState: boolean;
  gstRatePercent: number;
  subtotalInr: number;
  discountInr: number;
  couponCode: string | null;
  shippingInr: number;
  cgstInr: number;
  sgstInr: number;
  igstInr: number;
  totalTaxInr: number;
  roundOffInr: number;
  grandTotalInr: number;
  amountInWords: string;
}

export function formatInrInvoice(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatInvoiceDate(input: Date | string | null | undefined): string {
  if (!input) return '—';
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`.trim();
}

function integerToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const hundred = Math.floor((num % 1000) / 100);
  const rest = num % 100;

  if (crore) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (rest) parts.push(twoDigitsToWords(rest));
  return parts.join(' ').trim();
}

export function amountToIndianWords(amount: number): string {
  const safe = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);
  const rupeePart = `Rupees ${integerToIndianWords(rupees)}`;
  if (paise > 0) {
    return `${rupeePart} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `${rupeePart} Only`;
}

function escHtml(s: string | null | undefined): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildInvoiceHtml(data: OrderInvoiceData): string {
  const itemRows = data.items
    .map(
      (it) => `
      <tr>
        <td class="num">${it.index}</td>
        <td>${escHtml(it.description)}</td>
        <td class="mono">${escHtml(it.hsnSac)}</td>
        <td class="num">${it.quantity}</td>
        <td class="num">${escHtml(formatInrInvoice(it.unitPriceInr))}</td>
        <td class="num">${escHtml(formatInrInvoice(it.taxableValueInr))}</td>
        <td class="num">${it.gstRatePercent}%</td>
        <td class="num">${escHtml(formatInrInvoice(it.gstAmountInr))}</td>
        <td class="num bold">${escHtml(formatInrInvoice(it.lineTotalInr))}</td>
      </tr>`,
    )
    .join('');

  const taxRows = data.isIntraState
    ? `
      <tr>
        <td>CGST (${(data.gstRatePercent / 2).toFixed(2).replace(/\.00$/, '')}%)</td>
        <td class="num">${escHtml(formatInrInvoice(data.cgstInr))}</td>
      </tr>
      <tr>
        <td>SGST (${(data.gstRatePercent / 2).toFixed(2).replace(/\.00$/, '')}%)</td>
        <td class="num">${escHtml(formatInrInvoice(data.sgstInr))}</td>
      </tr>`
    : `
      <tr>
        <td>IGST (${data.gstRatePercent}%)</td>
        <td class="num">${escHtml(formatInrInvoice(data.igstInr))}</td>
      </tr>`;

  const logoDataUri = getTaptchLogoDataUri();
  const sellerLines = [
    data.seller.legalName ? `<p class="bold">${escHtml(data.seller.legalName)}</p>` : '',
    data.seller.address ? `<p>${escHtml(data.seller.address)}</p>` : '',
    data.seller.gstin ? `<p><strong>GSTIN:</strong> ${escHtml(data.seller.gstin)}</p>` : '',
    data.seller.state
      ? `<p><strong>State:</strong> ${escHtml(data.seller.state)}${data.seller.stateCode ? ` (${escHtml(data.seller.stateCode)})` : ''}</p>`
      : '',
    data.seller.email ? `<p><strong>Email:</strong> ${escHtml(data.seller.email)}</p>` : '',
    data.seller.phone ? `<p><strong>Phone:</strong> ${escHtml(data.seller.phone)}</p>` : '',
  ]
    .filter(Boolean)
    .join('');

  const buyerStatePin = [
    data.buyer.state
      ? `<strong>State:</strong> ${escHtml(data.buyer.state)}${data.buyer.stateCode ? ` (${escHtml(data.buyer.stateCode)})` : ''}`
      : '',
    data.buyer.pincode ? `<strong>PIN:</strong> ${escHtml(data.buyer.pincode)}` : '',
  ]
    .filter(Boolean)
    .join(' &middot; ');

  const buyerLines = [
    `<p class="bold">${escHtml(data.buyer.name)}</p>`,
    data.buyer.address ? `<p>${escHtml(data.buyer.address)}</p>` : '',
    buyerStatePin ? `<p>${buyerStatePin}</p>` : '',
    data.buyer.phone ? `<p><strong>Phone:</strong> ${escHtml(data.buyer.phone)}</p>` : '',
    data.buyer.email ? `<p><strong>Email:</strong> ${escHtml(data.buyer.email)}</p>` : '',
  ]
    .filter(Boolean)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>TAX INVOICE - ${escHtml(data.orderNumber)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 11px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
    }
    .page {
      width: 100%;
      max-width: 186mm;
      margin: 0 auto;
      padding: 4mm 0;
    }
    .header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1.5px solid #000000;
      padding-bottom: 10px;
      margin-bottom: 12px;
    }
    .title {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 0.04em;
      margin: 0;
    }
    .meta-table {
      border-collapse: collapse;
      text-align: right;
      font-size: 10.5px;
    }
    .meta-table td {
      padding: 1.5px 0 1.5px 12px;
    }
    .meta-table td.label {
      font-weight: 700;
      text-align: left;
    }
    .parties {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 14px;
    }
    .party-box {
      flex: 1;
      border: 1px solid #000000;
      padding: 8px 10px;
    }
    .party-box h3 {
      margin: 0 0 5px 0;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      border-bottom: 1px solid #000000;
      padding-bottom: 3px;
    }
    .party-box p {
      margin: 2px 0;
      font-size: 10.5px;
    }
    table.items {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
    }
    table.items thead {
      display: table-header-group;
    }
    table.items tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    table.items th, table.items td {
      border: 1px solid #000000;
      padding: 5px 6px;
      font-size: 10px;
      vertical-align: top;
    }
    table.items th {
      font-weight: 700;
      text-align: left;
      background: #ffffff;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .mono { font-family: "Courier New", monospace; }
    .bold { font-weight: 700; }
    .totals-block {
      break-inside: avoid;
      page-break-inside: avoid;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      margin-bottom: 16px;
    }
    .words-box {
      flex: 1;
      border: 1px solid #000000;
      padding: 8px 10px;
      font-size: 10.5px;
    }
    .totals-table {
      width: 260px;
      border-collapse: collapse;
    }
    .totals-table td {
      border: 1px solid #000000;
      padding: 4px 8px;
      font-size: 10.5px;
    }
    .totals-table tr.grand td {
      font-weight: 700;
      font-size: 11.5px;
    }
    .footer {
      break-inside: avoid;
      page-break-inside: avoid;
      border-top: 1px solid #000000;
      padding-top: 10px;
      font-size: 10px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .signatory {
      text-align: right;
      min-width: 180px;
    }
    .signatory .line {
      margin-top: 28px;
      border-top: 1px solid #000000;
      padding-top: 4px;
      font-weight: 700;
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="header-row" style="align-items:flex-start;">
      <div>
        <h1 class="title" style="margin-bottom:8px;">TAX INVOICE</h1>
        <table class="meta-table" style="text-align:left;">
          <tr><td class="label" style="text-align:left;">Invoice No:</td><td class="bold">${escHtml(data.invoiceNumber)}</td></tr>
          <tr><td class="label" style="text-align:left;">Order No:</td><td>${escHtml(data.orderNumber)}</td></tr>
          <tr><td class="label" style="text-align:left;">Invoice Date:</td><td>${escHtml(data.invoiceDate)}</td></tr>
          <tr><td class="label" style="text-align:left;">Order Date:</td><td>${escHtml(data.orderDate)}</td></tr>
          <tr><td class="label" style="text-align:left;">Payment Mode:</td><td>${escHtml(data.paymentMode)}</td></tr>
          <tr><td class="label" style="text-align:left;">Payment Status:</td><td>${escHtml(data.paymentStatus)}</td></tr>
        </table>
      </div>
      <div style="display:flex;align-items:center;gap:8px;justify-content:flex-end;">
        ${logoDataUri ? `<img src="${logoDataUri}" alt="Taptch" style="height:30px;width:auto;object-fit:contain;display:block;" />` : ''}
        <span style="font-size:20px;font-weight:800;letter-spacing:-0.03em;color:#000000;line-height:1;">taptch.</span>
      </div>
    </div>

    <div class="parties">
      <div class="party-box">
        <h3>Seller</h3>
        ${sellerLines}
      </div>
      <div class="party-box">
        <h3>Bill To / Ship To</h3>
        ${buyerLines}
      </div>
    </div>

    <table class="items">
      <thead>
        <tr>
          <th class="num">#</th>
          <th>Description</th>
          <th>HSN/SAC</th>
          <th class="num">Qty</th>
          <th class="num">Unit Price</th>
          <th class="num">Taxable Value</th>
          <th class="num">GST %</th>
          <th class="num">GST Amt</th>
          <th class="num">Line Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
      </tbody>
    </table>

    <div class="totals-block">
      <div class="words-box">
        <strong>Amount in Words:</strong><br />
        ${escHtml(data.amountInWords)}
      </div>
      <table class="totals-table">
        <tr><td>Subtotal</td><td class="num">${escHtml(formatInrInvoice(data.subtotalInr))}</td></tr>
        ${
          data.discountInr > 0
            ? `<tr><td>Discount${data.couponCode ? ` (${escHtml(data.couponCode)})` : ''}</td><td class="num">-${escHtml(formatInrInvoice(data.discountInr))}</td></tr>`
            : ''
        }
        <tr><td>Shipping</td><td class="num">${escHtml(formatInrInvoice(data.shippingInr))}</td></tr>
        ${taxRows}
        <tr><td>Total Tax</td><td class="num">${escHtml(formatInrInvoice(data.totalTaxInr))}</td></tr>
        ${
          Math.abs(data.roundOffInr) >= 0.01
            ? `<tr><td>Round-off</td><td class="num">${escHtml(formatInrInvoice(data.roundOffInr))}</td></tr>`
            : ''
        }
        <tr class="grand"><td>Grand Total</td><td class="num">${escHtml(formatInrInvoice(data.grandTotalInr))}</td></tr>
      </table>
    </div>

    <div class="footer">
      <div>
        <p style="margin:0 0 4px 0;"><strong>Declaration:</strong> This is a computer-generated invoice.</p>
        ${data.seller.terms ? `<p style="margin:0;"><strong>Terms:</strong> ${escHtml(data.seller.terms)}</p>` : ''}
      </div>
      <div class="signatory">
        <div>For ${escHtml(data.seller.legalName || 'Seller')}</div>
        <div class="line">Authorised Signatory</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function renderInvoicePdfBuffer(data: OrderInvoiceData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'portrait', margin: 34 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err: Error) => reject(err));

    const left = 34;
    const right = 595 - 34;
    const width = right - left;

    doc.fillColor('#000000').font('Helvetica-Bold').fontSize(18).text('TAX INVOICE', left, 34);

    // Top-right Taptch logo mark + wordmark
    const logoBuf = getTaptchLogoBuffer();
    doc.font('Helvetica-Bold').fontSize(16);
    const wordmarkText = 'taptch.';
    const wordmarkW = doc.widthOfString(wordmarkText);
    const wordmarkX = right - wordmarkW;
    doc.text(wordmarkText, wordmarkX, 38, { lineBreak: false });
    if (logoBuf) {
      try {
        doc.image(logoBuf, wordmarkX - 34, 32, { height: 28 });
      } catch {
        // ignore if image fails
      }
    }

    doc.font('Helvetica').fontSize(9);
    const metaLines = [
      `Invoice No: ${data.invoiceNumber}`,
      `Order No: ${data.orderNumber}`,
      `Invoice Date: ${data.invoiceDate}`,
      `Order Date: ${data.orderDate}`,
      `Payment Mode: ${data.paymentMode}`,
      `Payment Status: ${data.paymentStatus}`,
    ];
    let metaY = 58;
    for (const line of metaLines) {
      doc.text(line, left, metaY, { width: 280, align: 'left' });
      metaY += 12;
    }

    const headerBottom = Math.max(76, metaY + 6);
    doc.moveTo(left, headerBottom).lineTo(right, headerBottom).lineWidth(1.2).stroke('#000000');

    // Seller & Buyer boxes
    const boxTop = headerBottom + 10;
    const colW = (width - 12) / 2;

    doc.font('Helvetica-Bold').fontSize(8.5).text('SELLER', left + 6, boxTop + 6);
    const sellerBodyLines = [
      data.seller.address || '',
      data.seller.gstin ? `GSTIN: ${data.seller.gstin}` : '',
      data.seller.state
        ? `State: ${data.seller.state}${data.seller.stateCode ? ` (${data.seller.stateCode})` : ''}`
        : '',
      data.seller.email ? `Email: ${data.seller.email}` : '',
      data.seller.phone ? `Phone: ${data.seller.phone}` : '',
    ].filter(Boolean);
    let sellerTextY = boxTop + 19;
    if (data.seller.legalName) {
      doc.font('Helvetica-Bold').fontSize(9.5).text(data.seller.legalName, left + 6, sellerTextY, { width: colW - 12 });
      sellerTextY += 13;
    }
    if (sellerBodyLines.length > 0) {
      doc.font('Helvetica').fontSize(8.5).text(sellerBodyLines.join('\n'), left + 6, sellerTextY, { width: colW - 12 });
    }

    const buyerX = left + colW + 12;
    doc.font('Helvetica-Bold').fontSize(8.5).text('BILL TO / SHIP TO', buyerX + 6, boxTop + 6);
    doc.font('Helvetica-Bold').fontSize(9.5).text(data.buyer.name, buyerX + 6, boxTop + 19, { width: colW - 12 });
    const buyerStatePinParts = [
      data.buyer.state
        ? `State: ${data.buyer.state}${data.buyer.stateCode ? ` (${data.buyer.stateCode})` : ''}`
        : '',
      data.buyer.pincode ? `PIN: ${data.buyer.pincode}` : '',
    ].filter(Boolean);
    const buyerBodyLines = [
      data.buyer.address || '',
      buyerStatePinParts.join(' · '),
      data.buyer.phone ? `Phone: ${data.buyer.phone}` : '',
      data.buyer.email ? `Email: ${data.buyer.email}` : '',
    ].filter(Boolean);
    if (buyerBodyLines.length > 0) {
      doc.font('Helvetica').fontSize(8.5).text(buyerBodyLines.join('\n'), buyerX + 6, boxTop + 32, { width: colW - 12 });
    }

    const boxHeight = 104;
    doc.rect(left, boxTop, colW, boxHeight).lineWidth(0.7).stroke('#000000');
    doc.rect(buyerX, boxTop, colW, boxHeight).lineWidth(0.7).stroke('#000000');

    // Items Table
    let y = boxTop + boxHeight + 14;
    const cols = [
      { label: '#', w: 22, align: 'right' as const },
      { label: 'Description', w: 145, align: 'left' as const },
      { label: 'HSN/SAC', w: 55, align: 'left' as const },
      { label: 'Qty', w: 28, align: 'right' as const },
      { label: 'Unit Price', w: 58, align: 'right' as const },
      { label: 'Taxable', w: 62, align: 'right' as const },
      { label: 'GST %', w: 38, align: 'right' as const },
      { label: 'GST Amt', w: 55, align: 'right' as const },
      { label: 'Total', w: width - (22 + 145 + 55 + 28 + 58 + 62 + 38 + 55), align: 'right' as const },
    ];

    const drawTableHeader = (topY: number) => {
      let x = left;
      doc.font('Helvetica-Bold').fontSize(8);
      for (const c of cols) {
        doc.rect(x, topY, c.w, 18).lineWidth(0.6).stroke('#000000');
        doc.text(c.label, x + 3, topY + 5, { width: c.w - 6, align: c.align });
        x += c.w;
      }
      return topY + 18;
    };

    y = drawTableHeader(y);
    doc.font('Helvetica').fontSize(8);

    for (const it of data.items) {
      if (y > 720) {
        doc.addPage();
        y = drawTableHeader(34);
        doc.font('Helvetica').fontSize(8);
      }
      const rowH = 22;
      const vals = [
        String(it.index),
        it.description,
        it.hsnSac,
        String(it.quantity),
        formatInrInvoice(it.unitPriceInr),
        formatInrInvoice(it.taxableValueInr),
        `${it.gstRatePercent}%`,
        formatInrInvoice(it.gstAmountInr),
        formatInrInvoice(it.lineTotalInr),
      ];
      let x = left;
      cols.forEach((c, idx) => {
        doc.rect(x, y, c.w, rowH).lineWidth(0.6).stroke('#000000');
        doc.text(vals[idx], x + 3, y + 6, { width: c.w - 6, align: c.align, ellipsis: true });
        x += c.w;
      });
      y += rowH;
    }

    // Totals + Words
    if (y > 620) {
      doc.addPage();
      y = 34;
    }
    y += 12;

    doc.rect(left, y, 270, 62).lineWidth(0.6).stroke('#000000');
    doc.font('Helvetica-Bold').fontSize(8.5).text('Amount in Words:', left + 6, y + 6);
    doc.font('Helvetica').fontSize(8.5).text(data.amountInWords, left + 6, y + 20, { width: 258 });

    const totalsX = right - 230;
    const totalsRows: Array<[string, string, boolean?]> = [
      ['Subtotal', formatInrInvoice(data.subtotalInr)],
      ...(data.discountInr > 0
        ? [[`Discount${data.couponCode ? ` (${data.couponCode})` : ''}`, `-${formatInrInvoice(data.discountInr)}`] as [string, string]]
        : []),
      ['Shipping', formatInrInvoice(data.shippingInr)],
      ...(data.isIntraState
        ? [
            [`CGST (${data.gstRatePercent / 2}%)`, formatInrInvoice(data.cgstInr)] as [string, string],
            [`SGST (${data.gstRatePercent / 2}%)`, formatInrInvoice(data.sgstInr)] as [string, string],
          ]
        : [[`IGST (${data.gstRatePercent}%)`, formatInrInvoice(data.igstInr)] as [string, string]]),
      ['Total Tax', formatInrInvoice(data.totalTaxInr)],
      ['Grand Total', formatInrInvoice(data.grandTotalInr), true],
    ];

    let ty = y;
    for (const [label, val, bold] of totalsRows) {
      doc.rect(totalsX, ty, 130, 16).lineWidth(0.6).stroke('#000000');
      doc.rect(totalsX + 130, ty, 100, 16).lineWidth(0.6).stroke('#000000');
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5);
      doc.text(label, totalsX + 5, ty + 4, { width: 120 });
      doc.text(val, totalsX + 135, ty + 4, { width: 90, align: 'right' });
      ty += 16;
    }

    const footerY = Math.max(ty + 24, y + 86);
    doc.moveTo(left, footerY).lineTo(right, footerY).lineWidth(0.6).stroke('#000000');
    doc.font('Helvetica').fontSize(8.5).text(
      'Declaration: This is a computer-generated invoice.',
      left,
      footerY + 8,
    );
    if (data.seller.terms) {
      doc.text(`Terms: ${data.seller.terms}`, left, footerY + 22, { width: 320 });
    }
    doc.text(`For ${data.seller.legalName || 'Seller'}`, right - 160, footerY + 8, { width: 160, align: 'right' });
    doc.font('Helvetica-Bold').text('Authorised Signatory', right - 160, footerY + 34, { width: 160, align: 'right' });

    doc.end();
  });
}
