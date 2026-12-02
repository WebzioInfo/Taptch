import type { CustomTemplateProfileInput } from './custom-template-renderer';

const SAMPLE_AVATAR_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120' fill='none'><rect width='120' height='120' rx='60' fill='%230F172A'/><circle cx='60' cy='46' r='20' fill='%2394A3B8'/><path d='M24 104c6-20 22-30 36-30s30 10 36 30' fill='%2394A3B8'/></svg>";

function makeLogoSvg(letter: string, bg: string): string {
  return `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><rect width='80' height='80' rx='16' fill='${encodeURIComponent(
    bg,
  )}'/><text x='40' y='50' text-anchor='middle' font-family='Inter,sans-serif' font-size='32' font-weight='700' fill='%23FFFFFF'>${letter}</text></svg>`;
}

export const BUILDER_SAMPLE_PROFILE = {
  displayName: 'Alex Morgan',
  headline: 'Creative Director & Entrepreneur',
  location: 'London, United Kingdom',
  avatarUrl: SAMPLE_AVATAR_SVG,
  bio: 'Designing modern digital experiences, scalable brand systems, and contactless networking tools.',
  phone: '+44 20 7946 0958',
  whatsapp: '+44 20 7946 0958',
  email: 'alex.morgan@example.com',
  website: 'https://example.com',
  socialLinks: [
    { platform: 'instagram', label: 'Instagram', url: 'https://instagram.com/example' },
    { platform: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/example' },
    { platform: 'facebook', label: 'Facebook', url: 'https://facebook.com/example' },
    { platform: 'youtube', label: 'YouTube', url: 'https://youtube.com/@example' },
  ],
  businesses: [
    {
      id: 'sample-biz-1',
      companyName: 'Webzio',
      roleTitle: 'Co-Founder',
      description: 'Technology and digital product development.',
      address: 'Kerala, India',
      logoUrl: makeLogoSvg('W', '#0F172A'),
    },
    {
      id: 'sample-biz-2',
      companyName: 'Creative Labs',
      roleTitle: 'Founder',
      description: 'Creative solutions and brand experiences.',
      address: 'London, UK',
      logoUrl: makeLogoSvg('C', '#1D4ED8'),
    },
    {
      id: 'sample-biz-3',
      companyName: 'Digital Works',
      roleTitle: 'Director',
      description: 'Building modern digital experiences.',
      address: 'Bengaluru, India',
      logoUrl: makeLogoSvg('D', '#047857'),
    },
  ],
  upiId: 'alex.demo@upi',
  upiPayeeName: 'Alex Morgan (Demo)',
};

/**
 * Merges centralized preview-only sample data onto the live preview snapshot.
 * User-entered or saved profile values ALWAYS take priority.
 * Never mutates the source form state or API save payload.
 */
export function buildPreviewWithSampleFallback<T extends CustomTemplateProfileInput & Record<string, any>>(
  userPreview: T,
  hasSavedProfile: boolean,
): T {
  const hasAnyUserCore =
    Boolean(userPreview.displayName?.trim()) ||
    Boolean(userPreview.headline?.trim()) ||
    Boolean(userPreview.bio?.trim()) ||
    Boolean(userPreview.phone?.trim()) ||
    Boolean(userPreview.email?.trim()) ||
    Boolean(userPreview.location?.trim());

  // Existing saved profiles or profiles with user-entered data keep exact user values;
  // only empty fields on a new/empty profile show preview-only sample demonstration data.
  if (hasSavedProfile && hasAnyUserCore) {
    return userPreview;
  }

  const customFields = userPreview.customFields || {};
  const hasUserUpi = Boolean(customFields.upiId?.trim());

  return {
    ...userPreview,
    displayName: userPreview.displayName?.trim() || BUILDER_SAMPLE_PROFILE.displayName,
    headline: userPreview.headline?.trim() || BUILDER_SAMPLE_PROFILE.headline,
    location: userPreview.location?.trim() || BUILDER_SAMPLE_PROFILE.location,
    address: userPreview.address?.trim() || BUILDER_SAMPLE_PROFILE.location,
    avatarUrl: userPreview.avatarUrl?.trim() || BUILDER_SAMPLE_PROFILE.avatarUrl,
    bio: userPreview.bio?.trim() || BUILDER_SAMPLE_PROFILE.bio,
    phone: userPreview.phone?.trim() || BUILDER_SAMPLE_PROFILE.phone,
    whatsapp: userPreview.whatsapp?.trim() || BUILDER_SAMPLE_PROFILE.whatsapp,
    email: userPreview.email?.trim() || BUILDER_SAMPLE_PROFILE.email,
    website: userPreview.website?.trim() || BUILDER_SAMPLE_PROFILE.website,
    socialLinks:
      userPreview.socialLinks && userPreview.socialLinks.length > 0
        ? userPreview.socialLinks
        : BUILDER_SAMPLE_PROFILE.socialLinks,
    businesses:
      userPreview.businesses && userPreview.businesses.length > 0
        ? userPreview.businesses
        : BUILDER_SAMPLE_PROFILE.businesses,
    customFields: {
      ...customFields,
      location: customFields.location?.trim() || BUILDER_SAMPLE_PROFILE.location,
      upiId: hasUserUpi ? customFields.upiId : BUILDER_SAMPLE_PROFILE.upiId,
      upiPayeeName: hasUserUpi
        ? customFields.upiPayeeName
        : BUILDER_SAMPLE_PROFILE.upiPayeeName,
      isSampleUpi: !hasUserUpi,
    },
  };
}
