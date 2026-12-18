import { ProfileExtras } from '../ProfileExtras';
import React, { useState } from 'react';
import type { ProfileRenderData } from '../ProfileRenderer';
import {
  normalizeBusinessProfile,
  getInitials,
  downloadBusinessVCard,
} from './businessProfileUtils';
import { CompanyDirectorySection } from './CompanyDirectorySection';

const PORTFOLIO_COLORS = ['#B84A32', '#4F5D3B', '#261B16'];

export const TerracottaCraftTemplate: React.FC<{ profile: ProfileRenderData }> = ({ profile }) => {
  const d = normalizeBusinessProfile(profile);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  React.useEffect(() => {
    setAvatarFailed(false);
  }, [d.employeePhotoUrl]);

  const ownerLine = [d.ownerName, d.designation, d.department].filter(Boolean).join(', ');
  const phoneDisplay = d.phoneExtension ? `${d.phone} ext. ${d.phoneExtension}` : d.phone;
  const hasCoordinates = Boolean(d.address || d.phone || d.email || d.website);

  const handleCopyUpi = async () => {
    if (!d.upiId) return;
    try {
      await navigator.clipboard.writeText(d.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="bg-[#FAF3EA] text-[#261B16] antialiased min-h-screen w-full"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      <main className="w-full max-w-[390px] mx-auto px-5 py-7 space-y-6">
        {/* Warm Craft Employee Hero Block */}
        <header className="rounded-3xl bg-[#F2E5D5] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="w-16 h-16 rounded-2xl bg-[#FAF3EA] border border-[#E5D7C5] flex items-center justify-center overflow-hidden">
              {d.employeePhotoUrl && !avatarFailed ? (
                <img
                  src={d.employeePhotoUrl}
                  alt={d.ownerName || 'Employee'}
                  className="w-full h-full object-cover"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <span
                  className="text-[20px] font-bold text-[#B84A32]"
                  style={{ fontFamily: "'Fraunces', serif" }}
                >
                  {getInitials(d.ownerName || d.companyName)}
                </span>
              )}
            </div>
            {d.industry && (
              <span className="px-3 py-1 rounded-full bg-[#4F5D3B] text-[#FAF3EA] text-[11px] font-semibold tracking-wide">
                {d.industry}
              </span>
            )}
          </div>
          <div>
            {d.ownerName && (
              <h1
                className="text-[30px] font-bold text-[#261B16] leading-tight"
                style={{ fontFamily: "'Fraunces', serif" }}
              >
                {d.ownerName}
              </h1>
            )}
            {(d.designation || d.department) && (
              <p className="text-[14px] text-[#6E5649] leading-snug mt-1">
                {[d.designation, d.department].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
          {d.location && (
            <div className="pt-2 border-t border-[#E5D7C5]">
              <p className="text-[13px] text-[#6E5649]">{d.location}</p>
            </div>
          )}
        </header>

        {/* Pill Actions */}
        <section className="space-y-2.5">
          <button
            type="button"
            onClick={() => downloadBusinessVCard(d)}
            className="w-full h-12 rounded-full bg-[#B84A32] text-[#FAF3EA] font-semibold text-[15px] flex items-center justify-center gap-2 cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="19" y1="8" x2="19" y2="14" />
              <line x1="22" y1="11" x2="16" y2="11" />
            </svg>
            <span>Save Contact</span>
          </button>
          {(d.phone || d.whatsapp || d.email) && (
            <div className="profile-actions grid grid-cols-3 gap-2">
              {d.phone && (
                <a
                  href={`tel:${d.phone}`}
                  className="h-11 rounded-full bg-[#F2E5D5] text-[#261B16] font-semibold text-[14px] flex items-center justify-center gap-1.5"
                >
                  <svg className="w-4 h-4 text-[#B84A32]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>Call</span>
                </a>
              )}
              {d.whatsapp && (
                <a
                  href={`https://wa.me/${d.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-11 rounded-full bg-[#F2E5D5] text-[#261B16] font-semibold text-[14px] flex items-center justify-center gap-1.5"
                >
                  <svg className="w-4 h-4 text-[#4F5D3B]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                  <span>WhatsApp</span>
                </a>
              )}
              {d.email && (
                <a
                  href={`mailto:${d.email}`}
                  className="h-11 rounded-full bg-[#F2E5D5] text-[#261B16] font-semibold text-[14px] flex items-center justify-center gap-1.5"
                >
                  <svg className="w-4 h-4 text-[#B84A32]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                  <span>Email</span>
                </a>
              )}
            </div>
          )}
        </section>

        {/* ABOUT */}
        {d.about && (
          <section className="border-l-2 border-[#B84A32] pl-4 space-y-1.5">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B84A32]">
              About
            </h2>
            <p className="text-[15px] text-[#261B16] leading-relaxed whitespace-pre-line">{d.about}</p>
          </section>
        )}

        {/* COMPANY INFORMATION (Secondary) */}
        {d.companyName && (
          <section className="rounded-2xl bg-[#F2E5D5] p-4 space-y-2">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B84A32]">
              Company Information
            </h2>
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl bg-[#FAF3EA] border border-[#E5D7C5] flex items-center justify-center overflow-hidden shrink-0 text-[13px] font-bold text-[#B84A32]"
                style={{ fontFamily: "'Fraunces', serif" }}
              >
                {d.logoUrl ? (
                  <img src={d.logoUrl} alt={d.companyName} className="w-full h-full object-cover" />
                ) : (
                  <span>{getInitials(d.companyName)}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-[#261B16] truncate">{d.companyName}</p>
                {d.tagline && (
                  <p className="text-[12px] text-[#6E5649] truncate">{d.tagline}</p>
                )}
              </div>
            </div>
            {d.website && (
              <a
                href={d.website.startsWith('http') ? d.website : `https://${d.website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-[12px] font-semibold text-[#9B3B26] break-all"
              >
                {d.website}
              </a>
            )}
          </section>
        )}

        {/* DIRECT COORDINATES (2x2 Grid) */}
        {hasCoordinates && (
          <section className="space-y-2.5">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B84A32]">
              Direct Coordinates
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {d.address && (
                <div className="rounded-2xl bg-[#F2E5D5] p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E5649]">
                    Address
                  </p>
                  <p className="text-[13px] font-semibold text-[#261B16] mt-1 leading-snug">
                    {d.address}
                  </p>
                </div>
              )}
              {d.phone && (
                <div className="rounded-2xl bg-[#F2E5D5] p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E5649]">
                    Direct Line
                  </p>
                  <p className="text-[13px] font-semibold text-[#261B16] mt-1 leading-snug">
                    {phoneDisplay}
                  </p>
                </div>
              )}
              {d.email && (
                <div className="rounded-2xl bg-[#F2E5D5] p-3.5 min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E5649]">
                    Email
                  </p>
                  <p className="text-[12px] font-semibold text-[#261B16] mt-1 leading-snug truncate">
                    {d.email}
                  </p>
                </div>
              )}
              {d.website && (
                <div className="rounded-2xl bg-[#F2E5D5] p-3.5 min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E5649]">
                    Website
                  </p>
                  <p className="text-[13px] font-semibold text-[#9B3B26] mt-1 leading-snug truncate">
                    <a
                      href={d.website.startsWith('http') ? d.website : `https://${d.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {d.website}
                    </a>
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        <CompanyDirectorySection
          company={profile.company}
          theme="terracotta-craft"
          accentColor="#B84A32"
        />

        {/* BRANCHES */}
        {d.branches.length > 0 && (
          <section className="space-y-2.5 pt-2 border-t border-[#E5D7C5]">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B84A32]">
              Branches
            </h2>
            <div className="space-y-2">
              {d.branches.map((b, idx) => (
                <div key={idx} className="rounded-2xl bg-[#F2E5D5] p-3.5 space-y-0.5">
                  <p className="text-[14px] font-semibold text-[#261B16]">{b.name}</p>
                  {(b.address || b.city) && (
                    <p className="text-[12px] text-[#6E5649]">
                      {[b.address, b.city].filter(Boolean).join(', ')}
                    </p>
                  )}
                  {b.phone && <p className="text-[12px] font-semibold text-[#9B3B26]">{b.phone}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* VENTURES */}
        {d.ventures.length > 0 && (
          <section className="space-y-3 pt-2 border-t border-[#E5D7C5]">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B84A32]">
              Ventures
            </h2>
            <div className="space-y-2.5">
              {d.ventures.map((v, idx) => (
                <div key={v.id || idx} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-full text-[#FAF3EA] flex items-center justify-center text-[14px] font-bold shrink-0 overflow-hidden"
                      style={{
                        backgroundColor: PORTFOLIO_COLORS[idx % PORTFOLIO_COLORS.length],
                        fontFamily: "'Fraunces', serif",
                      }}
                    >
                      {v.logoUrl ? (
                        <img src={v.logoUrl} alt={v.name} className="w-full h-full object-cover" />
                      ) : (
                        getInitials(v.name)
                      )}
                    </div>
                    <p className="text-[14px] font-semibold text-[#261B16] truncate">{v.name}</p>
                  </div>
                  {v.role && (
                    <span className="px-2.5 py-1 rounded-full bg-[#F2E5D5] text-[#6E5649] text-[11px] font-medium shrink-0">
                      {v.role}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* PRODUCTS & CATALOGUE */}
        {d.catalogue.length > 0 && (
          <section className="space-y-3 pt-2 border-t border-[#E5D7C5]">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B84A32]">
              Products &amp; Catalogue
            </h2>
            <div className="space-y-2.5">
              {d.catalogue.map((item, idx) => (
                <div key={item.id || idx} className="rounded-2xl bg-[#F2E5D5] p-3.5 flex items-center gap-3">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#FAF3EA]"
                    />
                  ) : (
                    <div
                      className="w-12 h-12 rounded-xl text-[#FAF3EA] flex items-center justify-center text-[15px] font-bold shrink-0"
                      style={{
                        backgroundColor: PORTFOLIO_COLORS[idx % PORTFOLIO_COLORS.length],
                        fontFamily: "'Fraunces', serif",
                      }}
                    >
                      {getInitials(item.title)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[14px] font-semibold text-[#261B16] truncate">{item.title}</p>
                      {item.price && (
                        <span className="text-[13px] font-bold text-[#9B3B26] shrink-0">
                          {item.currency}{item.price}
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-[12px] text-[#6E5649] truncate mt-0.5">{item.description}</p>
                    )}
                    {item.actionUrl && (
                      <a
                        href={item.actionUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-[12px] font-semibold text-[#B84A32] mt-1"
                      >
                        {item.actionLabel || 'Enquire'} &rarr;
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* UPI PAYMENT CARD */}
        {d.upiId && (
          <section>
            <div className="rounded-3xl bg-[#F2E5D5] p-4 flex items-center gap-4">
              <div className="w-20 h-20 bg-[#FAF3EA] rounded-2xl p-1.5 shrink-0 flex items-center justify-center">
                {d.upiQrDataUrl ? (
                  <img src={d.upiQrDataUrl} alt="UPI QR" className="w-full h-full object-contain" />
                ) : (
                  <svg viewBox="0 0 36 36" className="w-full h-full text-[#261B16]" fill="currentColor">
                    <rect x="2" y="2" width="10" height="10" />
                    <rect x="4" y="4" width="6" height="6" fill="#FAF3EA" />
                    <rect x="5" y="5" width="4" height="4" />
                    <rect x="24" y="2" width="10" height="10" />
                    <rect x="26" y="4" width="6" height="6" fill="#FAF3EA" />
                    <rect x="27" y="5" width="4" height="4" />
                    <rect x="2" y="24" width="10" height="10" />
                    <rect x="4" y="26" width="6" height="6" fill="#FAF3EA" />
                    <rect x="5" y="27" width="4" height="4" />
                    <rect x="15" y="4" width="3" height="3" />
                    <rect x="15" y="10" width="6" height="3" />
                    <rect x="14" y="16" width="8" height="4" />
                    <rect x="25" y="16" width="6" height="3" />
                    <rect x="16" y="24" width="4" height="6" />
                    <rect x="24" y="24" width="8" height="8" />
                  </svg>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#9B3B26]">
                    UPI Payment
                  </p>
                  <p className="text-[15px] font-semibold text-[#261B16] truncate">{d.upiId}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="h-11 px-4 rounded-full bg-[#B84A32] text-[#FAF3EA] text-[13px] font-semibold cursor-pointer"
                >
                  {copiedUpi ? 'Copied' : 'Copy UPI ID'}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* BUSINESS HOURS */}
        {d.businessHours.length > 0 && (
          <section className="space-y-2.5 pt-2 border-t border-[#E5D7C5]">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B84A32]">
              Business Hours
            </h2>
            <div className="rounded-2xl bg-[#F2E5D5] p-3.5 space-y-1.5 text-[13px]">
              {d.businessHours.map((h, idx) => (
                <div key={idx} className="flex justify-between gap-4">
                  <span className="text-[#6E5649] capitalize">{h.day}</span>
                  <span className="text-[#261B16] font-semibold">
                    {h.closed ? 'Closed' : `${h.open || '09:00'} – ${h.close || '18:00'}`}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* GST & REGISTRATION */}
        {(d.gstNumber || d.foundedYear) && (
          <section className="space-y-2 pt-2 border-t border-[#E5D7C5]">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B84A32]">
              Registration
            </h2>
            <div className="rounded-2xl bg-[#F2E5D5] p-3.5 space-y-1.5 text-[13px]">
              {d.gstNumber && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#6E5649]">GSTIN</span>
                  <span className="text-[#261B16] font-mono font-semibold">{d.gstNumber}</span>
                </div>
              )}
              {d.foundedYear && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#6E5649]">Founded</span>
                  <span className="text-[#261B16] font-semibold">{d.foundedYear}</span>
                </div>
              )}
            </div>
          </section>
        )}

        {/* SOCIAL LINKS */}
        {d.socials.length > 0 && (
          <section className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            {d.socials.map((s, idx) => (
              <a
                key={s.id || idx}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 h-10 rounded-full bg-[#F2E5D5] text-[#261B16] text-[12px] font-semibold flex items-center justify-center capitalize"
              >
                {s.platform || 'Link'}
              </a>
            ))}
          </section>
        )}

        <ProfileExtras />
        <footer className="pt-2 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#6E5649]">
            Powered by TAPTCH
          </p>
        </footer>
      </main>
    </div>
  );
};
