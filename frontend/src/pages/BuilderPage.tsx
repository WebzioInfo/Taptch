import React, { useState, useEffect, useRef, useCallback } from 'react';
import QRCode from 'qrcode';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiClient } from '../services/api';
import { useSession } from '../lib/auth/client';
import { UsernameInput } from '../components/profiles/UsernameInput';
import { validateUsernameFormat } from '../config/reservedUsernames';
import { ProfileRenderer, canonicalTemplateId } from '../components/templates/ProfileRenderer';
import { TemplatePaletteSwatch } from '../components/templates/TemplatePaletteSwatch';
import { buildPreviewWithSampleFallback } from '../lib/builder-sample-preview';
import { composeBusinessProfileRenderData } from '../lib/business-profile-composer';
import {
  buildProfileSaveErrorNotification,
  getToastDurationMs,
  type ToastNotification,
} from '../lib/toast-utils';
import { extractApiFieldErrors } from '../lib/business-validation';
import { ImageUploadField } from '../components/builder/ImageUploadField';
import { CompanyContactsTab } from '../components/company/CompanyContactsTab';
import { getTemplateAvatarCropSpec } from '../components/builder/cropImage';
import { SmartphoneSimulator } from '../components/builder/SmartphoneSimulator';
import {
  STANDARD_TEMPLATES,
  getTemplateDefaultThemeConfig,
} from '../modules/templates/constants';
import {
  SOCIAL_PLATFORMS,
  buildSocialProfileUrl,
  extractSocialUsername,
  getSocialPlatform,
  validateSocialUsername,
} from '../modules/social/platforms';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import {
  ArrowLeft,
  Save,
  Globe,
  Smartphone,
  Eye,
  Check,
  AlertCircle,
  Loader2,
  Plus,
  Trash2,
  ExternalLink,
  Layers,
  Palette,
  User,
  Phone,
  Share2,
  Briefcase,
  ShoppingBag,
  X,
  ArrowUp,
  ArrowDown,
  ChevronUp,
  ChevronDown,
  QrCode,
} from 'lucide-react';

