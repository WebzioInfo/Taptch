import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { composeBusinessProfileRenderData } from '../lib/business-profile-composer';
import { ProfileRenderer } from '../components/templates/ProfileRenderer';
import { SmartphoneSimulator } from '../components/builder/SmartphoneSimulator';

const SAMPLE_COMPANY = {
  company: {
    name: 'Acme Enterprise Pvt Ltd',
    tagline: 'Precision Hardware',
    industry: 'Manufacturing',
    logoUrl: 'https://res.cloudinary.com/demo/image/upload/acme-logo.png',
    about: 'Engineering reliable industrial sensors since 2015.',
    mainPhone: '+918012345678',
    generalEmail: 'hello@acme.in',
    website: 'https://acme.in',
    city: 'Bengaluru',
    country: 'India',
    gstNumber: '29ABCDE1234F1Z5',
    businessHours: [
      { day: 'mon', closed: false, open: '09:00', close: '18:00' },
      { day: 'sun', closed: true },
    ],
    socialLinks: [{ platform: 'linkedin', url: 'https://linkedin.com/company/acme' }],
  },
  branches: [
    { id: 'b1', name: 'Bengaluru HQ', city: 'Bengaluru', address: '100 MG Road' },
    { id: 'b2', name: 'Mumbai Office', city: 'Mumbai', address: 'BKC' },
  ],
  ventures: [
    { id: 'v1', name: 'Acme Robotics', role: 'Subsidiary', websiteUrl: 'https://robotics.acme.in' },
  ],
  catalogueItems: [
    { id: 'c1', title: 'Sensor X1', type: 'product', price: '12000', currency: 'INR', actionUrl: 'https://acme.in/x1' },
    { id: 'c2', title: 'Audit Service', type: 'service', price: '5000', currency: 'INR', actionUrl: null },
  ],
};

describe('Business Builder Live Preview & Company Zone', () => {
  it('composes real company + employee data without any hardcoded sample strings', () => {
    const composed = composeBusinessProfileRenderData(
      {
        displayName: 'Priya Nair',
        designation: 'VP Engineering',
        department: 'Hardware',
        directPhone: '+919876543210',
        whatsapp: '+919876543210',
        workEmail: 'priya@acme.in',
        phoneExtension: '204',
        personalSocials: [{ platform: 'github', url: 'https://github.com/priyanair' }],
        templateId: 'dark-premium',
      },
      SAMPLE_COMPANY,
    );

    const html = renderToString(<ProfileRenderer profile={composed} />);

    expect(html).toContain('Priya Nair');
    expect(html).toContain('VP Engineering');
    expect(html).toContain('Hardware');
    expect(html).toContain('Ext. 204');
    expect(html).toContain('Acme Enterprise Pvt Ltd');
    expect(html).toContain('Precision Hardware');
    expect(html).toContain('Engineering reliable industrial sensors since 2015.');
    expect(html).toContain('29ABCDE1234F1Z5');
    expect(html).toContain('Bengaluru HQ');
    expect(html).toContain('Mumbai Office');
    expect(html).toContain('Acme Robotics');
    expect(html).toContain('Sensor X1');
    expect(html).toContain('Audit Service');

    // Zero hardcoded sample strings
    expect(html).not.toContain('alex.morgan@example.com');
    expect(html).not.toContain('London, United Kingdom');
    expect(html).not.toContain('946 0958');
    expect(html).not.toContain('Creative Director');
    expect(html).not.toContain('Webzio');
  });

  it('omits hidden company sections when visibility switches are off', () => {
    const composed = composeBusinessProfileRenderData(
      {
        displayName: 'Priya Nair',
        designation: 'VP Engineering',
        templateId: 'dark-premium',
        visibility: {
          showAbout: false,
          showBranches: false,
          showVentures: false,
          showCatalogue: false,
          showCompanySocials: false,
          showBusinessHours: false,
          showGst: false,
        },
      },
      SAMPLE_COMPANY,
    );

    const html = renderToString(<ProfileRenderer profile={composed} />);
    expect(html).toContain('Acme Enterprise Pvt Ltd');
    expect(html).not.toContain('Engineering reliable industrial sensors since 2015.');
    expect(html).not.toContain('Bengaluru HQ');
    expect(html).not.toContain('Acme Robotics');
    expect(html).not.toContain('Sensor X1');
    expect(html).not.toContain('29ABCDE1234F1Z5');
    expect(html).not.toContain('Business Hours');
  });

  it('renders clean empty/skeleton preview state for a brand-new empty business profile with no sample data', () => {
    const composed = composeBusinessProfileRenderData(
      {
        displayName: '',
        designation: '',
        templateId: 'dark-premium',
      },
      { company: null, branches: [], ventures: [], catalogueItems: [] },
    );

    const html = renderToString(
      <SmartphoneSimulator profile={composed} templateId="dark-premium" />,
    );

    expect(html).toContain('data-testid="business-preview-empty-state"');
    expect(html).not.toContain('alex.morgan@example.com');
    expect(html).not.toContain('Webzio');
    expect(html).not.toContain('London, United Kingdom');
  });
});
