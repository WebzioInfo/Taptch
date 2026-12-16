import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import * as crypto from 'crypto';
import { DatabaseService } from '../../database/database.service';
import { RedisService } from '../../database/redis.service';
import * as schema from '../../database/schema';
import type { ActorContext } from '../../common/types';
import {
  type FieldValidationErrorItem,
  normalizeHttpUrl,
  normalizePhoneToE164,
  sanitizeOptionalText,
  stripHtmlAndControl,
  throwFieldValidationErrors,
  validateCataloguePrice,
  validateEmailAddress,
  validateFoundedYear,
  validateGstNumber,
  validateHexColor,
  validatePincode,
} from './company-validation';

const VALID_DAYS = new Set(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);

@Injectable()
export class CompaniesService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly redisService: RedisService,
  ) {}

  private async ensureBusinessAccount(actor: ActorContext): Promise<void> {
    if (!actor?.userId) {
      throw new ForbiddenException('Authentication required.');
    }
    const [user] = await this.dbService.db
      .select({ accountType: schema.users.accountType })
      .from(schema.users)
      .where(eq(schema.users.id, actor.userId))
      .limit(1);

    if (!user || (user.accountType || '').toLowerCase() !== 'business') {
      throw new ForbiddenException('Company profile is only available for Business accounts.');
    }
  }

  private async getActiveCompanyRow(userId: string) {
    const [company] = await this.dbService.db
      .select()
      .from(schema.companies)
      .where(
        and(
          eq(schema.companies.businessAccountId, userId),
          isNull(schema.companies.deletedAt),
        ),
      )
      .limit(1);
    return company || null;
  }

  private async requireActiveCompany(actor: ActorContext) {
    await this.ensureBusinessAccount(actor);
    const company = await this.getActiveCompanyRow(actor.userId);
    if (!company) {
      throw new NotFoundException('Company profile has not been created yet.');
    }
    return company;
  }

  async invalidateCompanyProfilesCache(companyId: string): Promise<void> {
    const linkedProfiles = await this.dbService.db
      .select({ id: schema.profiles.id, slug: schema.profiles.slug })
      .from(schema.profiles)
      .where(
        and(
          eq(schema.profiles.companyId, companyId),
          isNull(schema.profiles.deletedAt),
        ),
      );

    if (linkedProfiles.length === 0) return;

    await this.dbService.db
      .update(schema.profiles)
      .set({ publishedJson: {}, updatedAt: new Date() })
      .where(
        and(
          eq(schema.profiles.companyId, companyId),
          isNull(schema.profiles.deletedAt),
        ),
      );

    await Promise.all(
      linkedProfiles.map((p) =>
        this.redisService.del(`profile:slug:${p.slug.toLowerCase().trim()}`),
      ),
    );
  }

  async getCompanyDetails(actor: ActorContext) {
    await this.ensureBusinessAccount(actor);
    const company = await this.getActiveCompanyRow(actor.userId);
    if (!company) {
      return {
        company: null,
        branches: [],
        ventures: [],
        catalogueItems: [],
        contacts: [],
        people: [],
      };
    }

    const [branches, ventures, catalogueItems, contacts, people] = await Promise.all([
      this.dbService.db
        .select()
        .from(schema.companyBranches)
        .where(
          and(
            eq(schema.companyBranches.companyId, company.id),
            isNull(schema.companyBranches.deletedAt),
          ),
        )
        .orderBy(asc(schema.companyBranches.sortOrder), asc(schema.companyBranches.createdAt)),
      this.dbService.db
        .select()
        .from(schema.companyVentures)
        .where(
          and(
            eq(schema.companyVentures.companyId, company.id),
            isNull(schema.companyVentures.deletedAt),
          ),
        )
        .orderBy(asc(schema.companyVentures.sortOrder), asc(schema.companyVentures.createdAt)),
      this.dbService.db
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
        ),
      this.dbService.db
        .select()
        .from(schema.companyContacts)
        .where(
          and(
            eq(schema.companyContacts.companyId, company.id),
            isNull(schema.companyContacts.deletedAt),
          ),
        )
        .orderBy(asc(schema.companyContacts.sortOrder), asc(schema.companyContacts.createdAt)),
      this.dbService.db
        .select()
        .from(schema.companyPeople)
        .where(
          and(
            eq(schema.companyPeople.companyId, company.id),
            isNull(schema.companyPeople.deletedAt),
          ),
        )
        .orderBy(asc(schema.companyPeople.sortOrder), asc(schema.companyPeople.createdAt)),
    ]);

    return {
      company,
      branches,
      ventures,
      catalogueItems,
      contacts,
      people,
    };
  }

  async upsertCompany(actor: ActorContext, body: Record<string, unknown>) {
    await this.ensureBusinessAccount(actor);
    const errors: FieldValidationErrorItem[] = [];

    const rawName = stripHtmlAndControl(String(body.name || ''));
    if (!rawName || rawName.length < 2 || rawName.length > 128) {
      errors.push({
        field: 'name',
        message: 'Company name is required (2–128 characters).',
      });
    }

    const tagline = sanitizeOptionalText(body.tagline, 'tagline', 100, errors);
    const industry = sanitizeOptionalText(body.industry, 'industry', 100, errors);
    const about = sanitizeOptionalText(body.about, 'about', 1000, errors);

    const logoRes = normalizeHttpUrl(body.logoUrl, { requireCloudinary: true });
    if (!logoRes.ok) errors.push({ field: 'logoUrl', message: logoRes.message });

    const coverRes = normalizeHttpUrl(body.coverUrl, { requireCloudinary: true });
    if (!coverRes.ok) errors.push({ field: 'coverUrl', message: coverRes.message });

    const colorRes = validateHexColor(body.brandColor);
    if (!colorRes.ok) errors.push({ field: 'brandColor', message: colorRes.message });

    const foundedRes = validateFoundedYear(body.foundedYear);
    if (!foundedRes.ok) errors.push({ field: 'foundedYear', message: foundedRes.message });

    const phoneRes = normalizePhoneToE164(body.mainPhone);
    if (!phoneRes.ok) errors.push({ field: 'mainPhone', message: phoneRes.message });

    const secondaryPhoneRes = normalizePhoneToE164(body.secondaryPhone);
    if (!secondaryPhoneRes.ok) errors.push({ field: 'secondaryPhone', message: secondaryPhoneRes.message });

    const whatsappRes = normalizePhoneToE164(body.whatsapp);
    if (!whatsappRes.ok) errors.push({ field: 'whatsapp', message: whatsappRes.message });

    const emailRes = validateEmailAddress(body.generalEmail);
    if (!emailRes.ok) errors.push({ field: 'generalEmail', message: emailRes.message });

    const additionalEmails: string[] = [];
    if (body.additionalEmails !== undefined) {
      if (!Array.isArray(body.additionalEmails)) {
        errors.push({ field: 'additionalEmails', message: 'Additional emails must be a list.' });
      } else if (body.additionalEmails.length > 10) {
        errors.push({ field: 'additionalEmails', message: 'Maximum 10 additional emails allowed.' });
      } else {
        body.additionalEmails.forEach((rawEm: unknown, idx: number) => {
          const emRes = validateEmailAddress(rawEm);
          if (!emRes.ok) {
            errors.push({ field: `additionalEmails.${idx}`, message: emRes.message || 'Invalid email.' });
          } else if (emRes.value) {
            additionalEmails.push(emRes.value);
          }
        });
      }
    }

    const webRes = normalizeHttpUrl(body.website);
    if (!webRes.ok) errors.push({ field: 'website', message: webRes.message });

    const addressLine1 = sanitizeOptionalText(body.addressLine1, 'addressLine1', 255, errors);
    const addressLine2 = sanitizeOptionalText(body.addressLine2, 'addressLine2', 255, errors);
    const city = sanitizeOptionalText(body.city, 'city', 100, errors);
    const state = sanitizeOptionalText(body.state, 'state', 100, errors);

    const pincodeRes = validatePincode(body.pincode);
    if (!pincodeRes.ok) errors.push({ field: 'pincode', message: pincodeRes.message });

    const country =
      sanitizeOptionalText(body.country, 'country', 100, errors) || 'India';

    const gstRes = validateGstNumber(body.gstNumber);
    if (!gstRes.ok) errors.push({ field: 'gstNumber', message: gstRes.message });

    // Social links: max 12, unique per platform, http/https URL
    const socialLinks: schema.CompanySocialLink[] = [];
    if (body.socialLinks !== undefined) {
      if (!Array.isArray(body.socialLinks)) {
        errors.push({ field: 'socialLinks', message: 'Company socials must be a list.' });
      } else if (body.socialLinks.length > 12) {
        errors.push({ field: 'socialLinks', message: 'Maximum 12 company social links allowed.' });
      } else {
        const seenPlatforms = new Set<string>();
        body.socialLinks.forEach((item: any, idx: number) => {
          const platform = stripHtmlAndControl(String(item?.platform || '')).toLowerCase();
          if (!platform) {
            errors.push({ field: `socialLinks.${idx}.platform`, message: 'Platform is required.' });
            return;
          }
          if (seenPlatforms.has(platform)) {
            errors.push({
              field: `socialLinks.${idx}.platform`,
              message: `Duplicate social platform "${platform}". Only one per platform is allowed.`,
            });
            return;
          }
          seenPlatforms.add(platform);
          const urlRes = normalizeHttpUrl(item?.url);
          if (!urlRes.ok || !urlRes.value) {
            errors.push({
              field: `socialLinks.${idx}.url`,
              message: urlRes.ok ? 'URL is required.' : urlRes.message,
            });
            return;
          }
          socialLinks.push({ platform, url: urlRes.value });
        });
      }
    }

    // Business hours: optional per weekday
    const businessHours: schema.CompanyBusinessHour[] = [];
    if (body.businessHours !== undefined) {
      if (!Array.isArray(body.businessHours)) {
        errors.push({ field: 'businessHours', message: 'Business hours must be an array.' });
      } else {
        for (const h of body.businessHours as any[]) {
          const day = String(h?.day || '').toLowerCase();
          if (!VALID_DAYS.has(day)) continue;
          const closed = Boolean(h?.closed);
          businessHours.push({
            day: day as schema.CompanyBusinessHour['day'],
            closed,
            open: closed ? undefined : stripHtmlAndControl(String(h?.open || '')).slice(0, 10) || undefined,
            close: closed ? undefined : stripHtmlAndControl(String(h?.close || '')).slice(0, 10) || undefined,
          });
        }
      }
    }

    // Validate optional child collections if included in PUT /api/v1/company
    let validatedBranches: Array<ReturnType<CompaniesService['validateBranchInput']> & { id?: string }> | null = null;
    if (body.branches !== undefined) {
      if (!Array.isArray(body.branches)) {
        errors.push({ field: 'branches', message: 'Branches must be a list.' });
      } else if (body.branches.length > 20) {
        errors.push({ field: 'branches', message: 'Maximum 20 branches allowed.' });
      } else {
        validatedBranches = body.branches.map((b: any, idx: number) => {
          const bName = sanitizeOptionalText(b?.name, `branches.${idx}.name`, 80, errors, 2);
          if (!bName) errors.push({ field: `branches.${idx}.name`, message: 'Branch name is required (2–80 characters).' });
          const bAddr = sanitizeOptionalText(b?.address, `branches.${idx}.address`, 200, errors);
          const bCity = sanitizeOptionalText(b?.city, `branches.${idx}.city`, 100, errors);
          const bPhone = normalizePhoneToE164(b?.phone);
          if (!bPhone.ok) errors.push({ field: `branches.${idx}.phone`, message: bPhone.message || 'Invalid phone.' });
          const bMaps = normalizeHttpUrl(b?.mapsUrl);
          if (!bMaps.ok) errors.push({ field: `branches.${idx}.mapsUrl`, message: bMaps.message || 'Invalid URL.' });
          return {
            id: typeof b?.id === 'string' && b.id.trim() ? b.id.trim() : undefined,
            name: bName || '',
            address: bAddr,
            city: bCity,
            phone: bPhone.ok ? bPhone.value ?? null : null,
            mapsUrl: bMaps.ok ? bMaps.value ?? null : null,
          };
        });
      }
    }

    let validatedVentures: Array<ReturnType<CompaniesService['validateVentureInput']> & { id?: string }> | null = null;
    if (body.ventures !== undefined) {
      if (!Array.isArray(body.ventures)) {
        errors.push({ field: 'ventures', message: 'Ventures must be a list.' });
      } else if (body.ventures.length > 20) {
        errors.push({ field: 'ventures', message: 'Maximum 20 ventures allowed.' });
      } else {
        validatedVentures = body.ventures.map((v: any, idx: number) => {
          const vName = sanitizeOptionalText(v?.name, `ventures.${idx}.name`, 80, errors, 2);
          if (!vName) errors.push({ field: `ventures.${idx}.name`, message: 'Venture name is required (2–80 characters).' });
          const vRole = sanitizeOptionalText(v?.role, `ventures.${idx}.role`, 100, errors);
          const vDesc = sanitizeOptionalText(v?.description, `ventures.${idx}.description`, 500, errors);
          const vLogo = normalizeHttpUrl(v?.logoUrl, { requireCloudinary: true });
          if (!vLogo.ok) errors.push({ field: `ventures.${idx}.logoUrl`, message: vLogo.message || 'Invalid logo URL.' });
          const vWeb = normalizeHttpUrl(v?.websiteUrl);
          if (!vWeb.ok) errors.push({ field: `ventures.${idx}.websiteUrl`, message: vWeb.message || 'Invalid website URL.' });
          return {
            id: typeof v?.id === 'string' && v.id.trim() ? v.id.trim() : undefined,
            name: vName || '',
            role: vRole,
            description: vDesc,
            logoUrl: vLogo.ok ? vLogo.value ?? null : null,
            websiteUrl: vWeb.ok ? vWeb.value ?? null : null,
          };
        });
      }
    }

    let validatedCatalogue: Array<ReturnType<CompaniesService['validateCatalogueInput']> & { id?: string }> | null = null;
    if (body.catalogueItems !== undefined) {
      if (!Array.isArray(body.catalogueItems)) {
        errors.push({ field: 'catalogueItems', message: 'Catalogue items must be a list.' });
      } else if (body.catalogueItems.length > 100) {
        errors.push({ field: 'catalogueItems', message: 'Maximum 100 catalogue items allowed.' });
      } else {
        validatedCatalogue = body.catalogueItems.map((c: any, idx: number) => {
          const cTitle = sanitizeOptionalText(c?.title, `catalogueItems.${idx}.title`, 80, errors, 2);
          if (!cTitle) errors.push({ field: `catalogueItems.${idx}.title`, message: 'Item title is required (2–80 characters).' });
          const rawType = String(c?.type || 'product').toLowerCase().trim();
          if (rawType !== 'product' && rawType !== 'service') {
            errors.push({ field: `catalogueItems.${idx}.type`, message: 'Item type must be "product" or "service".' });
          }
          const cDesc = sanitizeOptionalText(c?.description, `catalogueItems.${idx}.description`, 300, errors);
          const cPrice = validateCataloguePrice(c?.price);
          if (!cPrice.ok) errors.push({ field: `catalogueItems.${idx}.price`, message: cPrice.message || 'Invalid price.' });
          const cImg = normalizeHttpUrl(c?.imageUrl, { requireCloudinary: true });
          if (!cImg.ok) errors.push({ field: `catalogueItems.${idx}.imageUrl`, message: cImg.message || 'Invalid image URL.' });
          const cAction = normalizeHttpUrl(c?.actionUrl);
          if (!cAction.ok) errors.push({ field: `catalogueItems.${idx}.actionUrl`, message: cAction.message || 'Invalid action URL.' });
          const cCurr = sanitizeOptionalText(c?.currency, `catalogueItems.${idx}.currency`, 8, errors) || 'INR';
          const cLabel = sanitizeOptionalText(c?.actionLabel, `catalogueItems.${idx}.actionLabel`, 64, errors) || 'Enquire';
          return {
            id: typeof c?.id === 'string' && c.id.trim() ? c.id.trim() : undefined,
            type: rawType === 'service' ? 'service' : 'product',
            title: cTitle || '',
            description: cDesc,
            price: cPrice.ok ? cPrice.value ?? null : null,
            currency: cCurr,
            imageUrl: cImg.ok ? cImg.value ?? null : null,
            actionUrl: cAction.ok ? cAction.value ?? null : null,
            actionLabel: cLabel,
          };
        });
      }
    }

    let validatedContacts: Array<{
      id?: string;
      type: 'department' | 'general';
      label: string;
      phone: string;
      email: string | null;
      isWhatsapp: boolean;
      isPublic: boolean;
    }> | null = null;
    if (body.contacts !== undefined) {
      if (!Array.isArray(body.contacts)) {
        errors.push({ field: 'contacts', message: 'Contacts must be a list.' });
      } else if (body.contacts.length > 50) {
        errors.push({ field: 'contacts', message: 'Maximum 50 department contacts allowed.' });
      } else {
        validatedContacts = body.contacts.map((c: any, idx: number) => {
          const cLabel = sanitizeOptionalText(c?.label, `contacts.${idx}.label`, 60, errors, 1);
          if (!cLabel) errors.push({ field: `contacts.${idx}.label`, message: 'Label is required (1–60 characters).' });
          const cPhone = normalizePhoneToE164(c?.phone);
          if (!cPhone.ok || !cPhone.value) {
            errors.push({ field: `contacts.${idx}.phone`, message: cPhone.ok ? 'Phone number is required.' : (cPhone.message || 'Invalid phone.') });
          }
          const cEmail = validateEmailAddress(c?.email);
          if (!cEmail.ok) errors.push({ field: `contacts.${idx}.email`, message: cEmail.message || 'Invalid email.' });
          const cType = String(c?.type || 'department').toLowerCase() === 'general' ? 'general' : 'department';
          return {
            id: typeof c?.id === 'string' && c.id.trim() ? c.id.trim() : undefined,
            type: cType,
            label: cLabel || '',
            phone: cPhone.ok && cPhone.value ? cPhone.value : '',
            email: cEmail.ok ? cEmail.value ?? null : null,
            isWhatsapp: Boolean(c?.isWhatsapp),
            isPublic: c?.isPublic !== undefined ? Boolean(c.isPublic) : true,
          };
        });
      }
    }

    let validatedPeople: Array<{
      id?: string;
      position: string;
      name: string;
      phone: string | null;
      email: string | null;
      photoUrl: string | null;
      isPublic: boolean;
    }> | null = null;
    if (body.people !== undefined) {
      if (!Array.isArray(body.people)) {
        errors.push({ field: 'people', message: 'People must be a list.' });
      } else if (body.people.length > 50) {
        errors.push({ field: 'people', message: 'Maximum 50 key people allowed.' });
      } else {
        validatedPeople = body.people.map((p: any, idx: number) => {
          const pPos = sanitizeOptionalText(p?.position, `people.${idx}.position`, 80, errors, 1);
          if (!pPos) errors.push({ field: `people.${idx}.position`, message: 'Position is required (1–80 characters).' });
          const pName = sanitizeOptionalText(p?.name, `people.${idx}.name`, 128, errors, 1);
          if (!pName) errors.push({ field: `people.${idx}.name`, message: 'Person name is required (1–128 characters).' });
          const pPhone = normalizePhoneToE164(p?.phone);
          if (!pPhone.ok) errors.push({ field: `people.${idx}.phone`, message: pPhone.message || 'Invalid phone.' });
          const pEmail = validateEmailAddress(p?.email);
          if (!pEmail.ok) errors.push({ field: `people.${idx}.email`, message: pEmail.message || 'Invalid email.' });
          const pPhoto = normalizeHttpUrl(p?.photoUrl, { requireCloudinary: true });
          if (!pPhoto.ok) errors.push({ field: `people.${idx}.photoUrl`, message: pPhoto.message || 'Invalid photo URL.' });
          return {
            id: typeof p?.id === 'string' && p.id.trim() ? p.id.trim() : undefined,
            position: pPos || '',
            name: pName || '',
            phone: pPhone.ok ? pPhone.value ?? null : null,
            email: pEmail.ok ? pEmail.value ?? null : null,
            photoUrl: pPhoto.ok ? pPhoto.value ?? null : null,
            isPublic: p?.isPublic !== undefined ? Boolean(p.isPublic) : true,
          };
        });
      }
    }

    if (errors.length > 0) {
      throwFieldValidationErrors(errors);
    }

    const existing = await this.getActiveCompanyRow(actor.userId);
    const now = new Date();
    const payload = {
      name: rawName,
      tagline,
      industry,
      logoUrl: logoRes.ok ? logoRes.value : null,
      coverUrl: coverRes.ok ? coverRes.value : null,
      brandColor: colorRes.ok ? colorRes.value : null,
      about,
      foundedYear: foundedRes.ok ? foundedRes.value : null,
      mainPhone: phoneRes.ok ? phoneRes.value : null,
      secondaryPhone:
        body.secondaryPhone !== undefined
          ? secondaryPhoneRes.ok
            ? secondaryPhoneRes.value
            : null
          : existing?.secondaryPhone ?? null,
      whatsapp:
        body.whatsapp !== undefined
          ? whatsappRes.ok
            ? whatsappRes.value
            : null
          : existing?.whatsapp ?? null,
      generalEmail: emailRes.ok ? emailRes.value : null,
      additionalEmails:
        body.additionalEmails !== undefined
          ? additionalEmails
          : existing?.additionalEmails || [],
      website: webRes.ok ? webRes.value : null,
      addressLine1,
      addressLine2,
      city,
      state,
      pincode: pincodeRes.ok ? pincodeRes.value : null,
      country,
      businessHours: body.businessHours !== undefined ? businessHours : existing?.businessHours || [],
      gstNumber: gstRes.ok ? gstRes.value : null,
      socialLinks: body.socialLinks !== undefined ? socialLinks : existing?.socialLinks || [],
      updatedAt: now,
    };

    const saved = await this.dbService.db.transaction(async (tx: any) => {
      let companyRow;
      if (existing) {
        const [updated] = await tx
          .update(schema.companies)
          .set(payload)
          .where(and(eq(schema.companies.id, existing.id), isNull(schema.companies.deletedAt)))
          .returning();
        if (!updated) {
          throw new InternalServerErrorException('Failed to update company row (0 rows affected).');
        }
        companyRow = updated;
      } else {
        const id = `cmp_${crypto.randomBytes(10).toString('hex')}`;
        const [inserted] = await tx
          .insert(schema.companies)
          .values({
            id,
            businessAccountId: actor.userId,
            ...payload,
            createdAt: now,
          })
          .returning();
        if (!inserted) {
          throw new InternalServerErrorException('Failed to create company row (0 rows affected).');
        }
        companyRow = inserted;

        await tx
          .update(schema.profiles)
          .set({ companyId: companyRow.id, updatedAt: now })
          .where(
            and(
              eq(schema.profiles.ownerId, actor.userId),
              eq(schema.profiles.profileType, 'business'),
              isNull(schema.profiles.companyId),
            ),
          );
      }

      if (validatedBranches !== null) {
        await this.syncChildCollectionInTx(
          tx,
          schema.companyBranches,
          companyRow.id,
          validatedBranches,
          'cbr',
          now,
        );
      }
      if (validatedVentures !== null) {
        await this.syncChildCollectionInTx(
          tx,
          schema.companyVentures,
          companyRow.id,
          validatedVentures,
          'cv',
          now,
        );
      }
      if (validatedCatalogue !== null) {
        await this.syncChildCollectionInTx(
          tx,
          schema.companyCatalogueItems,
          companyRow.id,
          validatedCatalogue,
          'cci',
          now,
        );
      }
      if (validatedContacts !== null) {
        await this.syncChildCollectionInTx(
          tx,
          schema.companyContacts,
          companyRow.id,
          validatedContacts,
          'cct',
          now,
        );
      }
      if (validatedPeople !== null) {
        await this.syncChildCollectionInTx(
          tx,
          schema.companyPeople,
          companyRow.id,
          validatedPeople,
          'cpl',
          now,
        );
      }

      return companyRow;
    });

    await this.invalidateCompanyProfilesCache(saved.id);
    return this.getCompanyDetails(actor);
  }

  private async syncChildCollectionInTx(
    tx: any,
    table: any,
    companyId: string,
    items: Array<Record<string, any> & { id?: string }>,
    idPrefix: string,
    now: Date,
  ): Promise<void> {
    const existingRows: Array<{ id: string }> = await tx
      .select({ id: table.id })
      .from(table)
      .where(and(eq(table.companyId, companyId), isNull(table.deletedAt)));
    const existingIdSet = new Set(existingRows.map((r) => r.id));
    const keptIds = new Set<string>();

    for (let i = 0; i < items.length; i++) {
      const { id, ...fields } = items[i];
      if (id && existingIdSet.has(id)) {
        keptIds.add(id);
        const [updated] = await tx
          .update(table)
          .set({ ...fields, sortOrder: i, updatedAt: now })
          .where(and(eq(table.id, id), eq(table.companyId, companyId), isNull(table.deletedAt)))
          .returning();
        if (!updated) {
          throw new InternalServerErrorException(`Failed to update ${idPrefix} item ${id} (0 rows affected).`);
        }
      } else {
        const newId = `${idPrefix}_${crypto.randomBytes(10).toString('hex')}`;
        const [inserted] = await tx
          .insert(table)
          .values({
            id: newId,
            companyId,
            ...fields,
            sortOrder: i,
            createdAt: now,
            updatedAt: now,
          })
          .returning();
        if (!inserted) {
          throw new InternalServerErrorException(`Failed to insert ${idPrefix} item (0 rows affected).`);
        }
      }
    }

    const toSoftDelete = existingRows.map((r) => r.id).filter((id) => !keptIds.has(id));
    if (toSoftDelete.length > 0) {
      await tx
        .update(table)
        .set({ deletedAt: now, updatedAt: now })
        .where(and(eq(table.companyId, companyId), inArray(table.id, toSoftDelete)));
    }
  }

  // ==================== BRANCHES ====================

  private validateBranchInput(body: Record<string, unknown>) {
    const errors: FieldValidationErrorItem[] = [];
    const name = sanitizeOptionalText(body.name, 'name', 80, errors, 2);
    if (!name) errors.push({ field: 'name', message: 'Branch name is required (2–80 characters).' });
    const address = sanitizeOptionalText(body.address, 'address', 200, errors);
    const city = sanitizeOptionalText(body.city, 'city', 100, errors);
    const phoneRes = normalizePhoneToE164(body.phone);
    if (!phoneRes.ok) errors.push({ field: 'phone', message: phoneRes.message });
    const mapsRes = normalizeHttpUrl(body.mapsUrl);
    if (!mapsRes.ok) errors.push({ field: 'mapsUrl', message: mapsRes.message });

    if (errors.length > 0) throwFieldValidationErrors(errors);

    return {
      name: name!,
      address,
      city,
      phone: phoneRes.ok ? phoneRes.value : null,
      mapsUrl: mapsRes.ok ? mapsRes.value : null,
    };
  }

  async createBranch(actor: ActorContext, body: Record<string, unknown>) {
    const company = await this.requireActiveCompany(actor);
    const existing = await this.dbService.db
      .select({ id: schema.companyBranches.id })
      .from(schema.companyBranches)
      .where(
        and(
          eq(schema.companyBranches.companyId, company.id),
          isNull(schema.companyBranches.deletedAt),
        ),
      );
    if (existing.length >= 20) {
      throwFieldValidationErrors([{ field: 'branches', message: 'Maximum 20 branches allowed.' }]);
    }

    const validated = this.validateBranchInput(body);
    const [created] = await this.dbService.db
      .insert(schema.companyBranches)
      .values({
        id: `cbr_${crypto.randomBytes(10).toString('hex')}`,
        companyId: company.id,
        ...validated,
        sortOrder: existing.length,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    await this.invalidateCompanyProfilesCache(company.id);
    return created;
  }

  async updateBranch(actor: ActorContext, branchId: string, body: Record<string, unknown>) {
    const company = await this.requireActiveCompany(actor);
    const [existing] = await this.dbService.db
      .select()
      .from(schema.companyBranches)
      .where(
        and(
          eq(schema.companyBranches.id, branchId),
          eq(schema.companyBranches.companyId, company.id),
          isNull(schema.companyBranches.deletedAt),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundException('Branch not found.');

    const validated = this.validateBranchInput(body);
    const [updated] = await this.dbService.db
      .update(schema.companyBranches)
      .set({ ...validated, updatedAt: new Date() })
      .where(eq(schema.companyBranches.id, branchId))
      .returning();

    await this.invalidateCompanyProfilesCache(company.id);
    return updated;
  }

  async deleteBranch(actor: ActorContext, branchId: string) {
    const company = await this.requireActiveCompany(actor);
    const [updated] = await this.dbService.db
      .update(schema.companyBranches)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(schema.companyBranches.id, branchId),
          eq(schema.companyBranches.companyId, company.id),
          isNull(schema.companyBranches.deletedAt),
        ),
      )
      .returning();
    if (!updated) throw new NotFoundException('Branch not found.');

    await this.invalidateCompanyProfilesCache(company.id);
    return { success: true };
  }

  async reorderBranches(actor: ActorContext, orderedIds: string[]) {
    const company = await this.requireActiveCompany(actor);
    const now = new Date();
    await this.dbService.db.transaction(async (tx: any) => {
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(schema.companyBranches)
          .set({ sortOrder: i, updatedAt: now })
          .where(
            and(
              eq(schema.companyBranches.id, orderedIds[i]),
              eq(schema.companyBranches.companyId, company.id),
              isNull(schema.companyBranches.deletedAt),
            ),
          );
      }
    });
    await this.invalidateCompanyProfilesCache(company.id);
    return { success: true };
  }

  // ==================== VENTURES ====================

  private validateVentureInput(body: Record<string, unknown>) {
    const errors: FieldValidationErrorItem[] = [];
    const name = sanitizeOptionalText(body.name, 'name', 80, errors, 2);
    if (!name) errors.push({ field: 'name', message: 'Venture name is required (2–80 characters).' });
    const role = sanitizeOptionalText(body.role, 'role', 100, errors);
    const description = sanitizeOptionalText(body.description, 'description', 500, errors);
    const logoRes = normalizeHttpUrl(body.logoUrl, { requireCloudinary: true });
    if (!logoRes.ok) errors.push({ field: 'logoUrl', message: logoRes.message });
    const webRes = normalizeHttpUrl(body.websiteUrl);
    if (!webRes.ok) errors.push({ field: 'websiteUrl', message: webRes.message });

    if (errors.length > 0) throwFieldValidationErrors(errors);

    return {
      name: name!,
      role,
      description,
      logoUrl: logoRes.ok ? logoRes.value : null,
      websiteUrl: webRes.ok ? webRes.value : null,
    };
  }

  async createVenture(actor: ActorContext, body: Record<string, unknown>) {
    const company = await this.requireActiveCompany(actor);
    const existing = await this.dbService.db
      .select({ id: schema.companyVentures.id })
      .from(schema.companyVentures)
      .where(
        and(
          eq(schema.companyVentures.companyId, company.id),
          isNull(schema.companyVentures.deletedAt),
        ),
      );
    if (existing.length >= 20) {
      throwFieldValidationErrors([{ field: 'ventures', message: 'Maximum 20 ventures allowed.' }]);
    }

    const validated = this.validateVentureInput(body);
    const [created] = await this.dbService.db
      .insert(schema.companyVentures)
      .values({
        id: `cv_${crypto.randomBytes(10).toString('hex')}`,
        companyId: company.id,
        ...validated,
        sortOrder: existing.length,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    await this.invalidateCompanyProfilesCache(company.id);
    return created;
  }

  async updateVenture(actor: ActorContext, ventureId: string, body: Record<string, unknown>) {
    const company = await this.requireActiveCompany(actor);
    const [existing] = await this.dbService.db
      .select()
      .from(schema.companyVentures)
      .where(
        and(
          eq(schema.companyVentures.id, ventureId),
          eq(schema.companyVentures.companyId, company.id),
          isNull(schema.companyVentures.deletedAt),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundException('Venture not found.');

    const validated = this.validateVentureInput(body);
    const [updated] = await this.dbService.db
      .update(schema.companyVentures)
      .set({ ...validated, updatedAt: new Date() })
      .where(eq(schema.companyVentures.id, ventureId))
      .returning();

    await this.invalidateCompanyProfilesCache(company.id);
    return updated;
  }

  async deleteVenture(actor: ActorContext, ventureId: string) {
    const company = await this.requireActiveCompany(actor);
    const [updated] = await this.dbService.db
      .update(schema.companyVentures)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(schema.companyVentures.id, ventureId),
          eq(schema.companyVentures.companyId, company.id),
          isNull(schema.companyVentures.deletedAt),
        ),
      )
      .returning();
    if (!updated) throw new NotFoundException('Venture not found.');

    await this.invalidateCompanyProfilesCache(company.id);
    return { success: true };
  }

  async reorderVentures(actor: ActorContext, orderedIds: string[]) {
    const company = await this.requireActiveCompany(actor);
    const now = new Date();
    await this.dbService.db.transaction(async (tx: any) => {
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(schema.companyVentures)
          .set({ sortOrder: i, updatedAt: now })
          .where(
            and(
              eq(schema.companyVentures.id, orderedIds[i]),
              eq(schema.companyVentures.companyId, company.id),
              isNull(schema.companyVentures.deletedAt),
            ),
          );
      }
    });
    await this.invalidateCompanyProfilesCache(company.id);
    return { success: true };
  }

  // ==================== CATALOGUE ITEMS ====================

  private validateCatalogueInput(body: Record<string, unknown>) {
    const errors: FieldValidationErrorItem[] = [];
    const title = sanitizeOptionalText(body.title, 'title', 80, errors, 2);
    if (!title) errors.push({ field: 'title', message: 'Item title is required (2–80 characters).' });

    const rawType = String(body.type || 'product').toLowerCase().trim();
    if (rawType !== 'product' && rawType !== 'service') {
      errors.push({ field: 'type', message: 'Item type must be "product" or "service".' });
    }

    const description = sanitizeOptionalText(body.description, 'description', 300, errors);
    const priceRes = validateCataloguePrice(body.price);
    if (!priceRes.ok) errors.push({ field: 'price', message: priceRes.message });

    const imageRes = normalizeHttpUrl(body.imageUrl, { requireCloudinary: true });
    if (!imageRes.ok) errors.push({ field: 'imageUrl', message: imageRes.message });

    const actionRes = normalizeHttpUrl(body.actionUrl);
    if (!actionRes.ok) errors.push({ field: 'actionUrl', message: actionRes.message });

    const currency = sanitizeOptionalText(body.currency, 'currency', 8, errors) || 'INR';
    const actionLabel = sanitizeOptionalText(body.actionLabel, 'actionLabel', 64, errors) || 'Enquire';

    if (errors.length > 0) throwFieldValidationErrors(errors);

    return {
      type: rawType === 'service' ? 'service' : 'product',
      title: title!,
      description,
      price: priceRes.ok ? priceRes.value : null,
      currency,
      imageUrl: imageRes.ok ? imageRes.value : null,
      actionUrl: actionRes.ok ? actionRes.value : null,
      actionLabel,
    };
  }

  async createCatalogueItem(actor: ActorContext, body: Record<string, unknown>) {
    const company = await this.requireActiveCompany(actor);
    const existing = await this.dbService.db
      .select({ id: schema.companyCatalogueItems.id })
      .from(schema.companyCatalogueItems)
      .where(
        and(
          eq(schema.companyCatalogueItems.companyId, company.id),
          isNull(schema.companyCatalogueItems.deletedAt),
        ),
      );
    if (existing.length >= 100) {
      throwFieldValidationErrors([
        { field: 'catalogueItems', message: 'Maximum 100 catalogue items allowed.' },
      ]);
    }

    const validated = this.validateCatalogueInput(body);
    const [created] = await this.dbService.db
      .insert(schema.companyCatalogueItems)
      .values({
        id: `cci_${crypto.randomBytes(10).toString('hex')}`,
        companyId: company.id,
        ...validated,
        sortOrder: existing.length,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    await this.invalidateCompanyProfilesCache(company.id);
    return created;
  }

  async updateCatalogueItem(
    actor: ActorContext,
    itemId: string,
    body: Record<string, unknown>,
  ) {
    const company = await this.requireActiveCompany(actor);
    const [existing] = await this.dbService.db
      .select()
      .from(schema.companyCatalogueItems)
      .where(
        and(
          eq(schema.companyCatalogueItems.id, itemId),
          eq(schema.companyCatalogueItems.companyId, company.id),
          isNull(schema.companyCatalogueItems.deletedAt),
        ),
      )
      .limit(1);
    if (!existing) throw new NotFoundException('Catalogue item not found.');

    const validated = this.validateCatalogueInput(body);
    const [updated] = await this.dbService.db
      .update(schema.companyCatalogueItems)
      .set({ ...validated, updatedAt: new Date() })
      .where(eq(schema.companyCatalogueItems.id, itemId))
      .returning();

    await this.invalidateCompanyProfilesCache(company.id);
    return updated;
  }

  async deleteCatalogueItem(actor: ActorContext, itemId: string) {
    const company = await this.requireActiveCompany(actor);
    const [updated] = await this.dbService.db
      .update(schema.companyCatalogueItems)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(schema.companyCatalogueItems.id, itemId),
          eq(schema.companyCatalogueItems.companyId, company.id),
          isNull(schema.companyCatalogueItems.deletedAt),
        ),
      )
      .returning();
    if (!updated) throw new NotFoundException('Catalogue item not found.');

    await this.invalidateCompanyProfilesCache(company.id);
    return { success: true };
  }

  async reorderCatalogueItems(actor: ActorContext, orderedIds: string[]) {
    const company = await this.requireActiveCompany(actor);
    const now = new Date();
    await this.dbService.db.transaction(async (tx: any) => {
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(schema.companyCatalogueItems)
          .set({ sortOrder: i, updatedAt: now })
          .where(
            and(
              eq(schema.companyCatalogueItems.id, orderedIds[i]),
              eq(schema.companyCatalogueItems.companyId, company.id),
              isNull(schema.companyCatalogueItems.deletedAt),
            ),
          );
      }
    });
    await this.invalidateCompanyProfilesCache(company.id);
    return { success: true };
  }
}
