// Node's workerd condition selects Cloudflare data modules. In this Node-only
// parity check, load the same six files as ArrayBuffers, as Workers do.
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const directory = new URL('../../src/server/r3-ui/epoch-binary/', import.meta.url);
const files = new Set([
  'r1-e8e12588-history-index.bin',
  'r1-e8e12588-history-fragments.bin',
  'r3-af5ece3e-history-index.bin',
  'r3-af5ece3e-history-fragments.bin',
  'r3-a36b41e2-history-index.bin',
  'r3-a36b41e2-history-fragments.bin'
].map(name => new URL(name, directory).href));

registerHooks({
  load(url, context, nextLoad) {
    if (!files.has(url)) return nextLoad(url, context);
    const packed = readFileSync(new URL(url)).toString('base64');
    return {
      format: 'module',
      source: 'export default Uint8Array.from(atob(' + JSON.stringify(packed) + '), c => c.charCodeAt(0)).buffer;',
      shortCircuit: true
    };
  }
});
