import { createConfig } from './config.js';
import { createProxy } from './proxy.js';
import { createUI } from './ui-server.js';
import { Traffic } from './traffic.js';
export async function start({ target, port = 8080, uiPort = 8081, configPath = './stubjolt.config.json' } = {}) {
  for (const p of [port, uiPort]) if (!Number.isInteger(p) || p < 0 || p > 65535) throw Error('Ports must be between 0 and 65535');
  if (target && !['http:', 'https:'].includes(new URL(target).protocol)) throw Error('Target must use HTTP or HTTPS');
  const config = await createConfig(configPath); const traffic = new Traffic();
  const proxy = createProxy({ target, config, traffic }); const ui = createUI({ config, traffic });
  const listen = (server, p) => new Promise((resolve, reject) => { server.once('error', reject); server.listen(p, '127.0.0.1', resolve); });
  const close = async () => { config.close(); ui.emit('shutdown'); await Promise.all([proxy, ui].map(server => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }))); };
  try { await listen(proxy, port); await listen(ui, uiPort); } catch (error) { await close(); throw error; }
  console.log(`StubJolt proxy: http://127.0.0.1:${proxy.address().port}\nDashboard: http://127.0.0.1:${ui.address().port}\nTarget: ${target ?? 'mock-only'}`);
  const stop = () => { close().finally(() => { process.off('SIGINT', stop); process.off('SIGTERM', stop); }); };
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
  return { proxy, ui, config, traffic, close: async () => { process.off('SIGINT', stop); process.off('SIGTERM', stop); await close(); } };
}
