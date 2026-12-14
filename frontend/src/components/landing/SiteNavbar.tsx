import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BrandLogo } from '../brand';
import { useSession, performCompleteLogout } from '../../lib/auth/client';
import { ProfileDropdown } from '../common/ProfileDropdown';

const NAV_LINKS = [
  { label: 'NFC Cards', to: '/nfc-cards', num: '01' },
  { label: 'Features', to: '/features', num: '02' },
  { label: 'Pricing', to: '/pricing', num: '03' },
] as const;

const MOBILE_MENU_ID = 'mobile-notch-menu';

function NotchFlareLeft({
  className,
  color,
}: {
  className?: string;
  color: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute -left-[18px] block h-[18px] w-[18px] overflow-hidden ${className ?? ''}`}
    >
      <span
        className="block h-full w-full rounded-tr-[18px]"
        style={{ boxShadow: `8px -8px 0 8px ${color}` }}
      />
    </span>
  );
}

function NotchFlareRight({
  className,
  color,
}: {
  className?: string;
  color: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute -right-[18px] block h-[18px] w-[18px] overflow-hidden ${className ?? ''}`}
    >
      <span
        className="block h-full w-full rounded-tl-[18px]"
        style={{ boxShadow: `-8px -8px 0 8px ${color}` }}
      />
    </span>
  );
}

function parseRgbColor(bg: string): { r: number; g: number; b: number; a: number } | null {
  const match = bg.match(
    /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d+(?:\.\d+)?))?\s*\)$/i,
  );
  if (!match) return null;
  const r = Number(match[1]);
  const g = Number(match[2]);
  const b = Number(match[3]);
  const a = match[4] !== undefined ? Number(match[4]) : 1;
  return { r, g, b, a };
}

function isDarkColor({ r, g, b }: { r: number; g: number; b: number }): boolean {
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance < 0.35;
}

function sampleBackgroundIsDark(
  ignoreContainers: Array<HTMLElement | null>,
): boolean {
  if (
    typeof document === 'undefined' ||
    typeof window === 'undefined' ||
    typeof document.elementsFromPoint !== 'function'
  ) {
    return false;
  }

  const probeX = Math.floor(window.innerWidth / 2);
  const probeY = Math.min(26, Math.max(1, window.innerHeight - 1));
  const stack = document.elementsFromPoint(probeX, probeY);

  for (const rawEl of stack) {
    if (!(rawEl instanceof HTMLElement)) continue;
    if (ignoreContainers.some((container) => container && container.contains(rawEl))) {
      continue;
    }

    let current: HTMLElement | null = rawEl;
    while (current) {
      if (ignoreContainers.some((container) => container && container.contains(current))) {
        break;
      }
      const bg = window.getComputedStyle(current).backgroundColor;
      const parsed = parseRgbColor(bg);
      if (parsed && parsed.a > 0.05) {
        return isDarkColor(parsed);
      }
      current = current.parentElement;
    }
  }

  return false;
}

