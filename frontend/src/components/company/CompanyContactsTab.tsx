import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  Trash2,
  Phone,
  Users,
  Building2,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { ImageUploadField } from '../builder/ImageUploadField';

export interface CompanyContactDraft {
  id?: string;
  type: 'department' | 'general';
  label: string;
  phone: string;
  email?: string | null;
  isWhatsapp: boolean;
  isPublic: boolean;
}

export interface CompanyPersonDraft {
  id?: string;
  position: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  photoUrl?: string | null;
  isPublic: boolean;
}

const QUICK_DEPARTMENT_LABELS = [
  'Sales',
  'Support',
  'Accounts',
  'HR',
  'Consultant',
  'Website Team',
  'Customer Care',
];

const INPUT_CLASS =
  'min-h-[44px] bg-white rounded-xl px-3.5 text-[15px] text-[#202C3F] placeholder:text-[#94A3B8] border border-[#CBD5E1] hover:border-[#94A3B8] focus:border-[#202C3F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202C3F]/10 transition-colors';

interface CompanyContactsTabProps {
  mainPhone: string;
  setMainPhone: (v: string) => void;
  secondaryPhone: string;
  setSecondaryPhone: (v: string) => void;
  whatsapp: string;
  setWhatsapp: (v: string) => void;
  generalEmail: string;
  setGeneralEmail: (v: string) => void;
  additionalEmails: string[];
  setAdditionalEmails: (v: string[]) => void;
  website: string;
  setWebsite: (v: string) => void;
  contacts: CompanyContactDraft[];
  setContacts: (v: CompanyContactDraft[]) => void;
  people: CompanyPersonDraft[];
  setPeople: (v: CompanyPersonDraft[]) => void;
  onDirty: () => void;
  fieldErrors?: Record<string, string | undefined>;
}

