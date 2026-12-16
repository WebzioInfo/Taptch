import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MapPin,
  Briefcase,
  Package,
  Share2,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Save,
  Loader2,
  AlertCircle,
  Pencil,
  Check,
} from 'lucide-react';
import { ApiClient } from '../../services/api';
import { ImageUploadField } from '../../components/builder/ImageUploadField';
import {
  CompanyContactsTab,
  type CompanyContactDraft,
  type CompanyPersonDraft,
} from '../../components/company/CompanyContactsTab';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';
import {
  SOCIAL_PLATFORMS,
  buildSocialProfileUrl,
  extractSocialUsername,
  getSocialPlatform,
} from '../../modules/social/platforms';
import {
  extractApiFieldErrors,
  normalizeHttpUrl,
  normalizePhoneToE164,
  validateEmailAddress,
  validateFoundedYear,
  validateGstNumber,
  validateHexColor,
  validatePincode,
  type FieldErrorMap,
} from '../../lib/business-validation';

const WEEKDAYS = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
] as const;

type CompanyTab = 'brand' | 'info' | 'contacts' | 'branches' | 'ventures' | 'catalogue' | 'socials';

interface CompanyResponse {
  company: any | null;
  branches: any[];
  ventures: any[];
  catalogueItems: any[];
  contacts?: CompanyContactDraft[];
  people?: CompanyPersonDraft[];
}

const INPUT_CLASS =
  'min-h-[44px] bg-white rounded-xl px-3.5 text-[15px] text-[#202C3F] placeholder:text-[#94A3B8] border border-[#CBD5E1] hover:border-[#94A3B8] focus:border-[#202C3F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202C3F]/10 transition-colors';

const TEXTAREA_CLASS =
  'bg-white rounded-xl p-3.5 text-[15px] text-[#202C3F] placeholder:text-[#94A3B8] border border-[#CBD5E1] hover:border-[#94A3B8] focus:border-[#202C3F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202C3F]/10 transition-colors';

const SELECT_CLASS =
  'min-h-[44px] bg-white rounded-xl px-3 text-[15px] text-[#202C3F] border border-[#CBD5E1] hover:border-[#94A3B8] focus:border-[#202C3F] focus:outline-none focus:ring-2 focus:ring-[#202C3F]/10 transition-colors';

function resolveTabForFieldKey(rawKey: string): { tab: CompanyTab; label: string } | null {
  const key = rawKey.split('.')[0];
  if (['name', 'tagline', 'industry', 'logoUrl', 'coverUrl', 'brandColor'].includes(key)) {
    return { tab: 'brand', label: 'Brand & Theme' };
  }
  if (
    ['about', 'foundedYear', 'gstNumber', 'addressLine1', 'addressLine2', 'city', 'state', 'pincode', 'country', 'businessHours'].includes(key)
  ) {
    return { tab: 'info', label: 'Company Info' };
  }
  if (
    ['mainPhone', 'secondaryPhone', 'whatsapp', 'generalEmail', 'additionalEmails', 'website', 'contacts', 'people'].includes(key)
  ) {
    return { tab: 'contacts', label: 'Contacts & Departments' };
  }
  if (key === 'branches') return { tab: 'branches', label: 'Branches' };
  if (key === 'ventures') return { tab: 'ventures', label: 'Ventures' };
  if (key === 'catalogueItems') return { tab: 'catalogue', label: 'Products & Catalogue' };
  if (key === 'socialLinks') return { tab: 'socials', label: 'Company Socials' };
  return null;
}

