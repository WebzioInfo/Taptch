import { ChevronDown } from 'lucide-react';
import { TransferEditor, type LockedDetails } from '../TransferDetails';
import { ImageUploadField } from './ImageUploadField';

const fields = {
  phones: 'Additional phone numbers',
  emails: 'Additional email addresses',
  websites: 'Additional website links',
  booking: 'Appointment booking link',
  reviews: 'Google review link',
  brochures: 'PDF brochure links',
  video: 'YouTube video link',
  hours: 'Business hours and breaks',
  gst: 'GSTIN',
  message: 'Default WhatsApp message',
};
type Field = keyof typeof fields;
export type SignatureData = Partial<Record<Field, string>> & {
  font?: 'serif' | 'sans'; gallery?: string[]; bankRequest?: boolean; bank?: LockedDetails;
};

const groups = [
  { title: 'Booking, Google reviews and contact links', keys: ['phones', 'emails', 'websites', 'booking', 'reviews'] },
  { title: 'Photo gallery and media', keys: ['video', 'brochures'] },
  { title: 'Business details', keys: ['hours', 'gst'] },
] as const;

const singleLine = new Set<Field>(['booking', 'reviews', 'video', 'gst']);
const inputClass = 'mt-1 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-normal';

export function SignatureFields({ value, change }: {
  value: SignatureData; change: (data: SignatureData) => void;
}) {
  const gallery = value.gallery || [];
  const renderField = (key: Field) => {
    const props = {
      className: inputClass,
      maxLength: key === 'gst' ? 15 : key === 'brochures' ? 6000 : key === 'hours' ? 1000 : 500,
      value: value[key] || '',
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        change({ ...value, [key]: event.target.value }),
    };
    return (
      <label key={key} className="block text-sm font-medium">
        {fields[key]}
        {singleLine.has(key) ? (
          <input {...props} type={key === 'gst' ? 'text' : 'url'} autoCapitalize="off" />
        ) : <textarea {...props} rows={2} />}
      </label>
    );
  };

  return (
    <section aria-labelledby="optional-profile-details" className="grid gap-2">
      <h2 id="optional-profile-details" className="mt-2 text-lg font-semibold">Optional profile details</h2>
      {groups.map(({ title, keys }) => (
        <details key={title} className="group rounded-2xl border border-slate-200 bg-white">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
            {title}
            <ChevronDown aria-hidden="true" className="h-4 w-4 motion-safe:transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid gap-4 border-t border-slate-100 p-4">
            {title !== 'Business details' && <p className="text-xs text-slate-600">Use full https:// links and one entry per line in list fields.</p>}
            {keys.map(renderField)}
            {title === 'Photo gallery and media' && <p className="text-sm text-slate-600">Upload up to 12 images. JPG, PNG, WebP, GIF and AVIF are supported, up to 5 MB each.</p>}
            {title === 'Photo gallery and media' && Array.from({ length: Math.min(gallery.length + 1, 12) }, (_, index) => (
              <ImageUploadField
                key={index}
                label={'Gallery photo ' + (index + 1)}
                value={gallery[index] || ''}
                category="product"
                compact
                onChange={(url) => {
                  const next = [...gallery];
                  next[index] = url;
                  change({ ...value, gallery: next.filter(Boolean) });
                }}
              />
            ))}
          </div>
        </details>
      ))}
      <details className="group rounded-2xl border border-slate-200 bg-white">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
          Style and WhatsApp message
          <ChevronDown aria-hidden="true" className="h-4 w-4 motion-safe:transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid gap-4 border-t border-slate-100 p-4">
          <label className="text-sm font-medium">
            Type style
            <select className={inputClass} value={value.font || ''} onChange={(event) => change({ ...value, font: (event.target.value || undefined) as SignatureData['font'] })}>
              <option value="">Template default</option>
              <option value="serif">Serif</option>
              <option value="sans">Sans serif</option>
            </select>
          </label>
          {renderField('message')}
        </div>
      </details>
      <details className="group rounded-2xl border border-slate-200 bg-white">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
          Payment details
          <ChevronDown aria-hidden="true" className="h-4 w-4 motion-safe:transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid gap-4 border-t border-slate-100 p-4">
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={!!value.bankRequest} onChange={(event) => change({ ...value, bankRequest: event.target.checked })} />
            Allow bank detail requests through WhatsApp
          </label>
          <TransferEditor locked={value.bank} change={(bank) => change({ ...value, bank })} />
        </div>
      </details>
    </section>
  );
}
