// Immutable reviewed-release payloads. Current product code is never consulted
// while reconstructing these HTML, mount, fixture or source bytes.
import {r1Epoch,rework09Epoch,release11Epoch} from '#order/review-epoch-inputs';
import * as release10Epoch from './r3-ui/r3-e5f97029-history.gen.mjs';
import * as publishedPr34 from './r3-ui/r3-reviewed-pr34-history.gen.mjs';
import * as publishedPr35 from './r3-ui/r3-reviewed-pr35-history.gen.mjs';
import {createPr39Archives,createPr40Archive,createPr44Archive,createFollowupArchive,createSignatureBoardArchive,createPrice59Archive} from '#reviewed-pr39';
import * as component30Epoch from './r3-ui/r3-library-pr30-history.gen.mjs';
import * as component31Epoch from './r3-ui/r3-library-pr31-history.gen.mjs';
import {signatureDigest,signatureGzip} from './r3-ui/signature-library-pr72.mjs';
import * as signature73 from './r3-ui/signature-library-pr73.mjs';
import {restoreRuntime} from './r3-qa-review-runtime.mjs';
import * as release13Epoch from './r3-ui/r3-7da1ad50-history.gen.mjs';

const enc=new TextEncoder();
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value))),v=>v.toString(16).padStart(2,'0')).join('');
async function unpack(packed,expected){
  const bytes=typeof packed==='string'?Uint8Array.from(atob(packed),c=>c.charCodeAt(0)):new Uint8Array(packed);
  const text=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  if(await sha(text)!==expected)throw Error('Reviewed epoch integrity mismatch');
  return JSON.parse(text);
}
// Only the two signature examples use this renderer. Historical payloads
// keep the same integrity check as the other reviewed epochs.
let signatureArchive;
async function signatureVersions(){
  const base=await unpack(signatureGzip,signatureDigest);
  const {hashes,currentStyleHash,edits}=await unpack(signature73.deltaGzip,signature73.deltaDigest);
  const [css,runtime]=restoreRuntime([base.css,base.runtime],edits);
  const saved={hashes,currentStyleHash,css,runtime};
  if(await sha(JSON.stringify(saved))!==signature73.signatureDigest)throw Error('Archived signature integrity mismatch');
  return [saved,base];
}
export function readReviewedSignatures(){
  return signatureArchive??=signatureVersions();
}
// The retained component boards up to cd296c89 share one frozen showcase script.
// It is not loaded by the live product or the active review documents.
let recordedShowcase;
export function readRecordedShowcase(){
  return recordedShowcase??=unpack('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','1d36d48ea5398f760197f33f635415147c6847427b61946d947021eb74a636a8');
}
async function unpackKeyIndex(packed,metadata){
  const format='order-reviewed-index-digests/v1';
  if(metadata.indexPack?.format!==format)throw Error('Unsupported reviewed key index pack');
  const pack=await unpack(packed,metadata.indexPack.sha256);
  if(pack?.format!==format||!Number.isInteger(pack.digestCount)||pack.digestCount<0||typeof pack.digests!=='string'||!Array.isArray(pack.tokens)||pack.tokens.length%2!==1)throw Error('Invalid reviewed key index pack');
  const bytes=Uint8Array.from(atob(pack.digests),c=>c.charCodeAt(0));
  if(bytes.length!==pack.digestCount*32)throw Error('Invalid reviewed index digest table');
  const digests=Array.from({length:pack.digestCount},(_,i)=>Array.from(bytes.subarray(i*32,(i+1)*32),byte=>byte.toString(16).padStart(2,'0')).join(''));
  const text=pack.tokens.map((token,i)=>{
    if(i%2===0){if(typeof token!=='string')throw Error('Invalid reviewed index literal');return token;}
    if(!Number.isInteger(token)||token<0||token>=digests.length)throw Error('Invalid reviewed index digest reference');
    return digests[token];
  }).join('');
  if(await sha(text)!==metadata.indexSha256)throw Error('Reviewed key index integrity mismatch');
  return JSON.parse(text);
}
export async function readReviewedFragmentAdditions(packed,metadata,baseParts){
  if(!metadata.fragmentPack)return unpack(packed,metadata.fragmentsSha256);
  const format='order-reviewed-fragment-slices/v1';
  if(metadata.fragmentPack.format!==format)throw Error('Unsupported reviewed fragment pack');
  const pack=await unpack(packed,metadata.fragmentPack.sha256);
  if(pack?.format!==format||!Array.isArray(pack.recipes)||pack.recipes.length!==metadata.addedFragments)throw Error('Invalid reviewed fragment pack');
  const added=pack.recipes.map(recipe=>{
    if(!Array.isArray(recipe))throw Error('Invalid reviewed fragment recipe');
    return recipe.map(part=>{
      if(typeof part==='string')return part;
      if(!Array.isArray(part)||part.length!==3||!part.every(Number.isInteger))throw Error('Invalid reviewed fragment slice');
      const [index,start,end]=part,source=baseParts[index];
      if(index<0||index>=baseParts.length||typeof source!=='string'||start<0||end<start||end>source.length)throw Error('Invalid reviewed fragment slice');
      return source.slice(start,end);
    }).join('');
  });
  if(await sha(JSON.stringify(added))!==metadata.fragmentsSha256)throw Error('Reviewed fragment integrity mismatch');
  return added;
}
const key=(id,width,hash)=>[id,width,hash].join('|');
function expand(nodes,id){
  const [kind,value]=nodes[id];
  if(kind==='null')return null;
  if(kind==='array')return value.map(child=>expand(nodes,child));
  if(kind==='object')return Object.fromEntries(value.map(([name,child])=>[name,expand(nodes,child)]));
  return value;
}
function join(recipe,parts){
  return recipe.map(part=>typeof part==='number'?parts[part]:JSON.stringify(part.json).replaceAll('<','\\u003c')).join('');
}
function reader({epochMetadata,epochIndexGzip,epochFragmentsGzip}){
  let savedIndex,savedFragments;
  const index=()=>savedIndex??=unpack(epochIndexGzip,epochMetadata.indexSha256);
  const fragments=()=>savedFragments??=unpack(epochFragmentsGzip,epochMetadata.fragmentsSha256);
  const valid=(id,width,hash)=>typeof id==='string'&&epochMetadata.widths.includes(width)&&typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash);
  return {
    metadata:epochMetadata,
    parts:fragments,
    async keys(){return Object.keys((await index()).records);},
    async rawRecord(id){return expand((await index()).nodes,id);},
    async rawRecordKey(recordKey){const archive=await index();return Object.hasOwn(archive.records,recordKey)?expand(archive.nodes,archive.records[recordKey]):null;},
    async body(digest){
      const archive=await index();
      if(!Object.hasOwn(archive.bodies,digest))return null;
      const body=join(archive.bodies[digest],await fragments());
      if(await sha(body)!==digest)throw Error('Reviewed epoch body integrity mismatch');
      return body;
    },
    async target(target,release){
      if(release!==epochMetadata.release||!target)return false;
      const id=[target.screen,target.state,target.variant].join('/');
      return valid(id,target.viewport,target.artifactHash)&&Object.hasOwn((await index()).records,key(id,target.viewport,target.artifactHash));
    },
    async artifact(id,width,hash){
      if(!valid(id,width,hash))return null;
      const archive=await index(),recordKey=key(id,width,hash);
      if(!Object.hasOwn(archive.records,recordKey))return null;
      const record=expand(archive.nodes,archive.records[recordKey]),parts=await fragments(),values={...record.metadata};
      for(const [name,recipe] of Object.entries(record.fields))values[name]=join(recipe,parts);
      values.exportHash=await sha(values.editable);
      // Preserve original insertion order so complete response digests remain reproducible.
      const artifact=Object.fromEntries(record.propertyOrder.map(name=>[name,values[name]]));
      return {artifact,replayFrame:artifact.replayFrame||join(archive.replayRecipe,parts),
        archivedSource:{epoch:epochMetadata.epoch,commit:epochMetadata.commit,tree:epochMetadata.tree}};
    }
  };
}
function deltaReader({epochMetadata,epochIndexGzip,epochFragmentsGzip},base){
 if(epochMetadata.delta.baseEpoch!==base.metadata.epoch)throw Error('Reviewed delta base mismatch');
 const keyReferences=epochMetadata.delta.format==='order-reviewed-epoch-key-delta/v1';
 if(!keyReferences&&epochMetadata.delta.format!=='order-reviewed-epoch-delta/v1')throw Error('Unsupported reviewed delta');
 if(keyReferences&&(epochMetadata.delta.recordReference!=='previous-key-table/v1'||epochMetadata.delta.baseIndexSha256!==(base.metadata.delta?.indexSha256||base.metadata.indexSha256)))throw Error('Reviewed key delta base mismatch');
 let savedIndex,savedParts,savedKeys;
 const index=()=>savedIndex??=(keyReferences?unpackKeyIndex(epochIndexGzip,epochMetadata.delta):unpack(epochIndexGzip,epochMetadata.delta.indexSha256)).then(async archive=>{
  if(keyReferences){
   if(archive.format!==epochMetadata.delta.format||archive.recordReference!==epochMetadata.delta.recordReference||!Array.isArray(archive.records)||!Array.isArray(archive.patches)||archive.records.length!==epochMetadata.delta.recordCount)throw Error('Invalid reviewed key delta');
   const previousKeys=await base.keys();
   if(await sha(JSON.stringify(previousKeys))!==epochMetadata.delta.baseRecordKeysSha256)throw Error('Reviewed record key table mismatch');
   const resolveKey=reference=>{if(!Number.isInteger(reference)||reference<0||reference>=previousKeys.length)throw Error('Invalid reviewed key table reference');return previousKeys[reference];};
   const records=Object.create(null);
   for(const entry of archive.records){
    if(!Array.isArray(entry)||entry.length!==3)throw Error('Invalid reviewed key record');
    const recordKey=typeof entry[0]==='string'?entry[0]:resolveKey(entry[0]),reference=entry[1]===null?null:resolveKey(entry[1]);
    if(!/^[^|]+\|\d+\|[a-f0-9]{64}$/.test(recordKey)||Object.hasOwn(records,recordKey))throw Error('Invalid reviewed record key');
    if(reference!==null&&reference.slice(0,reference.lastIndexOf('|'))!==recordKey.slice(0,recordKey.lastIndexOf('|')))throw Error('Invalid reviewed record key reference');
    records[recordKey]=[reference,entry[2]];
   }
   archive={...archive,records};
  }
  return archive;
 });
 const parts=()=>savedParts??=base.parts().then(async old=>{
  if(keyReferences&&await sha(JSON.stringify(old))!==epochMetadata.delta.basePartsSha256)throw Error('Reviewed key delta fragment base mismatch');
  return [...old,...await readReviewedFragmentAdditions(epochFragmentsGzip,epochMetadata.delta,old)];
 });
 const keys=()=>savedKeys??=Promise.all([base.keys(),index()]).then(([previous,archive])=>[...new Set([...previous,...Object.keys(archive.records)])]);
 function hydrate(value,hash){return value&&typeof value==='object'&&Object.keys(value).length===1&&value.__orderCurrentHash===1?hash:Array.isArray(value)?value.map(v=>hydrate(v,hash)):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,hydrate(v,hash)])):value;}
 function patch(previous,change,hash){if(!change)return previous;if(change[0]==='v')return hydrate(change[1],hash);const result=Array.isArray(previous)?[...previous]:{...previous};for(const [key,value] of change[1]){if(value[0]==='d')delete result[key];else result[key]=patch(result[key],value,hash);}return result;}
 async function rawRecordKey(recordKey){
  const archive=await index();
  if(!Object.hasOwn(archive.records,recordKey))return base.rawRecordKey(recordKey);
  const saved=archive.records[recordKey],hash=recordKey.slice(recordKey.lastIndexOf('|')+1);let previous;
  if(keyReferences){
   if(!Array.isArray(saved)||saved.length!==2||!Number.isInteger(saved[1])||saved[1]<0||saved[1]>=archive.patches.length)throw Error('Invalid reviewed key record');
   const reference=saved[0];
   if(reference===null)previous=null;
   else{
    if(typeof reference!=='string'||!/^[^|]+\|\d+\|[a-f0-9]{64}$/.test(reference)||reference.slice(0,reference.lastIndexOf('|'))!==recordKey.slice(0,recordKey.lastIndexOf('|')))throw Error('Invalid reviewed record key reference');
    // Resolve only in the previous epoch, including its own immutable base.
    // A same-key override cannot recurse into this successor or change lookup precedence.
    previous=await base.rawRecordKey(reference);
    if(previous===null||previous===undefined)throw Error('Missing reviewed record key reference');
   }
  }else previous=saved[0]===null?null:await base.rawRecord(saved[0]);
  return patch(previous,archive.patches[saved[1]],hash);
 }
 const valid=(id,width,hash)=>typeof id==='string'&&epochMetadata.widths.includes(width)&&typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash);
 return {
  metadata:epochMetadata,parts,keys,rawRecordKey,
  async body(digest){const archive=await index();if(!Object.hasOwn(archive.bodies,digest))return null;const body=join(archive.bodies[digest],await parts());if(await sha(body)!==digest)throw Error('Reviewed delta body integrity mismatch');return body;},
  async target(target,release){if(release!==epochMetadata.release||!target)return false;const id=[target.screen,target.state,target.variant].join('/');return valid(id,target.viewport,target.artifactHash)&&Object.hasOwn((await index()).records,key(id,target.viewport,target.artifactHash));},
  async artifact(id,width,hash){
   if(!valid(id,width,hash))return null;const archive=await index(),saved=archive.records[key(id,width,hash)];if(!saved)return null;
   const record=await rawRecordKey(key(id,width,hash)),fragments=await parts(),values={...record.metadata};
   for(const [name,recipe] of Object.entries(record.fields))values[name]=join(recipe,fragments);values.exportHash=await sha(values.editable);
   const artifact=Object.fromEntries(record.propertyOrder.map(name=>[name,values[name]]));
   return {artifact,replayFrame:artifact.replayFrame||join(archive.replayRecipe,fragments),archivedSource:{epoch:epochMetadata.epoch,commit:epochMetadata.commit,tree:epochMetadata.tree}};
  }
 };
}
// The same decoder is used by archive verification without serving or mutating
// current product state. Raw key lookup includes the declared base chain only.
export function createReviewedEpochReader(epoch,base){return epoch.epochMetadata.delta?deltaReader(epoch,base):reader(epoch);}
// Earlier immutable identities retain precedence. A later snapshot never rebinds
// an existing hash to newly generated code, fixtures or feedback status.
const previousEpoch=reader(rework09Epoch);
const release11Archive=deltaReader(release11Epoch,previousEpoch);
const component30Archive=deltaReader(component30Epoch,previousEpoch);
const exactSourceArchive=deltaReader(publishedPr34,previousEpoch);
const exactPr35=deltaReader(publishedPr35,exactSourceArchive);
const newerArchives=[['pr40',createPr40Archive(deltaReader,exactSourceArchive)],['pr44',createPr44Archive(deltaReader,exactSourceArchive)],['qa44-followup',createFollowupArchive(deltaReader,exactSourceArchive)],['qa44-signature-board',createSignatureBoardArchive(deltaReader,exactSourceArchive)],['qa44-price',createPrice59Archive(deltaReader,exactSourceArchive)]];
for(const [prefix,archive] of newerArchives){
 const entry=archive.metadata,delta=entry.delta;
 if(entry.bodyCount!==0||entry.scope!=='explicit-review-targets'||entry.format!=='order-reviewed-epoch/v1'||
    !Number.isSafeInteger(entry.recordCount)||entry.recordCount<1||entry.epoch!==prefix+'-'+entry.commit.slice(0,8)||
    entry.release!==exactSourceArchive.metadata.release||delta?.format!=='order-reviewed-epoch-key-delta/v1'||
    delta.recordReference!=='previous-key-table/v1'||delta.indexPack?.format!=='order-reviewed-index-digests/v1'||
    delta.fragmentPack?.format!=='order-reviewed-fragment-slices/v1'||delta.baseEpoch!==exactSourceArchive.metadata.epoch||
    delta.baseIndexSha256!==exactSourceArchive.metadata.delta.indexSha256)throw Error('Invalid reviewed epoch '+prefix+' or its immutable PR34 base');
}
const exactArchives=new Set([exactSourceArchive,exactPr35,...createPr39Archives(deltaReader,exactSourceArchive),...newerArchives.map(([,archive])=>archive)]);
const epochs=[reader(r1Epoch),previousEpoch,deltaReader(release10Epoch,previousEpoch),release11Archive,deltaReader(release13Epoch,release11Archive),component30Archive,deltaReader(component31Epoch,component30Archive),...exactArchives];
export const reviewedEpochMetadata=r1Epoch.epochMetadata;
export const reviewedEpochsMetadata=Object.freeze(epochs.map(epoch=>epoch.metadata));
export async function readReviewedEpochBody(digest){
  if(typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))return null;
  for(const epoch of epochs){const body=await epoch.body(digest);if(body!==null)return body;}
  return null;
}
export async function isReviewedEpochTarget(target,release=reviewedEpochMetadata.release,env,origin){
  for(const epoch of epochs)if(await epoch.target(target,release,env,origin))return true;
  return false;
}
export async function readReviewedEpochArtifact(id,width,hash,env,origin){
  for(const epoch of epochs){const artifact=await epoch.artifact(id,width,hash,env,origin);if(artifact)return exactArchives.has(epoch)?{...artifact,exactResponse:true}:artifact;}
  return null;
}
