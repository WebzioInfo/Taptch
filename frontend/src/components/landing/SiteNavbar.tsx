import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, User, X } from 'lucide-react';
import { BrandLogo } from '../brand';
import { useSession } from '../../lib/auth/client';

const NAV_LINKS = [
  { label: 'NFC Cards', to: '/nfc-cards', type: 'route' },
  { label: 'Features', to: '/#features', type: 'hash', sectionId: 'features' },
  { label: 'Pricing', to: '/pricing', type: 'route' },
] as const;

export function SiteNavbar() {
  const location = useLocation();
  const { data: session, isPending } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [overDark, setOverDark] = useState(false);
  const [activeHashSection, setActiveHashSection] = useState<string | null>(null);
  const menuDialogRef = useRef<HTMLDivElement | null>(null);
  const hamburgerRef = useRef<HTMLButtonElement | null>(null);

  // Close mobile menu on route/hash change
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  // Body scroll lock + Escape + focus trap for mobile menu
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialog = menuDialogRef.current;
    const focusables = dialog?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    focusables?.[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        hamburgerRef.current?.focus();
        return;
      }
      if (e.key === 'Tab' && focusables && focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  // Track scroll blur + dark section overlap
  useEffect(() => {
    let rafId = 0;
    const updateNavState = () => {
      rafId = 0;
      setScrolled(window.scrollY > 12);
      const darkSections = document.querySelectorAll<HTMLElement>('[data-dark-section="true"]');
      const probeY = 36;
      let isDark = false;
      darkSections.forEach((sec) => {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom >= probeY) {
          isDark = true;
        }
      });
      setOverDark(isDark);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateNavState);
      }
    };

    updateNavState();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [location.pathname]);

  // Observe #features section on landing page for active underline
  useEffect(() => {
    if (location.pathname !== '/') {
      setActiveHashSection(null);
      return;
    }
    const featuresEl = document.getElementById('features');
    if (!featuresEl || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveHashSection('features');
          } else {
            setActiveHashSection((prev) => (prev === 'features' ? null : prev));
          }
        }
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0 },
    );
    observer.observe(featuresEl);
    return () => observer.disconnect();
  }, [location.pathname]);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    item: (typeof NAV_LINKS)[number],
  ) => {
    setMobileOpen(false);
    if (item.type === 'hash' && location.pathname === '/') {
      const el = document.getElementById(item.sectionId);
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const isItemActive = (item: (typeof NAV_LINKS)[number]): boolean => {
    if (item.type === 'route') {
      return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
    }
    return location.pathname === '/' && activeHashSection === item.sectionId;
  };

  const headerBgClass = overDark
    ? 'bg-[#0c0c0d]/70 backdrop-blur-xl text-[#f3f4f5]'
    : scrolled
      ? 'bg-[#f3f4f5]/80 backdrop-blur-xl text-[#191c1d]'
      : 'bg-transparent text-[#191c1d]';

  return (
    <>
      <header className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${headerBgClass}`}>
        <div className="h-[72px] max-w-[1440px] mx-auto px-6 md:px-20 flex items-center justify-between">
          <div className={overDark ? 'lp-dark-logo' : ''}>
            <BrandLogo variant="horizontal" size="md" asLink href="/" />
          </div>

          <nav aria-label="Main" className="hidden md:flex items-center gap-8">
            {NAV_LINKS.map((item) => {
              const active = isItemActive(item);
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={(e) => handleLinkClick(e, item)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1 text-base transition-colors duration-200 ${
                    active
                      ? overDark
                        ? 'text-[#f3f4f5] font-medium after:content-[""] after:absolute after:left-0 after:bottom-[-2px] after:w-full after:h-[2px] after:bg-[#f3f4f5]'
                        : 'text-[#0c0c0d] font-medium after:content-[""] after:absolute after:left-0 after:bottom-[-2px] after:w-full after:h-[2px] after:bg-[#0c0c0d]'
                      : overDark
                        ? 'text-[#c3c6ce] hover:text-[#ffffff]'
                        : 'text-[#6b6f76] hover:text-[#0c0c0d]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-4 md:gap-6">
            {isPending ? (
              <div
                className={`h-10 w-28 rounded-full animate-pulse ${
                  overDark ? 'bg-white/15' : 'bg-[#e1e3e4]'
                }`}
              />
            ) : session?.user ? (
              <>
                <Link
                  to="/dashboard"
                  className={`inline-flex items-center justify-center text-sm md:text-base rounded-full px-6 md:px-7 py-2.5 transition-all duration-200 hover:scale-[0.98] active:scale-[0.96] ${
                    overDark ? 'bg-[#f3f4f5] text-[#0c0c0d]' : 'bg-[#0c0c0d] text-[#f3f4f5]'
                  }`}
                >
                  Dashboard
                </Link>
                <Link
                  to="/dashboard"
                  aria-label="Account dashboard"
                  className={`hidden sm:flex w-8 h-8 rounded-full items-center justify-center transition-colors ${
                    overDark ? 'bg-[#f3f4f5] text-[#0c0c0d]' : 'bg-[#0c0c0d] text-[#f3f4f5]'
                  }`}
                >
                  <User className="w-4 h-4" strokeWidth={1.75} />
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className={`hidden md:inline-block text-base transition-colors duration-200 ${
                    overDark ? 'text-[#c3c6ce] hover:text-[#ffffff]' : 'text-[#6b6f76] hover:text-[#0c0c0d]'
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className={`inline-flex items-center justify-center text-sm md:text-base rounded-full px-5 md:px-7 py-2.5 transition-all duration-200 hover:scale-[0.98] active:scale-[0.96] ${
                    overDark ? 'bg-[#f3f4f5] text-[#0c0c0d]' : 'bg-[#0c0c0d] text-[#f3f4f5]'
                  }`}
                >
                  Get yours
                </Link>
              </>
            )}

            <button
              ref={hamburgerRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              className={`md:hidden w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                overDark ? 'bg-white/15 text-[#f3f4f5]' : 'bg-[#eaebed] text-[#0c0c0d]'
              }`}
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen black mobile menu */}
      {mobileOpen && (
        <div
          ref={menuDialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-0 z-[60] bg-[#0C0C0D] text-[#f3f4f5] flex flex-col justify-between p-6"
        >
          <div className="flex items-center justify-between">
            <div className="lp-dark-logo">
              <BrandLogo
                variant="horizontal"
                size="md"
                asLink
                href="/"
                onClick={() => setMobileOpen(false)}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                hamburgerRef.current?.focus();
              }}
              aria-label="Close menu"
              className="w-10 h-10 rounded-full bg-[#1a1a1c] text-[#f3f4f5] flex items-center justify-center"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>

          <nav aria-label="Mobile navigation links" className="flex flex-col gap-6 my-auto">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={(e) => handleLinkClick(e, item)}
                className="text-3xl font-medium tracking-tight text-[#f3f4f5]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to={session?.user ? '/dashboard' : '/login'}
              onClick={() => setMobileOpen(false)}
              className="text-3xl font-medium tracking-tight text-[#c3c6ce]"
            >
              {session?.user ? 'Dashboard' : 'Sign in'}
            </Link>
          </nav>

          <div className="pt-6">
            <Link
              to={session?.user ? '/dashboard' : '/register'}
              onClick={() => setMobileOpen(false)}
              className="block w-full py-3.5 rounded-full bg-[#f3f4f5] text-[#000000] text-center font-medium"
            >
              {session?.user ? 'Go to Dashboard' : 'Get yours'}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
