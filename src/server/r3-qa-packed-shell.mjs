import {readVerifiedPart} from './private-review-part.mjs';
import {qaShellDigest} from './r3-ui/qa-shell-pack.gen.mjs';

const shellByBinding = new WeakMap();

async function readParts(binding, origin) {
  const parts = await readVerifiedPart(binding, origin, 'qa-shell', qaShellDigest);
  if (!Array.isArray(parts) || parts.length !== 3 || !parts.every(part => typeof part === 'string')) {
    throw Error('Invalid QA shell parts');
  }
  return parts;
}

export async function renderPackedQaShell(nonce, binding, origin) {
  if (!/^[0-9a-f]{36}$/.test(nonce)) throw Error('Invalid QA shell nonce');
  if (typeof binding?.fetch !== 'function') throw Error('QA shell assets unavailable');
  let pending = shellByBinding.get(binding);
  if (!pending) {
    pending = readParts(binding, origin);
    shellByBinding.set(binding, pending);
  }
  try {
    return (await pending).join(nonce);
  } catch (error) {
    if (shellByBinding.get(binding) === pending) shellByBinding.delete(binding);
    throw error;
  }
}
