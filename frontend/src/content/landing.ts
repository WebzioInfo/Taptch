export type LandingMaterial = 'PVC' | 'Metal';

export interface LandingCardOption {
  material: LandingMaterial;
  finish: string;
  name: string;
  priceInr: number;
  imagePath: string;
}

export interface LandingPlan {
  id: string;
  name: string;
  priceInrPerYear: number;
  tagline: string;
  features: string[];
  highlighted?: boolean;
}

export const LANDING_HERO = {
  headlineLead: 'One tap, your entire world',
  headlineAccent: 'shared.',
  subline:
    'One physical NFC card and one live digital profile that updates everywhere without reprinting.',
  primaryCta: 'Get this card',
  secondaryCta: 'Explore NFC rack',
  image: {
    src: '/images/hero-tap.webp',
    alt: 'Hand tapping a Taptch NFC card onto a smartphone',
    width: 1200,
    height: 900,
  },
} as const;

export const LANDING_CARDS: LandingCardOption[] = [
  {
    material: 'PVC',
    finish: 'Black',
    name: 'Matte Black PVC Card',
    priceInr: 1499,
    imagePath: '/images/cards/angled/pvc-black.webp',
  },
  {
    material: 'PVC',
    finish: 'White',
    name: 'Chalk White PVC Card',
    priceInr: 1499,
    imagePath: '/images/cards/angled/pvc-white.webp',
  },
  {
    material: 'Metal',
    finish: 'Black',
    name: 'Brushed Black Metal Card',
    priceInr: 2499,
    imagePath: '/images/cards/angled/metal-black.webp',
  },
  {
    material: 'Metal',
    finish: 'Silver',
    name: 'Brushed Silver Metal Card',
    priceInr: 2499,
    imagePath: '/images/cards/angled/metal-silver.webp',
  },
  {
    material: 'Metal',
    finish: 'Gold',
    name: 'Brushed Gold Metal Card',
    priceInr: 2499,
    imagePath: '/images/cards/angled/metal-gold.webp',
  },
  {
    material: 'Metal',
    finish: 'Rose Gold',
    name: 'Rose Gold Metal Card',
    priceInr: 2499,
    imagePath: '/images/cards/angled/metal-rose-gold.webp',
  },
];

export const LANDING_MATERIAL_PRICES: Record<LandingMaterial, number> = {
  PVC: 1499,
  Metal: 2499,
};

export const LANDING_FINISHES_BY_MATERIAL: Record<LandingMaterial, string[]> = {
  PVC: ['Black', 'White'],
  Metal: ['Black', 'Silver', 'Gold', 'Rose Gold'],
};

export const LANDING_BENEFITS = [
  {
    title: 'Tap to share',
    description: 'Works on iPhone & Android with no app required.',
  },
  {
    title: 'Edit anytime',
    description: 'Update links, roles, and contact details without reprinting.',
  },
  {
    title: 'Built to last',
    description: 'Precision-finished PVC and stainless steel cards.',
  },
] as const;

export const LANDING_COLLECTIONS = [
  {
    title: 'Personal',
    desc: 'One card, one live profile for solo founders and creators.',
    img: '/images/cards/angled/pvc-white.webp',
    material: 'PVC' as LandingMaterial,
    finish: 'White',
  },
  {
    title: 'Business',
    desc: 'Branded cards with custom templates and lead capture.',
    img: '/images/cards/angled/pvc-black.webp',
    material: 'PVC' as LandingMaterial,
    finish: 'Black',
  },
  {
    title: 'Team',
    desc: 'Shared team space with instant role updates from one dashboard.',
    img: '/images/cards/angled/metal-silver.webp',
    material: 'Metal' as LandingMaterial,
    finish: 'Silver',
  },
  {
    title: 'Metal',
    desc: 'Precision-milled stainless steel with laser-etched detail.',
    img: '/images/cards/angled/metal-black.webp',
    material: 'Metal' as LandingMaterial,
    finish: 'Black',
  },
] as const;

export const LANDING_PLANS: LandingPlan[] = [
  {
    id: 'nano',
    name: 'Nano',
    priceInrPerYear: 0,
    tagline: 'Essential digital profile',
    features: ['1 digital profile', '10 custom links', 'QR & NFC sharing'],
  },
  {
    id: 'micro',
    name: 'Micro',
    priceInrPerYear: 499,
    tagline: 'For solo professionals',
    features: ['3 digital profiles', 'Lead capture form', 'Analytics & vCard'],
  },
  {
    id: 'mini',
    name: 'Mini',
    priceInrPerYear: 1499,
    tagline: 'For growing creators & studios',
    features: ['10 digital profiles', 'Custom templates', 'Priority support'],
    highlighted: true,
  },
  {
    id: 'max',
    name: 'Max',
    priceInrPerYear: 2999,
    tagline: 'For teams & organizations',
    features: ['25 team profiles', 'Shared team dashboard', 'Dedicated onboarding'],
  },
];

export const LANDING_FINAL_CTA = {
  headlineLead: 'Ready to',
  headlineAccent: 'drop',
  headlineTail: 'paper?',
  subline: 'Pick your card and start sharing in minutes.',
  primaryCta: 'Explore NFC rack',
} as const;
