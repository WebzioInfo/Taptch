// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProfileRenderer, type ProfileRenderData } from '../components/templates/ProfileRenderer';
import { SignatureProfileTools } from '../components/templates/SignatureProfile';
import { SIGNATURE_TEMPLATES, STANDARD_TEMPLATES } from '../modules/templates/constants';

const templateIds = [
  ...SIGNATURE_TEMPLATES.map(({ id }) => id),
  ...STANDARD_TEMPLATES.map(({ id }) => id),
  'nfc-preview-studio',
  'industrial-manufacturing',
  'retail-shopping',
  'food-restaurant',
  'corporate-business',
  'modern-business',
  'professional-services',
  'creative-agency',
];

const profile: ProfileRenderData = {
  id: 'staff-1',
  slug: 'alex',
  publicProfilePath: '/example-company/alex',
  displayName: 'Alex Test',
  whatsapp: '+919876543210',
  catalogue: [{ id: 'consultation', title: 'Design consultation', itemType: 'service' }],
  upiQrDataUrl: 'https://example.test/payment-qr.png',
  customFields: {
    signature: {
      bankRequest: true,
      message: 'Ask about demo availability',
      booking: 'https://example.test/book',
      reviews: 'https://example.test/reviews',
      gallery: ['https://example.test/gallery.jpg'],
      video: 'https://www.youtube.com/watch?v=abcdefghijk',
      brochures: 'https://example.test/brochure.pdf',
      hours: 'Open Wednesday by appointment',
    },
    education: 'School of Design',
    showUpi: false,
    skipIntro: true,
  },
};

describe('Shared public profile tools', () => {
  it.each(templateIds)('renders the common profile tools and removes exchange forms from %s', (templateId) => {
    const html = renderToStaticMarkup(<ProfileRenderer profile={{ ...profile, templateId }} />);

    expect(html.match(/Share this profile/g)).toHaveLength(1);
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('Download visiting card PDF');
    expect(html).toContain('Request bank details');
    expect(html).toContain('https://example.test/payment-qr.png');
    expect(html).not.toContain('Send an enquiry');
    expect(html).not.toContain('Profile QR code');
    expect(html).not.toMatch(/Get in touch|Exchange details|Exchange Card|Submit Enquiry/i);
    expect(html).not.toContain('<form');
    expect(html).toContain('Ask%20about%20demo%20availability');
    expect(html).toContain('https://example.test/book');
    expect(html).toContain('https://example.test/reviews');
    expect(html).toContain('https://example.test/gallery.jpg');
    expect(html).toContain('https://www.youtube-nocookie.com/embed/abcdefghijk');
    expect(html).toContain('https://example.test/brochure.pdf');
    expect(html).toContain('Open Wednesday by appointment');
    expect(html).toContain('School of Design');
    expect(html).toContain('Design consultation');
  });

  it('shares the nested profile URL and keeps the PDF accessible when collapsed', () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    const nestedUrl = 'https://example.test/example-company/alex';
    try {
      act(() => root.render(<SignatureProfileTools profile={profile} link={nestedUrl} />));
      const toggle = container.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
      const pdf = container.querySelector('a[data-action="pdf"]');
      expect(pdf).toBeTruthy();
      expect(container.querySelectorAll('a[href^="sms:"], a[href^="mailto:"]')).toHaveLength(0);
      act(() => toggle.click());
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(container.querySelector('.sig-share a')?.getAttribute('href')).toBe(nestedUrl);
      expect(container.querySelectorAll('a[href^="sms:"], a[href^="mailto:"]')).toHaveLength(2);
      expect(container.querySelector('.sig-share img')).toBeNull();
      act(() => toggle.click());
      expect(container.querySelector('a[data-action="pdf"]')).toBe(pdf);
    } finally {
      act(() => root.unmount());
    }
  });

  it.each(['company-atlas', 'company-grove', 'company-ironwood', 'company-meridian'])(
    'shows the entire company description in %s',
    (templateId) => {
      const about = 'Our company builds and maintains tools for independent businesses. '.repeat(4) + 'End of the company description.';
      const html = renderToStaticMarkup(
        <ProfileRenderer profile={{
          ...profile,
          templateId,
          businessProfileType: 'company',
          profileType: 'business',
          company: { name: 'Example Company', about },
        }} />,
      );

      expect(html).toContain(about);
      expect(html).not.toContain('Read more');
    },
  );
});
