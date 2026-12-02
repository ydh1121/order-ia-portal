// Guest requests never grant membership. Only an operator can issue one approved shipment.
import {simulateSupplyQuote,PolicyError} from './order-engine/calculation/supply-policy.mjs';
import {projectBuyerResult} from './r3-quote-result.mjs';
import {workingMemberships} from './product-account-context.mjs';

const cookieName='__Host-order-guest-quote';
const week=7*86400000;
const requestKind='guest-quote-request';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const empty=()=>({band:'neutral',direction:'unknown'});
const fail=(code,status=400)=>{throw new PolicyError(code,status);};
const sql=(db,statement,...values)=>db.prepare(statement).bind(...values);
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,'0')).join('');
const only=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).every(k=>keys.includes(k));
const firstDay=now=>new Date(Date.parse(now)-week).toISOString();
const opsGrant=`EXISTS(SELECT 1 FROM r3_release_admin a WHERE a.actor_id=? AND a.active=1)
 AND EXISTS(SELECT 1 FROM ${workingMemberships} w WHERE w.actor_id=? AND w.role='OPERATOR' AND w.active=1 AND w.site_id=''
 AND NOT EXISTS(SELECT 1 FROM order_account a WHERE a.actor_id=w.actor_id AND a.state<>'ACTIVE'))`;

function device(request){
  const cookies=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(cookieName+'='));
  const token=cookies.length===1&&cookies[0].slice(cookieName.length+1);
  return typeof token==='string'&&/^[0-9a-f]{64}$/.test(token)?token:null;
}
export function startGuestSession(request,response){
  if(!device(request)){
    const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
    response.headers.append('Set-Cookie',cookieName+'='+token+'; Path=/; Max-Age=604800; Secure; HttpOnly; SameSite=Strict');
  }
  return response;
}

export function issuedQuoteBand(snapshot,now){
  const quote=projectBuyerResult(snapshot,Date.parse(now));
  if(quote.proposed===undefined)return empty();
  // projectBuyerResult already verifies the exact decimal scales and eligibility.
  const [whole]=quote.proposed.split('.');
  if(quote.current===undefined){
    const total=BigInt(whole);
    return {band:total<100000n?'offer-low':total<500000n?'offer-mid':'offer-high',direction:'unknown'};
  }
  const amount=x=>BigInt(x.replace('.',''));
  const proposed=amount(quote.proposed),current=amount(quote.current);
  if(current===0n)return empty();
  const gap=proposed>current?proposed-current:current-proposed;
  if(gap*100n<current*10n)return {band:'near',direction:'unknown'};
  return {band:gap*100n<current*25n?'medium':'wide',direction:proposed<current?'lower':'higher'};
}

export async function ownedPreview(db,actor,id,now){
  if(!actor?.id||typeof id!=='string'||!/^[\w.:-]{1,100}$/.test(id))return empty();
  const record=await sql(db,`SELECT q.id,q.issued_at issuedAt,q.expires_at expiresAt,q.result_json
    FROM r3_price_quote q JOIN ${workingMemberships} m ON m.actor_id=q.actor_id AND m.org_id=q.org_id AND m.site_id=q.site_id
    JOIN r3_business_site s ON s.org_id=q.org_id AND s.site_id=q.site_id
    WHERE q.id=? AND q.actor_id=? AND m.role='BUYER' AND m.active=1 AND s.verification IN('PENDING','VERIFIED')
    AND NOT EXISTS(SELECT 1 FROM order_account a WHERE a.actor_id=q.actor_id AND a.state<>'ACTIVE')
    AND q.issued_at<=? AND q.expires_at>?`,id,actor.id,now,now).first();
  return record?issuedQuoteBand({...record,status:'ISSUED',response:JSON.parse(record.result_json)},now):empty();
}

