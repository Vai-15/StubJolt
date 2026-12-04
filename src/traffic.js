import { EventEmitter } from 'node:events';
export class Traffic extends EventEmitter {
  entries = [];
  add(entry) { this.entries.push(entry); if (this.entries.length > 200) this.entries.shift(); this.emit('transaction', entry); }
}
