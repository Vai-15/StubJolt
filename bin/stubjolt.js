#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { start } from '../src/index.js';
const { values } = parseArgs({ options: { target: { type: 'string' }, port: { type: 'string', default: '8080' }, 'ui-port': { type: 'string', default: '8081' }, config: { type: 'string', default: './stubjolt.config.json' }, import: { type: 'string' }, help: { type: 'boolean' } } });
if (values.help) console.log('stubjolt --target http://localhost:3000 --port 8080 --ui-port 8081 --config ./stubjolt.config.json [--import openapi.json]');
else {
  const run = async () => {
    if (values.import) {
      const { importRules } = await import('../src/import.js');
      const { createConfig } = await import('../src/config.js');
      const rules = await importRules(values.import); const store = await createConfig(values.config);
      try { const current = store.get(); const ids = new Set(rules.map(r => r.id)); await store.save({ ...current, rules: [...rules, ...current.rules.filter(r => !ids.has(r.id))] }); } finally { store.close(); }
      console.log(`Imported ${rules.length} rules`);
    }
    await start({ target: values.target, port: Number(values.port), uiPort: Number(values['ui-port']), configPath: values.config });
  };
  run().catch(error => { console.error(error.message); process.exitCode = 1; });
}