export function BuilderPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const isNew = id === 'new' || !id;
  const initialModeParam = searchParams.get('mode') === 'company' ? 'company' : 'business_person';

  // Active editor tab (start on Step 1 — Theme & Style)
  const [activeTab, setActiveTab] = useState<'theme' | 'identity' | 'contact' | 'socials' | 'visibility' | 'businesses' | 'catalogue'>('theme');
  // Mobile preview toggle (when on mobile screen, toggle between form and phone view)
  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  // Live Web Look Modal for Instant Mobile Preview
  const [isLookModalOpen, setIsLookModalOpen] = useState(false);
  // Mobile Step Switcher Dropdown
  const [isMobileStepSwitcherOpen, setIsMobileStepSwitcherOpen] = useState(false);

  // Account type auto-resolution
  const userAccountType = (session?.user?.accountType || 'personal') as 'personal' | 'business';

  // Form State
  const [profileType, setProfileType] = useState<'personal' | 'business'>(() => {
    return userAccountType === 'business' ? 'business' : 'personal';
  });
  const [displayName, setDisplayName] = useState('');
  const [slug, setSlug] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [address, setAddress] = useState('');
  const [templateId, setTemplateId] = useState('cinematic-noir');
  const avatarCropSpec = getTemplateAvatarCropSpec(templateId);
  const [education, setEducation] = useState('');
  const [upiId, setUpiId] = useState('');
  const [upiPayeeName, setUpiPayeeName] = useState('');
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string | null>(null);
  const [upiQrError, setUpiQrError] = useState<string | null>(null);
  const [showIntroOverlay, setShowIntroOverlay] = useState(true);
  const [showVentures, setShowVentures] = useState(true);
  const [showEducation, setShowEducation] = useState(true);
  const [showUpi, setShowUpi] = useState(true);
  const [showFooterSlate, setShowFooterSlate] = useState(true);
  const [themeColors, setThemeColors] = useState<Record<string, string>>(() =>
    getTemplateDefaultThemeConfig('cinematic-noir') as any
  );
  const [socialLinks, setSocialLinks] = useState<Array<{ platform: string; username?: string; url: string }>>([]);
  const [businesses, setBusinesses] = useState<Array<any>>([]);
  const [catalogue, setCatalogue] = useState<Array<any>>([]);
  const [themeCustomizations, setThemeCustomizations] = useState<Record<string, Record<string, string>>>({});
  // Business Employee Profile State
  const [assignedTeamMemberId, setAssignedTeamMemberId] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [directPhone, setDirectPhone] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [phoneExtension, setPhoneExtension] = useState('');
  const [locationOverride, setLocationOverride] = useState('');
  const [businessProfileType, setBusinessProfileType] = useState<'business_person' | 'company'>(
    initialModeParam,
  );
  const [companyOverrideContacts, setCompanyOverrideContacts] = useState<any[]>([]);
  const [companyOverridePeople, setCompanyOverridePeople] = useState<any[]>([]);
  const [companySecondaryPhone, setCompanySecondaryPhone] = useState('');
  const [companyAdditionalEmails, setCompanyAdditionalEmails] = useState<string[]>([]);
  const [updateCompanyDetailsToo, setUpdateCompanyDetailsToo] = useState(false);
  const [hasAutoFilledCompany, setHasAutoFilledCompany] = useState(false);
  const [visibility, setVisibility] = useState<{
    showAbout: boolean;
    showBranches: boolean;
    showVentures: boolean;
    showCatalogue: boolean;
    showCompanySocials: boolean;
    showBusinessHours: boolean;
    showGst: boolean;
    showDepartments: boolean;
    showPeople: boolean;
    showDirectCoordinates: boolean;
    hiddenContactIds: string[];
    hiddenPersonIds: string[];
    hiddenBranchIds: string[];
    hiddenVentureIds: string[];
  }>({
    showAbout: true,
    showBranches: true,
    showVentures: true,
    showCatalogue: true,
    showCompanySocials: true,
    showBusinessHours: true,
    showGst: true,
    showDepartments: true,
    showPeople: true,
    showDirectCoordinates: true,
    hiddenContactIds: [],
    hiddenPersonIds: [],
    hiddenBranchIds: [],
    hiddenVentureIds: [],
  });

  const isCompanyMode = profileType === 'business' && businessProfileType === 'company';

  const handleSelectTheme = (newTemplateId: string) => {
    const canonical = canonicalTemplateId(newTemplateId);
    if (canonical === templateId) return;
    setThemeCustomizations((prev) => ({
      ...prev,
      [templateId]: themeColors,
    }));
    const nextConfig = themeCustomizations[canonical] || getTemplateDefaultThemeConfig(canonical);
    setTemplateId(canonical);
    setThemeColors(nextConfig as any);
  };

  const [notification, setNotification] = useState<ToastNotification | null>(null);
  const notificationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [savingMode, setSavingMode] = useState<'draft' | 'publish' | 'autosave' | null>(null);
  const [saveStatusText, setSaveStatusText] = useState<'Ready' | 'Saved' | 'Draft saved'>('Ready');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [isUsernameAvailable, setIsUsernameAvailable] = useState<boolean>(true);
  const inFlightRef = useRef(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissNotification = useCallback(() => {
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
      notificationTimerRef.current = null;
    }
    setNotification(null);
  }, []);

  const showNotification = useCallback((next: ToastNotification) => {
    if (notificationTimerRef.current) {
      clearTimeout(notificationTimerRef.current);
      notificationTimerRef.current = null;
    }
    setNotification((prev) => {
      if (prev && prev.type === next.type && prev.message === next.message) {
        return prev;
      }
      return next;
    });
    notificationTimerRef.current = setTimeout(() => {
      notificationTimerRef.current = null;
      setNotification(null);
    }, getToastDurationMs(next.type));
  }, []);

  useEffect(() => {
    return () => {
      if (notificationTimerRef.current) {
        clearTimeout(notificationTimerRef.current);
      }
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
    };
  }, []);

  // Fetch all user profiles to detect limit and offer quick jump
  const { data: userProfiles = [] } = useQuery<any[]>({
    queryKey: ['profiles', 'my'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/profiles'),
  });

  // Fetch dynamic published templates compatible with the active profileType (or company mode)
  const templateQueryAccountType = isCompanyMode ? 'company' : profileType;
  const { data: fetchedTemplates } = useQuery<any[]>({
    queryKey: ['studio-templates', templateQueryAccountType],
    queryFn: () => ApiClient.get<any[]>(`/api/v1/templates?accountType=${templateQueryAccountType}`),
    staleTime: 60_000,
  });

  // Business account: fetch Company details & Team Members
  const { data: companyData, isLoading: companyLoading } = useQuery<{
    company: any | null;
    branches: any[];
    ventures: any[];
    catalogueItems: any[];
    contacts?: any[];
    people?: any[];
  }>({
    queryKey: ['company-details'],
    queryFn: () => ApiClient.get('/api/v1/company'),
    enabled: profileType === 'business',
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const { data: teamMembersData } = useQuery<{ items: any[] }>({
    queryKey: ['teams-members-picker'],
    queryFn: () => ApiClient.get('/api/v1/teams/members'),
    enabled: profileType === 'business',
  });

  const availableTemplates = React.useMemo(() => {
    if (Array.isArray(fetchedTemplates) && fetchedTemplates.length > 0) {
      return fetchedTemplates;
    }
    return STANDARD_TEMPLATES;
  }, [fetchedTemplates]);

  // Fetch existing profile if editing
  const {
    data: profile,
    isLoading,
    isError: isProfileError,
    error: profileError,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ['profile', id],
    queryFn: () => ApiClient.get<any>(`/api/v1/profiles/${id}`),
    enabled: !isNew && Boolean(id),
  });

  // Populate form when data loads or user session establishes accountType
  useEffect(() => {
    if (profile) {
      setProfileType(profile.profileType === 'business' ? 'business' : 'personal');
      setBusinessProfileType(
        profile.businessProfileType === 'company' ? 'company' : 'business_person',
      );
      setDisplayName(profile.displayName || '');
      setSlug(profile.slug || '');
      setHeadline(profile.headline || '');
      setBio(profile.bio || '');
      setAvatarUrl(profile.avatarUrl || '');
      setCoverUrl(profile.coverUrl || '');
      setPhone(profile.phone || '');
      setWhatsapp(profile.whatsapp || '');
      setEmail(profile.email || '');
      setWebsite(profile.website || '');
      setAddress(profile.address || profile.location || '');
      // Employee profile fields
      setAssignedTeamMemberId(profile.assignedTeamMemberId || '');
      setDesignation(profile.designation || profile.headline || '');
      setDepartment(profile.department || '');
      setEmployeeCode(profile.employeeCode || '');
      setDirectPhone(profile.directPhone || profile.phone || '');
      setWorkEmail(profile.workEmail || profile.email || '');
      setPhoneExtension(profile.phoneExtension || '');
      setLocationOverride(profile.locationOverride || '');
      if (profile.visibility && typeof profile.visibility === 'object') {
        const nextShowVentures = profile.visibility.showVentures !== false;
        setShowVentures(nextShowVentures);
        setVisibility({
          showAbout: profile.visibility.showAbout !== false,
          showBranches: profile.visibility.showBranches !== false,
          showVentures: profile.visibility.showVentures !== false,
          showVentures: nextShowVentures,
          showCatalogue: profile.visibility.showCatalogue !== false,
          showCompanySocials: profile.visibility.showCompanySocials !== false,
          showBusinessHours: profile.visibility.showBusinessHours !== false,
          showGst: profile.visibility.showGst !== false,
          showDepartments: profile.visibility.showDepartments !== false,
          showPeople: profile.visibility.showPeople !== false,
          showDirectCoordinates: profile.visibility.showDirectCoordinates !== false,
          hiddenContactIds: Array.isArray(profile.visibility.hiddenContactIds) ? profile.visibility.hiddenContactIds : [],
          hiddenPersonIds: Array.isArray(profile.visibility.hiddenPersonIds) ? profile.visibility.hiddenPersonIds : [],
          hiddenBranchIds: Array.isArray(profile.visibility.hiddenBranchIds) ? profile.visibility.hiddenBranchIds : [],
          hiddenVentureIds: Array.isArray(profile.visibility.hiddenVentureIds) ? profile.visibility.hiddenVentureIds : [],
        });
      }
      const override = profile.customFields?.companyOverride;
      if (override && typeof override === 'object') {
        if (Array.isArray(override.contacts)) setCompanyOverrideContacts(override.contacts);
        if (Array.isArray(override.people)) setCompanyOverridePeople(override.people);
        if (typeof override.secondaryPhone === 'string') setCompanySecondaryPhone(override.secondaryPhone);
        if (Array.isArray(override.additionalEmails)) setCompanyAdditionalEmails(override.additionalEmails);
      }
      const loadedTpl = canonicalTemplateId(
        profile.templateId || profile.themeId,
        profile.profileType,
      );
      setTemplateId(loadedTpl);
      if (typeof profile.customFields?.education === 'string') {
        setEducation(profile.customFields.education);
      }
      if (typeof profile.customFields?.upiId === 'string') {
        setUpiId(profile.customFields.upiId);
        const savedPayee =
          typeof profile.customFields?.upiPayeeName === 'string'
            ? profile.customFields.upiPayeeName
            : profile.displayName || '';
        if (/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(profile.customFields.upiId.trim())) {
          void handleGenerateUpiQr(profile.customFields.upiId, savedPayee);
        }
      }
      if (typeof profile.customFields?.upiPayeeName === 'string') {
        setUpiPayeeName(profile.customFields.upiPayeeName);
      }
      if (profile.customFields?.showIntroOverlay !== undefined) {
        setShowIntroOverlay(profile.customFields.showIntroOverlay !== false);
      }
      if (profile.customFields?.showVentures !== undefined) {
        setShowVentures(profile.customFields.showVentures !== false);
      }
      if (profile.customFields?.showEducation !== undefined) {
        setShowEducation(profile.customFields.showEducation !== false);
      }
      if (profile.customFields?.showUpi !== undefined) {
        setShowUpi(profile.customFields.showUpi !== false);
      }
      if (profile.customFields?.showFooterSlate !== undefined) {
        setShowFooterSlate(profile.customFields.showFooterSlate !== false);
      }
      if (profile.themeConfig && Object.keys(profile.themeConfig).length > 0) {
        setThemeColors(profile.themeConfig);
      } else {
        setThemeColors(getTemplateDefaultThemeConfig(loadedTpl) as any);
      }
      if (Array.isArray(profile.socialLinks)) {
        setSocialLinks(
          profile.socialLinks.map((s: any) => {
            const platform = (s.platform || 'instagram').toLowerCase();
            const username = extractSocialUsername(platform, s.username || s.url);
            const built = buildSocialProfileUrl(platform, username);
            return {
              platform,
              username,
              url: built?.url || s.url || '',
            };
          }),
        );
      }
      if (Array.isArray(profile.businesses)) {
        setBusinesses(
          profile.businesses.map((b: any) => ({
            id: b.id || crypto.randomUUID(),
            companyName: b.companyName || b.name || '',
            name: b.name || b.companyName || '',
            jobTitle: b.jobTitle || b.tagline || '',
            tagline: b.tagline || b.jobTitle || '',
            businessWebsite: b.businessWebsite || b.website || b.websiteUrl || '',
            websiteUrl: b.websiteUrl || b.businessWebsite || b.website || '',
            website: b.website || b.businessWebsite || b.websiteUrl || '',
            businessAddress: b.businessAddress || b.address || '',
            address: b.address || b.businessAddress || '',
            description: b.description || '',
            logoUrl: b.logoUrl || '',
            email: b.email || b.businessEmail || '',
            phone: b.phone || b.businessPhone || '',
            whatsapp: b.whatsapp || '',
          }))
        );
      }
      if (Array.isArray(profile.catalogue)) {
        setCatalogue(
          profile.catalogue.map((c: any) => ({
            id: c.id || crypto.randomUUID(),
            title: c.title || '',
            type: c.type || c.itemType || 'product',
            itemType: c.type || c.itemType || 'product',
            price: c.price || '',
            description: c.description || '',
            imageUrl: c.imageUrl || '',
            actionUrl: c.actionUrl || '',
            actionLabel: c.actionLabel || 'Enquire',
          }))
        );
      }
    } else if (isNew && session?.user?.accountType) {
      const nextType = session.user.accountType === 'business' ? 'business' : 'personal';
      setProfileType(nextType);
      if (nextType === 'business' && (templateId === 'cinematic-noir' || isCompanyMode)) {
        const defaultBizTpl = isCompanyMode ? 'company-meridian' : 'corporate-blue';
        if (templateId !== defaultBizTpl && (!isCompanyMode || (templateId !== 'company-meridian' && templateId !== 'company-ironwood'))) {
          setTemplateId(defaultBizTpl);
          setThemeColors(getTemplateDefaultThemeConfig(defaultBizTpl) as any);
        }
      }
    }
  }, [profile, isNew, session?.user?.accountType, isCompanyMode]);

  const syncFromCompanyDetails = useCallback(
    (section?: 'identity' | 'contact' | 'all') => {
      const c = companyData?.company;
      if (!c) return;
      const target = section || 'all';
      if (target === 'identity' || target === 'all') {
        setDisplayName(c.name || '');
        setHeadline(c.tagline || '');
        setBio(c.about || '');
        setAvatarUrl(c.logoUrl || '');
        setCoverUrl(c.coverUrl || '');
      }
      if (target === 'contact' || target === 'all') {
        setDirectPhone(c.mainPhone || '');
        setCompanySecondaryPhone(c.secondaryPhone || '');
        setWhatsapp(c.whatsapp || '');
        setWorkEmail(c.generalEmail || '');
        setCompanyAdditionalEmails(Array.isArray(c.additionalEmails) ? c.additionalEmails : []);
        setWebsite(c.website || '');
        const addr = [c.addressLine1, c.addressLine2, c.city, c.state, c.pincode, c.country]
          .filter(Boolean)
          .join(', ');
        setLocationOverride(addr);
        setCompanyOverrideContacts(Array.isArray(companyData?.contacts) ? companyData.contacts : []);
        setCompanyOverridePeople(Array.isArray(companyData?.people) ? companyData.people : []);
      }
    },
    [companyData],
  );

  useEffect(() => {
    if (isNew && isCompanyMode && companyData?.company && !hasAutoFilledCompany) {
      syncFromCompanyDetails('all');
      setHasAutoFilledCompany(true);
    }
  }, [isNew, isCompanyMode, companyData, hasAutoFilledCompany, syncFromCompanyDetails]);

  const validateBeforeAction = useCallback(
    (mode: 'draft' | 'publish' | 'autosave') => {
      const cleanName = displayName.trim();
      const cleanSlug = slug.trim().toLowerCase();
      const nextErrors: { displayName?: string; slug?: string } = {};

      if (!cleanName) {
        nextErrors.displayName = isCompanyMode
          ? 'Company Name is required.'
          : profileType === 'business'
            ? 'Full Name is required.'
            : 'Display Name is required.';
      }
      if (cleanSlug || mode === 'publish') {
        const usernameError = validateUsernameFormat(cleanSlug);
        if (usernameError) {
          nextErrors.slug = usernameError;
        } else if (
          mode === 'publish' &&
          !profile?.usernameLocked &&
          cleanSlug !== (profile?.slug || '').toLowerCase() &&
          !isUsernameAvailable
        ) {
          nextErrors.slug = 'Please choose an available username before publishing.';
        }
      }

      if (nextErrors.displayName || nextErrors.slug) {
        setFieldErrors(nextErrors);
        setActiveTab('identity');
        throw new Error(nextErrors.displayName || nextErrors.slug);
      }

      setFieldErrors({});
      return { cleanName, cleanSlug };
    },
    [displayName, slug, profileType, profile?.usernameLocked, profile?.slug, isUsernameAvailable],
  );

  // Save / Publish Mutation
  const saveMutation = useMutation({
    mutationFn: async (mode: 'draft' | 'publish' | 'autosave') => {
      const { cleanName, cleanSlug } = validateBeforeAction(mode);
      const shouldPublish = mode === 'publish';

      const cleanBusinesses = businesses
        .filter((b) => Boolean((b.companyName || b.name || '').trim()))
        .map((b) => ({
          id: b.id,
          companyName: (b.companyName || b.name || '').trim(),
          name: (b.name || b.companyName || '').trim(),
          jobTitle: (b.jobTitle || b.tagline || '').trim() || null,
          tagline: (b.tagline || b.jobTitle || '').trim() || null,
          businessWebsite: (b.businessWebsite || b.website || b.websiteUrl || '').trim() || null,
          website: (b.website || b.businessWebsite || b.websiteUrl || '').trim() || null,
          businessAddress: (b.businessAddress || b.address || '').trim() || null,
          address: (b.address || b.businessAddress || '').trim() || null,
          description: (b.description || '').trim() || null,
          logoUrl: b.logoUrl || null,
          email: (b.email || b.businessEmail || '').trim() || null,
          phone: (b.phone || b.businessPhone || '').trim() || null,
          whatsapp: (b.whatsapp || '').trim() || null,
        }));

      const cleanCatalogue = catalogue
        .filter((c) => Boolean((c.title || '').trim()))
        .map((c) => ({
          id: c.id,
          title: (c.title || '').trim(),
          type: c.type || c.itemType || 'product',
          itemType: c.type || c.itemType || 'product',
          price: (c.price || '').trim() || null,
          description: (c.description || '').trim() || null,
          imageUrl: c.imageUrl || null,
          actionUrl: (c.actionUrl || '').trim() || null,
          actionLabel: (c.actionLabel || '').trim() || 'Enquire',
        }));

      const payload = {
        profileType,
        displayName: cleanName,
        slug: cleanSlug,
        headline: headline.trim() || null,
        bio: bio.trim() || null,
        avatarUrl: avatarUrl.trim() || null,
        coverUrl: coverUrl.trim() || null,
        phone: phone.trim() || null,
        whatsapp: whatsapp.trim() || null,
        email: email.trim() || null,
        website: website.trim() || null,
        address: address.trim() || null,
        templateId,
        themeId: templateId,
        customFields: {
          education: education.trim() || undefined,
          upiId: upiId.trim() || undefined,
          upiPayeeName: upiPayeeName.trim() || undefined,
          showIntroOverlay,
          showVentures,
          showEducation,
          showUpi,
          showFooterSlate,
          ...(isCompanyMode
            ? {
              companyOverride: {
                name: cleanName,
                tagline: headline.trim() || null,
                about: bio.trim() || null,
                logoUrl: avatarUrl.trim() || null,
                coverUrl: coverUrl.trim() || null,
                mainPhone: directPhone.trim() || null,
                secondaryPhone: companySecondaryPhone.trim() || null,
                whatsapp: whatsapp.trim() || null,
                generalEmail: workEmail.trim() || null,
                additionalEmails: companyAdditionalEmails.map((e) => e.trim()).filter(Boolean),
                website: website.trim() || null,
                contacts: companyOverrideContacts,
                people: companyOverridePeople,
              },
            }
            : {}),
        },
        themeConfig: themeColors,
        socialLinks,
        ...(profileType === 'business'
          ? {
            businessProfileType,
            assignedTeamMemberId: isCompanyMode ? null : assignedTeamMemberId || null,
            designation: isCompanyMode ? null : designation.trim() || null,
            department: isCompanyMode ? null : department.trim() || null,
            employeeCode: isCompanyMode ? null : employeeCode.trim() || null,
            directPhone: directPhone.trim() || null,
            workEmail: workEmail.trim() || null,
            phoneExtension: isCompanyMode ? null : phoneExtension.trim() || null,
            personalSocials: socialLinks.slice(0, 8),
            locationOverride: locationOverride.trim() || null,
            visibility,
          }
          : {
            businesses: cleanBusinesses,
            catalogue: cleanCatalogue,
          }),
      };

      let profileId = id;
      let savedProfile: any = null;
      if (isNew) {
        savedProfile = await ApiClient.post('/api/v1/profiles', payload);
        profileId = savedProfile?.id;
      } else {
        savedProfile = await ApiClient.patch(`/api/v1/profiles/${id}`, payload);
      }
      if (isCompanyMode && updateCompanyDetailsToo && companyData?.company) {
        await ApiClient.put('/api/v1/company', {
          ...companyData.company,
          name: cleanName,
          tagline: headline.trim() || null,
          about: bio.trim() || null,
          logoUrl: avatarUrl.trim() || null,
          coverUrl: coverUrl.trim() || null,
          mainPhone: directPhone.trim() || null,
          secondaryPhone: companySecondaryPhone.trim() || null,
          whatsapp: whatsapp.trim() || null,
          generalEmail: workEmail.trim() || null,
          additionalEmails: companyAdditionalEmails.map((e) => e.trim()).filter(Boolean),
          website: website.trim() || null,
          contacts: companyOverrideContacts,
          people: companyOverridePeople,
        });
        queryClient.invalidateQueries({ queryKey: ['company-details'] });
      }
      if (!profileId || !savedProfile?.id) {
        throw new Error('Server did not return the saved profile.');
      }
      if (shouldPublish && profileId) {
        savedProfile = await ApiClient.post(`/api/v1/profiles/${profileId}/publish`);
      }

      return { profileId, slug: savedProfile?.slug || cleanSlug, savedProfile, mode };
    },
    onSuccess: async ({ profileId, slug: savedSlug, savedProfile, mode }) => {
      inFlightRef.current = false;
      setSavingMode(null);

      if (savedProfile && profileId) {
        queryClient.setQueryData(['profile', profileId], savedProfile);
      }
      await queryClient.invalidateQueries({ queryKey: ['profiles'] });
      queryClient.invalidateQueries({ queryKey: ['profile', profileId] });
      queryClient.invalidateQueries({ queryKey: ['public-profile'] });

      if (mode === 'publish') {
        if (autosaveTimerRef.current) {
          clearTimeout(autosaveTimerRef.current);
          autosaveTimerRef.current = null;
        }
        showNotification({
          type: 'success',
          message: `Profile published live at /${savedSlug}!`,
        });
        navigate('/dashboard', { replace: true });
        return;
      }

      if (mode === 'draft') {
        setSaveStatusText('Draft saved');
        showNotification({
          type: 'success',
          message: 'Draft saved',
        });
      } else {
        setSaveStatusText('Saved');
      }

      if (isNew && profileId) {
        navigate(`/builder/${profileId}`, { replace: true });
      }
    },
    onError: (err: any, mode) => {
      inFlightRef.current = false;
      setSavingMode(null);
      const apiErrs = extractApiFieldErrors(err);
      if (Object.keys(apiErrs).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...apiErrs }));
      }
      if (mode !== 'autosave') {
        showNotification(buildProfileSaveErrorNotification(err, userAccountType, isNew));
      }
    },
  });

  const isBusy = savingMode !== null || saveMutation.isPending;
  const isSavingDraft = savingMode === 'draft';
  const isPublishing = savingMode === 'publish';
  const isAutosaving = savingMode === 'autosave';

  const handleSaveAction = useCallback(
    (mode: 'draft' | 'publish' | 'autosave') => {
      if (inFlightRef.current || isBusy) {
        return;
      }
      try {
        validateBeforeAction(mode);
      } catch (err: any) {
        if (mode !== 'autosave') {
          showNotification({
            type: 'error',
            message: err?.message || 'Please fix the highlighted fields before continuing.',
          });
        }
        return;
      }

      if (mode === 'publish' && autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }

      inFlightRef.current = true;
      setSavingMode(mode);
      saveMutation.mutate(mode);
    },
    [isBusy, validateBeforeAction, showNotification, saveMutation],
  );

  // Safe fallback name using user name or profile type (never generic 'Your Full Name' / 'Y')
  const defaultDisplayName =
    session?.user?.name || (profileType === 'business' ? 'Business Profile' : 'Professional Profile');

  const activeCustomTemplate = React.useMemo(() => {
    const match = availableTemplates.find(
      (t: any) =>
        (t.id === templateId || t.slug === templateId) &&
        Boolean(t.compiledPackage),
    );
    if (match) {
      return {
        id: match.id,
        slug: match.slug,
        name: match.name,
        version: match.version,
        compiledPackage: match.compiledPackage,
      };
    }
    return null;
  }, [availableTemplates, templateId]);

  // Construct Live Profile preview snapshot (strictly synced with form state; preview-only sample fallback for empty new profiles)
  const rawPreviewData: any = {
    id: id || 'preview-id',
    slug: slug || 'preview',
    displayName: displayName.trim(),
    headline: headline.trim() || undefined,
    bio: bio.trim() || undefined,
    avatarUrl: avatarUrl.trim() || undefined,
    coverUrl: coverUrl.trim() || undefined,
    phone: phone.trim() || undefined,
    whatsapp: whatsapp.trim() || undefined,
    email: email.trim() || undefined,
    website: website.trim() || undefined,
    address: address.trim() || undefined,
    location: address.trim() || undefined,
    templateId,
    customTemplate: activeCustomTemplate,
    profileType,
    themeConfig: themeColors,
    customFields: {
      location: address.trim() || undefined,
      education: education.trim() || undefined,
      upiId: upiId.trim() || undefined,
      upiPayeeName: upiPayeeName.trim() || undefined,
      showIntroOverlay,
      showVentures,
      showEducation,
      showUpi,
      showFooterSlate,
      skipIntro: true,
    },
    socialLinks,
    businesses: businesses
      .filter((b) => Boolean((b.companyName || b.name || '').trim()))
      .map((b, i) => ({
        id: b.id || `biz-${i}`,
        companyName: (b.companyName || b.name || '').trim(),
        tagline: (b.tagline || '').trim() || undefined,
        roleTitle: (b.jobTitle || b.tagline || '').trim() || undefined,
        status: (b.status || '').trim() || undefined,
        description: (b.description || '').trim() || undefined,
        websiteUrl: (b.websiteUrl || b.businessWebsite || b.website || '').trim() || undefined,
        address: (b.address || b.businessAddress || '').trim() || undefined,
        logoUrl: b.logoUrl || undefined,
        email: (b.email || b.businessEmail || '').trim() || undefined,
        phone: (b.phone || b.businessPhone || '').trim() || undefined,
        whatsapp: (b.whatsapp || '').trim() || undefined,
      })),
    catalogue: catalogue
      .filter((c) => Boolean((c.title || '').trim()))
      .map((c, i) => ({
        id: c.id || `cat-${i}`,
        title: (c.title || '').trim(),
        price: (c.price || '').trim() || undefined,
        description: (c.description || '').trim() || undefined,
        actionUrl: (c.actionUrl || '').trim() || undefined,
        type: c.type || c.itemType || 'product',
        itemType: c.type || c.itemType || 'product',
        imageUrl: (c.imageUrl || '').trim() || undefined,
        currency: c.currency || '₹',
        actionLabel: (c.actionLabel || '').trim() || 'Enquire',
      })),
    isDemo: false,
    isEmbedded: true,
    previewPlanId: 'max',
  };

  const activeTeamPeople = React.useMemo(() => {
    const items = Array.isArray(teamMembersData?.items) ? teamMembersData.items : [];
    return items
      .filter((m: any) => m && m.status === 'ACTIVE' && m.showOnCompanyProfile !== false)
      .map((m: any) => ({
        id: m.id,
        name: m.fullName,
        position: m.designation,
        phone: m.phone || null,
        email: m.email || null,
        photoUrl: m.avatarUrl || m.profile?.avatarUrl || null,
        isPublic: true,
      }));
  }, [teamMembersData]);

  const effectivePreviewPeople = React.useMemo(() => {
    if (companyOverridePeople.length > 0) return companyOverridePeople;
    if (activeTeamPeople.length > 0) {
      return [...activeTeamPeople, ...(companyData?.people || [])];
    }
    return companyData?.people || [];
  }, [companyOverridePeople, activeTeamPeople, companyData?.people]);
}, [companyOverridePeople, companyData?.people]);

