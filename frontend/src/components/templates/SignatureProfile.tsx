import { isValidUpiId, resolveProfileUpi } from './layouts/template-helpers';
import { TransferViewer } from '../TransferDetails';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowUpRight, Check, Copy, Download, Mail, MessageCircle, Phone, QrCode, Share2, UserPlus } from 'lucide-react';
import type { StandardTemplateDefinition } from '../../modules/templates/constants';
import type { ProfileRenderData } from './ProfileRenderer';
import type { SignatureData } from '../builder/SignatureFields';
import { ApiClient } from '../../services/api';
import './signature.css';

const LEGACY_CATALOGUE_LAYOUTS = new Set([
  'dark-premium', 'industrial-manufacturing', 'retail-shopping', 'food-restaurant',
  'corporate-business', 'modern-business', 'professional-services', 'creative-agency',
]);

const EDUCATION_LAYOUTS = new Set(['cinematic-noir', 'indigo-banner', 'terracotta-hero', 'teal-bento']);
const VENTURE_LAYOUTS = new Set([
  ...EDUCATION_LAYOUTS, 'dark-premium', 'industrial-manufacturing', 'retail-shopping',
  'corporate-business', 'modern-business', 'professional-services',
]);
const HIGHLIGHT_LAYOUTS = new Set(['industrial-manufacturing', 'modern-business', 'retail-shopping']);
const HOURS_LAYOUTS = new Set(['industrial-manufacturing', 'retail-shopping', 'food-restaurant', 'professional-services']);

