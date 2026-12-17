import pages from '../config/discovery.json';
import { MetaTags } from '../components/seo/MetaTags';
import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import '../styles/landing.css';
import { SiteNavbar } from '../components/landing/SiteNavbar';
import { SiteFooter } from '../components/landing/SiteFooter';

export function PublicLayout() {
  const { pathname } = useLocation();
  const page = pages[pathname as keyof typeof pages];
  const canonical = 'https://www.taptch.com' + pathname;
  const isHome = pathname === '/';

  return (
    <div className="taptch-landing min-h-screen flex flex-col bg-[#F3F4F6] text-[#202C3F]">
      {page && <MetaTags title={page[0]} description={page[1]} canonicalUrl={canonical}
        ogType="website" ogImage="https://www.taptch.com/assets/products/premium-product-lineup.webp"
        jsonLd={{ '@context':'https://schema.org', '@type': ['/shop','/templates'].includes(pathname) ? 'CollectionPage' : 'WebPage',
          name:page[0], description:page[1], url:canonical, publisher:{'@type':'Organization', name:'Taptch',
            url:'https://www.taptch.com/', sameAs:['https://www.instagram.com/taptch/']} }} />}
      <SiteNavbar />
      <main className={isHome ? 'flex-1' : 'flex-1 pt-[72px]'}>
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
