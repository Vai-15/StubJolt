import { faker } from '@faker-js/faker';
export function render(value) {
  if (typeof value === 'string') return value.replace(/\{\{faker\.(\w+)\.(\w+)\}\}/g, (full, group, method) => {
    const fn = Object.hasOwn(faker, group) && faker[group]?.[method];
    return typeof fn === 'function' && !['constructor', '__proto__'].includes(method) ? String(fn.call(faker[group])) : full;
  });
  if (Array.isArray(value)) return value.map(render);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => [k, render(v)]));
  return value;
}
