// @vitest-environment jsdom
import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { ProfileRenderer } from '../components/templates/ProfileRenderer';
import { buildAdminTemplatePreviewRenderData } from '../components/admin/templates/previewDataMapper';
import type { AdminTemplateDetail } from '../components/admin/templates/templateTypes';

const ALL_TEMPLATES: Array<{
  id: string;
  name: string;
  templateType: 'PERSONAL' | 'BUSINESS';
  templateSource: 'builtin' | 'custom_html';
}> = [
  { id: 'cinematic-noir', name: 'Cinematic Digital Profile', templateType: 'PERSONAL', templateSource: 'builtin' },
  { id: 'dark-premium', name: 'Dark Premium', templateType: 'PERSONAL', templateSource: 'builtin' },
  { id: 'indigo-banner', name: 'Indigo Banner', templateType: 'PERSONAL', templateSource: 'custom_html' },
  { id: 'teal-bento', name: 'Teal Bento', templateType: 'PERSONAL', templateSource: 'custom_html' },
  { id: 'terracotta-hero', name: 'Terracotta Hero', templateType: 'PERSONAL', templateSource: 'custom_html' },
  { id: 'corporate-blue', name: 'Corporate Blue', templateType: 'BUSINESS', templateSource: 'builtin' },
  { id: 'terracotta-craft', name: 'Terracotta Craft', templateType: 'BUSINESS', templateSource: 'builtin' },
  { id: 'obsidian-split', name: 'Obsidian Split', templateType: 'BUSINESS', templateSource: 'builtin' },
  { id: 'industrial-manufacturing', name: 'Industrial', templateType: 'BUSINESS', templateSource: 'builtin' },
  { id: 'retail-shopping', name: 'Retail', templateType: 'BUSINESS', templateSource: 'builtin' },
  { id: 'food-restaurant', name: 'Food & Hospitality', templateType: 'BUSINESS', templateSource: 'builtin' },
  { id: 'corporate-business', name: 'Corporate Business', templateType: 'BUSINESS', templateSource: 'builtin' },
  { id: 'modern-business', name: 'Modern Business', templateType: 'BUSINESS', templateSource: 'builtin' },
  { id: 'professional-services', name: 'Professional Services', templateType: 'BUSINESS', templateSource: 'builtin' },
  { id: 'creative-agency', name: 'Creative Agency', templateType: 'BUSINESS', templateSource: 'builtin' },
  { id: 'nfc-preview-studio', name: 'NFC Studio', templateType: 'BUSINESS', templateSource: 'builtin' },
];

describe('Admin Template Preview — Shared ProfileRenderer Parity', () => {
  it.each(ALL_TEMPLATES)(
    'renders $id ($templateType) via customer ProfileRenderer without fallback errors',
    (tpl) => {
      const detail: AdminTemplateDetail = {
        id: tpl.id,
        name: tpl.name,
        slug: tpl.id,
        description: `${tpl.name} description`,
        category: 'luxury',
        templateType: tpl.templateType,
        supportedProfileTypes: [tpl.templateType.toLowerCase()],
        thumbnailUrl: '',
        status: 'PUBLISHED',
        isActive: true,
        templateSource: tpl.templateSource,
        currentVersion: 1,
        publishedVersion: 1,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };

      const profileType = tpl.templateType === 'BUSINESS' ? 'business' : 'personal';
      const renderData = buildAdminTemplatePreviewRenderData(detail, undefined, profileType);
      const html = renderToString(<ProfileRenderer profile={renderData} />);

      expect(html.length).toBeGreaterThan(100);
      expect(html).not.toContain('unknown-template-error');
      expect(html).not.toContain('Built-in System Renderer');
      expect(html).toContain('Alex Morgan');
    },
  );
});