const lines = (s?: string) => typeof s === 'string' ? s.split(/\r?\n/).map(x => x.trim()).filter(Boolean) : [];
function web(value?: string | null) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}
function media(value?: string | null) {
  return value && /^\/[a-z0-9_-]/i.test(value) ? value : web(value);
}
function youtube(value?: string) {
  if (!web(value)) return '';
  const url = new URL(value!);
  const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) :
    ['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname) ? url.searchParams.get('v') : null;
  return id && /^[\w-]{11}$/.test(id) ? 'https://www.youtube-nocookie.com/embed/' + id : '';
}
export function Code({ value, label, logoUrl }: { value: string; label: string; logoUrl?: string }) {
  const [modules, setModules] = useState<{ size: number; data: Uint8Array } | null>(null);

  useEffect(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'H' });
      setModules({ size: qr.modules.size, data: qr.modules.data });
    } catch {
      setModules(null);
    }
  }, [value]);

  if (!modules) return null;

  const { size, data } = modules;
  const pad = 2;
  const viewSize = size + pad * 2;
  const centerStart = Math.floor(size * 0.36);
  const centerEnd = Math.ceil(size * 0.64);

  const isFinderArea = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  const isCenterLogoArea = (r: number, c: number) =>
    Boolean(logoUrl) && r >= centerStart && r < centerEnd && c >= centerStart && c < centerEnd;

  const dots: React.ReactElement[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFinderArea(r, c) || isCenterLogoArea(r, c)) continue;
      if (!data[r * size + c]) continue;
      dots.push(
        <rect
          key={`${r}-${c}`}
          x={c + pad + 0.08}
          y={r + pad + 0.08}
          width={0.84}
          height={0.84}
          rx={0.34}
          ry={0.34}
          fill="#FFFFFF"
        />,
      );
    }
  }

  const renderFinder = (x: number, y: number, key: string) => (
    <g key={key} transform={`translate(${x + pad}, ${y + pad})`}>
      <rect x={0.25} y={0.25} width={6.5} height={6.5} rx={1.6} ry={1.6} fill="none" stroke="#FFFFFF" strokeWidth={0.95} />
      <rect x={1.9} y={1.9} width={3.2} height={3.2} rx={0.85} ry={0.85} fill="#FFFFFF" />
    </g>
  );

  return (
    <div className="relative inline-flex items-center justify-center rounded-2xl bg-[#0B0D12] p-3.5 shadow-lg border border-white/10">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${viewSize} ${viewSize}`}
        width={192}
        height={192}
        style={{ width: 192, height: 192, minWidth: 192, minHeight: 192, display: 'block' }}
      >
        <rect width={viewSize} height={viewSize} fill="#0B0D12" />
        {renderFinder(0, 0, 'tl')}
        {renderFinder(size - 7, 0, 'tr')}
        {renderFinder(0, size - 7, 'bl')}
        {dots}
      </svg>
      {logoUrl && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-12 h-12 rounded-xl bg-white p-1.5 shadow-md flex items-center justify-center overflow-hidden">
            <img src={logoUrl} alt="" className="w-full h-full object-contain" />
          </div>
        </div>
      )}
    </div>
  );
}

export function SignatureProfile({ profile: p, design, onDownloadVCard, toolsOnly }: {
  toolsOnly?: boolean;
  profile: ProfileRenderData; design?: StandardTemplateDefinition;
  onDownloadVCard: () => void;
}) {
  const extra = (p.customFields?.signature || {}) as SignatureData;
  const message = extra.message || 'Hello, I would like to know more about your work.';
  const { upiId } = resolveProfileUpi(p);
  const [copied, setCopied] = useState('');
  const company = p.company;
  const templateId = design?.id || p.templateId || '';
  const org = design ? design.templateType === 'COMPANY' : p.businessProfileType === 'company';
  const staff = !org && (design ? design.templateType === 'BUSINESS' : p.profileType === 'business');
  const about = org ? (p.visibility?.showAbout !== false ? company?.about || p.bio : '') : p.bio;
  const live = !p.isDemo && !p.isEmbedded && !!p.slug;
  const link = typeof window === 'undefined' ? '' : window.location.origin + (live ? (p.publicProfilePath || '/' + encodeURIComponent(p.slug)) : '/templates/' + encodeURIComponent(templateId));
  const endpoint = (import.meta.env.VITE_API_URL || '').replace(/\/(api\/?)?$/, '') + '/api/v1/public/visiting-card/' + encodeURIComponent(p.slug);
  const contactEndpoint = org ? endpoint.replace('/visiting-card/', '/company-profile/') : endpoint;
  const showContact = !org || p.visibility?.showDirectCoordinates !== false;
  const socials = (Array.isArray(p.socialLinks) ? p.socialLinks : [])
    .filter((s: any) => s && s.url)
    .map((s: any) => ({
      platform: String(s.platform || 'Link'),
      url: String(s.url).trim(),
    }));
  const phones = [...new Set([p.phone, company?.mainPhone, company?.secondaryPhone, ...lines(extra.phones)].filter(Boolean))];
  const emails = [...new Set([p.email, company?.generalEmail, ...(company?.additionalEmails || []), ...lines(extra.emails)].filter(Boolean))];
  const websites = [...new Set([p.website, company?.website, ...lines(extra.websites)].map(web).filter(Boolean))];
  // Legacy layouts already display primary contact channels and social links.
  const extraPhones = lines(extra.phones).filter((phone) => ![p.phone, company?.mainPhone, company?.secondaryPhone].includes(phone));
  const extraEmails = lines(extra.emails).filter((email) => ![p.email, company?.generalEmail].includes(email));
  const extraSites = lines(extra.websites).map(web).filter((site) => site && ![web(p.website), web(company?.website)].includes(site));
  const hasContacts = showContact && (phones.length > 0 || emails.length > 0 || websites.length > 0 || Boolean(p.location || p.address || company?.address));
  const booking = web(extra.booking);
  const reviews = web(extra.reviews);
  const boundFields = p.customTemplate?.compiledPackage?.detectedBindings || [];
  const nativeBusinessInfo = toolsOnly && Boolean(design) && (org || staff);
  const nativeCatalogue = toolsOnly && (nativeBusinessInfo || LEGACY_CATALOGUE_LAYOUTS.has(templateId) || boundFields.includes('catalogueItems'));
  const nativePayment = toolsOnly && Boolean(design) && templateId !== 'dark-premium';
  const wa = (p.whatsapp || company?.whatsapp || '').replace(/\D/g, '');
  const whatsapp = (text: string) => 'https://wa.me/' + wa + '?text=' + encodeURIComponent(text);
  const configuredWhatsAppLink = toolsOnly && showContact && wa && extra.message?.trim()
    ? whatsapp(extra.message.trim())
    : '';
  const address = p.location || p.address || company?.address;
  const maps = (location: string) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(location);
  const gallery = [...new Set([...(p.gallery || []).map(({ url }) => url), ...(Array.isArray(extra.gallery) ? extra.gallery : [])].map(media).filter(Boolean))];
  const brochures = [...(templateId === 'industrial-manufacturing' ? [] : p.brochures || []), ...lines(extra.brochures).map((fileUrl,i) => ({ fileUrl, title: 'Brochure ' + (i+1) }))];
  const video = youtube(extra.video);
  const [failedAvatar, setFailedAvatar] = useState('');
  const cover = media(org ? company?.coverUrl || p.coverUrl : p.coverUrl);
  const avatar = media(org ? company?.logoUrl || p.avatarUrl : (staff && p.employeeAvatarUrl) || p.avatarUrl);
  const title = org ? company?.name || p.displayName : p.displayName;
  const education = typeof p.customFields?.education === 'string' ? p.customFields.education.trim() : '';
  const showEducation = p.customFields?.showEducation !== false && !(toolsOnly && (EDUCATION_LAYOUTS.has(templateId) || boundFields.includes('education')));
  const showVentures = p.customFields?.showVentures !== false && p.visibility?.showVentures !== false
    && !(toolsOnly && (nativeBusinessInfo || VENTURE_LAYOUTS.has(templateId) || boundFields.includes('businesses')));
  const showHighlights = !(toolsOnly && HIGHLIGHT_LAYOUTS.has(templateId));
  const hours = extra.hours || (!(toolsOnly && HOURS_LAYOUTS.has(templateId)) ? p.workingHours : undefined);
  const businessHours = nativeBusinessInfo || p.visibility?.showBusinessHours === false ? [] : company?.businessHours || [];
  const branches = nativeBusinessInfo || p.visibility?.showBranches === false ? [] : company?.branches || [];
  const gst = p.visibility?.showGst === false ? undefined : extra.gst || (!nativeBusinessInfo ? company?.gstNumber : undefined);
  const source = p.renderSource === 'nfc_redirect' ? 'nfc' :
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('via') === 'qr' ? 'qr' :
    typeof document !== 'undefined' && document.referrer ? 'referral' : 'direct';
  const record = (action: string) => {
    if (live) void ApiClient.post('/api/v1/public/visiting-card/' + encodeURIComponent(p.slug) + '/event', { action, source }).catch(() => {});
  };
  useEffect(() => { record('view'); }, [p.slug, live]);

  return <article data-design={templateId} data-font={extra.font} className={toolsOnly ? "signature sig-tools" : "signature"}
    onClickCapture={e => {
      const target = (e.target as HTMLElement).closest('a,button,summary');
      if (target) record(target.getAttribute('data-action') || 'click');
    }}>
    <div className="sig-wrap">
      {!toolsOnly && <header className="sig-head">
        <div className="sig-banner">{cover && <img key={cover} src={cover} alt="" onError={e => { e.currentTarget.hidden = true; }} />}</div>
        <div className="sig-identity" data-long-name={title.length > 22 || undefined}>
          {avatar && avatar !== failedAvatar ? <img onError={() => setFailedAvatar(avatar)} className="sig-face" src={avatar} alt="" /> :
            <span className="sig-face">{title.split(/\s+/).slice(0,2).map(x => x[0]).join('')}</span>}
          <div>
            {staff && <small>{company?.name}</small>}
            <h1>{title}</h1>
            <p>{[p.designation || p.headline, p.department].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <div className="sig-actions">
          {live ? <a data-action="save" href={contactEndpoint + '/vcard'}><UserPlus />Save contact</a>
            : <button onClick={onDownloadVCard}><UserPlus />Save contact</button>}
          {wa && <a href={whatsapp(message)} data-action="whatsapp"><MessageCircle />WhatsApp</a>}
          <button data-action="share" onClick={async () => {
            try {
              if (navigator.share) await navigator.share({ title, url: link });
              else { await navigator.clipboard.writeText(link); setCopied('Link copied'); }
            } catch (err) { if ((err as Error).name !== 'AbortError') setCopied(link); }
          }}><Share2 />Share</button>
        </div>
        {hasContacts && <div className="sig-links mx-4 mt-3 sm:mx-6">
          {showContact && phones.map(phone => <a key={phone} href={'tel:' + phone!.replace(/[^+0-9]/g,'')} data-action="phone"><Phone />{phone}</a>)}
          {showContact && emails.map(email => <a key={email} href={'mailto:' + email} data-action="email"><Mail />{email}</a>)}
          {showContact && websites.map(url => <a key={url} href={url}><ArrowUpRight />{url.replace(/^https?:\/\//,'')}</a>)}
          {!toolsOnly && showContact && address && <a href={maps(address)}><ArrowUpRight />{address} · Directions</a>}
        </div>}
        <span role="status">{copied}</span>
      </header>}
      {socials.length > 0 && (
        <section>
          <h2>Social Channels</h2>
          <div className="sig-links">
            {socials.map(({ platform, url }, index) => (
              <a key={index} href={url} target="_blank" rel="noreferrer">{platform} ↗</a>
            ))}
          </div>
        </section>
      )}
      {showEducation && education && <section><h2>Education</h2><p>{education}</p></section>}
      {showHighlights && !!p.highlights?.length && (
        <section><h2>Highlights</h2><ul className="list-disc space-y-1 pl-5">
          {p.highlights.map((highlight, index) => <li key={index}>{highlight}</li>)}
        </ul></section>
      )}
      {!toolsOnly && about && <section><h2>{org ? 'About us' : 'About me'}</h2><p>{about}</p></section>}
      {(booking || reviews || configuredWhatsAppLink || (toolsOnly && showContact && Boolean(extraPhones.length || extraEmails.length || extraSites.length))) && (
        <section aria-label="Additional profile links">
          <div className="sig-links">
            {toolsOnly && showContact && extraPhones.map(phone => <a key={phone} href={'tel:' + phone!.replace(/[^+0-9]/g,'')} data-action="phone"><Phone />{phone}</a>)}
            {toolsOnly && showContact && extraEmails.map(email => <a key={email} href={'mailto:' + email} data-action="email"><Mail />{email}</a>)}
            {toolsOnly && showContact && extraSites.map(url => <a key={url} href={url}><ArrowUpRight />{url.replace(/^https?:\/\//,'')}</a>)}
            {configuredWhatsAppLink && <a href={configuredWhatsAppLink} data-action="whatsapp"><MessageCircle />Message on WhatsApp</a>}
            {booking && <a href={booking}>Book an appointment <ArrowUpRight /></a>}
            {reviews && <a href={reviews}>Leave a Google review <ArrowUpRight /></a>}
          </div>
        </section>
      )}
      {!toolsOnly && staff && company && <section><h2>{company.name}</h2><p>{company.about || company.tagline}</p></section>}
      {!toolsOnly && org && p.visibility?.showPeople !== false && !!company?.people?.length && <section><h2>Meet our team</h2>
        {company.people.filter(x => x.isPublic !== false).map((person,i) => <div key={i} className="sig-row">
          {media(person.photoUrl) && <img src={media(person.photoUrl)} alt="" />}
          <div><strong>{person.name}</strong><p>{person.position}</p>
            {person.phone && <a href={'tel:' + person.phone}>{person.phone}</a>}
            {person.email && <a href={'mailto:' + person.email}>{person.email}</a>}</div>
        </div>)}
      </section>}
      {!nativeBusinessInfo && p.visibility?.showDepartments !== false && company?.contacts?.filter(c => c.isPublic !== false).map((c,i) => <section key={i}><h2>{c.label}</h2>
        <a href={'tel:' + c.phone}>{c.phone}</a>{c.email && <a href={'mailto:' + c.email}>{c.email}</a>}</section>)}
      {!nativeCatalogue && p.visibility?.showCatalogue !== false && !!p.catalogue?.length && <section><h2>Products &amp; services</h2>
        {p.catalogue.map(item => <div className="sig-row" key={item.id}>
          {media(item.imageUrl) && <img src={media(item.imageUrl)} alt="" />}
          <div><strong>{item.title}</strong><p>{item.description}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
              {item.price && <b className="shrink-0">{item.currency || '₹'} {item.price}</b>}
              <div className="flex flex-wrap items-center gap-2">
                {web(item.actionUrl) && <a href={web(item.actionUrl)}>{item.actionLabel || 'View details'} ↗</a>}
                {wa && <a data-action="whatsapp" href={whatsapp('Hello, I am interested in ' + item.title + '.')}>Ask on WhatsApp ↗</a>}
              </div>
            </div>
          </div>
        </div>)}
      </section>}
      {showVentures && !!p.businesses?.length && (
        <section><h2>Ventures</h2>
          {p.businesses.map((item) => <div key={item.id} className="sig-row">
            {media(item.logoUrl) && <img src={media(item.logoUrl)} alt="" loading="lazy" />}
            <div><strong>{item.companyName || item.name}</strong><p>{item.roleTitle || item.tagline}</p>
              {web(item.websiteUrl) && <a href={web(item.websiteUrl)}>Visit website <ArrowUpRight /></a>}
            </div>
          </div>)}
        </section>
      )}
      {!!gallery.length && <section><h2>Gallery</h2><div className="sig-photos">{gallery.map((src,i) =>
        <a key={i} href={src} target="_blank" rel="noreferrer"><img loading="lazy" src={src} alt={'Gallery photo ' + (i+1)} /></a>)}</div></section>}
      {video && <section><iframe title="Profile video" src={video} loading="lazy" allowFullScreen /></section>}
      {brochures.map((b,i) => web(b.fileUrl) && <section key={i}><a href={web(b.fileUrl)}><Download />{b.title} · PDF</a></section>)}
      {(hours || businessHours.length || branches.length || gst) ?
        <section><h2>Business information</h2><p>{hours}</p>
          {businessHours.map(day => <p key={day.day}>{day.day} · {day.closed ? 'Closed' : day.open + ' – ' + day.close}</p>)}
          {branches.map((b,i) => <a key={i} href={maps(b.address || b.city || b.name)}>{b.name} · Directions ↗</a>)}
          {gst && <p>GSTIN · {gst}</p>}
        </section> : null}
      <SignatureProfileTools profile={p} link={link} showPayment={!boundFields.includes('upiQrUrl') && (!nativePayment || !isValidUpiId(upiId))} />
    </div>
  </article>;
}


export function SignatureProfileTools({ profile, link, showPayment = true }: {
  profile: ProfileRenderData;
  link: string;
  showPayment?: boolean;
}) {
  const extra = (profile.customFields?.signature || {}) as SignatureData;
  const [shareOpen, setShareOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Fallback ignored
    }
  };
  const handleDownloadQr = async () => {
    try {
      const qr = QRCode.create(link + '?via=qr', { errorCorrectionLevel: 'H' });
      const { size, data } = qr.modules;
      const outSize = 640;
      const pad = 48;
      const cell = (outSize - pad * 2) / size;
      const centerStart = Math.floor(size * 0.36);
      const centerEnd = Math.ceil(size * 0.64);

      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      };

      // Rounded dark background card
      ctx.fillStyle = '#0B0D12';
      drawRoundRect(0, 0, outSize, outSize, 40);
      ctx.fill();

      const isFinder = (r: number, c: number) =>
        (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
      const isCenter = (r: number, c: number) =>
        r >= centerStart && r < centerEnd && c >= centerStart && c < centerEnd;

      // Rounded white data dots
      ctx.fillStyle = '#FFFFFF';
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (isFinder(r, c) || isCenter(r, c) || !data[r * size + c]) continue;
          const x = pad + c * cell + cell * 0.08;
          const y = pad + r * cell + cell * 0.08;
          const s = cell * 0.84;
          drawRoundRect(x, y, s, s, cell * 0.34);
          ctx.fill();
        }
      }

      // Rounded corner finder eyes
      const drawFinder = (col: number, row: number) => {
        const x = pad + col * cell;
        const y = pad + row * cell;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = cell * 0.95;
        drawRoundRect(x + cell * 0.25, y + cell * 0.25, cell * 6.5, cell * 6.5, cell * 1.6);
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        drawRoundRect(x + cell * 1.9, y + cell * 1.9, cell * 3.2, cell * 3.2, cell * 0.85);
        ctx.fill();
      };
      drawFinder(0, 0);
      drawFinder(size - 7, 0);
      drawFinder(0, size - 7);

      // Centered white rounded badge
      const badgeSize = (centerEnd - centerStart) * cell * 0.82;
      const bx = (outSize - badgeSize) / 2;
      const by = (outSize - badgeSize) / 2;
      ctx.fillStyle = '#FFFFFF';
      drawRoundRect(bx, by, badgeSize, badgeSize, 22);
      ctx.fill();

      // Draw Taptch logo inside center badge
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const innerPad = badgeSize * 0.16;
          ctx.drawImage(img, bx + innerPad, by + innerPad, badgeSize - innerPad * 2, badgeSize - innerPad * 2);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = '/assets/brand/taptch-logo-black.png';
      });

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${profile.slug || 'profile'}-qr.png`;
      a.click();
    } catch {
      // Ignore QR generation error
    }
  };
  const live = !profile.isDemo && !profile.isEmbedded && Boolean(profile.slug);
  const whatsapp = (profile.whatsapp || profile.company?.whatsapp || '').replace(/\D/g, '');
  const { upiId: upi, upiQrDataUrl: qr, upiPayeeName: payee } = resolveProfileUpi(profile);
  const payment = isValidUpiId(upi)
    ? 'upi://pay?pa=' + encodeURIComponent(upi) + '&pn=' + encodeURIComponent(payee) + '&cu=INR' : '';
  const endpoint = (import.meta.env.VITE_API_URL || '').replace(/\/(api\/?)?$/, '')
    + '/api/v1/public/visiting-card/' + encodeURIComponent(profile.slug);

  return <>
    {whatsapp && extra.bankRequest && (
      <section>
        <a href={'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent('Please share your bank account and IFSC details for a transfer.')}>Request bank details ↗</a>
      </section>
    )}
    {extra.bank && <TransferViewer key={extra.bank.data} locked={extra.bank} />}
    {showPayment && (payment || qr) && (
      <section>
        <h2>UPI payment</h2>
        {upi && <p>{payee} · {upi}</p>}
        {qr ? <img className="sig-qr" src={qr} alt="Scan to pay by UPI" /> : <Code key={payment} value={payment} label="Scan to pay by UPI" />}
        {payment && <a href={payment}>Open UPI app ↗</a>}
      </section>
    )}
    <section className="sig-share">
      <div className="flex w-full items-center justify-between gap-2">
        <button
          type="button"
          data-action="share"
          onClick={() => setShareOpen((open) => !open)}
          aria-expanded={shareOpen}
          className="inline-flex cursor-pointer items-center gap-2 font-medium text-left"
        >
          <Share2 aria-hidden="true" className="h-4 w-4" />
          <span>Share this profile</span>
        </button>
        <button
          type="button"
          data-action="qr"
          onClick={() => setQrOpen((open) => !open)}
          aria-expanded={qrOpen}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium opacity-75 hover:opacity-100 transition-opacity"
        >
          <QrCode aria-hidden="true" className="h-3.5 w-3.5" />
          <span>{qrOpen ? 'Hide QR' : 'Show QR'}</span>
        </button>
      </div>
      {shareOpen && <>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-current/15 px-3 py-2">
          <a href={link} className="min-w-0 truncate text-xs font-medium">{link}</a>
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-medium hover:opacity-80 transition-opacity"
          >
            {copiedLink ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copiedLink ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
        <div className="sig-links">
          <a href={'sms:?body=' + encodeURIComponent(link)}>SMS</a>
          <a href={'mailto:?body=' + encodeURIComponent(link)}>Email</a>
        </div>
      </>}
      {qrOpen && (
        <div className="flex flex-col items-center gap-3 pt-1">
          <Code
            value={link + '?via=qr'}
            label="Profile QR code"
            logoUrl="/assets/brand/taptch-logo-black.png"
          />
          <button
            type="button"
            onClick={handleDownloadQr}
            className="inline-flex items-center gap-2 rounded-full border border-current/20 px-4 py-2 text-xs font-medium cursor-pointer hover:opacity-80 transition-opacity"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download QR Code</span>
          </button>
        </div>
      )}
      {live && <a data-action="pdf" href={endpoint + '/pdf'}><Download />Download visiting card PDF</a>}
    </section>
  </>;
}
