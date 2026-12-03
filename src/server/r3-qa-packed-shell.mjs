import {qaShellGzip} from './r3-ui/qa-shell-pack.gen.mjs';

let parts;
async function readShellParts(){
  const bytes=Uint8Array.from(atob(qaShellGzip),character=>character.charCodeAt(0));
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}

export async function renderPackedQaShell(nonce){
  if(!/^[0-9a-f]{36}$/.test(nonce))throw Error('Invalid QA shell nonce');
  parts??=readShellParts();
  return (await parts).join(nonce);
}
