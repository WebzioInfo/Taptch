import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import * as schema from '../../database/schema';
import type { CompiledTemplatePackage } from '../../database/schema/profiles';
import { and, eq, or } from 'drizzle-orm';

export interface TemplateDefinition {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: 'minimal' | 'luxury' | 'creator' | 'corporate' | 'business' | 'retail' | 'food' | 'industrial';
  templateType: 'PERSONAL' | 'BUSINESS' | 'BOTH';
  supportedProfileTypes: ('personal' | 'business')[];
  thumbnailUrl: string;
  premiumTier: 'nano' | 'micro' | 'mini' | 'max';
  templateSource?: 'builtin' | 'custom_html';
  version?: number;
  compiledPackage?: CompiledTemplatePackage | null;
  defaultColors: {
    primary: string;
    background: string;
    surface: string;
    text: string;
  };
  features: string[];
}

export const SEEDED_TEMPLATES: TemplateDefinition[] = [
  {
    id: 'cinematic-noir',
    slug: 'cinematic-noir',
    name: 'Cinematic Digital Profile',
    description:
      'Atmospheric dark editorial layout with an interactive curtain reveal, full-bleed portrait hero, numbered ventures roster, and instant UPI & vCard terminal.',
    category: 'luxury',
    templateType: 'PERSONAL',
    supportedProfileTypes: ['personal'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
    premiumTier: 'nano',
    templateSource: 'builtin',
    version: 1,
    defaultColors: { primary: '#0866F8', background: '#0A0A0B', surface: '#121215', text: '#F4F4F6' },
    features: [
      'Cinematic Curtain Intro',
      'Full-Bleed Portrait Hero',
      'Editorial Ventures Roster',
      'Instant vCard & UPI Terminal',
    ],
  },
  {
    id: 'dark-premium',
    slug: 'dark-premium',
    name: 'Dark Premium',
    description:
      'Near-black architectural layout with restrained champagne accent, bold typography, high contrast, and generous spacing.',
    category: 'luxury',
    templateType: 'PERSONAL',
    supportedProfileTypes: ['personal', 'business'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
    premiumTier: 'nano',
    templateSource: 'builtin',
    version: 1,
    defaultColors: { primary: '#C5A880', background: '#08090A', surface: '#121316', text: '#F4F4F6' },
    features: [
      'Champagne Gold Accent',
      'Plus Jakarta Sans Typography',
      'Ventures & Catalogue Support',
      'Direct Coordinates & vCard',
    ],
  },
];

@Injectable()
export class TemplatesService {
  constructor(private dbService: DatabaseService) { }

  async findAll(filter?: { accountType?: 'personal' | 'business'; templateType?: 'PERSONAL' | 'BUSINESS' }) {
    let customTemplates: TemplateDefinition[] = [];
    const disabledBuiltinIds = new Set<string>();

    try {
      const rows = await this.dbService.db
        .select()
        .from(schema.templates);

      for (const row of rows) {
        if (row.templateSource === 'builtin') {
          if (!row.isActive || row.status !== 'PUBLISHED') {
            disabledBuiltinIds.add(row.id);
          }
          continue;
        }
        if (row.status === 'PUBLISHED' && row.isActive && row.compiledPackage) {
          const supported = (row.supportedProfileTypes || ['personal']) as ('personal' | 'business')[];
          const tplType = (row.templateType as 'PERSONAL' | 'BUSINESS' | 'BOTH') ||
            (supported.includes('personal') && supported.includes('business')
              ? 'BOTH'
              : supported.includes('business')
                ? 'BUSINESS'
                : 'PERSONAL');

          customTemplates.push({
            id: row.id,
            slug: row.slug,
            name: row.name,
            description: row.description,
            category: (row.category as TemplateDefinition['category']) || 'luxury',
            templateType: tplType,
            supportedProfileTypes: supported,
            thumbnailUrl: row.thumbnailUrl,
            premiumTier: (row.requiredPlanId as TemplateDefinition['premiumTier']) || 'nano',
            templateSource: 'custom_html',
            version: row.publishedVersion || row.currentVersion || 1,
            compiledPackage: row.compiledPackage,
            defaultColors: {
              primary: '#D4AF37',
              background: '#0A0A0C',
              surface: '#121216',
              text: '#F4F4F6',
              ...(row.defaultThemeConfig as Record<string, string>),
            },
            features: Array.isArray(row.tags) ? row.tags : [],
          });
        }
      }
    } catch {
      // Fallback safely to seeded templates if DB query is unavailable
    }

    let list: TemplateDefinition[] = [
      ...SEEDED_TEMPLATES.filter((t) => !disabledBuiltinIds.has(t.id)),
      ...customTemplates,
    ];

    if (filter?.templateType) {
      list = list.filter(
        (t) => t.templateType === filter.templateType || t.templateType === 'BOTH',
      );
    } else if (filter?.accountType) {
      const targetType = filter.accountType.toUpperCase() as 'PERSONAL' | 'BUSINESS';
      list = list.filter(
        (t) =>
          t.templateType === 'BOTH' ||
          t.templateType === targetType ||
            (t.supportedProfileTypes && t.supportedProfileTypes.includes(filter.accountType!)),
      );
    }

    return list;
  }

  async findOne(id: string) {
    const seeded = SEEDED_TEMPLATES.find((t) => t.id === id || t.slug === id);
    if (seeded) return seeded;

    try {
      const [dbTemplate] = await this.dbService.db
        .select()
        .from(schema.templates)
        .where(or(eq(schema.templates.id, id), eq(schema.templates.slug, id)))
        .limit(1);

      if (dbTemplate) {
        // Unpublished drafts without a published version must not be exposed publicly
        if (dbTemplate.status === 'DRAFT' && !dbTemplate.publishedVersion) {
          throw new NotFoundException(`Template "${id}" is not published.`);
        }
        return {
          id: dbTemplate.id,
          slug: dbTemplate.slug,
          name: dbTemplate.name,
          description: dbTemplate.description,
          category: dbTemplate.category,
          templateType: dbTemplate.templateType,
          supportedProfileTypes: dbTemplate.supportedProfileTypes,
          thumbnailUrl: dbTemplate.thumbnailUrl,
          premiumTier: dbTemplate.requiredPlanId,
          templateSource: dbTemplate.templateSource,
          version: dbTemplate.publishedVersion || dbTemplate.currentVersion,
          compiledPackage: dbTemplate.compiledPackage,
          status: dbTemplate.status,
          isActive: dbTemplate.isActive,
        };
      }
    } catch (err) {
      if (err instanceof NotFoundException) throw err;
    }

    throw new NotFoundException(`Template "${id}" not found.`);
  }
}
