export interface CompanyVCardContact {
  label: string;
  phone: string;
  email?: string | null;
  isPublic?: boolean;
}

export interface CompanyVCardPerson {
  position: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  isPublic?: boolean;
}

export interface CompanyVCardInput {
  companyName: string;
  primaryPhone?: string | null;
  secondaryPhone?: string | null;
  whatsapp?: string | null;
  generalEmail?: string | null;
  additionalEmails?: string[];
  website?: string | null;
  address?: {
    street?: string | null;
    city?: string | null;
    state?: string | null;
    zip?: string | null;
    country?: string | null;
  };
  contacts?: CompanyVCardContact[];
  people?: CompanyVCardPerson[];
  logoBase64Jpeg?: string | null;
}

export function escapeVCardValue(raw: string): string {
  return String(raw || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function foldVCardLine(line: string): string {
  // RFC 2426 / vCard 3.0: fold lines longer than 75 characters with CRLF + single space
  if (line.length <= 75) return line;
  const parts: string[] = [];
  let idx = 0;
  parts.push(line.slice(0, 75));
  idx = 75;
  while (idx < line.length) {
    parts.push(' ' + line.slice(idx, idx + 74));
    idx += 74;
  }
  return parts.join('\r\n');
}

export async function fetchLogoBase64Jpeg(logoUrl?: string | null): Promise<string | null> {
  if (!logoUrl || !/^https?:\/\//i.test(logoUrl)) return null;
  try {
    let targetUrl = logoUrl;
    // Leverage Cloudinary transformation to resize cleanly to ~256px JPEG
    if (targetUrl.includes('res.cloudinary.com') && targetUrl.includes('/upload/')) {
      targetUrl = targetUrl.replace('/upload/', '/upload/w_256,c_limit,f_jpg,q_85/');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(targetUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 512 * 1024) return null;
    return buf.toString('base64');
  } catch {
    return null;
  }
}

export function buildCompanyVCard(input: CompanyVCardInput): string {
  const companyName = (input.companyName || 'Company').trim();
  const escapedName = escapeVCardValue(companyName);
  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escapedName}`,
    `N:${escapedName};;;;`,
    `ORG:${escapedName}`,
  ];

  let itemIdx = 1;
  const noteLines: string[] = [];
  const seenEmails = new Set<string>();
  const addEmail = (rawEmail?: string | null) => {
    const clean = (rawEmail || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seenEmails.has(key)) return;
    seenEmails.add(key);
    lines.push(`EMAIL;type=INTERNET;type=WORK:${escapeVCardValue(clean)}`);
  };

  const addGroupedTel = (phoneRaw: string | null | undefined, labelRaw: string, isPref = false) => {
    const phone = (phoneRaw || '').trim();
    if (!phone) return;
    const label = (labelRaw || 'Phone').trim();
    const prefSuffix = isPref ? ';type=pref' : '';
    lines.push(`item${itemIdx}.TEL;type=VOICE${prefSuffix}:${escapeVCardValue(phone)}`);
    lines.push(`item${itemIdx}.X-ABLabel:${escapeVCardValue(label)}`);
    noteLines.push(`${label}: ${phone}`);
    itemIdx += 1;
  };

  if (input.primaryPhone) {
    addGroupedTel(input.primaryPhone, 'Main', true);
  }
  if (input.secondaryPhone) {
    addGroupedTel(input.secondaryPhone, 'Secondary');
  }
  if (input.whatsapp && input.whatsapp.trim() !== (input.primaryPhone || '').trim()) {
    addGroupedTel(input.whatsapp, 'WhatsApp');
  }

  // Public department / custom contacts — preserve exact user-typed label
  for (const contact of input.contacts || []) {
    if (contact.isPublic === false) continue;
    addGroupedTel(contact.phone, contact.label);
    if (contact.email) {
      addEmail(contact.email);
    }
  }

  // Public key people — label "{Position} - {Name}" + email
  for (const person of input.people || []) {
    if (person.isPublic === false) continue;
    const personLabel =
      person.position && person.name
        ? `${person.position.trim()} - ${person.name.trim()}`
        : (person.name || person.position || 'Contact').trim();
    if (person.phone) {
      addGroupedTel(person.phone, personLabel);
    }
    if (person.email) {
      addEmail(person.email);
    }
  }

  addEmail(input.generalEmail);
  for (const em of input.additionalEmails || []) {
    addEmail(em);
  }

  if (input.website && input.website.trim()) {
    lines.push(`URL:${escapeVCardValue(input.website.trim())}`);
  }

  const addr = input.address;
  if (addr && (addr.street || addr.city || addr.state || addr.zip || addr.country)) {
    lines.push(
      `ADR;type=WORK:;;${escapeVCardValue(addr.street || '')};${escapeVCardValue(addr.city || '')};${escapeVCardValue(addr.state || '')};${escapeVCardValue(addr.zip || '')};${escapeVCardValue(addr.country || '')}`,
    );
  }

  if (noteLines.length > 0) {
    lines.push(`NOTE:${escapeVCardValue(noteLines.join('\n'))}`);
  }

  if (input.logoBase64Jpeg) {
    lines.push(`PHOTO;ENCODING=b;TYPE=JPEG:${input.logoBase64Jpeg}`);
  }

  lines.push('END:VCARD');

  return lines.map(foldVCardLine).join('\r\n') + '\r\n';
}
