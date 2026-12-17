import { and, asc, eq, isNull, ne } from 'drizzle-orm';
import * as schema from '../../database/schema';
import {
  DEFAULT_PROFILE_VISIBILITY,
  type ProfileVisibilityConfig,
} from '../../database/schema/companies';
import {
  type FieldValidationErrorItem,
  normalizeHttpUrl,
  normalizePhoneToE164,
  sanitizeOptionalText,
  stripHtmlAndControl,
  throwFieldValidationErrors,
  validateEmailAddress,
  validateEmployeeSlug,
  validatePhoneExtension,
} from '../companies/company-validation';

export interface NormalizedEmployeeFields {
  displayName?: string;
  designation?: string | null;
  department?: string | null;
  employeeCode?: string | null;
  directPhone?: string | null;
  whatsapp?: string | null;
  workEmail?: string | null;
  phoneExtension?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  locationOverride?: string | null;
  assignedTeamMemberId?: string | null;
  personalSocials?: Array<{ platform: string; url: string }>;
  visibility?: ProfileVisibilityConfig;
}

export function normalizeVisibility(
  raw: unknown,
  fallback: ProfileVisibilityConfig = DEFAULT_PROFILE_VISIBILITY,
): ProfileVisibilityConfig {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const ids = (key: 'hiddenContactIds' | 'hiddenPersonIds' | 'hiddenBranchIds' | 'hiddenVentureIds') => {
    const list = src[key] ?? fallback[key];
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : [];
  };
  return {
    hiddenContactIds: ids('hiddenContactIds'),
    hiddenPersonIds: ids('hiddenPersonIds'),
    hiddenBranchIds: ids('hiddenBranchIds'),
    hiddenVentureIds: ids('hiddenVentureIds'),
    showDirectCoordinates: src.showDirectCoordinates === undefined
      ? fallback.showDirectCoordinates ?? true : Boolean(src.showDirectCoordinates),
    showAbout: src.showAbout !== undefined ? Boolean(src.showAbout) : fallback.showAbout,
    showBranches: src.showBranches !== undefined ? Boolean(src.showBranches) : fallback.showBranches,
    showVentures: src.showVentures !== undefined ? Boolean(src.showVentures) : fallback.showVentures,
    showCatalogue: src.showCatalogue !== undefined ? Boolean(src.showCatalogue) : fallback.showCatalogue,
    showCompanySocials:
      src.showCompanySocials !== undefined
        ? Boolean(src.showCompanySocials)
        : fallback.showCompanySocials,
    showBusinessHours:
      src.showBusinessHours !== undefined
        ? Boolean(src.showBusinessHours)
        : fallback.showBusinessHours,
    showGst: src.showGst !== undefined ? Boolean(src.showGst) : fallback.showGst,
    showDepartments:
      src.showDepartments !== undefined
        ? Boolean(src.showDepartments)
        : fallback.showDepartments ?? true,
    showPeople:
      src.showPeople !== undefined
        ? Boolean(src.showPeople)
        : fallback.showPeople ?? true,
  };
}

