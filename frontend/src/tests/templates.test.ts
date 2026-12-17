import { describe, it, expect } from 'vitest';
import {
  STANDARD_TEMPLATES,
  getTemplateDefaultThemeConfig,
  TEMPLATE_PREVIEW_PLACEHOLDER,
  canAccessTemplate,
  PLAN_TIER_RANK,
} from '../modules/templates/constants';
import { brandConfig, defaultBrandConfig } from '../config/brand';

describe('TAPTCH Templates & Design System', () => {
    it('keeps company and staff contact panels in their own palette', () => {
      for (const template of STANDARD_TEMPLATES.filter(t => t.templateType !== 'PERSONAL')) {
        const palette = getTemplateDefaultThemeConfig(template.id);
        expect(palette.background).toBe(template.defaultColors.background);
        expect(palette.cardBackground).toBe(template.defaultColors.surface);
        expect(palette.text).toBe(template.defaultColors.text);
      }
    });

    it('should register active templates including 7 personal, 5 staff and 4 company templates', () => {
      expect(STANDARD_TEMPLATES.length).toBe(16);
      const templateIds = STANDARD_TEMPLATES.map((t) => t.id);
      expect(templateIds).toEqual([
        'cinematic-noir',
        'dark-premium',
        'corporate-blue',
        'terracotta-craft',
        'obsidian-split',
        'company-meridian',
        'company-ironwood',
        'indigo-banner',
        'terracotta-hero',
        'teal-bento',
        'personal-lumen', 'personal-orbit', 'company-atlas', 'company-grove', 'staff-slate', 'staff-pulse',
      ]);
      expect(STANDARD_TEMPLATES[0].name).toBe('Noir');
      expect(STANDARD_TEMPLATES[0].supportedProfileTypes).toEqual(['personal']);
      expect(STANDARD_TEMPLATES[1].name).toBe('Onyx');
      expect(STANDARD_TEMPLATES[1].supportedProfileTypes).toEqual(['personal']);
      expect(STANDARD_TEMPLATES[2].name).toBe('Cobalt');
      expect(STANDARD_TEMPLATES[2].supportedProfileTypes).toEqual(['business']);
      expect(STANDARD_TEMPLATES[3].name).toBe('Clay');
      expect(STANDARD_TEMPLATES[3].supportedProfileTypes).toEqual(['business']);
      expect(STANDARD_TEMPLATES[4].name).toBe('Obsidian');
      expect(STANDARD_TEMPLATES[4].supportedProfileTypes).toEqual(['business']);
    });

    it('filters templates strictly by accountType (personal vs business)', () => {
      const personalTemplates = STANDARD_TEMPLATES.filter(
        (t) => t.templateType === 'PERSONAL' || t.supportedProfileTypes.includes('personal')
      );
      expect(personalTemplates.map((t) => t.id)).toEqual([
        'cinematic-noir',
        'dark-premium',
        'indigo-banner',
        'terracotta-hero',
        'teal-bento',
        'personal-lumen', 'personal-orbit',
      ]);

      const businessTemplates = STANDARD_TEMPLATES.filter(
        (t) => t.templateType === 'BUSINESS' || t.supportedProfileTypes.includes('business')
      );
      expect(businessTemplates.map((t) => t.id)).toEqual([
        'corporate-blue',
        'terracotta-craft',
        'obsidian-split', 'staff-slate', 'staff-pulse',
      ]);

      const companyTemplates = STANDARD_TEMPLATES.filter(
        (t) => t.templateType === 'COMPANY' || t.supportedProfileTypes.includes('company')
      );
      expect(companyTemplates.map((t) => t.id)).toEqual([
        'company-meridian',
        'company-ironwood', 'company-atlas', 'company-grove',
      ]);
      expect(companyTemplates.every((t) => t.supportedProfileTypes.length === 1 && t.supportedProfileTypes[0] === 'company')).toBe(true);
    });

    it('should provide neutral dummy preview data without any real personal details', () => {
      expect(TEMPLATE_PREVIEW_PLACEHOLDER.displayName).toBe('Alex Morgan');
      expect(TEMPLATE_PREVIEW_PLACEHOLDER.email).toBe('alex@example.com');
      expect(TEMPLATE_PREVIEW_PLACEHOLDER.businesses.length).toBeGreaterThan(0);
      const serialized = JSON.stringify(TEMPLATE_PREVIEW_PLACEHOLDER).toLowerCase();
      expect(serialized).not.toContain('abdullah');
      expect(serialized).not.toContain('rikhash');
    });

    it('should enforce proper 4-tier plan hierarchy (nano < micro < mini < max)', () => {
      expect(PLAN_TIER_RANK.nano).toBe(1);
      expect(PLAN_TIER_RANK.micro).toBe(2);
      expect(PLAN_TIER_RANK.mini).toBe(3);
      expect(PLAN_TIER_RANK.max).toBe(4);

      // Nano user cannot access mini template
      expect(canAccessTemplate('mini', 'nano')).toBe(false);
      // Micro user cannot access max template
      expect(canAccessTemplate('max', 'micro')).toBe(false);
      // Mini user can access mini and micro
      expect(canAccessTemplate('mini', 'mini')).toBe(true);
      expect(canAccessTemplate('micro', 'mini')).toBe(true);
      // Max user can access everything
      expect(canAccessTemplate('mini', 'max')).toBe(true);
      expect(canAccessTemplate('max', 'max')).toBe(true);
    });

    it('should enforce brand identity derivation from config', () => {
      expect(brandConfig.name).toBe('TAPTCH');
      expect(brandConfig.theme.primaryColor).toBe('#D4AF37'); // Brushed Metallic Gold
      expect(brandConfig.theme.surfaceColor).toBe('#121216'); // Obsidian Surface
      expect(defaultBrandConfig.supportEmail).toBe('support@taptch.com');
    });
  });


  import {
    renderCustomTemplateHtml,
    type CustomTemplateProfileInput,
  } from '../lib/custom-template-renderer';

  describe('custom-template-renderer universal placeholder binding', () => {
    const cleanTemplate = `
    <img src="{{profile.avatar}}" alt="{{profile.fullName}}">
    <h1>{{profile.fullName}}</h1>
    {{#if headline}}<p>{{profile.headline}}</p>{{/if}}
    {{#if location}}<span>{{profile.location}}</span>{{/if}}
    {{#if bio}}<p>{{profile.bio}}</p>{{/if}}
    {{#if email}}<a href="{{mailtoUrl}}">{{profile.email}}</a>{{/if}}
    {{#if ventures}}{{#each ventures}}<div>{{name}} - {{role}}</div>{{/each}}{{/if}}
  `;

    it('renders neutral fallback when profile fields are empty', () => {
      const html = renderCustomTemplateHtml(cleanTemplate, { displayName: '' });
      expect(html).toContain('Your Name');
      expect(html).toContain('data:image/svg+xml');
      expect(html).not.toContain('Mohammed Sanoof');
      expect(html).not.toContain('Webzio');
    });

    it('binds user profile fields and updates immediately on change', () => {
      const html1 = renderCustomTemplateHtml(cleanTemplate, {
        displayName: 'Test User',
        headline: 'Product Designer',
        location: 'Kochi, Kerala',
        bio: 'Building digital products.',
        phone: '9876543210',
        whatsapp: '9876543210',
        email: 'test@example.com',
      });
      expect(html1).toContain('Test User');
      expect(html1).toContain('Product Designer');
      expect(html1).toContain('Kochi, Kerala');
      expect(html1).toContain('Building digital products.');
      expect(html1).toContain('test@example.com');

      const html2 = renderCustomTemplateHtml(cleanTemplate, {
        displayName: 'Another User',
      });
      expect(html2).toContain('Another User');
      expect(html2).not.toContain('Test User');
    });
  });

  describe('custom-template-renderer Socials, Ventures logos & UPI/QR', () => {
    const fullTemplate = `
    {{#if socialLinks}}
      {{#each socialLinks}}
        <a href="{{url}}" style="color:{{brandColor}}">{{{iconSvg}}}{{label}}</a>
      {{/each}}
    {{/if}}
    {{#if ventures}}
      {{#each ventures}}
        {{#if hasLogo}}<img src="{{logoUrl}}" alt="{{name}}">{{/if}}
        {{#if noLogo}}<span>{{initial}}</span>{{/if}}
        <span>{{name}}</span>
        {{#if description}}<p>{{description}}</p>{{/if}}
        {{#if location}}<span>{{location}}</span>{{/if}}
      {{/each}}
    {{/if}}
    {{#if upiId}}
      <div>{{upiPayeeName}} - {{upiId}} - {{upiUri}}</div>
      {{#if upiQrUrl}}<img src="{{upiQrUrl}}" alt="QR">{{/if}}
    {{/if}}
  `;

    it('renders social channels with platform icons, venture logos, and UPI QR', () => {
      const html = renderCustomTemplateHtml(fullTemplate, {
        displayName: 'Test User',
        socialLinks: [
          { platform: 'instagram', url: 'https://instagram.com/test', label: 'Instagram' },
          { platform: 'linkedin', url: 'https://linkedin.com/in/test', label: 'LinkedIn' },
        ],
        businesses: [
          {
            companyName: 'Acme Corp',
            roleTitle: 'Founder',
            description: 'Tech company',
            address: 'Kochi',
            logoUrl: 'https://res.cloudinary.com/demo/image/upload/acme.png',
          },
          {
            companyName: 'Beta Labs',
            roleTitle: 'Advisor',
          },
        ],
        customFields: {
          upiId: 'test@upi',
          upiPayeeName: 'Test Payee',
        },
        upiQrDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
      });

      expect(html).toContain('https://instagram.com/test');
      expect(html).toContain('#E4405F');
      expect(html).toContain('https://linkedin.com/in/test');
      expect(html).toContain('#0A66C2');
      expect(html).toContain('https://res.cloudinary.com/demo/image/upload/acme.png');
      expect(html).toContain('Tech company');
      expect(html).toContain('Kochi');
      expect(html).toContain('>B<');
      expect(html).toContain('Test Payee - test@upi');
      expect(html).toContain('upi://pay?pa=test%40upi');
      expect(html).toContain('data:image/png;base64,iVBORw0KGgo=');
    });

    it('hides optional social, venture, and UPI sections when empty', () => {
      const html = renderCustomTemplateHtml(fullTemplate, {
        displayName: 'Minimal User',
      });
      expect(html.trim()).toBe('');
    });
  });

  import {
    BUILDER_SAMPLE_PROFILE,
    buildPreviewWithSampleFallback,
  } from '../lib/builder-sample-preview';

  describe('builder-sample-preview', () => {
    it('shows sample data on an empty new profile without mutating input', () => {
      const emptyInput: CustomTemplateProfileInput = {
        displayName: '',
        socialLinks: [],
        businesses: [],
      };
      const preview = buildPreviewWithSampleFallback(emptyInput, false);
      expect(preview.displayName).toBe('Alex Morgan');
      expect(preview.headline).toBe('Creative Director & Entrepreneur');
      expect(preview.socialLinks?.length).toBe(4);
      expect(preview.businesses?.map((b) => b.companyName)).toEqual([
        'Webzio',
        'Creative Labs',
        'Digital Works',
      ]);
      // Source input must remain untouched
      expect(emptyInput.displayName).toBe('');
      expect(emptyInput.businesses).toEqual([]);
    });

    it('gives priority to user-entered values over sample data', () => {
      const preview = buildPreviewWithSampleFallback(
        {
          displayName: 'Test User',
          headline: 'Product Designer',
          businesses: [{ companyName: 'My Venture', roleTitle: 'Founder' }],
        },
        false,
      );
      expect(preview.displayName).toBe('Test User');
      expect(preview.headline).toBe('Product Designer');
      expect(preview.businesses?.length).toBe(1);
      expect(preview.businesses?.[0].companyName).toBe('My Venture');
    });

    it('never overlays sample data on an existing saved profile', () => {
      const saved = buildPreviewWithSampleFallback(
        { displayName: 'Saved User', businesses: [] },
        true,
      );
      expect(saved.displayName).toBe('Saved User');
      expect(saved.businesses).toEqual([]);
      expect(BUILDER_SAMPLE_PROFILE.upiId).toBe('alex.demo@upi');
    });
  });
