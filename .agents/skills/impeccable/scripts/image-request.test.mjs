import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { configure, render, usageMetrics } from './image-request.mjs';

// [MOCK] No test is allowed to contact the service.
globalThis.fetch = () => { throw new Error('Network disabled'); };
const args = ['--prompt', 'Example brief', '--out', 'test.png'];
const config = (...extra) => configure([...args, ...extra], {});
const body = config().body;
const usage = { input_tokens: 100, input_tokens_details: { text_tokens: 100, image_tokens: 0 }, output_tokens: 1000 };

test('Flare standard, draft and Sunburst premium use separate planning and rendering controls', () => {
  assert.equal(body.model, 'gpt-image-2.6-flare');
  assert.equal(body.quality, 'medium');
  assert.equal(body.complexity, 'medium');
  assert.equal(body.size, '1536x1024');
  assert.equal(body.n, 1);
  assert.equal(config('--preset', 'draft').body.complexity, 'low');
  const premium = config('--preset', 'premium', '--template', 'card').body;
  assert.equal(premium.model, 'gpt-image-2.6-sunburst');
  assert.equal(premium.quality, 'high');
  assert.equal(premium.complexity, 'high');
  assert.match(premium.prompt, /reserved QR/);
  assert.ok(premium.prompt.endsWith(args[1]));
  assert.match(config('--template', 'ui').body.prompt, /viewport/);
  assert.equal(config('--template', 'raw').body.prompt, args[1]);
});

test('legacy rollback reproduces the original body', () => {
  assert.deepEqual(config('--preset', 'legacy').body, {
    model: 'gpt-image-2', prompt: args[1], size: '1536x1024', quality: 'medium', n: 1,
  });
});

test('rejects invalid requests before transport', () => {
  for (const options of [['--preset','unknown'], ['--model','gpt-4o'], ['--quality','bad'],
    ['--template','invalid'], ['--size','1x99999'], ['--size','512x32'], ['--size','513x512'],
    ['--preset','legacy','--complexity','high'], ['--prompt-file','other']]) {
    assert.throws(() => config(...options));
  }
  assert.throws(() => configure([], {}));
});

test('estimates standard pricing and keeps unavailable data unknown', () => {
  assert.equal(usageMetrics(body.model, usage).estimatedUsd, .0305);
  assert.equal(usageMetrics(body.model, { ...usage, input_tokens_details: { text_tokens: 90, image_tokens: 10 } }).estimatedUsd, .03053);
  assert.equal(usageMetrics(body.model).estimatedUsd, null);
  assert.equal(usageMetrics('gpt-image-2', usage).estimatedUsd, null);
  assert.equal(usageMetrics(body.model, { ...usage, input_tokens: -1 }).estimatedUsd, null);
});

test('rate limiting retries once before success and records usage', async () => {
  const stats = { attempts: 0 };
  const bytes = await render(body, 'dummy', stats, async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/images/generations');
    assert.deepEqual(JSON.parse(init.body), body);
    if (stats.attempts === 1) return Response.json({error:{code:'rate_limit_exceeded'}}, { status:429 });
    return Response.json({usage, data:[{
      b64_json:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    }]});
  });
  assert.equal(bytes.readUInt32BE(16), 1);
  assert.equal(stats.attempts, 2);
  assert.equal(stats.estimatedUsd, .0305);
});

test('no replay after quota, server, timeout or malformed result', async () => {
  for (const response of [() => Response.json({error:{code:'insufficient_quota'}}, {status:429}),
    () => Response.json({}, {status:500}), () => { throw new Error('timeout'); },
    () => Response.json({data: [{b64_json:'iVBORw0KGgo='}]}),
    () => Response.json({data: [{b64_json:'broken'}]})]) {
    const stats = { attempts: 0 };
    await assert.rejects(render(body, 'dummy', stats, response));
    assert.equal(stats.attempts, 1);
  }
});

test('offline CLI, simulated API, privacy, failure metrics and summary', t => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'taptch-images-'));
  t.after(() => fs.rmSync(cwd, {recursive:true, force:true}));
  fs.writeFileSync(path.join(cwd, 'brief.txt'), 'private fixture');
  fs.writeFileSync(path.join(cwd, 'guard.mjs'), `
    import fs from 'node:fs';
    globalThis.fetch = async () => {
      if (process.env.MOCK !== 'yes') throw new Error('Network disabled');
      return Response.json({usage: ${JSON.stringify(usage)}, data: [
        { b64_json: fs.readFileSync('a.png').toString('base64') }
      ]});
    };`);
  function run(file, argv, extra = {}) {
    const env = { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH,
      IMPECCABLE_IMAGE_LOG: 'metrics.jsonl', ...extra };
    return spawnSync(process.execPath, ['--import', './guard.mjs', fileURLToPath(new URL(file, import.meta.url)), ...argv],
      {cwd, env, encoding:'utf8'});
  }
  const read = file => fs.readFileSync(path.join(cwd,file),'utf8');
  const cli = './generate-image.mjs';
  const flags = ['--prompt-file','brief.txt','--private','--size','1024x1024'];
  const first = run(cli, [...flags,'--out','a.png','--offline']);
  assert.equal(first.status, 0, first.stderr);
  const second = run(cli, [...flags,'--out','b.png'], { IMPECCABLE_IMAGE_GEN_FAKE:'1' });
  assert.equal(second.status, 0, second.stderr);
  assert.equal(read('a.png'), read('b.png'));
  assert.ok(!read('a.png').includes('private fixture'));
  const api = run(cli, [...flags,'--out','c.png'], { OPENAI_API_KEY:'dummy-secret', MOCK:'yes' });
  assert.equal(api.status, 0, api.stderr);
  assert.equal(JSON.parse(read('c.png.json')).prompt, undefined);
  assert.equal(run(cli, args).status, 1);
  assert.doesNotMatch(read('metrics.jsonl'), /private fixture|dummy-secret|Example brief/);
  fs.appendFileSync(path.join(cwd,'metrics.jsonl'), 'bad line\n');
  const report = JSON.parse(run('./image-usage.mjs', []).stdout);
  assert.equal(report.invalid, 1);
  assert.equal(report.summary.find(s => s.name.startsWith('offline')).runs, 2);
  const live = report.summary.find(s => s.name.startsWith('api'));
  assert.equal(live.estimatedUsd, .0305);
  assert.equal(live.failures, 1);
});

test('persistent rate limiting stops after two retries', async () => {
  const stats = { attempts: 0 };
  await assert.rejects(render(body, 'dummy', stats, async () =>
    Response.json({error:{code:'rate_limit_exceeded'}}, {status:429})), /HTTP 429/);
  assert.equal(stats.attempts, 3);
});
