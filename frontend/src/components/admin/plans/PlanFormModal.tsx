import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, Loader2, Search, X } from 'lucide-react';
import { ApiClient } from '../../../services/api';
import { Button } from '../../ui/button';
import {
  DEFAULT_FEATURES,
  DEFAULT_LIMITS,
  FEATURE_GROUPS,
  formatLimitValue,
  formatPlanPrice,
  LIMIT_FIELDS,
  type PlanFeatures,
  type PlanLimits,
  type PlanRow,
} from './planTypes';

type TabKey = 'basics' | 'pricing' | 'limits' | 'features' | 'settings';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'basics', label: 'Basics' },
  { key: 'pricing', label: 'Pricing' },
  { key: 'limits', label: 'Limits' },
  { key: 'features', label: 'Features' },
  { key: 'settings', label: 'Settings' },
];

interface PlanFormModalProps {
  open: boolean;
  mode: 'create' | 'edit' | 'duplicate';
  initialPlan: PlanRow | null;
  allPlans: PlanRow[];
  isSaving: boolean;
  errorMsg: string | null;
  onClose: () => void;
  onSubmit: (payload: Record<string, any>) => void;
}

function toAutoCode(rawName: string): string {
  return rawName
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

export function PlanFormModal({
  open,
  mode,
  initialPlan,
  allPlans,
  isSaving,
  errorMsg,
  onClose,
  onSubmit,
}: PlanFormModalProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('basics');
  const [isDirty, setIsDirty] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [codeTouched, setCodeTouched] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [checkingCode, setCheckingCode] = useState(false);

  const [description, setDescription] = useState('');
  const [detailedDescription, setDetailedDescription] = useState('');
  const [accountType, setAccountType] = useState<'PERSONAL' | 'BUSINESS' | 'BOTH'>('PERSONAL');
  const [isActive, setIsActive] = useState(true);
  const [displayOrder, setDisplayOrder] = useState(0);

  const [price, setPrice] = useState(0);
  const [currency] = useState('INR');
  const [billingType, setBillingType] = useState<'FREE' | 'MONTHLY' | 'YEARLY' | 'LIFETIME'>('FREE');
  const [billingDuration, setBillingDuration] = useState<string>('');
  const [trialDays, setTrialDays] = useState(0);
  const [renewalEnabled, setRenewalEnabled] = useState(false);

  const [limits, setLimits] = useState<PlanLimits>({ ...DEFAULT_LIMITS });
  const [features, setFeatures] = useState<PlanFeatures>({ ...DEFAULT_FEATURES });
  const [featureSearch, setFeatureSearch] = useState('');

  const [isPublic, setIsPublic] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [replaceFeatured, setReplaceFeatured] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const isCodeLocked = mode === 'edit' && Number(initialPlan?.subscriberCount || 0) > 0;

  useEffect(() => {
    if (!open) return;
    setActiveTab('basics');
    setIsDirty(false);
    setConfirmCloseOpen(false);
    setLocalError(null);
    setCodeError(null);
    setFeatureSearch('');
    setReplaceFeatured(false);

    if (initialPlan) {
      const isDup = mode === 'duplicate';
      setName(isDup ? `${initialPlan.name} Copy` : initialPlan.name || '');
      setCode(
        isDup
          ? `${initialPlan.code || initialPlan.id.toUpperCase()}_COPY`
          : initialPlan.code || initialPlan.id.toUpperCase(),
      );
      setCodeTouched(!isDup);
      setDescription(initialPlan.description || '');
      setDetailedDescription(initialPlan.detailedDescription || '');
      setAccountType(initialPlan.accountType || 'BOTH');
      setIsActive(isDup ? false : Boolean(initialPlan.isActive));
      setDisplayOrder(initialPlan.displayOrder ?? 0);
      setPrice(Number(initialPlan.price ?? 0));
      setBillingType(initialPlan.billingType || 'FREE');
      setBillingDuration(
        initialPlan.billingDuration != null ? String(initialPlan.billingDuration) : '',
      );
      setTrialDays(Number(initialPlan.trialDays ?? 0));
      setRenewalEnabled(Boolean(initialPlan.settings?.renewalEnabled));
      setLimits({ ...DEFAULT_LIMITS, ...(initialPlan.limits || {}) });
      setFeatures({ ...DEFAULT_FEATURES, ...(initialPlan.features || {}) });
      setIsPublic(initialPlan.isPublic ?? true);
      setIsFeatured(isDup ? false : Boolean(initialPlan.isFeatured));
      setAdminNotes(initialPlan.adminNotes || '');
    } else {
      setName('');
      setCode('');
      setCodeTouched(false);
      setDescription('');
      setDetailedDescription('');
      setAccountType('PERSONAL');
      setIsActive(true);
      setDisplayOrder(allPlans.length + 1);
      setPrice(0);
      setBillingType('FREE');
      setBillingDuration('');
      setTrialDays(0);
      setRenewalEnabled(false);
      setLimits({ ...DEFAULT_LIMITS });
      setFeatures({ ...DEFAULT_FEATURES });
      setIsPublic(true);
      setIsFeatured(false);
      setAdminNotes('');
    }
  }, [open, initialPlan, mode, allPlans.length]);

  const validateCodeOnBlur = async (candidateCode: string) => {
    const clean = candidateCode.trim().toUpperCase();
    if (!clean) {
      setCodeError('Plan code is required.');
      return false;
    }
    if (!/^[A-Z0-9_]{2,64}$/.test(clean)) {
      setCodeError('Plan code must be uppercase alphanumeric');
      return false;
    }
    setCheckingCode(true);
    try {
      const excludeParam = mode === 'edit' && initialPlan ? `&excludeId=${encodeURIComponent(initialPlan.id)}` : '';
      const res = await ApiClient.get<{ valid: boolean; available: boolean; message?: string }>(
        `/api/v1/admin/plans/check-code?code=${encodeURIComponent(clean)}${excludeParam}`,
      );
      if (!res.valid || !res.available) {
        setCodeError(res.message || 'Code already in use');
        return false;
      }
      setCodeError(null);
      return true;
    } catch {
      return true;
    } finally {
      setCheckingCode(false);
    }
  };

  const featuredConflictPlan = useMemo(() => {
    if (!isFeatured) return null;
    return (
      allPlans.find(
        (p) =>
          p.isFeatured &&
          p.accountType === accountType &&
          (mode !== 'edit' || p.id !== initialPlan?.id),
      ) || null
    );
  }, [isFeatured, allPlans, accountType, mode, initialPlan?.id]);

  const totalFeaturesCount = useMemo(
    () => FEATURE_GROUPS.reduce((sum, g) => sum + g.items.length, 0),
    [],
  );
  const enabledFeaturesCount = useMemo(
    () => FEATURE_GROUPS.reduce((sum, g) => sum + g.items.filter((it) => Boolean(features[it.key])).length, 0),
    [features],
  );

  const tabValid = useMemo(() => {
    const basicsOk =
      name.trim().length >= 2 &&
      /^[A-Z0-9_-]{2,64}$/.test(code.trim().toUpperCase()) &&
      !codeError &&
      description.trim().length >= 3;

    const pricingOk =
      (billingType === 'FREE' && Number(price) === 0) ||
      (billingType === 'LIFETIME' && Number(price) > 0 && !renewalEnabled) ||
      ((billingType === 'MONTHLY' || billingType === 'YEARLY') &&
        Number(price) > 0 &&
        Number(billingDuration) >= 1);

    const limitsOk = LIMIT_FIELDS.every(({ key }) => limits[key] >= -1);
    const featuresOk = enabledFeaturesCount >= 0;
    const settingsOk = !featuredConflictPlan || replaceFeatured;

    return {
      basics: basicsOk,
      pricing: pricingOk && Number.isInteger(Number(trialDays)) && Number(trialDays) >= 0,
      limits: limitsOk,
      features: featuresOk,
      settings: settingsOk,
    };
  }, [
    name,
    code,
    codeError,
    description,
    billingType,
    price,
    renewalEnabled,
    billingDuration,
    trialDays,
    limits,
    enabledFeaturesCount,
    featuredConflictPlan,
    replaceFeatured,
  ]);

  if (!open) return null;

  const handleBillingTypeChange = (nextType: 'FREE' | 'MONTHLY' | 'YEARLY' | 'LIFETIME') => {
    setIsDirty(true);
    setBillingType(nextType);
    if (nextType === 'FREE') {
      setPrice(0);
      setBillingDuration('');
      setRenewalEnabled(false);
    } else if (nextType === 'LIFETIME') {
      setBillingDuration('');
      setRenewalEnabled(false);
    } else if (nextType === 'MONTHLY') {
      setBillingDuration('1');
      setRenewalEnabled(true);
    } else if (nextType === 'YEARLY') {
      setBillingDuration('12');
      setRenewalEnabled(true);
    }
  };

  const requestClose = () => {
    if (isDirty && !isSaving) {
      setConfirmCloseOpen(true);
      return;
    }
    onClose();
  };

  const submitForm = async (asDraft: boolean) => {
    if (!tabValid.basics) {
      setActiveTab('basics');
      setLocalError('Please complete all required fields in Basics.');
      return;
    }
    if (!tabValid.pricing) {
      setActiveTab('pricing');
      setLocalError('Please fix the pricing or billing validation errors.');
      return;
    }
    if (!tabValid.limits) {
      setActiveTab('limits');
      setLocalError('Please verify all resource limits.');
      return;
    }
    if (featuredConflictPlan && !replaceFeatured) {
      setActiveTab('settings');
      setLocalError(`"${featuredConflictPlan.name}" is already featured for ${accountType}. Confirm replacement below.`);
      return;
    }

    const codeOk = isCodeLocked ? true : await validateCodeOnBlur(code);
    if (!codeOk) {
      setActiveTab('basics');
      return;
    }

    setLocalError(null);
    onSubmit({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description.trim(),
      detailedDescription: detailedDescription.trim() || null,
      accountType,
      price: Number(price),
      currency,
      billingType,
      billingDuration:
        billingType === 'MONTHLY' || billingType === 'YEARLY' ? Number(billingDuration) : null,
      trialDays: Math.max(0, Math.floor(Number(trialDays || 0))),
      isActive: asDraft ? false : isActive,
      isPublic,
      isFeatured,
      replaceFeatured,
      displayOrder: Number(displayOrder || 0),
      limits,
      features,
      settings: { renewalEnabled: billingType === 'FREE' || billingType === 'LIFETIME' ? false : renewalEnabled },
      adminNotes: adminNotes.trim() || null,
    });
  };

  const combinedError = localError || errorMsg;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full h-full md:h-auto md:max-h-[92vh] md:w-[1040px] md:max-w-[96vw] bg-[var(--bg-surface)] md:rounded-[14px] border border-[var(--border)] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 md:px-7 py-4 border-b border-[var(--border)] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <h2 className="text-lg font-semibold text-[var(--ink)] truncate">
              {mode === 'edit' ? `Edit Plan: ${initialPlan?.name}` : mode === 'duplicate' ? 'Duplicate Plan' : 'Create New Plan'}
            </h2>
            <div className="hidden sm:flex items-center gap-2 pl-3 border-l border-[var(--border)]">
              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                onClick={() => {
                  setIsDirty(true);
                  setIsActive((v) => !v);
                }}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                  isActive ? 'bg-[#111111]' : 'bg-[#d4d4d8]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 translate-y-0.5 transform rounded-full bg-white transition ${
                    isActive ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
              <span className="text-xs font-medium text-[var(--ink)]">
                {isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close modal"
            className="p-2 rounded-full text-[var(--ink-muted)] hover:bg-[var(--bg-raised)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 5-Tab Bar */}
        <div className="px-5 md:px-7 border-b border-[var(--border)] bg-[var(--bg-raised)]/40 flex items-center gap-1 overflow-x-auto shrink-0">
          {TABS.map((t) => {
            const active = activeTab === t.key;
            const valid = tabValid[t.key];
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`relative px-3.5 py-2.5 text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                  active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    valid ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span>{t.label}</span>
                {active && <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#111111]" />}
              </button>
            );
          })}
        </div>

        {/* Body: Form + Live Preview */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-5 md:p-7 space-y-5 text-xs">
            {combinedError && (
              <div className="p-3 rounded-[10px] bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{combinedError}</span>
              </div>
            )}

            {/* Tab 1: Basics */}
            {activeTab === 'basics' && (
              <div className="space-y-4">
                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">Plan Name *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      const v = e.target.value;
                      setIsDirty(true);
                      setName(v);
                      if (!codeTouched && !isCodeLocked) {
                        setCode(toAutoCode(v));
                        setCodeError(null);
                      }
                    }}
                    placeholder="e.g. Executive Pro"
                    className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-medium text-[var(--ink)]">Plan Code *</label>
                    {isCodeLocked && (
                      <span className="text-[10px] text-[var(--ink-muted)]">
                        Read-only (plan has active subscribers)
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      disabled={isCodeLocked}
                      value={code}
                      onChange={(e) => {
                        setIsDirty(true);
                        setCodeTouched(true);
                        setCode(e.target.value.toUpperCase());
                        setCodeError(null);
                      }}
                      onBlur={() => {
                        if (!isCodeLocked) void validateCodeOnBlur(code);
                      }}
                      placeholder="e.g. EXECUTIVE_PRO"
                      className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px] font-mono disabled:opacity-60"
                    />
                    {checkingCode && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--ink-muted)] absolute right-3 top-2.5" />
                    )}
                  </div>
                  {codeError && <p className="text-[11px] text-[var(--danger-text)] mt-1">{codeError}</p>}
                </div>

                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">Short Description *</label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => {
                      setIsDirty(true);
                      setDescription(e.target.value);
                    }}
                    placeholder="Concise value proposition"
                    className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">Detailed Description</label>
                  <textarea
                    rows={2}
                    value={detailedDescription}
                    onChange={(e) => {
                      setIsDirty(true);
                      setDetailedDescription(e.target.value);
                    }}
                    placeholder="Optional details shown in plan overview"
                    className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[var(--ink)] mb-1">Account Type *</label>
                    <select
                      value={accountType}
                      onChange={(e) => {
                        setIsDirty(true);
                        setAccountType(e.target.value as any);
                        setReplaceFeatured(false);
                      }}
                      className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                    >
                      <option value="PERSONAL">Personal</option>
                      <option value="BUSINESS">Business</option>
                      <option value="BOTH">Both</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--ink)] mb-1">Display Order</label>
                    <input
                      type="number"
                      min={0}
                      value={displayOrder}
                      onChange={(e) => {
                        setIsDirty(true);
                        setDisplayOrder(Math.max(0, Number(e.target.value || 0)));
                      }}
                      className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Pricing */}
            {activeTab === 'pricing' && (
              <div className="space-y-4">
                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1.5">Billing Type *</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['FREE', 'MONTHLY', 'YEARLY', 'LIFETIME'] as const).map((bt) => (
                      <button
                        key={bt}
                        type="button"
                        onClick={() => handleBillingTypeChange(bt)}
                        className={`py-2 px-3 rounded-[8px] border text-xs font-medium transition-colors ${
                          billingType === bt
                            ? 'border-[#111111] bg-[#111111] text-white'
                            : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--ink)] hover:bg-[var(--bg-raised)]'
                        }`}
                      >
                        {bt === 'FREE' ? 'Free' : bt === 'MONTHLY' ? 'Monthly' : bt === 'YEARLY' ? 'Yearly' : 'Lifetime'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[var(--ink)] mb-1">Price (INR ₹) *</label>
                    <input
                      type="number"
                      min={0}
                      disabled={billingType === 'FREE'}
                      value={billingType === 'FREE' ? 0 : price}
                      onChange={(e) => {
                        setIsDirty(true);
                        setPrice(Math.max(0, Number(e.target.value || 0)));
                      }}
                      className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px] disabled:bg-[var(--bg-raised)] disabled:text-[var(--ink-muted)]"
                    />
                  </div>
                  {(billingType === 'MONTHLY' || billingType === 'YEARLY') && (
                    <div>
                      <label className="block font-medium text-[var(--ink)] mb-1">Billing Duration (months) *</label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={billingDuration}
                        onChange={(e) => {
                          setIsDirty(true);
                          setBillingDuration(e.target.value);
                        }}
                        className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block font-medium text-[var(--ink)] mb-1">Trial Period (days)</label>
                    <input
                      type="number"
                      min={0}
                      max={365}
                      step={1}
                      value={trialDays}
                      onChange={(e) => {
                        setIsDirty(true);
                        setTrialDays(Math.max(0, Math.floor(Number(e.target.value || 0))));
                      }}
                      className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                    />
                  </div>
                </div>

                <label className={`inline-flex items-center gap-2 ${billingType === 'FREE' || billingType === 'LIFETIME' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    disabled={billingType === 'FREE' || billingType === 'LIFETIME'}
                    checked={renewalEnabled}
                    onChange={(e) => {
                      setIsDirty(true);
                      setRenewalEnabled(e.target.checked);
                    }}
                  />
                  <span className="font-medium text-[var(--ink)]">Auto-renewal enabled</span>
                </label>
              </div>
            )}

            {/* Tab 3: Limits */}
            {activeTab === 'limits' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {LIMIT_FIELDS.map(({ key, label }) => {
                  const isInf = limits[key] === -1;
                  return (
                    <div
                      key={key}
                      className="p-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-raised)]/40 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--ink)]">{label.replace('Maximum ', '')}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsDirty(true);
                            setLimits((prev) => ({ ...prev, [key]: isInf ? 1 : -1 }));
                          }}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-mono border transition-colors ${
                            isInf
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--border)]'
                          }`}
                        >
                          ∞ Unlimited
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isInf || limits[key] <= 0}
                          onClick={() => {
                            setIsDirty(true);
                            setLimits((prev) => ({ ...prev, [key]: Math.max(0, prev[key] - 1) }));
                          }}
                          className="w-8 h-8 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] font-semibold disabled:opacity-40"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={0}
                          disabled={isInf}
                          value={isInf ? '' : limits[key]}
                          placeholder={isInf ? '∞' : '0'}
                          onChange={(e) => {
                            setIsDirty(true);
                            setLimits((prev) => ({
                              ...prev,
                              [key]: Math.max(0, Math.floor(Number(e.target.value || 0))),
                            }));
                          }}
                          className="flex-1 h-8 px-2 text-center bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border)] rounded-[8px] font-mono disabled:opacity-50"
                        />
                        <button
                          type="button"
                          disabled={isInf}
                          onClick={() => {
                            setIsDirty(true);
                            setLimits((prev) => ({ ...prev, [key]: Math.max(0, prev[key] + 1) }));
                          }}
                          className="w-8 h-8 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] font-semibold disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab 4: Features */}
            {activeTab === 'features' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={featureSearch}
                      onChange={(e) => setFeatureSearch(e.target.value)}
                      placeholder="Search features..."
                      className="w-full pl-8 pr-3 py-1.5 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                    />
                  </div>
                  <span className="text-[11px] font-mono text-[var(--ink-muted)] shrink-0">
                    {enabledFeaturesCount} of {totalFeaturesCount} enabled
                  </span>
                </div>

                {FEATURE_GROUPS.map((grp) => {
                  const filtered = grp.items.filter((it) =>
                    it.label.toLowerCase().includes(featureSearch.trim().toLowerCase()),
                  );
                  if (filtered.length === 0) return null;
                  return (
                    <div key={grp.group} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-[var(--ink)]">{grp.group}</h4>
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => {
                              setIsDirty(true);
                              setFeatures((prev) => {
                                const next = { ...prev };
                                grp.items.forEach((it) => {
                                  next[it.key] = true;
                                });
                                return next;
                              });
                            }}
                            className="text-[var(--ink)] hover:underline"
                          >
                            Select all
                          </button>
                          <span className="text-[var(--ink-muted)]">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              setIsDirty(true);
                              setFeatures((prev) => {
                                const next = { ...prev };
                                grp.items.forEach((it) => {
                                  next[it.key] = false;
                                });
                                return next;
                              });
                            }}
                            className="text-[var(--ink-muted)] hover:underline"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {filtered.map(({ key, label }) => {
                          const on = Boolean(features[key]);
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => {
                                setIsDirty(true);
                                setFeatures((prev) => ({ ...prev, [key]: !prev[key] }));
                              }}
                              className={`px-2.5 py-1 rounded-full text-[11px] border inline-flex items-center gap-1 transition-colors ${
                                on
                                  ? 'bg-[#111111] text-white border-[#111111]'
                                  : 'bg-[var(--bg-surface)] text-[var(--ink-muted)] border-[var(--border)] hover:text-[var(--ink)]'
                              }`}
                            >
                              {on && <Check className="w-3 h-3" />}
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab 5: Settings */}
            {activeTab === 'settings' && (
              <div className="space-y-4">
                <label className="flex items-center justify-between p-3 rounded-[10px] border border-[var(--border)] cursor-pointer">
                  <div>
                    <div className="font-medium text-[var(--ink)]">Publicly available</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      Show this plan on the public pricing page when Active
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => {
                      setIsDirty(true);
                      setIsPublic(e.target.checked);
                    }}
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-[10px] border border-[var(--border)] cursor-pointer">
                  <div>
                    <div className="font-medium text-[var(--ink)]">Featured plan</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      At most one plan may be featured per account type
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => {
                      setIsDirty(true);
                      setIsFeatured(e.target.checked);
                      setReplaceFeatured(false);
                    }}
                  />
                </label>

                {featuredConflictPlan && (
                  <div className="p-3 rounded-[10px] bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
                    <p>
                      <strong>{featuredConflictPlan.name}</strong> is already featured for{' '}
                      <strong>{accountType}</strong>.
                    </p>
                    <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={replaceFeatured}
                        onChange={(e) => setReplaceFeatured(e.target.checked)}
                      />
                      <span>Replace &quot;{featuredConflictPlan.name}&quot; as featured plan</span>
                    </label>
                  </div>
                )}

                <div>
                  <label className="block font-medium text-[var(--ink)] mb-1">Internal Admin Notes</label>
                  <textarea
                    rows={3}
                    value={adminNotes}
                    onChange={(e) => {
                      setIsDirty(true);
                      setAdminNotes(e.target.value);
                    }}
                    placeholder="Internal notes (not visible to customers)"
                    className="w-full px-3 py-2 bg-[var(--bg-surface)] text-[var(--ink)] border border-[var(--border-strong)] rounded-[8px]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Live Preview Column */}
          <div className="hidden lg:flex lg:col-span-5 bg-[var(--bg-raised)]/50 border-l border-[var(--border)] p-7 flex-col justify-between">
            <div className="space-y-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Live Plan Preview
              </div>
              <div className="rounded-[14px] bg-[var(--bg-surface)] border border-[var(--border)] p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-[var(--ink-muted)]">
                      {code || 'PLAN_CODE'} · {accountType}
                    </div>
                    <h3 className="text-base font-bold text-[var(--ink)] mt-0.5">
                      {name || 'Untitled Plan'}
                    </h3>
                  </div>
                  {isFeatured && (
                    <span className="px-2 py-0.5 rounded-full bg-[#111111] text-white text-[10px] font-medium">
                      Featured
                    </span>
                  )}
                </div>

                <div className="text-2xl font-bold text-[var(--ink)] tabular-nums">
                  {formatPlanPrice({ price, currency, billingType })}
                </div>
                <p className="text-xs text-[var(--ink-muted)]">
                  {description || 'Short plan description will appear here.'}
                </p>

                <div className="pt-3 border-t border-[var(--border)] space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Profiles</span>
                    <span className="font-semibold text-[var(--ink)]">{formatLimitValue(limits.profiles)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">NFC Cards</span>
                    <span className="font-semibold text-[var(--ink)]">{formatLimitValue(limits.nfcCards)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Team Members</span>
                    <span className="font-semibold text-[var(--ink)]">{formatLimitValue(limits.teamMembers)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Enabled Features</span>
                    <span className="font-semibold text-[var(--ink)]">{enabledFeaturesCount}</span>
                  </div>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              Payments &amp; billing run on Razorpay (INR ₹).
            </p>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-5 md:px-7 py-3.5 border-t border-[var(--border)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <Button type="button" variant="secondary" size="sm" disabled={isSaving} onClick={requestClose}>
            Cancel
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSaving}
              onClick={() => void submitForm(true)}
            >
              Save as draft
            </Button>
            <Button
              type="button"
              variant="accent"
              size="sm"
              disabled={isSaving}
              onClick={() => void submitForm(false)}
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}
              {mode === 'edit' ? 'Save Changes' : 'Create Plan'}
            </Button>
          </div>
        </div>
      </div>

      {/* Dirty Close Confirmation */}
      {confirmCloseOpen && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-[12px] bg-[var(--bg-surface)] border border-[var(--border)] p-5 space-y-4 shadow-xl text-xs">
            <h3 className="text-sm font-semibold text-[var(--ink)]">Discard unsaved changes?</h3>
            <p className="text-[var(--ink-muted)]">
              You have unsaved changes to this plan. Are you sure you want to close?
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmCloseOpen(false)}>
                Keep Editing
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  setConfirmCloseOpen(false);
                  onClose();
                }}
              >
                Discard
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
