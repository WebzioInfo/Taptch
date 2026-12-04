import { describe, it, expect } from 'vitest';
import {
  amountToIndianWords,
  buildInvoiceHtml,
  formatInrInvoice,
  formatInvoiceDate,
  renderInvoicePdfBuffer,
  type OrderInvoiceData,
} from '../modules/orders/order-invoice';

const baseData: OrderInvoiceData = {
  invoiceNumber: 'INV/2026-27/00001',
  invoiceDate: '04 Dec 2026',
  orderNumber: 'TAP-2026-9980',
  orderDate: '04 Dec 2026',
  paymentMode: 'Online',
  paymentStatus: 'PAID',
  seller: {
    legalName: 'Taptch Technologies Pvt Ltd',
    address: '100 Feet Road, Indiranagar, Bengaluru',
    gstin: '29ABCDE1234F1Z5',
    state: 'Karnataka',
    stateCode: '29',
    email: 'billing@taptch.com',
    phone: '+91 80000 00000',
    terms: 'Computer generated invoice.',
  },
  buyer: {
    name: 'Aarav Mehta',
    phone: '+91 90000 00000',
    email: 'aarav@example.com',
    address: 'MG Road, Bengaluru',
    state: 'Karnataka',
    pincode: '560001',
    stateCode: '29',
  },
  items: [
    {
      index: 1,
      description: 'Metal NFC Card — Black',
      hsnSac: '852352',
      quantity: 1,
      unitPriceInr: 2000,
      taxableValueInr: 2000,
      gstRatePercent: 18,
      gstAmountInr: 360,
      lineTotalInr: 2360,
    },
  ],
  isIntraState: true,
  gstRatePercent: 18,
  subtotalInr: 2000,
  discountInr: 0,
  couponCode: null,
  shippingInr: 0,
  cgstInr: 180,
  sgstInr: 180,
  igstInr: 0,
  totalTaxInr: 360,
  roundOffInr: 0,
  grandTotalInr: 2360,
  amountInWords: amountToIndianWords(2360),
};

describe('Tax Invoice Builder & PDF Generator', () => {
  it('formats Indian currency, dates, and Indian numbering words accurately', () => {
    expect(formatInrInvoice(1499)).toBe('₹1,499.00');
    expect(formatInvoiceDate('2026-12-04T10:00:00Z')).toBe('04 Dec 2026');
    expect(amountToIndianWords(1)).toBe('Rupees One Only');
    expect(amountToIndianWords(2360)).toBe('Rupees Two Thousand Three Hundred Sixty Only');
  });

  it('builds A4 black-on-white HTML with CGST+SGST for intra-state and IGST for inter-state', () => {
    const intraHtml = buildInvoiceHtml(baseData);
    expect(intraHtml).toContain('TAX INVOICE');
    expect(intraHtml).toContain('INV/2026-27/00001');
    expect(intraHtml).toContain('TAP-2026-9980');
    expect(intraHtml).toContain('CGST (9%)');
    expect(intraHtml).toContain('SGST (9%)');
    expect(intraHtml).not.toContain('IGST');

    const interHtml = buildInvoiceHtml({
      ...baseData,
      isIntraState: false,
      cgstInr: 0,
      sgstInr: 0,
      igstInr: 360,
    });
    expect(interHtml).toContain('IGST (18%)');
    expect(interHtml).not.toContain('CGST');
  });

  it('renders a valid A4 PDF buffer via pdfkit', async () => {
    const buf = await renderInvoicePdfBuffer(baseData);
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });
});
