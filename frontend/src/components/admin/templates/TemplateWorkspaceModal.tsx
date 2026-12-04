import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Upload,
  FileCode,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  History,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Smartphone,
  Monitor,
  Info,
  Copy,
  Check,
  Loader2,
  Braces,
} from 'lucide-react';
import { Modal } from '../../ui/modal';
import { Button } from '../../ui/button';
import { StatusBadge } from '../../ui/status-badge';
import { ModalContentSkeleton } from '../../ui/loading';
import { CodeEditor } from '../CodeEditor';
import { ApiClient } from '../../../services/api';
import {
  buildIsolatedPreviewSrcDoc,
  type CompiledTemplatePackage,
} from '../../../lib/custom-template-renderer';
import {
  STARTER_TEMPLATE_CSS,
  STARTER_TEMPLATE_HTML,
  TEMPLATE_CATEGORIES,
  TEMPLATE_DYNAMIC_BINDINGS,
  type AdminTemplateDetail,
  type TemplateAccountType,
  type TemplatePreviewContextResponse,
  type TemplateVersionItem,
} from './templateTypes';
import { TemplateVersionHistoryDrawer } from './TemplateVersionHistoryDrawer';

interface TemplateWorkspaceModalProps {
  open: boolean;
  editingTemplateId: string | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export function TemplateWorkspaceModal({
  open,
  editingTemplateId,
  onClose,
  onSaved,
}: TemplateWorkspaceModalProps) {
  const isEditMode = Boolean(editingTemplateId);

  const { data: editingTemplate, isLoading: isLoadingDetail } = useQuery<AdminTemplateDetail>({
    queryKey: ['admin', 'template-detail', editingTemplateId],
    queryFn: () =>
      ApiClient.get<AdminTemplateDetail>(`/api/v1/admin/templates/${editingTemplateId}`),
    enabled: open && Boolean(editingTemplateId),
  });

  const { data: previewCtx } = useQuery<TemplatePreviewContextResponse>({
    queryKey: ['admin', 'template-preview-context'],
    queryFn: () =>
      ApiClient.get<TemplatePreviewContextResponse>('/api/v1/admin/templates/preview-context'),
    enabled: open,
    staleTime: 60_000,
  });

  const [name, setName] = useState('');
  const [category, setCategory] = useState('luxury');
  const [templateType, setTemplateType] = useState<TemplateAccountType>('PERSONAL');
  const [description, setDescription] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [changeNotes, setChangeNotes] = useState('');
  const [htmlContent, setHtmlContent] = useState(STARTER_TEMPLATE_HTML);
  const [cssContent, setCssContent] = useState(STARTER_TEMPLATE_CSS);

  const [baselineHash, setBaselineHash] = useState('');
  const [sourceTouched, setSourceTouched] = useState(false);

  const [railCollapsed, setRailCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<'html' | 'css'>('html');
  const [mobileSection, setMobileSection] = useState<'details' | 'html' | 'css' | 'preview'>('html');
  const [previewViewport, setPreviewViewport] = useState<'mobile' | 'desktop'>('mobile');
  const [previewAccountMode, setPreviewAccountMode] = useState<'personal' | 'business'>('personal');
  const [bindingsOpen, setBindingsOpen] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [nameStatus, setNameStatus] = useState<{
    checking: boolean;
    available: boolean;
    reason?: string;
  }>({ checking: false, available: true });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [compiledPackage, setCompiledPackage] = useState<CompiledTemplatePackage | null>(null);
  const [compileErrors, setCompileErrors] = useState<string[]>([]);
  const [compileWarnings, setCompileWarnings] = useState<string[]>([]);
  const [errorLine, setErrorLine] = useState<number | null>(null);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isRollingBack, setIsRollingBack] = useState(false);
  const [rollbackError, setRollbackError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setUploadError(null);
    setSubmitError(null);
    setRollbackError(null);
    setHistoryOpen(false);

    if (isEditMode && editingTemplate) {
      const nextName = editingTemplate.name || '';
      const nextCat = editingTemplate.category || 'luxury';
      const nextType = editingTemplate.templateType || 'PERSONAL';
      const nextDesc = editingTemplate.description || '';
      const nextThumb = editingTemplate.thumbnailUrl || '';
      const nextTags = Array.isArray(editingTemplate.tags) ? editingTemplate.tags : [];
      const nextHtml = editingTemplate.htmlContent ?? '';
      const nextCss = editingTemplate.cssContent ?? '';

      setName(nextName);
      setCategory(nextCat);
      setTemplateType(nextType);
      setDescription(nextDesc);
      setThumbnailUrl(nextThumb);
      setTags(nextTags);
      setChangeNotes('');
      setHtmlContent(nextHtml);
      setCssContent(nextCss);
      setCompiledPackage(editingTemplate.compiledPackage || null);
      setCompileErrors([]);
      setCompileWarnings([]);
      setErrorLine(null);
      setSourceTouched(false);
      setPreviewAccountMode(nextType === 'BUSINESS' ? 'business' : 'personal');
      setBaselineHash(
        JSON.stringify({
          nextName,
          nextCat,
          nextType,
          nextDesc,
          nextThumb,
          nextTags,
          nextHtml,
          nextCss,
        }),
      );
    } else if (!isEditMode) {
      setName('');
      setCategory('luxury');
      setTemplateType('PERSONAL');
      setDescription('');
      setThumbnailUrl('');
      setTags([]);
      setChangeNotes('');
      setHtmlContent(STARTER_TEMPLATE_HTML);
      setCssContent(STARTER_TEMPLATE_CSS);
      setCompiledPackage(null);
      setCompileErrors([]);
      setCompileWarnings([]);
      setErrorLine(null);
      setSourceTouched(true);
      setPreviewAccountMode('personal');
      setBaselineHash(
        JSON.stringify({
          nextName: '',
          nextCat: 'luxury',
          nextType: 'PERSONAL',
          nextDesc: '',
          nextThumb: '',
          nextTags: [],
          nextHtml: STARTER_TEMPLATE_HTML,
          nextCss: STARTER_TEMPLATE_CSS,
        }),
      );
    }
  }, [open, isEditMode, editingTemplate]);

