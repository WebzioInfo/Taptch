import React, { useContext, useEffect, useState } from 'react';
import { QueryClientContext } from '@tanstack/react-query';
import { Check, Loader2 } from 'lucide-react';
import { setUserAccountType, useSession, type UserSession } from '../../lib/auth/client';
import { brandConfig } from '../../config/brand';

type ModalStatus = 'none' | 'personal' | 'business' | 'saving' | 'error';

export function AccountTypeModal() {
  const queryClient = useContext(QueryClientContext);
  const { data: session, isPending } = useSession();

  const [selected, setSelected] = useState<'personal' | 'business' | null>(null);
  const [status, setStatus] = useState<ModalStatus>('none');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const shouldShow =
    !isPending &&
    Boolean(session?.user) &&
    session?.user?.systemRole === 'user' &&
    (session?.user?.accountType === null || session?.user?.accountType === undefined);

  // Disable Escape key while blocking modal is open
  useEffect(() => {
    if (!shouldShow) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [shouldShow]);

  if (!shouldShow) return null;

  const handleSelect = (choice: 'personal' | 'business') => {
    if (status === 'saving') return;
    setSelected(choice);
    setStatus(choice);
    setErrorMessage(null);
  };

  const handleContinue = async () => {
    if (!selected || status === 'saving') return;
    setStatus('saving');
    setErrorMessage(null);

    try {
      const res = await setUserAccountType(selected);
      if (queryClient) {
        queryClient.setQueryData<UserSession | undefined>(['auth', 'session'], (prev) => {
          if (!prev?.user) return prev;
          return {
            ...prev,
            user: {
              ...prev.user,
              accountType: res.accountType,
            },
          };
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['auth', 'session'] }),
          queryClient.invalidateQueries({ queryKey: ['journey-context'] }),
          queryClient.invalidateQueries({ queryKey: ['profiles'] }),
        ]);
      }
    } catch (err: any) {
      setStatus('error');
      setErrorMessage(err?.message || 'Could not save your selection. Please try again.');
    }
  };

  const isSaving = status === 'saving';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-type-modal-title"
      className="taptch-landing fixed inset-0 z-[100] flex items-end md:items-center justify-center p-0 md:p-6"
    >
      {/* Dimmed, blurred backdrop (non-dismissible) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-[#0c0c0d]/55 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-[760px] bg-[#f3f4f5] text-[#191c1d] rounded-t-[28px] md:rounded-[28px] p-6 sm:p-8 md:p-12 shadow-[0_24px_60px_-12px_rgba(12,12,13,0.25)] max-h-[92vh] overflow-y-auto">
        <div className="flex items-center gap-1.5 text-[13px] text-[#5f5e61] font-medium leading-none">
          <Check className="w-3.5 h-3.5 text-[#1F7A4D] shrink-0" strokeWidth={2.2} />
          <span>Account created</span>
        </div>

        <h2
          id="account-type-modal-title"
          className="text-[28px] sm:text-[36px] font-medium text-[#000000] leading-[1.15] tracking-[-0.02em] mt-2.5 mb-2"
        >
          How will you use{' '}
          <em className="font-editorial-inline italic font-normal">{brandConfig.name}?</em>
        </h2>

        <p className="text-[15px] text-[#5f5e61] leading-[1.5] mb-7">
          Pick one to set up your account. This decides what your dashboard shows first.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5 items-stretch">
          {/* Option A: Personal */}
          <button
            type="button"
            onClick={() => handleSelect('personal')}
            aria-pressed={selected === 'personal'}
            disabled={isSaving}
            className={`rounded-[20px] p-6 sm:p-7 text-left transition-all duration-200 flex flex-col justify-between cursor-pointer ${
              selected === 'personal'
                ? 'bg-[#000000] text-[#f3f4f5] shadow-lg'
                : 'bg-[#eaebed] text-[#191c1d] hover:bg-[#e3e4e7]'
            }`}
          >
            <div>
              <div className="flex items-start justify-between w-full gap-3">
                <div>
                  <span
                    className={`text-[20px] font-semibold tracking-tight block ${
                      selected === 'personal' ? 'text-[#ffffff]' : 'text-[#000000]'
                    }`}
                  >
                    Personal
                  </span>
                  <span
                    className={`text-[13px] ${
                      selected === 'personal' ? 'text-[#c7c6ca]' : 'text-[#5f5e61]'
                    }`}
                  >
                    Just me
                  </span>
                </div>
                {selected === 'personal' && (
                  <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-[#ffffff] shrink-0">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </span>
                )}
              </div>

              <p
                className={`text-[14px] mt-3 mb-4 leading-snug ${
                  selected === 'personal' ? 'text-[#eaebed]' : 'text-[#191c1d]'
                }`}
              >
                For individuals: freelancers, professionals and creators.
              </p>

              <ul
                className={`space-y-2 text-[13px] leading-[1.5] ${
                  selected === 'personal' ? 'text-[#c2c4c9]' : 'text-[#5f5e61]'
                }`}
              >
                <li className="flex items-start gap-2">
                  <span className="inline-block w-1 h-1 rounded-full bg-current mt-2 shrink-0 opacity-60" />
                  <span>1 personal digital profile on the free plan</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="inline-block w-1 h-1 rounded-full bg-current mt-2 shrink-0 opacity-60" />
                  <span>Contact, WhatsApp, UPI and links on one live page</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="inline-block w-1 h-1 rounded-full bg-current mt-2 shrink-0 opacity-60" />
                  <span>Simple setup, ready in minutes</span>
                </li>
              </ul>
            </div>
          </button>

          {/* Option B: Business */}
          <button
            type="button"
            onClick={() => handleSelect('business')}
            aria-pressed={selected === 'business'}
            disabled={isSaving}
            className={`rounded-[20px] p-6 sm:p-7 text-left transition-all duration-200 flex flex-col justify-between cursor-pointer ${
              selected === 'business'
                ? 'bg-[#000000] text-[#f3f4f5] shadow-lg'
                : 'bg-[#eaebed] text-[#191c1d] hover:bg-[#e3e4e7]'
            }`}
          >
            <div>
              <div className="flex items-start justify-between w-full gap-3">
                <div>
                  <span
                    className={`text-[20px] font-semibold tracking-tight block ${
                      selected === 'business' ? 'text-[#ffffff]' : 'text-[#000000]'
                    }`}
                  >
                    Business
                  </span>
                  <span
                    className={`text-[13px] ${
                      selected === 'business' ? 'text-[#c7c6ca]' : 'text-[#5f5e61]'
                    }`}
                  >
                    My team or company
                  </span>
                </div>
                {selected === 'business' && (
                  <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-[#ffffff] shrink-0">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </span>
                )}
              </div>

              <p
                className={`text-[14px] mt-3 mb-4 leading-snug ${
                  selected === 'business' ? 'text-[#eaebed]' : 'text-[#191c1d]'
                }`}
              >
                For brands, studios and teams.
              </p>

              <ul
                className={`space-y-2 text-[13px] leading-[1.5] ${
                  selected === 'business' ? 'text-[#c2c4c9]' : 'text-[#5f5e61]'
                }`}
              >
                <li className="flex items-start gap-2">
                  <span className="inline-block w-1 h-1 rounded-full bg-current mt-2 shrink-0 opacity-60" />
                  <span>Linked business profiles and product catalogue</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="inline-block w-1 h-1 rounded-full bg-current mt-2 shrink-0 opacity-60" />
                  <span>Leads and tap analytics gathered in your dashboard</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="inline-block w-1 h-1 rounded-full bg-current mt-2 shrink-0 opacity-60" />
                  <span>Some business features need a paid plan</span>
                </li>
              </ul>
            </div>
          </button>
        </div>

        <div aria-live="polite">
          {status === 'error' && errorMessage && (
            <p className="mt-4 text-[13px] text-[#ba1a1a]">{errorMessage}</p>
          )}
        </div>

        <button
          type="button"
          onClick={handleContinue}
          disabled={!selected || isSaving}
          className={`relative w-full h-[52px] rounded-full mt-7 font-medium text-[15px] tracking-tight flex items-center justify-center gap-1.5 transition-all duration-200 ${
            !selected && !isSaving
              ? 'bg-[#eaebed] text-[#858384] cursor-not-allowed'
              : 'bg-[#000000] text-[#ffffff] hover:bg-[#1c1b1c] active:scale-[0.99] cursor-pointer'
          }`}
        >
          <span className={isSaving ? 'invisible' : 'inline-flex items-center gap-1.5'}>
            <span>Continue</span>
            <span className="font-editorial-inline text-lg italic font-normal">&rarr;</span>
          </span>
          {isSaving && (
            <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
              <Loader2 className="w-5 h-5 animate-spin" strokeWidth={1.75} />
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
