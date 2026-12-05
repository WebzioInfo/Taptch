import React, { useState } from 'react';
import type { ProfileRenderData } from '../ProfileRenderer';
import {
  normalizeBusinessProfile,
  getInitials,
  downloadBusinessVCard,
} from './businessProfileUtils';

export const CorporateBlueTemplate: React.FC<{ profile: ProfileRenderData }> = ({ profile }) => {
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
      className="bg-[#FFFFFF] text-[#0F172A] antialiased min-h-screen w-full relative"
      style={{ fontFamily: "'Source Sans 3', sans-serif" }}
    >
      <main className="w-full max-w-[390px] mx-auto pb-24">
        {/* Blue Cover Band */}
        <div className="h-28 w-full bg-[#1D4ED8] relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage: 'radial-gradient(#FFFFFF 1px, transparent 1px)',
              backgroundSize: '14px 14px',
            }}
          />
        </div>

        <div className="px-5 space-y-6">
          {/* Overlapping Employee Photo & Identity */}
          <header className="-mt-10 relative z-10 space-y-3">
            <div className="w-20 h-20 rounded-2xl bg-white border-4 border-white shadow-sm flex items-center justify-center">
              <div className="w-full h-full rounded-xl bg-[#EFF6FF] flex items-center justify-center overflow-hidden">
                {d.employeePhotoUrl && !avatarFailed ? (
                  <img
                    src={d.employeePhotoUrl}
                    alt={d.ownerName || 'Employee'}
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  <span
                    className="text-[22px] font-bold text-[#1D4ED8]"
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                  >
                    {getInitials(d.ownerName || d.companyName)}
                  </span>
                )}
              </div>
            </div>
            <div>
              {d.ownerName && (
                <h1
                  className="text-[28px] font-bold tracking-tight text-[#0F172A] leading-tight"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  {d.ownerName}
                </h1>
              )}
              {(d.designation || d.department) && (
                <p className="text-[15px] text-[#475569] leading-snug mt-1">
                  {[d.designation, d.department].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            {d.location && (
              <p className="text-[13px] text-[#475569]">{d.location}</p>
            )}
          </header>

          {/* Secondary Actions (Primary Save Contact is Sticky Bottom Bar) */}
          {(d.phone || d.whatsapp || d.email) && (
            <section className="grid grid-cols-3 gap-2.5">
              {d.phone && (
                <a
                  href={`tel:${d.phone}`}
                  className="h-11 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] font-semibold text-[14px] flex items-center justify-center gap-1.5"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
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
                  className="h-11 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] font-semibold text-[14px] flex items-center justify-center gap-1.5"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                  <span>WhatsApp</span>
                </a>
              )}
              {d.email && (
                <a
                  href={`mailto:${d.email}`}
                  className="h-11 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] font-semibold text-[14px] flex items-center justify-center gap-1.5"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                  <span>Email</span>
                </a>
              )}
            </section>
          )}

          {/* ABOUT */}
          {d.about && (
            <section className="rounded-2xl bg-[#EFF6FF] p-4">
              <h2
                className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8] mb-1.5"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                About
              </h2>
              <p className="text-[15px] text-[#0F172A] leading-relaxed whitespace-pre-line">{d.about}</p>
            </section>
          )}

          {/* COMPANY INFORMATION (Secondary) */}
          {d.companyName && (
            <section className="rounded-2xl border border-[#DCE5F2] p-4 space-y-2.5">
              <h2
                className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Company Information
              </h2>
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-lg bg-[#EFF6FF] border border-[#DCE5F2] flex items-center justify-center overflow-hidden shrink-0 text-[13px] font-bold text-[#1D4ED8]"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  {d.logoUrl ? (
                    <img src={d.logoUrl} alt={d.companyName} className="w-full h-full object-cover" />
                  ) : (
                    <span>{getInitials(d.companyName)}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-[#0F172A] truncate">{d.companyName}</p>
                  {d.tagline && (
                    <p className="text-[12px] text-[#475569] truncate">{d.tagline}</p>
                  )}
                </div>
              </div>
              {d.website && (
                <a
                  href={d.website.startsWith('http') ? d.website : `https://${d.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-[12px] font-semibold text-[#1D4ED8] break-all"
                >
                  {d.website}
                </a>
              )}
            </section>
          )}

          {/* DIRECT COORDINATES */}
          {hasCoordinates && (
            <section className="space-y-2.5">
              <h2
                className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Direct Coordinates
              </h2>
              <dl className="divide-y divide-[#DCE5F2] text-[14px]">
                {d.address && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#475569] shrink-0">Address</dt>
                    <dd className="text-[#0F172A] font-semibold text-right">{d.address}</dd>
                  </div>
                )}
                {d.phone && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#475569] shrink-0">Direct Line</dt>
                    <dd className="text-[#0F172A] font-semibold text-right">{phoneDisplay}</dd>
                  </div>
                )}
                {d.email && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#475569] shrink-0">Email</dt>
                    <dd className="text-[#0F172A] font-semibold text-right break-all">{d.email}</dd>
                  </div>
                )}
                {d.website && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#475569] shrink-0">Website</dt>
                    <dd className="text-[#1D4ED8] font-semibold text-right break-all">
                      <a
                        href={d.website.startsWith('http') ? d.website : `https://${d.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {d.website}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          {/* BRANCHES */}
          {d.branches.length > 0 && (
            <section className="space-y-2.5">
              <h2
                className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Branches
              </h2>
              <div className="divide-y divide-[#DCE5F2]">
                {d.branches.map((b, idx) => (
                  <div key={idx} className="py-2.5 space-y-0.5">
                    <p className="text-[14px] font-semibold text-[#0F172A]">{b.name}</p>
                    {(b.address || b.city) && (
                      <p className="text-[13px] text-[#475569]">
                        {[b.address, b.city].filter(Boolean).join(', ')}
                      </p>
                    )}
                    {b.phone && <p className="text-[12px] text-[#1D4ED8] font-medium">{b.phone}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* VENTURES / PORTFOLIO */}
          {d.ventures.length > 0 && (
            <section className="space-y-3">
              <h2
                className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Ventures
              </h2>
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {d.ventures.map((v, idx) => (
                  <div key={v.id || idx} className="min-w-[168px] rounded-xl bg-[#EFF6FF] p-3 shrink-0 space-y-2">
                    <div
                      className="w-8 h-8 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center text-[12px] font-bold overflow-hidden"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      {v.logoUrl ? (
                        <img src={v.logoUrl} alt={v.name} className="w-full h-full object-cover" />
                      ) : (
                        getInitials(v.name)
                      )}
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-[#0F172A] leading-tight">{v.name}</p>
                      {v.role && <p className="text-[12px] text-[#475569] mt-0.5">{v.role}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* PRODUCTS & CATALOGUE */}
          {d.catalogue.length > 0 && (
            <section className="space-y-3">
              <h2
                className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Products &amp; Catalogue
              </h2>
              <div className="space-y-3">
                {d.catalogue.map((item, idx) => (
                  <div key={item.id || idx} className="flex items-center gap-3.5 rounded-xl border border-[#DCE5F2] p-3">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-12 h-12 rounded-lg object-cover shrink-0 bg-[#EFF6FF]"
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-lg bg-[#EFF6FF] flex items-center justify-center text-[14px] font-bold text-[#1D4ED8] shrink-0"
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                      >
                        {getInitials(item.title)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[14px] font-semibold text-[#0F172A] truncate">{item.title}</p>
                        {item.price && (
                          <span className="text-[13px] font-bold text-[#1D4ED8] shrink-0">
                            {item.currency}{item.price}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-[12px] text-[#475569] truncate mt-0.5">{item.description}</p>
                      )}
                      {item.actionUrl && (
                        <a
                          href={item.actionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block text-[12px] font-semibold text-[#1D4ED8] mt-1"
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
              <div className="rounded-2xl bg-[#EFF6FF] p-4 flex items-center gap-4">
                <div className="w-20 h-20 bg-white rounded-xl p-1.5 shrink-0 flex items-center justify-center">
                  {d.upiQrDataUrl ? (
                    <img src={d.upiQrDataUrl} alt="UPI QR" className="w-full h-full object-contain" />
                  ) : (
                    <svg viewBox="0 0 36 36" className="w-full h-full text-[#0F172A]" fill="currentColor">
                      <rect x="2" y="2" width="10" height="10" />
                      <rect x="4" y="4" width="6" height="6" fill="#fff" />
                      <rect x="5" y="5" width="4" height="4" />
                      <rect x="24" y="2" width="10" height="10" />
                      <rect x="26" y="4" width="6" height="6" fill="#fff" />
                      <rect x="27" y="5" width="4" height="4" />
                      <rect x="2" y="24" width="10" height="10" />
                      <rect x="4" y="26" width="6" height="6" fill="#fff" />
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
                    <p
                      className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                    >
                      UPI Payment
                    </p>
                    <p className="text-[15px] font-semibold text-[#0F172A] truncate">{d.upiId}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="h-11 px-4 rounded-xl bg-[#1D4ED8] text-white text-[13px] font-semibold cursor-pointer"
                  >
                    {copiedUpi ? 'Copied' : 'Copy UPI ID'}
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* BUSINESS HOURS */}
          {d.businessHours.length > 0 && (
            <section className="space-y-2.5">
              <h2
                className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Business Hours
              </h2>
              <dl className="divide-y divide-[#DCE5F2] text-[13px]">
                {d.businessHours.map((h, idx) => (
                  <div key={idx} className="py-2 flex justify-between gap-4">
                    <dt className="text-[#475569] capitalize">{h.day}</dt>
                    <dd className="text-[#0F172A] font-semibold">
                      {h.closed ? 'Closed' : `${h.open || '09:00'} – ${h.close || '18:00'}`}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* GST & REGISTRATION */}
          {(d.gstNumber || d.industry || d.foundedYear) && (
            <section className="space-y-2.5">
              <h2
                className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#1D4ED8]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Registration
              </h2>
              <dl className="divide-y divide-[#DCE5F2] text-[13px]">
                {d.gstNumber && (
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#475569]">GSTIN</dt>
                    <dd className="text-[#0F172A] font-mono font-semibold">{d.gstNumber}</dd>
                  </div>
                )}
                {d.industry && (
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#475569]">Industry</dt>
                    <dd className="text-[#0F172A] font-semibold">{d.industry}</dd>
                  </div>
                )}
                {d.foundedYear && (
                  <div className="py-2 flex justify-between gap-4">
                    <dt className="text-[#475569]">Founded</dt>
                    <dd className="text-[#0F172A] font-semibold">{d.foundedYear}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          {/* SOCIAL LINKS */}
          {d.socials.length > 0 && (
            <section className="pt-2 flex flex-wrap items-center justify-center gap-3">
              {d.socials.map((s, idx) => (
                <a
                  key={s.id || idx}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 h-11 rounded-xl bg-[#EFF6FF] flex items-center justify-center text-[#1D4ED8] text-[12px] font-semibold capitalize"
                >
                  {s.platform || 'Link'}
                </a>
              ))}
            </section>
          )}

          <footer className="pt-2 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#475569]">
              Powered by TAPTCH
            </p>
          </footer>
        </div>

        {/* Sticky Bottom Save Contact Bar */}
        <div className="sticky bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-[#DCE5F2] px-5 py-3 z-20">
          <button
            type="button"
            onClick={() => downloadBusinessVCard(d)}
            className="w-full h-12 rounded-xl bg-[#1D4ED8] text-white font-semibold text-[15px] flex items-center justify-center gap-2 cursor-pointer"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            Save Contact
          </button>
        </div>
      </main>
    </div>
  );
};
