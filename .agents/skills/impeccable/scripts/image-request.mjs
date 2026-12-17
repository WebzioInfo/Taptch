import { parseArgs } from 'node:util';
import fs from 'node:fs';

const flare = 'gpt-image-2.6-flare';
const sunburst = 'gpt-image-2.6-sunburst';
const legacy = 'gpt-image-2';
const presets = new Map([
  ['draft', [flare, 'medium', 'low']],
  ['standard', [flare, 'medium', 'medium']],
  ['premium', [sunburst, 'high', 'high']],
  ['legacy', [legacy, 'medium']],
]);

const templates = new Map([
  ['general', 'Produce one coherent image following the brief. Preserve supplied wording, composition and exclusions. Do not invent labels or watermarks.'],
  ['ui', 'Render one complete UI viewport. Follow the specified screen regions in order, preserving hierarchy, navigation, labels and interaction states. Keep controls legible, aligned and unclipped. Avoid device frames or scenery unless requested.'],
  ['card', 'Create flat, front-facing NFC card artwork. Use the supplied brand, orientation, print margins and exact copy. Keep any reserved QR area clear for later placement. Never invent personal details, identifiers or functional codes. Exclude props and perspective mockups unless requested.'],
  ['raw', ''],
]);

function check(condition, message) {
  if (!condition) throw new Error(message);
}

export function configure(args, env = process.env) {
  const names = ['prompt', 'prompt-file', 'out', 'size', 'model', 'preset', 'quality', 'complexity', 'template'];
  const options = Object.fromEntries(names.map(name => [name, { type: 'string' }]));
  options.private = { type: 'boolean' };
  options.offline = { type: 'boolean' };
  const { values: v } = parseArgs({ args, options });
  const offline = Boolean(v.offline || env.IMPECCABLE_IMAGE_GEN_FAKE);
  const preset = v.preset ?? env.IMPECCABLE_IMAGE_PRESET ?? 'standard';
  check(presets.has(preset), 'Unknown preset. Use draft, standard, premium or legacy.');
  const [defaultModel, defaultQuality, defaultComplexity] = presets.get(preset);
  const model = v.model ?? defaultModel;
  check([flare, sunburst, legacy].includes(model), 'Unsupported image model.');
  const quality = v.quality ?? defaultQuality;
  const complexity = v.complexity ?? (model === legacy ? undefined : defaultComplexity ?? 'medium');
  const levels = ['low', 'medium', 'high'];
  check([...levels, 'auto'].includes(quality), 'Unsupported quality.');
  check(model === legacy ? complexity === undefined : levels.includes(complexity), 'Unsupported complexity for this model.');
  const size = v.size ?? '1536x1024';
  const match = /^(\d+)x(\d+)$/.exec(size);
  const width = Number(match?.[1]), height = Number(match?.[2]);
  check(width > 0 && height > 0 && Math.max(width, height) <= 3840 && width * height <= 3840 * 2160, 'Invalid image size.');
  if (!offline) {
    check(width % 16 === 0 && height % 16 === 0 && Math.max(width, height) <= 3 * Math.min(width, height), 'Use multiples of 16 and an aspect ratio between 1:3 and 3:1.');
    check(/\.png$/i.test(v.out ?? ''), 'Use a PNG output path for API renders.');
  }
  check(v.out && (v.prompt !== undefined) !== (v['prompt-file'] !== undefined), 'Supply --out and exactly one of --prompt or --prompt-file.');
  const brief = v['prompt-file'] !== undefined ? fs.readFileSync(v['prompt-file'], 'utf8') : v.prompt;
  check(brief.trim(), 'Empty prompt.');
  const template = v.template ?? (model === legacy ? 'raw' : 'general');
  check(templates.has(template), 'Unknown prompt template.');
  const prompt = template === 'raw' ? brief : templates.get(template) + '\n\nBrief\n' + brief;
  const body = { model, prompt, size, quality, n: 1 };
  if (complexity) body.complexity = complexity;
  return { body, out: v.out, offline, privateMode: v.private, template, version: 1, dims: [width, height] };
}

// Standard USD per million tokens, verified 2026-12-17.
// https://developers.openai.com/api/docs/pricing
export function usageMetrics(model, usage) {
  const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
  const input = count(usage?.input_tokens);
  const output = count(usage?.output_tokens);
  const text = count(usage?.input_tokens_details?.text_tokens);
  const image = count(usage?.input_tokens_details?.image_tokens);
  const cached = count(usage?.input_tokens_details?.cached_tokens);
  // Text-only generations can use aggregate input counts when details are absent.
  const complete = input !== null && output !== null &&
    (image ?? 0) <= input && (text ?? (input - (image ?? 0))) + (image ?? 0) === input;
  const priced = complete && [flare, sunburst].includes(model);
  const estimatedUsd = priced ? (5 * (input - (image ?? 0)) + 8 * (image ?? 0) + 30 * output) / 1e6 : null;
  return { input, output, text, image, cached, estimatedUsd };
}

export async function render(body, key, stats, request = fetch) {
  for (let attempt = 0; ; attempt++) {
    stats.attempts++;
    const response = await request('https://api.openai.com/v1/images/generations', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(180000),
      headers: { Authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    stats.status = response.status;
    if (!response.ok) {
      // Retry explicit rate limiting only. Ambiguous failures may have been billed.
      const error = await response.json().catch(() => null);
      if (response.status === 429 && attempt < 2 && error?.error?.code === 'rate_limit_exceeded') {
        const delay = Math.max(2 ** attempt, Number(response.headers.get('retry-after') || 0));
        if (delay <= 30) {
          await new Promise(resolve => setTimeout(resolve, delay * 1000));
          continue;
        }
      }
      throw new Error('API returned HTTP ' + response.status);
    }
    const json = await response.json();
    Object.assign(stats, usageMetrics(body.model, json.usage));
    const data = Buffer.from(json.data?.[0]?.b64_json ?? '', 'base64');
    check(data.length >= 57 &&
      data.subarray(0, 16).equals(Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')) &&
      data.subarray(-12).equals(Buffer.from('0000000049454e44ae426082', 'hex')),
      'Expected a complete PNG response.');
    return data;
  }
}
