import * as React from 'react';
import { Phone, Mail } from 'lucide-react';
import { WhatsAppIcon } from '@/lib/social-icons';
import { formatTelLink, formatWhatsAppLink } from '@/lib/contact-utils';
import { resolveMediaUrl } from '@/lib/media-url';
import type { PublicCompanyData } from '@/components/templates/ProfileRenderer';

interface CompanyDirectorySectionProps {
  company?: PublicCompanyData | null;
  theme: 'corporate-blue' | 'terracotta-craft' | 'obsidian-split';
  accentColor?: string;
}

export const CompanyDirectorySection: React.FC<CompanyDirectorySectionProps> = ({
  company,
  theme,
  accentColor,
}) => {
  const contacts = (company?.contacts || []).filter((c) => c && c.isPublic !== false && c.phone);
  const people = (company?.people || []).filter((p) => p && p.isPublic !== false && p.name);

  if (contacts.length === 0 && people.length === 0) return null;

  const isDark = theme === 'obsidian-split';
  const cardBg = isDark
    ? 'bg-[#18181D] border-[#27272F]'
    : theme === 'terracotta-craft'
      ? 'bg-[#FAF6F1] border-[#E7DCD0]'
      : 'bg-[#F8FAFC] border-[#E2E8F0]';
  const headingColor = isDark ? 'text-[#94A3B8]' : 'text-[#64748B]';
  const titleColor = isDark ? 'text-[#F8FAFC]' : 'text-[#0F172A]';
  const subColor = isDark ? 'text-[#CBD5E1]' : 'text-[#475569]';
  const btnBg = isDark
    ? 'bg-[#23232B] text-[#F8FAFC] hover:bg-[#2E2E38]'
    : 'bg-white text-[#0F172A] border border-[#E2E8F0] hover:bg-[#F1F5F9]';

  return (
    <div className="space-y-6">
      {contacts.length > 0 && (
        <section className="space-y-3">
          <h2 className={`text-[11px] font-bold uppercase tracking-[0.14em] ${headingColor}`}>
            Departments &amp; Direct Lines
          </h2>
          <div className="space-y-2.5">
            {contacts.map((c, idx) => {
              const tel = formatTelLink(c.phone);
              const wa = c.isWhatsapp ? formatWhatsAppLink(c.phone) : '';
              return (
                <div
                  key={c.id || `dept-${idx}`}
                  className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${cardBg}`}
                >
                  <div className="min-w-0">
                    <p className={`text-[14px] font-semibold truncate ${titleColor}`}>{c.label}</p>
                    <p className={`text-[13px] font-mono truncate ${subColor}`}>{c.phone}</p>
                    {c.email && (
                      <a
                        href={`mailto:${c.email}`}
                        className={`text-[12px] inline-flex items-center gap-1 mt-0.5 hover:underline ${subColor}`}
                      >
                        <Mail className="w-3 h-3 shrink-0" />
                        <span className="truncate">{c.email}</span>
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {tel && (
                      <a
                        href={tel}
                        aria-label={`Call ${c.label}`}
                        className={`h-9 px-3 rounded-lg inline-flex items-center gap-1.5 text-[12px] font-medium transition-colors ${btnBg}`}
                        style={accentColor && !isDark ? { color: accentColor } : undefined}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call</span>
                      </a>
                    )}
                    {wa && (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`WhatsApp ${c.label}`}
                        className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-[#16A34A]/10 text-[#15803D] hover:bg-[#16A34A]/20 transition-colors"
                      >
                        <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {people.length > 0 && (
        <section className="space-y-3">
          <h2 className={`text-[11px] font-bold uppercase tracking-[0.14em] ${headingColor}`}>
            Leadership &amp; Key People
          </h2>
          <div className="space-y-2.5">
            {people.map((person, idx) => {
              const tel = person.phone ? formatTelLink(person.phone) : '';
              const wa = person.phone ? formatWhatsAppLink(person.phone) : '';
              const photo = resolveMediaUrl(person.photoUrl || undefined);
              return (
                <div
                  key={person.id || `person-${idx}`}
                  className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${cardBg}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {photo ? (
                      <img
                        src={photo}
                        alt={person.name}
                        className="w-10 h-10 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0 ${
                          isDark ? 'bg-[#27272F] text-[#F8FAFC]' : 'bg-[#E2E8F0] text-[#0F172A]'
                        }`}
                      >
                        {person.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className={`text-[14px] font-semibold truncate ${titleColor}`}>
                        {person.name}
                      </p>
                      <p className={`text-[12px] truncate ${subColor}`}>{person.position}</p>
                      {person.email && (
                        <a
                          href={`mailto:${person.email}`}
                          className={`text-[12px] inline-flex items-center gap-1 mt-0.5 hover:underline ${subColor}`}
                        >
                          <Mail className="w-3 h-3 shrink-0" />
                          <span className="truncate">{person.email}</span>
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {tel && (
                      <a
                        href={tel}
                        aria-label={`Call ${person.name}`}
                        className={`w-9 h-9 rounded-lg inline-flex items-center justify-center transition-colors ${btnBg}`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {wa && (
                      <a
                        href={wa}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`WhatsApp ${person.name}`}
                        className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-[#16A34A]/10 text-[#15803D] hover:bg-[#16A34A]/20 transition-colors"
                      >
                        <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
