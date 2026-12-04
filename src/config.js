import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { watchFile, unwatchFile } from 'node:fs';
import { resolve, dirname } from 'node:path';
export const presets = {
  normal: {}, slow: { delayMs: 2000, jitterMs: 500 }, flaky: { errorRate: 0.25, errorStatus: 500 }, 'rate-limited': { errorRate: 1, errorStatus: 429, errorBody: { error: 'Too many requests' } }
};
export const starter = { global: {}, rules: [{ id: 'welcome', enabled: true, method: 'GET', path: '/api/welcome', mock: { status: 200, body: { message: 'Hello from StubJolt', name: '{{faker.person.firstName}}' } } }] };
const object = value => value && typeof value === 'object' && !Array.isArray(value);
function policy(p) {
  if (!object(p)) throw Error('Policy must be an object');
  for (const key of ['delayMs', 'jitterMs']) if (p[key] !== undefined && (!Number.isFinite(p[key]) || p[key] < 0 || p[key] > 60000)) throw Error(`${key} must be between 0 and 60000`);
  if (p.errorRate !== undefined && (!Number.isFinite(p.errorRate) || p.errorRate < 0 || p.errorRate > 1)) throw Error('errorRate must be between 0 and 1');
  for (const key of ['dropConnection', 'malformedJson']) if (p[key] !== undefined && typeof p[key] !== 'boolean') throw Error(`${key} must be boolean`);
  if (p.errorStatus !== undefined && (!Number.isInteger(p.errorStatus) || p.errorStatus < 400 || p.errorStatus > 599)) throw Error('errorStatus must be 400–599');
}
export function validate(config) {
  if (!object(config) || !Array.isArray(config.rules)) throw Error('Config requires a rules array');
  policy(config.global ?? {});
  const ids = new Set();
  for (const rule of config.rules) {
    policy(rule);
    if (typeof rule.id !== 'string' || ids.has(rule.id)) throw Error('Rules require unique string IDs');
    ids.add(rule.id);
    if (typeof rule.enabled !== 'boolean' || typeof rule.method !== 'string' || typeof rule.path !== 'string' || !rule.path.startsWith('/')) throw Error('Rule requires enabled, method and an absolute path');
    if (rule.mutate !== undefined && !object(rule.mutate)) throw Error('mutate must be an object');
    if (rule.mock !== undefined && (!object(rule.mock) || (rule.mock.status !== undefined && (!Number.isInteger(rule.mock.status) || rule.mock.status < 200 || rule.mock.status > 599)))) throw Error('Invalid mock response');
  }
  return config;
}
export async function createConfig(path) {
  path = resolve(path);
  await mkdir(dirname(path), { recursive: true });
  try { await writeFile(path, JSON.stringify(starter, null, 2) + '\n', { flag: 'wx' }); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  let current = validate(JSON.parse(await readFile(path, 'utf8')));
  let queue = Promise.resolve();
  const reload = async () => { try { current = validate(JSON.parse(await readFile(path, 'utf8'))); } catch (e) { console.error('Config reload rejected:', e.message); } };
  watchFile(path, { interval: 300 }, reload);
  return { get: () => structuredClone(current), save(config) {
    const next = structuredClone(validate(config));
    const operation = queue.then(async () => { await writeFile(path + '.tmp', JSON.stringify(next, null, 2) + '\n'); await rename(path + '.tmp', path); current = next; return structuredClone(current); });
    queue = operation.catch(() => {}); return operation;
  }, close: () => unwatchFile(path, reload) };
}