export function validateAndNormalizeBusinessEmployeeDraft(
  data: Record<string, unknown>,
  isCreate: boolean,
): NormalizedEmployeeFields {
  const errors: FieldValidationErrorItem[] = [];
  const result: NormalizedEmployeeFields = {};

  if (isCreate || data.displayName !== undefined) {
    const cleanName = stripHtmlAndControl(String(data.displayName || ''));
    if (isCreate && !cleanName) {
      errors.push({ field: 'displayName', message: 'Full name is required.' });
    } else if (cleanName && (cleanName.length < 2 || cleanName.length > 80)) {
      errors.push({ field: 'displayName', message: 'Full name must be 2–80 characters.' });
    }
    if (cleanName) result.displayName = cleanName;
  }

  if (data.designation !== undefined || data.headline !== undefined) {
    const rawDesig = data.designation !== undefined ? data.designation : data.headline;
    result.designation = sanitizeOptionalText(rawDesig, 'designation', 80, errors);
  }

  if (data.department !== undefined) {
    result.department = sanitizeOptionalText(data.department, 'department', 60, errors);
  }

  if (data.employeeCode !== undefined) {
    result.employeeCode = sanitizeOptionalText(data.employeeCode, 'employeeCode', 64, errors);
  }

  if (data.bio !== undefined) {
    result.bio = sanitizeOptionalText(data.bio, 'bio', 500, errors);
  }

  if (data.locationOverride !== undefined) {
    result.locationOverride = sanitizeOptionalText(
      data.locationOverride,
      'locationOverride',
      255,
      errors,
    );
  }

  if (data.avatarUrl !== undefined) {
    const avatarRes = normalizeHttpUrl(data.avatarUrl, { requireCloudinary: true });
    if (!avatarRes.ok) errors.push({ field: 'avatarUrl', message: avatarRes.message });
    else result.avatarUrl = avatarRes.value;
  }

  if (data.directPhone !== undefined || data.phone !== undefined || data.phoneNumber !== undefined) {
    const rawPhone =
      data.directPhone !== undefined
        ? data.directPhone
        : data.phone !== undefined
          ? data.phone
          : data.phoneNumber;
    const phoneRes = normalizePhoneToE164(rawPhone);
    if (!phoneRes.ok) errors.push({ field: 'directPhone', message: phoneRes.message });
    else result.directPhone = phoneRes.value;
  }

  if (data.whatsapp !== undefined || data.whatsappNumber !== undefined) {
    const rawWa = data.whatsapp !== undefined ? data.whatsapp : data.whatsappNumber;
    const waRes = normalizePhoneToE164(rawWa);
    if (!waRes.ok) errors.push({ field: 'whatsapp', message: waRes.message });
    else result.whatsapp = waRes.value;
  }

  if (data.workEmail !== undefined || data.email !== undefined) {
    const rawEmail = data.workEmail !== undefined ? data.workEmail : data.email;
    const emailRes = validateEmailAddress(rawEmail);
    if (!emailRes.ok) errors.push({ field: 'workEmail', message: emailRes.message });
    else result.workEmail = emailRes.value;
  }

  if (data.phoneExtension !== undefined) {
    const extRes = validatePhoneExtension(data.phoneExtension);
    if (!extRes.ok) errors.push({ field: 'phoneExtension', message: extRes.message });
    else result.phoneExtension = extRes.value;
  }

  if (data.assignedTeamMemberId !== undefined) {
    const rawMemberId = data.assignedTeamMemberId
      ? stripHtmlAndControl(String(data.assignedTeamMemberId))
      : null;
    result.assignedTeamMemberId = rawMemberId || null;
  }

  if (data.personalSocials !== undefined || data.socialLinks !== undefined) {
    const rawSocials =
      data.personalSocials !== undefined ? data.personalSocials : data.socialLinks;
    if (!Array.isArray(rawSocials)) {
      errors.push({ field: 'personalSocials', message: 'Personal socials must be a list.' });
    } else if (rawSocials.length > 8) {
      errors.push({ field: 'personalSocials', message: 'Maximum 8 personal social links allowed.' });
    } else {
      const cleaned: Array<{ platform: string; url: string }> = [];
      rawSocials.forEach((item: any, idx: number) => {
        const platform = stripHtmlAndControl(String(item?.platform || '')).toLowerCase();
        if (!platform) {
          errors.push({
            field: `personalSocials.${idx}.platform`,
            message: 'Social platform is required.',
          });
          return;
        }
        const urlRes = normalizeHttpUrl(item?.url || item?.username);
        if (!urlRes.ok || !urlRes.value) {
          errors.push({
            field: `personalSocials.${idx}.url`,
            message: urlRes.ok ? 'URL is required.' : urlRes.message,
          });
          return;
        }
        cleaned.push({ platform, url: urlRes.value });
      });
      result.personalSocials = cleaned;
    }
  }

  if (data.visibility !== undefined) {
    result.visibility = normalizeVisibility(data.visibility);
  }

  if (errors.length > 0) {
    throwFieldValidationErrors(errors);
  }

  return result;
}

