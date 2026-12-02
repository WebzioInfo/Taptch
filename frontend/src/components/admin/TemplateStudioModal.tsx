import React, { useEffect, useMemo, useState } from 'react';
import {
  Upload,
  Code2,
  Eye,
  Smartphone,
  Monitor,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileCode,
  Sparkles,
} from 'lucide-react';
import { Modal } from '../ui/modal';
import { Button } from '../ui/button';
import { ModalContentSkeleton } from '../ui/loading';
import { CodeEditor } from './CodeEditor';
import { ApiClient } from '../../services/api';
import {
  buildIsolatedPreviewSrcDoc,
  SAMPLE_BUSINESS_PROFILE,
  SAMPLE_PERSONAL_PROFILE,
  type CompiledTemplatePackage,
} from '../../lib/custom-template-renderer';

export interface AdminTemplateDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  templateType: 'PERSONAL' | 'BUSINESS' | 'BOTH';
  supportedProfileTypes: string[];
  thumbnailUrl: string;
  tags?: string[];
  status: string;
  isActive: boolean;
  templateSource?: string;
  htmlContent?: string | null;
  cssContent?: string | null;
  compiledPackage?: CompiledTemplatePackage | null;
  currentVersion?: number;
  publishedVersion?: number | null;
  versions?: Array<{
    id: string;
    versionNumber: number;
    status: string;
    htmlContent?: string;
    cssContent?: string;
    compiledPackage?: CompiledTemplatePackage;
    changeNotes?: string | null;
    createdAt: string;
    publishedAt?: string | null;
  }>;
}

