import React from 'react';
import { Outlet } from 'react-router-dom';
import '../styles/landing.css';
import { SiteNavbar } from '../components/landing/SiteNavbar';
import { SiteFooter } from '../components/landing/SiteFooter';

export function PublicLayout() {
  return (
    <div className="taptch-landing min-h-screen flex flex-col bg-[#f3f4f5] text-[#191c1d]">
      <SiteNavbar />
      <main className="flex-1 pt-[72px]">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
