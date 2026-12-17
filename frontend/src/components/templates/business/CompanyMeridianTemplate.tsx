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
import './company-meridian.css';

interface CompanyMeridianTemplateProps {
  profile: ProfileRenderData;
}

export function CompanyMeridianTemplate({ profile }: CompanyMeridianTemplateProps) {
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
    ? 'meridian-root min-h-[100dvh] w-full bg-[var(--meridian-surface)] overflow-x-hidden flex flex-col'
    : 'meridian-root min-h-[100dvh] w-full bg-[var(--meridian-surface)] md:bg-[var(--meridian-surface-low)] md:py-8 md:px-4 flex justify-center overflow-x-hidden';

  const articleClass = d.isEmbedded
    ? 'w-full min-h-[100dvh] flex-1 bg-[var(--meridian-surface)] flex flex-col'
    : 'w-full min-h-[100dvh] md:min-h-0 md:max-w-[480px] bg-[var(--meridian-surface)] md:border md:border-[var(--meridian-outline)] md:rounded-[8px] overflow-hidden flex flex-col';

  return (
    <div className={outerClass}>
      <article className={articleClass}>
        {/* Full-bleed Cover Banner */}
        {d.coverUrl && (
          <div className="w-full h-32 bg-[var(--meridian-surface-low)] overflow-hidden">
            <img
              src={d.coverUrl}
              alt={d.companyName ? `${d.companyName} cover` : 'Company cover'}
              className="w-full h-full object-cover block"
            />
          </div>
        )}

        {/* Header: Round logo overlapping cover when present, left-aligned */}
        <header className={`px-5 pb-5 border-b border-[var(--meridian-outline)] text-left ${d.coverUrl ? '-mt-8 relative z-10' : 'pt-6'}`}>
          {d.logoUrl && failedLogo !== d.logoUrl ? (
            <div className="w-16 h-16 rounded-full border border-[var(--meridian-outline)] ring-4 ring-[var(--meridian-surface)] shadow-sm bg-white overflow-hidden flex items-center justify-center mb-3.5">
              <img
                src={d.logoUrl}
                onError={() => setFailedLogo(d.logoUrl)}
                alt={d.companyName || 'Company logo'}
                className="w-full h-full object-contain p-1.5"
              />
            </div>
          ) : d.companyName ? (
            <div className="w-16 h-16 rounded-full ring-4 ring-[var(--meridian-surface)] shadow-sm bg-[var(--meridian-primary)] text-[var(--meridian-on-primary)] flex items-center justify-center text-base font-semibold tracking-tight mb-3.5">
              {getInitials(d.companyName)}
            </div>
          ) : null}

          {d.companyName && (
            <h1 className="text-[22px] leading-[1.2] font-semibold tracking-[-0.02em] text-[var(--meridian-ink)] break-words">
              {d.companyName}
            </h1>
          )}
          {d.tagline && (
            <p className="mt-1.5 text-[14px] leading-[1.45] text-[var(--meridian-ink-muted)] break-words">
              {d.tagline}
            </p>
          )}
          {metaParts.length > 0 && (
            <p className="mt-1.5 text-[12px] font-medium tracking-[0.02em] text-[var(--meridian-ink-muted)] meridian-tabular">
              {metaParts.join(' · ')}
            </p>
          )}

          {/* 4 Equal Compact Action Tiles */}
          <div className="mt-5 grid grid-flow-col auto-cols-fr gap-2">
            <button
              type="button"
              onClick={handleSaveContact}
              className="min-h-[58px] px-1.5 py-2 rounded-[6px] bg-[var(--meridian-primary)] text-[var(--meridian-on-primary)] flex flex-col items-center justify-center gap-1.5 text-center transition-opacity hover:opacity-95 active:opacity-90 cursor-pointer"
            >
              {savedToast ? (
                <Check className="w-4 h-4 shrink-0" />
              ) : (
                <UserPlus className="w-4 h-4 shrink-0" />
              )}
              <span className="text-[11px] font-medium leading-none">
                {savedToast ? 'Opening' : 'Save'}
              </span>
            </button>

            {d.phone && (
              <a
                href={`tel:${d.phone}`}
                className="min-h-[58px] px-1.5 py-2 rounded-[6px] border border-[var(--meridian-outline)] text-[var(--meridian-ink)] flex flex-col items-center justify-center gap-1.5 text-center hover:border-[var(--meridian-primary)] transition-colors"
              >
                <Phone className="w-4 h-4 shrink-0 text-[var(--meridian-primary)]" />
                <span className="text-[11px] font-medium leading-none">Call</span>
              </a>
            )}

            {d.whatsapp && (
              <a
                href={`https://wa.me/${d.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[58px] px-1.5 py-2 rounded-[6px] border border-[var(--meridian-outline)] text-[var(--meridian-ink)] flex flex-col items-center justify-center gap-1.5 text-center hover:border-[var(--meridian-primary)] transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0 text-[var(--meridian-primary)]" />
                <span className="text-[11px] font-medium leading-none">WhatsApp</span>
              </a>
            )}

            {d.email && (
              <a
                href={`mailto:${d.email}`}
                className="min-h-[58px] px-1.5 py-2 rounded-[6px] border border-[var(--meridian-outline)] text-[var(--meridian-ink)] flex flex-col items-center justify-center gap-1.5 text-center hover:border-[var(--meridian-primary)] transition-colors"
              >
                <Mail className="w-4 h-4 shrink-0 text-[var(--meridian-primary)]" />
                <span className="text-[11px] font-medium leading-none">Email</span>
              </a>
            )}
          </div>
        </header>

        {/* Department Contacts */}
        {contacts.length > 0 && (
          <section className="px-5 py-4 border-b border-[var(--meridian-outline)]">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--meridian-ink-muted)] mb-2">
              Department Contacts
            </h2>
            <div className="divide-y divide-[var(--meridian-outline-variant)]">
              {contacts.map((c: any, idx: number) => (
                <div
                  key={c.id || `${c.label}-${idx}`}
                  className="py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-[13px] font-medium text-[var(--meridian-ink)] truncate">
                    {c.label}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {c.phone && (
                      <span className="text-[13px] text-[var(--meridian-ink-muted)] meridian-tabular">
                        {c.phone}
                      </span>
                    )}
                    {c.phone && (
                      <a
                        href={`tel:${c.phone}`}
                        aria-label={`Call ${c.label}`}
                        className="w-8 h-8 rounded-[6px] border border-[var(--meridian-outline)] flex items-center justify-center text-[var(--meridian-primary)] hover:border-[var(--meridian-primary)] transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {c.isWhatsapp && c.phone && (
                      <a
                        href={`https://wa.me/${String(c.phone).replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp ${c.label}`}
                        className="w-8 h-8 rounded-[6px] border border-[var(--meridian-outline)] flex items-center justify-center text-[var(--meridian-primary)] hover:border-[var(--meridian-primary)] transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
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
          <section className="px-5 py-4 border-b border-[var(--meridian-outline)]">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--meridian-ink-muted)] mb-2">
              Key People
            </h2>
            <div className="divide-y divide-[var(--meridian-outline-variant)]">
              {people.map((person: any, idx: number) => (
                <div
                  key={person.id || `${person.name}-${idx}`}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {person.photoUrl ? (
                      <img
                        src={person.photoUrl}
                        alt={person.name}
                        className="w-10 h-10 rounded-full object-cover border border-[var(--meridian-outline)] shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[var(--meridian-surface-low)] text-[var(--meridian-ink)] text-[12px] font-semibold flex items-center justify-center shrink-0 border border-[var(--meridian-outline)]">
                        {getInitials(person.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[var(--meridian-ink)] truncate">
                        {person.name}
                      </p>
                      {person.position && (
                        <p className="text-[12px] text-[var(--meridian-ink-muted)] truncate">
                          {person.position}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {person.phone && (
                      <a
                        href={`tel:${person.phone}`}
                        aria-label={`Call ${person.name}`}
                        className="w-8 h-8 rounded-[6px] border border-[var(--meridian-outline)] flex items-center justify-center text-[var(--meridian-primary)] hover:border-[var(--meridian-primary)] transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {person.email && (
                      <a
                        href={`mailto:${person.email}`}
                        aria-label={`Email ${person.name}`}
                        className="w-8 h-8 rounded-[6px] border border-[var(--meridian-outline)] flex items-center justify-center text-[var(--meridian-primary)] hover:border-[var(--meridian-primary)] transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5" />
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
          <section className="px-5 py-4 border-b border-[var(--meridian-outline)]">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--meridian-ink-muted)] mb-2">
              About
            </h2>
            <p className="text-[13px] leading-[1.6] text-[var(--meridian-ink)] whitespace-pre-line">
              {visibleAbout}
            </p>
            {isAboutLong && (
              <button
                type="button"
                onClick={() => setAboutExpanded((prev) => !prev)}
                className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--meridian-primary)] underline underline-offset-4 cursor-pointer"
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
          <section className="px-5 py-4 border-b border-[var(--meridian-outline)]">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--meridian-ink-muted)] mb-2">
              Direct Coordinates
            </h2>
            <div className="divide-y divide-[var(--meridian-outline-variant)] text-[13px]">
              {d.address && (
                <div className="py-2.5 flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[var(--meridian-ink-muted)]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[var(--meridian-ink)] leading-snug">{d.address}</p>
                    {mapsHref && (
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--meridian-primary)] underline underline-offset-4"
                      >
                        <span>Open in Maps</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              )}
              {d.phone && (
                <div className="py-2.5 flex items-center gap-2.5 meridian-tabular">
                  <Phone className="w-4 h-4 shrink-0 text-[var(--meridian-ink-muted)]" />
                  <a href={`tel:${d.phone}`} className="text-[var(--meridian-ink)] hover:underline">
                    {d.phone}
                  </a>
                </div>
              )}
              {d.email && (
                <div className="py-2.5 flex items-center gap-2.5">
                  <Mail className="w-4 h-4 shrink-0 text-[var(--meridian-ink-muted)]" />
                  <a
                    href={`mailto:${d.email}`}
                    className="text-[var(--meridian-ink)] hover:underline truncate"
                  >
                    {d.email}
                  </a>
                </div>
              )}
              {d.website && (
                <div className="py-2.5 flex items-center gap-2.5">
                  <Globe className="w-4 h-4 shrink-0 text-[var(--meridian-ink-muted)]" />
                  <a
                    href={d.website.startsWith('http') ? d.website : `https://${d.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--meridian-ink)] hover:underline truncate"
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
          <section className="px-5 py-4 border-b border-[var(--meridian-outline)]">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--meridian-ink-muted)] mb-2">
              Branches
            </h2>
            <div className="divide-y divide-[var(--meridian-outline-variant)]">
              {visibleBranches.map((branch, idx) => {
                const branchMapHref =
                  branch.mapsUrl ||
                  buildGoogleMapsHref([branch.address, branch.city].filter(Boolean).join(', '));
                return (
                  <div key={`${branch.name}-${idx}`} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[var(--meridian-ink)]">
                        {branch.name}
                      </p>
                      {(branch.address || branch.city) && (
                        <p className="text-[12px] text-[var(--meridian-ink-muted)] mt-0.5">
                          {[branch.address, branch.city].filter(Boolean).join(', ')}
                        </p>
                      )}
                      {branch.phone && (
                        <a
                          href={`tel:${branch.phone}`}
                          className="inline-block mt-0.5 text-[12px] font-medium text-[var(--meridian-primary)] meridian-tabular"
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
                        className="w-8 h-8 rounded-[6px] border border-[var(--meridian-outline)] flex items-center justify-center text-[var(--meridian-primary)] hover:border-[var(--meridian-primary)] shrink-0"
                      >
                        <MapPin className="w-3.5 h-3.5" />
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
          <section className="px-5 py-4 border-b border-[var(--meridian-outline)]">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--meridian-ink-muted)] mb-2">
              Ventures
            </h2>
            <div className="divide-y divide-[var(--meridian-outline-variant)]">
              {visibleVentures.map((venture, idx) => (
                <div key={venture.id || `${venture.name}-${idx}`} className="py-2.5 flex items-start gap-3">
                  {venture.logoUrl ? (
                    <img
                      src={venture.logoUrl}
                      alt={venture.name}
                      className="w-9 h-9 rounded-[6px] object-contain border border-[var(--meridian-outline)] p-0.5 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-[6px] bg-[var(--meridian-surface-low)] flex items-center justify-center text-[var(--meridian-ink-muted)] shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-[var(--meridian-ink)]">
                      {venture.name}
                    </p>
                    {venture.role && (
                      <p className="text-[12px] text-[var(--meridian-ink-muted)]">{venture.role}</p>
                    )}
                    {venture.description && (
                      <p className="text-[12px] text-[var(--meridian-ink-muted)] mt-0.5">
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
                        className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--meridian-primary)] underline underline-offset-4"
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
          <section className="px-5 py-4 border-b border-[var(--meridian-outline)]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--meridian-ink-muted)]">
                Products &amp; Catalogue
              </h2>
              {cataloguePdfUrl && (
                <a
                  href={cataloguePdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[12px] font-medium text-[var(--meridian-primary)] inline-flex items-center gap-1 underline underline-offset-4"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download catalogue</span>
                </a>
              )}
            </div>

            {d.catalogue.length > 0 && (
              <div className="divide-y divide-[var(--meridian-outline-variant)]">
                {d.catalogue.map((item, idx) => (
                  <div key={item.id || `${item.title}-${idx}`} className="py-2.5 flex gap-3">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-12 h-12 rounded-[6px] object-cover border border-[var(--meridian-outline)] shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13px] font-medium text-[var(--meridian-ink)] leading-snug">
                          {item.title}
                        </p>
                        {item.price && (
                          <span className="text-[12px] font-semibold text-[var(--meridian-primary)] meridian-tabular shrink-0">
                            {item.currency ? `${item.currency} ` : ''}
                            {item.price}
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-[12px] text-[var(--meridian-ink-muted)] leading-relaxed mt-0.5">
                          {item.description}
                        </p>
                      )}
                      {item.actionUrl && (
                        <a
                          href={item.actionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--meridian-primary)] underline underline-offset-4"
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
          <section className="px-5 py-4 border-b border-[var(--meridian-outline)]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--meridian-ink-muted)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Business Hours</span>
              </h2>
              {hoursStatus.isOpenNow !== null && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                    hoursStatus.isOpenNow
                      ? 'bg-[var(--meridian-success-bg)] text-[var(--meridian-success-ink)]'
                      : 'bg-[var(--meridian-surface-low)] text-[var(--meridian-ink-muted)]'
                  }`}
                >
                  {hoursStatus.isOpenNow ? 'Open now' : 'Closed'}
                </span>
              )}
            </div>
            <div className="divide-y divide-[var(--meridian-outline-variant)]">
              {d.businessHours.map((entry) => {
                const isToday = entry.day.toLowerCase() === hoursStatus.todayKey;
                return (
                  <div
                    key={entry.day}
                    className={`py-1.5 flex items-center justify-between text-[12px] ${
                      isToday ? 'font-semibold text-[var(--meridian-ink)]' : 'text-[var(--meridian-ink-muted)]'
                    }`}
                  >
                    <span>{getDayDisplayName(entry.day)}</span>
                    <span className="meridian-tabular">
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
          <section className="px-5 py-4 border-b border-[var(--meridian-outline)]">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--meridian-ink-muted)] mb-2 flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              <span>UPI Payment</span>
            </h2>
            <div className="flex flex-col gap-2.5">
              {d.upiQrDataUrl && (
                <div className="flex justify-center">
                  <img
                    src={d.upiQrDataUrl}
                    alt={`UPI QR for ${d.upiId}`}
                    className="w-36 h-36 object-contain rounded-[6px] border border-[var(--meridian-outline)] bg-white p-1.5"
                  />
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--meridian-ink)] meridian-tabular truncate">
                  {d.upiId}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(d.upiId, 'upi')}
                  className="min-h-[34px] px-2.5 rounded-[6px] border border-[var(--meridian-outline)] text-[12px] font-medium text-[var(--meridian-primary)] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'upi' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'upi' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <a
                href={buildUpiDeepLink(d.upiId, d.companyName || 'Company')}
                className="w-full min-h-[40px] rounded-[6px] bg-[var(--meridian-primary)] text-[var(--meridian-on-primary)] text-[13px] font-medium flex items-center justify-center gap-2"
              >
                <span>Pay via UPI</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>
        )}

        {/* GST */}
        {d.gstNumber && (
          <section className="px-5 py-3.5 border-b border-[var(--meridian-outline)]">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--meridian-ink-muted)] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>GSTIN</span>
                </p>
                <p className="text-[13px] font-medium text-[var(--meridian-ink)] meridian-tabular mt-0.5 truncate">
                  {d.gstNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(d.gstNumber, 'gst')}
                className="min-h-[34px] px-2.5 rounded-[6px] border border-[var(--meridian-outline)] text-[12px] font-medium text-[var(--meridian-primary)] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedKey === 'gst' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'gst' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </section>
        )}

        {/* Social Links */}
        {d.socials.length > 0 && (
          <section className="px-5 py-4 border-b border-[var(--meridian-outline)]">
            <div className="flex flex-wrap gap-2">
              {d.socials.map((s, idx) => (
                <a
                  key={s.id || `${s.platform || 'social'}-${idx}`}
                  href={s.url.startsWith('http') ? s.url : `https://${s.url}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3 rounded-[6px] border border-[var(--meridian-outline)] text-[12px] font-medium text-[var(--meridian-ink)] inline-flex items-center gap-1.5 hover:border-[var(--meridian-primary)] transition-colors"
                >
                  <span className="capitalize">{s.platform || 'Link'}</span>
                  <ExternalLink className="w-3 h-3 text-[var(--meridian-ink-muted)]" />
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Footer */}
        <footer className="mt-auto px-5 py-4 text-center text-[11px] text-[var(--meridian-ink-muted)]">
          Powered by {brandConfig.name}
        </footer>
      </article>

      {/* Save Contact Toast */}
      {savedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-[6px] bg-[var(--meridian-primary)] text-[var(--meridian-on-primary)] text-[13px] font-medium shadow-md flex items-center gap-2"
        >
          <Check className="w-4 h-4" />
          <span>Open the contact file to save</span>
        </div>
      )}
    </div>
  );
}
