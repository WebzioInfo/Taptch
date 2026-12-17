'use client';

import * as React from 'react';
import {
  Phone,
  Mail,
  Globe,
  MapPin,
  MessageCircle,
  UserPlus,
  Check,
  Copy,
  ExternalLink,
  Download,
  Building2,
  Clock,
  QrCode,
  FileText,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { ProfileRenderData } from '../ProfileRenderer';
import {
  normalizeBusinessProfile,
  downloadBusinessVCard,
  getInitials,
} from './businessProfileUtils';
import {
  getDayDisplayName,
  computeKolkataBusinessStatus,
  buildGoogleMapsHref,
  buildUpiDeepLink,
} from './companyTemplateHelpers';
import { brandConfig } from '@/config/brand';
import './company-ironwood.css';

interface CompanyIronwoodTemplateProps {
  profile: ProfileRenderData;
}

export function CompanyIronwoodTemplate({ profile }: CompanyIronwoodTemplateProps) {
  const [failedLogo, setFailedLogo] = React.useState('');
  const d = React.useMemo(() => normalizeBusinessProfile(profile), [profile]);
  const p = profile as Record<string, any>;
  const comp = (p.company || {}) as Record<string, any>;
  const vis = (p.visibility || {}) as Record<string, any>;

  const hiddenContactIds = React.useMemo(
    () => new Set<string>(Array.isArray(vis.hiddenContactIds) ? vis.hiddenContactIds : []),
    [vis.hiddenContactIds],
  );
  const hiddenPersonIds = React.useMemo(
    () => new Set<string>(Array.isArray(vis.hiddenPersonIds) ? vis.hiddenPersonIds : []),
    [vis.hiddenPersonIds],
  );
  const hiddenBranchIds = React.useMemo(
    () => new Set<string>(Array.isArray(vis.hiddenBranchIds) ? vis.hiddenBranchIds : []),
    [vis.hiddenBranchIds],
  );
  const hiddenVentureIds = React.useMemo(
    () => new Set<string>(Array.isArray(vis.hiddenVentureIds) ? vis.hiddenVentureIds : []),
    [vis.hiddenVentureIds],
  );

  const contacts = React.useMemo(
    () =>
      vis.showDepartments !== false && Array.isArray(comp.contacts)
        ? comp.contacts.filter(
            (c: any) =>
              c &&
              c.isPublic !== false &&
              (c.phone || c.email) &&
              (!c.id || !hiddenContactIds.has(c.id)),
          )
        : [],
    [comp.contacts, vis.showDepartments, hiddenContactIds],
  );

  const people = React.useMemo(
    () =>
      vis.showPeople !== false && Array.isArray(comp.people)
        ? comp.people.filter(
            (person: any) =>
              person &&
              person.isPublic !== false &&
              person.name &&
              (!person.id || !hiddenPersonIds.has(person.id)),
          )
        : [],
    [comp.people, vis.showPeople, hiddenPersonIds],
  );

  const visibleBranches = React.useMemo(
    () =>
      d.branches.filter((b: any) => !b.id || !hiddenBranchIds.has(b.id)),
    [d.branches, hiddenBranchIds],
  );

  const visibleVentures = React.useMemo(
    () =>
      d.ventures.filter((v: any) => !v.id || !hiddenVentureIds.has(v.id)),
    [d.ventures, hiddenVentureIds],
  );

  const cataloguePdfUrl = String(
    comp.cataloguePdfUrl || comp.brochureUrl || p.cataloguePdfUrl || '',
  ).trim();

  const hoursStatus = React.useMemo(
    () => computeKolkataBusinessStatus(d.businessHours),
    [d.businessHours],
  );

  const [aboutExpanded, setAboutExpanded] = React.useState(false);
  const [savedToast, setSavedToast] = React.useState(false);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const handleSaveContact = () => {
    downloadBusinessVCard(d);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2600);
  };

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const showUpi = profile.showUpi !== false && Boolean(d.upiId);
  const metaParts = [d.industry, d.foundedYear ? `Est. ${d.foundedYear}` : ''].filter(Boolean);
  const isAboutLong = false;
  const visibleAbout = d.about;
  const mapsHref = d.address ? buildGoogleMapsHref(d.address) : '';
  const showDirectCoords =
    vis.showDirectCoordinates !== false && Boolean(d.address || d.phone || d.email || d.website);

  const outerClass = d.isEmbedded
    ? 'ironwood-root min-h-[100dvh] w-full bg-[var(--ironwood-surface)] overflow-x-hidden flex flex-col'
    : 'ironwood-root min-h-[100dvh] w-full bg-[var(--ironwood-surface)] md:bg-[var(--ironwood-surface-low)] md:py-8 md:px-4 flex justify-center overflow-x-hidden';

  const articleClass = d.isEmbedded
    ? 'w-full min-h-[100dvh] flex-1 bg-[var(--ironwood-surface)] flex flex-col'
    : 'w-full min-h-[100dvh] md:min-h-0 md:max-w-[480px] bg-[var(--ironwood-surface)] md:border md:border-[var(--ironwood-outline)] md:rounded-[16px] overflow-hidden flex flex-col';

  return (
    <div className={outerClass}>
      <article className={articleClass}>
        {/* Tall Full-Bleed Cover with Gradient Fade Mask */}
        {d.coverUrl && (
          <div className="relative w-full h-48 bg-[var(--ironwood-surface-low)] overflow-hidden">
            <img
              src={d.coverUrl}
              alt={d.companyName ? `${d.companyName} cover` : 'Company cover'}
              className="w-full h-full object-cover block"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-b from-transparent via-[var(--ironwood-surface)]/45 to-[var(--ironwood-surface)]"
            />
          </div>
        )}

        {/* Centered Editorial Header */}
        <header
          className={`px-5 pb-6 border-b border-[var(--ironwood-primary)]/25 text-center flex flex-col items-center ${
            d.coverUrl ? '-mt-10 relative z-10' : 'pt-8'
          }`}
        >
          {d.logoUrl && failedLogo !== d.logoUrl ? (
            <div className="w-20 h-20 rounded-full border border-[var(--ironwood-outline)] ring-4 ring-[var(--ironwood-surface)] shadow-md bg-white overflow-hidden flex items-center justify-center mb-4">
              <img
                src={d.logoUrl}
                onError={() => setFailedLogo(d.logoUrl)}
                alt={d.companyName || 'Company logo'}
                className="w-full h-full object-contain p-1.5"
              />
            </div>
          ) : d.companyName ? (
            <div className="w-20 h-20 rounded-full ring-4 ring-[var(--ironwood-surface)] shadow-md bg-[var(--ironwood-primary)] text-[var(--ironwood-on-primary)] flex items-center justify-center text-lg font-semibold mb-4">
              {getInitials(d.companyName)}
            </div>
          ) : null}

          {d.companyName && (
            <h1 className="ironwood-display text-[28px] sm:text-[30px] leading-[1.15] tracking-[-0.02em] text-[var(--ironwood-ink)] break-words">
              {d.companyName}
            </h1>
          )}

          {d.tagline && (
            <p className="mt-2 text-[14px] leading-[1.5] text-[var(--ironwood-ink-muted)] max-w-[36ch] break-words">
              {d.tagline}
            </p>
          )}

          {metaParts.length > 0 && (
            <p className="mt-2.5 text-[12px] font-medium tracking-[0.04em] text-[var(--ironwood-primary)] ironwood-tabular">
              {metaParts.join(' · ')}
            </p>
          )}

          {/* Stacked Full-Width Pill Actions */}
          <div className="mt-6 w-full flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleSaveContact}
              className="w-full min-h-[48px] px-5 rounded-full bg-[var(--ironwood-primary)] text-[var(--ironwood-on-primary)] text-[14px] font-medium flex items-center justify-center gap-2 transition-opacity hover:opacity-95 active:opacity-90 cursor-pointer"
            >
              {savedToast ? (
                <>
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Open the contact file to save</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>Save Contact</span>
                </>
              )}
            </button>

            {d.phone && (
              <a
                href={`tel:${d.phone}`}
                className="w-full min-h-[46px] px-5 rounded-full border border-[var(--ironwood-primary)]/40 text-[var(--ironwood-ink)] text-[14px] font-medium flex items-center justify-center gap-2 hover:border-[var(--ironwood-primary)] transition-colors"
              >
                <Phone className="w-4 h-4 text-[var(--ironwood-primary)]" />
                <span>Call</span>
              </a>
            )}

            {d.whatsapp && (
              <a
                href={`https://wa.me/${d.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[46px] px-5 rounded-full border border-[var(--ironwood-primary)]/40 text-[var(--ironwood-ink)] text-[14px] font-medium flex items-center justify-center gap-2 hover:border-[var(--ironwood-primary)] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[var(--ironwood-primary)]" />
                <span>WhatsApp</span>
              </a>
            )}

            {d.email && (
              <a
                href={`mailto:${d.email}`}
                className="w-full min-h-[46px] px-5 rounded-full border border-[var(--ironwood-primary)]/40 text-[var(--ironwood-ink)] text-[14px] font-medium flex items-center justify-center gap-2 hover:border-[var(--ironwood-primary)] transition-colors"
              >
                <Mail className="w-4 h-4 text-[var(--ironwood-primary)]" />
                <span>Email</span>
              </a>
            )}
          </div>
        </header>

        {/* Department Contacts */}
        {contacts.length > 0 && (
          <section className="px-5 py-6 border-b border-[var(--ironwood-primary)]/25">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ironwood-primary)] mb-3">
              Department Contacts
            </h2>
            <div className="divide-y divide-[var(--ironwood-outline-variant)]">
              {contacts.map((c: any, idx: number) => (
                <div
                  key={c.id || `${c.label}-${idx}`}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-[var(--ironwood-ink)] truncate">
                      {c.label}
                    </p>
                    {c.phone && (
                      <p className="text-[14px] text-[var(--ironwood-ink-muted)] ironwood-tabular mt-0.5">
                        {c.phone}
                      </p>
                    )}
                    {c.email && (
                      <p className="text-[12px] text-[var(--ironwood-ink-muted)] truncate mt-0.5">
                        {c.email}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {c.phone && (
                      <a
                        href={`tel:${c.phone}`}
                        aria-label={`Call ${c.label}`}
                        className="w-10 h-10 rounded-full border border-[var(--ironwood-primary)]/35 flex items-center justify-center text-[var(--ironwood-primary)] hover:border-[var(--ironwood-primary)] transition-colors"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    )}
                    {c.isWhatsapp && c.phone && (
                      <a
                        href={`https://wa.me/${String(c.phone).replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp ${c.label}`}
                        className="w-10 h-10 rounded-full border border-[var(--ironwood-primary)]/35 flex items-center justify-center text-[var(--ironwood-primary)] hover:border-[var(--ironwood-primary)] transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Key People */}
        {people.length > 0 && (
          <section className="px-5 py-6 border-b border-[var(--ironwood-primary)]/25">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ironwood-primary)] mb-3">
              Key People
            </h2>
            <div className="divide-y divide-[var(--ironwood-outline-variant)]">
              {people.map((person: any, idx: number) => (
                <div
                  key={person.id || `${person.name}-${idx}`}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {person.photoUrl ? (
                      <img
                        src={person.photoUrl}
                        alt={person.name}
                        className="w-14 h-14 rounded-full object-cover border border-[var(--ironwood-outline)] shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-[var(--ironwood-success-bg)] text-[var(--ironwood-primary)] text-[14px] font-semibold flex items-center justify-center shrink-0 border border-[var(--ironwood-outline)]">
                        {getInitials(person.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-[var(--ironwood-ink)] truncate">
                        {person.name}
                      </p>
                      {person.position && (
                        <p className="text-[13px] text-[var(--ironwood-ink-muted)] truncate">
                          {person.position}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {person.phone && (
                      <a
                        href={`tel:${person.phone}`}
                        aria-label={`Call ${person.name}`}
                        className="w-10 h-10 rounded-full border border-[var(--ironwood-primary)]/35 flex items-center justify-center text-[var(--ironwood-primary)] hover:border-[var(--ironwood-primary)] transition-colors"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    )}
                    {person.email && (
                      <a
                        href={`mailto:${person.email}`}
                        aria-label={`Email ${person.name}`}
                        className="w-10 h-10 rounded-full border border-[var(--ironwood-primary)]/35 flex items-center justify-center text-[var(--ironwood-primary)] hover:border-[var(--ironwood-primary)] transition-colors"
                      >
                        <Mail className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* About */}
        {d.about && (
          <section className="px-5 py-6 border-b border-[var(--ironwood-primary)]/25">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ironwood-primary)] mb-2.5">
              About
            </h2>
            <p className="text-[14px] leading-[1.65] text-[var(--ironwood-ink)] whitespace-pre-line">
              {visibleAbout}
            </p>
            {isAboutLong && (
              <button
                type="button"
                onClick={() => setAboutExpanded((prev) => !prev)}
                className="mt-2 min-h-[36px] inline-flex items-center gap-1 text-[13px] font-medium text-[var(--ironwood-primary)] underline underline-offset-4 cursor-pointer"
              >
                {aboutExpanded ? (
                  <>
                    <span>Read less</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>Read more</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}
          </section>
        )}

        {/* Direct Coordinates */}
        {showDirectCoords && (
          <section className="px-5 py-6 border-b border-[var(--ironwood-primary)]/25">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ironwood-primary)] mb-3">
              Direct Coordinates
            </h2>
            <div className="divide-y divide-[var(--ironwood-outline-variant)] text-[14px]">
              {d.address && (
                <div className="py-3 first:pt-0 last:pb-0 flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[var(--ironwood-primary)]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[var(--ironwood-ink)] leading-snug">{d.address}</p>
                    {mapsHref && (
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ironwood-primary)] underline underline-offset-4"
                      >
                        <span>Open in Maps</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}
              {d.phone && (
                <div className="py-3 first:pt-0 last:pb-0 flex items-center gap-2.5 ironwood-tabular">
                  <Phone className="w-4 h-4 shrink-0 text-[var(--ironwood-primary)]" />
                  <a href={`tel:${d.phone}`} className="text-[var(--ironwood-ink)] hover:underline">
                    {d.phone}
                  </a>
                </div>
              )}
              {d.email && (
                <div className="py-3 first:pt-0 last:pb-0 flex items-center gap-2.5">
                  <Mail className="w-4 h-4 shrink-0 text-[var(--ironwood-primary)]" />
                  <a
                    href={`mailto:${d.email}`}
                    className="text-[var(--ironwood-ink)] hover:underline truncate"
                  >
                    {d.email}
                  </a>
                </div>
              )}
              {d.website && (
                <div className="py-3 first:pt-0 last:pb-0 flex items-center gap-2.5">
                  <Globe className="w-4 h-4 shrink-0 text-[var(--ironwood-primary)]" />
                  <a
                    href={d.website.startsWith('http') ? d.website : `https://${d.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--ironwood-ink)] hover:underline truncate"
                  >
                    {d.website}
                  </a>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Branches */}
        {visibleBranches.length > 0 && (
          <section className="px-5 py-6 border-b border-[var(--ironwood-primary)]/25">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ironwood-primary)] mb-3">
              Branches
            </h2>
            <div className="divide-y divide-[var(--ironwood-outline-variant)]">
              {visibleBranches.map((branch, idx) => {
                const branchMapHref =
                  branch.mapsUrl ||
                  buildGoogleMapsHref([branch.address, branch.city].filter(Boolean).join(', '));
                return (
                  <div
                    key={`${branch.name}-${idx}`}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[15px] font-semibold text-[var(--ironwood-ink)]">
                        {branch.name}
                      </p>
                      {(branch.address || branch.city) && (
                        <p className="text-[14px] text-[var(--ironwood-ink-muted)] mt-0.5">
                          {[branch.address, branch.city].filter(Boolean).join(', ')}
                        </p>
                      )}
                      {branch.phone && (
                        <a
                          href={`tel:${branch.phone}`}
                          className="inline-block mt-1 text-[13px] font-medium text-[var(--ironwood-primary)] ironwood-tabular"
                        >
                          {branch.phone}
                        </a>
                      )}
                    </div>
                    {branchMapHref && (
                      <a
                        href={branchMapHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Directions to ${branch.name}`}
                        className="w-10 h-10 rounded-full border border-[var(--ironwood-primary)]/35 flex items-center justify-center text-[var(--ironwood-primary)] hover:border-[var(--ironwood-primary)] shrink-0"
                      >
                        <MapPin className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Ventures */}
        {visibleVentures.length > 0 && (
          <section className="px-5 py-6 border-b border-[var(--ironwood-primary)]/25">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ironwood-primary)] mb-3">
              Ventures
            </h2>
            <div className="divide-y divide-[var(--ironwood-outline-variant)]">
              {visibleVentures.map((venture, idx) => (
                <div
                  key={venture.id || `${venture.name}-${idx}`}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3"
                >
                  {venture.logoUrl ? (
                    <img
                      src={venture.logoUrl}
                      alt={venture.name}
                      className="w-11 h-11 rounded-[12px] object-contain border border-[var(--ironwood-outline)] bg-white p-1 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-[12px] bg-[var(--ironwood-success-bg)] flex items-center justify-center text-[var(--ironwood-primary)] shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold text-[var(--ironwood-ink)]">
                      {venture.name}
                    </p>
                    {venture.role && (
                      <p className="text-[13px] text-[var(--ironwood-ink-muted)]">{venture.role}</p>
                    )}
                    {venture.description && (
                      <p className="text-[14px] text-[var(--ironwood-ink-muted)] mt-1">
                        {venture.description}
                      </p>
                    )}
                    {venture.websiteUrl && (
                      <a
                        href={
                          venture.websiteUrl.startsWith('http')
                            ? venture.websiteUrl
                            : `https://${venture.websiteUrl}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ironwood-primary)] underline underline-offset-4"
                      >
                        <span>Visit</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Products & Catalogue */}
        {(d.catalogue.length > 0 || cataloguePdfUrl) && (
          <section className="px-5 py-6 border-b border-[var(--ironwood-primary)]/25">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ironwood-primary)]">
                Products &amp; Catalogue
              </h2>
              {cataloguePdfUrl && (
                <a
                  href={cataloguePdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3.5 rounded-full border border-[var(--ironwood-primary)] text-[12px] font-medium text-[var(--ironwood-primary)] inline-flex items-center gap-1.5 hover:bg-[var(--ironwood-primary)] hover:text-[var(--ironwood-on-primary)] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download catalogue</span>
                </a>
              )}
            </div>

            {d.catalogue.length > 0 && (
              <div className="divide-y divide-[var(--ironwood-outline-variant)]">
                {d.catalogue.map((item, idx) => (
                  <div
                    key={item.id || `${item.title}-${idx}`}
                    className="py-3.5 first:pt-0 last:pb-0 flex gap-3.5"
                  >
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-16 h-16 rounded-[12px] object-cover border border-[var(--ironwood-outline)] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[15px] font-semibold text-[var(--ironwood-ink)] leading-snug">
                          {item.title}
                        </p>
                        {item.price && (
                          <span className="text-[13px] font-semibold text-[var(--ironwood-primary)] ironwood-tabular shrink-0">
                            {item.currency ? `${item.currency} ` : ''}
                            {item.price}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-[14px] text-[var(--ironwood-ink-muted)] leading-relaxed mt-1">
                          {item.description}
                        </p>
                      )}
                      {item.actionUrl && (
                        <a
                          href={item.actionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ironwood-primary)] underline underline-offset-4"
                        >
                          <span>{item.actionLabel || 'Learn more'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Business Hours */}
        {d.businessHours.length > 0 && (
          <section className="px-5 py-6 border-b border-[var(--ironwood-primary)]/25">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ironwood-primary)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Business Hours</span>
              </h2>
              {hoursStatus.isOpenNow !== null && (
                <span
                  className={`px-3 py-0.5 rounded-full text-[11px] font-medium ${
                    hoursStatus.isOpenNow
                      ? 'bg-[var(--ironwood-success-bg)] text-[var(--ironwood-primary)]'
                      : 'bg-[var(--ironwood-surface-low)] text-[var(--ironwood-ink-muted)]'
                  }`}
                >
                  {hoursStatus.isOpenNow ? 'Open now' : 'Closed'}
                </span>
              )}
            </div>
            <div className="divide-y divide-[var(--ironwood-outline-variant)]">
              {d.businessHours.map((entry) => {
                const isToday = entry.day.toLowerCase() === hoursStatus.todayKey;
                return (
                  <div
                    key={entry.day}
                    className={`py-2 flex items-center justify-between text-[13px] ${
                      isToday
                        ? 'font-semibold text-[var(--ironwood-primary)]'
                        : 'text-[var(--ironwood-ink-muted)]'
                    }`}
                  >
                    <span>{getDayDisplayName(entry.day)}</span>
                    <span className="ironwood-tabular">
                      {entry.closed ? 'Closed' : `${entry.open || ''} – ${entry.close || ''}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* UPI Payment */}
        {showUpi && (
          <section className="px-5 py-6 border-b border-[var(--ironwood-primary)]/25">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ironwood-primary)] mb-3 flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              <span>UPI Payment</span>
            </h2>
            <div className="flex flex-col gap-3">
              {d.upiQrDataUrl && (
                <div className="flex justify-center">
                  <img
                    src={d.upiQrDataUrl}
                    alt={`UPI QR for ${d.upiId}`}
                    className="w-40 h-40 object-contain rounded-[12px] border border-[var(--ironwood-outline)] bg-white p-2"
                  />
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--ironwood-ink)] ironwood-tabular truncate">
                  {d.upiId}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(d.upiId, 'upi')}
                  className="min-h-[36px] px-3 rounded-full border border-[var(--ironwood-outline)] text-[12px] font-medium text-[var(--ironwood-primary)] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'upi' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'upi' ? 'Copied' : 'Copy UPI ID'}</span>
                </button>
              </div>
              <a
                href={buildUpiDeepLink(d.upiId, d.companyName || 'Company')}
                className="w-full min-h-[44px] rounded-full bg-[var(--ironwood-primary)] text-[var(--ironwood-on-primary)] text-[13px] font-medium flex items-center justify-center gap-2"
              >
                <span>Pay via UPI</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>
        )}

        {/* GST */}
        {d.gstNumber && (
          <section className="px-5 py-5 border-b border-[var(--ironwood-primary)]/25">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ironwood-primary)] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>GSTIN</span>
                </p>
                <p className="text-[14px] font-medium text-[var(--ironwood-ink)] ironwood-tabular mt-1 truncate">
                  {d.gstNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(d.gstNumber, 'gst')}
                className="min-h-[40px] px-3.5 rounded-full border border-[var(--ironwood-outline)] text-[12px] font-medium text-[var(--ironwood-primary)] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedKey === 'gst' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'gst' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </section>
        )}

        {/* Social Links */}
        {d.socials.length > 0 && (
          <section className="px-5 py-6 border-b border-[var(--ironwood-primary)]/25">
            <div className="flex flex-wrap gap-2">
              {d.socials.map((s, idx) => (
                <a
                  key={s.id || `${s.platform || 'social'}-${idx}`}
                  href={s.url.startsWith('http') ? s.url : `https://${s.url}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-4 rounded-full border border-[var(--ironwood-outline)] text-[13px] font-medium text-[var(--ironwood-ink)] inline-flex items-center gap-1.5 hover:border-[var(--ironwood-primary)] transition-colors"
                >
                  <span className="capitalize">{s.platform || 'Link'}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--ironwood-primary)]" />
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Footer */}
        <footer className="mt-auto px-5 py-5 text-center text-[11px] text-[var(--ironwood-ink-muted)]">
          Powered by {brandConfig.name}
        </footer>
      </article>

      {/* Save Contact Pill Toast */}
      {savedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[var(--ironwood-primary)] text-[var(--ironwood-on-primary)] text-[13px] font-medium shadow-md flex items-center gap-2"
        >
          <Check className="w-4 h-4" />
          <span>Open the contact file to save</span>
        </div>
      )}
    </div>
  );
}
