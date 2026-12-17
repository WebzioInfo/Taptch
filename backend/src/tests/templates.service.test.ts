import { describe, it, expect } from 'vitest';
import { SEEDED_TEMPLATES, TemplatesService } from '../modules/templates/templates.service';

describe('Backend Templates Service', () => {
    it('should expose active templates including 7 personal, 5 staff and 4 company templates', () => {
      expect(SEEDED_TEMPLATES.length).toBe(16);
      const ids = SEEDED_TEMPLATES.map((t) => t.id);
      expect(ids).toEqual([
        'cinematic-noir',
        'dark-premium',
        'corporate-blue',
        'terracotta-craft',
        'obsidian-split',
        'company-meridian', 'company-ironwood',
        'indigo-banner',
        'terracotta-hero',
        'teal-bento',
        'personal-lumen', 'personal-orbit', 'company-atlas', 'company-grove', 'staff-slate', 'staff-pulse',
      ]);
      expect(SEEDED_TEMPLATES[0].templateType).toBe('PERSONAL');
      expect(SEEDED_TEMPLATES[0].supportedProfileTypes).toEqual(['personal']);
      expect(SEEDED_TEMPLATES[1].supportedProfileTypes).toEqual(['personal']);
      expect(SEEDED_TEMPLATES[2].templateType).toBe('BUSINESS');
      expect(SEEDED_TEMPLATES[2].supportedProfileTypes).toEqual(['business']);
      expect(SEEDED_TEMPLATES[3].templateType).toBe('BUSINESS');
      expect(SEEDED_TEMPLATES[3].supportedProfileTypes).toEqual(['business']);
      expect(SEEDED_TEMPLATES[4].templateType).toBe('BUSINESS');
      expect(SEEDED_TEMPLATES[4].supportedProfileTypes).toEqual(['business']);
    });

    it('filters templates by accountType and templateType', async () => {
      const mockDbService: any = { db: {} };
      const service = new TemplatesService(mockDbService);

      const personalTemplates = await service.findAll({ accountType: 'personal' });
      expect(personalTemplates.map((t) => t.id)).toEqual([
        'cinematic-noir',
        'dark-premium',
        'indigo-banner',
        'terracotta-hero',
        'teal-bento',
        'personal-lumen', 'personal-orbit',
      ]);

      const businessTemplates = await service.findAll({ accountType: 'business' });
      expect(businessTemplates.map((t) => t.id)).toEqual([
        'corporate-blue',
        'terracotta-craft',
        'obsidian-split', 'staff-slate', 'staff-pulse',
      ]);

      const explicitPersonal = await service.findAll({ templateType: 'PERSONAL' });
      expect(explicitPersonal.map((t) => t.id)).toEqual([
        'cinematic-noir',
        'dark-premium',
        'indigo-banner',
        'terracotta-hero',
        'teal-bento',
        'personal-lumen', 'personal-orbit',
      ]);

      const explicitBusiness = await service.findAll({ templateType: 'BUSINESS' });
      expect(explicitBusiness.map((t) => t.id)).toEqual([
        'corporate-blue',
        'terracotta-craft',
        'obsidian-split', 'staff-slate', 'staff-pulse',
      ]);
    });

    it('should find template by id or slug correctly', async () => {
      const mockDbService: any = {
        db: {
          select: () => ({
            from: () => ({
              where: () => Promise.resolve([]),
            }),
          }),
        },
      };

      const service = new TemplatesService(mockDbService);
      const cinematic: any = await service.findOne('cinematic-noir');
      expect(cinematic.name).toBe('Noir');
      expect(cinematic.defaultColors.primary).toBe('#0866F8');
      expect(cinematic.premiumTier || cinematic.requiredPlanId).toBe('nano');
    });

    it('should throw NotFoundException for invalid template ID', async () => {
      const mockDbService: any = {
        db: {
          select: () => ({
            from: () => ({
              where: () => Promise.resolve([]),
            }),
          }),
        },
      };

      const service = new TemplatesService(mockDbService);
      await expect(service.findOne('non-existent-template-id')).rejects.toThrow(
        'Template "non-existent-template-id" not found.'
      );
    });
  });
