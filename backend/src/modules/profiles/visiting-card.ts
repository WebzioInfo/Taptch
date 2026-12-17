import PDFDocument = require('pdfkit');
import { getPublicBaseUrl } from '../cards/card-serializer';
import { SIGNATURE_TEMPLATES } from '../templates/templates.service';

interface VisitingCard {
  displayName: string;
  slug: string;
  templateId?: string | null;
  headline?: string | null;
  phone?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  website?: string | null;
  address?: string | null;
  company?: { name?: string | null; secondaryPhone?: string | null; additionalEmails?: string[] | null } | null;
  customFields?: Record<string, unknown> | null;
}

const clean = (s: unknown) => typeof s === 'string' ? s.replace(/[\r\n\0]/g, ' ').trim() : '';
const escapeCard = (s: unknown) => clean(s).replace(/([\\,;])/g, '\\$1');
const lines = (s: unknown) => typeof s === 'string' ? s.split(/\r?\n/).map(clean).filter(Boolean) : [];
const url = (p: VisitingCard) => getPublicBaseUrl() + '/' + encodeURIComponent(p.slug);
function website(value: unknown) {
  try {
    const u = new URL(clean(value));
    return ['https:', 'http:'].includes(u.protocol) ? u.href : '';
  } catch { return ''; }
}

export function visitingVCard(p: VisitingCard) {
  const extra = p.customFields?.signature as Record<string, unknown> | undefined;
  const phones = [p.phone, p.company?.secondaryPhone, ...lines(extra?.phones)];
  const emails = [p.email, ...(p.company?.additionalEmails || []), ...lines(extra?.emails)];
  return ['BEGIN:VCARD', 'VERSION:3.0', 'N:;' + escapeCard(p.displayName) + ';;;',
    'FN:' + escapeCard(p.displayName), p.headline && 'TITLE:' + escapeCard(p.headline),
    p.company?.name && 'ORG:' + escapeCard(p.company.name),
    ...Array.from(new Set(phones.filter(Boolean))).map(s => 'TEL;TYPE=WORK,VOICE:' + escapeCard(s)),
    ...Array.from(new Set(emails.filter(Boolean))).map(s => 'EMAIL;TYPE=INTERNET:' + escapeCard(s)),
    p.address && 'ADR;TYPE=WORK:;;' + escapeCard(p.address) + ';;;;',
    ...[url(p), p.website, ...lines(extra?.websites)].map(website).filter(Boolean).map(s => 'URL:' + escapeCard(s)),
    'END:VCARD'].filter(Boolean).join('\r\n') + '\r\n';
}

export function visitingPdf(p: VisitingCard): Promise<Buffer> {
  const colors = SIGNATURE_TEMPLATES.find(t => t.id === p.templateId)?.defaultColors;
  const ink = colors?.text || '#172136';
  const paper = colors?.background || '#ffffff';
  const accent = colors?.primary || '#233f72';
  const phone = clean(p.phone).replace(/[^+0-9]/g, '');
  const wa = clean(p.whatsapp).replace(/\D/g, '');
  const actions = [
    ['Open digital profile', url(p)],
    ['Call', phone && 'tel:' + phone],
    ['Email', clean(p.email) && 'mailto:' + encodeURIComponent(clean(p.email)).replace('%40', '@')],
    ['WhatsApp', wa && 'https://wa.me/' + wa],
    ['Visit website', website(p.website)],
    ['Get directions', p.address ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(p.address) : ''],
  ].filter(([, target]) => target);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: [405, 720], margin: 0, info: { Title: clean(p.displayName) } });
    const chunks: Buffer[] = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.rect(0, 0, 405, 720).fill(paper);
    doc.circle(358, 40, 96).lineWidth(2).stroke(accent);
    doc.circle(358, 40, 78).stroke(accent);
    doc.fillColor(ink).font('Helvetica-Bold').fontSize(16).text('Taptch', 30, 36);
    doc.fontSize(33).text(clean(p.displayName), 30, 149, { width:345, height:83, ellipsis:true });
    doc.font('Helvetica').fontSize(15).text(clean(p.headline), 30, 237, { width:345, height:42, ellipsis:true });
    actions.forEach(([label, target], i) => {
      const y = 298 + i * 55;
      doc.roundedRect(30, y, 345, 44, 15).fill(i ? colors?.surface || '#eef2f7' : accent);
      doc.fillColor(i ? ink : ink.startsWith('#f') ? '#111111' : '#ffffff').fontSize(14).text(label, 50, y + 15);
      doc.link(30, y, 345, 44, target);
    });
    doc.fillColor(ink).fontSize(11).text(url(p), 30, 665, {width:345, link:url(p), underline:true});
    doc.end();
  });
}
