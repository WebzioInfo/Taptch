import { benefits, plans, shopCards } from './siteNavigation';
import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../brand';
import { brandConfig } from '../../config/brand';

export function SiteFooter() {
  return (
    <footer
      data-dark-section="true"
      className="w-full bg-[#181c22] text-[#F3F4F6] pt-16 lg:pt-24 pb-12"
    >
      <div className="max-w-[1440px] mx-auto px-6 md:px-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 mb-14">
          <div className="md:col-span-5 space-y-4">
            <div className="lp-dark-logo">
              <BrandLogo variant="horizontal" size="md" asLink href="/" />
            </div>
            <p className="text-base text-[#80848b] max-w-sm leading-relaxed">
              Physical NFC cards and customizable digital profiles for forward-thinking professionals and teams.
            </p>
            <a
              href={`mailto:${brandConfig.supportEmail}`}
              className="inline-block text-base text-[#ffffff] hover:text-[#c3c6ce] transition-colors"
            >
              {brandConfig.supportEmail}
            </a>
            <a className="block text-white hover:underline" href="https://www.instagram.com/taptch/">Instagram @taptch</a>
          </div>

          <div className="md:col-span-2">
            <div className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#80848b] mb-4">
              Product
            </div>
            <ul className="space-y-2.5 text-base">
              <li>
                <Link to={shopCards.to} className="text-[#c3c6ce] hover:text-[#ffffff] transition-colors">
                  {shopCards.label}
                </Link>
              </li>
              <li>
                <Link to="/templates" className="text-[#c3c6ce] hover:text-[#ffffff] transition-colors">
                  Profile Templates
                </Link>
              </li>
              <li>
                <Link to={plans.to} className="text-[#c3c6ce] hover:text-[#ffffff] transition-colors">
                  {plans.label}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <div className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#80848b] mb-4">
              Explore
            </div>
            <ul className="space-y-2.5 text-base">
              <li>
                <Link to={benefits.to} className="text-[#c3c6ce] hover:text-[#ffffff] transition-colors">
                  {benefits.label}
                </Link>
              </li>
              <li>
                <Link to="/#handshake" className="text-[#c3c6ce] hover:text-[#ffffff] transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/#faq" className="text-[#c3c6ce] hover:text-[#ffffff] transition-colors">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <div className="font-label-caps text-xs uppercase tracking-[0.12em] text-[#80848b] mb-4">
              Account
            </div>
            <ul className="space-y-2.5 text-base">
              <li>
                <Link to="/login" className="text-[#c3c6ce] hover:text-[#ffffff] transition-colors">
                  Sign in
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-[#c3c6ce] hover:text-[#ffffff] transition-colors">
                  Create account
                </Link>
              </li>
              <li>
                <Link to="/orders" className="text-[#c3c6ce] hover:text-[#ffffff] transition-colors">
                  Order tracking
                </Link>
              </li>
              <li>
                <Link to="/support" className="text-[#c3c6ce] hover:text-[#ffffff] transition-colors">
                  Support
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-[#80848b]/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-2 text-sm text-[#80848b]">
          <p>&copy; {brandConfig.name} &middot; by {brandConfig.legalName}</p>
          <p>Engineered with tactile precision.</p>
        </div>
      </div>
    </footer>
  );
}
