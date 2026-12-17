import offlineExamples from '../modules/templates/offline-examples.json';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpRight, Building2, ChevronDown, Eye, Globe, Mail, Phone, Search, X } from 'lucide-react';
import { ApiClient } from '../services/api';
import { TemplatePreviewModal } from '../components/templates/TemplatePreviewModal';
import type { ProfileRenderData } from '../components/templates/ProfileRenderer';
import { SIGNATURE_TEMPLATES, STANDARD_TEMPLATES, type StandardTemplateDefinition as Template } from '../modules/templates/constants';
import { useSession } from '../lib/auth/client';
import { savePendingPurchaseIntent } from '../hooks/usePurchaseJourney';
import '../styles/templates.css';

type GalleryDesign = Template & { demoProfile?: ProfileRenderData };
const audiences = { ALL: 'All', PERSONAL: 'Personal', COMPANY: 'Company', BUSINESS: 'Staff' };
type Audience = keyof typeof audiences;
const portrait = '/images/stitch/stitch_asset_0.jpg';
const company = {
  name: 'Forma Studio', industry: 'Architecture and interiors',
  tagline: 'Spaces for living and working', address: 'Bengaluru, India',
  about: 'We design homes, workspaces and public spaces across India.',
  generalEmail: 'hello@forma.example', website: 'https://forma.example',
  people: [{ name: 'Arjun Rao', position: 'Design Lead', photoUrl: portrait, isPublic: true }],
};

function exampleFor(t: GalleryDesign): ProfileRenderData {
  if (t.demoProfile) return { ...t.demoProfile, isDemo: true, isEmbedded: true, templateId: t.id };
  const staff = t.templateType === 'BUSINESS';
  const team = t.templateType === 'COMPANY';
  return {
    id: 'demo-' + t.id, slug: team ? 'forma-studio' : 'arjun-rao',
    isDemo: true, isEmbedded: true, templateId: t.id, previewPlanId: 'max',
    profileType: team || staff ? 'business' : 'personal',
    businessProfileType: team ? 'company' : staff ? 'business_person' : undefined,
    displayName: team ? company.name : 'Arjun Rao',
    avatarUrl: team ? undefined : portrait,
    employeeAvatarUrl: staff ? portrait : undefined,
    designation: staff ? 'Design Lead' : undefined,
    headline: team ? company.industry : staff ? 'Design Lead · Forma Studio' : 'Independent photographer',
    bio: team ? company.about : staff ? 'Leading the design team at Forma Studio.' : 'Portraits, architecture and life in Bengaluru.',
    location: 'Bengaluru, India', email: team ? company.generalEmail : 'arjun@example.com',
    phone: '+44 7700 900077', company: team || staff ? company : undefined,
    customFields: { skipIntro: true },
  };
}

// Static samples keep the full profile renderer and its interactive controls out of the grid.
function DesignSample({ template }: { template: Template }) {
  const sample = exampleFor(template);
  const colors = template.defaultColors;
  const style = {
    '--paper': colors.background, '--accent-color': colors.primary,
    '--foreground': colors.text, '--panel': colors.surface,
  } as CSSProperties;
  return (
    <span aria-hidden="true" className={'design-sample ' + template.id} style={style}>
      <span className="sample-sheet">
        <span className="sample-band" />
        {template.templateType === 'COMPANY'
          ? <span className="sample-brand"><Building2 size={30} /></span>
          : sample.avatarUrl ? <img src={sample.avatarUrl} alt="" className="sample-portrait" /> : <span className="sample-brand">{sample.displayName.split(' ').map(part => part[0]).join('')}</span>}
        <span className="sample-copy">
          <strong>{sample.displayName}</strong>
          <span>{sample.headline}</span>
          <span className="sample-icons"><Phone /><Mail /><Globe /></span>
        </span>
      </span>
    </span>
  );
}

