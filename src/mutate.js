export function mutate(body, overrides) {
  for (const [path, value] of Object.entries(overrides)) {
    const keys = path.split('.');
    if (keys.some(k => !k || ['__proto__', 'constructor', 'prototype'].includes(k))) throw Error('Unsafe mutation path');
    let cursor = body;
    for (const key of keys.slice(0, -1)) {
      if (cursor[key] === null || typeof cursor[key] !== 'object') cursor[key] = {};
      cursor = cursor[key];
    }
    cursor[keys.at(-1)] = value;
  }
  return body;
}
