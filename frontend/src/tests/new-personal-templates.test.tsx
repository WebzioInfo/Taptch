import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ProfileRenderer, canonicalTemplateId, type ProfileRenderData } from '../components/templates/ProfileRenderer';
import { STANDARD_TEMPLATES, getTemplateDefaultThemeConfig } from '../modules/templates/constants';

const BASE_PERSONAL_PROFILE: Omit<ProfileRenderData, 'templateId'> = {
  id: 'p-new-tpl-1',
  slug: 'ananya-sharma',
  displayName: 'Ananya Sharma',
  headline: 'Principal Product Designer',
  bio: 'Designing calm, tactile digital products and hardware interfaces across Bengaluru and Tokyo.',
  location: 'Bengaluru, India',
  avatarUrl: '/api/v1/uploads/file/ananya.webp',
  phone: '+91 9876543210',
  whatsapp: '+91 9876543210',
  email: 'ananya@sharma.example',
  website: 'https://ananyasharma.example',
  profileType: 'personal',
  customFields: {
    upiId: 'ananya@okaxis',
    education: 'B.Des Interaction Design — National Institute of Design',
    showVentures: true,
    showEducation: true,
    showUpi: true,
  },
  businesses: [
    {
      id: 'v-1',
      companyName: 'Kala Studio',
      roleTitle: 'Founder',
      tagline: 'Industrial & UI Design',
      websiteUrl: 'https://kalastudio.example',
    },
    {
      id: 'v-2',
      companyName: 'Nori Labs',
      roleTitle: 'Advisor',
      tagline: 'Spatial Computing',
      websiteUrl: 'https://norilabs.example',
    },
    {
      id: 'v-3',
      companyName: 'Monsoon Press',
      roleTitle: 'Co-author',
      tagline: 'Design Monographs',
    },
  ],
  socialLinks: [
    { platform: 'LinkedIn', url: 'https://linkedin.com/in/ananyasharma' },
    { platform: 'Instagram', url: 'https://instagram.com/ananyasharma' },
  ],
};

