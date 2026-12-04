import type {
  CompiledTemplatePackage,
  buildIsolatedPreviewSrcDoc,
} from '../../../lib/custom-template-renderer';

export type PreviewProfileData = Parameters<typeof buildIsolatedPreviewSrcDoc>[1];

export type TemplateAccountType = 'PERSONAL' | 'BUSINESS' | 'BOTH';
export type TemplateStatus = 'DRAFT' | 'PUBLISHED' | 'INACTIVE';

export interface TemplateRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  templateType: TemplateAccountType;
  supportedProfileTypes: string[];
  thumbnailUrl: string;
  defaultColors?: {
    primary?: string;
    background?: string;
    surface?: string;
    text?: string;
  } | null;
  tags?: string[];
  status: TemplateStatus;
  isActive: boolean;
  templateSource?: 'builtin' | 'custom_html';
  currentVersion: number;
  publishedVersion?: number | null;
  usageCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface TemplatesStats {
  total: number;
  active: number;
  inactive: number;
  draft: number;
  personal: number;
  business: number;
}

export interface TemplatesResponse {
  items: TemplateRow[];
  total: number;
  page: number;
  pageSize: number;
  stats?: TemplatesStats;
}

export interface TemplateVersionItem {
  id: string;
  versionNumber: number;
  status: string;
  htmlContent?: string;
  cssContent?: string;
  compiledPackage?: CompiledTemplatePackage;
  changeNotes?: string | null;
  createdBy?: string | null;
  createdAt: string;
  publishedAt?: string | null;
}

export interface AdminTemplateDetail extends TemplateRow {
  htmlContent?: string | null;
  cssContent?: string | null;
  compiledPackage?: CompiledTemplatePackage | null;
  versions?: TemplateVersionItem[];
}

export interface TemplatePreviewContextResponse {
  personal: PreviewProfileData;
  business: PreviewProfileData;
}

export const TEMPLATE_CATEGORIES = [
  { value: 'minimal', label: 'Minimal' },
  { value: 'luxury', label: 'Luxury' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'executive', label: 'Executive' },
  { value: 'creative', label: 'Creative' },
  { value: 'corporate', label: 'Corporate' },
  { value: 'business', label: 'Business' },
] as const;

export const TEMPLATE_DYNAMIC_BINDINGS = [
  { token: '{{displayName}}', label: 'Full / Display Name' },
  { token: '{{headline}}', label: 'Role / Headline' },
  { token: '{{bio}}', label: 'Biography Copy' },
  { token: '{{avatarUrl}}', label: 'Profile Avatar URL' },
  { token: '{{phone}}', label: 'Phone Number' },
  { token: '{{whatsappUrl}}', label: 'WhatsApp Link' },
  { token: '{{telUrl}}', label: 'Tel URI' },
  { token: '{{mailtoUrl}}', label: 'Mailto URI' },
  { token: '{{email}}', label: 'Email Address' },
  { token: '{{website}}', label: 'Website URL' },
  { token: '{{location}}', label: 'City / Location' },
  { token: '{{#each socialLinks}}...{{/each}}', label: 'Social Links Loop' },
  { token: '{{#each ventures}}...{{/each}}', label: 'Ventures / Branches Loop' },
  { token: '{{#each products}}...{{/each}}', label: 'Products / Services Loop' },
] as const;

export const STARTER_TEMPLATE_HTML = `<section class="tpl-shell">
  <header class="tpl-hero">
    {{#if avatarUrl}}
    <img src="{{avatarUrl}}" alt="{{displayName}}" class="tpl-avatar" />
    {{/if}}
    <h1 class="tpl-name">{{displayName}}</h1>
    {{#if headline}}<p class="tpl-headline">{{headline}}</p>{{/if}}
    {{#if location}}<p class="tpl-location">{{location}}</p>{{/if}}
  </header>

  {{#if bio}}
  <p class="tpl-bio">{{bio}}</p>
  {{/if}}

  <div class="tpl-actions">
    {{#if telUrl}}<a href="{{telUrl}}" class="tpl-btn-primary">Save Contact</a>{{/if}}
    {{#if whatsappUrl}}<a href="{{whatsappUrl}}" class="tpl-btn-ghost">WhatsApp</a>{{/if}}
    {{#if website}}<a href="{{website}}" class="tpl-btn-ghost">Website</a>{{/if}}
  </div>

  {{#if socialLinks}}
  <div class="tpl-socials">
    {{#each socialLinks}}
    <a href="{{url}}" class="tpl-social-row">{{label}}</a>
    {{/each}}
  </div>
  {{/if}}

  {{#if ventures}}
  <div class="tpl-ventures">
    <h2>Ventures &amp; Branches</h2>
    {{#each ventures}}
    <div class="tpl-venture-card">
      <strong>{{companyName}}</strong>
      {{#if roleTitle}}<span> · {{roleTitle}}</span>{{/if}}
      {{#if description}}<p>{{description}}</p>{{/if}}
    </div>
    {{/each}}
  </div>
  {{/if}}
</section>`;

export const STARTER_TEMPLATE_CSS = `.tpl-shell {
  min-height: 100%;
  background: #0c0c0d;
  color: #f3f4f5;
  padding: 32px 24px;
  font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
}
.tpl-hero {
  text-align: center;
  margin-bottom: 20px;
}
.tpl-avatar {
  width: 84px;
  height: 84px;
  border-radius: 9999px;
  object-fit: cover;
  border: 2px solid rgba(255, 255, 255, 0.16);
  margin: 0 auto 14px;
  display: block;
}
.tpl-name {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.02em;
  margin: 0;
}
.tpl-headline {
  font-size: 14px;
  color: #a1a1aa;
  margin: 6px 0 0;
}
.tpl-location {
  font-size: 12px;
  color: #71717a;
  margin: 4px 0 0;
}
.tpl-bio {
  font-size: 14px;
  line-height: 1.6;
  color: #d4d4d8;
  text-align: center;
  margin: 0 0 22px;
}
.tpl-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  margin-bottom: 24px;
}
.tpl-btn-primary {
  background: #ffffff;
  color: #09090b;
  padding: 10px 18px;
  border-radius: 9999px;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
}
.tpl-btn-ghost {
  background: rgba(255, 255, 255, 0.08);
  color: #f4f4f5;
  border: 1px solid rgba(255, 255, 255, 0.12);
  padding: 10px 16px;
  border-radius: 9999px;
  font-size: 13px;
  font-weight: 500;
  text-decoration: none;
}
.tpl-socials, .tpl-ventures {
  display: grid;
  gap: 8px;
  margin-top: 16px;
}
.tpl-ventures h2 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #71717a;
  margin: 0 0 4px;
}
.tpl-social-row, .tpl-venture-card {
  display: block;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #f4f4f5;
  text-decoration: none;
  font-size: 13px;
}
.tpl-venture-card p {
  margin: 4px 0 0;
  font-size: 12px;
  color: #a1a1aa;
}`;
