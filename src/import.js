import { readFile } from 'node:fs/promises';
export async function importRules(path) {
  const input = JSON.parse(await readFile(path, 'utf8'));
  if (Array.isArray(input.rules)) return input.rules;
  if (!input.openapi || !input.paths) throw Error('Import requires JSON OpenAPI or an object with a rules array');
  function sample(schema = {}, depth = 0) {
    if (depth > 10) return null;
    if (schema.$ref) {
      if (!schema.$ref.startsWith('#/')) throw Error('Only local OpenAPI references are supported');
      return sample(schema.$ref.slice(2).split('/').reduce((node, key) => node?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], input), depth + 1);
    }
    if (schema.example !== undefined) return schema.example;
    if (schema.default !== undefined) return schema.default;
    if (schema.enum) return schema.enum[0];
    if (schema.type === 'array') return [sample(schema.items, depth + 1)];
    if (schema.type === 'object' || schema.properties) return Object.fromEntries(Object.entries(schema.properties ?? {}).map(([k,v]) => [k,sample(v, depth + 1)]));
    if (schema.type === 'integer' || schema.type === 'number') return 0;
    if (schema.type === 'boolean') return false;
    return 'example';
  }
  const rules = [];
  for (const [route, methods] of Object.entries(input.paths)) {
    if (route.includes('{')) { console.warn(`Skipped parameterized route ${route}; add an exact/prefix rule manually.`); continue; }
    for (const [method, operation] of Object.entries(methods)) {
      if (!['get','post','put','patch','delete','head','options'].includes(method)) continue;
      const status = Object.keys(operation.responses ?? {}).find(s => /^2\d\d$/.test(s));
      if (!status) continue;
      const media = operation.responses[status].content?.['application/json'];
      const body = media?.example ?? Object.values(media?.examples ?? {})[0]?.value ?? sample(media?.schema);
      rules.push({ id: `import-${method}-${route}`, enabled: true, method: method.toUpperCase(), path: route, mock: { status: Number(status), body } });
    }
  }
  return rules;
}
