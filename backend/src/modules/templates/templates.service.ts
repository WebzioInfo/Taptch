import { signatureExample } from './signature-examples';
import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { RedisService } from '../../database/redis.service';
import * as schema from '../../database/schema';
import type { CompiledTemplatePackage } from '../../database/schema/profiles';
import { and, eq, isNull, or } from 'drizzle-orm';

export const PUBLIC_TEMPLATES_CACHE_KEYS = [
  'public_templates:v2:all',
  'public_templates:v2:account:personal',
  'public_templates:v2:account:business',
  'public_templates:v2:account:company',
  'public_templates:v2:type:PERSONAL',
  'public_templates:v2:type:BUSINESS',
  'public_templates:v2:type:COMPANY',
] as const;

export interface TemplateDefinition {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: 'minimal' | 'creative' | 'luxury' | 'creator' | 'corporate' | 'business' | 'company' | 'retail' | 'food' | 'industrial';
  templateType: 'PERSONAL' | 'BUSINESS' | 'COMPANY' | 'BOTH';
  supportedProfileTypes: ('personal' | 'business' | 'company')[];
  thumbnailUrl: string;
  demoProfile?: ReturnType<typeof signatureExample>;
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

export const SIGNATURE_TEMPLATES: TemplateDefinition[] = [
  { id: 'personal-lumen', slug: 'personal-lumen', name: 'Lumen', category: 'creative',
    description: 'Portrait-led portfolio with a coral contact bar.', templateType: 'PERSONAL', supportedProfileTypes: ['personal'],
    thumbnailUrl: '', premiumTier: 'nano', templateSource: 'builtin', version: 1,
    defaultColors: {"primary":"#ba422b","background":"#fff4e8","surface":"#ffffff","text":"#301d1a"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing"] },
  { id: 'personal-orbit', slug: 'personal-orbit', name: 'Orbit', category: 'minimal',
    description: 'Midnight digital identity with a round portrait and aqua details.', templateType: 'PERSONAL', supportedProfileTypes: ['personal'],
    thumbnailUrl: '', premiumTier: 'nano', templateSource: 'builtin', version: 1,
    defaultColors: {"primary":"#69e0ce","background":"#101c29","surface":"#192d3d","text":"#f1fafe"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing"] },
  { id: 'company-atlas', slug: 'company-atlas', name: 'Atlas', category: 'company',
    description: 'A cobalt company directory with services and branch locations.', templateType: 'COMPANY', supportedProfileTypes: ['company'],
    thumbnailUrl: '', premiumTier: 'nano', templateSource: 'builtin', version: 1,
    defaultColors: {"primary":"#174acb","background":"#eef3ff","surface":"#ffffff","text":"#142541"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing","Company details","Team directory"] },
  { id: 'company-grove', slug: 'company-grove', name: 'Grove', category: 'company',
    description: 'An editorial storefront with a warm olive palette and product gallery.', templateType: 'COMPANY', supportedProfileTypes: ['company'],
    thumbnailUrl: '', premiumTier: 'nano', templateSource: 'builtin', version: 1,
    defaultColors: {"primary":"#4d6026","background":"#f6f3e7","surface":"#fffdf4","text":"#243218"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing","Company details","Team directory"] },
  { id: 'staff-slate', slug: 'staff-slate', name: 'Slate', category: 'corporate',
    description: 'Professional staff identity with a branded header and direct contacts.', templateType: 'BUSINESS', supportedProfileTypes: ['business'],
    thumbnailUrl: '', premiumTier: 'nano', templateSource: 'builtin', version: 1,
    defaultColors: {"primary":"#285484","background":"#eff3f7","surface":"#ffffff","text":"#132a41"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing","Company details"] },
  { id: 'staff-pulse', slug: 'staff-pulse', name: 'Pulse', category: 'minimal',
    description: 'Compact employee badge with bold citrus accents.', templateType: 'BUSINESS', supportedProfileTypes: ['business'],
    thumbnailUrl: '', premiumTier: 'nano', templateSource: 'builtin', version: 1,
    defaultColors: {"primary":"#e8ff61","background":"#202122","surface":"#2c2e30","text":"#f8f9f0"}, features: ["vCard & PDF","WhatsApp enquiries","Catalogue","Gallery","UPI","Booking","QR sharing","Company details"] },
];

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
    supportedProfileTypes: ['personal'],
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
  {
    id: 'corporate-blue',
    slug: 'corporate-blue',
    name: 'Corporate Blue',
    description: 'Confident · Cover band & sticky bar',
    category: 'corporate',
    templateType: 'BUSINESS',
    supportedProfileTypes: ['business'],
    thumbnailUrl: '',
    premiumTier: 'nano',
    templateSource: 'builtin',
    version: 1,
    defaultColors: { primary: '#1D4ED8', background: '#EFF6FF', surface: '#FFFFFF', text: '#0F172A' },
    features: ['Cover Band & Sticky Bar', 'Outfit + Source Sans 3', 'Portfolio & Ventures', 'Direct Coordinates & UPI QR'],
  },
  {
    id: 'terracotta-craft',
    slug: 'terracotta-craft',
    name: 'Terracotta Craft',
    description: 'Warm · D2C & local brand',
    category: 'creator',
    templateType: 'BUSINESS',
    supportedProfileTypes: ['business'],
    thumbnailUrl: '',
    premiumTier: 'micro',
    templateSource: 'builtin',
    version: 1,
    defaultColors: { primary: '#B84A32', background: '#FAF3EA', surface: '#F2E5D5', text: '#261B16' },
    features: ['Warm D2C & Local Brand', 'Fraunces + DM Sans', 'Portfolio & Ventures', 'Direct Coordinates & UPI QR'],
  },
  {
    id: 'obsidian-split',
    slug: 'obsidian-split',
    name: 'Obsidian Split',
    description: 'Bold · Asymmetric & lime accent',
    category: 'minimal',
    templateType: 'BUSINESS',
    supportedProfileTypes: ['business'],
    thumbnailUrl: '',
    premiumTier: 'micro',
    templateSource: 'builtin',
    version: 1,
    defaultColors: { primary: '#A3E635', background: '#09090B', surface: '#18181B', text: '#FAFAFA' },
    features: ['Asymmetric & Lime Accent', 'Syne + Work Sans', 'Portfolio & Ventures', 'Direct Coordinates & UPI QR'],
  },
  {
    id: 'company-meridian',
    slug: 'company-meridian',
    name: 'Meridian',
    description: 'Corporate Navy · Boardroom precision in off-white, deep navy, and steel.',
    category: 'company',
    templateType: 'COMPANY',
    supportedProfileTypes: ['company'],
    thumbnailUrl: 'https://res.cloudinary.com/dhydmxcq2/image/upload/v1797322268/taptch/templates/company-meridian-thumb.svg',
    premiumTier: 'nano',
    templateSource: 'builtin',
    version: 1,
    defaultColors: { primary: '#202C3F', background: '#F3F4F6', surface: '#FFFFFF', text: '#202C3F' },
    features: ['Department Directory', 'Key People & Positions', 'Live Asia/Kolkata Hours', 'Company vCard 3.0'],
  },
  {
    id: 'company-ironwood',
    slug: 'company-ironwood',
    name: 'Ironwood',
    description: 'Heritage Forest · Grounded editorial layout in warm stone, forest green, and sage.',
    category: 'company',
    templateType: 'COMPANY',
    supportedProfileTypes: ['company'],
    thumbnailUrl: 'https://res.cloudinary.com/dhydmxcq2/image/upload/v1797322268/taptch/templates/company-ironwood-thumb.svg',
    premiumTier: 'nano',
    templateSource: 'builtin',
    version: 1,
    defaultColors: { primary: '#1F3A2E', background: '#EDECE8', surface: '#FFFFFF', text: '#161616' },
    features: ['Fraunces + Plus Jakarta Sans', 'Department Directory', 'Key People & Positions', 'Company vCard 3.0'],
  },
  {
    id: 'indigo-banner',
    slug: 'indigo-banner',
    name: 'Indigo Banner',
    description:
      'Crisp white card topped with a bold indigo banner, overlapping square portrait, swipeable venture cards, and 2x2 contact tiles.',
    category: 'corporate',
    templateType: 'PERSONAL',
    supportedProfileTypes: ['personal'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
    premiumTier: 'nano',
    templateSource: 'builtin',
    version: 1,
    defaultColors: { primary: '#4338CA', background: '#E8E9F5', surface: '#F1F1FA', text: '#14142B' },
    features: [
      'Indigo Banner Header',
      'Manrope Typography',
      'Swipeable Venture Cards',
      '2x2 Direct Contact Tiles & UPI QR',
    ],
  },
  {
    id: 'terracotta-hero',
    slug: 'terracotta-hero',
    name: 'Terracotta Hero',
    description:
      'Warm sandstone editorial profile with a 4:5 hero portrait, overlapping cream sheet, vertical venture timeline, and sticky action bar.',
    category: 'luxury',
    templateType: 'PERSONAL',
    supportedProfileTypes: ['personal'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
    premiumTier: 'nano',
    templateSource: 'builtin',
    version: 1,
    defaultColors: { primary: '#B4472B', background: '#E9DCCB', surface: '#F6EADB', text: '#2B1B14' },
    features: [
      '4:5 Portrait Hero',
      'Figtree Typography',
      'Vertical Venture Timeline',
      'Sticky Bottom Action Bar & UPI QR',
    ],
  },
  {
    id: 'teal-bento',
    slug: 'teal-bento',
    name: 'Teal Bento',
    description:
      'Deep botanical teal 2-column bento grid with coral accents, modular tiles for ventures and contacts, and crisp Sora typography.',
    category: 'creator',
    templateType: 'PERSONAL',
    supportedProfileTypes: ['personal'],
    thumbnailUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80',
    premiumTier: 'nano',
    templateSource: 'builtin',
    version: 1,
    defaultColors: { primary: '#FF7A59', background: '#031A19', surface: '#103836', text: '#E9F5F2' },
    features: [
      '2-Column Bento Grid',
      'Sora Typography',
      'Modular Venture & Contact Tiles',
      'Inline UPI Payment Tile',
    ],
  },
  ...SIGNATURE_TEMPLATES.map(t => ({ ...t, demoProfile: signatureExample(t.id) })),
];

@Injectable()
export class TemplatesService {
  constructor(
    private dbService: DatabaseService,
    @Optional() private redisService?: RedisService,
  ) { }

  private buildCacheKey(filter?: {
    accountType?: 'personal' | 'business' | 'company';
    templateType?: 'PERSONAL' | 'BUSINESS' | 'COMPANY';
  }): string {
    if (filter?.templateType) return `public_templates:v2:type:${filter.templateType}`;
    if (filter?.accountType) return `public_templates:v2:account:${filter.accountType}`;
    return 'public_templates:v2:all';
  }

  async invalidateCache(): Promise<void> {
    if (!this.redisService) return;
    await Promise.all(
      PUBLIC_TEMPLATES_CACHE_KEYS.map((key) => this.redisService!.del(key).catch(() => {})),
    );
  }

  async findAll(filter?: {
    accountType?: 'personal' | 'business' | 'company';
    templateType?: 'PERSONAL' | 'BUSINESS' | 'COMPANY';
  }) {
    const cacheKey = this.buildCacheKey(filter);
    if (this.redisService) {
      try {
        const cached = await this.redisService.get(cacheKey);
        if (cached) {
          return JSON.parse(cached) as TemplateDefinition[];
        }
      } catch {
        // Ignore cache read failures and query DB directly
      }
    }

    let customTemplates: TemplateDefinition[] = [];
    const disabledBuiltinIds = new Set<string>();

    try {
      const rows = await this.dbService.db
        .select()
        .from(schema.templates)
        .where(isNull(schema.templates.deletedAt));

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
        (t) =>
          t.templateType === filter.templateType ||
          (filter.templateType !== 'COMPANY' && t.templateType === 'BOTH'),
      );
    } else if (filter?.accountType) {
      const targetType = filter.accountType.toUpperCase() as 'PERSONAL' | 'BUSINESS' | 'COMPANY';
      if (targetType === 'COMPANY') {
        list = list.filter(
          (t) =>
            t.templateType === 'COMPANY' ||
            (t.supportedProfileTypes && t.supportedProfileTypes.includes('company')),
        );
      } else {
        list = list.filter(
          (t) =>
            t.templateType === 'BOTH' ||
            t.templateType === targetType ||
            (t.supportedProfileTypes && t.supportedProfileTypes.includes(filter.accountType!)),
        );
      }
    }

    if (this.redisService) {
      try {
        await this.redisService.set(cacheKey, JSON.stringify(list), 300);
      } catch {
        // Ignore cache write failures
      }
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
        .where(
          and(
            isNull(schema.templates.deletedAt),
            or(eq(schema.templates.id, id), eq(schema.templates.slug, id)),
          ),
        )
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
