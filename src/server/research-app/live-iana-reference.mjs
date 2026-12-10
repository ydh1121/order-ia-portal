// Read the public envelope published by the regular service's daily IANA job.
// The standard browser verifier still checks the header, digest, TLDs and age.
const endpoint='https://order-ooo.pages.dev/assets/iana-reference.json';
const maxBytes=64*1024;
const maxAge=7*24*60*60*1000;
export async function serveLiveIanaReference(fetcher=fetch,now=Date.now){
  try{
    const response=await fetcher(endpoint,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(2000),
      cf:{cacheEverything:true,cacheTtlByStatus:{'200-299':900,'400-599':0}}});
    if(!response.ok||!response.body)throw Error();
    const reader=response.body.getReader(),bytes=new Uint8Array(maxBytes);
    let size=0;
    try{
      for(;;){
        const {value,done}=await reader.read();
        if(done)break;
        if(size+value.length>maxBytes){await reader.cancel();throw Error();}
        bytes.set(value,size);size+=value.length;
      }
    }finally{reader.releaseLock();}
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,size));
    const {schemaVersion,manifest,rawText}=JSON.parse(text);
    const current=now(),dates=[Date.parse(manifest.sourceUpdatedAt),Date.parse(manifest.collectedAt)];
    if(schemaVersion!==1||manifest.maxAgeMs!==maxAge||manifest.sourceUrl!=='https://data.iana.org/TLD/tlds-alpha-by-domain.txt'||
      typeof rawText!=='string'||dates.some(date=>!Number.isFinite(date)||date>current||current-date>maxAge))throw Error();
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(rawText));
    const hex=Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('');
    if(hex!==manifest.sourceSha256)throw Error();
    return new Response(text,{headers:{'Content-Type':'application/json; charset=utf-8'}});
  }catch{return Response.json({error:'IANA_REFERENCE_UNAVAILABLE'},{status:503});}
}