function GalleryPreview({ template, close, choose, authenticated }: {
  template: Template; close: () => void; choose: (id: string) => void; authenticated: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    node.showModal();
    return () => {
      node.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <dialog ref={dialog} aria-label={template.name + ' preview'} onCancel={close} className="gallery-preview">
      <TemplatePreviewModal isOpen onClose={close} initialTemplateId={template.id}
        demoProfile={exampleFor(template)} isAuthenticated={authenticated} onSelectTemplate={choose} />
    </dialog>
  );
}

export function TemplatesPage() {
  const navigate = useNavigate();
  const { id: directId } = useParams();
  const { data: session } = useSession();
  const account = session?.user?.accountType?.toLowerCase();
  const [audience, setAudience] = useState<Audience>('ALL');
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState<Template | null>(null);
  const { data, isError, refetch, isFetching } = useQuery({
    queryKey: ['gallery-templates', account || null],
    queryFn: () => ApiClient.get<GalleryDesign[]>(account && account !== 'business'
      ? '/api/v1/templates?accountType=' + encodeURIComponent(account)
      : '/api/v1/templates'),
  });

  const templates = STANDARD_TEMPLATES.flatMap(t => {
    if (account === 'business' ? t.templateType === 'PERSONAL' : account && !t.supportedProfileTypes.some(type => type === account)) return [];
    const remote = data?.find(item => item.id === t.id || item.slug === t.slug);
    if (data && !remote) return [];
    return [{ ...t, demoProfile: remote?.demoProfile ?? (offlineExamples as unknown as Record<string, ProfileRenderData>)[t.id], name: remote?.name || t.name, requiredPlanId: remote?.requiredPlanId ?? t.requiredPlanId }];
  });
  // Show one design for each profile type before the rest of the catalogue.
  const featured = ['personal-lumen', 'company-atlas', 'staff-slate', 'personal-orbit', 'company-grove', 'staff-pulse'];
  const rank = (id: string) => featured.includes(id) ? featured.indexOf(id) : featured.length;
  templates.sort((a, b) => rank(a.id) - rank(b.id));
  const direct = directId ? templates.find(t => t.id === directId) : null;
  const opened = preview || direct;
  const groups = (Object.keys(audiences) as Audience[]).filter(key =>
    key === 'ALL' || templates.some(t => t.templateType === key));
  const active = groups.includes(audience) ? audience : 'ALL';
  const group = templates.filter(t => active === 'ALL' || t.templateType === active);
  const styles = [...new Set(group.map(t => t.category))].sort();
  const style = styles.find(s => s === category) ?? '';
  const term = query.trim().toLowerCase();
  const results = group.filter(t => (!style || t.category === style) &&
    [t.name, t.description, t.category, t.templateType, audiences[t.templateType], ...t.features]
      .join(' ').toLowerCase().includes(term));

  function choose(id: string) {
    setPreview(null);
    const design = SIGNATURE_TEMPLATES.find(t => t.id === id);
    if (session?.user?.id && design) {
      navigate('/builder/new?template=' + encodeURIComponent(id) + (design.templateType === 'COMPANY' ? '&mode=company' : ''));
      return;
    }
    if (session?.user?.id) navigate('/profile-setup?template=' + encodeURIComponent(id));
    else {
      savePendingPurchaseIntent({ selectedProfileTemplateId: id, source: 'templates' });
      navigate('/nfc-cards');
    }
  }

  function reset() {
    setAudience('ALL');
    setCategory('');
    setQuery('');
  }

  return (
    <div className="template-gallery">
      <div className="gallery-wrap">
        <header className="gallery-heading">
          <h1>Profile templates</h1>
          <p>Choose what people see when they tap your card. Preview a design on different screens before you use it.</p>
        </header>
        <div className="gallery-tools">
          {groups.length > 1 && (!account || groups.length > 2) && (
            <div role="group" aria-label="Profile type" className="gallery-tabs">
              {groups.map(key => (
                <button key={key} aria-pressed={active === key} onClick={() => { setAudience(key); setCategory(''); }}>
                  {audiences[key]}
                </button>
              ))}
            </div>
          )}
          <div className="gallery-controls">
            <label className="gallery-search">
              <Search size={18} />
              <input aria-label="Search templates" type="search" value={query}
                placeholder="Search templates" onChange={e => setQuery(e.target.value)} />
            </label>
            <label className="gallery-style">
              <select aria-label="Design style" value={style} onChange={e => setCategory(e.target.value)}>
                <option value="">All styles</option>
                {styles.map(s => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
              </select>
              <ChevronDown size={16} />
            </label>
          </div>
        </div>
        <div className="gallery-summary">
          <span role="status">{results.length} {results.length === 1 ? 'design' : 'designs'}{account ? ' for your account' : ''}</span>
          {(active !== 'ALL' || style || query) && <button onClick={reset}><X size={14} /> Clear filters</button>}
        </div>
        {isError && <div className="mb-6 text-sm" role="alert">Showing built-in designs. Plan availability could not be verified. <button className="underline" disabled={isFetching} onClick={() => refetch()}>Try again</button></div>}
        <div className="gallery-cards">
          {results.map(t => (
            <article key={t.id}>
              <button className="gallery-cover" aria-label={'Preview ' + t.name} onClick={() => setPreview(t)}>
                <DesignSample template={t} />
                <span className="gallery-expand"><ArrowUpRight size={20} /></span>
              </button>
              <div className="gallery-info">
                <div className="gallery-meta">
                  <span>{audiences[t.templateType]}</span>
                  <span>{t.requiredPlanId ? t.requiredPlanId + ' plan' : 'Included'}</span>
                </div>
                <h2>{t.name}</h2>
                <div className="gallery-actions">
                  <button onClick={() => setPreview(t)} aria-label={'Open ' + t.name + ' preview'}><Eye size={16} /> Preview</button>
                  <button onClick={() => choose(t.id)} aria-label={'Use ' + t.name}>Use design <ArrowRight size={16} /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
        {!results.length && <div className="gallery-empty">
          <h2>{templates.length ? 'No designs match your filters' : 'No designs available yet'}</h2>
          {templates.length > 0 && <button onClick={reset}>Show all designs</button>}
        </div>}
        {opened && <GalleryPreview key={opened.id} template={opened} close={() => { setPreview(null); if (directId) navigate('/templates', { replace:true }); }} choose={choose} authenticated={Boolean(session?.user?.id)} />}
      </div>
    </div>
  );
}