export async function openGuestRequest(db,request,body,now,actor){
  const token=device(request);
  if(!token)fail('GUEST_SESSION_REQUIRED',428);
  if(!only(body,['requestKey','lines'])||!uuid.test(body.requestKey)||!Array.isArray(body.lines)||!body.lines.length||body.lines.length>20)fail('INVALID_GUEST_REQUEST');
  const lines=body.lines.map(line=>{
    if(!only(line,['housing','size','pack','qty','qtyUnit','price'])||!['1','2','3','4'].includes(line.housing)||
      !['왕란','특란','대란','중란','소란'].includes(line.size)||!['10','20','30'].includes(line.pack)||
      typeof line.qty!=='string'||!/^[1-9]\d{0,11}(?:\/[1-9]\d{0,11})?$/.test(line.qty)||typeof line.price!=='string'||!/^\d{1,12}$/.test(line.price))fail('INVALID_GUEST_REQUEST');
    const unit=line.pack==='30'?'tray':'pack',qtyUnit=line.qtyUnit??unit;
    if(!['each',unit].includes(qtyUnit))fail('INVALID_GUEST_REQUEST');
    return {housing:line.housing,size:line.size,pack:line.pack,qty:line.qty,qtyUnit};
  });
  const owner=await digest(JSON.stringify(['owner',token,actor?.id??null])),id=await digest(owner+':request:'+body.requestKey);
  const reference=[id.slice(0,8),id.slice(8,12),id.slice(12,16),id.slice(16,20),id.slice(20,32)].join('-');
  const fingerprint=await digest(token+JSON.stringify(lines.map((l,i)=>[l,body.lines[i].price])));
  const data={fingerprint,monthlyDemand:lines};
  await sql(db,`INSERT INTO order_operation(kind,id,org_id,created_by,revision,state,data_json,created_at,updated_at)
    SELECT ?,?,'',?,1,'OPEN',?,?,? WHERE (SELECT count(*) FROM order_operation WHERE kind=? AND created_by=? AND created_at>?)<12
    ON CONFLICT(kind,id) DO NOTHING`,requestKind,reference,owner,JSON.stringify(data),now,now,requestKind,owner,firstDay(now)).run();
  const saved=await sql(db,"SELECT json_extract(data_json,'$.fingerprint') fingerprint,created_at FROM order_operation WHERE kind=? AND id=? AND created_by=?",requestKind,reference,owner).first();
  if(!saved)fail('REQUEST_LIMIT',429);
  if(saved.fingerprint!==fingerprint||saved.created_at<=firstDay(now))fail('REQUEST_KEY_CONFLICT',409);
  return {reference};
}

export async function guestPreview(db,request,reference,now,actor){
  const token=device(request);
  if(!token||!uuid.test(reference))return empty();
  const row=await sql(db,`SELECT json_extract(data_json,'$.issued.preview') preview FROM order_operation
     WHERE kind=? AND id=? AND created_by=? AND state='ISSUED' AND updated_at<=? AND created_at>?
     AND json_extract(data_json,'$.issued.expiresAt')>?`,requestKind,reference,await digest(JSON.stringify(['owner',token,actor?.id??null])),now,firstDay(now),now).first();
  const preview=row?.preview&&JSON.parse(row.preview);
  if(!preview)return empty();
  if(['offer-low','offer-mid','offer-high','near'].includes(preview.band)&&preview.direction==='unknown')return {band:preview.band,direction:'unknown'};
  if(['medium','wide'].includes(preview.band)&&['lower','higher'].includes(preview.direction))return {band:preview.band,direction:preview.direction};
  return empty();
}

const offerScope=`FROM r3_price_version v JOIN r3_price_scope s ON s.supplier_id=v.supplier_id AND s.origin_id=json_extract(v.policy_json,'$.originId')
 AND s.product_id=json_extract(v.policy_json,'$.productId') AND s.active=1
 JOIN ${workingMemberships} m ON m.actor_id=? AND m.org_id=v.supplier_id AND m.site_id='' AND m.role='OPERATOR' AND m.active=1
 WHERE v.status='APPROVED' AND json_extract(v.policy_json,'$.effectiveFrom')<=? AND
 (json_extract(v.policy_json,'$.effectiveTo') IS NULL OR json_extract(v.policy_json,'$.effectiveTo')>=?)`;