export async function syncTeamMemberAssignment(
  tx: any,
  ownerId: string,
  profileId: string,
  assignedTeamMemberId: string | null | undefined,
): Promise<void> {
  if (assignedTeamMemberId === undefined) return;

  // Clear previous team member link to this profile (if reassigning or unassigning)
  await tx
    .update(schema.teamMembers)
    .set({ profileId: null, updatedAt: new Date() })
    .where(
      and(
        eq(schema.teamMembers.businessAccountId, ownerId),
        eq(schema.teamMembers.profileId, profileId),
        assignedTeamMemberId ? ne(schema.teamMembers.id, assignedTeamMemberId) : undefined,
      ),
    );

  if (!assignedTeamMemberId) return;

  const [member] = await tx
    .select()
    .from(schema.teamMembers)
    .where(
      and(
        eq(schema.teamMembers.id, assignedTeamMemberId),
        eq(schema.teamMembers.businessAccountId, ownerId),
        eq(schema.teamMembers.status, 'ACTIVE'),
      ),
    )
    .limit(1);

  if (!member) {
    throwFieldValidationErrors([
      {
        field: 'assignedTeamMemberId',
        message: 'Selected team member was not found or is inactive.',
      },
    ]);
  }

  await tx
    .update(schema.teamMembers)
    .set({ profileId, updatedAt: new Date() })
    .where(eq(schema.teamMembers.id, member.id));

  if (member.nfcCardId) {
    await tx
      .update(schema.cards)
      .set({ profileId, updatedAt: new Date() })
      .where(eq(schema.cards.id, member.nfcCardId));
  }
}

export async function validateBusinessProfileForPublish(
  db: any,
  profile: typeof schema.profiles.$inferSelect,
): Promise<void> {
  const errors: FieldValidationErrorItem[] = [];

  // 1. Company must exist with name and at least one contact method (mainPhone, generalEmail, or website)
  let company: typeof schema.companies.$inferSelect | undefined;
  if (profile.companyId) {
    const [c] = await db
      .select()
      .from(schema.companies)
      .where(
        and(
          eq(schema.companies.id, profile.companyId),
          isNull(schema.companies.deletedAt),
        ),
      )
      .limit(1);
    company = c;
  } else {
    const [c] = await db
      .select()
      .from(schema.companies)
      .where(
        and(
          eq(schema.companies.businessAccountId, profile.ownerId),
          isNull(schema.companies.deletedAt),
        ),
      )
      .limit(1);
    company = c;
  }

  if (!company || !company.name?.trim()) {
    errors.push({
      field: 'companyId',
      message: 'Complete your company profile first before publishing.',
    });
  } else if (profile.businessProfileType === 'company') {
    const fields = profile.customFields?.companyOverride as Record<string, unknown> | undefined;
    const contact = ['mainPhone', 'generalEmail', 'website', 'whatsapp'].some(key => {
      const value = fields?.[key] !== undefined ? fields[key] : company[key as keyof typeof company];
      return typeof value === 'string' && value.trim().length > 0;
    });
    if (!contact) errors.push({ field: 'directPhone', message: 'Add a company phone, WhatsApp, email or website before publishing.' });
  } else if (!company.mainPhone && !company.generalEmail && !company.website) {
    errors.push({
      field: 'companyId',
      message: 'Company must have at least one of main phone, general email, or website.',
    });
  }

  // A company page has no employee assignment, designation or personal contacts.
  if (profile.businessProfileType === 'company') {
    const name = profile.displayName?.trim() || '';
    if (name.length < 2 || name.length > 128) {
      errors.push({ field: 'displayName', message: 'Enter a company name of 2–128 characters.' });
    }
    const slug = validateEmployeeSlug(profile.slug);
    if (!slug.ok) errors.push({ field: 'slug', message: slug.message || 'Invalid username.' });
    if (errors.length) throwFieldValidationErrors(errors);
    return;
  }

  // 2. Employee full name 2-80
  const displayName = (profile.displayName || '').trim();
  if (displayName.length < 2 || displayName.length > 80) {
    errors.push({ field: 'displayName', message: 'Full name is required (2–80 characters).' });
  }

  // 3. Employee designation 2-80
  const designation = (profile.designation || profile.headline || '').trim();
  if (designation.length < 2 || designation.length > 80) {
    errors.push({ field: 'designation', message: 'Designation is required to publish (2–80 characters).' });
  }

  // 4. Valid slug
  const slugRes = validateEmployeeSlug(profile.slug);
  if (!slugRes.ok) {
    errors.push({ field: 'slug', message: slugRes.message });
  }

  // 5. Assigned active team member
  const memberId = profile.assignedTeamMemberId;
  if (!memberId) {
    errors.push({ field: 'assignedTeamMemberId', message: 'Assign an active team member before publishing.' });
  } else {
    const [member] = await db
      .select({ id: schema.teamMembers.id })
      .from(schema.teamMembers)
      .where(
        and(
          eq(schema.teamMembers.id, memberId),
          eq(schema.teamMembers.businessAccountId, profile.ownerId),
          eq(schema.teamMembers.status, 'ACTIVE'),
        ),
      )
      .limit(1);
    if (!member) {
      errors.push({ field: 'assignedTeamMemberId', message: 'Assigned team member is invalid or inactive.' });
    }
  }

  // 6. At least one of directPhone, whatsapp, or workEmail
  const hasDirectPhone = Boolean((profile.directPhone || profile.phone || '').trim());
  const hasWhatsapp = Boolean((profile.whatsapp || '').trim());
  const hasWorkEmail = Boolean((profile.workEmail || profile.email || '').trim());
  if (!hasDirectPhone && !hasWhatsapp && !hasWorkEmail) {
    errors.push({
      field: 'directPhone',
      message: 'Provide at least one contact method (direct phone, WhatsApp, or work email).',
    });
  }

  if (errors.length > 0) {
    throwFieldValidationErrors(errors);
  }
}

