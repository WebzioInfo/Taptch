# TAPTCH image generation

This is the developer fallback in the Impeccable skill. It does not replace the native image tool or run in the customer app. Run commands from the repository root with Node 22 or newer.

## Local checks

```powershell
npm run test:images
npm run image:offline -- --template card --prompt "Matte navy card with copper initials and an empty QR area on the right" --out .impeccable/mocks/card.png --private
npm run image:usage
```

Offline renders are deterministic placeholders. The tests use simulated responses. Neither measures visual quality or service latency. The existing IMPECCABLE_IMAGE_GEN_FAKE environment flag also forces offline mode.

## Model selection

| --preset | Model | Quality | Complexity |
| --- | --- | --- | --- |
| draft | gpt-image-2.6-flare | medium | low |
| standard (default) | gpt-image-2.6-flare | medium | medium |
| premium | gpt-image-2.6-sunburst | high | high |
| legacy | gpt-image-2 | medium | omitted |

Set IMPECCABLE_IMAGE_PRESET for a session. Explicit --preset takes precedence. Individual --model, --quality and --complexity options override preset settings. Use --preset legacy for rollback. It preserves the original prompt by default.

Directly invoking scripts/generate-image.mjs without --offline or the fake flag requires OPENAI_API_KEY and can spend credits. Confirm billing before a live run. The helper requests one PNG at 1536x1024 by default. Prefer standard sizes 1024x1024, 1536x1024 or 1024x1536. Custom sizes must meet service limits. Only explicit rate limits are retried, at most twice. Check usage before repeating a timeout or a failed local save.

## Prompt templates

Use --prompt or --prompt-file with a UTF-8 brief. Version 1 supports general (default), ui, card and raw. The first three prepend a stable instruction block. Raw sends the original brief unchanged.

For UI concepts, specify viewport, user task, regions in reading order, visible copy and state. Example

> Mobile dashboard at 390 CSS pixels. Show the profile name above an inactive NFC card. Use one primary button labeled Activate card. Put recent scans below the card with an empty state. Use navy text, white surfaces and an orange accent.

For card artwork, specify orientation, brand, exact text, exclusions and reserved regions. Example

> Landscape TAPTCH employee card. Matte charcoal with fine copper lines. Place TAPTCH at top left. Keep the right third blank for a QR code. No additional lettering.

Add real QR codes and identifiers deterministically after generation. Keep secrets and personal data out of prompts. By default, the helper saves the prompt in a JSON sidecar and attempts to embed it into live PNG output. Use --private to omit prompt metadata and avoid including the brief in offline placeholders. Private mode still sends the brief to the service on a live request.

## Monitoring

The local append-only log defaults to .impeccable/image-usage.jsonl relative to the working directory. Set IMPECCABLE_IMAGE_LOG to override it for generation and reporting. The log excludes prompts, image contents, output paths, API keys and response bodies. Invalid CLI arguments fail before monitoring begins.

The report groups runs by mode, model, settings and template version. Successful durations include retries and file writes. Unknown counts attempted runs without a reliable estimate. Missing usage and legacy pricing remain unknown. Estimated totals include only known amounts. Offline runs cost zero.

Standard 2.6 estimates use $5 per million text input tokens, $8 per million image input tokens and $30 per million image output tokens. The helper requests text-to-PNG generations and assumes ordinary uncached rates. No caching, batch or account discounts are assumed. Compare with billing records before using estimates for financial decisions. See [pricing](https://developers.openai.com/api/docs/pricing) and [image settings](https://developers.openai.com/api/docs/guides/image-generation).