const livePreviewData: any =
  profileType === 'business'
    ? {
      ...composeBusinessProfileRenderData(
        {
          id: id || 'preview-id',
          slug: slug || 'preview',
          businessProfileType,
          displayName,
          headline,
          coverUrl,
          designation: isCompanyMode ? undefined : designation,
          department: isCompanyMode ? undefined : department,
          bio,
          avatarUrl,
          directPhone,
          whatsapp,
          workEmail,
          phoneExtension: isCompanyMode ? undefined : phoneExtension,
          locationOverride,
          personalSocials: socialLinks.slice(0, 8),
          upiId,
          upiPayeeName,
          upiQrDataUrl,
          showUpi,
          templateId,
          themeConfig: themeColors,
          visibility,
          visibility: visibility as any,
          isEmbedded: true,
        },
        isCompanyMode
          ? {
            ...companyData,
            company: {
              ...(companyData?.company || {}),
              name: displayName || companyData?.company?.name,
              tagline: headline || companyData?.company?.tagline,
              about: bio || companyData?.company?.about,
              logoUrl: avatarUrl || companyData?.company?.logoUrl,
              coverUrl: coverUrl || companyData?.company?.coverUrl,
              mainPhone: directPhone || companyData?.company?.mainPhone,
              secondaryPhone: companySecondaryPhone || companyData?.company?.secondaryPhone,
              whatsapp: whatsapp || companyData?.company?.whatsapp,
              generalEmail: workEmail || companyData?.company?.generalEmail,
              additionalEmails: companyAdditionalEmails,
              website: website || companyData?.company?.website,
            },
            contacts: companyOverrideContacts.length > 0 ? companyOverrideContacts : companyData?.contacts,
            people: companyOverridePeople.length > 0 ? companyOverridePeople : companyData?.people,
            people: effectivePreviewPeople,
          }
          : companyData,
      ),
      customTemplate: activeCustomTemplate,
    }
    : buildPreviewWithSampleFallback(rawPreviewData, Boolean(id));

const handleGenerateUpiQr = async (overrideUpiId?: string, overridePayee?: string) => {
  const cleanUpi = (overrideUpiId ?? upiId).trim();
  const cleanPayee = (overridePayee ?? upiPayeeName).trim() || displayName.trim() || 'Payee';

  if (!/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(cleanUpi)) {
    setUpiQrDataUrl(null);
    setUpiQrError('Enter a valid UPI ID (e.g. name@bank) to generate a QR code.');
    return;
  }

  setUpiQrError(null);
  const upiUri = `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(cleanPayee)}&cu=INR`;
  try {
    const dataUrl = await QRCode.toDataURL(upiUri, {
      width: 180,
      margin: 1,
      color: { dark: '#0A0A0B', light: '#FFFFFF' },
    });
    setUpiQrDataUrl(dataUrl);
  } catch {
    setUpiQrDataUrl(null);
    setUpiQrError('Unable to generate UPI QR code.');
  }
};

const handleAddSocial = () => {
  const used = new Set(socialLinks.map((s) => s.platform));
  const nextPlatform = SOCIAL_PLATFORMS.find((p) => !used.has(p.id))?.id || 'instagram';
  setSocialLinks([...socialLinks, { platform: nextPlatform, username: '', url: '' }]);
};

const handleUpdateSocial = (index: number, key: 'platform' | 'username', val: string) => {
  const updated = [...socialLinks];
  const current = { ...updated[index] };
  if (key === 'platform') {
    current.platform = val;
    const cleanUser = extractSocialUsername(val, current.username || current.url);
    current.username = cleanUser;
    current.url = buildSocialProfileUrl(val, cleanUser)?.url || '';
  } else {
    const cleanUser = extractSocialUsername(current.platform, val);
    current.username = cleanUser;
    current.url = buildSocialProfileUrl(current.platform, cleanUser)?.url || '';
  }
  updated[index] = current;
  setSocialLinks(updated);
};

const handleRemoveSocial = (index: number) => {
  setSocialLinks(socialLinks.filter((_, idx) => idx !== index));
};

const handleAddBusiness = () => {
  setBusinesses([
    ...businesses,
    {
      id: crypto.randomUUID(),
      companyName: '',
      name: '',
      jobTitle: '',
      tagline: '',
      description: '',
      businessWebsite: '',
      websiteUrl: '',
      businessAddress: '',
      address: '',
      logoUrl: '',
    },
  ]);
};

const handleMoveItem = <T,>(list: T[], setter: React.Dispatch<React.SetStateAction<T[]>>, index: number, direction: -1 | 1) => {
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= list.length) return;
  const next = [...list];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  setter(next);
};

const handleAddCatalogue = () => {
  setCatalogue([
    ...catalogue,
    {
      id: crypto.randomUUID(),
      title: '',
      type: 'product',
      price: '₹',
      description: '',
      actionUrl: '',
    },
  ]);
};

if (isLoading) {
  return (
    <div
      data-theme="light"
      data-studio="true"
      className="min-h-screen bg-[#F3F4F6] text-[#202C3F] font-['Geist',sans-serif] flex flex-col"
    >
      <header className="sticky top-0 z-40 h-14 lg:h-16 bg-[#F3F4F6]/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="h-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#e7e8e9] animate-pulse" />
            <div className="space-y-1.5">
              <div className="h-4 w-32 rounded-full bg-[#e7e8e9] animate-pulse" />
              <div className="h-3 w-24 rounded-full bg-[#E5E7EB] animate-pulse hidden sm:block" />
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="h-4 w-12 rounded-full bg-[#E5E7EB] animate-pulse" />
            <div className="hidden lg:block h-9 w-24 rounded-full bg-[#e7e8e9] animate-pulse" />
            <div className="hidden lg:block h-9 w-24 rounded-full bg-[#DCE2EA] animate-pulse" />
          </div>
        </div>
      </header>

      <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 xl:px-20 py-4 lg:py-6 flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-4 gap-3">
            <div className="h-1.5 rounded-full bg-[#d9dadb] animate-pulse" />
            <div className="h-1.5 rounded-full bg-[#e7e8e9] animate-pulse" />
            <div className="h-1.5 rounded-full bg-[#E5E7EB] animate-pulse" />
            <div className="h-1.5 rounded-full bg-[#E5E7EB] animate-pulse" />
          </div>
          <div className="hidden lg:grid grid-cols-4 gap-3">
            <div className="h-9 rounded-full bg-[#DCE2EA] animate-pulse" />
            <div className="h-9 rounded-full bg-[#e7e8e9] animate-pulse" />
            <div className="h-9 rounded-full bg-[#E5E7EB] animate-pulse" />
            <div className="h-9 rounded-full bg-[#E5E7EB] animate-pulse" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7 max-w-[680px] w-full flex flex-col gap-4">
            <div className="space-y-2.5">
              <div className="h-8 w-72 max-w-full rounded-full bg-[#e7e8e9] animate-pulse" />
              <div className="h-4 w-96 max-w-full rounded-full bg-[#E5E7EB] animate-pulse" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="h-28 rounded-xl bg-[#F3F4F6] animate-pulse" />
              <div className="h-28 rounded-xl bg-[#F3F4F6] animate-pulse" />
              <div className="h-28 rounded-xl bg-[#F3F4F6] animate-pulse" />
            </div>
            <div className="h-48 rounded-2xl bg-[#F3F4F6] animate-pulse" />
          </div>
          <div className="hidden lg:flex lg:col-span-5 flex-col items-center">
            <div className="h-3 w-36 rounded-full bg-[#e7e8e9] animate-pulse mb-4" />
            <div className="w-[340px] h-[640px] rounded-[3rem] bg-[#e7e8e9] animate-pulse" />
          </div>
        </div>
      </main>
    </div>
  );
}

if (!isNew && isProfileError) {
  return (
    <div data-theme="light" data-studio="true" className="min-h-screen flex items-center justify-center bg-[#F3F4F6] p-6 font-['Geist',sans-serif]">
      <div className="max-w-md w-full p-8 rounded-2xl bg-[#ffffff] shadow-sm text-center space-y-5">
        <AlertCircle className="w-8 h-8 text-[#ba1a1a] mx-auto" />
        <div className="space-y-1.5">
          <h2 className="text-[18px] font-semibold text-[#202C3F]">Unable to Load Profile</h2>
          <p className="text-[14px] text-[#4B4B4B]">
            {(profileError as Error)?.message || 'The requested profile could not be retrieved.'}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => refetchProfile()}
            className="px-5 py-2.5 rounded-full bg-[#e7e8e9] hover:bg-[#DCE2EA] text-xs font-medium text-[#202C3F] transition-colors cursor-pointer"
          >
            Retry
          </button>
          <Link
            to="/dashboard"
            className="px-5 py-2.5 rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-xs font-medium text-[#ffffff] transition-colors"
          >
            Back to Profiles
          </Link>
        </div>
      </div>
    </div>
  );
}

const tabList =
  profileType === 'business'
    ? [
      { id: 'theme', label: '1. Theme & Style', shortLabel: 'Theme & Style', icon: Palette },
      { id: 'identity', label: '2. Identity', shortLabel: 'Identity', icon: User },
      { id: 'contact', label: '3. Contact', shortLabel: 'Contact', icon: Phone },
      { id: 'socials', label: '4. Personal Links & Bio', shortLabel: 'Personal Links & Bio', icon: Share2 },
      { id: 'visibility', label: '5. Visibility', shortLabel: 'Visibility', icon: Eye },
    ]
    : [
      { id: 'theme', label: '1. Theme & Style', shortLabel: 'Theme & Style', icon: Palette },
      { id: 'identity', label: '2. Identity & Card', shortLabel: 'Identity & Card', icon: User },
      { id: 'socials', label: '3. Social Channels', shortLabel: 'Social Channels', icon: Share2 },
      { id: 'businesses', label: '4. Ventures', shortLabel: 'Ventures', icon: Briefcase },
    ];

const missingCompanyName =
  profileType === 'business' && !companyLoading && !companyData?.company?.name?.trim();

const currentStepIndex = Math.max(0, tabList.findIndex((t) => t.id === activeTab));
const activeTabObj = tabList[currentStepIndex] ?? tabList[0];
const activeTabShort = activeTabObj?.shortLabel ?? 'Edit';
const progressPercent = Math.round(((currentStepIndex + 1) / tabList.length) * 100);
const prevTab = currentStepIndex > 0 ? tabList[currentStepIndex - 1] : null;
const nextTab = currentStepIndex < tabList.length - 1 ? tabList[currentStepIndex + 1] : null;