export function CompanyPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<CompanyTab>('brand');

  const { data, isLoading, isError, error } = useQuery<CompanyResponse>({
    queryKey: ['company-details'],
    queryFn: () => ApiClient.get<CompanyResponse>('/api/v1/company'),
    staleTime: 0,
    refetchOnMount: 'always',
  });

  // Company core fields
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [industry, setIndustry] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [brandColor, setBrandColor] = useState('#111827');
  const [about, setAbout] = useState('');
  const [foundedYear, setFoundedYear] = useState('');
  const [mainPhone, setMainPhone] = useState('');
  const [secondaryPhone, setSecondaryPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [generalEmail, setGeneralEmail] = useState('');
  const [additionalEmails, setAdditionalEmails] = useState<string[]>([]);
  const [website, setWebsite] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [pincode, setPincode] = useState('');
  const [country, setCountry] = useState('India');
  const [gstNumber, setGstNumber] = useState('');
  const [businessHours, setBusinessHours] = useState<
    Array<{ day: string; closed: boolean; open?: string; close?: string }>
  >([]);
  const [socialLinks, setSocialLinks] = useState<Array<{ platform: string; url: string }>>([]);

  // Child collections (persisted together on Save via replace-by-id)
  const [branches, setBranches] = useState<any[]>([]);
  const [ventures, setVentures] = useState<any[]>([]);
  const [catalogueItems, setCatalogueItems] = useState<any[]>([]);
  const [contacts, setContacts] = useState<CompanyContactDraft[]>([]);
  const [people, setPeople] = useState<CompanyPersonDraft[]>([]);
  const [editingBranchIdx, setEditingBranchIdx] = useState<number | null>(null);
  const [editingVentureIdx, setEditingVentureIdx] = useState<number | null>(null);
  const [editingItemIdx, setEditingItemIdx] = useState<number | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrorMap>({});
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // New item draft forms
  const [newBranch, setNewBranch] = useState({
    name: '',
    address: '',
    city: '',
    phone: '',
    mapsUrl: '',
  });
  const [branchError, setBranchError] = useState<string | null>(null);
  const [newVenture, setNewVenture] = useState({
    name: '',
    role: '',
    logoUrl: '',
    description: '',
    websiteUrl: '',
  });
  const [ventureError, setVentureError] = useState<string | null>(null);
  const [newItem, setNewItem] = useState({
    title: '',
    type: 'product' as 'product' | 'service',
    price: '',
    description: '',
    imageUrl: '',
    actionUrl: '',
  });
  const [itemError, setItemError] = useState<string | null>(null);

  const hydrateFromServer = (res: CompanyResponse) => {
    const c = res.company;
    if (c) {
      setName(c.name || '');
      setTagline(c.tagline || '');
      setIndustry(c.industry || '');
      setLogoUrl(c.logoUrl || '');
      setCoverUrl(c.coverUrl || '');
      setBrandColor(c.brandColor || '#111827');
      setAbout(c.about || '');
      setFoundedYear(c.foundedYear ? String(c.foundedYear) : '');
      setMainPhone(c.mainPhone || '');
      setSecondaryPhone(c.secondaryPhone || '');
      setWhatsapp(c.whatsapp || '');
      setGeneralEmail(c.generalEmail || '');
      setAdditionalEmails(Array.isArray(c.additionalEmails) ? c.additionalEmails : []);
      setWebsite(c.website || '');
      setAddressLine1(c.addressLine1 || '');
      setAddressLine2(c.addressLine2 || '');
      setCity(c.city || '');
      setStateVal(c.state || '');
      setPincode(c.pincode || '');
      setCountry(c.country || 'India');
      setGstNumber(c.gstNumber || '');
      setBusinessHours(Array.isArray(c.businessHours) ? c.businessHours : []);
      setSocialLinks(
        Array.isArray(c.socialLinks)
          ? c.socialLinks.map((item: { platform?: string; url?: string }) => {
            const platform = item?.platform || 'linkedin';
            return {
              platform,
              url: extractSocialUsername(platform, item?.url || ''),
            };
          })
          : [],
      );
    }
    setBranches(Array.isArray(res.branches) ? res.branches : []);
    setVentures(Array.isArray(res.ventures) ? res.ventures : []);
    setCatalogueItems(Array.isArray(res.catalogueItems) ? res.catalogueItems : []);
    setContacts(Array.isArray(res.contacts) ? res.contacts : []);
    setPeople(Array.isArray(res.people) ? res.people : []);
    setHasUnsavedChanges(false);
  };

  useEffect(() => {
    if (data) {
      hydrateFromServer(data);
    }
  }, [data]);

  const markDirty = () => {
    setHasUnsavedChanges(true);
    setStatusBanner(null);
  };

  const saveCompanyMutation = useMutation({
    mutationFn: async () => {
      const errs: FieldErrorMap = {};
      if (!name.trim() || name.trim().length < 2) {
        errs.name = 'Company name is required (2–128 characters).';
      }
      if (tagline.trim().length > 100) errs.tagline = 'Tagline must be at most 100 characters.';
      if (about.trim().length > 1000) errs.about = 'About must be at most 1000 characters.';

      const colorErr = validateHexColor(brandColor);
      if (colorErr) errs.brandColor = colorErr;

      const yearErr = validateFoundedYear(foundedYear);
      if (yearErr) errs.foundedYear = yearErr;

      const phoneRes = normalizePhoneToE164(mainPhone);
      if (!phoneRes.ok) errs.mainPhone = phoneRes.message;

      const secondaryPhoneRes = normalizePhoneToE164(secondaryPhone);
      if (!secondaryPhoneRes.ok) errs.secondaryPhone = secondaryPhoneRes.message;

      const whatsappRes = normalizePhoneToE164(whatsapp);
      if (!whatsappRes.ok) errs.whatsapp = whatsappRes.message;

      const emailRes = validateEmailAddress(generalEmail);
      if (!emailRes.ok) errs.generalEmail = emailRes.message;

      const webRes = normalizeHttpUrl(website);
      if (!webRes.ok) errs.website = webRes.message;

      const pinErr = validatePincode(pincode);
      if (pinErr) errs.pincode = pinErr;

      const gstErr = validateGstNumber(gstNumber);
      if (gstErr) errs.gstNumber = gstErr;

      branches.forEach((b, idx) => {
        if (b?.phone && String(b.phone).trim()) {
          const bPhone = normalizePhoneToE164(String(b.phone));
          if (!bPhone.ok) {
            errs[`branches.${idx}.phone`] = bPhone.message;
          }
        }
        if (b?.mapsUrl && String(b.mapsUrl).trim()) {
          const bMaps = normalizeHttpUrl(String(b.mapsUrl));
          if (!bMaps.ok) {
            errs[`branches.${idx}.mapsUrl`] = bMaps.message;
          }
        }
      });

      if (Object.keys(errs).length > 0) {
        setFieldErrors(errs);
        const firstKey = Object.keys(errs)[0];
        const validationError = new Error(Object.values(errs)[0]);
        (validationError as any).fieldKey = firstKey;
        throw validationError;
      }

      const res = await ApiClient.put<CompanyResponse>('/api/v1/company', {
        name: name.trim(),
        tagline: tagline.trim() || null,
        industry: industry.trim() || null,
        logoUrl: logoUrl.trim() || null,
        coverUrl: coverUrl.trim() || null,
        brandColor: brandColor.trim() || null,
        about: about.trim() || null,
        foundedYear: foundedYear.trim() ? Number(foundedYear.trim()) : null,
        mainPhone: phoneRes.ok ? phoneRes.value : null,
        secondaryPhone: secondaryPhoneRes.ok ? secondaryPhoneRes.value : null,
        whatsapp: whatsappRes.ok ? whatsappRes.value : null,
        generalEmail: emailRes.ok ? emailRes.value : null,
        additionalEmails: additionalEmails.map((e) => e.trim()).filter(Boolean),
        website: webRes.ok ? webRes.value : null,
        addressLine1: addressLine1.trim() || null,
        addressLine2: addressLine2.trim() || null,
        city: city.trim() || null,
        state: stateVal.trim() || null,
        pincode: pincode.trim() || null,
        country: country.trim() || 'India',
        gstNumber: gstNumber.trim().toUpperCase() || null,
        businessHours,
        socialLinks: socialLinks
          .map((item) => {
            const username = extractSocialUsername(item.platform, item.url);
            if (!username) return null;
            const built = buildSocialProfileUrl(item.platform, username);
            if (built) {
              return { platform: item.platform, url: built.url };
            }
            const cfg = getSocialPlatform(item.platform);
            return {
              platform: item.platform,
              url: cfg ? `${cfg.urlPrefix}${encodeURIComponent(username)}${cfg.urlSuffix}` : username,
            };
          })
          .filter((item): item is { platform: string; url: string } => Boolean(item)),
        branches: branches.map((b) => ({
          id: b.id,
          name: b.name,
          address: b.address || null,
          city: b.city || null,
          phone: b.phone || null,
          mapsUrl: b.mapsUrl || null,
        })),
        ventures: ventures.map((v) => ({
          id: v.id,
          name: v.name,
          role: v.role || null,
          logoUrl: v.logoUrl || null,
          description: v.description || null,
          websiteUrl: v.websiteUrl || null,
        })),
        catalogueItems: catalogueItems.map((c) => ({
          id: c.id,
          title: c.title,
          type: c.type || 'product',
          price:
            c.price !== null && c.price !== undefined && String(c.price).trim() !== ''
              ? String(c.price).trim()
              : null,
          currency: c.currency || 'INR',
          description: c.description || null,
          imageUrl: c.imageUrl || null,
          actionUrl: c.actionUrl || null,
          actionLabel: c.actionLabel || 'Enquire',
        })),
        contacts: contacts.map((c) => ({
          id: c.id,
          type: c.type || 'department',
          label: c.label.trim(),
          phone: c.phone.trim(),
          email: c.email?.trim() || null,
          isWhatsapp: Boolean(c.isWhatsapp),
          isPublic: c.isPublic !== false,
        })),
        people: people.map((p) => ({
          id: p.id,
          position: p.position.trim(),
          name: p.name.trim(),
          phone: p.phone?.trim() || null,
          email: p.email?.trim() || null,
          photoUrl: p.photoUrl?.trim() || null,
          isPublic: p.isPublic !== false,
        })),
      });

      if (!res?.company?.id) {
        throw new Error('Server did not return the saved company record.');
      }
      return res;
    },
    onSuccess: (res) => {
      setFieldErrors({});
      setEditingBranchIdx(null);
      setEditingVentureIdx(null);
      setEditingItemIdx(null);
      hydrateFromServer(res);
      queryClient.setQueryData(['company-details'], res);
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
      setStatusBanner({
        type: 'success',
        text: 'Saved. All company details and collections have been persisted.',
      });
    },
    onError: (err: any) => {
      const apiErrs = extractApiFieldErrors(err);
      if (Object.keys(apiErrs).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...apiErrs }));
      }
      const firstKey =
        (err as any)?.fieldKey || Object.keys(apiErrs)[0] || '';
      const tabMatch = resolveTabForFieldKey(firstKey);
      const parts = firstKey.split('.');
      const itemIdx =
        parts.length >= 2 && /^\d+$/.test(parts[1]) ? Number(parts[1]) : null;
      const subField = parts.length >= 3 ? parts[2] : parts[0];

      if (tabMatch) {
        setActiveTab(tabMatch.tab);
        let contextLabel = tabMatch.label;
        if (tabMatch.tab === 'branches' && itemIdx !== null) {
          setEditingBranchIdx(itemIdx);
          const bName = branches[itemIdx]?.name;
          contextLabel = `${tabMatch.label} → Branch #${itemIdx + 1}${bName ? ` (${bName})` : ''}${subField ? ` → ${subField}` : ''}`;
        } else if (tabMatch.tab === 'ventures' && itemIdx !== null) {
          setEditingVentureIdx(itemIdx);
          const vName = ventures[itemIdx]?.name;
          contextLabel = `${tabMatch.label} → Venture #${itemIdx + 1}${vName ? ` (${vName})` : ''}${subField ? ` → ${subField}` : ''}`;
        } else if (tabMatch.tab === 'catalogue' && itemIdx !== null) {
          setEditingItemIdx(itemIdx);
          const cTitle = catalogueItems[itemIdx]?.title;
          contextLabel = `${tabMatch.label} → Item #${itemIdx + 1}${cTitle ? ` (${cTitle})` : ''}${subField ? ` → ${subField}` : ''}`;
        } else if (subField) {
          contextLabel = `${tabMatch.label} → ${subField}`;
        }
        setStatusBanner({
          type: 'error',
          text: `${contextLabel}: ${err?.message || 'Please fix the highlighted field.'}`,
        });
      } else {
        setStatusBanner({
          type: 'error',
          text: err?.message || 'Failed to save company profile.',
        });
      }
    },
  });

  const handleAddBranchLocal = () => {
    const cleanName = newBranch.name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setBranchError('Branch name is required (2–80 characters).');
      return;
    }
    if (newBranch.phone.trim()) {
      const phoneCheck = normalizePhoneToE164(newBranch.phone);
      if (!phoneCheck.ok) {
        setBranchError(phoneCheck.message);
        return;
      }
    }
    if (branches.length >= 20) {
      setBranchError('Maximum 20 branches allowed.');
      return;
    }
    setBranchError(null);
    setBranches((prev) => [...prev, { ...newBranch, name: cleanName }]);
    setNewBranch({ name: '', address: '', city: '', phone: '', mapsUrl: '' });
    markDirty();
  };

  const handleAddVentureLocal = () => {
    const cleanName = newVenture.name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setVentureError('Venture name is required (2–80 characters).');
      return;
    }
    if (ventures.length >= 20) {
      setVentureError('Maximum 20 ventures allowed.');
      return;
    }
    setVentureError(null);
    setVentures((prev) => [...prev, { ...newVenture, name: cleanName }]);
    setNewVenture({ name: '', role: '', logoUrl: '', description: '', websiteUrl: '' });
    markDirty();
  };

  const handleAddCatalogueLocal = () => {
    const cleanTitle = newItem.title.trim();
    if (cleanTitle.length < 2 || cleanTitle.length > 80) {
      setItemError('Item title is required (2–80 characters).');
      return;
    }
    if (catalogueItems.length >= 100) {
      setItemError('Maximum 100 catalogue items allowed.');
      return;
    }
    setItemError(null);
    setCatalogueItems((prev) => [
      ...prev,
      {
        ...newItem,
        title: cleanTitle,
        price: newItem.price.trim() || null,
      },
    ]);
    setNewItem({ title: '', type: 'product', price: '', description: '', imageUrl: '', actionUrl: '' });
    markDirty();
  };

  const moveOrder = (
    items: any[],
    setItems: React.Dispatch<React.SetStateAction<any[]>>,
    idx: number,
    dir: -1 | 1,
  ) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setItems(copy);
    markDirty();
  };

  if (isLoading) {
    return (
      <div
        className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10 space-y-8"
        data-testid="company-loading-skeleton"
      >
        <div className="space-y-2">
          <div className="h-8 w-40 rounded bg-[#f3f3f5] animate-pulse" />
          <div className="h-4 w-56 rounded bg-[#f7f7f8] animate-pulse" />
        </div>
        <div className="flex gap-4 border-b border-[#e4e4e7] pb-3 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-5 w-24 rounded bg-[#f3f3f5] animate-pulse shrink-0" />
          ))}
        </div>
        <div className="space-y-5 max-w-2xl">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-[#f3f3f5] animate-pulse shrink-0" />
            <div className="h-11 w-32 rounded-lg bg-[#f3f3f5] animate-pulse" />
          </div>
          <div className="h-11 w-full rounded-lg bg-[#f3f3f5] animate-pulse" />
          <div className="h-24 w-full rounded-lg bg-[#f3f3f5] animate-pulse" />
          <div className="grid grid-cols-2 gap-4">
            <div className="h-11 rounded-lg bg-[#f3f3f5] animate-pulse" />
            <div className="h-11 rounded-lg bg-[#f3f3f5] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10">
        <div className="rounded-xl bg-[#FEF2F2] p-4 text-sm text-[#DC2626] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{(error as any)?.message || 'Failed to load company profile.'}</span>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: CompanyTab; label: string; count?: string }> = [
    { id: 'brand', label: 'Brand & Theme' },
    { id: 'info', label: 'Company Info' },
    { id: 'contacts', label: 'Contacts & Departments', count: `${contacts.length}` },
    { id: 'branches', label: 'Branches', count: `${branches.length}/20` },
    { id: 'ventures', label: 'Ventures', count: `${ventures.length}/20` },
    { id: 'catalogue', label: 'Products & Catalogue', count: `${catalogueItems.length}/100` },
    { id: 'socials', label: 'Company Socials', count: `${socialLinks.length}/12` },
  ];

  const currentTabIndex = tabs.findIndex((t) => t.id === activeTab);
  const nextTab =
    currentTabIndex >= 0 && currentTabIndex < tabs.length - 1 ? tabs[currentTabIndex + 1] : null;

  const handleSaveAndContinue = async () => {
    try {
      await saveCompanyMutation.mutateAsync();
      if (nextTab) {
        setActiveTab(nextTab.id);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      // Validation and API errors are surfaced by saveCompanyMutation.onError
    }
  };

  const statusIndicator = saveCompanyMutation.isPending ? (
    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#5A5D65]">
      <Loader2 className="w-3.5 h-3.5 animate-spin" />
      <span>Saving...</span>
    </span>
  ) : statusBanner?.type === 'error' ? (
    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#DC2626]">
      <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
      <span>Save failed</span>
    </span>
  ) : hasUnsavedChanges ? (
    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#B45309]">
      <span className="w-2 h-2 rounded-full bg-[#B45309]" />
      <span>Unsaved changes</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#15803D]">
      <span className="w-2 h-2 rounded-full bg-[#15803D]" />
      <span>Saved</span>
    </span>
  );

  return (
    <div className="w-full max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12 py-6 sm:py-10 pb-28 md:pb-16">
      {/* Header matching Stitch S1 + DashboardPage */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-[#202C3F] leading-tight">
            Company Profile
          </h1>
          <p className="text-sm text-[#5A5D65] mt-1">
            Set once. Every employee profile uses this.
          </p>
        </div>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          {statusIndicator}
          {nextTab ? (
            <Button
              type="button"
              onClick={handleSaveAndContinue}
              disabled={saveCompanyMutation.isPending}
              className="min-h-[44px] px-5 rounded-lg bg-[#0B0B0C] text-white text-[14px] font-semibold hover:bg-[#151E2C] gap-2 cursor-pointer"
            >
              {saveCompanyMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{saveCompanyMutation.isPending ? 'Saving...' : 'Save & Continue'}</span>
              {!saveCompanyMutation.isPending && <ArrowRight className="w-4 h-4" />}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => saveCompanyMutation.mutate()}
              disabled={saveCompanyMutation.isPending}
              className="min-h-[44px] px-5 rounded-lg bg-[#0B0B0C] text-white text-[14px] font-semibold hover:bg-[#151E2C] gap-2 cursor-pointer"
            >
              {saveCompanyMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{saveCompanyMutation.isPending ? 'Saving...' : 'Save Company Details'}</span>
            </Button>
          )}
        </div>
      </header>

      {statusBanner && (
        <div
          role="status"
          className={`mt-5 rounded-xl px-4 py-3 text-[13px] font-medium flex items-center gap-2 ${statusBanner.type === 'success'
            ? 'bg-[#ECFDF5] text-[#15803D]'
            : 'bg-[#FEF2F2] text-[#DC2626]'
            }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* 6 Scrollable Tabs */}
      <nav
        aria-label="Company profile sections"
        className="mt-7 flex items-center gap-1 overflow-x-auto overflow-y-hidden border-b border-[#DCE2EA] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const isBlocked = !isActive && hasUnsavedChanges;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (isBlocked) {
                  setStatusBanner({
                    type: 'error',
                    text: nextTab
                      ? 'You have unsaved changes. Click "Save & Continue" to save before switching tabs.'
                      : 'You have unsaved changes. Click "Save Company Details" to save before switching tabs.',
                  });
                  return;
                }
                setActiveTab(tab.id);
              }}
              className={`min-h-[44px] px-3 lg:px-3.5 flex items-center gap-1.5 text-[13px] whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'font-semibold text-[#202C3F] border-[#202C3F] cursor-pointer'
                  : isBlocked
                    ? 'font-medium text-[#94A3B8] border-transparent cursor-not-allowed'
                    : 'font-medium text-[#5A5D65] border-transparent hover:text-[#202C3F] cursor-pointer'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count && (
                <span className="text-[12px] text-[#5A5D65] tabular-nums">{tab.count}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: BRAND & THEME */}
      {activeTab === 'brand' && (
        <div className="mt-8 max-w-3xl space-y-8">
          <section className="space-y-2">
            <Label htmlFor="cmp-name" className="text-[13px] font-medium text-[#0B0B0C]">
              Company Name *
            </Label>
            <Input
              id="cmp-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                markDirty();
              }}
              placeholder="e.g. Your Company"
              className={INPUT_CLASS}
            />
            {fieldErrors.name && <p className="text-xs text-[#DC2626]">{fieldErrors.name}</p>}
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="cmp-tagline" className="text-[13px] font-medium text-[#0B0B0C]">
                  Tagline
                </Label>
                <span className="text-[12px] text-[#5A5D65]">{tagline.length} / 100</span>
              </div>
              <Input
                id="cmp-tagline"
                value={tagline}
                onChange={(e) => {
                  setTagline(e.target.value);
                  markDirty();
                }}
                maxLength={100}
                className={INPUT_CLASS}
              />
              {fieldErrors.tagline && <p className="text-xs text-[#DC2626]">{fieldErrors.tagline}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="cmp-industry" className="text-[13px] font-medium text-[#0B0B0C]">
                Industry
              </Label>
              <Input
                id="cmp-industry"
                value={industry}
                onChange={(e) => {
                  setIndustry(e.target.value);
                  markDirty();
                }}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <section className="space-y-3">
            <Label htmlFor="cmp-brand-color" className="text-[15px] font-semibold text-[#0B0B0C]">
              Brand colour (#RRGGBB)
            </Label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                aria-label="Brand swatch"
                value={/^#[0-9A-Fa-f]{6}$/.test(brandColor) ? brandColor : '#111827'}
                onChange={(e) => {
                  setBrandColor(e.target.value);
                  markDirty();
                }}
                className="w-11 h-11 rounded-lg cursor-pointer border-0 bg-transparent p-0"
              />
              <Input
                id="cmp-brand-color"
                value={brandColor}
                onChange={(e) => {
                  setBrandColor(e.target.value);
                  markDirty();
                }}
                className={`w-40 font-mono ${INPUT_CLASS}`}
              />
            </div>
            {fieldErrors.brandColor && (
              <p className="text-xs text-[#DC2626]">{fieldErrors.brandColor}</p>
            )}
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <ImageUploadField
                label="Company Logo"
                value={logoUrl}
                onChange={(url) => {
                  setLogoUrl(url);
                  markDirty();
                }}
                category="logo"
              />
              {fieldErrors.logoUrl && (
                <p className="text-xs text-[#DC2626] mt-1">{fieldErrors.logoUrl}</p>
              )}
            </div>
            <div>
              <ImageUploadField
                label="Cover Image"
                value={coverUrl}
                onChange={(url) => {
                  setCoverUrl(url);
                  markDirty();
                }}
                category="cover"
              />
              {fieldErrors.coverUrl && (
                <p className="text-xs text-[#DC2626] mt-1">{fieldErrors.coverUrl}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COMPANY INFO */}
      {activeTab === 'info' && (
        <div className="mt-8 max-w-3xl space-y-8">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="cmp-about" className="text-[13px] font-medium text-[#0B0B0C]">
                About
              </Label>
              <span className="text-[12px] text-[#5A5D65]">{about.length} / 1000</span>
            </div>
            <Textarea
              id="cmp-about"
              rows={4}
              value={about}
              onChange={(e) => {
                setAbout(e.target.value);
                markDirty();
              }}
              maxLength={1000}
              className={TEXTAREA_CLASS}
            />
            {fieldErrors.about && <p className="text-xs text-[#DC2626]">{fieldErrors.about}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <Label htmlFor="cmp-founded" className="text-[13px] font-medium text-[#0B0B0C]">
                Founded Year
              </Label>
              <Input
                id="cmp-founded"
                type="number"
                value={foundedYear}
                onChange={(e) => {
                  setFoundedYear(e.target.value);
                  markDirty();
                }}
                className={INPUT_CLASS}
              />
              {fieldErrors.foundedYear && (
                <p className="text-xs text-[#DC2626]">{fieldErrors.foundedYear}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-gst" className="text-[13px] font-medium text-[#0B0B0C]">
                GST Number (optional)
              </Label>
              <Input
                id="cmp-gst"
                value={gstNumber}
                onChange={(e) => {
                  setGstNumber(e.target.value.toUpperCase());
                  markDirty();
                }}
                maxLength={15}
                className={`font-mono ${INPUT_CLASS}`}
              />
              {fieldErrors.gstNumber && (
                <p className="text-xs text-[#DC2626]">{fieldErrors.gstNumber}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-phone" className="text-[13px] font-medium text-[#0B0B0C]">
                Main Phone
              </Label>
              <Input
                id="cmp-phone"
                value={mainPhone}
                onChange={(e) => {
                  setMainPhone(e.target.value);
                  markDirty();
                }}
                className={INPUT_CLASS}
              />
              {fieldErrors.mainPhone && (
                <p className="text-xs text-[#DC2626]">{fieldErrors.mainPhone}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-email" className="text-[13px] font-medium text-[#0B0B0C]">
                General Email
              </Label>
              <Input
                id="cmp-email"
                type="email"
                value={generalEmail}
                onChange={(e) => {
                  setGeneralEmail(e.target.value);
                  markDirty();
                }}
                className={INPUT_CLASS}
              />
              {fieldErrors.generalEmail && (
                <p className="text-xs text-[#DC2626]">{fieldErrors.generalEmail}</p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cmp-website" className="text-[13px] font-medium text-[#0B0B0C]">
                Website
              </Label>
              <Input
                id="cmp-website"
                value={website}
                onChange={(e) => {
                  setWebsite(e.target.value);
                  markDirty();
                }}
                className={INPUT_CLASS}
              />
              {fieldErrors.website && (
                <p className="text-xs text-[#DC2626]">{fieldErrors.website}</p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cmp-addr1" className="text-[13px] font-medium text-[#0B0B0C]">
                Address Line 1
              </Label>
              <Input
                id="cmp-addr1"
                value={addressLine1}
                onChange={(e) => {
                  setAddressLine1(e.target.value);
                  markDirty();
                }}
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cmp-addr2" className="text-[13px] font-medium text-[#0B0B0C]">
                Address Line 2
              </Label>
              <Input
                id="cmp-addr2"
                value={addressLine2}
                onChange={(e) => {
                  setAddressLine2(e.target.value);
                  markDirty();
                }}
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-city" className="text-[13px] font-medium text-[#0B0B0C]">
                City
              </Label>
              <Input
                id="cmp-city"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  markDirty();
                }}
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-state" className="text-[13px] font-medium text-[#0B0B0C]">
                State
              </Label>
              <Input
                id="cmp-state"
                value={stateVal}
                onChange={(e) => {
                  setStateVal(e.target.value);
                  markDirty();
                }}
                className={INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-pincode" className="text-[13px] font-medium text-[#0B0B0C]">
                Pincode (6 digits)
              </Label>
              <Input
                id="cmp-pincode"
                value={pincode}
                onChange={(e) => {
                  setPincode(e.target.value);
                  markDirty();
                }}
                maxLength={6}
                className={INPUT_CLASS}
              />
              {fieldErrors.pincode && (
                <p className="text-xs text-[#DC2626]">{fieldErrors.pincode}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cmp-country" className="text-[13px] font-medium text-[#0B0B0C]">
                Country
              </Label>
              <Input
                id="cmp-country"
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  markDirty();
                }}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#e4e4e7] space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-[15px] font-semibold text-[#0B0B0C]">
                Business Hours (optional per weekday)
              </Label>
              {businessHours.length === 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setBusinessHours(
                      WEEKDAYS.map((d) => ({
                        day: d.key,
                        closed: d.key === 'sun',
                        open: '09:00',
                        close: '18:00',
                      })),
                    );
                    markDirty();
                  }}
                  className="min-h-[44px] rounded-lg cursor-pointer"
                >
                  Add Business Hours
                </Button>
              )}
            </div>
            {businessHours.length > 0 && (
              <div className="space-y-2.5">
                {businessHours.map((h, idx) => {
                  const dayMeta = WEEKDAYS.find((d) => d.key === h.day);
                  return (
                    <div key={h.day} className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-center text-sm">
                      <span className="font-medium text-[#0B0B0C]">{dayMeta?.label || h.day}</span>
                      <label className="flex items-center gap-2 min-h-[44px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={h.closed}
                          onChange={(e) => {
                            const next = [...businessHours];
                            next[idx] = { ...h, closed: e.target.checked };
                            setBusinessHours(next);
                            markDirty();
                          }}
                        />
                        <span>Closed</span>
                      </label>
                      <Input
                        type="time"
                        disabled={h.closed}
                        value={h.open || ''}
                        onChange={(e) => {
                          const next = [...businessHours];
                          next[idx] = { ...h, open: e.target.value };
                          setBusinessHours(next);
                          markDirty();
                        }}
                        className={INPUT_CLASS}
                      />
                      <Input
                        type="time"
                        disabled={h.closed}
                        value={h.close || ''}
                        onChange={(e) => {
                          const next = [...businessHours];
                          next[idx] = { ...h, close: e.target.value };
                          setBusinessHours(next);
                          markDirty();
                        }}
                        className={INPUT_CLASS}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BRANCHES */}
      {activeTab === 'branches' && (
        <div className="mt-8 max-w-3xl space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[#0B0B0C]">
              Branches ({branches.length}/20)
            </h2>
          </div>

          {branches.length === 0 ? (
            <div className="bg-[#f7f7f8] rounded-2xl px-6 py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-white mx-auto flex items-center justify-center text-[#5A5D65]">
                <MapPin className="w-5 h-5" />
              </div>
              <p className="text-[16px] font-semibold text-[#0B0B0C]">No branches added yet</p>
              <p className="text-[14px] text-[#5A5D65] max-w-xs mx-auto">
                Add your office or store locations so every employee profile can show them.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#e4e4e7]">
              {branches.map((b: any, idx: number) => (
                <div key={b.id || `new-br-${idx}`} className="py-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-[15px] text-[#0B0B0C]">{b.name}</div>
                      <div className="text-[13px] text-[#5A5D65] truncate">
                        {[b.address, b.city, b.phone].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        onClick={() => setEditingBranchIdx(editingBranchIdx === idx ? null : idx)}
                        aria-label={editingBranchIdx === idx ? 'Close branch editor' : 'Edit branch'}
                      >
                        {editingBranchIdx === idx ? <Check className="w-4 h-4 text-[#15803D]" /> : <Pencil className="w-4 h-4" />}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        disabled={idx === 0}
                        onClick={() => {
                          setEditingBranchIdx(null);
                          moveOrder(branches, setBranches, idx, -1);
                        }}
                        aria-label="Move branch up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        disabled={idx === branches.length - 1}
                        onClick={() => {
                          setEditingBranchIdx(null);
                          moveOrder(branches, setBranches, idx, 1);
                        }}
                        aria-label="Move branch down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        onClick={() => {
                          setEditingBranchIdx(null);
                          setBranches(branches.filter((_, i) => i !== idx));
                          markDirty();
                        }}
                        aria-label="Remove branch"
                      >
                        <Trash2 className="w-4 h-4 text-[#DC2626]" />
                      </Button>
                    </div>
                  </div>
                  {editingBranchIdx === idx && (
                    <div className="p-4 rounded-xl bg-[#f7f7f8] border border-[#e4e4e7] grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        placeholder="Branch Name *"
                        value={b.name || ''}
                        onChange={(e) => {
                          const next = [...branches];
                          next[idx] = { ...b, name: e.target.value };
                          setBranches(next);
                          markDirty();
                        }}
                        className={INPUT_CLASS}
                      />
                      <Input
                        placeholder="City"
                        value={b.city || ''}
                        onChange={(e) => {
                          const next = [...branches];
                          next[idx] = { ...b, city: e.target.value };
                          setBranches(next);
                          markDirty();
                        }}
                        className={INPUT_CLASS}
                      />
                      <Input
                        placeholder="Address (max 200)"
                        value={b.address || ''}
                        maxLength={200}
                        onChange={(e) => {
                          const next = [...branches];
                          next[idx] = { ...b, address: e.target.value };
                          setBranches(next);
                          markDirty();
                        }}
                        className={INPUT_CLASS}
                      />
                      <div>
                        <Input
                          placeholder="Phone"
                          value={b.phone || ''}
                          onChange={(e) => {
                            const next = [...branches];
                            next[idx] = { ...b, phone: e.target.value };
                            setBranches(next);
                            if (fieldErrors[`branches.${idx}.phone`]) {
                              setFieldErrors((prev) => {
                                const copy = { ...prev };
                                delete copy[`branches.${idx}.phone`];
                                return copy;
                              });
                            }
                            markDirty();
                          }}
                          className={`${INPUT_CLASS} ${
                            fieldErrors[`branches.${idx}.phone`] ? 'border-[#DC2626] focus:border-[#DC2626]' : ''
                          }`}
                        />
                        {fieldErrors[`branches.${idx}.phone`] && (
                          <p className="mt-1 text-xs text-[#DC2626]">
                            {fieldErrors[`branches.${idx}.phone`]}
                          </p>
                        )}
                      </div>
                      <Input
                        placeholder="Google Maps Link"
                        value={b.mapsUrl || ''}
                        onChange={(e) => {
                          const next = [...branches];
                          next[idx] = { ...b, mapsUrl: e.target.value };
                          setBranches(next);
                          markDirty();
                        }}
                        className={`sm:col-span-2 ${INPUT_CLASS}`}
                      />
                      <div className="sm:col-span-2 flex justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setEditingBranchIdx(null)}
                          className="min-h-[40px] px-4 rounded-lg bg-white text-[#202C3F] cursor-pointer"
                        >
                          Done
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-[#e4e4e7] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              placeholder="Branch Name *"
              value={newBranch.name}
              onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })}
              className={INPUT_CLASS}
            />
            <Input
              placeholder="City"
              value={newBranch.city}
              onChange={(e) => setNewBranch({ ...newBranch, city: e.target.value })}
              className={INPUT_CLASS}
            />
            <Input
              placeholder="Address (max 200)"
              value={newBranch.address}
              onChange={(e) => setNewBranch({ ...newBranch, address: e.target.value })}
              className={INPUT_CLASS}
            />
            <Input
              placeholder="Phone"
              value={newBranch.phone}
              onChange={(e) => setNewBranch({ ...newBranch, phone: e.target.value })}
              className={INPUT_CLASS}
            />
            <Input
              placeholder="Google Maps Link"
              className={`sm:col-span-2 ${INPUT_CLASS}`}
              value={newBranch.mapsUrl}
              onChange={(e) => setNewBranch({ ...newBranch, mapsUrl: e.target.value })}
            />
            {branchError && <p className="text-xs text-[#DC2626] sm:col-span-2">{branchError}</p>}
            <Button
              type="button"
              disabled={branches.length >= 20}
              onClick={handleAddBranchLocal}
              className="sm:col-span-2 min-h-[44px] rounded-lg bg-[#0B0B0C] text-white hover:bg-[#151E2C] cursor-pointer"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Add Branch
            </Button>
          </div>
        </div>
      )}

      {/* TAB 4: VENTURES */}
      {activeTab === 'ventures' && (
        <div className="mt-8 max-w-3xl space-y-6">
          <h2 className="text-[16px] font-semibold text-[#0B0B0C]">
            Ventures ({ventures.length}/20)
          </h2>

          {ventures.length === 0 ? (
            <div className="bg-[#f7f7f8] rounded-2xl px-6 py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-white mx-auto flex items-center justify-center text-[#5A5D65]">
                <Briefcase className="w-5 h-5" />
              </div>
              <p className="text-[16px] font-semibold text-[#0B0B0C]">No ventures added yet</p>
              <p className="text-[14px] text-[#5A5D65] max-w-xs mx-auto">
                Add sister brands or partner companies to display on employee cards.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#e4e4e7]">
              {ventures.map((v: any, idx: number) => (
                <div key={v.id || `new-v-${idx}`} className="py-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-[15px] text-[#0B0B0C]">{v.name}</div>
                      <div className="text-[13px] text-[#5A5D65] truncate">
                        {[v.role, v.websiteUrl].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        onClick={() => setEditingVentureIdx(editingVentureIdx === idx ? null : idx)}
                        aria-label={editingVentureIdx === idx ? 'Close venture editor' : 'Edit venture'}
                      >
                        {editingVentureIdx === idx ? <Check className="w-4 h-4 text-[#15803D]" /> : <Pencil className="w-4 h-4" />}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        disabled={idx === 0}
                        onClick={() => {
                          setEditingVentureIdx(null);
                          moveOrder(ventures, setVentures, idx, -1);
                        }}
                        aria-label="Move venture up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        disabled={idx === ventures.length - 1}
                        onClick={() => {
                          setEditingVentureIdx(null);
                          moveOrder(ventures, setVentures, idx, 1);
                        }}
                        aria-label="Move venture down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        onClick={() => {
                          setEditingVentureIdx(null);
                          setVentures(ventures.filter((_, i) => i !== idx));
                          markDirty();
                        }}
                        aria-label="Remove venture"
                      >
                        <Trash2 className="w-4 h-4 text-[#DC2626]" />
                      </Button>
                    </div>
                  </div>
                  {editingVentureIdx === idx && (
                    <div className="p-4 rounded-xl bg-[#f7f7f8] border border-[#e4e4e7] grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        placeholder="Venture Name *"
                        value={v.name || ''}
                        onChange={(e) => {
                          const next = [...ventures];
                          next[idx] = { ...v, name: e.target.value };
                          setVentures(next);
                          markDirty();
                        }}
                        className={INPUT_CLASS}
                      />
                      <Input
                        placeholder="Role"
                        value={v.role || ''}
                        onChange={(e) => {
                          const next = [...ventures];
                          next[idx] = { ...v, role: e.target.value };
                          setVentures(next);
                          markDirty();
                        }}
                        className={INPUT_CLASS}
                      />
                      <Input
                        placeholder="Website URL"
                        value={v.websiteUrl || ''}
                        onChange={(e) => {
                          const next = [...ventures];
                          next[idx] = { ...v, websiteUrl: e.target.value };
                          setVentures(next);
                          markDirty();
                        }}
                        className={`sm:col-span-2 ${INPUT_CLASS}`}
                      />
                      <Textarea
                        placeholder="Description"
                        value={v.description || ''}
                        onChange={(e) => {
                          const next = [...ventures];
                          next[idx] = { ...v, description: e.target.value };
                          setVentures(next);
                          markDirty();
                        }}
                        className={`sm:col-span-2 ${TEXTAREA_CLASS}`}
                      />
                      <div className="sm:col-span-2">
                        <ImageUploadField
                          label="Venture Logo"
                          value={v.logoUrl || ''}
                          onChange={(url) => {
                            const next = [...ventures];
                            next[idx] = { ...v, logoUrl: url };
                            setVentures(next);
                            markDirty();
                          }}
                          category="logo"
                        />
                      </div>
                      <div className="sm:col-span-2 flex justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setEditingVentureIdx(null)}
                          className="min-h-[40px] px-4 rounded-lg bg-white text-[#202C3F] cursor-pointer"
                        >
                          Done
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-[#e4e4e7] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              placeholder="Venture Name *"
              value={newVenture.name}
              onChange={(e) => setNewVenture({ ...newVenture, name: e.target.value })}
              className={INPUT_CLASS}
            />
            <Input
              placeholder="Role"
              value={newVenture.role}
              onChange={(e) => setNewVenture({ ...newVenture, role: e.target.value })}
              className={INPUT_CLASS}
            />
            <Input
              placeholder="Website URL"
              className={`sm:col-span-2 ${INPUT_CLASS}`}
              value={newVenture.websiteUrl}
              onChange={(e) => setNewVenture({ ...newVenture, websiteUrl: e.target.value })}
            />
            <Textarea
              placeholder="Description"
              className={`sm:col-span-2 ${TEXTAREA_CLASS}`}
              value={newVenture.description}
              onChange={(e) => setNewVenture({ ...newVenture, description: e.target.value })}
            />
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Venture Logo"
                value={newVenture.logoUrl}
                onChange={(url) => setNewVenture({ ...newVenture, logoUrl: url })}
                category="logo"
              />
            </div>
            {ventureError && <p className="text-xs text-[#DC2626] sm:col-span-2">{ventureError}</p>}
            <Button
              type="button"
              disabled={ventures.length >= 20}
              onClick={handleAddVentureLocal}
              className="sm:col-span-2 min-h-[44px] rounded-lg bg-[#0B0B0C] text-white hover:bg-[#151E2C] cursor-pointer"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Add Venture
            </Button>
          </div>
        </div>
      )}

      {/* TAB 5: PRODUCTS & CATALOGUE */}
      {activeTab === 'catalogue' && (
        <div className="mt-8 max-w-3xl space-y-6">
          <h2 className="text-[16px] font-semibold text-[#0B0B0C]">
            Products &amp; Catalogue ({catalogueItems.length}/100)
          </h2>

          {catalogueItems.length === 0 ? (
            <div className="bg-[#f7f7f8] rounded-2xl px-6 py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-white mx-auto flex items-center justify-center text-[#5A5D65]">
                <Package className="w-5 h-5" />
              </div>
              <p className="text-[16px] font-semibold text-[#0B0B0C]">No products or services yet</p>
              <p className="text-[14px] text-[#5A5D65] max-w-xs mx-auto">
                Add up to 100 catalogue items with pricing and enquiry links.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#e4e4e7]">
              {catalogueItems.map((item: any, idx: number) => (
                <div key={item.id || `new-c-${idx}`} className="py-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-[15px] text-[#0B0B0C]">
                        {item.title}{' '}
                        <span className="text-xs uppercase text-[#5A5D65]">({item.type})</span>
                      </div>
                      <div className="text-[13px] text-[#5A5D65] truncate">
                        {[item.price ? `INR ${item.price}` : null, item.description]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        onClick={() => setEditingItemIdx(editingItemIdx === idx ? null : idx)}
                        aria-label={editingItemIdx === idx ? 'Close item editor' : 'Edit item'}
                      >
                        {editingItemIdx === idx ? <Check className="w-4 h-4 text-[#15803D]" /> : <Pencil className="w-4 h-4" />}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        disabled={idx === 0}
                        onClick={() => {
                          setEditingItemIdx(null);
                          moveOrder(catalogueItems, setCatalogueItems, idx, -1);
                        }}
                        aria-label="Move item up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        disabled={idx === catalogueItems.length - 1}
                        onClick={() => {
                          setEditingItemIdx(null);
                          moveOrder(catalogueItems, setCatalogueItems, idx, 1);
                        }}
                        aria-label="Move item down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-[44px] min-w-[44px]"
                        onClick={() => {
                          setEditingItemIdx(null);
                          setCatalogueItems(catalogueItems.filter((_, i) => i !== idx));
                          markDirty();
                        }}
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4 text-[#DC2626]" />
                      </Button>
                    </div>
                  </div>
                  {editingItemIdx === idx && (
                    <div className="p-4 rounded-xl bg-[#f7f7f8] border border-[#e4e4e7] grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        placeholder="Item Title * (2-80)"
                        value={item.title || ''}
                        onChange={(e) => {
                          const next = [...catalogueItems];
                          next[idx] = { ...item, title: e.target.value };
                          setCatalogueItems(next);
                          markDirty();
                        }}
                        className={INPUT_CLASS}
                      />
                      <select
                        value={item.type || 'product'}
                        onChange={(e) => {
                          const next = [...catalogueItems];
                          next[idx] = { ...item, type: e.target.value as 'product' | 'service' };
                          setCatalogueItems(next);
                          markDirty();
                        }}
                        className={SELECT_CLASS}
                      >
                        <option value="product">Product</option>
                        <option value="service">Service</option>
                      </select>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="Price (optional)"
                        value={item.price ?? ''}
                        onChange={(e) => {
                          const next = [...catalogueItems];
                          next[idx] = { ...item, price: e.target.value || null };
                          setCatalogueItems(next);
                          markDirty();
                        }}
                        className={INPUT_CLASS}
                      />
                      <Input
                        placeholder="Action Link (optional)"
                        value={item.actionUrl || ''}
                        onChange={(e) => {
                          const next = [...catalogueItems];
                          next[idx] = { ...item, actionUrl: e.target.value };
                          setCatalogueItems(next);
                          markDirty();
                        }}
                        className={INPUT_CLASS}
                      />
                      <Textarea
                        placeholder="Description (max 300)"
                        maxLength={300}
                        value={item.description || ''}
                        onChange={(e) => {
                          const next = [...catalogueItems];
                          next[idx] = { ...item, description: e.target.value };
                          setCatalogueItems(next);
                          markDirty();
                        }}
                        className={`sm:col-span-2 ${TEXTAREA_CLASS}`}
                      />
                      <div className="sm:col-span-2">
                        <ImageUploadField
                          label="Item Image"
                          value={item.imageUrl || ''}
                          onChange={(url) => {
                            const next = [...catalogueItems];
                            next[idx] = { ...item, imageUrl: url };
                            setCatalogueItems(next);
                            markDirty();
                          }}
                          category="product"
                        />
                      </div>
                      <div className="sm:col-span-2 flex justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setEditingItemIdx(null)}
                          className="min-h-[40px] px-4 rounded-lg bg-white text-[#202C3F] cursor-pointer"
                        >
                          Done
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="pt-4 border-t border-[#e4e4e7] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              placeholder="Item Title * (2-80)"
              value={newItem.title}
              onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
              className={INPUT_CLASS}
            />
            <select
              value={newItem.type}
              onChange={(e) => setNewItem({ ...newItem, type: e.target.value as 'product' | 'service' })}
              className={SELECT_CLASS}
            >
              <option value="product">Product</option>
              <option value="service">Service</option>
            </select>
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="Price (optional)"
              value={newItem.price}
              onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
              className={INPUT_CLASS}
            />
            <Input
              placeholder="Action Link (optional)"
              value={newItem.actionUrl}
              onChange={(e) => setNewItem({ ...newItem, actionUrl: e.target.value })}
              className={INPUT_CLASS}
            />
            <Textarea
              placeholder="Description (max 300)"
              className={`sm:col-span-2 ${TEXTAREA_CLASS}`}
              maxLength={300}
              value={newItem.description}
              onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
            />
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Item Image"
                value={newItem.imageUrl}
                onChange={(url) => setNewItem({ ...newItem, imageUrl: url })}
                category="product"
              />
            </div>
            {itemError && <p className="text-xs text-[#DC2626] sm:col-span-2">{itemError}</p>}
            <Button
              type="button"
              disabled={catalogueItems.length >= 100}
              onClick={handleAddCatalogueLocal}
              className="sm:col-span-2 min-h-[44px] rounded-lg bg-[#0B0B0C] text-white hover:bg-[#151E2C] cursor-pointer"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Add Catalogue Item
            </Button>
          </div>
        </div>
      )}

      {/* TAB 6: COMPANY SOCIALS */}
      {activeTab === 'socials' && (
        <div className="mt-8 max-w-3xl space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[#0B0B0C]">
              Company Socials ({socialLinks.length}/12)
            </h2>
            <Button
              type="button"
              variant="outline"
              disabled={socialLinks.length >= 12}
              onClick={() => {
                setSocialLinks([...socialLinks, { platform: 'linkedin', url: '' }]);
                markDirty();
              }}
              className="min-h-[44px] rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Add Social
            </Button>
          </div>

          {socialLinks.length === 0 ? (
            <div className="bg-[#f7f7f8] rounded-2xl px-6 py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-white mx-auto flex items-center justify-center text-[#5A5D65]">
                <Share2 className="w-5 h-5" />
              </div>
              <p className="text-[16px] font-semibold text-[#0B0B0C]">No company socials added yet</p>
              <p className="text-[14px] text-[#5A5D65] max-w-xs mx-auto">
                Add up to 12 official company social links (one per platform).
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {socialLinks.map((s, idx) => {
                const platformCfg = getSocialPlatform(s.platform);
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-2.5 items-center"
                  >
                    <select
                      value={s.platform}
                      onChange={(e) => {
                        const nextPlatform = e.target.value;
                        const cleanUsername = extractSocialUsername(nextPlatform, s.url);
                        const next = [...socialLinks];
                        next[idx] = { platform: nextPlatform, url: cleanUsername };
                        setSocialLinks(next);
                        markDirty();
                      }}
                      className={SELECT_CLASS}
                    >
                      {SOCIAL_PLATFORMS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <Input
                      value={s.url}
                      onChange={(e) => {
                        const next = [...socialLinks];
                        next[idx] = { ...s, url: e.target.value };
                        setSocialLinks(next);
                        markDirty();
                      }}
                      onBlur={() => {
                        const cleanUsername = extractSocialUsername(s.platform, s.url);
                        if (cleanUsername !== s.url) {
                          const next = [...socialLinks];
                          next[idx] = { ...s, url: cleanUsername };
                          setSocialLinks(next);
                        }
                      }}
                      placeholder={
                        platformCfg?.displayAtPrefix ? '@username' : 'username'
                      }
                      aria-label={`${platformCfg?.name || s.platform} username`}
                      className={INPUT_CLASS}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-[44px] min-w-[44px]"
                      onClick={() => {
                        setSocialLinks(socialLinks.filter((_, i) => i !== idx));
                        markDirty();
                      }}
                      aria-label="Remove social"
                    >
                      <Trash2 className="w-4 h-4 text-[#DC2626]" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'contacts' && (
        <CompanyContactsTab
          mainPhone={mainPhone}
          setMainPhone={setMainPhone}
          secondaryPhone={secondaryPhone}
          setSecondaryPhone={setSecondaryPhone}
          whatsapp={whatsapp}
          setWhatsapp={setWhatsapp}
          generalEmail={generalEmail}
          setGeneralEmail={setGeneralEmail}
          additionalEmails={additionalEmails}
          setAdditionalEmails={setAdditionalEmails}
          website={website}
          setWebsite={setWebsite}
          contacts={contacts}
          setContacts={setContacts}
          people={people}
          setPeople={setPeople}
          onDirty={markDirty}
          fieldErrors={fieldErrors}
        />
      )}

      {/* Mobile Sticky Bottom Save Bar (<= 768px) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-[#e4e4e7] px-4 py-3 flex items-center justify-between gap-2 z-30">
        <div className="min-w-0 truncate">{statusIndicator}</div>
        <div className="flex items-center gap-2 shrink-0">
          {nextTab ? (
            <Button
              type="button"
              onClick={handleSaveAndContinue}
              disabled={saveCompanyMutation.isPending}
              className="min-h-[44px] px-4 rounded-lg bg-[#0B0B0C] text-white text-[13px] font-semibold gap-1.5"
            >
              <span>{saveCompanyMutation.isPending ? 'Saving...' : 'Save & Continue'}</span>
              {!saveCompanyMutation.isPending && <ArrowRight className="w-4 h-4" />}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => saveCompanyMutation.mutate()}
              disabled={saveCompanyMutation.isPending}
              className="min-h-[44px] px-5 rounded-lg bg-[#0B0B0C] text-white text-[14px] font-semibold"
            >
              {saveCompanyMutation.isPending ? 'Saving...' : 'Save changes'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
