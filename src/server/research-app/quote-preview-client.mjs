// The browser retains a receipt and a fingerprint of the user's own draft.
// The server separately binds that receipt to an HttpOnly ownership cookie.
export async function readQuotePreview(adapter,{quoteId,state,mode='simple',storage,crypto,submit=false,signal}={}){
  if(typeof adapter?.priceRequest!=='function'||signal?.aborted)return null;
  const read=async path=>{
    const response=await adapter.priceRequest(path,null,signal);
    return signal?.aborted?null:response?.preview;
  };
  if(quoteId)return read('/quote-preview?id='+encodeURIComponent(quoteId));
  if(!storage||!crypto?.subtle)return null;
  const key='quote-preview-receipt.'+mode+'.'+(adapter.context?.actor?.id||'guest');
  let receipt;
  try{receipt=JSON.parse(storage.getItem(key));}catch{}
  if(!state?.lines?.length)return null;
  let lines;
  {
    if(state.simpleQuote?.specUnknown)return null;
    lines=state.lines.map(({housing,size,pack,qty,qtyUnit,price})=>({housing,size,pack,qty,...(qtyUnit?{qtyUnit}:{}),price}));
    const body=JSON.stringify([lines,state.locations||[],state.allocations||[],state.simpleQuote||null]);
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body));
    const fingerprint=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    if(signal?.aborted)return null;
    if(receipt?.fingerprint!==fingerprint){
      if(!submit)return null;
      receipt={fingerprint,requestKey:crypto.randomUUID()};
      storage.setItem(key,JSON.stringify(receipt));
    }
  }
  if(receipt?.reference)return read('/quote-preview?reference='+encodeURIComponent(receipt.reference));
  if(!submit||!receipt||!lines?.length)return null;
  await adapter.priceRequest('/guest-session',null,signal);
  if(signal?.aborted)return null;
  const response=await adapter.priceRequest('/guest-requests',{requestKey:receipt.requestKey,lines},signal);
  if(signal?.aborted||!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(response?.reference||''))return null;
  let current;
  try{current=JSON.parse(storage.getItem(key));}catch{}
  if(current?.requestKey!==receipt.requestKey)return null;
  receipt.reference=response.reference;
  storage.setItem(key,JSON.stringify(receipt));
  return read('/quote-preview?reference='+encodeURIComponent(receipt.reference));
}