const filteredTemplates = availableTemplates.filter((tpl: any) => {
  if (isCompanyMode) {
    return (
      tpl.templateType === 'COMPANY' ||
      (Array.isArray(tpl.supportedProfileTypes) && tpl.supportedProfileTypes.includes('company'))
    );
  }
  const isCompanyOnly =
    tpl.templateType === 'COMPANY' ||
    (Array.isArray(tpl.supportedProfileTypes) &&
      tpl.supportedProfileTypes.length === 1 &&
      tpl.supportedProfileTypes[0] === 'company');
  if (isCompanyOnly) return false;
  const requiredType = profileType.toUpperCase();
  return (
    tpl.templateType === 'BOTH' ||
    tpl.templateType === requiredType ||
    (tpl.supportedProfileTypes && tpl.supportedProfileTypes.includes(profileType))
  );
});

const hasValidationErrors = Boolean(fieldErrors.displayName || fieldErrors.slug);

return (
  <div
    data-theme="light"
    data-studio="true"
    className="min-h-screen bg-[#F3F4F6] text-[#202C3F] font-['Geist',sans-serif] flex flex-col selection:bg-[#202C3F] selection:text-[#ffffff]"
  >
    {/* Top Studio Header Bar */}
    <header className="sticky top-0 w-full z-40 bg-[#F3F4F6]/85 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] pt-safe">
      <div className="h-14 lg:h-16 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <Link
            to="/dashboard"
            onClick={(e) => {
              if (isBusy) e.preventDefault();
            }}
            aria-disabled={isBusy}
            className={`w-10 h-10 -ml-1.5 sm:ml-0 rounded-full flex items-center justify-center text-[#4B4B4B] hover:bg-[#e7e8e9] hover:text-[#202C3F] transition-colors shrink-0 ${isBusy ? 'opacity-50 pointer-events-none' : ''
              }`}
            title="Back to Profiles"
            aria-label="Back to Profiles"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 min-w-0">
              <h1 className="text-[15px] sm:text-base font-semibold tracking-[-0.01em] text-[#202C3F] truncate">
                {displayName || 'New Profile Studio'}
              </h1>
              {slug && (
                <a
                  href={`/${slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 text-xs text-[#4B4B4B] hover:text-[#202C3F] font-mono shrink-0 transition-colors"
                >
                  <span>/{slug}</span>
                  <ExternalLink className="w-3 h-3 hidden sm:inline" />
                </a>
              )}
            </div>
            <p className="hidden sm:block text-xs uppercase tracking-[0.04em] font-medium text-[#4B4B4B]">
              Profile &amp; Template Studio
            </p>
          </div>
        </div>

        {/* Right Header: Autosave status + Desktop Save Draft / Publish */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center">
            {isAutosaving ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3F4F6] text-xs font-medium text-[#4B4B4B]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#202C3F]" />
                <span>Autosaving...</span>
              </span>
            ) : isSavingDraft ? (
              <span className="hidden sm:inline-block text-xs font-medium text-[#4B4B4B]">
                Saving draft...
              </span>
            ) : isPublishing ? (
              <span className="hidden sm:inline-block text-xs font-medium text-[#4B4B4B]">
                Publishing...
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4B4B4B]">
                <Check className="w-3.5 h-3.5 text-[#166534] hidden sm:inline" />
                <span>{saveStatusText}</span>
              </span>
            )}
          </div>

          {/* Desktop Actions (>= lg) */}
          <div className="hidden lg:flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => handleSaveAction('draft')}
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-[#e7e8e9] hover:bg-[#DCE2EA] text-xs font-medium text-[#202C3F] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer min-h-[38px]"
            >
              {isSavingDraft ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Draft</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSaveAction('publish')}
              disabled={isBusy || missingCompanyName}
              title={missingCompanyName ? 'Complete your company profile first' : undefined}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-xs font-medium text-[#ffffff] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer min-h-[38px]"
            >
              {isPublishing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Publishing...</span>
                </>
              ) : (
                <span>Publish</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>

    {/* Notification Toast */}
    {notification && (
      <div
        role="alert"
        className={`fixed top-16 sm:top-20 right-4 left-4 sm:left-auto sm:max-w-md z-50 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-medium ${notification.type === 'success'
          ? 'bg-[#202C3F] text-[#ffffff]'
          : notification.type === 'limit_reached'
            ? 'bg-[#ffffff] text-[#202C3F] ring-1 ring-[#202C3F]'
            : notification.type === 'info'
              ? 'bg-[#ffffff] text-[#202C3F] shadow-lg'
              : 'bg-[#ffdad6] text-[#93000a]'
          }`}
      >
        {notification.type === 'success' ? (
          <Check className="w-4 h-4 shrink-0" />
        ) : (
          <AlertCircle className="w-4 h-4 shrink-0" />
        )}
        <span className="flex-1">{notification.message}</span>
        <button
          type="button"
          onClick={dismissNotification}
          aria-label="Dismiss notification"
          className="p-1 rounded-full opacity-70 hover:opacity-100 shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    )}

    {/* Main Studio Content */}
    <main className="w-full flex-1">
      <div className="max-w-[1440px] mx-auto w-full px-4 sm:px-6 lg:px-12 xl:px-20 py-4 lg:py-6">
        {/* Context Line */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 lg:pb-5">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* <span className="text-[14px] font-medium text-[#202C3F]">
                {profileType === 'business' ? 'Business Profile Studio' : 'Personal Visiting Card Studio'}
              </span> */}
            {/* <span className="px-3 py-1 rounded-full bg-[#e7e8e9] text-[#4B4B4B] text-xs font-medium uppercase tracking-[0.04em]">
                {profileType === 'business' ? 'Business Account' : 'Personal Account'}
              </span> */}
            {profileType === 'business' && (
              <Link
                to="/dashboard/company"
                className="text-xs font-semibold text-[#0B0B0C] underline underline-offset-2 hover:opacity-80"
              >
                Edit company
              </Link>
            )}
          </div>
          {isNew && userAccountType === 'personal' && userProfiles.length > 0 ? (
            <Link
              to={`/builder/${userProfiles[0].id}`}
              className="text-xs sm:text-sm font-medium text-[#4B4B4B] hover:text-[#202C3F] transition-colors inline-flex items-center gap-1"
            >
              <span>Edit Existing Profile →</span>
            </Link>
          ) : (
            <span className="text-xs font-medium text-[#4B4B4B]">
              {profileType === 'business' ? 'Employee Profile' : 'Personal Templates'}
            </span>
          )}
        </div>

        {missingCompanyName && (
          <div
            role="status"
            className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
              <span>
                Complete your company profile first. Publishing is disabled until your company name is saved.
              </span>
            </div>
            <Link
              to="/dashboard/company"
              className="px-3.5 py-1.5 rounded-full bg-amber-900 text-white text-xs font-medium hover:bg-amber-800 transition-colors"
            >
              Go to Company Profile →
            </Link>
          </div>
        )}

        {/* Mobile Stepper & Expandable Step Switcher (< lg) */}
        <div className="lg:hidden pb-5 relative">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIsMobileStepSwitcherOpen((prev) => !prev)}
              aria-expanded={isMobileStepSwitcherOpen}
              className="inline-flex items-center gap-2 min-h-[44px] pr-2 text-left text-xs font-medium uppercase tracking-[0.04em] text-[#202C3F] disabled:opacity-50 cursor-pointer"
            >
              <span>
                Step {currentStepIndex + 1} of {tabList.length} · {activeTabShort}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#4B4B4B] transition-transform duration-200 ${isMobileStepSwitcherOpen ? 'rotate-180' : ''
                  }`}
              />
            </button>
            <span className="text-xs font-medium text-[#4B4B4B]">{progressPercent}%</span>
          </div>

          {/* Segmented Progress Line */}
          <div
            className="grid gap-1.5 w-full"
            style={{ gridTemplateColumns: `repeat(${tabList.length}, minmax(0, 1fr))` }}
          >
            {tabList.map((tab, idx) => {
              const isFilled = idx <= currentStepIndex;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={isBusy}
                  aria-label={tab.label}
                  onClick={() => {
                    setActiveTab(tab.id as any);
                    setIsMobileStepSwitcherOpen(false);
                  }}
                  className="py-2 flex items-center focus:outline-none cursor-pointer disabled:opacity-50"
                >
                  <span
                    className={`w-full h-1.5 rounded-full transition-colors ${isFilled ? 'bg-[#202C3F]' : 'bg-[#DCE2EA]'
                      }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Mobile Step Switcher Dropdown */}
          {isMobileStepSwitcherOpen && (
            <div className="mt-2 p-2 rounded-2xl bg-[#ffffff] shadow-xl flex flex-col gap-1 z-30 relative">
              {tabList.map((tab, idx) => {
                const isCurrent = idx === currentStepIndex;
                const isCompleted = idx < currentStepIndex;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setActiveTab(tab.id as any);
                      setIsMobileStepSwitcherOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl flex items-center justify-between text-left text-[15px] transition-colors cursor-pointer ${isCurrent
                      ? 'bg-[#202C3F] text-[#ffffff] font-medium'
                      : 'text-[#202C3F] hover:bg-[#F3F4F6]'
                      }`}
                  >
                    <span>{tab.label}</span>
                    {isCompleted && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Segmented Stepper (>= lg) */}
        <nav aria-label="Studio Progress" className="hidden lg:block pb-6">
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: `repeat(${tabList.length}, minmax(0, 1fr))` }}
          >
            {tabList.map((tab, idx) => {
              const isCompleted = currentStepIndex > idx;
              const isCurrent = currentStepIndex === idx;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => setActiveTab(tab.id as any)}
                  className="flex flex-col gap-2 text-left group cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                >
                  <div
                    className={`h-1 w-full rounded-full transition-colors duration-200 ${isCurrent || isCompleted
                      ? 'bg-[#202C3F]'
                      : 'bg-[#DCE2EA] group-hover:bg-[#CBD5E1]'
                      }`}
                  />
                  <span
                    className={`text-xs sm:text-sm font-medium tracking-[0.01em] transition-colors flex items-center gap-1.5 ${isCurrent
                      ? 'text-[#202C3F] font-semibold'
                      : isCompleted
                        ? 'text-[#4B4B4B]'
                        : 'text-[#4B4B4B] opacity-75 group-hover:opacity-100 group-hover:text-[#202C3F]'
                      }`}
                  >
                    {isCompleted && <Check className="w-3.5 h-3.5 text-[#202C3F] shrink-0" />}
                    <span>{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Main Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Form & Controls */}
          <div className="lg:col-span-7 max-w-[680px] w-full flex flex-col gap-4 pb-10 lg:pb-6">
            {/* Step Top Navigation (Back / Next) */}
            <div className="flex items-center justify-end gap-2">
              {prevTab && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setActiveTab(prevTab.id as any)}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-full border border-[#DCE2EA] bg-white text-sm font-medium text-[#3B475B] hover:text-[#202C3F] hover:bg-[#F3F4F6] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
              )}

              {nextTab && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setActiveTab(nextTab.id as any)}
                  className="inline-flex items-center gap-2 min-h-[40px] px-6 rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-sm font-medium text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <span>Next</span>
                </button>
              )}
            </div>

            {/* Validation Summary Banner */}
            {hasValidationErrors && (
              <div
                role="alert"
                className="rounded-2xl bg-[#ffdad6] text-[#93000a] px-5 py-3.5 flex items-center gap-3"
              >
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p className="text-[14px] font-medium">
                  Please fix the highlighted required fields before publishing.
                </p>
              </div>
            )}

            {/* STEP 1: THEME & STYLE */}
            {activeTab === 'theme' && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <h2 className="text-[22px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#202C3F]">
                    Step 1 — Select Visual Identity Template
                  </h2>

                </div>

                {/* Compact Colour-Combo Swatch Picker: 3 in a row on desktop, horizontal scroll with peek on mobile */}
                <div className="flex sm:grid sm:grid-cols-3 gap-3 overflow-x-auto sm:overflow-visible snap-x snap-mandatory py-1 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none">
                  {filteredTemplates.map((tpl: any) => {
                    const canonical = canonicalTemplateId(tpl.id);
                    const isSelected =
                      templateId === canonical ||
                      templateId === canonicalTemplateId(tpl.slug) ||
                      templateId === tpl.id;
                    const defaults = getTemplateDefaultThemeConfig(canonical);
                    const rawCustom = isSelected ? themeColors : (themeCustomizations[canonical] || {});
                    const cardColors: any = { ...defaults, ...rawCustom };

                    const bgColor = tpl.defaultColors?.background || cardColors.background;
                    const surfaceColor =
                      tpl.defaultColors?.surface || cardColors.surface || cardColors.cardBackground;
                    const accentColor =
                      tpl.defaultColors?.primary || cardColors.accent || cardColors.primary;
                    const textColor = tpl.defaultColors?.text || cardColors.text;

                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTheme(tpl.id)}
                        className={`relative group text-left flex flex-col p-2.5 rounded-xl w-[240px] shrink-0 sm:w-auto sm:shrink snap-start transition-all duration-150 focus:outline-none cursor-pointer ${isSelected
                          ? 'ring-2 ring-[#202C3F] bg-[#ffffff]'
                          : 'bg-[#F3F4F6] hover:ring-1 hover:ring-[#64748B]'
                          }`}
                      >
                        {isSelected && (
                          <span className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-[#202C3F] text-[#ffffff] flex items-center justify-center">
                            <Check className="w-3 h-3 stroke-[2.5]" />
                          </span>
                        )}

                        {tpl.id === 'corporate-blue' ? (
                          <div
                            className="w-full h-[140px] bg-white rounded-xl border border-[#DCE5F2] p-3.5 flex flex-col justify-between"
                            style={{ fontFamily: "'Source Sans 3', sans-serif" }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <div
                                  className="w-10 h-10 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[16px] font-bold text-[#0F172A]"
                                  style={{ fontFamily: "'Outfit', sans-serif" }}
                                >
                                  Aa
                                </div>
                                <div
                                  className="w-10 h-10 rounded-lg bg-[#1D4ED8] flex items-center justify-center text-[15px] font-bold text-white"
                                  style={{ fontFamily: "'Outfit', sans-serif" }}
                                >
                                  Aa
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-bold tracking-wider">
                                FREE
                              </span>
                            </div>
                            <div>
                              <p
                                className="text-[14px] font-bold text-[#0F172A] leading-tight"
                                style={{ fontFamily: "'Outfit', sans-serif" }}
                              >
                                Corporate Blue
                              </p>
                              <p className="text-[11px] text-[#475569] mt-0.5 truncate">
                                Confident · Cover band &amp; sticky bar
                              </p>
                            </div>
                          </div>
                        ) : tpl.id === 'terracotta-craft' ? (
                          <div
                            className="w-full h-[140px] bg-[#FAF3EA] rounded-xl border border-[#E5D7C5] p-3.5 flex flex-col justify-between"
                            style={{ fontFamily: "'DM Sans', sans-serif" }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <div
                                  className="w-10 h-10 rounded-xl bg-[#F2E5D5] flex items-center justify-center text-[16px] font-bold text-[#261B16]"
                                  style={{ fontFamily: "'Fraunces', serif" }}
                                >
                                  Aa
                                </div>
                                <div className="w-10 h-10 rounded-xl bg-[#B84A32] flex items-center justify-center text-[15px] font-bold text-[#FAF3EA]">
                                  Aa
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-[#4F5D3B] text-[#FAF3EA] text-[10px] font-bold tracking-wider">
                                PRO
                              </span>
                            </div>
                            <div>
                              <p
                                className="text-[14px] font-bold text-[#261B16] leading-tight"
                                style={{ fontFamily: "'Fraunces', serif" }}
                              >
                                Terracotta Craft
                              </p>
                              <p className="text-[11px] text-[#6E5649] mt-0.5 truncate">
                                Warm · D2C &amp; local brand
                              </p>
                            </div>
                          </div>
                        ) : tpl.id === 'obsidian-split' ? (
                          <div
                            className="w-full h-[140px] bg-[#09090B] rounded-xl border border-[#27272A] p-3.5 flex flex-col justify-between"
                            style={{ fontFamily: "'Work Sans', sans-serif" }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <div
                                  className="w-10 h-10 rounded-lg bg-[#18181B] border border-[#27272A] flex items-center justify-center text-[15px] font-extrabold text-[#FAFAFA]"
                                  style={{ fontFamily: "'Syne', sans-serif" }}
                                >
                                  Aa
                                </div>
                                <div
                                  className="w-10 h-10 rounded-lg bg-[#A3E635] flex items-center justify-center text-[15px] font-extrabold text-[#09090B]"
                                  style={{ fontFamily: "'Syne', sans-serif" }}
                                >
                                  Aa
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-[#A3E635] text-[#09090B] text-[10px] font-bold tracking-wider">
                                PRO
                              </span>
                            </div>
                            <div>
                              <p
                                className="text-[14px] font-extrabold text-[#FAFAFA] leading-tight"
                                style={{ fontFamily: "'Syne', sans-serif" }}
                              >
                                Obsidian Split
                              </p>
                              <p className="text-[11px] text-[#A1A1AA] mt-0.5 truncate">
                                Bold · Asymmetric &amp; lime accent
                              </p>
                            </div>
                          </div>
                        ) : (
                          <>
                            <TemplatePaletteSwatch
                              templateId={tpl.id}
                              slug={tpl.slug}
                              defaultColors={tpl.defaultColors}
                              overrideColors={rawCustom}
                              size="lg"
                            />

                            {/* Compact Template Metadata */}
                            <div className="mt-2.5 flex flex-col gap-0.5 min-w-0">
                              <div className="flex items-center justify-between gap-2 min-w-0">
                                <span className="text-[14px] font-semibold text-[#202C3F] truncate">
                                  {tpl.name}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-[#e7e8e9] text-[#4B4B4B] text-xs font-medium uppercase tracking-[0.04em] shrink-0">
                                  {(tpl.requiredPlanId || 'Free').toUpperCase()}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-[#4B4B4B] min-w-0">
                                {/* <span className="capitalize font-medium shrink-0">{tpl.category}</span> */}
                                {/* <span aria-hidden="true">·</span> */}
                                {/* <span className="truncate">{tpl.description}</span> */}
                              </div>
                            </div>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Profile Display Settings (Compact 5 Toggle Rows with thin dividers) */}
                <div className="flex flex-col gap-3">
                  <div>
                    <h3 className="text-[18px] leading-snug font-semibold tracking-[-0.01em] text-[#202C3F]">
                      Profile Display Settings
                    </h3>
                    {/* <p className="text-[14px] text-[#4B4B4B] mt-0.5">
                        Control optional visual sections on your public profile. Empty sections are hidden automatically.
                      </p> */}
                  </div>

                  <div className="flex flex-col divide-y divide-[#DCE2EA]">
                    {[
                      ...(profileType === 'personal'
                        ? [
                          // {
                          //   label: 'Cinematic Intro Curtain',
                          //   desc: 'Animated arrival sequence on first tap',
                          //   checked: showIntroOverlay,
                          //   setter: setShowIntroOverlay,
                          // },
                        ]
                        : []),
                      {
                        label: 'Ventures',
                        desc: 'Showcase companies, boards, and studios',
                        checked: showVentures,
                        setter: setShowVentures,
                        checked: isCompanyMode ? visibility.showVentures : showVentures,
                        setter: (val: boolean) => {
                          setShowVentures(val);
                          setVisibility((prev) => ({ ...prev, showVentures: val }));
                        },
                      },
                      ...(profileType === 'personal'
                        ? [
                          {
                            label: 'Education Line',
                            desc: 'Display alma mater and academic credentials',
                            checked: showEducation,
                            setter: setShowEducation,
                          },
                        ]
                        : []),
                      {
                        label: 'UPI Payment Card',
                        desc: 'Instant QR and handle for seamless settlements',
                        checked: showUpi,
                        setter: setShowUpi,
                      },
                      ...(profileType === 'personal'
                        ? [
                          {
                            label: 'Production Slate Footer',
                            desc: 'Subtle studio colophon at the base of your card',
                            checked: showFooterSlate,
                            setter: setShowFooterSlate,
                          },
                        ]
                        : []),
                    ].map((toggle) => (
                      <div
                        key={toggle.label}
                        className="flex items-center justify-between gap-4 py-2.5 min-h-[56px]"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="text-[15px] font-medium text-[#202C3F]">
                            {toggle.label}
                          </span>
                          <span className="text-xs sm:text-[13px] text-[#4B4B4B] truncate">
                            {toggle.desc}
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={toggle.checked}
                          aria-label={toggle.label}
                          onClick={() => toggle.setter(!toggle.checked)}
                          className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-1 transition-colors duration-200 ${toggle.checked ? 'bg-[#202C3F]' : 'bg-[#DCE2EA]'
                            }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 rounded-full transition-transform duration-200 ${toggle.checked
                              ? 'translate-x-5 bg-[#ffffff]'
                              : 'translate-x-0 bg-[#4B4B4B]'
                              }`}
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: BUSINESS COMPANY MODE IDENTITY */}
            {activeTab === 'identity' && profileType === 'business' && isCompanyMode && (
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[22px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#202C3F]">
                      Company Identity
                    </h2>
                    <p className="text-[13px] text-[#5A5D65] mt-1">
                      Auto-filled from your Company profile. Edits apply only to this profile unless you enable syncing below.
                    </p>
                  </div>
                  {companyData?.company && (
                    <button
                      type="button"
                      onClick={() => syncFromCompanyDetails('identity')}
                      className="text-xs font-medium text-[#202C3F] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                    >
                      Reset to company details
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Company Name *
                    </Label>
                    <Input
                      value={displayName}
                      onChange={(e) => {
                        setDisplayName(e.target.value);
                        if (fieldErrors.displayName) {
                          setFieldErrors((prev) => ({ ...prev, displayName: undefined }));
                        }
                      }}
                      placeholder="e.g. Webzio Technologies"
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                    />
                    {fieldErrors.displayName && (
                      <p className="text-xs text-[#ba1a1a]">{fieldErrors.displayName}</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Company Tagline
                    </Label>
                    <Input
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder="e.g. Digital Product Engineering"
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    Profile Handle / URL (/b/{slug || 'company'}) *
                  </Label>
                  <UsernameInput
                    value={slug}
                    onChange={setSlug}
                    isLocked={Boolean(profile?.usernameLocked)}
                    onAvailabilityChange={(avail) => setIsUsernameAvailable(avail)}
                  />
                  {fieldErrors.slug && <p className="text-xs text-[#ba1a1a]">{fieldErrors.slug}</p>}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <ImageUploadField
                    label="Company Logo"
                    value={avatarUrl}
                    onChange={setAvatarUrl}
                    category="logo"
                    enableCrop
                    cropAspectRatio={avatarCropSpec.aspectRatio}
                  />
                  <ImageUploadField
                    label="Cover Image"
                    value={coverUrl}
                    onChange={setCoverUrl}
                    category="cover"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    About Company
                  </Label>
                  <Textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={4}
                    placeholder="Describe what your company does..."
                    className="rounded-xl bg-[#ffffff] border-[#CBD5E1] p-3.5 text-[15px] text-[#202C3F]"
                  />
                </div>

                <label className="inline-flex items-center gap-2.5 pt-1 text-[13px] font-medium text-[#202C3F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={updateCompanyDetailsToo}
                    onChange={(e) => setUpdateCompanyDetailsToo(e.target.checked)}
                    className="rounded border-[#CBD5E1]"
                  />
                  <span>Update company details too (sync edits back to main Company Profile)</span>
                </label>
              </div>
            )}

            {/* STEP 2: BUSINESS EMPLOYEE IDENTITY */}
            {activeTab === 'identity' && profileType === 'business' && !isCompanyMode && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">

                  <h2 className="text-[22px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#202C3F]">
                    Assign team member &amp; identity
                  </h2>
                  {/* <p className="text-[14px] sm:text-[15px] text-[#4B4B4B]">
                      Company details are shared automatically from your Company Profile.
                    </p> */}
                </div>

                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Assigned Team Member *
                    </Label>
                    <select
                      value={assignedTeamMemberId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setAssignedTeamMemberId(nextId);
                        const member = (teamMembersData?.items || []).find((m: any) => m.id === nextId);
                        if (member) {
                          if (!displayName.trim() && member.fullName) setDisplayName(member.fullName);
                          if (!designation.trim() && member.designation) setDesignation(member.designation);
                          if (!workEmail.trim() && member.email) setWorkEmail(member.email);
                          if (!directPhone.trim() && member.phone) setDirectPhone(member.phone);
                          if (!employeeCode.trim() && member.employeeId) setEmployeeCode(member.employeeId);
                        }
                        if (fieldErrors.assignedTeamMemberId) {
                          setFieldErrors((prev) => ({ ...prev, assignedTeamMemberId: undefined }));
                        }
                      }}
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border border-[#CBD5E1] px-3.5 text-[15px] text-[#202C3F]"
                    >
                      <option value="">Select a team member...</option>
                      {(teamMembersData?.items || [])
                        .filter((m: any) => m.status === 'ACTIVE')
                        .map((m: any) => (
                          <option key={m.id} value={m.id}>
                            {m.fullName} — {m.designation} ({m.email})
                          </option>
                        ))}
                    </select>
                    {fieldErrors.assignedTeamMemberId && (
                      <p className="text-xs text-[#ba1a1a]">{fieldErrors.assignedTeamMemberId}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Full Name *
                      </Label>
                      <Input
                        value={displayName}
                        onChange={(e) => {
                          setDisplayName(e.target.value);
                          if (fieldErrors.displayName) {
                            setFieldErrors((prev) => ({ ...prev, displayName: undefined }));
                          }
                        }}
                        placeholder="e.g. Priya Nair"
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                      />
                      {fieldErrors.displayName && (
                        <p className="text-xs text-[#ba1a1a]">{fieldErrors.displayName}</p>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Designation * (required to publish)
                      </Label>
                      <Input
                        value={designation}
                        onChange={(e) => {
                          setDesignation(e.target.value);
                          if (fieldErrors.designation) {
                            setFieldErrors((prev) => ({ ...prev, designation: undefined }));
                          }
                        }}
                        placeholder="e.g. Senior Solutions Architect"
                        maxLength={80}
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                      />
                      {fieldErrors.designation && (
                        <p className="text-xs text-[#ba1a1a]">{fieldErrors.designation}</p>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Department
                      </Label>
                      <Input
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g. Enterprise Sales"
                        maxLength={60}
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                      />
                      {fieldErrors.department && (
                        <p className="text-xs text-[#ba1a1a]">{fieldErrors.department}</p>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Employee Code (internal only)
                      </Label>
                      <Input
                        value={employeeCode}
                        onChange={(e) => setEmployeeCode(e.target.value)}
                        placeholder="e.g. EMP-042"
                        maxLength={64}
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                      />
                      <p className="text-[11px] text-[#4B4B4B]">Never shown on the public profile.</p>
                    </div>
                  </div>

                  <ImageUploadField
                    label="Employee Photo"
                    value={avatarUrl}
                    onChange={(url) => setAvatarUrl(url)}
                    category="avatar"
                    enableCrop
                    cropAspectRatio={avatarCropSpec.aspectRatio}
                    cropAspectLabel={avatarCropSpec.label}
                    cropMaxDimension={avatarCropSpec.maxDimension}
                  />
                  {fieldErrors.avatarUrl && (
                    <p className="text-xs text-[#ba1a1a]">{fieldErrors.avatarUrl}</p>
                  )}

                  <UsernameInput
                    value={slug}
                    onChange={(val) => {
                      setSlug(val);
                      if (fieldErrors.slug) setFieldErrors((prev) => ({ ...prev, slug: undefined }));
                    }}
                    isLocked={Boolean(profile?.usernameLocked)}
                    originalUsername={profile?.slug}
                    onAvailabilityChange={setIsUsernameAvailable}
                  />
                  {fieldErrors.slug && (
                    <p className="text-xs text-[#ba1a1a]">{fieldErrors.slug}</p>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3: BUSINESS COMPANY MODE CONTACT */}
            {activeTab === 'contact' && profileType === 'business' && isCompanyMode && (
              <div className="flex flex-col gap-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[22px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#202C3F]">
                      Company Contacts &amp; Departments
                    </h2>
                    <p className="text-[13px] text-[#5A5D65] mt-1">
                      Customize numbers, departments, and key people for this company profile.
                    </p>
                  </div>
                  {companyData?.company && (
                    <button
                      type="button"
                      onClick={() => syncFromCompanyDetails('contact')}
                      className="text-xs font-medium text-[#202C3F] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                    >
                      Reset to company details
                    </button>
                  )}
                </div>

                <CompanyContactsTab
                  mainPhone={directPhone}
                  setMainPhone={setDirectPhone}
                  secondaryPhone={companySecondaryPhone}
                  setSecondaryPhone={setCompanySecondaryPhone}
                  whatsapp={whatsapp}
                  setWhatsapp={setWhatsapp}
                  generalEmail={workEmail}
                  setGeneralEmail={setWorkEmail}
                  additionalEmails={companyAdditionalEmails}
                  setAdditionalEmails={setCompanyAdditionalEmails}
                  website={website}
                  setWebsite={setWebsite}
                  contacts={companyOverrideContacts}
                  setContacts={setCompanyOverrideContacts}
                  people={companyOverridePeople}
                  setPeople={setCompanyOverridePeople}
                  onDirty={() => { }}
                  fieldErrors={fieldErrors}
                />
              </div>
            )}

            {/* STEP 3: BUSINESS EMPLOYEE CONTACT */}
            {activeTab === 'contact' && profileType === 'business' && !isCompanyMode && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">

                  <h2 className="text-[22px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#202C3F]">
                    Employee contact channels
                  </h2>

                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Direct Phone
                    </Label>
                    <Input
                      value={directPhone}
                      onChange={(e) => {
                        setDirectPhone(e.target.value);
                        if (fieldErrors.directPhone) setFieldErrors((prev) => ({ ...prev, directPhone: undefined }));
                      }}
                      placeholder="+91 98765 43210"
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                    />
                    {fieldErrors.directPhone && (
                      <p className="text-xs text-[#ba1a1a]">{fieldErrors.directPhone}</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      WhatsApp
                    </Label>
                    <Input
                      value={whatsapp}
                      onChange={(e) => {
                        setWhatsapp(e.target.value);
                        if (fieldErrors.whatsapp) setFieldErrors((prev) => ({ ...prev, whatsapp: undefined }));
                      }}
                      placeholder="+91 98765 43210"
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                    />
                    {fieldErrors.whatsapp && (
                      <p className="text-xs text-[#ba1a1a]">{fieldErrors.whatsapp}</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Work Email
                    </Label>
                    <Input
                      type="email"
                      value={workEmail}
                      onChange={(e) => {
                        setWorkEmail(e.target.value);
                        if (fieldErrors.workEmail) setFieldErrors((prev) => ({ ...prev, workEmail: undefined }));
                      }}
                      placeholder="priya@company.com"
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                    />
                    {fieldErrors.workEmail && (
                      <p className="text-xs text-[#ba1a1a]">{fieldErrors.workEmail}</p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Phone Extension (digits only, max 6)
                    </Label>
                    <Input
                      value={phoneExtension}
                      onChange={(e) => {
                        setPhoneExtension(e.target.value);
                        if (fieldErrors.phoneExtension) setFieldErrors((prev) => ({ ...prev, phoneExtension: undefined }));
                      }}
                      maxLength={6}
                      placeholder="e.g. 204"
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                    />
                    {fieldErrors.phoneExtension && (
                      <p className="text-xs text-[#ba1a1a]">{fieldErrors.phoneExtension}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5: BUSINESS EMPLOYEE VISIBILITY */}
            {activeTab === 'visibility' && profileType === 'business' && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    05 / Company Section Visibility
                  </span>
                  <h2 className="text-[22px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#202C3F]">
                    Choose what appears on this card
                  </h2>
                  <p className="text-[14px] sm:text-[15px] text-[#4B4B4B]">
                    Sections with no company data are automatically disabled.
                  </p>
                </div>

                {companyLoading ? (
                  <div className="space-y-3" data-testid="visibility-loading-skeleton">
                    {Array.from({ length: 7 }).map((_, i) => (
                      <div key={i} className="h-14 rounded-xl bg-[#F3F4F6] animate-pulse" />
                    ))}
                  </div>
                ) : (
                  <div className="divide-y divide-[#DCE2EA]">
                    {
                      (() => {
                        const branchesCount = companyData?.branches?.length || 0;
                        const venturesCount = companyData?.ventures?.length || 0;
                        const effectiveContactsList =
                          companyOverrideContacts.length > 0
                            ? companyOverrideContacts
                            : companyData?.contacts || [];
                        const branchesList = companyData?.branches || [];
                        const venturesList = companyData?.ventures || [];
                        const catalogueCount = companyData?.catalogueItems?.length || 0;
                        const socialsCount = (companyData?.company?.socialLinks || []).filter((s: any) => s?.url?.trim()).length;
                        const hoursList = Array.isArray(companyData?.company?.businessHours) ? companyData.company.businessHours : [];
                        const configuredHoursCount = hoursList.filter((h: any) => !h.closed || Boolean(h.open)).length;
                        const hasAbout = Boolean(companyData?.company?.about?.trim());
                        const hasAbout = Boolean((bio || companyData?.company?.about)?.trim());
                        const hasDirectCoords = Boolean(
                          (directPhone || companyData?.company?.mainPhone)?.trim() ||
                          (workEmail || companyData?.company?.generalEmail)?.trim() ||
                          (website || companyData?.company?.website)?.trim() ||
                          (locationOverride || companyData?.company?.addressLine1)?.trim(),
                        );
                        const hasGst = Boolean(companyData?.company?.gstNumber?.trim());
                        const hasUpi = Boolean(upiId.trim());

                        const toggleHiddenId = (
                          listKey: 'hiddenContactIds' | 'hiddenPersonIds' | 'hiddenBranchIds' | 'hiddenVentureIds',
                          itemId: string,
                        ) => {
                          setVisibility((prev) => {
                            const current = Array.isArray(prev[listKey]) ? prev[listKey] : [];
                            const next = current.includes(itemId)
                              ? current.filter((x) => x !== itemId)
                              : [...current, itemId];
                            return { ...prev, [listKey]: next };
                          });
                        };

                        const sections: Array<{
                          key: string;
                          label: string;
                          hasData: boolean;
                          checked: boolean;
                          onToggle: () => void;
                          desc: string;
                          addLink?: { to: string; label: string };
                          items?: Array<{ id: string; label: string; sub?: string }>;
                          hiddenKey?: 'hiddenContactIds' | 'hiddenPersonIds' | 'hiddenBranchIds' | 'hiddenVentureIds';
                        }> = [
                            {
                              key: 'showAbout' as const,
                              label: 'Show Company About',
                              key: 'showDepartments',
                              label: 'Department Contacts',
                              hasData: effectiveContactsList.length > 0,
                              checked: visibility.showDepartments,
                              onToggle: () =>
                                setVisibility((prev) => ({ ...prev, showDepartments: !prev.showDepartments })),
                              desc:
                                effectiveContactsList.length > 0
                                  ? `${effectiveContactsList.length} department contact(s)`
                                  : 'No data added yet',
                              addLink: { to: '/dashboard/company', label: 'Edit company' },
                              items: effectiveContactsList
                                .filter((c: any) => c && c.id)
                                .map((c: any) => ({ id: c.id, label: c.label, sub: c.phone })),
                              hiddenKey: 'hiddenContactIds',
                            },
                            {
                              key: 'showPeople',
                              label: 'Key People',
                              hasData: effectivePreviewPeople.length > 0,
                              checked: visibility.showPeople,
                              onToggle: () =>
                                setVisibility((prev) => ({ ...prev, showPeople: !prev.showPeople })),
                              desc:
                                effectivePreviewPeople.length > 0
                                  ? `${effectivePreviewPeople.length} team member(s)`
                                  : 'No data added yet',
                              addLink: { to: '/dashboard/teams', label: 'Teams' },
                              items: effectivePreviewPeople
                                .filter((person: any) => person && person.id)
                                .map((person: any) => ({
                                  id: person.id,
                                  label: person.name,
                                  sub: person.position,
                                })),
                              hiddenKey: 'hiddenPersonIds',
                            },
                            {
                              key: 'showAbout',
                              label: 'About',
                              hasData: hasAbout,
                              desc: hasAbout ? 'Company About text configured' : 'Add this in Company',
                              checked: visibility.showAbout,
                              onToggle: () =>
                                setVisibility((prev) => ({ ...prev, showAbout: !prev.showAbout })),
                              desc: hasAbout ? 'Company About text configured' : 'No data added yet',
                              addLink: { to: '/dashboard/company', label: 'Edit company' },
                            },
                            {
                              key: 'showBranches' as const,
                              label: 'Show Branches',
                              hasData: branchesCount > 0,
                              desc: branchesCount > 0 ? `${branchesCount} branch${branchesCount === 1 ? '' : 'es'}` : 'Add this in Company',
                              key: 'showDirectCoordinates',
                              label: 'Direct Coordinates',
                              hasData: hasDirectCoords,
                              checked: visibility.showDirectCoordinates,
                              onToggle: () =>
                                setVisibility((prev) => ({
                                  ...prev,
                                  showDirectCoordinates: !prev.showDirectCoordinates,
                                })),
                              desc: hasDirectCoords ? 'Address, phone, email, or website' : 'No data added yet',
                              addLink: { to: '/dashboard/company', label: 'Edit company' },
                            },
                            {
                              key: 'showVentures' as const,
                              label: 'Show Ventures',
                              hasData: venturesCount > 0,
                              desc: venturesCount > 0 ? `${venturesCount} venture${venturesCount === 1 ? '' : 's'}` : 'Add this in Company',
                              key: 'showBranches',
                              label: 'Branches',
                              hasData: branchesList.length > 0,
                              checked: visibility.showBranches,
                              onToggle: () =>
                                setVisibility((prev) => ({ ...prev, showBranches: !prev.showBranches })),
                              desc:
                                branchesList.length > 0
                                  ? `${branchesList.length} branch${branchesList.length === 1 ? '' : 'es'}`
                                  : 'No data added yet',
                              addLink: { to: '/dashboard/company', label: 'Edit company' },
                              items: branchesList
                                .filter((b: any) => b && b.id)
                                .map((b: any) => ({ id: b.id, label: b.name, sub: b.city || b.address })),
                              hiddenKey: 'hiddenBranchIds',
                            },
                            {
                              key: 'showCatalogue' as const,
                              label: 'Show Products & Catalogue',
                              hasData: catalogueCount > 0,
                              desc: catalogueCount > 0 ? `${catalogueCount} catalogue item${catalogueCount === 1 ? '' : 's'}` : 'Add this in Company',
                              key: 'showVentures',
                              label: 'Ventures',
                              hasData: venturesList.length > 0,
                              checked: isCompanyMode ? visibility.showVentures : showVentures,
                              onToggle: () => {
                                const next = !visibility.showVentures;
                                setShowVentures(next);
                                setVisibility((prev) => ({ ...prev, showVentures: next }));
                              },
                              desc:
                                venturesList.length > 0
                                  ? `${venturesList.length} venture${venturesList.length === 1 ? '' : 's'}`
                                  : 'No data added yet',
                              addLink: { to: '/dashboard/company', label: 'Edit company' },
                              items: venturesList
                                .filter((v: any) => v && v.id)
                                .map((v: any) => ({ id: v.id, label: v.name, sub: v.role })),
                              hiddenKey: 'hiddenVentureIds',
                            },
                            {
                              key: 'showCompanySocials' as const,
                              label: 'Show Company Socials',
                              hasData: socialsCount > 0,
                              desc: socialsCount > 0 ? `${socialsCount} social${socialsCount === 1 ? '' : 's'}` : 'Add this in Company',
                              key: 'showCatalogue',
                              label: 'Products & Catalogue',
                              hasData: catalogueCount > 0,
                              checked: visibility.showCatalogue,
                              onToggle: () =>
                                setVisibility((prev) => ({ ...prev, showCatalogue: !prev.showCatalogue })),
                              desc:
                                catalogueCount > 0
                                  ? `${catalogueCount} catalogue item${catalogueCount === 1 ? '' : 's'}`
                                  : 'No data added yet',
                              addLink: { to: '/dashboard/company', label: 'Edit company' },
                            },
                            {
                              key: 'showBusinessHours' as const,
                              label: 'Show Business Hours',
                              key: 'showBusinessHours',
                              label: 'Business Hours',
                              hasData: configuredHoursCount > 0,
                              desc: configuredHoursCount > 0 ? `${configuredHoursCount} day${configuredHoursCount === 1 ? '' : 's'} configured` : 'Add this in Company',
                              checked: visibility.showBusinessHours,
                              onToggle: () =>
                                setVisibility((prev) => ({
                                  ...prev,
                                  showBusinessHours: !prev.showBusinessHours,
                                })),
                              desc:
                                configuredHoursCount > 0
                                  ? `${configuredHoursCount} day${configuredHoursCount === 1 ? '' : 's'} configured`
                                  : 'No data added yet',
                              addLink: { to: '/dashboard/company', label: 'Edit company' },
                            },
                            {
                              key: 'showGst' as const,
                              label: 'Show GST Number',
                              key: 'showUpi',
                              label: 'UPI Payment',
                              hasData: hasUpi,
                              checked: showUpi,
                              onToggle: () => setShowUpi((prev) => !prev),
                              desc: hasUpi ? `UPI ID: ${upiId}` : 'No data added yet',
                            },
                            {
                              key: 'showGst',
                              label: 'GST Number',
                              hasData: hasGst,
                              desc: hasGst ? 'GST number configured' : 'Add this in Company',
                              checked: visibility.showGst,
                              onToggle: () =>
                                setVisibility((prev) => ({ ...prev, showGst: !prev.showGst })),
                              desc: hasGst ? 'GST number configured' : 'No data added yet',
                              addLink: { to: '/dashboard/company', label: 'Edit company' },
                            },
                            ...(isCompanyMode
                              ? [
                                {
                                  key: 'showDepartments' as const,
                                  label: 'Show Department Contacts',
                                  hasData:
                                    (companyOverrideContacts.length || companyData?.contacts?.length || 0) > 0,
                                  desc:
                                    (companyOverrideContacts.length || companyData?.contacts?.length || 0) > 0
                                      ? `${companyOverrideContacts.length || companyData?.contacts?.length || 0} department contact(s)`
                                      : 'Add in Contacts & Departments',
                                },
                                {
                                  key: 'showPeople' as const,
                                  label: 'Show Key People & Positions',
                                  hasData:
                                    (companyOverridePeople.length || companyData?.people?.length || 0) > 0,
                                  desc:
                                    (companyOverridePeople.length || companyData?.people?.length || 0) > 0
                                      ? `${companyOverridePeople.length || companyData?.people?.length || 0} person(s)`
                                      : 'Add in Contacts & Departments',
                                },
                              ]
                              : []),
                            {
                              key: 'showCompanySocials',
                              label: 'Company Socials',
                              hasData: socialsCount > 0,
                              checked: visibility.showCompanySocials,
                              onToggle: () =>
                                setVisibility((prev) => ({
                                  ...prev,
                                  showCompanySocials: !prev.showCompanySocials,
                                })),
                              desc:
                                socialsCount > 0
                                  ? `${socialsCount} social${socialsCount === 1 ? '' : 's'}`
                                  : 'No data added yet',
                              addLink: { to: '/dashboard/company', label: 'Edit company' },
                            },
                          ];
                      })().map((item) => {
                        const checked = visibility[item.key] && item.hasData;
                        return sections.map((item) => {
                          const checked = item.checked && item.hasData;
                          const disabled = !item.hasData;
                          const hiddenIds = item.hiddenKey ? visibility[item.hiddenKey] || [] : [];
                          return (
                                <div key={item.key} className="py-3">
                                  <div className="flex items-center justify-between gap-4">
                                    <div className="min-w-0">
                                      <p className="text-[15px] font-medium text-[#202C3F]">{item.label}</p>
                                      <p className="text-xs text-[#4B4B4B]">
                                        {item.desc}
                                        {!item.hasData && item.addLink && (
                                          <>
                                            {' · '}
                                            <Link
                                              to={item.addLink.to}
                                              className="font-medium text-[#202C3F] underline underline-offset-2"
                                            >
                                              {item.addLink.label}
                                            </Link>
                                          </>
                                        )}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={checked && !disabled}
                                      disabled={disabled}
                                      onClick={item.onToggle}
                                      className={`relative inline-flex h-7 w-12 shrink-0 rounded-full p-1 transition-colors duration-200 ${disabled
                                          ? 'bg-[#DCE2EA] opacity-50 cursor-not-allowed'
                                          : checked
                                            ? 'bg-[#202C3F] cursor-pointer'
                                            : 'bg-[#DCE2EA] cursor-pointer'
                                        }`}
                                    >
                                      <span
                                        className={`pointer-events-none inline-block h-5 w-5 rounded-full transition-transform duration-200 ${checked && !disabled
                                            ? 'translate-x-5 bg-[#ffffff]'
                                            : 'translate-x-0 bg-[#4B4B4B]'
                                          }`}
                                      />
                                    </button>
                                  </div>

                                  {checked && item.items && item.items.length > 0 && item.hiddenKey && (
                                    <div className="mt-2.5 pl-3 border-l-2 border-[#DCE2EA] space-y-1.5">
                                      {item.items.map((sub) => {
                                        const isVisible = !hiddenIds.includes(sub.id);
                                        return (
                                          <label
                                            key={sub.id}
                                            className="flex items-center justify-between gap-3 py-1 text-[13px] text-[#202C3F] cursor-pointer"
                                          >
                                            <span className="truncate">
                                              {sub.label}
                                              {sub.sub ? (
                                                <span className="text-[#4B4B4B] ml-1.5 text-[12px]">
                                                  · {sub.sub}
                                                </span>
                                              ) : null}
                                            </span>
                                            <input
                                              type="checkbox"
                                              checked={isVisible}
                                              onChange={() => toggleHiddenId(item.hiddenKey!, sub.id)}
                                              className="h-4 w-4 rounded border-[#CBD5E1] accent-[#202C3F] cursor-pointer shrink-0"
                                            />
                                          </label>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  role="switch"
                                  aria-checked={checked && !disabled}
                                  disabled={disabled}
                                  onClick={() =>
                                    setVisibility((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                                  }
                                  className={`relative inline-flex h-7 w-12 shrink-0 rounded-full p-1 transition-colors duration-200 ${disabled
                                    ? 'bg-[#DCE2EA] opacity-50 cursor-not-allowed'
                                    : checked
                                      ? 'bg-[#202C3F] cursor-pointer'
                                      : 'bg-[#DCE2EA] cursor-pointer'
                                    }`}
                                >
                                  <span
                                    className={`pointer-events-none inline-block h-5 w-5 rounded-full transition-transform duration-200 ${checked && !disabled
                                      ? 'translate-x-5 bg-[#ffffff]'
                                      : 'translate-x-0 bg-[#4B4B4B]'
                                      }`}
                                  />
                                </button>
                                </div>
                              </div>
            );
                          });
                        })()
                      }
          </div>
                  )}
        </div>
              )}

        {/* STEP 2: IDENTITY & BASIC CONTACT (Personal Profile) */}
        {activeTab === 'identity' && profileType === 'personal' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              {/* <span className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      02 / Physical &amp; Digital Persona
                    </span> */}
              <h2 className="text-[22px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#202C3F]">
                Define your signature presence.
              </h2>
              {/* <p className="text-[14px] sm:text-[15px] text-[#4B4B4B]">
                        Every detail below shapes both your NFC card’s digital handshake and your live visiting profile.
                      </p> */}
            </div>

            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    Full Display Name *
                  </Label>
                  <Input
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      if (fieldErrors.displayName) {
                        setFieldErrors((prev) => ({ ...prev, displayName: undefined }));
                      }
                    }}
                    aria-invalid={Boolean(fieldErrors.displayName)}
                    placeholder="e.g. Alex Morgan"
                    className={`h-9 rounded-lg px-3 text-[13px] text-[#202C3F] ${fieldErrors.displayName
                      ? 'bg-[#ffdad6]/25 border-[#ba1a1a]'
                      : 'bg-[#ffffff] border-[#CBD5E1]'
                      }`}
                  />
                  {fieldErrors.displayName && (
                    <p className="text-xs text-[#ba1a1a] flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldErrors.displayName}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <UsernameInput
                    value={slug}
                    onChange={(val) => {
                      setSlug(val);
                      if (fieldErrors.slug) {
                        setFieldErrors((prev) => ({ ...prev, slug: undefined }));
                      }
                    }}
                    originalUsername={profile?.slug}
                    isLocked={Boolean(profile?.usernameLocked)}
                    label="Username *"
                    placeholder="john"
                    onAvailabilityChange={setIsUsernameAvailable}
                    hasError={Boolean(fieldErrors.slug)}
                  />
                  {fieldErrors.slug && (
                    <p className="text-xs text-[#ba1a1a] flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{fieldErrors.slug}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    Professional Headline / Role
                  </Label>
                  <Input
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Managing Director • Nova Technologies"
                    className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    Location
                  </Label>
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="London, UK or Bengaluru, India"
                    className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                  />
                </div>
              </div>

              <ImageUploadField
                label="Profile Photo / Avatar"
                value={avatarUrl}
                onChange={setAvatarUrl}
                category="avatar"
                enableCrop
                cropAspectRatio={avatarCropSpec.aspectRatio}
                cropAspectLabel={avatarCropSpec.label}
                cropMaxDimension={avatarCropSpec.maxDimension}
                placeholder="https://images.unsplash.com/photo-..."
              />

              <div className="flex flex-col gap-1.5">
                <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                  Bio / About Profile
                </Label>
                <Textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={3}
                  placeholder="Short intro about your work, expertise, or brand..."
                  className="rounded-xl bg-[#ffffff] border-[#CBD5E1] p-4 text-[15px] text-[#202C3F] resize-none"
                />
              </div>
            </div>

            {/* Hairline Divider */}
            <div className="h-[1px] w-full bg-[#DCE2EA]" />

            {/* Direct Contact & Payment */}
            <div className="flex flex-col gap-4">
              <h3 className="text-[18px] leading-snug font-semibold tracking-[-0.01em] text-[#202C3F]">
                Direct Contact &amp; Payment
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    Phone Number
                  </Label>
                  <Input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98200 12345"
                    className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    WhatsApp Number
                  </Label>
                  <Input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+91 98200 12345"
                    className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    Business Email
                  </Label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@example.com"
                    className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                  />
                </div>
                {templateId !== 'cinematic-noir' && (
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Website
                    </Label>
                    <Input
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://example.com"
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                    />
                  </div>
                )}
              </div>

              {profileType === 'personal' && (
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    Education (Optional)
                  </Label>
                  <Input
                    value={education}
                    onChange={(e) => setEducation(e.target.value)}
                    placeholder="e.g. Business Administration"
                    className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                  />
                </div>
              )}

              {/* UPI Payment & QR Section */}
              <div className="rounded-2xl bg-[#F3F4F6] p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium uppercase tracking-[0.04em] text-[#202C3F]">
                    UPI Payment &amp; QR
                  </span>
                  <button
                    type="button"
                    onClick={() => handleGenerateUpiQr()}
                    className="inline-flex items-center gap-2 px-4 min-h-[38px] rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-xs font-medium text-[#ffffff] transition-colors cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Generate QR</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      UPI ID / Payee VPA
                    </Label>
                    <Input
                      value={upiId}
                      onChange={(e) => {
                        setUpiId(e.target.value);
                        setUpiQrDataUrl(null);
                        setUpiQrError(null);
                      }}
                      placeholder="name@upi"
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 font-mono text-[14px] text-[#202C3F]"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Payee Name
                    </Label>
                    <Input
                      value={upiPayeeName}
                      onChange={(e) => {
                        setUpiPayeeName(e.target.value);
                        setUpiQrDataUrl(null);
                        setUpiQrError(null);
                      }}
                      placeholder="Payee display name"
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 text-[15px] text-[#202C3F]"
                    />
                  </div>
                </div>

                {upiQrError && (
                  <p className="text-xs text-[#ba1a1a] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{upiQrError}</span>
                  </p>
                )}

                {upiQrDataUrl && (
                  <div className="flex items-center gap-4 pt-1">
                    <div className="w-24 h-24 rounded-2xl bg-[#ffffff] p-2 shadow-sm shrink-0">
                      <img src={upiQrDataUrl} alt="Generated UPI QR" className="w-full h-full object-contain" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-[14px] font-semibold text-[#202C3F]">UPI QR Ready</p>
                      <p className="text-xs font-mono text-[#4B4B4B] truncate">{upiId.trim()}</p>
                      <p className="text-xs text-[#4B4B4B]">
                        Synced to live preview &amp; saved with profile.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: SOCIAL CHANNELS */}
        {activeTab === 'socials' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                {/* <span className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                          {profileType === 'business' ? '04 — Personal Links & Bio' : '03 — Network Presence'}
                        </span> */}
                <h2 className="text-[22px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#202C3F]">
                  {profileType === 'business' ? 'Personal Links & Bio' : 'Social & Channel Links'}
                </h2>

              </div>
              <button
                type="button"
                disabled={profileType === 'business' && socialLinks.length >= 8}
                onClick={handleAddSocial}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-xs sm:text-sm font-medium text-[#ffffff] transition-colors shrink-0 self-start sm:self-auto cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
                <span>Add Channel</span>
              </button>
            </div>

            {profileType === 'business' && (
              <div className="flex flex-col gap-4 pb-2">
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    Employee Bio (max 500)
                  </Label>
                  <Textarea
                    rows={3}
                    maxLength={500}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Short personal bio..."
                    className="rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 py-3 text-[15px] text-[#202C3F]"
                  />
                  {fieldErrors.bio && <p className="text-xs text-[#ba1a1a]">{fieldErrors.bio}</p>}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                    Location Override (optional)
                  </Label>
                  <Input
                    value={locationOverride}
                    onChange={(e) => setLocationOverride(e.target.value)}
                    placeholder="Overrides company city/address on this employee card"
                    className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3">
              {socialLinks.map((item, idx) => {
                const platformCfg = getSocialPlatform(item.platform) || SOCIAL_PLATFORMS[0];
                const rawUsername = item.username ?? extractSocialUsername(item.platform, item.url);
                const validation = rawUsername
                  ? validateSocialUsername(item.platform, rawUsername)
                  : { valid: false, username: '', error: undefined };
                const generated = rawUsername
                  ? buildSocialProfileUrl(item.platform, rawUsername)
                  : null;

                return (
                  <div
                    key={idx}
                    className="p-3.5 sm:p-4 rounded-2xl bg-[#F3F4F6] flex flex-col gap-2"
                  >
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <select
                        value={item.platform}
                        onChange={(e) => handleUpdateSocial(idx, 'platform', e.target.value)}
                        className="min-h-[44px] sm:w-48 rounded-full bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] font-medium text-[#202C3F] shrink-0"
                      >
                        {SOCIAL_PLATFORMS.map((p) => {
                          const isUsedElsewhere = socialLinks.some(
                            (other, otherIdx) => otherIdx !== idx && other.platform === p.id,
                          );
                          return (
                            <option key={p.id} value={p.id} disabled={isUsedElsewhere}>
                              {p.name}
                            </option>
                          );
                        })}
                      </select>

                      <Input
                        type="text"
                        value={rawUsername}
                        onChange={(e) => handleUpdateSocial(idx, 'username', e.target.value)}
                        placeholder={`Enter ${platformCfg.name} username`}
                        className="flex-1 min-h-[44px] rounded-full bg-[#ffffff] border-[#CBD5E1] px-4 text-[15px] text-[#202C3F]"
                      />

                      <div className="flex items-center justify-end gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveItem(socialLinks, setSocialLinks, idx, -1)}
                          disabled={idx === 0}
                          className="w-10 h-10 rounded-full flex items-center justify-center text-[#4B4B4B] hover:bg-[#e7e8e9] hover:text-[#202C3F] disabled:opacity-30 transition-colors cursor-pointer"
                          title="Move Up"
                          aria-label="Move channel up"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveItem(socialLinks, setSocialLinks, idx, 1)}
                          disabled={idx === socialLinks.length - 1}
                          className="w-10 h-10 rounded-full flex items-center justify-center text-[#4B4B4B] hover:bg-[#e7e8e9] hover:text-[#202C3F] disabled:opacity-30 transition-colors cursor-pointer"
                          title="Move Down"
                          aria-label="Move channel down"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSocial(idx)}
                          className="w-10 h-10 rounded-full flex items-center justify-center text-[#4B4B4B] hover:bg-[#ffdad6] hover:text-[#93000a] transition-colors cursor-pointer"
                          title="Remove"
                          aria-label="Remove channel"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {generated ? (
                      <p className="text-xs font-mono text-[#4B4B4B] truncate px-2">
                        Link: <span className="text-[#202C3F]">{generated.url}</span>
                      </p>
                    ) : validation.error ? (
                      <p className="text-xs text-[#ba1a1a] px-2">{validation.error}</p>
                    ) : null}
                  </div>
                );
              })}

              {socialLinks.length === 0 && (
                <div className="py-8 flex flex-col gap-2">
                  <p className="text-[14px] sm:text-[15px] text-[#4B4B4B]">
                    No social media links added yet.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 4: VENTURES & COMPANIES (Personal Only) */}
        {activeTab === 'businesses' && profileType === 'personal' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                {/* <span className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        04 / Portfolio
                      </span> */}
                <h2 className="text-[22px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#202C3F]">
                  Ventures &amp; Companies
                </h2>
                {/* <p className="text-[14px] sm:text-[15px] text-[#4B4B4B]">
                        Add, reorder, or edit ventures displayed in your profile
                      </p> */}
              </div>
              <button
                type="button"
                onClick={handleAddBusiness}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-xs sm:text-sm font-medium text-[#ffffff] transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Venture</span>
              </button>
            </div>

            <div className="h-[1px] w-full bg-[#DCE2EA]" />

            <div className="flex flex-col divide-y divide-[#DCE2EA]">
              {businesses.map((biz, idx) => (
                <div key={biz.id || idx} className="py-5 first:pt-0 flex flex-col gap-4">
                  {/* Venture Header Row */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Venture {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveItem(businesses, setBusinesses, idx, -1)}
                        disabled={idx === 0}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-[#4B4B4B] hover:bg-[#e7e8e9] hover:text-[#202C3F] disabled:opacity-30 transition-colors cursor-pointer"
                        title="Move Up"
                        aria-label="Move venture up"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveItem(businesses, setBusinesses, idx, 1)}
                        disabled={idx === businesses.length - 1}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-[#4B4B4B] hover:bg-[#e7e8e9] hover:text-[#202C3F] disabled:opacity-30 transition-colors cursor-pointer"
                        title="Move Down"
                        aria-label="Move venture down"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBusinesses(businesses.filter((_, i) => i !== idx))}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-[#4B4B4B] hover:bg-[#ffdad6] hover:text-[#93000a] transition-colors ml-1 cursor-pointer"
                        title="Delete Venture"
                        aria-label="Delete venture"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Row 1: Name + Role */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Venture / Company Name *
                      </Label>
                      <Input
                        value={biz.companyName || biz.name || ''}
                        onChange={(e) => {
                          const nextName = e.target.value;
                          setBusinesses((prev) =>
                            prev.map((item, itemIdx) =>
                              itemIdx === idx
                                ? { ...item, companyName: nextName, name: nextName }
                                : item,
                            ),
                          );
                        }}
                        placeholder="e.g. Nova Technologies"
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 text-[15px] text-[#202C3F] w-full"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 min-w-0">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Role / Designation
                      </Label>
                      <Input
                        value={biz.jobTitle || biz.tagline || ''}
                        onChange={(e) => {
                          const nextRole = e.target.value;
                          setBusinesses((prev) =>
                            prev.map((item, itemIdx) =>
                              itemIdx === idx
                                ? { ...item, jobTitle: nextRole, tagline: nextRole }
                                : item,
                            ),
                          );
                        }}
                        placeholder="e.g. Founder & CEO"
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 text-[15px] text-[#202C3F] w-full"
                      />
                    </div>
                  </div>

                  {/* Row 2: Company Logo */}
                  <ImageUploadField
                    label="Company Logo"
                    value={biz.logoUrl || ''}
                    onChange={(nextUrl) => {
                      setBusinesses((prev) =>
                        prev.map((item, itemIdx) =>
                          itemIdx === idx ? { ...item, logoUrl: nextUrl } : item,
                        ),
                      );
                    }}
                    category="logo"
                    placeholder="https://example.com/logo.png"
                    compact
                  />

                  {/* Row 3: Description, Website, Location */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Short Description (Optional)
                      </Label>
                      <Input
                        value={biz.description || ''}
                        onChange={(e) => {
                          const nextDesc = e.target.value;
                          setBusinesses((prev) =>
                            prev.map((item, itemIdx) =>
                              itemIdx === idx ? { ...item, description: nextDesc } : item,
                            ),
                          );
                        }}
                        placeholder="Brief summary of venture"
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 text-[15px] text-[#202C3F] w-full"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 min-w-0">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Website URL
                      </Label>
                      <Input
                        type="url"
                        value={biz.websiteUrl || biz.businessWebsite || biz.website || ''}
                        onChange={(e) => {
                          const nextWeb = e.target.value;
                          setBusinesses((prev) =>
                            prev.map((item, itemIdx) =>
                              itemIdx === idx
                                ? {
                                  ...item,
                                  websiteUrl: nextWeb,
                                  businessWebsite: nextWeb,
                                  website: nextWeb,
                                }
                                : item,
                            ),
                          );
                        }}
                        placeholder="https://example.com"
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 font-mono text-[13px] text-[#202C3F] w-full"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5 min-w-0">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Location (Optional)
                      </Label>
                      <Input
                        value={biz.address || biz.businessAddress || ''}
                        onChange={(e) => {
                          const nextLoc = e.target.value;
                          setBusinesses((prev) =>
                            prev.map((item, itemIdx) =>
                              itemIdx === idx
                                ? {
                                  ...item,
                                  address: nextLoc,
                                  businessAddress: nextLoc,
                                }
                                : item,
                            ),
                          );
                        }}
                        placeholder="e.g. Kozhikode, Kerala"
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 text-[15px] text-[#202C3F] w-full"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {businesses.length === 0 && (
                <div className="py-8 flex flex-col items-start gap-5">
                  <p className="text-[14px] sm:text-[15px] text-[#4B4B4B] max-w-md">
                    No ventures added yet. Add your companies or ventures to showcase them on your profile.
                  </p>
                  <button
                    type="button"
                    onClick={handleAddBusiness}
                    className="inline-flex items-center gap-2.5 px-6 min-h-[44px] rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-xs sm:text-sm font-medium text-[#ffffff] transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add First Venture</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 5: PRODUCTS & CATALOGUE (Moved to Company Profile) */}
        {false && activeTab === 'catalogue' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                  05 / Catalogue
                </span>
                <h2 className="text-[22px] sm:text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#202C3F]">
                  Products &amp; Service Catalogue
                </h2>
                <p className="text-[14px] sm:text-[15px] text-[#4B4B4B]">
                  Display items with pricing, images, and enquiry buttons
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddCatalogue}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-xs sm:text-sm font-medium text-[#ffffff] transition-colors shrink-0 self-start sm:self-auto cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="flex flex-col divide-y divide-[#DCE2EA]">
              {catalogue.map((item, idx) => (
                <div key={item.id || idx} className="py-5 first:pt-0 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Item #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCatalogue(catalogue.filter((_, i) => i !== idx))}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-[#4B4B4B] hover:bg-[#ffdad6] hover:text-[#93000a] transition-colors cursor-pointer"
                      title="Delete Item"
                      aria-label="Delete item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Item Title *
                      </Label>
                      <Input
                        value={item.title || ''}
                        onChange={(e) => {
                          const updated = [...catalogue];
                          updated[idx].title = e.target.value;
                          setCatalogue(updated);
                        }}
                        placeholder="e.g. Executive NFC Card"
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 text-[15px]"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Type
                      </Label>
                      <select
                        value={item.type || item.itemType || 'product'}
                        onChange={(e) => {
                          const updated = [...catalogue];
                          updated[idx].type = e.target.value;
                          updated[idx].itemType = e.target.value;
                          setCatalogue(updated);
                        }}
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 text-[15px] text-[#202C3F]"
                      >
                        <option value="product">Product</option>
                        <option value="service">Service</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Price
                      </Label>
                      <Input
                        value={item.price || ''}
                        onChange={(e) => {
                          const updated = [...catalogue];
                          updated[idx].price = e.target.value;
                          setCatalogue(updated);
                        }}
                        placeholder="₹2,499"
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 text-[15px]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                      Description
                    </Label>
                    <Input
                      value={item.description || ''}
                      onChange={(e) => {
                        const updated = [...catalogue];
                        updated[idx].description = e.target.value;
                        setCatalogue(updated);
                      }}
                      placeholder="Short product or service summary"
                      className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 text-[15px]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Image URL
                      </Label>
                      <Input
                        value={item.imageUrl || ''}
                        onChange={(e) => {
                          const updated = [...catalogue];
                          updated[idx].imageUrl = e.target.value;
                          setCatalogue(updated);
                        }}
                        placeholder="https://..."
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 font-mono text-[13px]"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B]">
                        Action URL (WhatsApp or Link)
                      </Label>
                      <Input
                        value={item.actionUrl || ''}
                        onChange={(e) => {
                          const updated = [...catalogue];
                          updated[idx].actionUrl = e.target.value;
                          setCatalogue(updated);
                        }}
                        placeholder="https://wa.me/..."
                        className="min-h-[44px] rounded-xl bg-[#ffffff] border-[#CBD5E1] px-3.5 font-mono text-[13px]"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {catalogue.length === 0 && (
                <div className="py-8">
                  <p className="text-[14px] sm:text-[15px] text-[#4B4B4B]">
                    No catalogue products or services added.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* Right Column: Sticky Live Smartphone Preview (Desktop >= lg) */}
      <aside className="hidden lg:flex lg:col-span-5 lg:sticky lg:top-20 flex-col items-center">
        <span className="text-xs font-medium uppercase tracking-[0.04em] text-[#4B4B4B] mb-4">
          Live Smartphone Preview
        </span>
        <SmartphoneSimulator profile={livePreviewData} templateId={templateId} />
      </aside>
  </div>
          </div >
      </main >

  {/* Mobile Fixed Bottom Action Bar (< lg) */ }
  < div className = "lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#F3F4F6]/90 backdrop-blur-xl px-4 py-3 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.06)]" >
    <div className="flex items-center gap-2 max-w-lg mx-auto">
      <button
        type="button"
        onClick={() => setIsLookModalOpen(true)}
        className="min-h-[44px] px-3.5 rounded-full bg-[#E5E7EB] hover:bg-[#DCE2EA] text-[#202C3F] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
      >
        <Eye className="w-4 h-4" />
        <span>Preview</span>
      </button>

      <button
        type="button"
        onClick={() => handleSaveAction('draft')}
        disabled={isBusy}
        className="flex-1 min-h-[44px] px-3.5 rounded-full bg-[#e7e8e9] hover:bg-[#DCE2EA] text-[#202C3F] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        {isSavingDraft ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Saving...</span>
          </>
        ) : (
          <span>Save Draft</span>
        )}
      </button>

      <button
        type="button"
        onClick={() => handleSaveAction('publish')}
        disabled={isBusy || missingCompanyName}
        title={missingCompanyName ? 'Complete your company profile first' : undefined}
        className="flex-1 min-h-[44px] px-4 rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-[#ffffff] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        {isPublishing ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Publishing...</span>
          </>
        ) : (
          <span>Publish</span>
        )}
      </button>
    </div>
      </div >

  {/* Mobile Full-Height Preview Bottom Sheet */ }
{
  isLookModalOpen && (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm">
      <div
        className="absolute inset-0"
        onClick={() => setIsLookModalOpen(false)}
      />

      <div className="relative z-10 w-full sm:max-w-md h-[94dvh] sm:h-[85vh] bg-[#ffffff] text-[#202C3F] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="w-full flex justify-center pt-3 pb-1 shrink-0 bg-[#F3F4F6]">
          <div className="w-10 h-1 rounded-full bg-[#CBD5E1]" />
        </div>

        <div className="px-5 py-3 bg-[#F3F4F6] border-b border-[#DCE2EA] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#202C3F] shrink-0" />
            <span className="text-xs font-medium uppercase tracking-[0.04em] text-[#202C3F]">
              Live Smartphone Preview
            </span>
            <span className="text-xs text-[#4B4B4B] font-mono truncate">
              /{slug || 'preview'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsLookModalOpen(false)}
            className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-[#4B4B4B] hover:bg-[#e7e8e9] hover:text-[#202C3F] transition-colors cursor-pointer"
            title="Close Preview"
            aria-label="Close Preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-black scrollbar-none">
          <ProfileRenderer key={templateId} profile={livePreviewData} />
        </div>

        <div className="p-3.5 bg-[#F3F4F6] border-t border-[#DCE2EA] flex items-center justify-between gap-2.5 shrink-0 pb-safe">
          <button
            type="button"
            onClick={() => setIsLookModalOpen(false)}
            className="flex-1 min-h-[44px] px-4 rounded-full bg-[#e7e8e9] hover:bg-[#DCE2EA] text-[#202C3F] text-xs font-medium transition-colors text-center cursor-pointer"
          >
            Back to Editing
          </button>

          <button
            type="button"
            onClick={() => {
              setIsLookModalOpen(false);
              handleSaveAction('publish');
            }}
            disabled={isBusy}
            className="flex-1 min-h-[44px] px-5 rounded-full bg-[#202C3F] hover:bg-[#151E2C] text-[#ffffff] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isPublishing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Publishing...</span>
              </>
            ) : (
              <span>Publish</span>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
    </div >
  );
}