  const currentHash = useMemo(
    () =>
      JSON.stringify({
        nextName: name,
        nextCat: category,
        nextType: templateType,
        nextDesc: description,
        nextThumb: thumbnailUrl,
        nextTags: tags,
        nextHtml: htmlContent,
        nextCss: cssContent,
      }),
    [name, category, templateType, description, thumbnailUrl, tags, htmlContent, cssContent],
  );
  const isDirty = Boolean(baselineHash) && currentHash !== baselineHash;

  const isLegacyNoSource =
    isEditMode && editingTemplate?.templateSource === 'builtin' && !editingTemplate?.htmlContent;

  useEffect(() => {
    if (!open) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setNameStatus({ checking: false, available: true });
      return;
    }
    if (
      isEditMode &&
      editingTemplate &&
      trimmed.toLowerCase() === editingTemplate.name.trim().toLowerCase()
    ) {
      setNameStatus({ checking: false, available: true });
      return;
    }
    setNameStatus((prev) => ({ ...prev, checking: true }));
    const timer = window.setTimeout(async () => {
      try {
        const res = await ApiClient.get<{ available: boolean; reason?: string }>(
          `/api/v1/admin/templates/check-name?name=${encodeURIComponent(trimmed)}${
            editingTemplateId ? `&excludeId=${encodeURIComponent(editingTemplateId)}` : ''
          }`,
        );
        setNameStatus({
          checking: false,
          available: res.available,
          reason: res.reason,
        });
      } catch {
        setNameStatus({ checking: false, available: true });
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [open, name, isEditMode, editingTemplate, editingTemplateId]);

  useEffect(() => {
    if (!open) return;
    if (!htmlContent.trim()) {
      if (isLegacyNoSource && !sourceTouched) {
        setCompileErrors([]);
        setErrorLine(null);
        return;
      }
      setCompileErrors(['HTML template content is required.']);
      setErrorLine(1);
      return;
    }

    setIsCompiling(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await ApiClient.post<{
          compiledPackage: CompiledTemplatePackage;
          errors: string[];
          warnings: string[];
          errorLine?: number | null;
        }>('/api/v1/admin/templates/preview', {
          html: htmlContent,
          css: cssContent,
        });
        setCompiledPackage(res.compiledPackage);
        setCompileErrors(res.errors || []);
        setCompileWarnings(res.warnings || []);
        setErrorLine(res.errorLine ?? null);
      } catch (err) {
        setCompileErrors([err instanceof Error ? err.message : 'Preview compilation failed.']);
        setErrorLine(null);
      } finally {
        setIsCompiling(false);
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [open, htmlContent, cssContent, isLegacyNoSource, sourceTouched]);

  const handleFileUpload = async (file: File) => {
    setUploadError(null);
    const lower = file.name.toLowerCase();
    const isHtml = lower.endsWith('.html') || lower.endsWith('.htm');
    const isCss = lower.endsWith('.css');
    if (!isHtml && !isCss) {
      setUploadError('Upload failed: only .html or .css files are allowed.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('Upload failed: file exceeds 2MB limit.');
      return;
    }
    try {
      const text = await file.text();
      const res = await ApiClient.post<{
        target: 'html' | 'css';
        sanitizedContent: string;
        warnings: string[];
        errors: string[];
        errorLine?: number | null;
      }>('/api/v1/admin/templates/upload', {
        fileName: file.name,
        content: text,
        target: isCss ? 'css' : 'html',
      });
      if (res.target === 'css') {
        setCssContent(res.sanitizedContent);
        setActiveTab('css');
      } else {
        setHtmlContent(res.sanitizedContent);
        setActiveTab('html');
      }
      setSourceTouched(true);
      if (res.warnings?.length) setCompileWarnings(res.warnings);
      if (res.errors?.length) {
        setCompileErrors(res.errors);
        setErrorLine(res.errorLine ?? null);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleAddTag = () => {
    const clean = tagInput.trim().toLowerCase();
    if (!clean || tags.includes(clean) || tags.length >= 15) return;
    setTags([...tags, clean]);
    setTagInput('');
  };

  const handleCopyBinding = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      setCopiedToken(token);
      window.setTimeout(() => setCopiedToken(null), 1600);
    } catch {
      setHtmlContent((prev: string) => `${prev}\n${token}`);
      setSourceTouched(true);
    }
  };

  const handleSaveMetadataOnly = async () => {
    if (!editingTemplateId) return;
    if (!name.trim()) {
      setSubmitError('Template name is required.');
      return;
    }
    if (!nameStatus.available) {
      setSubmitError(nameStatus.reason || 'Template name must be unique.');
      return;
    }
    setIsSaving(true);
    setSubmitError(null);
    try {
      await ApiClient.patch(`/api/v1/admin/templates/${editingTemplateId}`, {
        name: name.trim(),
        description: description.trim(),
        category,
        templateType,
        thumbnailUrl: thumbnailUrl.trim(),
        tags,
      });
      onSaved(`Saved metadata for "${name.trim()}".`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to update template information.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateOrSaveDraft = async (publishImmediately: boolean) => {
    if (!name.trim()) {
      setSubmitError('Template name is required.');
      return;
    }
    if (!nameStatus.available) {
      setSubmitError(nameStatus.reason || 'Template name must be unique.');
      return;
    }
    if (compileErrors.length > 0) {
      setSubmitError('Fix HTML/CSS compile errors before saving.');
      return;
    }

    setIsSaving(true);
    setSubmitError(null);
    try {
      if (!isEditMode) {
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
            ? `Created & published "${name.trim()}".`
            : `Saved "${name.trim()}" as Draft.`,
        );
      } else if (editingTemplateId) {
        await ApiClient.patch(`/api/v1/admin/templates/${editingTemplateId}`, {
          name: name.trim(),
          description: description.trim(),
          category,
          templateType,
          thumbnailUrl: thumbnailUrl.trim(),
          tags,
          ...(sourceTouched
            ? { htmlContent, cssContent, changeNotes: changeNotes.trim() || undefined }
            : {}),
        });
        if (publishImmediately) {
          await ApiClient.post(`/api/v1/admin/templates/${editingTemplateId}/publish`, {});
          onSaved(`Published changes for "${name.trim()}".`);
        } else {
          onSaved(`Saved draft version for "${name.trim()}".`);
        }
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to save template.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRollbackVersion = async (versionNumber: number) => {
    if (!editingTemplateId) return;
    setIsRollingBack(true);
    setRollbackError(null);
    try {
      await ApiClient.post(`/api/v1/admin/templates/${editingTemplateId}/rollback`, {
        versionNumber,
      });
      setHistoryOpen(false);
      onSaved(`Rolled back "${name}" to v${versionNumber} (created new version).`);
    } catch (err) {
      setRollbackError(err instanceof Error ? err.message : 'Rollback failed.');
    } finally {
      setIsRollingBack(false);
    }
  };

  const handlePreviewHistoryVersion = (ver: TemplateVersionItem) => {
    if (ver.htmlContent !== undefined) setHtmlContent(ver.htmlContent);
    if (ver.cssContent !== undefined) setCssContent(ver.cssContent);
    setSourceTouched(true);
    setHistoryOpen(false);
    setMobileSection('preview');
  };

  const sampleProfile =
    previewAccountMode === 'business' ? previewCtx?.business : previewCtx?.personal;

  const previewSrcDoc =
    compiledPackage && sampleProfile && compileErrors.length === 0
      ? buildIsolatedPreviewSrcDoc(compiledPackage, sampleProfile)
      : null;

  if (!open) return null;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="xl"
        className="sm:max-w-[96vw] w-full"
        hasUnsavedChanges={isDirty && !isSaving}
        title={
          <div className="flex flex-wrap items-center gap-2.5 pr-4">
            <div className="min-w-[180px] flex-1 max-w-xs">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Template name..."
                aria-label="Template name"
                className="w-full bg-white border border-zinc-200 focus:border-zinc-900 rounded-lg px-2.5 py-1 text-sm font-semibold text-zinc-900 outline-none"
              />
              {name.trim() && (
                <p
                  className={`text-[11px] font-normal mt-0.5 ${
                    nameStatus.checking
                      ? 'text-zinc-400'
                      : nameStatus.available
                        ? 'text-emerald-600'
                        : 'text-red-600 font-medium'
                  }`}
                >
                  {nameStatus.checking
                    ? 'Checking availability…'
                    : nameStatus.available
                      ? 'Name available'
                      : nameStatus.reason || 'Name already in use'}
                </p>
              )}
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Template category"
              className="h-8 rounded-lg border border-zinc-200 bg-white px-2 text-xs font-medium text-zinc-700 outline-none"
            >
              {TEMPLATE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <div
              className="inline-flex items-center rounded-lg border border-zinc-200 bg-zinc-100 p-0.5"
              role="group"
              aria-label="Account compatibility"
            >
              {(['PERSONAL', 'BUSINESS', 'BOTH'] as const).map((typeOpt) => (
                <button
                  key={typeOpt}
                  type="button"
                  onClick={() => {
                    setTemplateType(typeOpt);
                    if (typeOpt === 'BUSINESS') setPreviewAccountMode('business');
                    if (typeOpt === 'PERSONAL') setPreviewAccountMode('personal');
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                    templateType === typeOpt
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {typeOpt === 'PERSONAL'
                    ? 'Personal'
                    : typeOpt === 'BUSINESS'
                      ? 'Business'
                      : 'Both'}
                </button>
              ))}
            </div>

            {isEditMode && editingTemplate && (
              <StatusBadge
                status={
                  editingTemplate.status === 'PUBLISHED' && editingTemplate.isActive
                    ? 'published'
                    : editingTemplate.status === 'DRAFT'
                      ? 'draft'
                      : 'inactive'
                }
                label={
                  editingTemplate.status === 'PUBLISHED' && editingTemplate.isActive
                    ? 'Published'
                    : editingTemplate.status === 'DRAFT'
                      ? 'Draft'
                      : 'Inactive'
                }
              />
            )}
          </div>
        }
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <div className="min-w-0 flex-1">
              {submitError && (
                <p className="text-xs text-red-600 font-medium flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="truncate">{submitError}</span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="outline" size="sm" onClick={onClose} disabled={isSaving}>
                Cancel
              </Button>

              {isEditMode ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setHistoryOpen(true)}
                    disabled={isSaving}
                  >
                    <History className="w-3.5 h-3.5 mr-1.5" />
                    Version History
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSaveMetadataOnly}
                    loading={isSaving}
                    disabled={isSaving || !nameStatus.available}
                  >
                    Save Information
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCreateOrSaveDraft(false)}
                    loading={isSaving}
                    disabled={isSaving || !sourceTouched || compileErrors.length > 0}
                  >
                    Save Draft Version
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleCreateOrSaveDraft(true)}
                    loading={isSaving}
                    disabled={isSaving || compileErrors.length > 0 || !nameStatus.available}
                  >
                    Publish Changes
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCreateOrSaveDraft(false)}
                    loading={isSaving}
                    disabled={isSaving || compileErrors.length > 0 || !nameStatus.available}
                  >
                    Save as Draft
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleCreateOrSaveDraft(true)}
                    loading={isSaving}
                    disabled={isSaving || compileErrors.length > 0 || !nameStatus.available}
                  >
                    Save &amp; Publish
                  </Button>
                </>
              )}
            </div>
          </div>
        }
      >
        {isEditMode && isLoadingDetail ? (
          <ModalContentSkeleton rows={6} />
        ) : (
          <div className="flex flex-col -mx-6 -my-4 h-[70vh] min-h-[520px] overflow-hidden">
            <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
              {/* ZONE 1: Left Details Rail */}
              <div
                className={`${
                  mobileSection === 'details' ? 'flex' : 'hidden lg:flex'
                } flex-col border-b lg:border-b-0 lg:border-r border-zinc-200 bg-zinc-50/50 shrink-0 transition-all ${
                  railCollapsed ? 'lg:w-12' : 'lg:w-72'
                } overflow-y-auto`}
              >
                <div className="px-4 py-2.5 border-b border-zinc-200 flex items-center justify-between">
                  {!railCollapsed && (
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Details
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setRailCollapsed((v) => !v)}
                    className="hidden lg:inline-flex p-1 rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-200/60"
                    aria-label={railCollapsed ? 'Expand details rail' : 'Collapse details rail'}
                  >
                    {railCollapsed ? (
                      <ChevronRight className="w-4 h-4" />
                    ) : (
                      <ChevronLeft className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {!railCollapsed && (
                  <div className="p-4 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Description
                      </label>
                      <textarea
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Short editorial description..."
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 outline-none focus:border-zinc-900 resize-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Thumbnail URL
                      </label>
                      <input
                        type="url"
                        value={thumbnailUrl}
                        onChange={(e) => setThumbnailUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 outline-none focus:border-zinc-900"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Tags</label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={tagInput}
                          onChange={(e) => setTagInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddTag();
                            }
                          }}
                          placeholder="Add tag..."
                          className="flex-1 min-w-0 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-900"
                        />
                        <Button variant="outline" size="sm" onClick={handleAddTag}>
                          Add
                        </Button>
                      </div>
                      {tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {tags.map((t) => (
                            <span
                              key={t}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-200/70 text-zinc-800 text-[11px] font-medium"
                            >
                              {t}
                              <button
                                type="button"
                                onClick={() => setTags(tags.filter((item) => item !== t))}
                                className="text-zinc-500 hover:text-zinc-900"
                                aria-label={`Remove tag ${t}`}
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">
                        Version Change Notes
                      </label>
                      <input
                        type="text"
                        value={changeNotes}
                        onChange={(e) => setChangeNotes(e.target.value)}
                        placeholder="Optional note for this version..."
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 outline-none focus:border-zinc-900"
                      />
                    </div>

                    {isEditMode && editingTemplate && (
                      <div className="pt-3 border-t border-zinc-200 space-y-2">
                        <div className="text-[11px] text-zinc-500 flex items-center justify-between">
                          <span>Current Version</span>
                          <span className="font-mono font-semibold text-zinc-800">
                            v{editingTemplate.currentVersion}
                          </span>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full justify-center"
                          onClick={() => setHistoryOpen(true)}
                        >
                          <History className="w-3.5 h-3.5 mr-1.5" />
                          Version History ({editingTemplate.versions?.length || 0})
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ZONE 2: Center HTML/CSS Source Editor */}
              <div
                className={`${
                  mobileSection === 'html' || mobileSection === 'css' ? 'flex' : 'hidden lg:flex'
                } flex-1 min-w-0 flex-col border-b lg:border-b-0 lg:border-r border-zinc-200 bg-white overflow-hidden`}
              >
                {isLegacyNoSource && (
                  <div className="px-4 py-2.5 bg-blue-50 border-b border-blue-200 text-xs text-blue-900 flex items-center gap-2 shrink-0">
                    <Info className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>
                      No stored source. Paste HTML and CSS to convert to an editable template, or
                      use <strong>Save Information</strong> to update metadata safely.
                    </span>
                  </div>
                )}

                {uploadError && (
                  <div className="px-4 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-800 flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span className="truncate font-medium">{uploadError}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="font-semibold underline hover:text-red-950"
                      >
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => setUploadError(null)}
                        className="text-red-500 hover:text-red-800"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                {/* Editor Toolbar */}
                <div className="px-4 py-2 border-b border-zinc-200 bg-zinc-50/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="inline-flex items-center rounded-lg bg-zinc-200/70 p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('html');
                        setMobileSection('html');
                      }}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                        activeTab === 'html'
                          ? 'bg-white text-zinc-900 shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      HTML
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('css');
                        setMobileSection('css');
                      }}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                        activeTab === 'css'
                          ? 'bg-white text-zinc-900 shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      CSS
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".html,.htm,.css"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleFileUpload(f);
                        e.target.value = '';
                      }}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-7 px-2.5 text-xs"
                    >
                      <Upload className="w-3.5 h-3.5 mr-1" />
                      Upload
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setHtmlContent(STARTER_TEMPLATE_HTML);
                        setCssContent(STARTER_TEMPLATE_CSS);
                        setSourceTouched(true);
                      }}
                      className="h-7 px-2.5 text-xs"
                    >
                      <FileCode className="w-3.5 h-3.5 mr-1" />
                      Load starter
                    </Button>
                  </div>
                </div>

                {/* CodeEditor */}
                <div className="flex-1 min-h-0 overflow-auto p-3 bg-zinc-50/40">
                  <CodeEditor
                    value={activeTab === 'html' ? htmlContent : cssContent}
                    onChange={(val) => {
                      if (activeTab === 'html') setHtmlContent(val);
                      else setCssContent(val);
                      setSourceTouched(true);
                    }}
                    language={activeTab}
                    rows={16}
                    ariaLabel={activeTab === 'html' ? 'HTML template editor' : 'CSS stylesheet editor'}
                  />
                </div>

                {compileErrors.length > 0 && (
                  <div className="px-4 py-2 bg-red-950 text-red-200 border-t border-red-800 text-xs flex items-center gap-2 shrink-0">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span className="truncate font-medium">{compileErrors[0]}</span>
                  </div>
                )}
                {compileErrors.length === 0 && compileWarnings.length > 0 && (
                  <div className="px-4 py-2 bg-amber-50 text-amber-900 border-t border-amber-200 text-xs flex items-center gap-2 shrink-0">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="truncate">{compileWarnings[0]}</span>
                  </div>
                )}

                {/* Dynamic Bindings Drawer */}
                <div className="border-t border-zinc-200 bg-zinc-50 shrink-0">
                  <button
                    type="button"
                    onClick={() => setBindingsOpen((v) => !v)}
                    className="w-full px-4 py-2 flex items-center justify-between text-xs font-medium text-zinc-700 hover:bg-zinc-100 transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Braces className="w-3.5 h-3.5 text-zinc-500" />
                      Dynamic bindings
                    </span>
                    {bindingsOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
                    ) : (
                      <ChevronUp className="w-3.5 h-3.5 text-zinc-500" />
                    )}
                  </button>
                  {bindingsOpen && (
                    <div className="px-4 pb-3 pt-1 flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                      {TEMPLATE_DYNAMIC_BINDINGS.map((b) => (
                        <button
                          key={b.token}
                          type="button"
                          onClick={() => handleCopyBinding(b.token)}
                          title={b.label}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-zinc-200 hover:border-zinc-400 text-[11px] font-mono text-zinc-800 transition-colors"
                        >
                          <span>{b.token}</span>
                          {copiedToken === b.token ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3 text-zinc-400" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* ZONE 3: Sticky Live Preview */}
              <div
                className={`${
                  mobileSection === 'preview' ? 'flex' : 'hidden lg:flex'
                } lg:w-[390px] xl:w-[430px] flex-col bg-zinc-100/90 shrink-0 overflow-hidden`}
              >
                <div className="px-4 py-2 border-b border-zinc-200 bg-white flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    {isCompiling ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-[11px] font-medium">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Compiling…
                      </span>
                    ) : compileErrors.length > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[11px] font-semibold">
                        <AlertCircle className="w-3 h-3" />
                        {errorLine ? `Error at line ${errorLine}` : 'Compile Error'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-semibold">
                        <CheckCircle2 className="w-3 h-3" />
                        Compiled ✓
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      value={previewAccountMode}
                      onChange={(e) =>
                        setPreviewAccountMode(e.target.value as 'personal' | 'business')
                      }
                      aria-label="Preview account sample"
                      className="h-7 rounded-md border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 outline-none"
                    >
                      <option value="personal">Personal</option>
                      <option value="business">Business</option>
                    </select>
                    <div className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 p-0.5">
                      <button
                        type="button"
                        onClick={() => setPreviewViewport('mobile')}
                        className={`p-1 rounded ${
                          previewViewport === 'mobile'
                            ? 'bg-white text-zinc-900 shadow-xs'
                            : 'text-zinc-500'
                        }`}
                        aria-label="Mobile preview"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewViewport('desktop')}
                        className={`p-1 rounded ${
                          previewViewport === 'desktop'
                            ? 'bg-white text-zinc-900 shadow-xs'
                            : 'text-zinc-500'
                        }`}
                        aria-label="Desktop preview"
                      >
                        <Monitor className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
                  {compileErrors.length > 0 ? (
                    <div className="w-full max-w-xs rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm space-y-2.5">
                      <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600 mx-auto">
                        <AlertTriangle className="w-5 h-5" />
                      </div>
                      <h4 className="text-sm font-semibold text-zinc-900">Preview Halted</h4>
                      <p className="text-xs text-red-700 leading-relaxed">{compileErrors[0]}</p>
                      <p className="text-[11px] text-zinc-500">
                        Resolve the template syntax error to resume live preview rendering.
                      </p>
                    </div>
                  ) : previewSrcDoc ? (
                    <div
                      className={`bg-zinc-950 rounded-[26px] border-[5px] border-zinc-800 shadow-lg overflow-hidden transition-all ${
                        previewViewport === 'mobile' ? 'w-[320px] h-[500px]' : 'w-full h-[500px]'
                      }`}
                    >
                      <iframe
                        title="Live template preview"
                        srcDoc={previewSrcDoc}
                        sandbox=""
                        className="w-full h-full border-0 bg-white"
                      />
                    </div>
                  ) : (
                    <div className="text-xs text-zinc-500 text-center max-w-[240px]">
                      {isLegacyNoSource
                        ? 'Built-in legacy template uses system renderer. Paste HTML/CSS to customize.'
                        : 'Preparing live preview…'}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Mobile Bottom Switcher */}
            <div className="lg:hidden grid grid-cols-4 border-t border-zinc-200 bg-zinc-50 shrink-0">
              {(
                [
                  { key: 'details', label: 'Details' },
                  { key: 'html', label: 'HTML' },
                  { key: 'css', label: 'CSS' },
                  { key: 'preview', label: 'Preview' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setMobileSection(tab.key);
                    if (tab.key === 'html' || tab.key === 'css') setActiveTab(tab.key);
                  }}
                  className={`py-2.5 text-xs font-semibold border-t-2 transition-colors ${
                    mobileSection === tab.key
                      ? 'border-zinc-900 text-zinc-900 bg-white'
                      : 'border-transparent text-zinc-500'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <TemplateVersionHistoryDrawer
        open={historyOpen}
        templateName={name || editingTemplate?.name || 'Template'}
        publishedVersion={editingTemplate?.publishedVersion}
        currentVersion={editingTemplate?.currentVersion}
        versions={editingTemplate?.versions || []}
        isRollingBack={isRollingBack}
        rollbackError={rollbackError}
        onClose={() => setHistoryOpen(false)}
        onPreviewVersion={handlePreviewHistoryVersion}
        onRollbackVersion={handleRollbackVersion}
      />
    </>
  );
}
