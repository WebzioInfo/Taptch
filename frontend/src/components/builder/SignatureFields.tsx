import { TransferEditor, type LockedDetails } from '../TransferDetails';
import { ImageUploadField } from './ImageUploadField';

const fields = {
  phones: 'Additional phone numbers with country code',
  emails: 'Additional email addresses',
  websites: 'Additional website links',
  brochures: 'PDF brochure links',
  hours: 'Business hours and breaks',
  message: 'Default WhatsApp enquiry',
  booking: 'Appointment booking link',
  reviews: 'Google review link',
  video: 'YouTube video link',
  gst: 'GSTIN',
};
type Field = keyof typeof fields;
export type SignatureData = Partial<Record<Field, string>> & {
  font?: 'serif' | 'sans'; gallery?: string[]; bankRequest?: boolean; bank?: LockedDetails;
};

export function SignatureFields({ value, change }: {
  value: SignatureData; change: (data: SignatureData) => void;
}) {
  const gallery = value.gallery || [];
  return <details className="rounded-2xl border border-slate-200 bg-white p-5">
    <summary className="cursor-pointer font-medium">Contact, media and booking options</summary>
    <p className="mt-3 text-sm">Published fields are public. Use one entry per line for lists and full https:// links. Never enter bank credentials.</p>
    <div className="grid gap-4 mt-4">
      <TransferEditor locked={value.bank} change={bank => change({ ...value, bank })} />
      <label>Type style
        <select className="block border rounded-lg p-2" value={value.font || ''} onChange={e => change({ ...value, font: (e.target.value || undefined) as SignatureData['font'] })}>
          <option value="">Template default</option><option value="serif">Serif</option><option value="sans">Sans serif</option>
        </select>
      </label>
      {(Object.keys(fields) as Field[]).map(key => <label key={key} className="text-sm font-medium">{fields[key]}
        <textarea className="mt-1 w-full border rounded-lg p-3 font-normal" rows={['gst','reviews','booking','video'].includes(key) ? 1 : 2}
          maxLength={key === 'gst' ? 15 : 500} value={value[key] || ''} onChange={e => change({ ...value, [key]: e.target.value })} />
      </label>)}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!value.bankRequest} onChange={e => change({ ...value, bankRequest: e.target.checked })} />
        Allow bank detail requests through WhatsApp</label>
      <h3>Photo gallery</h3>
      {Array.from({ length: Math.min(gallery.length + 1, 12) }, (_, i) =>
        <ImageUploadField key={i} label={'Photo ' + (i + 1)} value={gallery[i] || ''} category="product" compact
          onChange={url => {
            const next = [...gallery];
            next[i] = url;
            change({ ...value, gallery: next.filter(Boolean) });
          }} />)}
    </div>
  </details>;
}