export async function composePublicBusinessSnapshot(
  db: any,
  profile: typeof schema.profiles.$inferSelect,
  baseSnapshot: Record<string, any>,
): Promise<Record<string, any>> {
  // Only the filtered company fields belong in the public snapshot.
  if (baseSnapshot.customFields?.companyOverride) {
    const { companyOverride: _private, ...publicFields } = baseSnapshot.customFields;
    baseSnapshot = { ...baseSnapshot, customFields: publicFields };
  }
  if (!profile.companyId) {
    // Legacy business profile without companyId: preserve exact existing rendering, still strip internal fields
    const { employeeCode: _ec, ...rest } = baseSnapshot;
    return rest;
  }

  const [company] = await db
    .select()
    .from(schema.companies)
    .where(
      and(
        eq(schema.companies.id, profile.companyId),
        isNull(schema.companies.deletedAt),
      ),
    )
    .limit(1);

  if (!company) {
    const { employeeCode: _ec, ...rest } = baseSnapshot;
    return rest;
  }

  const vis = normalizeVisibility(profile.visibility);
  const isCompanyMode = profile.businessProfileType === 'company';
  const companyOverride =
    isCompanyMode &&
    profile.customFields &&
    typeof profile.customFields === 'object' &&
    profile.customFields.companyOverride &&
    typeof profile.customFields.companyOverride === 'object'
      ? (profile.customFields.companyOverride as Record<string, any>)
      : null;

  const [branches, ventures, catalogueItems, companyContactsRows, companyPeopleRows, teamMembersRows] = await Promise.all([
    vis.showBranches
      ? db
          .select()
          .from(schema.companyBranches)
          .where(
            and(
              eq(schema.companyBranches.companyId, company.id),
              isNull(schema.companyBranches.deletedAt),
            ),
          )
          .orderBy(asc(schema.companyBranches.sortOrder), asc(schema.companyBranches.createdAt))
      : Promise.resolve([]),
    vis.showVentures
      ? db
          .select()
          .from(schema.companyVentures)
          .where(
            and(
              eq(schema.companyVentures.companyId, company.id),
              isNull(schema.companyVentures.deletedAt),
            ),
          )
          .orderBy(asc(schema.companyVentures.sortOrder), asc(schema.companyVentures.createdAt))
      : Promise.resolve([]),
    vis.showCatalogue
      ? db
          .select()
          .from(schema.companyCatalogueItems)
          .where(
            and(
              eq(schema.companyCatalogueItems.companyId, company.id),
              isNull(schema.companyCatalogueItems.deletedAt),
            ),
          )
          .orderBy(
            asc(schema.companyCatalogueItems.sortOrder),
            asc(schema.companyCatalogueItems.createdAt),
          )
      : Promise.resolve([]),
    vis.showDepartments !== false
      ? db
          .select()
          .from(schema.companyContacts)
          .where(
            and(
              eq(schema.companyContacts.companyId, company.id),
              isNull(schema.companyContacts.deletedAt),
            ),
          )
          .orderBy(asc(schema.companyContacts.sortOrder), asc(schema.companyContacts.createdAt))
      : Promise.resolve([]),
    vis.showPeople !== false
      ? db
          .select()
          .from(schema.companyPeople)
          .where(
            and(
              eq(schema.companyPeople.companyId, company.id),
              isNull(schema.companyPeople.deletedAt),
            ),
          )
          .orderBy(asc(schema.companyPeople.sortOrder), asc(schema.companyPeople.createdAt))
      : Promise.resolve([]),
    isCompanyMode && vis.showPeople !== false
      ? db
          .select({
            id: schema.teamMembers.id,
            name: schema.teamMembers.fullName,
            position: schema.teamMembers.designation,
            phone: schema.teamMembers.phone,
            email: schema.teamMembers.email,
            photoUrl: schema.profiles.avatarUrl,
            showOnCompanyProfile: schema.teamMembers.showOnCompanyProfile,
          })
          .from(schema.teamMembers)
          .leftJoin(schema.profiles, eq(schema.teamMembers.profileId, schema.profiles.id))
          .where(
            and(
              eq(schema.teamMembers.businessAccountId, company.businessAccountId),
              eq(schema.teamMembers.status, 'ACTIVE'),
              eq(schema.teamMembers.showOnCompanyProfile, true),
            ),
          )
          .orderBy(asc(schema.teamMembers.sortOrder), asc(schema.teamMembers.createdAt))
      : Promise.resolve([]),
  ]);

  const effectiveCompanyName =
    (isCompanyMode && (companyOverride?.name || profile.displayName)) || company.name;
  const effectiveTagline =
    (isCompanyMode && companyOverride?.tagline !== undefined ? companyOverride.tagline : company.tagline) || null;
  const effectiveAbout =
    (isCompanyMode && companyOverride?.about !== undefined ? companyOverride.about : company.about) || null;
  const effectiveLogoUrl =
    isCompanyMode && companyOverride?.logoUrl !== undefined ? companyOverride.logoUrl : (isCompanyMode && profile.avatarUrl) || company.logoUrl || null;
  const effectiveCoverUrl =
    isCompanyMode && companyOverride?.coverUrl !== undefined ? companyOverride.coverUrl : (isCompanyMode && profile.coverUrl) || company.coverUrl || null;
  const effectiveMainPhone =
    (isCompanyMode && companyOverride?.mainPhone !== undefined ? companyOverride.mainPhone : company.mainPhone) || null;
  const effectiveSecondaryPhone =
    (isCompanyMode && companyOverride?.secondaryPhone !== undefined ? companyOverride.secondaryPhone : company.secondaryPhone) || null;
  const effectiveWhatsapp =
    (isCompanyMode && companyOverride?.whatsapp !== undefined ? companyOverride.whatsapp : company.whatsapp) || null;
  const effectiveGeneralEmail =
    (isCompanyMode && companyOverride?.generalEmail !== undefined ? companyOverride.generalEmail : company.generalEmail) || null;
  const effectiveAdditionalEmails = Array.isArray(companyOverride?.additionalEmails)
    ? companyOverride.additionalEmails
    : Array.isArray(company.additionalEmails)
      ? company.additionalEmails
      : [];
  const effectiveWebsite =
    (isCompanyMode && companyOverride?.website !== undefined ? companyOverride.website : company.website) || null;
  const effectiveAddr1 =
    (isCompanyMode && companyOverride?.addressLine1 !== undefined ? companyOverride.addressLine1 : company.addressLine1) || null;
  const effectiveAddr2 =
    (isCompanyMode && companyOverride?.addressLine2 !== undefined ? companyOverride.addressLine2 : company.addressLine2) || null;
  const effectiveCity =
    (isCompanyMode && companyOverride?.city !== undefined ? companyOverride.city : company.city) || null;
  const effectiveState =
    (isCompanyMode && companyOverride?.state !== undefined ? companyOverride.state : company.state) || null;
  const effectivePincode =
    (isCompanyMode && companyOverride?.pincode !== undefined ? companyOverride.pincode : company.pincode) || null;
  const effectiveCountry =
    (isCompanyMode && companyOverride?.country !== undefined ? companyOverride.country : company.country) || 'India';
  const effectiveGst =
    (isCompanyMode && companyOverride?.gstNumber !== undefined ? companyOverride.gstNumber : company.gstNumber) || null;
  const effectiveBusinessHours = Array.isArray(companyOverride?.businessHours)
    ? companyOverride.businessHours
    : company.businessHours;
  const effectiveSocialLinks = Array.isArray(companyOverride?.socialLinks)
    ? companyOverride.socialLinks
    : company.socialLinks;
  const hiddenContactIds = new Set<string>(
    Array.isArray(vis.hiddenContactIds) ? vis.hiddenContactIds : [],
  );
  const hiddenPersonIds = new Set<string>(
    Array.isArray(vis.hiddenPersonIds) ? vis.hiddenPersonIds : [],
  );
  const hiddenBranchIds = new Set<string>(
    Array.isArray(vis.hiddenBranchIds) ? vis.hiddenBranchIds : [],
  );
  const hiddenVentureIds = new Set<string>(
    Array.isArray(vis.hiddenVentureIds) ? vis.hiddenVentureIds : [],
  );

  const effectiveBranches = (
    Array.isArray(companyOverride?.branches) ? companyOverride.branches : branches
  ).filter((b: any) => b && (!b.id || !hiddenBranchIds.has(b.id)));
  const effectiveVentures = (
    Array.isArray(companyOverride?.ventures) ? companyOverride.ventures : ventures
  ).filter((v: any) => v && (!v.id || !hiddenVentureIds.has(v.id)));
  const effectiveCatalogue = Array.isArray(companyOverride?.catalogueItems)
    ? companyOverride.catalogueItems
    : catalogueItems;
  const effectiveContacts = (
    Array.isArray(companyOverride?.contacts) ? companyOverride.contacts : companyContactsRows
  ).filter((c: any) => c && c.isPublic !== false && (!c.id || !hiddenContactIds.has(c.id)));
  const rawPeopleSource =
    Array.isArray(companyOverride?.people) && companyOverride.people.length > 0
      ? companyOverride.people
      : companyPeopleRows;
  const effectivePeople = rawPeopleSource.filter(
    (p: any) => p && p.isPublic !== false && (!p.id || !hiddenPersonIds.has(p.id)),
  );

  const companyAddressParts = [
    effectiveAddr1,
    effectiveAddr2,
    effectiveCity,
    effectiveState,
    effectivePincode,
    effectiveCountry,
  ]
    .filter((v): v is string => Boolean(v && String(v).trim()))
    .join(', ');

  const effectivePhone = isCompanyMode
    ? effectiveMainPhone || profile.phone || null
    : profile.directPhone || profile.phone || company.mainPhone || null;
  const effectiveEmail = isCompanyMode
    ? effectiveGeneralEmail || profile.email || null
    : profile.workEmail || profile.email || company.generalEmail || null;
  const effectiveLocation =
    profile.locationOverride || companyAddressParts || profile.location || profile.address || null;
  const personalSocials =
    Array.isArray(profile.personalSocials) && profile.personalSocials.length > 0
      ? profile.personalSocials
      : Array.isArray(profile.socialLinks)
        ? profile.socialLinks
        : [];

  // Build public-safe company payload (never include businessAccountId or internal IDs)
  const publicCompany: Record<string, unknown> = {
    name: effectiveCompanyName,
    tagline: effectiveTagline,
    industry: company.industry || null,
    logoUrl: effectiveLogoUrl,
    coverUrl: effectiveCoverUrl,
    brandColor: company.brandColor || null,
    foundedYear: company.foundedYear || null,
    mainPhone: effectiveMainPhone,
    secondaryPhone: effectiveSecondaryPhone,
    whatsapp: effectiveWhatsapp,
    generalEmail: effectiveGeneralEmail,
    additionalEmails: effectiveAdditionalEmails,
    website: effectiveWebsite,
    address: companyAddressParts || null,
    addressLine1: effectiveAddr1,
    addressLine2: effectiveAddr2,
    city: effectiveCity,
    state: effectiveState,
    pincode: effectivePincode,
    country: effectiveCountry,
  };

  if (vis.showAbout && effectiveAbout) {
    publicCompany.about = effectiveAbout;
  }
  if (vis.showBusinessHours && Array.isArray(effectiveBusinessHours) && effectiveBusinessHours.length > 0) {
    publicCompany.businessHours = effectiveBusinessHours;
  }
  if (vis.showGst && effectiveGst) {
    publicCompany.gstNumber = effectiveGst;
  }
  if (vis.showCompanySocials && Array.isArray(effectiveSocialLinks) && effectiveSocialLinks.length > 0) {
    publicCompany.socialLinks = effectiveSocialLinks;
  }
  if (vis.showBranches && effectiveBranches.length > 0) {
    publicCompany.branches = effectiveBranches.map((b: any) => ({
      id: b.id,
      name: b.name,
      address: b.address || null,
      city: b.city || null,
      phone: b.phone || null,
      mapsUrl: b.mapsUrl || null,
    }));
  }
  if (vis.showDepartments !== false && effectiveContacts.length > 0) {
    publicCompany.contacts = effectiveContacts.map((c: any) => ({
      id: c.id,
      type: c.type || 'department',
      label: c.label,
      phone: c.phone,
      email: c.email || null,
      isWhatsapp: Boolean(c.isWhatsapp),
      isPublic: true,
    }));
  }
  if (vis.showPeople !== false && effectivePeople.length > 0) {
    publicCompany.people = effectivePeople.map((p: any) => ({
      id: p.id,
      position: p.position,
      name: p.name,
      phone: p.phone || null,
      email: p.email || null,
      photoUrl: p.photoUrl || null,
      isPublic: true,
    }));
  }

  return {
    ...baseSnapshot,
    businessProfileType: isCompanyMode ? 'company' : 'business_person',
    displayName: isCompanyMode ? effectiveCompanyName : profile.displayName,
    headline: isCompanyMode
      ? effectiveTagline
      : profile.designation || profile.headline || null,
    designation: isCompanyMode ? null : profile.designation || profile.headline || null,
    department: isCompanyMode ? null : profile.department || null,
    bio: profile.bio || (vis.showAbout ? effectiveAbout : null) || null,
    avatarUrl: isCompanyMode
      ? effectiveLogoUrl
      : profile.avatarUrl || company.logoUrl || null,
    coverUrl: effectiveCoverUrl || profile.coverUrl || null,
    phone: effectivePhone,
    whatsapp: isCompanyMode ? effectiveWhatsapp || profile.whatsapp || null : profile.whatsapp || null,
    email: effectiveEmail,
    phoneExtension: isCompanyMode ? null : profile.phoneExtension || null,
    website: effectiveWebsite || profile.website || null,
    address: companyAddressParts || profile.address || null,
    location: effectiveLocation,
    socialLinks: isCompanyMode && vis.showCompanySocials ? effectiveSocialLinks : personalSocials,
    personalSocials: isCompanyMode ? [] : personalSocials,
    businesses: vis.showVentures
      ? effectiveVentures.map((v: any) => ({
          id: v.id,
          companyName: v.name || v.companyName,
          jobTitle: v.role || v.jobTitle || null,
          description: v.description || null,
          logoUrl: v.logoUrl || null,
          businessWebsite: v.websiteUrl || v.businessWebsite || null,
          isPrimary: false,
        }))
      : [],
    catalogue: vis.showCatalogue
      ? effectiveCatalogue.map((c: any) => ({
          id: c.id,
          title: c.title,
          type: c.type || 'product',
          description: c.description || null,
          price: c.price !== null && c.price !== undefined ? String(c.price) : null,
          currency: c.currency || 'INR',
          imageUrl: c.imageUrl || null,
          actionUrl: c.actionUrl || null,
          actionLabel: c.actionUrl ? c.actionLabel || 'Enquire' : null,
          isActive: true,
        }))
      : [],
    company: publicCompany,
    visibility: vis,
  };
}