export async function guestQuoteDesk(db,actor,body,now){
  if(!actor?.id||!(await sql(db,'SELECT 1 ok WHERE '+opsGrant,actor.id,actor.id).first()))fail('ACCESS_REQUIRED',403);
  const expiry=new Date(Date.parse(now)+week).toISOString();
  if(!body){
    const requests=(await sql(db,`SELECT id reference,state,json_extract(data_json,'$.monthlyDemand') demand FROM order_operation
      WHERE kind=? AND created_at>? ORDER BY created_at DESC LIMIT 100`,requestKind,firstDay(now)).all()).results;
    const versions=(await sql(db,'SELECT v.id,v.policy_json '+offerScope+' ORDER BY v.updated_at DESC LIMIT 200',actor.id,now,expiry).all()).results;
    return {requests:requests.map(r=>({reference:r.reference,issued:r.state==='ISSUED',lines:JSON.parse(r.demand)})),offers:versions.flatMap(v=>{
      const p=JSON.parse(v.policy_json);
      return p.matrix&&p.performance.basis==='DELIVERY'?[{id:v.id,label:p.displayName||p.productId,packSize:p.packSize,shell:p.matrix.shell,grades:p.matrix.grades.map(({id,name})=>({id,name}))}]:[];
    })};
  }
  if(!only(body,['reference','serviceDate','region','zip','lines','comparison'])||!uuid.test(body.reference)||!/^\d{4}-\d{2}-\d{2}$/.test(body.serviceDate)||
    !/^\d{10}$/.test(body.region)||!/^\d{5}$/.test(body.zip)||!Array.isArray(body.lines)||!body.lines.length||body.lines.length>20)fail('INVALID_GUEST_ISSUE');
  const row=await sql(db,'SELECT state,data_json FROM order_operation WHERE kind=? AND id=? AND created_at>?',requestKind,body.reference,firstDay(now)).first();
  if(!row)fail('REQUEST_UNAVAILABLE',404);
  const data=JSON.parse(row.data_json);
  const inputs=body.lines.map(l=>{
    if(!only(l,['versionId','deliveryQty','packing'])||typeof l.versionId!=='string'||l.versionId.length>100||
       !Number.isSafeInteger(l.deliveryQty)||l.deliveryQty<1||!['raw','packed'].includes(l.packing))fail('INVALID_GUEST_DELIVERY');
    return [l.versionId,l.deliveryQty,l.packing];
  });
  const proof=body.comparison;
  if(proof!==undefined&&(!only(proof,['confirmed','total','sourceRef'])||proof.confirmed!==true||
    typeof proof.total!=='string'||!/^[1-9]\d{0,11}$/.test(proof.total)||typeof proof.sourceRef!=='string'||!/^[a-zA-Z0-9._-]{1,80}$/.test(proof.sourceRef)))fail('INVALID_COMPARISON_PROOF');
  const descriptor=proof?[proof.sourceRef,proof.total]:null;
  const issueHash=await digest(JSON.stringify([actor.id,body.region,body.zip,body.serviceDate,inputs,descriptor]));
  if(row.state==='ISSUED'){if(data.issued.issueHash!==issueHash)fail('ALREADY_ISSUED',409);return {issued:true};}
  if(data.monthlyDemand.length!==inputs.length)fail('REQUEST_LINES_CHANGED');
  const versions=[],lines=[];
  for(const [i,[id,qty,packing]] of inputs.entries()){
    const v=await sql(db,'SELECT v.* '+offerScope+' AND v.id=?',actor.id,now,expiry,id).first();
    if(!v)fail('OFFER_UNAVAILABLE');
    const p=JSON.parse(v.policy_json),demand=data.monthlyDemand[i];
    const grades=p.matrix?.grades?.filter(g=>g.name===demand.size);
    if(String(p.packSize)!==demand.pack||p.matrix?.shell!==demand.housing||grades?.length!==1||
       p.performance.basis!=='DELIVERY'||!['tray','pack'].includes(p.unit)||
       versions.some(other=>other.policy.supplierId!==p.supplierId))fail('OFFER_SCOPE_MISMATCH');
    if(!versions.some(other=>other.id===id))versions.push({id,revision:v.revision,policy:p,status:'APPROVED',approvedBy:v.approved_by,approvedAt:v.approved_at,approvalId:id+':'+v.revision});
    lines.push({id:'line-'+i,siteId:'guest-destination',shipmentId:'guest-delivery',productId:p.productId,versionId:id,unit:p.unit,
      deliveryQty:qty,grade:grades[0].id,packing,serviceDate:body.serviceDate,region:body.region,regionVersion:p.delivery.regionVersion,zip:body.zip});
  }
  let comparison=null;
  if(proof){
    const basis={periodId:body.serviceDate,cadenceId:'one-delivery',deliveryTermsId:body.reference,costBasisId:'delivered-tax-shipping-discount'};
    comparison={total:proof.total,context:{source:{id:proof.sourceRef,observedAt:now},proposed:basis,current:{...basis,currency:'KRW',
      lines:lines.map(({siteId,productId,region,unit,deliveryQty})=>({siteId,productId,region,unit,quantity:String(deliveryQty)}))}}};
  }
  const {customer,issuer}=simulateSupplyQuote({asOf:now,lines,versions,comparison,issue:true,requestId:body.reference});
  if(proof&&customer.quotes?.[0]?.comparisonEligibility!=='ELIGIBLE')fail('COMPARISON_UNCONFIRMED');
  const preview=issuedQuoteBand({id:body.reference,status:'ISSUED',issuedAt:now,expiresAt:issuer.expiresAt,response:customer},now);
  if(preview.band==='neutral')fail('PRICE_NOT_CONFIRMED');
  const issued=JSON.stringify({preview,expiresAt:issuer.expiresAt,issueHash,versions:versions.map(v=>[v.id,v.revision])});
  const pins=JSON.stringify(versions.map(v=>[v.id,v.revision]));
  const allApproved=`(SELECT count(DISTINCT v.id) ${offerScope} AND EXISTS(SELECT 1 FROM json_each(?) pin
    WHERE json_extract(pin.value,'$[0]')=v.id AND json_extract(pin.value,'$[1]')=v.revision))=?`;
  const result=await sql(db,`UPDATE order_operation SET state='ISSUED',revision=revision+1,updated_at=?,data_json=json_set(data_json,'$.issued',json(?))
    WHERE kind=? AND id=? AND state='OPEN' AND ${opsGrant} AND ${allApproved}`,now,issued,requestKind,body.reference,actor.id,actor.id,actor.id,now,expiry,pins,versions.length).run();
  if(!result.meta?.changes){
    const existing=await sql(db,"SELECT json_extract(data_json,'$.issued.issueHash') hash FROM order_operation WHERE kind=? AND id=?",requestKind,body.reference).first();
    if(existing?.hash!==issueHash)fail('ISSUE_CONFLICT',409);
  }
  return {issued:true};
}