export function SiteNavbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: session, isPending } = useSession();

  const handleLogout = useCallback(() => {
    performCompleteLogout(queryClient, navigate, '/');
  }, [queryClient, navigate]);

  const dashboardDestination =
    session?.user?.systemRole === 'super_admin' || session?.user?.systemRole === 'admin'
      ? '/admin'
      : session?.user?.systemRole === 'support_admin'
        ? '/admin/tickets'
        : '/dashboard';

  const [mobileOpen, setMobileOpen] = useState(false);
  const [panelMounted, setPanelMounted] = useState(false);
  const [inverted, setInverted] = useState(() => location.pathname === '/');
  const [atTopOfPage, setAtTopOfPage] = useState(true);

  const desktopHeaderRef = useRef<HTMLElement | null>(null);
  const mobileHeaderRef = useRef<HTMLElement | null>(null);
  const mobileGridRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const openMobileMenu = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setPanelMounted(true);
    window.requestAnimationFrame(() => {
      setMobileOpen(true);
    });
  }, []);

  const closeMobileMenu = useCallback((restoreFocus = false) => {
    setMobileOpen(false);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      setPanelMounted(false);
      closeTimerRef.current = null;
    }, 280);

    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        menuButtonRef.current?.focus();
      });
    }
  }, []);

  const toggleMobileMenu = useCallback(() => {
    if (mobileOpen) {
      closeMobileMenu(true);
    } else {
      openMobileMenu();
    }
  }, [mobileOpen, closeMobileMenu, openMobileMenu]);

  // Cleanup exit timer on unmount
  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Close mobile menu on route or hash change
  useEffect(() => {
    if (mobileOpen || panelMounted) {
      closeMobileMenu(false);
    }
  }, [location.pathname, location.hash]); // eslint-disable-line react-hooks/exhaustive-deps

  // Body scroll lock, Escape key, and focus trap while mobile panel is open
  useEffect(() => {
    if (!mobileOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const header = mobileHeaderRef.current;
    const getFocusables = () =>
      Array.from(
        header?.querySelectorAll<HTMLElement>(
          'a[href]:not([tabindex="-1"]), button:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMobileMenu(true);
        return;
      }

      if (event.key === 'Tab') {
        const focusables = getFocusables();
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen, closeMobileMenu]);

  // Auto theme switch: sample background directly beneath the notch on scroll (rAF) & route change
  useEffect(() => {
    let rafId = 0;

    const evaluateTheme = () => {
      rafId = 0;
      setAtTopOfPage(window.scrollY <= 4);
      const isDark = sampleBackgroundIsDark([
        desktopHeaderRef.current,
        mobileHeaderRef.current,
        overlayRef.current,
      ]);
      setInverted(isDark);
    };

    const scheduleEvaluation = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(evaluateTheme);
      }
    };

    evaluateTheme();
    const settleTimer = window.setTimeout(evaluateTheme, 120);
    const settleTimer2 = window.setTimeout(evaluateTheme, 450);

    const mainEl = document.querySelector('main');
    const observer =
      mainEl && typeof MutationObserver !== 'undefined'
        ? new MutationObserver(scheduleEvaluation)
        : null;
    observer?.observe(mainEl!, { childList: true, subtree: false });

    window.addEventListener('scroll', scheduleEvaluation, { passive: true });
    window.addEventListener('resize', scheduleEvaluation, { passive: true });

    return () => {
      window.clearTimeout(settleTimer);
      window.clearTimeout(settleTimer2);
      observer?.disconnect();
      window.removeEventListener('scroll', scheduleEvaluation);
      window.removeEventListener('resize', scheduleEvaluation);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [location.pathname, location.hash]);

  const isItemActive = (to: string): boolean =>
    location.pathname === to || location.pathname.startsWith(`${to}/`);

  const isHomeFramed = location.pathname === '/' && atTopOfPage && inverted;
  const flareTopClass = isHomeFramed ? 'top-[7px] sm:top-[11px] lg:top-[13px]' : 'top-0';
  const flareFillColor = isHomeFramed ? '#FFFFFF' : inverted ? '#F3F4F6' : '#202C3F';

  // Palette-strict theme classes (#202C3F, #F3F4F6/#FFFFFF, #A4AFC2)
  const shellColorClass = isHomeFramed
    ? 'bg-white text-[#202C3F]'
    : inverted
      ? 'bg-[#F3F4F6] text-[#202C3F]'
      : 'bg-[#202C3F] text-[#F3F4F6]';
  const flareColorClass = inverted ? 'text-[#F3F4F6]' : 'text-[#202C3F]';
  const activeTextClass = inverted ? 'text-[#202C3F]' : 'text-[#F3F4F6]';
  const activeDotClass = inverted ? 'bg-[#202C3F]' : 'bg-[#F3F4F6]';
  const inactiveLinkClass = inverted
    ? 'text-[#475569] hover:text-[#202C3F]'
    : 'text-[#A4AFC2] hover:text-[#F3F4F6]';
  const primaryBtnClass = inverted
    ? 'bg-[#202C3F] text-[#F3F4F6] hover:opacity-90'
    : 'bg-[#F3F4F6] text-[#202C3F] hover:opacity-90';
  const profileRingClass = inverted
    ? 'border-[#202C3F]/25 text-[#202C3F] hover:border-[#202C3F]'
    : 'border-[#A4AFC2]/40 text-[#F3F4F6] hover:border-[#F3F4F6]';
  const focusRingClass = inverted
    ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202C3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F4F6]'
    : 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3F4F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#202C3F]';
  const dividerClass = inverted ? 'border-[#A4AFC2]/40 divide-[#A4AFC2]/40' : 'border-[#A4AFC2]/30 divide-[#A4AFC2]/30';

  return (
    <>
      {/* DESKTOP & TABLET NOTCH (>= 768px) — UNCHANGED */}
      <header
        ref={desktopHeaderRef}
        className="fixed left-1/2 top-0 z-50 hidden -translate-x-1/2 font-['Geist',sans-serif] md:block"
      >
        <div
          className={`relative inline-flex min-h-[calc(52px+env(safe-area-inset-top))] items-center gap-6 rounded-b-[20px] px-6 pt-[env(safe-area-inset-top)] transition-colors duration-200 motion-reduce:transition-none ${shellColorClass}`}
        >
          <NotchFlareLeft
            color={flareFillColor}
            className={`${flareTopClass} transition-colors duration-200 motion-reduce:transition-none ${flareColorClass}`}
          />
          <NotchFlareRight
            color={flareFillColor}
            className={`${flareTopClass} transition-colors duration-200 motion-reduce:transition-none ${flareColorClass}`}
          />

          <Link
            to="/"
            aria-label="Taptch"
            className={`flex shrink-0 items-center rounded-[4px] transition-colors duration-150 ${activeTextClass} ${focusRingClass}`}
          >
            <BrandLogo theme={inverted ? 'light' : 'dark'} className="h-[22px] w-auto" />
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-4">
            {NAV_LINKS.map((item) => {
              const active = isItemActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`relative whitespace-nowrap rounded-[4px] text-[14px] font-medium leading-[20px] transition-colors duration-150 ${focusRingClass} ${
                    active ? activeTextClass : inactiveLinkClass
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className={`absolute -bottom-2 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${activeDotClass}`}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {isPending ? (
            <div
              aria-hidden="true"
              className="h-8 w-[124px] shrink-0 animate-pulse rounded-[10px] bg-[#A4AFC2]/30"
            />
          ) : session?.user ? (
            <div className="flex shrink-0 items-center gap-2">
              <Link
                to={dashboardDestination}
                className={`inline-flex items-center justify-center whitespace-nowrap rounded-[10px] px-4 py-1.5 text-[14px] font-medium leading-[20px] transition-opacity duration-150 ${primaryBtnClass} ${focusRingClass}`}
              >
                Dashboard
              </Link>
              <ProfileDropdown
                user={{
                  name: session.user.name,
                  email: session.user.email,
                  image: session.user.image,
                }}
                onLogout={handleLogout}
                showDashboardItem
                dashboardTo={dashboardDestination}
                profileLabel="Profile"
                triggerAriaLabel="Profile menu"
                triggerSizeClassName="h-8 w-8"
                triggerClassName={`inline-flex items-center justify-center rounded-full border transition-colors duration-150 ${profileRingClass} ${focusRingClass} cursor-pointer`}
              />
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-4">
              <Link
                to="/login"
                className={`whitespace-nowrap rounded-[4px] text-[14px] font-medium leading-[20px] transition-colors duration-150 ${
                  inverted
                    ? 'text-[#202C3F] hover:text-[#A4AFC2]'
                    : 'text-[#F3F4F6] hover:text-[#A4AFC2]'
                } ${focusRingClass}`}
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className={`inline-flex items-center justify-center whitespace-nowrap rounded-[10px] px-4 py-1.5 text-[14px] font-medium leading-[20px] transition-opacity duration-150 ${primaryBtnClass} ${focusRingClass}`}
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* MOBILE DIM OVERLAY (< 768px) */}
      {panelMounted && (
        <div
          ref={overlayRef}
          onClick={() => closeMobileMenu(true)}
          aria-hidden="true"
          className={`fixed inset-0 z-40 bg-[#202C3F]/40 transition-opacity duration-[240ms] ease-out motion-reduce:duration-[120ms] md:hidden ${
            mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        />
      )}

      {/* MOBILE MORPHING NOTCH (< 768px) */}
      <header
        ref={mobileHeaderRef}
        className="fixed left-1/2 top-0 z-50 -translate-x-1/2 font-['Geist',sans-serif] md:hidden"
      >
        <div
          className={`relative max-w-[calc(100vw-32px)] pt-[env(safe-area-inset-top)] will-change-[width,border-radius] transition-[width,border-radius,background-color,color] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-[opacity,background-color,color] motion-reduce:duration-[120ms] ${
            mobileOpen
              ? 'w-[min(calc(100vw-32px),440px)] rounded-b-[24px] duration-[360ms]'
              : 'w-[248px] rounded-b-[18px] duration-[260ms]'
          } ${shellColorClass}`}
        >
          <NotchFlareLeft
            color={flareFillColor}
            className={`${flareTopClass} transition-colors duration-200 motion-reduce:transition-none ${flareColorClass}`}
          />
          <NotchFlareRight
            color={flareFillColor}
            className={`${flareTopClass} transition-colors duration-200 motion-reduce:transition-none ${flareColorClass}`}
          />

          {/* TOP ROW (52px high — identical height in closed & open states) */}
          <div
            className="flex h-[52px] items-center justify-between gap-4 px-5"
          >
            <Link
              to="/"
              onClick={() => {
                if (mobileOpen) closeMobileMenu(false);
              }}
              aria-label="Taptch"
              className={`flex shrink-0 items-center rounded-[4px] ${activeTextClass} ${focusRingClass}`}
            >
              <BrandLogo theme={inverted ? 'light' : 'dark'} className="h-5 w-auto" />
            </Link>

            {/* Right-side group: profile/sign-in next to menu bars */}
            <div className="flex shrink-0 items-center gap-2.5">
              <div
                aria-hidden={mobileOpen}
                className={`flex shrink-0 items-center transition-opacity duration-150 motion-reduce:duration-[120ms] ${
                  mobileOpen ? 'pointer-events-none opacity-0' : 'opacity-100'
                }`}
              >
              {isPending ? (
                <div
                  aria-hidden="true"
                  className="h-7 w-14 animate-pulse rounded-[6px] bg-[#A4AFC2]/30"
                />
              ) : session?.user ? (
                <div className={mobileOpen ? 'pointer-events-none' : undefined}>
                  <ProfileDropdown
                    user={{
                      name: session.user.name,
                      email: session.user.email,
                      image: session.user.image,
                    }}
                    onLogout={handleLogout}
                    showDashboardItem
                    dashboardTo={dashboardDestination}
                    profileLabel="Profile"
                    triggerAriaLabel="Open profile menu"
                    triggerSizeClassName="h-8 w-8"
                    triggerClassName={`inline-flex items-center justify-center rounded-full border transition-colors duration-150 ${profileRingClass} ${focusRingClass} cursor-pointer`}
                  />
                </div>
              ) : (
                <Link
                  to="/login"
                  tabIndex={mobileOpen ? -1 : undefined}
                  className={`whitespace-nowrap rounded-[4px] text-[14px] font-medium leading-[20px] transition-colors duration-150 ${
                    inverted
                      ? 'text-[#202C3F] hover:text-[#475569]'
                      : 'text-[#F3F4F6] hover:text-[#A4AFC2]'
                  } ${focusRingClass}`}
                >
                  Sign in
                </Link>
              )}
            </div>

            {/* Menu button -> morphs into X in the exact same position */}
            <button
              ref={menuButtonRef}
              type="button"
              onClick={toggleMobileMenu}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              aria-controls={MOBILE_MENU_ID}
              className={`relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] ${activeTextClass} ${focusRingClass}`}
            >
              <span
                aria-hidden="true"
                className={`absolute h-[1.75px] w-4 rounded-full bg-current transition-transform duration-200 ease-out motion-reduce:transition-none ${
                  mobileOpen ? 'translate-y-0 rotate-45' : '-translate-y-[3px] rotate-0'
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute h-[1.75px] w-4 rounded-full bg-current transition-transform duration-200 ease-out motion-reduce:transition-none ${
                  mobileOpen ? 'translate-y-0 -rotate-45' : 'translate-y-[3px] rotate-0'
                }`}
              />
            </button>
            </div>
          </div>

          {/* EXPANDABLE CONTENT WRAPPER (grid-template-rows 0fr -> 1fr) */}
          {panelMounted && (
            <div
              id={MOBILE_MENU_ID}
              ref={mobileGridRef}
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
              onTransitionEnd={(event) => {
                if (
                  event.target === mobileGridRef.current &&
                  event.propertyName === 'grid-template-rows' &&
                  !mobileOpen
                ) {
                  setPanelMounted(false);
                  if (closeTimerRef.current !== null) {
                    window.clearTimeout(closeTimerRef.current);
                    closeTimerRef.current = null;
                  }
                }
              }}
              className={`grid will-change-[grid-template-rows] transition-[grid-template-rows] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-[opacity] motion-reduce:duration-[120ms] ${
                mobileOpen
                  ? 'grid-rows-[1fr] duration-[360ms]'
                  : 'grid-rows-[0fr] duration-[260ms]'
              }`}
            >
              <div className="overflow-hidden">
                <div className="max-h-[calc(100dvh-76px-env(safe-area-inset-top))] overflow-y-auto px-5 pb-4">
                  <nav aria-label="Mobile navigation">
                    <ul className={`divide-y border-b border-t ${dividerClass}`}>
                      {NAV_LINKS.map((item, idx) => {
                        const active = isItemActive(item.to);
                        return (
                          <li
                            key={item.to}
                            style={{
                              transitionDelay: mobileOpen ? `${120 + idx * 40}ms` : '0ms',
                            }}
                            className={`transition-[opacity,transform] ease-out motion-reduce:transform-none motion-reduce:delay-0 motion-reduce:duration-[120ms] ${
                              mobileOpen
                                ? 'translate-y-0 opacity-100 duration-200'
                                : 'translate-y-2 opacity-0 duration-[80ms]'
                            }`}
                          >
                            <Link
                              to={item.to}
                              onClick={() => closeMobileMenu(false)}
                              aria-current={active ? 'page' : undefined}
                              className={`flex h-[52px] items-center justify-between rounded-[4px] ${focusRingClass}`}
                            >
                              <span
                                className={`relative text-[24px] font-medium leading-[28px] tracking-[-0.4px] ${
                                  active ? activeTextClass : inactiveLinkClass
                                }`}
                              >
                                {item.label}
                                {active && (
                                  <span
                                    aria-hidden="true"
                                    className={`absolute -bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full ${activeDotClass}`}
                                  />
                                )}
                              </span>
                              <span
                                className={`font-['Geist_Mono',monospace] text-[12px] font-medium leading-[16px] tracking-[1.4px] ${
                                  active ? activeTextClass : inactiveLinkClass
                                }`}
                              >
                                {item.num}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </nav>

                  {/* Bottom action row (16px above, 44px high, 16px bottom padding) */}
                  <div
                    style={{
                      transitionDelay: mobileOpen ? '240ms' : '0ms',
                    }}
                    className={`mt-4 transition-[opacity,transform] ease-out motion-reduce:transform-none motion-reduce:delay-0 motion-reduce:duration-[120ms] ${
                      mobileOpen
                        ? 'translate-y-0 opacity-100 duration-200'
                        : 'translate-y-2 opacity-0 duration-[80ms]'
                    }`}
                  >
                    {isPending ? (
                      <div
                        aria-hidden="true"
                        className="h-11 w-full animate-pulse rounded-[10px] bg-[#A4AFC2]/30"
                      />
                    ) : session?.user ? null : (
                      <div className="flex items-center gap-3">
                        <Link
                          to="/login"
                          onClick={() => closeMobileMenu(false)}
                          className={`inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-[10px] px-4 text-[14px] font-medium leading-[20px] transition-colors duration-150 ${
                            inverted
                              ? 'text-[#202C3F] hover:text-[#A4AFC2]'
                              : 'text-[#F3F4F6] hover:text-[#A4AFC2]'
                          } ${focusRingClass}`}
                        >
                          Sign in
                        </Link>
                        <Link
                          to="/register"
                          onClick={() => closeMobileMenu(false)}
                          className={`inline-flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-[10px] text-[14px] font-medium leading-[20px] transition-opacity duration-150 ${primaryBtnClass} ${focusRingClass}`}
                        >
                          Register
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>
    </>
  );
}
