import { describe, it, expect } from 'vitest';
import { buildCompanyVCard } from '../modules/profiles/company-vcard.util';

describe('buildCompanyVCard (vCard 3.0)', () => {
  it('generates Apple-grouped itemN.TEL + X-ABLabel with exact user-typed labels and CRLF endings', () => {
    const vcf = buildCompanyVCard({
      companyName: 'Acme Corp, Pvt; Ltd',
      primaryPhone: '+919876543210',
      generalEmail: 'hello@acme.com',
      additionalEmails: ['sales@acme.com'],
      website: 'https://acme.com',
      address: {
        street: '123 MG Road',
        city: 'Bengaluru',
        state: 'KA',
        zip: '560001',
        country: 'India',
      },
      contacts: [
        { label: 'Consultant', phone: '+914567856789', isPublic: true },
        { label: 'Website Team', phone: '+913456789012', email: 'web@acme.com', isPublic: true },
        { label: 'Private Internal', phone: '+919999999999', isPublic: false },
      ],
      people: [
        { position: 'CEO', name: 'Rikhash', phone: '+919111122222', email: 'ceo@acme.com', isPublic: true },
        { position: 'Hidden CFO', name: 'Secret', phone: '+919333344444', isPublic: false },
      ],
    });

    expect(vcf).toContain('BEGIN:VCARD\r\nVERSION:3.0\r\n');
    expect(vcf).toContain('FN:Acme Corp\\, Pvt\\; Ltd\r\n');
    expect(vcf).toContain('item1.TEL;type=VOICE;type=pref:+919876543210\r\nitem1.X-ABLabel:Main\r\n');
    expect(vcf).toContain('item2.TEL;type=VOICE:+914567856789\r\nitem2.X-ABLabel:Consultant\r\n');
    expect(vcf).toContain('item3.TEL;type=VOICE:+913456789012\r\nitem3.X-ABLabel:Website Team\r\n');
    expect(vcf).toContain('item4.TEL;type=VOICE:+919111122222\r\nitem4.X-ABLabel:CEO - Rikhash\r\n');
    expect(vcf).toContain('EMAIL;type=INTERNET;type=WORK:web@acme.com\r\n');
    expect(vcf).toContain('EMAIL;type=INTERNET;type=WORK:ceo@acme.com\r\n');
    expect(vcf).toContain('EMAIL;type=INTERNET;type=WORK:hello@acme.com\r\n');
    expect(vcf).toContain('EMAIL;type=INTERNET;type=WORK:sales@acme.com\r\n');
    expect(vcf).toContain('URL:https://acme.com\r\n');
    expect(vcf).toContain('ADR;type=WORK:;;123 MG Road;Bengaluru;KA;560001;India\r\n');
    expect(vcf).not.toContain('Private Internal');
    expect(vcf).not.toContain('+919999999999');
    expect(vcf).not.toContain('Hidden CFO');
    expect(vcf).not.toContain('+919333344444');
    expect(vcf.endsWith('END:VCARD\r\n')).toBe(true);
  });
});
