export const shopCards = { label: 'Shop Cards', to: '/nfc-cards', num: '01' } as const;
export const benefits = { label: 'Benefits', to: '/benefits', num: '02' } as const;
export const plans = { label: 'Plans', to: '/pricing', num: '03' } as const;

export const NAV_LINKS = [shopCards, benefits, plans] as const;
