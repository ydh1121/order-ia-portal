// Prove that an issued live research artifact becomes the original release's
// recorded representation. All reference renderers come from the baseline checkout.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {gunzipSync} from 'node:zlib';

const origin='https://order-ia-portal.pages.dev';
const liveNonce='nonce="0123456789abcdef0123456789abcdef"';
const recordedNonce='nonce="'+'a'.repeat(36)+'"';
const inventories=new Map();
const sha=value=>createHash('sha256').update(value).digest('hex');
const moduleAt=(checkout,path)=>import(pathToFileURL(resolve(checkout,path)).href);

function requireMatch(condition,reason){
  if(!condition)throw Error('Recorded research transition failed: '+reason);
}

async function readComparator(baseline,candidate){
  const [baseIndex,nextIndex,reference,nextDelivery,sourceCatalog,supplement,application,binding]=await Promise.all([
    moduleAt(baseline,'src/server/research-release-runtime-index.gen.mjs'),
    moduleAt(candidate,'src/server/research-release-runtime-index.gen.mjs'),
    moduleAt(baseline,'src/server/research-release-delivery.mjs'),
    moduleAt(candidate,'src/server/research-delivery-identity.gen.mjs'),
    moduleAt(baseline,'src/server/r3-ui/catalog.gen.mjs'),
    moduleAt(baseline,'src/server/r3-qa-assets.mjs'),
    moduleAt(baseline,'src/server/research-app/page.mjs'),
    moduleAt(baseline,'tests/helpers/private-research-assets.mjs')
  ]);
  const baseDelivery=await moduleAt(baseline,'src/server/research-delivery-identity.gen.mjs');
  const build=baseDelivery.deliveryBuild;
  const oldPack=baseIndex.researchReleases[build],nextPack=nextIndex.researchReleases[build];
  requireMatch(/^[a-f0-9]{64}$/.test(build)&&build!==nextDelivery.deliveryBuild,'release did not advance');
  requireMatch(oldPack&&nextPack&&oldPack.bytes===nextPack.bytes&&oldPack.packSha256===nextPack.packSha256,'immutable pack identity');
  const descriptor=baseDelivery.deliveryManifests[build];
  requireMatch(Array.isArray(descriptor)&&isDeepStrictEqual(descriptor,nextDelivery.deliveryManifests[build]),'delivery index identity');
  const root='public/ia/research-releases/';
  async function sameFile(path,length,digest){
    const [left,right]=await Promise.all([baseline,candidate].map(dir=>readFile(resolve(dir,root+path))));
    requireMatch(left.length===length&&sha(left)===digest&&left.equals(right),'immutable file '+path);
    return left;
  }
  await sameFile(build+'.json.gz',oldPack.bytes,oldPack.packSha256);
  const packed=await sameFile(build+'/index.bin',descriptor[0],descriptor[2]);
  const index=JSON.parse(gunzipSync(packed,{maxOutputLength:descriptor[1]}));
  requireMatch(index.build===build&&index.source===oldPack.packSha256,'projection source');
  await sameFile(build+'/shell.bin',index.shell[0],index.shell[2]);
  for(const [part,entry] of index.parts.entries())await sameFile(build+'/'+part+'.bin',entry[0],entry[2]);
  const supplemental=await supplement.getQaSupplemental();
  const rows=new Map();
  for(const row of [...supplemental.rows,...sourceCatalog.catalog,...application.researchNativeRows]){
    if(!rows.has(row.id))rows.set(row.id,row);
  }
  return {build,rows,reference,env:{ASSETS:binding.createPrivateResearchAssets()}};
}

export async function verifyRecordedTransition({before,after,target,baseline,candidate}){
  const key=JSON.stringify([resolve(baseline),resolve(candidate)]);
  if(!inventories.has(key))inventories.set(key,readComparator(baseline,candidate));
  const {build,rows,reference,env}=await inventories.get(key);
  const {screen,state,variant,viewport,artifactHash}=target,mode=target.mode??'simple';
  const id=[screen,state,variant].join('/'),row=rows.get(id);
  requireMatch(row&&Number.isSafeInteger(viewport)&&['simple','detailed'].includes(mode),'target '+id);
  requireMatch(before?.version==='current'&&after?.version==='recorded'&&before.hash===artifactHash&&after.hash===artifactHash,'artifact identity '+id);
  requireMatch(before.application?.build===build&&after.application?.build===build,'baseline build '+id);
  // Use the two original wire formats verbatim, including both JSON envelopes,
  // editable HTML, exporter hashes, route URLs, fixture and source metadata.
  const [live,recorded]=await Promise.all([
    reference.deliveryResearchArtifact(row,viewport,env,origin,mode),
    reference.deliveryArchivedResearchArtifact(id,viewport,artifactHash,env,origin,mode,build)
  ]);
  requireMatch(isDeepStrictEqual(before,live),'issued live envelope '+id);
  requireMatch(recorded&&isDeepStrictEqual(after,recorded),'original recorded envelope '+id);
  requireMatch(before.html.includes(liveNonce)&&before.html.replaceAll(liveNonce,recordedNonce)===after.html,'application HTML differs beyond its nonce '+id);
  requireMatch(sha(before.editable)===before.exportHash&&sha(after.editable)===after.exportHash,'export checksum '+id);
}
