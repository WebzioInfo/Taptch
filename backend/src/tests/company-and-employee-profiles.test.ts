import { describe, it, expect, vi } from 'vitest';
import {
  normalizeHttpUrl,
  normalizePhoneToE164,
  stripHtmlAndControl,
  validateCataloguePrice,
  validateEmailAddress,
  validateEmployeeSlug,
  validateFoundedYear,
  validateGstNumber,
  validateHexColor,
  validatePhoneExtension,
  validatePincode,
} from '../modules/companies/company-validation';
import {
  composePublicBusinessSnapshot,
  validateAndNormalizeBusinessEmployeeDraft,
  validateBusinessProfileForPublish,
} from '../modules/profiles/business-profile-helper';
import { CompaniesService } from '../modules/companies/companies.service';

describe('Company & Employee Business Profile Validation and Composition', () => {
  it('validates and normalizes Indian and international E.164 phone numbers, extensions, emails, URLs, GST, pincode, foundedYear, hex color, and slugs', () => {
    expect(normalizePhoneToE164('9876543210')).toEqual({ ok: true, value: '+919876543210' });
    expect(normalizePhoneToE164('09876543210')).toEqual({ ok: true, value: '+919876543210' });
    expect(normalizePhoneToE164('+91 98765 43210')).toEqual({ ok: true, value: '+919876543210' });
    expect(normalizePhoneToE164('+14155552671')).toEqual({ ok: true, value: '+14155552671' });
    expect(normalizePhoneToE164('12345').ok).toBe(false);

    expect(validatePhoneExtension('204')).toEqual({ ok: true, value: '204' });
    expect(validatePhoneExtension('1234567').ok).toBe(false);
    expect(validatePhoneExtension('12a').ok).toBe(false);

    expect(validateEmailAddress('Priya@Company.COM')).toEqual({
      ok: true,
      value: 'priya@company.com',
    });
    expect(validateEmailAddress('bad-email').ok).toBe(false);

    expect(normalizeHttpUrl('acme.in')).toEqual({ ok: true, value: 'https://acme.in/' });
    expect(normalizeHttpUrl('javascript:alert(1)').ok).toBe(false);
    expect(normalizeHttpUrl('data:text/html,hi').ok).toBe(false);
    expect(
      normalizeHttpUrl('https://evil.example/img.png', { requireCloudinary: true }).ok,
    ).toBe(false);
    expect(
      normalizeHttpUrl('https://res.cloudinary.com/demo/image/upload/v1/logo.png', {
        requireCloudinary: true,
      }).ok,
    ).toBe(true);

    expect(validateGstNumber('29ABCDE1234F1Z5')).toEqual({
      ok: true,
      value: '29ABCDE1234F1Z5',
    });
    expect(validateGstNumber('INVALIDGST').ok).toBe(false);

    expect(validatePincode('560001')).toEqual({ ok: true, value: '560001' });
    expect(validatePincode('56001').ok).toBe(false);

    expect(validateFoundedYear(2020).ok).toBe(true);
    expect(validateFoundedYear(1799).ok).toBe(false);

    expect(validateHexColor('#d4af37')).toEqual({ ok: true, value: '#D4AF37' });
    expect(validateHexColor('D4AF37').ok).toBe(false);

    expect(validateEmployeeSlug('priya-nair')).toEqual({ ok: true, value: 'priya-nair' });
    expect(validateEmployeeSlug('admin').ok).toBe(false);
    expect(validateEmployeeSlug('priya--nair').ok).toBe(false);
    expect(validateEmployeeSlug('-priya').ok).toBe(false);

    expect(validateCataloguePrice('199.5')).toEqual({ ok: true, value: '199.50' });
    expect(validateCataloguePrice('-1').ok).toBe(false);

    expect(stripHtmlAndControl('<b>Hello</b>\u0007')).toBe('Hello');
  });

  it('rejects over-limit personal socials (>8) and invalid employee draft fields with field-level errors', () => {
    expect(() =>
      validateAndNormalizeBusinessEmployeeDraft(
        {
          displayName: 'A',
          personalSocials: Array.from({ length: 9 }, (_, i) => ({
            platform: 'linkedin',
            url: `https://linkedin.com/in/u${i}`,
          })),
        },
        true,
      ),
    ).toThrow();
  });

  it('rejects publishing a business employee profile when company, designation, team member, or contact is missing', async () => {
    const mockDb: any = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }),
    };

    await expect(
      validateBusinessProfileForPublish(mockDb, {
        id: 'prof_1',
        ownerId: 'user_biz_1',
        slug: 'priya-nair',
        displayName: 'Priya Nair',
        designation: null,
        headline: null,
        assignedTeamMemberId: null,
        directPhone: null,
        phone: null,
        whatsapp: null,
        workEmail: null,
        email: null,
        companyId: null,
      } as any),
    ).rejects.toThrow();
  });

  it('composes public business snapshot omitting hidden sections, hiding Enquire when actionUrl is empty, and never leaking employeeCode or internal IDs', async () => {
    const companyRow = {
      id: 'cmp_1',
      businessAccountId: 'user_biz_1',
      name: 'Acme Technologies',
      tagline: 'Smart Enterprise',
      industry: 'SaaS',
      logoUrl: 'https://res.cloudinary.com/demo/image/upload/logo.png',
      coverUrl: 'https://res.cloudinary.com/demo/image/upload/cover.png',
      brandColor: '#111827',
      about: 'Secret about text',
      foundedYear: 2020,
      mainPhone: '+919876543210',
      generalEmail: 'hello@acme.example',
      website: 'https://acme.example/',
      addressLine1: '100 MG Road',
      addressLine2: null,
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560001',
      country: 'India',
      businessHours: [{ day: 'mon', closed: false, open: '09:00', close: '18:00' }],
      gstNumber: '29ABCDE1234F1Z5',
      socialLinks: [{ platform: 'linkedin', url: 'https://linkedin.com/company/acme' }],
    };

    let selectCount = 0;
    const mockDb: any = {
      select: () => ({
        from: () => ({
          where: () => {
            selectCount++;
            if (selectCount === 1) {
              return { limit: async () => [companyRow] };
            }
            return {
              orderBy: async () => [
                {
                  id: 'cci_1',
                  title: 'NFC Enterprise Kit',
                  type: 'product',
                  description: 'Bulk smart cards',
                  price: '4999.00',
                  currency: 'INR',
                  imageUrl: null,
                  actionUrl: null,
                  actionLabel: 'Enquire',
                },
              ],
            };
          },
        }),
      }),
    };

    const composed = await composePublicBusinessSnapshot(
      mockDb,
      {
        id: 'prof_emp_1',
        ownerId: 'user_biz_1',
        companyId: 'cmp_1',
        assignedTeamMemberId: 'tm_1',
        slug: 'priya-nair',
        displayName: 'Priya Nair',
        designation: 'VP Sales',
        department: 'Sales',
        employeeCode: 'INTERNAL-EMP-007',
        directPhone: '+919988776655',
        whatsapp: '+919988776655',
        workEmail: 'priya@acme.example',
        phoneExtension: '104',
        bio: 'Helping teams connect.',
        avatarUrl: null,
        coverUrl: null,
        locationOverride: null,
        personalSocials: [{ platform: 'linkedin', url: 'https://linkedin.com/in/priya' }],
        visibility: {
          showAbout: false,
          showBranches: false,
          showVentures: false,
          showCatalogue: true,
          showCompanySocials: false,
          showBusinessHours: false,
          showGst: false,
        },
      } as any,
      { id: 'prof_emp_1', slug: 'priya-nair', status: 'PUBLISHED' },
    );

    const serialized = JSON.stringify(composed);
    expect(serialized).not.toContain('INTERNAL-EMP-007');
    expect(serialized).not.toContain('employeeCode');
    expect(serialized).not.toContain('user_biz_1');
    expect(serialized).not.toContain('Secret about text');
    expect(serialized).not.toContain('29ABCDE1234F1Z5');

    expect(composed.company.name).toBe('Acme Technologies');
    expect(composed.company.about).toBeUndefined();
    expect(composed.company.gstNumber).toBeUndefined();
    expect(composed.company.socialLinks).toBeUndefined();
    expect(composed.company.businessHours).toBeUndefined();
    expect(composed.businesses).toEqual([]);
    expect(composed.catalogue[0].actionUrl).toBeNull();
    expect(composed.catalogue[0].actionLabel).toBeNull();
  });

  it('prevents non-business accounts from reading or editing company details', async () => {
    const mockDbService: any = {
      db: {
        select: () => ({
          from: () => ({
            where: () => ({
              limit: async () => [{ accountType: 'personal' }],
            }),
          }),
        }),
      },
    };
    const service = new CompaniesService(mockDbService, { del: vi.fn() } as any);
    await expect(
      service.getCompanyDetails({ userId: 'personal_user_1', email: 'p@example.com' } as any),
    ).rejects.toThrow('Company profile is only available for Business accounts.');
  });
});
