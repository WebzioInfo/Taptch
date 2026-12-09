import React from 'react';
import { Outlet } from 'react-router-dom';
import '../styles/landing.css';
import { SiteNavbar } from '../components/landing/SiteNavbar';
import { SiteFooter } from '../components/landing/SiteFooter';

export function PublicLayout() {
  return (
    <div className="taptch-landing min-h-screen flex flex-col bg-[#F3F4F6] text-[#202C3F]">
      <SiteNavbar />
      <main className="flex-1 pt-[72px]">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
