import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ApiClient } from '../../services/api';
import { STANDARD_TEMPLATES } from '../../modules/templates/constants';
import { CarouselProgressBar, useMobileCarousel } from './MobileCarouselPrimitives';

type FilterTab = 'All' | 'Professional' | 'Creative' | 'Personal';

interface LandingTemplateItem {
  id: string;
  name: string;
  categoryLabel: Exclude<FilterTab, 'All'>;
  dark: boolean;
  bgColor: string;
  textColor: string;
  description: string;
}

function mapCategory(rawCategory?: string, templateType?: string): Exclude<FilterTab, 'All'> {
  const c = (rawCategory || '').toLowerCase();
  if (c === 'creative' || c === 'design') return 'Creative';
  if (c === 'personal' || c === 'minimal') return 'Personal';
  if (templateType === 'BUSINESS' || c === 'corporate' || c === 'business' || c === 'luxury') {
    return 'Professional';
  }
  return 'Personal';
}

export function Templates() {
  const [filter, setFilter] = useState<FilterTab>('All');
  const dragState = useRef({ active: false, startX: 0, scrollLeft: 0 });

  const { data: serverTemplates = [] } = useQuery<any[]>({
    queryKey: ['public', 'landing-templates'],
    queryFn: () => ApiClient.get<any[]>('/api/v1/templates'),
    staleTime: 60_000,
    retry: 1,
  });

  const templates = useMemo<LandingTemplateItem[]>(() => {
    const merged = STANDARD_TEMPLATES.map((st) => {
      const srv = Array.isArray(serverTemplates)
        ? serverTemplates.find((s) => s.id === st.id || s.slug === st.slug)
        : undefined;
      return { ...st, ...(srv || {}) };
    });

    if (Array.isArray(serverTemplates)) {
      for (const srv of serverTemplates) {
        if (!merged.some((m) => m.id === srv.id || m.slug === srv.slug)) {
          merged.push(srv);
        }
      }
    }

    return merged.map((t: any) => {
      const bg = t.defaultColors?.background || '#0d0d0d';
      const isDark =
        bg.toLowerCase().startsWith('#0') ||
        bg.toLowerCase().startsWith('#1') ||
        bg.toLowerCase().startsWith('#2');
      return {
        id: t.id || t.slug,
        name: t.name,
        categoryLabel: mapCategory(t.category, t.templateType),
        dark: isDark,
        bgColor: bg,
        textColor: t.defaultColors?.text || (isDark ? '#ffffff' : '#0c0c0d'),
        description: t.description || '',
      };
    });
  }, [serverTemplates]);

  const filtered = useMemo(
    () => (filter === 'All' ? templates : templates.filter((t) => t.categoryLabel === filter)),
    [filter, templates],
  );

  const {
    sectionRef,
    trackRef,
    itemRefs,
    activeIndex,
    progress,
    canPrev,
    canNext,
    showSwipeHint,
    syncFromScroll,
    scrollToIndex,
    handleKeyDown,
  } = useMobileCarousel(filtered.length);

  const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el) return;
    dragState.current = { active: true, startX: e.pageX - el.offsetLeft, scrollLeft: el.scrollLeft };
  };

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el || !dragState.current.active) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    el.scrollLeft = dragState.current.scrollLeft - (x - dragState.current.startX);
  };

  const stopDrag = () => {
    dragState.current.active = false;
  };

  return (
          <section
            ref={sectionRef}
            id="templates"
            className="w-full bg-[#f3f4f5] py-16 lg:py-28 px-0 md:px-20"
          >
            <div className="max-w-[1440px] mx-auto">
              <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 lg:mb-14 gap-6 px-5 md:px-0">
                <div>
                  <h2 className="font-display-hero text-[36px] leading-[42px] lg:text-[56px] lg:leading-[64px] tracking-[-0.03em] mb-2 font-normal">
                    Pick the face people{' '}
                    <span className="font-editorial-accent italic font-normal">meet first.</span>
                  </h2>
                  <p className="text-base text-[#5f5e61]">
                    {templates.length} {templates.length === 1 ? 'template' : 'templates'}, and more coming.
                  </p>
                </div>

                {/* Filter Links (Active Underline, No Pills) */}
                <div className="flex items-center gap-6 sm:gap-8 text-base overflow-x-auto scrollbar-none">
                  {(['All', 'Professional', 'Creative', 'Personal'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setFilter(tab)}
                      className={`pb-1 transition-colors whitespace-nowrap ${filter === tab
                          ? 'border-b-2 border-black font-medium text-black'
                          : 'text-[#5f5e61] hover:text-black'
                        }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {/* Horizontal Drag/Swipe Phones List with Peek + Edge Fades */}
              <div className="relative">
                {canPrev && (
                  <div
                    aria-hidden="true"
                    className="md:hidden pointer-events-none absolute left-0 top-0 bottom-0 w-12 z-20 bg-gradient-to-r from-[#f3f4f5] to-transparent"
                  />
                )}
                {canNext && (
                  <div
                    aria-hidden="true"
                    className="md:hidden pointer-events-none absolute right-0 top-0 bottom-0 w-12 z-20 bg-gradient-to-l from-[#f3f4f5] to-transparent"
                  />
                )}

                <div
                  ref={trackRef}
                  role="region"
                  aria-label="Profile templates"
                  tabIndex={0}
                  onScroll={syncFromScroll}
                  onKeyDown={handleKeyDown}
                  onMouseDown={onMouseDown}
                  onMouseMove={onMouseMove}
                  onMouseUp={stopDrag}
                  onMouseLeave={stopDrag}
                  className="flex gap-4 md:gap-8 overflow-x-auto pb-4 pt-2 pl-[20px] pr-[20px] md:px-0 lp-carousel-track scrollbar-none snap-x snap-mandatory cursor-grab active:cursor-grabbing focus:outline-none"
                >
                  {filtered.length === 0 ? (
                    <p className="text-sm text-[#5f5e61] py-12">
                      No templates in this category yet. Switch to All to browse every published look.
                    </p>
                  ) : (
              filtered.map((tpl, idx) => {
                const isActive = activeIndex === idx;
                              return (
                              <Link
                                key={tpl.id}
                                ref={(el) => {
                                  itemRefs.current[idx] = el;
                                }}
                                role="group"
                                aria-label={`Template ${idx + 1} of ${filtered.length}`}
                                to={`/templates/${encodeURIComponent(tpl.id)}`}
                                className={`flex-shrink-0 w-[80vw] max-w-[260px] md:w-[240px] snap-start group transition-[opacity,transform] duration-150 ${isActive ? 'opacity-100 scale-100' : 'opacity-55 scale-[0.97] md:opacity-100 md:scale-100'
                                  }`}
                              >
                                <div className="w-full h-[420px] md:h-[440px] bg-black rounded-[36px] p-2.5 shadow-xl mb-4 transition-transform duration-300 group-hover:-translate-y-1">
                                  <div
                                    className="w-full h-full rounded-[28px] p-4 flex flex-col justify-between"
                                    style={{ backgroundColor: tpl.bgColor, color: tpl.textColor }}
                                  >
                                    <div>
                                      <div
                                        className={`w-10 h-10 rounded-full mb-3 ${tpl.dark ? 'bg-neutral-800' : 'bg-neutral-200'
                                          }`}
                                          />
                          <div className="text-xs font-semibold">{tpl.name}</div>
                          <div className="text-[10px] opacity-65 mt-0.5">{tpl.categoryLabel}</div>
                        </div>
                                    <div className="space-y-1.5">
                                      <div
                                        className={`h-6 rounded-md ${tpl.dark ? 'bg-neutral-900' : 'bg-neutral-100'
                                          }`}
                                          />
                                          <div
                                            className={`h-6 rounded-md ${tpl.dark ? 'bg-neutral-900' : 'bg-neutral-100'
                                              }`}
                                          />
                        </div>
                                  </div>
                                </div>
                          <div className="font-medium text-sm text-[#191c1d]">{tpl.name}</div>
                          <div className="text-xs text-[#5f5e61]">{tpl.categoryLabel}</div>
                      </Link>
                    );
              })
            )}
                </div>
              </div>

              {/* Mobile Progress Bar + Counter + Arrows + Swipe Hint */}
              <CarouselProgressBar
                count={filtered.length}
                activeIndex={activeIndex}
                progress={progress}
                canPrev={canPrev}
                canNext={canNext}
                showSwipeHint={showSwipeHint}
                onPrev={() => scrollToIndex(activeIndex - 1)}
                onNext={() => scrollToIndex(activeIndex + 1)}
                prevLabel="Previous template"
                nextLabel="Next template"
                className="md:hidden"
              />

              <div className="mt-8 text-right px-5 md:px-0">
                <Link
                  to="/templates"
                  className="inline-flex items-center text-base text-[#191c1d] hover:text-[#5f5e61] gap-2"
                >
                  <span>See every template</span>
                  <span className="font-editorial-accent italic text-xl">&rarr;</span>
                </Link>
              </div>
        </div>
    </section>
  );
}