export const CompanyContactsTab: React.FC<CompanyContactsTabProps> = ({
  mainPhone,
  setMainPhone,
  secondaryPhone,
  setSecondaryPhone,
  whatsapp,
  setWhatsapp,
  generalEmail,
  setGeneralEmail,
  additionalEmails,
  setAdditionalEmails,
  website,
  setWebsite,
  contacts,
  setContacts,
  people,
  setPeople,
  onDirty,
  fieldErrors = {},
}) => {
  const [confirmDeleteContactIdx, setConfirmDeleteContactIdx] = useState<number | null>(null);
  const [confirmDeletePersonIdx, setConfirmDeletePersonIdx] = useState<number | null>(null);

  const addDepartmentRow = (presetLabel = '') => {
    if (contacts.length >= 50) return;
    setContacts([
      ...contacts,
      {
        type: 'department',
        label: presetLabel,
        phone: '+91 ',
        email: '',
        isWhatsapp: false,
        isPublic: true,
      },
    ]);
    onDirty();
  };

  const updateContact = (idx: number, patch: Partial<CompanyContactDraft>) => {
    setContacts(contacts.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
    onDirty();
  };

  const moveContact = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= contacts.length) return;
    const next = [...contacts];
    [next[idx], next[target]] = [next[target], next[idx]];
    setContacts(next);
    onDirty();
  };

  const addPersonRow = () => {
    if (people.length >= 50) return;
    setPeople([
      ...people,
      {
        position: '',
        name: '',
        phone: '+91 ',
        email: '',
        photoUrl: '',
        isPublic: true,
      },
    ]);
    onDirty();
  };

  const updatePerson = (idx: number, patch: Partial<CompanyPersonDraft>) => {
    setPeople(people.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
    onDirty();
  };

  const movePerson = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= people.length) return;
    const next = [...people];
    [next[idx], next[target]] = [next[target], next[idx]];
    setPeople(next);
    onDirty();
  };

  return (
    <div className="space-y-8">
      {/* C) General Company Contacts */}
      <section className="space-y-4 pb-8 border-b border-[#e4e4e7]">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#0B0B0C]" />
          <h2 className="text-[16px] font-semibold text-[#0B0B0C]">General Company Contacts</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="cc-main-phone" className="text-[13px] font-medium">
              Primary Phone
            </Label>
            <Input
              id="cc-main-phone"
              value={mainPhone}
              onChange={(e) => {
                setMainPhone(e.target.value);
                onDirty();
              }}
              placeholder="+91 98765 43210"
              className={INPUT_CLASS}
            />
            {fieldErrors.mainPhone && (
              <p className="text-[12px] text-[#DC2626]">{fieldErrors.mainPhone}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cc-secondary-phone" className="text-[13px] font-medium">
              Secondary Phone
            </Label>
            <Input
              id="cc-secondary-phone"
              value={secondaryPhone}
              onChange={(e) => {
                setSecondaryPhone(e.target.value);
                onDirty();
              }}
              placeholder="+91 98765 00000"
              className={INPUT_CLASS}
            />
            {fieldErrors.secondaryPhone && (
              <p className="text-[12px] text-[#DC2626]">{fieldErrors.secondaryPhone}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cc-whatsapp" className="text-[13px] font-medium">
              WhatsApp Number
            </Label>
            <Input
              id="cc-whatsapp"
              value={whatsapp}
              onChange={(e) => {
                setWhatsapp(e.target.value);
                onDirty();
              }}
              placeholder="+91 98765 43210"
              className={INPUT_CLASS}
            />
            {fieldErrors.whatsapp && (
              <p className="text-[12px] text-[#DC2626]">{fieldErrors.whatsapp}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cc-website" className="text-[13px] font-medium">
              Website
            </Label>
            <Input
              id="cc-website"
              value={website}
              onChange={(e) => {
                setWebsite(e.target.value);
                onDirty();
              }}
              placeholder="https://company.com"
              className={INPUT_CLASS}
            />
            {fieldErrors.website && (
              <p className="text-[12px] text-[#DC2626]">{fieldErrors.website}</p>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="cc-general-email" className="text-[13px] font-medium">
              Primary Email
            </Label>
            <Input
              id="cc-general-email"
              type="email"
              value={generalEmail}
              onChange={(e) => {
                setGeneralEmail(e.target.value);
                onDirty();
              }}
              placeholder="hello@company.com"
              className={INPUT_CLASS}
            />
            {fieldErrors.generalEmail && (
              <p className="text-[12px] text-[#DC2626]">{fieldErrors.generalEmail}</p>
            )}
          </div>
        </div>

        {/* Dynamic Additional Emails */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <Label className="text-[13px] font-medium">Additional Emails ({additionalEmails.length}/10)</Label>
            {additionalEmails.length < 10 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setAdditionalEmails([...additionalEmails, '']);
                  onDirty();
                }}
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Email
              </Button>
            )}
          </div>
          {additionalEmails.map((em, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <Input
                type="email"
                value={em}
                onChange={(e) => {
                  setAdditionalEmails(
                    additionalEmails.map((item, i) => (i === idx ? e.target.value : item)),
                  );
                  onDirty();
                }}
                placeholder="support@company.com"
                className={INPUT_CLASS}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => {
                  setAdditionalEmails(additionalEmails.filter((_, i) => i !== idx));
                  onDirty();
                }}
                aria-label="Remove email"
              >
                <Trash2 className="w-4 h-4 text-[#DC2626]" />
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* A) Department / Division Contacts */}
      <section className="space-y-4 pb-8 border-b border-[#e4e4e7]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#0B0B0C]" />
              <h2 className="text-[16px] font-semibold text-[#0B0B0C]">
                Department &amp; Division Contacts ({contacts.length}/50)
              </h2>
            </div>
            <p className="text-[13px] text-[#5A5D65] mt-0.5">
              Each number is saved to phones under its exact label when visitors tap Save Contact.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => addDepartmentRow('')}
            disabled={contacts.length >= 50}
            className="min-h-[40px] shrink-0"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Add department
          </Button>
        </div>

        {/* Quick-add department chips */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-[#5A5D65] mr-1">Quick add:</span>
          {QUICK_DEPARTMENT_LABELS.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => addDepartmentRow(label)}
              disabled={contacts.length >= 50}
              className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-[#f3f3f5] hover:bg-[#e7e8e9] text-[#0B0B0C] transition-colors cursor-pointer"
            >
              + {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => addDepartmentRow('')}
            disabled={contacts.length >= 50}
            className="px-3 py-1.5 rounded-full text-[12px] font-medium border border-dashed border-[#94A3B8] hover:border-[#0B0B0C] text-[#0B0B0C] transition-colors cursor-pointer"
          >
            + Custom label
          </button>
        </div>

        {contacts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center text-[13px] text-[#5A5D65]">
            No department contacts added yet. Use the quick-add chips or &ldquo;+ Add department&rdquo; above.
          </div>
        ) : (
          <div className="space-y-3">
            {contacts.map((contact, idx) => (
              <div
                key={contact.id || `dept-${idx}`}
                className="rounded-xl border border-[#e4e4e7] bg-white p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-[12px] font-medium">Department Label *</Label>
                    <Input
                      value={contact.label}
                      maxLength={60}
                      onChange={(e) => updateContact(idx, { label: e.target.value })}
                      placeholder="e.g. Consultant, Website Team"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[12px] font-medium">Phone Number *</Label>
                    <Input
                      value={contact.phone}
                      onChange={(e) => updateContact(idx, { phone: e.target.value })}
                      placeholder="+91 45678 56789"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[12px] font-medium">Department Email (optional)</Label>
                    <Input
                      type="email"
                      value={contact.email || ''}
                      onChange={(e) => updateContact(idx, { email: e.target.value })}
                      placeholder="sales@company.com"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-[13px] text-[#0B0B0C] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={contact.isWhatsapp}
                        onChange={(e) => updateContact(idx, { isWhatsapp: e.target.checked })}
                        className="rounded border-[#CBD5E1]"
                      />
                      <span>WhatsApp available</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-[13px] text-[#0B0B0C] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={contact.isPublic}
                        onChange={(e) => updateContact(idx, { isPublic: e.target.checked })}
                        className="rounded border-[#CBD5E1]"
                      />
                      <span>Show on public profile</span>
                    </label>
                    {contact.label.trim() && (
                      <button
                        type="button"
                        onClick={() => addDepartmentRow(contact.label)}
                        className="text-[12px] font-medium text-[#202C3F] hover:underline cursor-pointer"
                      >
                        + Add another number
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => moveContact(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => moveContact(idx, 1)}
                      disabled={idx === contacts.length - 1}
                      aria-label="Move down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </Button>
                    {confirmDeleteContactIdx === idx ? (
                      <div className="flex items-center gap-1.5 ml-1">
                        <button
                          type="button"
                          onClick={() => {
                            setContacts(contacts.filter((_, i) => i !== idx));
                            setConfirmDeleteContactIdx(null);
                            onDirty();
                          }}
                          className="px-2.5 py-1 rounded-md bg-[#DC2626] text-white text-[12px] font-medium cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteContactIdx(null)}
                          className="px-2 py-1 rounded-md bg-[#f3f3f5] text-[12px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setConfirmDeleteContactIdx(idx)}
                        aria-label="Delete department contact"
                      >
                        <Trash2 className="w-4 h-4 text-[#DC2626]" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* B) Key People / Positions */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0B0B0C]" />
              <h2 className="text-[16px] font-semibold text-[#0B0B0C]">
                Key People &amp; Positions ({people.length}/50)
              </h2>
            </div>
            <p className="text-[13px] text-[#5A5D65] mt-0.5">
              Leadership and key contacts (saved as &ldquo;Position - Name&rdquo; in the company vCard).
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={addPersonRow}
            disabled={people.length >= 50}
            className="min-h-[40px] shrink-0"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Add person
          </Button>
        </div>

        {people.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center text-[13px] text-[#5A5D65]">
            No key people added yet. Click &ldquo;+ Add person&rdquo; to add CEO, MD, Director, or Managers.
          </div>
        ) : (
          <div className="space-y-3">
            {people.map((person, idx) => (
              <div
                key={person.id || `person-${idx}`}
                className="rounded-xl border border-[#e4e4e7] bg-white p-4 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <Label className="text-[12px] font-medium">Position / Designation *</Label>
                    <Input
                      value={person.position}
                      maxLength={80}
                      onChange={(e) => updatePerson(idx, { position: e.target.value })}
                      placeholder="e.g. CEO, MD, Founder"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[12px] font-medium">Person Name *</Label>
                    <Input
                      value={person.name}
                      maxLength={128}
                      onChange={(e) => updatePerson(idx, { name: e.target.value })}
                      placeholder="Full name"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[12px] font-medium">Phone (optional)</Label>
                    <Input
                      value={person.phone || ''}
                      onChange={(e) => updatePerson(idx, { phone: e.target.value })}
                      placeholder="+91 98765 43210"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[12px] font-medium">Email (optional)</Label>
                    <Input
                      type="email"
                      value={person.email || ''}
                      onChange={(e) => updatePerson(idx, { email: e.target.value })}
                      placeholder="ceo@company.com"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <div className="flex items-center gap-4">
                    <ImageUploadField
                      label="Photo"
                      value={person.photoUrl || ''}
                      onChange={(url) => updatePerson(idx, { photoUrl: url })}
                      category="avatar"
                      compact
                    />
                    <label className="inline-flex items-center gap-2 text-[13px] text-[#0B0B0C] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={person.isPublic}
                        onChange={(e) => updatePerson(idx, { isPublic: e.target.checked })}
                        className="rounded border-[#CBD5E1]"
                      />
                      <span>Show on public profile</span>
                    </label>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => movePerson(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => movePerson(idx, 1)}
                      disabled={idx === people.length - 1}
                      aria-label="Move down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </Button>
                    {confirmDeletePersonIdx === idx ? (
                      <div className="flex items-center gap-1.5 ml-1">
                        <button
                          type="button"
                          onClick={() => {
                            setPeople(people.filter((_, i) => i !== idx));
                            setConfirmDeletePersonIdx(null);
                            onDirty();
                          }}
                          className="px-2.5 py-1 rounded-md bg-[#DC2626] text-white text-[12px] font-medium cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePersonIdx(null)}
                          className="px-2 py-1 rounded-md bg-[#f3f3f5] text-[12px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setConfirmDeletePersonIdx(idx)}
                        aria-label="Delete person"
                      >
                        <Trash2 className="w-4 h-4 text-[#DC2626]" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
