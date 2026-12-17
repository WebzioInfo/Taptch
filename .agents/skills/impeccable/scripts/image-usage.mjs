import fs from 'node:fs';
import { createInterface } from 'node:readline';

const file = process.env.IMPECCABLE_IMAGE_LOG || '.impeccable/image-usage.jsonl';
if (!fs.existsSync(file)) {
  console.log('No image usage recorded.');
  process.exit(0);
}
const groups = new Map();
let invalid = 0;
for await (const line of createInterface({ input: fs.createReadStream(file) })) {
  if (!line.trim()) continue;
  try {
    const event = JSON.parse(line);
    if (!['api', 'offline'].includes(event.mode) || !Number.isFinite(event.durationMs) ||
        typeof event.success !== 'boolean' || !Number.isInteger(event.attempts)) throw new Error();
    const name = [event.mode, event.model, event.quality, event.complexity, event.template, 'v' + event.version].join('/');
    const group = groups.get(name) ?? { name, runs: 0, failures: 0, retries: 0, unknown: 0,
      input: 0, output: 0, estimatedUsd: 0, durations: [] };
    group.runs++;
    if (!event.success) group.failures++;
    group.retries += Math.max(0, event.attempts - 1);
    if (Number.isFinite(event.input)) group.input += event.input;
    if (Number.isFinite(event.output)) group.output += event.output;
    if (Number.isFinite(event.estimatedUsd)) group.estimatedUsd += event.estimatedUsd;
    else if (event.attempts) group.unknown++;
    if (event.success) group.durations.push(event.durationMs);
    groups.set(name, group);
  } catch { invalid++; }
}
const summary = Array.from(groups.values(), ({ durations, ...g }) => {
  durations.sort((a, b) => a - b);
  const percentile = fraction => durations[Math.ceil(durations.length * fraction) - 1] ?? null;
  return { ...g, estimatedUsd: Number(g.estimatedUsd.toFixed(6)), p50Ms: percentile(.5), p95Ms: percentile(.95) };
});
console.log(JSON.stringify({ invalid, summary }, null, 2));
