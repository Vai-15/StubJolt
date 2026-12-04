export function matchRule(config, method, path) {
  return config.rules.find(r => r.enabled && (r.method === '*' || r.method.toUpperCase() === method) && (r.path.endsWith('/*') ? path.startsWith(r.path.slice(0, -1)) : r.path === path));
}
