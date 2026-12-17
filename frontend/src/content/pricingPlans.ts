export interface PricingPlan {
  id: 'free' | 'professional' | 'business';
  order: number;
  name: string;
  price: string;
  billingPeriod: string;
  badge?: string;
  highlighted?: boolean;
  description: string;
  features: string[];
  ctaLabel: string;
}

export interface ComparisonRow {
  feature: string;
  free: boolean;
  professional: boolean;
  business: boolean;
}

export interface PricingFaqItem {
  question: string;
  answer: string;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    order: 1,
    name: 'Free',
    price: '₹0',
    billingPeriod: 'Forever',
    description: 'Introduce yourself and make it easy for people to save your details.',
    features: [
      'Create a digital identity profile',
      'Personal profile URL',
      'Basic profile customization',
      'Contact information',
      'Social media links',
      'Share your digital profile',
      'QR code access',
    ],
    ctaLabel: 'Get Started',
  },
  {
    id: 'professional',
    order: 2,
    name: 'Professional',
    price: 'Enquire',
    billingPeriod: 'Per year',
    badge: 'MOST POPULAR',
    highlighted: true,
    description: 'A complete professional presence for individuals.',
    features: [
      'Everything in Free',
      'Advanced profile customization',
      'Premium profile themes',
      'Multiple digital profiles',
      'Profile management',
      'Professional contact sharing',
      'Enhanced profile presentation',
    ],
    ctaLabel: 'Choose Professional',
  },
  {
    id: 'business',
    order: 3,
    name: 'Business',
    price: 'Enquire',
    billingPeriod: 'Per year',
    description: 'Represent one company and give each team member a profile of their own.',
    features: [
      'Dedicated company page',
      'Team directory',
      'Staff profiles with photos and roles',
      'Business descriptions and locations',
      'Business website and contact details',
      'Business catalogue presentation',
      'Centralized business profile management',
    ],
    ctaLabel: 'Choose Business',
  },
];

export const COMPARISON_ROWS: ComparisonRow[] = [
  { feature: 'Create a digital identity profile', free: true, professional: true, business: true },
  { feature: 'Personal profile URL & QR code access', free: true, professional: true, business: true },
  { feature: 'Contact information & social media links', free: true, professional: true, business: true },
  { feature: 'Advanced profile customization & premium themes', free: false, professional: true, business: true },
  { feature: 'Multiple digital profiles & management', free: false, professional: true, business: true },
  { feature: 'Professional contact sharing & enhanced presentation', free: false, professional: true, business: true },
  { feature: 'Business identity profile & multiple ventures', free: false, professional: false, business: true },
  { feature: 'Business descriptions, locations & catalogue presentation', free: false, professional: false, business: true },
  { feature: 'Centralized business profile management', free: false, professional: false, business: true },
];

export const PRICING_FAQS: PricingFaqItem[] = [
  {
    question: 'Can I start using Taptch for free?',
    answer:
      'Yes. You can create an account and set up a Free digital identity profile with your personal URL, contact details, social links, and QR code access at no cost.',
  },
  {
    question: 'Do I need to purchase an NFC card separately?',
    answer:
      'Yes. Physical PVC and Metal NFC cards are purchased separately from the NFC Cards catalogue. Once you order a card, you can connect it to any of your digital profiles.',
  },
  {
    question: 'Can I upgrade my plan later?',
    answer:
      'Yes. You can start on the Free tier and reach out through your dashboard or support whenever you are ready to move to Professional or Business.',
  },
  {
    question: 'What is the difference between Personal and Business?',
    answer:
      'Personal profiles focus on individual contact sharing and social links, while Business profiles add company identity, multiple business ventures, locations, and product/service catalogue layouts.',
  },
  {
    question: 'Can I share my digital profile without an NFC card?',
    answer:
      'Yes. Every profile includes a shareable personal URL and QR code that anyone can open directly from a smartphone browser.',
  },
];
