// Refresh only current identities after changes to the shared account runtime
// or signature field. Never rewrite an issued document or its previous hash.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {updateGeneratedModule} from './generated-targets.mjs';
import {catalog,cssHash,cssGzip} from '../../src/server/product-ui/catalog.gen.mjs';
import {frameCode,runtimes} from '../../src/server/r3-ui/runtime.gen.mjs';
import {signatureLibraryCss,signatureLibraryRuntime} from '../../src/server/signature-library.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
const families=new Set(['accountFeedback','integratedLogin','termsNotice']);
const changed=[];
const rows=catalog.map(row=>{
  const library=row.id==='common/default/email';
  if(!library&&!families.has(row.runtimeFamily))return row;
  const mount=runtimes[row.runtimeFamily];
  if(!mount)throw Error('Missing runtime for '+row.id);
  const style=library?hash(gunzipSync(Buffer.from(cssGzip,'base64')).toString()+signatureLibraryCss):cssHash;
  const script=hash(frameCode.replace(/^function /,'')+mount+(library?'\n'+signatureLibraryRuntime:''));
  const hashes=Object.fromEntries(Object.keys(row.hashes).map(width=>[
    width,hash([row.id,'current',row.current,style,width,script].join('|'))
  ]));
  if(Object.keys(hashes).every(width=>hashes[width]===row.hashes[width])&&(!library||row.currentStyleHash===style))return row;
  changed.push(row.id);
  return {...row,...(library?{currentStyleHash:style}:{}),hashes};
});
if(changed.length){
  if(process.argv.includes('--check'))throw Error('Stale current frame identities: '+changed.join(', '));
  await updateGeneratedModule(new URL('../../src/server/product-ui/catalog.gen.mjs',import.meta.url),{catalog:rows});
}
console.log(JSON.stringify({changed}));
