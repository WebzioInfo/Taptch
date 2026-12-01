import React from 'react';
import { NfcCardArtwork } from '../../components/cards/NfcCardArtwork';
import {
  ALL_VARIANT_THEMES,
  type CardDesign,
  STUDIO_CARD_FONTS,
  buildCardQrUrl,
} from '../../types/cardDesign';

const spaceGroteskFont =
  STUDIO_CARD_FONTS.find((f) => f.id === 'space-grotesk')?.family || STUDIO_CARD_FONTS[0].family;

export function CardArtworkGalleryPage() {
  return (
    <div className="min-h-dvh bg-[#f3f4f5] text-[#191c1d] p-[clamp(16px,4vw,32px)]">
      <div className="max-w-[1440px] mx-auto space-y-12">
        <header className="border-b border-[#e1e3e4] pb-6">
          <p className="text-xs uppercase tracking-[0.14em] text-[#5f5e61] mb-1">
            Dev-Only Reference
          </p>
          <h1 className="text-3xl font-medium tracking-[-0.02em] text-[#000000]">
            NfcCardArtwork — All 6 Variants × Front/Back × Sizes
          </h1>
        </header>

        {ALL_VARIANT_THEMES.map((variant) => {
          const sampleDesign: CardDesign = {
            productId: variant.id.replace(/^var_/, 'prod_'),
            variantId: variant.id,
            material: variant.material,
            surface: variant.surface,
            front: {
              template: 'signature-identity',
              fontFamily: spaceGroteskFont,
              casing: 'title',
              spacing: 'ultra',
              foil: variant.defaultFoil,
              name: 'Alexander Vance-Montgomery',
              title: 'Principal Hardware Architect',
              extra: '+91 98765 43210',
            },
            back: {
              qr: {
                enabled: true,
                data: buildCardQrUrl('Alexander Vance-Montgomery'),
                position: 'center',
                size: 168,
              },
              logo: {
                url: null,
                publicId: null,
                position: 'none',
                scale: 1,
              },
            },
          };

          return (
            <section key={variant.id} className="space-y-6 border-b border-[#e1e3e4] pb-10">
              <h2 className="text-xl font-medium text-[#000000]">{variant.label}</h2>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-2">
                  <span className="text-xs text-[#5f5e61]">Front (lg)</span>
                  <NfcCardArtwork side="front" design={sampleDesign} variant={variant} size="lg" />
                </div>
                <div className="space-y-2">
                  <span className="text-xs text-[#5f5e61]">Back (lg)</span>
                  <NfcCardArtwork side="back" design={sampleDesign} variant={variant} size="lg" />
                </div>
              </div>

              <div className="flex flex-wrap items-end gap-6 pt-2">
                <div className="space-y-1">
                  <span className="text-[11px] text-[#5f5e61] block">xs (64px)</span>
                  <NfcCardArtwork side="front" design={sampleDesign} variant={variant} size="xs" />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] text-[#5f5e61] block">sm (180px)</span>
                  <NfcCardArtwork side="front" design={sampleDesign} variant={variant} size="sm" />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] text-[#5f5e61] block">md (360px)</span>
                  <NfcCardArtwork side="front" design={sampleDesign} variant={variant} size="md" />
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