describe('New Personal Templates (TA Indigo Banner, TB Terracotta Hero, TC Teal Bento)', () => {
  it('registers all 3 templates as PERSONAL-only in STANDARD_TEMPLATES with expected palettes', () => {
    const indigo = STANDARD_TEMPLATES.find((t) => t.id === 'indigo-banner');
    const terracotta = STANDARD_TEMPLATES.find((t) => t.id === 'terracotta-hero');
    const teal = STANDARD_TEMPLATES.find((t) => t.id === 'teal-bento');

    expect(indigo?.name).toBe('Indigo');
    expect(indigo?.templateType).toBe('PERSONAL');
    expect(indigo?.supportedProfileTypes).toEqual(['personal']);

    expect(terracotta?.name).toBe('Sienna');
    expect(terracotta?.templateType).toBe('PERSONAL');
    expect(terracotta?.supportedProfileTypes).toEqual(['personal']);

    expect(teal?.name).toBe('Lagoon');
    expect(teal?.templateType).toBe('PERSONAL');
    expect(teal?.supportedProfileTypes).toEqual(['personal']);

    expect(getTemplateDefaultThemeConfig('indigo-banner').primary).toBe('#4338CA');
    expect(getTemplateDefaultThemeConfig('indigo-banner').background).toBe('#E8E9F5');

    expect(getTemplateDefaultThemeConfig('terracotta-hero').primary).toBe('#B4472B');
    expect(getTemplateDefaultThemeConfig('terracotta-hero').background).toBe('#E9DCCB');

    expect(getTemplateDefaultThemeConfig('teal-bento').primary).toBe('#FF7A59');
    expect(getTemplateDefaultThemeConfig('teal-bento').background).toBe('#031A19');

    expect(canonicalTemplateId('indigo-banner', 'personal')).toBe('indigo-banner');
    expect(canonicalTemplateId('terracotta-hero', 'personal')).toBe('terracotta-hero');
    expect(canonicalTemplateId('teal-bento', 'personal')).toBe('teal-bento');
  });

  it('excludes all 3 new templates from business account template list', () => {
    const businessTemplates = STANDARD_TEMPLATES.filter(
      (t) => t.templateType === 'BUSINESS' || t.supportedProfileTypes.includes('business'),
    );
    const businessIds = businessTemplates.map((t) => t.id);
    expect(businessIds).not.toContain('indigo-banner');
    expect(businessIds).not.toContain('terracotta-hero');
    expect(businessIds).not.toContain('teal-bento');
    expect(businessIds).toEqual(['corporate-blue','terracotta-craft','obsidian-split','staff-slate','staff-pulse']);
  });

  it.each([
    ['indigo-banner', 'ta-root'],
    ['terracotta-hero', 'tb-root'],
    ['teal-bento', 'tc-root'],
  ])('renders %s with real data, ventures, education, UPI, socials, and centered column', (templateId, rootClass) => {
    const html = renderToString(
      <ProfileRenderer
        profile={{
          ...BASE_PERSONAL_PROFILE,
          templateId,
        }}
      />,
    );

    expect(html).toContain(rootClass);
    expect(html).toContain('Ananya Sharma');
    expect(html).toContain('Principal Product Designer');
    expect(html).toContain('Bengaluru, India');
    expect(html).toContain('Kala Studio');
    expect(html).toContain('Nori Labs');
    expect(html).toContain('Monsoon Press');
    expect(html).toContain('National Institute of Design');
    expect(html).toContain('ananya@okaxis');
    expect(html).toContain('https://linkedin.com/in/ananyasharma');
    expect(html).toContain('tel:+91 9876543210');
    expect(html).toContain('https://wa.me/919876543210');
    expect(html).toContain('mailto:ananya@sharma.example');
    expect(html).toContain('Save Contact');
  });

  it.each(['indigo-banner', 'terracotta-hero', 'teal-bento'])(
    'hides optional sections cleanly and renders initials when avatar and optional fields are missing in %s',
    (templateId) => {
      const html = renderToString(
        <ProfileRenderer
          profile={{
            id: 'p-min-1',
            slug: 'vikram-rao',
            displayName: 'Vikramaditya Rao-Krishnamurthy',
            headline: 'Independent Systems Architect & Embedded Security Researcher',
            profileType: 'personal',
            templateId,
            businesses: [],
            socialLinks: [],
          }}
        />,
      );

      expect(html).toContain('Vikramaditya Rao-Krishnamurthy');
      // Initials fallback for missing avatarUrl
      expect(html).toContain('VR');
      // Empty sections must not render
      expect(html).not.toContain('National Institute of Design');
      expect(html).not.toContain('Kala Studio');
      expect(html).not.toContain('upi://pay');
      expect(html).not.toContain('Education');
      expect(html).not.toContain('Ventures');
    },
  );

  it.each(['indigo-banner', 'terracotta-hero', 'teal-bento'])(
    'preserves UPI while respecting the ventures and education visibility toggles in %s',
    (templateId) => {
      const html = renderToString(
        <ProfileRenderer
          profile={{
            ...BASE_PERSONAL_PROFILE,
            templateId,
            customFields: {
              ...(BASE_PERSONAL_PROFILE.customFields || {}),
              showVentures: false,
              showEducation: false,
              showUpi: false,
            },
          }}
        />,
      );

      expect(html).toContain('Ananya Sharma');
      expect(html).not.toContain('Kala Studio');
      expect(html).not.toContain('National Institute of Design');
      expect(html).toContain('ananya@okaxis');
    },
  );

  it('renders unknown-template error state for an unrecognized template id', () => {
    const html = renderToString(
      <ProfileRenderer
        profile={{
          ...BASE_PERSONAL_PROFILE,
          templateId: 'non-existent-template-xyz',
        }}
      />,
    );

    expect(html).toContain('data-testid="unknown-template-error"');
    expect(html).toContain('Unknown profile template');
  });
});
