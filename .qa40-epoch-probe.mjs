import {r1Epoch,rework09Epoch} from '#order/review-epoch-inputs';
import {createReviewedEpochReader} from './src/server/r3-qa-epoch-history.mjs';
export default {async fetch(request){
 const path=new URL(request.url).pathname;
 if(!['/first','/next'].includes(path))return new Response('ready');
 const epoch=path==='/first'?r1Epoch:rework09Epoch,reader=createReviewedEpochReader(epoch);
 const keys=await reader.keys(),key=keys.find(k=>k.startsWith('password/request/'))||keys[0];
 const [id,width,digest]=key.split('|'),item=await reader.artifact(id,Number(width),digest);
 if(!item)throw Error('Historical artifact could not be rendered');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(item)))),c=>c.toString(16).padStart(2,'0')).join('');
 return Response.json({binary:epoch.epochIndexGzip instanceof ArrayBuffer&&epoch.epochFragmentsGzip instanceof ArrayBuffer,records:keys.length,hash});
}};
