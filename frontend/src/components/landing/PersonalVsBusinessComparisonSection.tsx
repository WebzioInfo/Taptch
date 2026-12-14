import { useState } from 'react';

interface ComparisonRow {
  label: string;
  personal: string;
  business: string;
  isMono?: boolean;
}

const COMPARISON_ROWS: readonly ComparisonRow[] = [
  { label: 'For', personal: 'Individuals', business: 'Teams and companies' },
  {
    label: 'Profile',
    personal: 'Title, bio, details',
    business: 'Business description, locations',
  },
  {
    label: 'Create',
    personal: 'Personal profiles',
    business: 'Business profiles and ventures',
  },
  {
    label: 'Share',
    personal: 'Contact and social links',
    business: 'Website, contact, catalogue',
  },
  {
    label: 'NFC card',
    personal: 'Connect to your profile',
    business: 'Connect to your business profile',
  },
  {
    label: 'Link',
    personal: '/p/your-name',
    business: '/b/your-business',
    isMono: true,
  },
] as const;

const FOCUS_ON_LIGHT =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#202C3F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F4F6]';

export function PersonalVsBusinessComparisonSection({
  eyebrow = 'PERSONAL VS BUSINESS',
  withBottomBorder = true,
}: {
  eyebrow?: string;
  withBottomBorder?: boolean;
}) {
  const [comparisonTab, setComparisonTab] = useState<'personal' | 'business'>('personal');

  return (
    <section
      id="personal-vs-business"
      className={`${withBottomBorder ? 'border-b border-[#A4AFC2] ' : ''}bg-[#F3F4F6] py-16 lg:py-24`}
    >
      <div className="mx-auto flex max-w-[1280px] flex-col gap-8 px-6 md:px-8 lg:px-[80px]">
        <div className="flex flex-col gap-4">
          <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#535F74]">
            {eyebrow}
          </span>
          <h2 className="text-[30px] font-medium leading-[34px] tracking-[-0.75px] text-[#202C3F] md:text-[44px] md:leading-[48px] md:tracking-[-1.2px]">
            Personal or business. <span className="text-[#535F74]">Same card.</span>
          </h2>
        </div>

        {/* Mobile & Tablet (< 1024px): Two-segment Personal | Business toggle showing one plain list at a time */}
        <div className="flex flex-col gap-6 lg:hidden">
          <div
            role="tablist"
            aria-label="Profile comparison mode"
            className="grid w-full max-w-[360px] grid-cols-2 rounded-full border border-[#A4AFC2] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={comparisonTab === 'personal'}
              onClick={() => setComparisonTab('personal')}
              className={`min-h-[40px] rounded-full px-4 py-2 text-[14px] font-medium leading-[20px] transition-colors duration-150 ${FOCUS_ON_LIGHT} ${
                comparisonTab === 'personal'
                  ? 'bg-[#202C3F] text-[#F3F4F6]'
                  : 'text-[#535F74] hover:text-[#202C3F]'
              }`}
            >
              Personal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={comparisonTab === 'business'}
              onClick={() => setComparisonTab('business')}
              className={`min-h-[40px] rounded-full px-4 py-2 text-[14px] font-medium leading-[20px] transition-colors duration-150 ${FOCUS_ON_LIGHT} ${
                comparisonTab === 'business'
                  ? 'bg-[#202C3F] text-[#F3F4F6]'
                  : 'text-[#535F74] hover:text-[#202C3F]'
              }`}
            >
              Business
            </button>
          </div>

          <dl className="divide-y divide-[#A4AFC2] border-b border-t border-[#A4AFC2]">
            {COMPARISON_ROWS.map((row) => {
              const value = comparisonTab === 'personal' ? row.personal : row.business;
              return (
                <div key={row.label} className="flex flex-col gap-1 py-4">
                  <dt className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#535F74]">
                    {row.label}
                  </dt>
                  <dd
                    className={
                      row.isMono
                        ? "font-['Geist_Mono',monospace] text-[12px] font-medium leading-[16px] tracking-[1.4px] text-[#202C3F]"
                        : 'text-[15px] font-normal leading-[24px] text-[#202C3F]'
                    }
                  >
                    {value}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>

        {/* Desktop (>= 1024px): Clean Hairline Table */}
        <div className="hidden lg:block">
          <table className="w-full border-collapse border-b border-t border-[#A4AFC2] text-left">
            <thead>
              <tr className="border-b border-[#A4AFC2]">
                <th scope="col" className="w-[20%] py-4 pr-6" />
                <th scope="col" className="w-[40%] px-6 py-4">
                  <span className="text-[20px] font-medium leading-[28px] tracking-[-0.25px] text-[#202C3F]">
                    Personal
                  </span>
                </th>
                <th scope="col" className="w-[40%] py-4 pl-6">
                  <span className="text-[20px] font-medium leading-[28px] tracking-[-0.25px] text-[#202C3F]">
                    Business
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#A4AFC2]">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.label}>
                  <td className="py-4 pr-6">
                    <span className="font-['Geist_Mono',monospace] text-[12px] font-medium uppercase leading-[16px] tracking-[1.4px] text-[#535F74]">
                      {row.label}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={
                        row.isMono
                          ? "font-['Geist_Mono',monospace] text-[12px] font-medium leading-[16px] tracking-[1.4px] text-[#202C3F]"
                          : 'text-[15px] font-normal leading-[24px] text-[#202C3F]'
                      }
                    >
                      {row.personal}
                    </span>
                  </td>
                  <td className="py-4 pl-6">
                    <span
                      className={
                        row.isMono
                          ? "font-['Geist_Mono',monospace] text-[12px] font-medium leading-[16px] tracking-[1.4px] text-[#202C3F]"
                          : 'text-[15px] font-normal leading-[24px] text-[#202C3F]'
                      }
                    >
                      {row.business}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
