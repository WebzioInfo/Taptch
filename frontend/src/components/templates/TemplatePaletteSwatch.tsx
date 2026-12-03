import React from 'react';
import {
  DEFAULT_THEME_PALETTES,
  type ThemeColorsConfig,
} from '@/modules/templates/constants';
import { canonicalTemplateId } from '@/components/templates/ProfileRenderer';

export interface SwatchColorSource {
  background?: string;
  surface?: string;
  cardBackground?: string;
  primary?: string;
  accent?: string;
  text?: string;
}

export interface TemplatePaletteSwatchProps {
  templateId?: string | null;
  slug?: string | null;
  defaultColors?: SwatchColorSource | null;
  overrideColors?: SwatchColorSource | null;
  size?: 'sm' | 'lg';
  className?: string;
}

export function resolveTemplateSwatchColors({
  templateId,
  slug,
  defaultColors,
  overrideColors,
}: Pick<TemplatePaletteSwatchProps, 'templateId' | 'slug' | 'defaultColors' | 'overrideColors'>): {
  background: string;
  surface: string;
  accent: string;
  text: string;
} | null {
  const candidates = [
    templateId ? canonicalTemplateId(templateId) : '',
    slug ? canonicalTemplateId(slug) : '',
    (templateId || '').toLowerCase().trim(),
    (slug || '').toLowerCase().trim(),
  ].filter(Boolean);

  let paletteDefaults: ThemeColorsConfig | undefined;
  for (const key of candidates) {
    if (DEFAULT_THEME_PALETTES[key]) {
      paletteDefaults = DEFAULT_THEME_PALETTES[key];
      break;
    }
  }

  const background =
    overrideColors?.background ||
    defaultColors?.background ||
    paletteDefaults?.background;
  const surface =
    overrideColors?.surface ||
    overrideColors?.cardBackground ||
    defaultColors?.surface ||
    defaultColors?.cardBackground ||
    paletteDefaults?.surface ||
    paletteDefaults?.cardBackground;
  const accent =
    overrideColors?.accent ||
    overrideColors?.primary ||
    defaultColors?.accent ||
    defaultColors?.primary ||
    paletteDefaults?.accent ||
    paletteDefaults?.primary;
  const text =
    overrideColors?.text ||
    defaultColors?.text ||
    paletteDefaults?.text;

  if (!background || !surface || !accent || !text) {
    return null;
  }

  return { background, surface, accent, text };
}

export function TemplatePaletteSwatch({
  templateId,
  slug,
  defaultColors,
  overrideColors,
  size = 'lg',
  className = '',
}: TemplatePaletteSwatchProps) {
  const colors = resolveTemplateSwatchColors({
    templateId,
    slug,
    defaultColors,
    overrideColors,
  });

  const sizeClasses =
    size === 'sm'
      ? 'w-14 h-10 rounded-md shrink-0'
      : 'w-full h-14 rounded-lg';

  if (!colors) {
    return (
      <div
        data-testid="template-palette-swatch-empty"
        aria-hidden="true"
        className={`${sizeClasses} border border-[var(--border)] bg-[var(--bg-raised,#f3f4f5)] ${className}`.trim()}
      />
    );
  }

  return (
    <div
      data-testid="template-palette-swatch"
      aria-hidden="true"
      className={`${sizeClasses} overflow-hidden grid grid-cols-4 border border-black/10 ${className}`.trim()}
    >
      <div
        className={`h-full flex items-center justify-center font-semibold ${
          size === 'sm' ? 'text-[10px]' : 'text-xs'
        }`}
        style={{ backgroundColor: colors.background, color: colors.text }}
      >
        Aa
      </div>
      <div className="h-full" style={{ backgroundColor: colors.surface }} />
      <div className="h-full" style={{ backgroundColor: colors.accent }} />
      <div className="h-full" style={{ backgroundColor: colors.text }} />
    </div>
  );
}
