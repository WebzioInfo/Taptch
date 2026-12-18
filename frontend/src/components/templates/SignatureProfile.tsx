import { TransferViewer } from '../TransferDetails';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowUpRight, Download, Mail, MessageCircle, Phone, QrCode, Share2, UserPlus } from 'lucide-react';
import type { StandardTemplateDefinition } from '../../modules/templates/constants';
import type { ProfileRenderData } from './ProfileRenderer';
import type { SignatureData } from '../builder/SignatureFields';
import { ApiClient } from '../../services/api';
import './signature.css';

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
export function Code({ value, label }: { value: string; label: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let active = true;
    setSrc('');
    QRCode.toDataURL(value, { width: 320, margin: 4 }).then(data => { if (active) setSrc(data); }).catch(() => {});
    return () => { active = false; };
  }, [value]);
  return src ? <img className="sig-qr" src={src} alt={label} /> : null;
}

export function SignatureProfile({ profile: p, design, onOpenExchange, onDownloadVCard, toolsOnly }: {
  toolsOnly?: boolean;
  profile: ProfileRenderData; design: StandardTemplateDefinition;
  onOpenExchange: (note?: string) => void; onDownloadVCard: () => void;
}) {
  const extra = (p.customFields?.signature || {}) as SignatureData;
  const [message, setMessage] = useState(extra.message || 'Hello, I would like to know more about your work.');
  const [copied, setCopied] = useState('');
  const company = p.company;
  const staff = design.templateType === 'BUSINESS';
  const org = design.templateType === 'COMPANY';
  const live = !p.isDemo && !p.isEmbedded && !!p.slug;
  const link = typeof window === 'undefined' ? '' : window.location.origin + (live ? '/' + encodeURIComponent(p.slug) : '/templates/' + design.id);
  const endpoint = (import.meta.env.VITE_API_URL || '').replace(/\/(api\/?)?$/, '') + '/api/v1/public/visiting-card/' + encodeURIComponent(p.slug);
  const contactEndpoint = org ? endpoint.replace('/visiting-card/', '/company-profile/') : endpoint;
  const showContact = !org || p.visibility?.showDirectCoordinates !== false;
  const phones = [...new Set([p.phone, company?.mainPhone, company?.secondaryPhone, ...lines(extra.phones)].filter(Boolean))];
  const emails = [...new Set([p.email, company?.generalEmail, ...(company?.additionalEmails || []), ...lines(extra.emails)].filter(Boolean))];
  const websites = [...new Set([p.website, company?.website, ...lines(extra.websites)].map(web).filter(Boolean))];
  // Legacy layouts already display primary contact channels and social links.
  const morePhones = toolsOnly ? phones.filter(x => x !== p.phone && x !== company?.mainPhone) : phones;
  const moreEmails = toolsOnly ? emails.filter(x => x !== p.email && x !== company?.generalEmail) : emails;
  const moreSites = toolsOnly ? websites.filter(x => x !== web(p.website) && x !== web(company?.website)) : websites;
  const hasContacts = showContact && (morePhones.length || moreEmails.length || moreSites.length || (!toolsOnly && (p.location || p.address || company?.address)));
  const exchange = live && design.id !== 'cinematic-noir';
  const nativeCatalogue = toolsOnly && (org || staff || design.id === 'dark-premium');
  const nativePayment = toolsOnly && design.id !== 'dark-premium';
  const wa = (p.whatsapp || company?.whatsapp || '').replace(/\D/g, '');
  const whatsapp = (text: string) => 'https://wa.me/' + wa + '?text=' + encodeURIComponent(text);
  const address = p.location || p.address || company?.address;
  const maps = (location: string) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(location);
  const gallery = [...(p.gallery || []).map(g => g.url), ...(Array.isArray(extra.gallery) ? extra.gallery : [])].map(media).filter(Boolean);
  const brochures = [...(p.brochures || []), ...lines(extra.brochures).map((fileUrl,i) => ({ fileUrl, title: 'Brochure ' + (i+1) }))];
  const video = youtube(extra.video);
  const upi = String(p.upiId || p.customFields?.upiId || '').trim();
  const payee = String(p.upiPayeeName || p.customFields?.upiPayeeName || p.displayName);
  const payment = p.showUpi !== false && p.customFields?.showUpi !== false && /^[\w.-]{2,256}@[a-zA-Z]{2,64}$/.test(upi)
    ? 'upi://pay?pa=' + encodeURIComponent(upi) + '&pn=' + encodeURIComponent(payee) + '&cu=INR' : '';
  const [failedAvatar, setFailedAvatar] = useState('');
  const avatar = media(org ? company?.logoUrl || p.avatarUrl : (staff && p.employeeAvatarUrl) || p.avatarUrl);
  const title = org ? company?.name || p.displayName : p.displayName;
  const hours = extra.hours || p.workingHours;
  const source = p.renderSource === 'nfc_redirect' ? 'nfc' :
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('via') === 'qr' ? 'qr' :
    typeof document !== 'undefined' && document.referrer ? 'referral' : 'direct';
  const record = (action: string) => {
    if (live) void ApiClient.post('/api/v1/public/visiting-card/' + encodeURIComponent(p.slug) + '/event', { action, source }).catch(() => {});
  };
  useEffect(() => { record('view'); }, [p.slug, live]);

  return <article data-design={design.id} data-font={extra.font} className={toolsOnly ? "signature sig-tools" : "signature"}
    onClickCapture={e => {
      const target = (e.target as HTMLElement).closest('a,button,summary');
      if (target) record(target.getAttribute('data-action') || 'click');
    }}>
    <div className="sig-wrap">
      {!toolsOnly && <header className="sig-head">
        <div className="sig-banner">{media(p.coverUrl) && <img src={media(p.coverUrl)} alt="" onError={e => { e.currentTarget.hidden = true; }} />}</div>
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
        <span role="status">{copied}</span>
      </header>}
      {!toolsOnly && p.bio && <section><h2>{org ? 'About us' : 'About me'}</h2><p>{p.bio}</p></section>}
      {!!(hasContacts || web(extra.booking) || web(extra.reviews) || exchange || (!toolsOnly && p.socialLinks?.length)) && <section>
        <h2>Get in touch</h2>
        {showContact && morePhones.map(phone => <a key={phone} href={'tel:' + phone!.replace(/[^+0-9]/g,'')} data-action="phone"><Phone />{phone}</a>)}
        {showContact && moreEmails.map(email => <a key={email} href={'mailto:' + email} data-action="email"><Mail />{email}</a>)}
        {showContact && moreSites.map(url => <a key={url} href={url}><ArrowUpRight />{url.replace(/^https?:\/\//,'')}</a>)}
        {!toolsOnly && showContact && address && <a href={maps(address)}><ArrowUpRight />{address} · Directions</a>}
        {web(extra.booking) && <a href={web(extra.booking)}>Book an appointment <ArrowUpRight /></a>}
        {web(extra.reviews) && <a href={web(extra.reviews)}>Leave a Google review <ArrowUpRight /></a>}
        <div className="sig-links">{!toolsOnly && p.socialLinks?.map((item,i) => web(item.url) && <a key={i} href={web(item.url)}>{item.platform} ↗</a>)}</div>
        {exchange && <button onClick={() => onOpenExchange()} data-action="lead">Exchange details <ArrowUpRight /></button>}
      </section>}
      {!toolsOnly && staff && company && <section><h2>{company.name}</h2><p>{company.about || company.tagline}</p></section>}
      {!toolsOnly && org && p.visibility?.showPeople !== false && !!company?.people?.length && <section><h2>Meet our team</h2>
        {company.people.filter(x => x.isPublic !== false).map((person,i) => <div key={i} className="sig-row">
          {media(person.photoUrl) && <img src={media(person.photoUrl)} alt="" />}
          <div><strong>{person.name}</strong><p>{person.position}</p>
            {person.phone && <a href={'tel:' + person.phone}>{person.phone}</a>}
            {person.email && <a href={'mailto:' + person.email}>{person.email}</a>}</div>
        </div>)}
      </section>}
      {!(toolsOnly && org) && p.visibility?.showDepartments !== false && company?.contacts?.filter(c => c.isPublic !== false).map((c,i) => <section key={i}><h2>{c.label}</h2>
        <a href={'tel:' + c.phone}>{c.phone}</a>{c.email && <a href={'mailto:' + c.email}>{c.email}</a>}</section>)}
      {!nativeCatalogue && !!p.catalogue?.length && <section><h2>Products &amp; services</h2>
        {p.catalogue.map(item => <div className="sig-row" key={item.id}>
          {media(item.imageUrl) && <img src={media(item.imageUrl)} alt="" />}
          <div><strong>{item.title}</strong><p>{item.description}</p>
            {item.price && <b>{item.currency || '₹'} {item.price}</b>}
            {web(item.actionUrl) && <a href={web(item.actionUrl)}>{item.actionLabel || 'View details'} ↗</a>}
            {wa && <a data-action="whatsapp" href={whatsapp('Hello, I am interested in ' + item.title + '.')}>Ask on WhatsApp ↗</a>}
          </div>
        </div>)}
      </section>}
      {!!gallery.length && <section><h2>Gallery</h2><div className="sig-photos">{gallery.map((src,i) =>
        <a key={i} href={src} target="_blank" rel="noreferrer"><img loading="lazy" src={src} alt={'Gallery photo ' + (i+1)} /></a>)}</div></section>}
      {video && <section><iframe title="Profile video" src={video} loading="lazy" allowFullScreen /></section>}
      {brochures.map((b,i) => web(b.fileUrl) && <section key={i}><a href={web(b.fileUrl)}><Download />{b.title} · PDF</a></section>)}
      {(hours || company?.businessHours?.length || company?.branches?.length || extra.gst || company?.gstNumber) ?
        <section><h2>Business information</h2><p>{hours}</p>
          {company?.businessHours?.map(day => <p key={day.day}>{day.day} · {day.closed ? 'Closed' : day.open + ' – ' + day.close}</p>)}
          {company?.branches?.map((b,i) => <a key={i} href={maps(b.address || b.city || b.name)}>{b.name} · Directions ↗</a>)}
          {(extra.gst || company?.gstNumber) && <p>GSTIN · {extra.gst || company?.gstNumber}</p>}
        </section> : null}
      {wa && <section><h2>Send an enquiry</h2><textarea aria-label="WhatsApp enquiry" maxLength={700} value={message} onChange={e => setMessage(e.target.value)} />
        <a data-action="whatsapp" href={whatsapp(message)}>Continue in WhatsApp <ArrowUpRight /></a>
        {extra.bankRequest && <a href={whatsapp('Please share your bank account and IFSC details for a transfer.')}>Request bank details ↗</a>}
      </section>}
      {extra.bank && <TransferViewer key={extra.bank.data} locked={extra.bank} />}
      {!nativePayment && payment && <section><h2>UPI payment</h2><p>{payee} · {upi}</p>
        <Code value={payment} label="Scan to pay by UPI" /><a href={payment}>Open UPI app ↗</a></section>}
      <section className="sig-share"><h2><QrCode />Share this profile</h2>
        <Code value={link + '?via=qr'} label="Profile QR code" /><a href={link}>{link}</a>
        <div className="sig-links"><a href={'sms:?body=' + encodeURIComponent(link)}>SMS</a><a href={'mailto:?body=' + encodeURIComponent(link)}>Email</a></div>
      {live && <a data-action="pdf" href={endpoint + '/pdf'}><Download />Download visiting card PDF</a>}</section>
    </div>
  </article>;
}
