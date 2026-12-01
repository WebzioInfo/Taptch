import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Hero } from '../components/landing/Hero';
import { Handshake } from '../components/landing/Handshake';
import { PaperLimits } from '../components/landing/PaperLimits';
import { SmallThings } from '../components/landing/SmallThings';
import { Templates } from '../components/landing/Templates';
import { CardShowcase } from '../components/landing/CardShowcase';
import { Pricing } from '../components/landing/Pricing';
import { FAQ } from '../components/landing/FAQ';
import { Final } from '../components/landing/Final';

const ROUTE_SECTION_MAP: Record<string, string> = {
  '/how-it-works': 'handshake',
  '/features': 'features',
  '/faq': 'faq',
  '/nfc-business-card': 'handshake',
  '/digital-business-card': 'templates',
};

export function HomePage() {
  const location = useLocation();

  useEffect(() => {
    const hashId = location.hash ? location.hash.slice(1) : '';
    const sectionId = hashId || ROUTE_SECTION_MAP[location.pathname];
    if (!sectionId) return;
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}, [location.pathname, location.hash]);

return (
    <div className="flex flex-col w-full overflow-x-clip relative">
      <Hero />
      <Handshake />
      <PaperLimits />
      <SmallThings />
      <Templates />
      <CardShowcase />
      <Pricing />
      <FAQ />
      <Final />
    </div>
    );
}