interface TemplateStudioModalProps {
  open: boolean;
  editingTemplate?: AdminTemplateDetail | null;
  isLoadingTemplate?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const MAX_FILE_BYTES = 512 * 1024;

const STARTER_HTML = `<div class="tpl-card">
  <header class="tpl-hero">
    {{#if avatarUrl}}<img class="tpl-avatar" src="{{avatarUrl}}" alt="{{displayName}}" />{{/if}}
    <h1 class="tpl-name">{{displayName}}</h1>
    {{#if headline}}<p class="tpl-role">{{headline}}</p>{{/if}}
    {{#if location}}<p class="tpl-location">{{location}}</p>{{/if}}
  </header>
  {{#if bio}}<p class="tpl-bio">{{bio}}</p>{{/if}}
  <div class="tpl-actions">
    {{#if whatsappUrl}}<a class="tpl-btn tpl-btn-wa" href="{{whatsappUrl}}">WhatsApp</a>{{/if}}
    {{#if telUrl}}<a class="tpl-btn" href="{{telUrl}}">Call</a>{{/if}}
    {{#if mailtoUrl}}<a class="tpl-btn" href="{{mailtoUrl}}">Email</a>{{/if}}
    {{#if website}}<a class="tpl-btn" href="{{website}}">Website</a>{{/if}}
  </div>
  {{#if socialLinks}}
  <section class="tpl-section">
    <h2>Social Channels</h2>
    <div class="tpl-links">
      {{#each socialLinks}}
      <a class="tpl-chip" href="{{url}}">{{label}}</a>
      {{/each}}
    </div>
  </section>
  {{/if}}
  {{#if ventures}}
  <section class="tpl-section">
    <h2>Ventures &amp; Branches</h2>
    {{#each ventures}}
    <div class="tpl-item">
      <strong>{{companyName}}</strong>
      {{#if roleTitle}}<span> · {{roleTitle}}</span>{{/if}}
      {{#if description}}<p>{{description}}</p>{{/if}}
      {{#if address}}<small>{{address}}</small>{{/if}}
    </div>
    {{/each}}
  </section>
  {{/if}}
  {{#if products}}
  <section class="tpl-section">
    <h2>Products &amp; Services</h2>
    {{#each products}}
    <div class="tpl-item">
      <strong>{{title}}</strong>{{#if price}} — {{currency}} {{price}}{{/if}}
      {{#if description}}<p>{{description}}</p>{{/if}}
    </div>
    {{/each}}
  </section>
  {{/if}}
</div>`;

const STARTER_CSS = `.tpl-card {
  max-width: 480px;
  margin: 0 auto;
  padding: 28px 20px;
  font-family: Inter, system-ui, sans-serif;
  background: #0b0b0f;
  color: #f4f4f6;
  min-height: 100vh;
}
.tpl-hero { text-align: center; margin-bottom: 20px; }
.tpl-avatar {
  width: 92px;
  height: 92px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #d4af37;
  margin-bottom: 12px;
}
.tpl-name { font-size: 22px; font-weight: 700; margin: 0; }
.tpl-role { font-size: 13px; color: #d4af37; margin: 6px 0 0; }
.tpl-location { font-size: 12px; color: #9ca3af; margin: 4px 0 0; }
.tpl-bio { font-size: 13px; line-height: 1.6; color: #d1d5db; margin: 16px 0; }
.tpl-actions { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin: 16px 0; }
.tpl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 10px 12px;
  border-radius: 10px;
  background: #17171f;
  border: 1px solid #2a2a36;
  color: #f4f4f6;
  text-decoration: none;
  font-size: 12px;
  font-weight: 600;
}
.tpl-btn-wa { border-color: #25d366; color: #25d366; }
.tpl-section { margin-top: 22px; }
.tpl-section h2 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #9ca3af; margin-bottom: 10px; }
.tpl-links { display: flex; flex-wrap: wrap; gap: 8px; }
.tpl-chip { padding: 6px 12px; border-radius: 999px; background: #181820; border: 1px solid #2a2a36; color: #f4f4f6; text-decoration: none; font-size: 12px; }
.tpl-item { padding: 12px; border-radius: 10px; background: #14141b; border: 1px solid #242430; margin-bottom: 8px; font-size: 12px; }
.tpl-item p { margin: 6px 0 0; color: #9ca3af; }
.tpl-item small { display: block; margin-top: 4px; color: #6b7280; }`;

export function TemplateStudioModal({
  open,
  editingTemplate,
  isLoadingTemplate = false,
  onClose,
  onSaved,
}: TemplateStudioModalProps) {
  const isEditing = Boolean(editingTemplate);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('luxury');
  const [templateType, setTemplateType] = useState<'PERSONAL' | 'BUSINESS' | 'BOTH'>('PERSONAL');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [changeNotes, setChangeNotes] = useState('');

  const [htmlFileName, setHtmlFileName] = useState<string | null>(null);
  const [cssFileName, setCssFileName] = useState<string | null>(null);
  const [htmlContent, setHtmlContent] = useState('');
  const [cssContent, setCssContent] = useState('');

  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [previewSample, setPreviewSample] = useState<'personal' | 'business'>('personal');
  const [compiledPreview, setCompiledPreview] = useState<CompiledTemplatePackage | null>(null);
  const [previewErrors, setPreviewErrors] = useState<string[]>([]);
  const [previewWarnings, setPreviewWarnings] = useState<string[]>([]);
  const [isCompiling, setIsCompiling] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [initialSnapshot, setInitialSnapshot] = useState<string>('');
  const [showDesignEditor, setShowDesignEditor] = useState(true);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setPreviewErrors([]);
    setPreviewWarnings([]);
    if (editingTemplate) {
      setName(editingTemplate.name || '');
      setDescription(editingTemplate.description || '');
      setCategory(editingTemplate.category || 'luxury');
      const tplType = editingTemplate.templateType || 'PERSONAL';
      setTemplateType(tplType);
      setPreviewSample(tplType === 'BUSINESS' ? 'business' : 'personal');
      setThumbnailUrl(editingTemplate.thumbnailUrl || '');
      setTagsText((editingTemplate.tags || []).join(', '));
      setChangeNotes('');
      setHtmlContent(editingTemplate.htmlContent || '');
      setCssContent(editingTemplate.cssContent || '');
      setHtmlFileName(editingTemplate.htmlContent ? `${editingTemplate.slug}.html` : null);
      setCssFileName(editingTemplate.cssContent ? `${editingTemplate.slug}.css` : null);
      setCompiledPreview(editingTemplate.compiledPackage || null);
      setShowDesignEditor(false);
      setInitialSnapshot(
        JSON.stringify({
          name: editingTemplate.name || '',
          description: editingTemplate.description || '',
          category: editingTemplate.category || 'luxury',
          templateType: tplType,
          thumbnailUrl: editingTemplate.thumbnailUrl || '',
          tagsText: (editingTemplate.tags || []).join(', '),
          htmlContent: editingTemplate.htmlContent || '',
          cssContent: editingTemplate.cssContent || '',
        }),
      );
    } else {
      setName('');
      setDescription('');
      setCategory('luxury');
      setTemplateType('PERSONAL');
      setPreviewSample('personal');
      setThumbnailUrl('');
      setTagsText('');
      setChangeNotes('');
      setHtmlFileName(null);
      setCssFileName(null);
      setHtmlContent('');
      setCssContent('');
      setCompiledPreview(null);
      setShowDesignEditor(true);
      setInitialSnapshot('');
    }
  }, [open, editingTemplate]);

  const isDirty = useMemo(() => {
    if (!open) return false;
    if (!isEditing) {
      return Boolean(name.trim() || htmlContent.trim() || cssContent.trim());
    }
    const current = JSON.stringify({
      name,
      description,
      category,
      templateType,
      thumbnailUrl,
      tagsText,
      htmlContent,
      cssContent,
    });
    return Boolean(initialSnapshot && current !== initialSnapshot);
  }, [
    open,
    isEditing,
    initialSnapshot,
    name,
    description,
    category,
    templateType,
    thumbnailUrl,
    tagsText,
    htmlContent,
    cssContent,
  ]);

  useEffect(() => {
    if (templateType === 'PERSONAL') setPreviewSample('personal');
    if (templateType === 'BUSINESS') setPreviewSample('business');
  }, [templateType]);

  const handleFileUpload = async (
    file: File | undefined,
    expectedExt: '.html' | '.css',
  ) => {
    if (!file) return;
    setFormError(null);
    const lower = file.name.toLowerCase();
    const validExt =
      expectedExt === '.html'
        ? lower.endsWith('.html') || lower.endsWith('.htm')
        : lower.endsWith('.css');
    if (!validExt) {
      setFormError(`Invalid file type for ${file.name}. Expected a ${expectedExt} file.`);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFormError(`File "${file.name}" exceeds the 512 KB limit.`);
      return;
    }
    const text = await file.text();
    if (expectedExt === '.html') {
      setHtmlFileName(file.name);
      setHtmlContent(text);
    } else {
      setCssFileName(file.name);
      setCssContent(text);
    }
  };

  const runPreviewCompile = async () => {
    if (!htmlContent.trim()) {
      setPreviewErrors(['HTML template content is required to generate a preview.']);
      return;
    }
    const cleanedHtml = sanitizeInlineHandlers(htmlContent);
    if (cleanedHtml !== htmlContent) {
      setHtmlContent(cleanedHtml);
    }
    setIsCompiling(true);
    setPreviewErrors([]);
    setPreviewWarnings([]);
    try {
      const res = await ApiClient.post<{
        compiledPackage: CompiledTemplatePackage;
        errors: string[];
        warnings: string[];
      }>('/api/v1/admin/templates/preview', {
        html: cleanedHtml,
        css: cssContent,
      });
      setCompiledPreview(res.compiledPackage);
      setPreviewErrors(res.errors || []);
      setPreviewWarnings(res.warnings || []);
    } catch (err) {
      setPreviewErrors([(err as Error).message || 'Failed to compile preview.']);
    } finally {
      setIsCompiling(false);
    }
  };

  const previewSrcDoc = useMemo(() => {
    if (!compiledPreview) return '';
    const sample =
      previewSample === 'business' ? SAMPLE_BUSINESS_PROFILE : SAMPLE_PERSONAL_PROFILE;
    return buildIsolatedPreviewSrcDoc(compiledPreview, sample);
  }, [compiledPreview, previewSample]);

  const handleSaveInformation = async () => {
    if (!isEditing || !editingTemplate) return;
    setFormError(null);
    if (!name.trim()) {
      setFormError('Template Name is required.');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const cleanedHtml = sanitizeInlineHandlers(htmlContent);
    if (cleanedHtml !== htmlContent) {
      setHtmlContent(cleanedHtml);
    }
    setSubmitting(true);
    try {
      await ApiClient.patch(`/api/v1/admin/templates/${editingTemplate.id}`, {
        name: name.trim(),
        description: description.trim(),
        category,
        templateType,
        thumbnailUrl: thumbnailUrl.trim(),
        tags,
        changeNotes: changeNotes.trim() || undefined,
      });
      onSaved(`Template information updated for "${name.trim()}".`);
      onClose();
    } catch (err) {
      setFormError((err as Error).message || 'Failed to update template information.');
    } finally {
      setSubmitting(false);
    }
  };

  const sanitizeInlineHandlers = (rawHtml: string) =>
    rawHtml.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  const handleSave = async (publishImmediately: boolean) => {
    setFormError(null);
    if (!name.trim()) {
      setFormError('Template Name is required.');
      return;
    }

    const htmlChanged = isEditing
      ? htmlContent !== (editingTemplate?.htmlContent || '')
      : true;
    const cssChanged = isEditing
      ? cssContent !== (editingTemplate?.cssContent || '')
      : true;

    if (!isEditing && !htmlContent.trim()) {
      setFormError('HTML template content is required.');
      return;
    }
    if (isEditing && htmlChanged && !htmlContent.trim()) {
      setFormError('HTML template content cannot be empty when modifying the design.');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const cleanedHtml = sanitizeInlineHandlers(htmlContent);
    if (cleanedHtml !== htmlContent) {
      setHtmlContent(cleanedHtml);
    }
    setSubmitting(true);
    try {
      if (isEditing && editingTemplate) {
        const patchPayload: Record<string, unknown> = {
          name: name.trim(),
          description: description.trim(),
          category,
          templateType,
          thumbnailUrl: thumbnailUrl.trim(),
          tags,
          changeNotes: changeNotes.trim() || undefined,
        };
        if (htmlChanged) patchPayload.htmlContent = htmlContent;
        if (cssChanged) patchPayload.cssContent = cssContent;

        await ApiClient.patch(`/api/v1/admin/templates/${editingTemplate.id}`, patchPayload);
        if (publishImmediately) {
          await ApiClient.post(`/api/v1/admin/templates/${editingTemplate.id}/publish`, {});
          onSaved(`Template "${name.trim()}" updated and published.`);
        } else if (htmlChanged || cssChanged) {
          onSaved(`Draft version saved for "${name.trim()}".`);
        } else {
          onSaved(`Template information updated for "${name.trim()}".`);
        }
      } else {
        await ApiClient.post('/api/v1/admin/templates', {
          name: name.trim(),
          description: description.trim(),
          category,
          templateType,
          thumbnailUrl: thumbnailUrl.trim(),
          tags,
          htmlContent,
          cssContent,
          publishImmediately,
        });
        onSaved(
          publishImmediately
            ? `Template "${name.trim()}" created and published.`
            : `Template "${name.trim()}" saved as draft.`,
        );
      }
      onClose();
    } catch (err) {
      setFormError((err as Error).message || 'Failed to save template.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      hasUnsavedChanges={isDirty}
      className="sm:max-w-[1040px]"
      title={isEditing ? `Edit Template: ${editingTemplate?.name}` : 'Create New Profile Template'}
      subtitle="Upload HTML + CSS, compile dynamic bindings, and preview in an isolated sandbox"
      footer={
        <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {isEditing && !showDesignEditor ? (
              <Button
                variant="accent"
                size="sm"
                onClick={handleSaveInformation}
                disabled={submitting}
              >
                {submitting ? 'Saving...' : 'Save Information'}
              </Button>
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={runPreviewCompile}
                  disabled={isCompiling || submitting}
                >
                  <Eye className="w-3.5 h-3.5 mr-1.5" />
                  {isCompiling ? 'Compiling...' : 'Compile & Preview'}
                </Button>
                {isEditing && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleSaveInformation}
                    disabled={submitting}
                  >
                    Save Information
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleSave(false)}
                  disabled={submitting}
                >
                  {isEditing ? 'Save Draft Version' : 'Save as Draft'}
                </Button>
                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => handleSave(true)}
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : isEditing ? 'Publish Changes' : 'Save & Publish'}
                </Button>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-5 text-xs">
        {isLoadingTemplate ? (
          <ModalContentSkeleton rows={5} />
        ) : (
          <>
            {formError && (
              <div className="p-3 rounded-[10px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {/* Step 1: Metadata */}
            <section className="p-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg-raised)] space-y-3">
              <div className="font-semibold text-[var(--ink)]">Step 1 — Template Information</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">
                    Template Name <span className="text-[var(--danger-text)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Executive Noir HTML"
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--ink)]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--ink)]"
                  >
                    <option value="luxury">Luxury</option>
                    <option value="minimal">Minimal</option>
                    <option value="corporate">Corporate</option>
                    <option value="creative">Creative</option>
                    <option value="business">Business</option>
                    <option value="retail">Retail</option>
                    <option value="food">Food &amp; Hospitality</option>
                    <option value="industrial">Industrial</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">
                    Compatible Account Type
                  </label>
                  <select
                    value={templateType}
                    onChange={(e) => setTemplateType(e.target.value as 'PERSONAL' | 'BUSINESS' | 'BOTH')}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--ink)]"
                  >
                    <option value="PERSONAL">Personal Profile Only</option>
                    <option value="BUSINESS">Business Profile Only</option>
                    <option value="BOTH">Both Personal &amp; Business</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-medium text-[var(--ink)] mb-1">Description</label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short summary shown to users in Profile Studio"
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--ink)]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">
                    Thumbnail URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={thumbnailUrl}
                    onChange={(e) => setThumbnailUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--ink)]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-medium text-[var(--ink)] mb-1">
                    Tags (comma-separated, optional)
                  </label>
                  <input
                    type="text"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="dark, gold, executive"
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--ink)]"
                  />
                </div>

                {isEditing && (
                  <div>
                    <label className="block font-medium text-[var(--ink)] mb-1">
                      Version Change Notes
                    </label>
                    <input
                      type="text"
                      value={changeNotes}
                      onChange={(e) => setChangeNotes(e.target.value)}
                      placeholder="e.g. Updated hero spacing"
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-[8px] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--ink)]"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Section B: Optional Template Design (HTML + CSS) */}
            <section className="p-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--ink)] flex items-center gap-1.5">
                    <Code2 className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>Section B — Template Design (HTML &amp; CSS){isEditing ? ' (Optional)' : ''}</span>
                  </div>
                  {isEditing && !showDesignEditor && (
                    <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                      {editingTemplate?.htmlContent
                        ? 'Existing HTML & CSS design is preserved. Open design editor only if you want to modify the layout.'
                        : 'No custom HTML/CSS source stored for this template. Metadata updates will preserve its current rendering.'}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {isEditing && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowDesignEditor((v) => !v)}
                    >
                      {showDesignEditor ? 'Hide Design Editor' : 'Edit Template Design'}
                    </Button>
                  )}
                  {showDesignEditor && (
                    <button
                      type="button"
                      onClick={() => {
                        setHtmlContent(STARTER_HTML);
                        setCssContent(STARTER_CSS);
                        setHtmlFileName('starter-template.html');
                        setCssFileName('starter-template.css');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-text)] hover:underline"
                    >
                      <Sparkles className="w-3 h-3" />
                      Load Starter HTML + CSS Example
                    </button>
                  )}
                </div>
              </div>

              {showDesignEditor && (
                <>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* HTML Upload & Editor */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="font-medium text-[var(--ink)]">
                          HTML Template (.html) <span className="text-[var(--danger-text)]">*</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-raised)] text-[11px] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--accent)]">
                          <Upload className="w-3 h-3" />
                          <span>{htmlFileName ? 'Replace HTML' : 'Upload .html'}</span>
                          <input
                            type="file"
                            accept=".html,.htm,text/html"
                            className="hidden"
                            onChange={(e) => handleFileUpload(e.target.files?.[0], '.html')}
                          />
                        </label>
                      </div>
                      {htmlFileName && (
                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-500">
                          <FileCode className="w-3.5 h-3.5" />
                          <span>Loaded: {htmlFileName}</span>
                        </div>
                      )}
                      {isEditing && !editingTemplate?.htmlContent && (
                        <div className="p-2.5 rounded-[8px] bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-400">
                          No stored HTML/CSS source was found for this legacy template. Upload or paste HTML &amp; CSS below to convert it into an editable custom template.
                        </div>
                      )}
                      <CodeEditor
                        language="html"
                        value={htmlContent}
                        onChange={setHtmlContent}
                        rows={12}
                        ariaLabel="HTML template code editor"
                        placeholder={isEditing ? 'Enter or upload HTML template source...' : undefined}
                      />
                    </div>

                    {/* CSS Upload & Editor */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="font-medium text-[var(--ink)]">CSS Stylesheet (.css)</label>
                        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-raised)] text-[11px] font-medium text-[var(--ink)] cursor-pointer hover:border-[var(--accent)]">
                          <Upload className="w-3 h-3" />
                          <span>{cssFileName ? 'Replace CSS' : 'Upload .css'}</span>
                          <input
                            type="file"
                            accept=".css,text/css"
                            className="hidden"
                            onChange={(e) => handleFileUpload(e.target.files?.[0], '.css')}
                          />
                        </label>
                      </div>
                      {cssFileName && (
                        <div className="flex items-center gap-1.5 text-[11px] text-emerald-500">
                          <FileCode className="w-3.5 h-3.5" />
                          <span>Loaded: {cssFileName}</span>
                        </div>
                      )}
                      <CodeEditor
                        language="css"
                        value={cssContent}
                        onChange={setCssContent}
                        rows={12}
                        ariaLabel="CSS stylesheet code editor"
                        placeholder={isEditing ? 'Enter or upload CSS stylesheet...' : undefined}
                      />
                    </div>
                  </div>

                  <div className="p-2.5 rounded-[8px] bg-[var(--bg-raised)] border border-[var(--border)] text-[11px] text-[var(--ink-muted)]">
                    <strong className="text-[var(--ink)]">Dynamic Bindings:</strong>{' '}
                    <code>{'{{displayName}}'}</code>, <code>{'{{headline}}'}</code>,{' '}
                    <code>{'{{bio}}'}</code>, <code>{'{{avatarUrl}}'}</code>, <code>{'{{phone}}'}</code>,{' '}
                    <code>{'{{whatsappUrl}}'}</code>, <code>{'{{email}}'}</code>,{' '}
                    <code>{'{{website}}'}</code>, <code>{'{{location}}'}</code>,{' '}
                    <code>{'{{#if field}}...{{/if}}'}</code>,{' '}
                    <code>{'{{#each socialLinks}}...{{/each}}'}</code>,{' '}
                    <code>{'{{#each ventures}}...{{/each}}'}</code>,{' '}
                    <code>{'{{#each products}}...{{/each}}'}</code>
                  </div>
                </>
              )}
            </section>

            {/* Step 3: Isolated Live Preview */}
            <section className="p-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-[var(--ink)] flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-[var(--accent-text)]" />
                  <span>Step 3 — Isolated Live Preview</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {templateType === 'BOTH' && (
                    <div className="inline-flex rounded-[8px] border border-[var(--border)] p-0.5 bg-[var(--bg-raised)]">
                      <button
                        type="button"
                        onClick={() => setPreviewSample('personal')}
                        className={`px-2.5 py-1 rounded-[6px] text-[11px] font-medium ${previewSample === 'personal'
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'text-[var(--ink-muted)]'
                          }`}
                      >
                        Personal Sample
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewSample('business')}
                        className={`px-2.5 py-1 rounded-[6px] text-[11px] font-medium ${previewSample === 'business'
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'text-[var(--ink-muted)]'
                          }`}
                      >
                        Business Sample
                      </button>
                    </div>
                  )}
                  <div className="inline-flex rounded-[8px] border border-[var(--border)] p-0.5 bg-[var(--bg-raised)]">
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('mobile')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[11px] font-medium ${previewDevice === 'mobile'
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'text-[var(--ink-muted)]'
                        }`}
                    >
                      <Smartphone className="w-3 h-3" />
                      Mobile
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice('desktop')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[11px] font-medium ${previewDevice === 'desktop'
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'text-[var(--ink-muted)]'
                        }`}
                    >
                      <Monitor className="w-3 h-3" />
                      Desktop
                    </button>
                  </div>
                </div>
              </div>

              {previewErrors.length > 0 && (
                <div className="p-3 rounded-[8px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] space-y-1">
                  {previewErrors.map((err, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              )}

              {previewWarnings.length > 0 && (
                <div className="p-3 rounded-[8px] bg-amber-500/10 border border-amber-500/30 text-amber-400 space-y-1">
                  {previewWarnings.map((w, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {compiledPreview ? (
                <div className="space-y-2">
                  {compiledPreview.detectedBindings.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>Detected bindings:</span>
                      {compiledPreview.detectedBindings.map((b) => (
                        <span
                          key={b}
                          className="px-1.5 py-0.5 rounded bg-[var(--bg-raised)] border border-[var(--border)] font-mono text-[10px] text-[var(--ink)]"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  )}
                  <div
                    data-testid="studio-preview-workspace"
                    className={`w-full min-h-[580px] flex items-center justify-center rounded-[12px] border border-[var(--border)] overflow-x-auto ${previewDevice === 'desktop' ? 'p-6 bg-[#060608]' : 'p-4 bg-[#060608]'
                      }`}
                  >
                    <iframe
                      title="Isolated Template Preview"
                      sandbox="allow-same-origin"
                      srcDoc={previewSrcDoc}
                      className={`bg-white rounded-[16px] border border-[var(--border-strong)] shadow-2xl shrink-0 transition-all ${previewDevice === 'mobile' ? 'w-[375px] h-[560px]' : 'w-[390px] h-[560px]'
                        }`}
                    />
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center text-[var(--ink-muted)] border border-dashed border-[var(--border)] rounded-[12px]">
                  Upload or paste HTML &amp; CSS above, then click <strong>Compile &amp; Preview</strong> to
                  inspect the isolated rendering.
                </div>
              )}
            </section>

            {/* Version History & Rollback (when editing) */}
            {isEditing && editingTemplate && (
              <section className="p-4 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-[var(--ink)]">
                    Version History &amp; Rollback
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    Published:{' '}
                    <strong className="text-[var(--ink)]">
                      {editingTemplate.publishedVersion ? `v${editingTemplate.publishedVersion}` : 'None'}
                    </strong>{' '}
                    · Latest:{' '}
                    <strong className="text-[var(--ink)]">v{editingTemplate.currentVersion || 1}</strong>
                  </div>
                </div>
                {editingTemplate.versions && editingTemplate.versions.length > 0 ? (
                  <div className="divide-y divide-[var(--border)]">
                    {editingTemplate.versions.map((v) => (
                      <div key={v.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-semibold text-[var(--ink)]">
                            v{v.versionNumber}
                          </span>{' '}
                          <span className="text-[var(--ink-muted)]">
                            · {v.status} · {new Date(v.createdAt).toLocaleDateString('en-IN')}
                            {v.changeNotes ? ` — ${v.changeNotes}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {v.htmlContent !== undefined && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setHtmlContent(v.htmlContent || '');
                                setCssContent(v.cssContent || '');
                                if (v.compiledPackage) {
                                  setCompiledPreview(v.compiledPackage);
                                }
                              }}
                            >
                              Load v{v.versionNumber}
                            </Button>
                          )}
                          {v.status !== 'PUBLISHED' && (
                            <Button
                              variant="accent"
                              size="sm"
                              disabled={submitting}
                              onClick={async () => {
                                const cleanedHtml = sanitizeInlineHandlers(htmlContent);
                                if (cleanedHtml !== htmlContent) {
                                  setHtmlContent(cleanedHtml);
                                }
                                setSubmitting(true);
                                try {
                                  await ApiClient.post(
                                    `/api/v1/admin/templates/${editingTemplate.id}/publish`,
                                    { versionNumber: v.versionNumber },
                                  );
                                  onSaved(`Published version v${v.versionNumber} for "${editingTemplate.name}".`);
                                  onClose();
                                } catch (err) {
                                  setFormError((err as Error).message || 'Failed to publish version.');
                                } finally {
                                  setSubmitting(false);
                                }
                              }}
                            >
                              {v.status === 'ARCHIVED' ? `Restore v${v.versionNumber}` : `Publish v${v.versionNumber}`}
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    No version history recorded yet. Saving a draft will create v1.
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
