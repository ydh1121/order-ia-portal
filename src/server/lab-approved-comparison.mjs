// Only called inside an authenticated, namespaced operator run. No offer
// creation, buyer issuance, notifications or client-supplied price policies.
import {workingMemberships} from './product-account-context.mjs';
import {simulateSupplyQuote,PolicyError} from './order-engine/calculation/supply-policy.mjs';
import {exact,compare} from './order-engine/calculation/exact.mjs';

const invalid=()=>{throw Object.assign(Error('COMPARISON_INPUT_INVALID'),{status:400});};
const order=(a,b)=>compare(exact(a.total),exact(b.total));
const keyFor=(p,grade,packing)=>JSON.stringify([p.productId,p.groupId,p.unit,p.packSize,p.packaging,
 p.matrix?.shell,grade?.name,packing,p.currency,p.rounding]);

export function compareApprovedPolicies(offers,destinations,input,now){
 const catalog=new Map();
 for(const v of offers){
  const p=v.policy;
  if(v.status!=='APPROVED'||!v.approvedBy||!v.approvedAt||v.approvedAt>now||
     p.effectiveFrom>now||p.effectiveTo&&p.effectiveTo<=now)continue;
  // A tray measure, shell identification and grade must agree before comparing.
  if(p.unit!=='tray'||!p.matrix?.grades?.length)continue;
  for(const grade of p.matrix.grades)for(const packing of ['raw','packed']){
   const key=keyFor(p,grade,packing);
   const shell=p.matrix.shell==='unspecified'?'난각 미지정':'난각 '+p.matrix.shell+'번';
   const label=[p.displayName||p.productId,shell,grade.name,p.packSize+'구',packing==='raw'?'원란':'포장'].join(' · ');
   if(!catalog.has(key))catalog.set(key,{label,items:[]});
   catalog.get(key).items.push({v,grade:grade.id,packing});
  }
 }
 const sites=destinations.map(d=>({key:JSON.stringify([d.org_id,d.site_id]),label:d.site_id+' · '+d.region_code}));
 if(!input)return {sites,products:[...catalog].map(([key,{label}])=>({key,label}))};
 const {sku,site,quantity,date}=input;
 if(Object.keys(input).some(k=>!['sku','site','quantity','date'].includes(k))||
   !Number.isSafeInteger(quantity)||quantity<1||quantity>1e9||typeof date!=='string'||
   !/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)invalid();
 const destination=destinations[sites.findIndex(s=>s.key===site)],group=catalog.get(sku);
 if(!destination||!group)throw Object.assign(Error('COMPARISON_SELECTION_CHANGED'),{status:409});
 const eligible=[],excluded=[];
 for(const {v,grade,packing} of group.items){
  const p=v.policy,identity={supplier:v.supplierName||p.supplierId,supplierId:p.supplierId,version:v.id};
  try{
   const line={id:'item',shipmentId:'delivery',siteId:destination.site_id,versionId:v.id,productId:p.productId,
    unit:p.unit,grade,packing,serviceDate:date,deliveryQty:quantity,region:destination.region_code,
    regionVersion:destination.region_version,zip:destination.postcode};
   const {customer,issuer}=simulateSupplyQuote({asOf:now,issue:true,lines:[line],versions:[v]});
   eligible.push({...identity,total:customer.quotes[0].total.decimal,unit:issuer.selected[0].unitPrice,
    shipping:issuer.shipping,tax:issuer.tax,goods:issuer.merchandise});
  }catch(e){
   if(!(e instanceof PolicyError))throw e;
   excluded.push({...identity,reason:e.message});
  }
 }
 eligible.sort(order);
 const suppliers=new Set(eligible.map(o=>o.supplierId)).size;
 for(const row of eligible)row.lowest=suppliers>1&&order(row,eligible[0])===0;
 return {quantity,date,suppliers,eligible,excluded};
}

export async function readApprovedComparison(db,actorId,input,now){
 const read=sql=>db.prepare(sql).bind(actorId);
 // Read whole comparable policies in one query, never N requests per supplier.
 const policies=read(`SELECT v.id,v.revision,v.status,v.approved_by,v.approved_at,v.policy_json,
  json_extract(c.definition,'$.supplierName') supplier_name FROM r3_price_version v
  JOIN r3_price_scope sc ON sc.supplier_id=v.supplier_id AND sc.active=1
    AND sc.origin_id=json_extract(v.policy_json,'$.originId') AND sc.product_id=json_extract(v.policy_json,'$.productId')
  JOIN r3_price_catalog c USING(supplier_id,origin_id,product_id)
  WHERE v.status='APPROVED' AND v.supplier_id=json_extract(v.policy_json,'$.supplierId')
   AND EXISTS (SELECT 1 FROM ${workingMemberships} m WHERE m.actor_id=? AND m.org_id=v.supplier_id
    AND m.active=1 AND m.site_id='' AND m.role='OPERATOR') LIMIT 201`);
 const destinations=read(`SELECT d.* FROM r3_price_destination d JOIN r3_business_site s USING(org_id,site_id)
  WHERE s.verification='VERIFIED' AND EXISTS (SELECT 1 FROM ${workingMemberships} m
   WHERE m.actor_id=? AND m.org_id=d.org_id AND m.active=1 AND m.site_id='' AND m.role='OPERATOR') LIMIT 201`);
 const [{results:offers},{results:sites}]=await db.batch([policies,destinations]);
 if(offers.length>200||sites.length>200)throw Object.assign(Error('COMPARISON_SCOPE_TOO_LARGE'),{status:422});
 return compareApprovedPolicies(offers.map(v=>({id:v.id,status:v.status,policy:JSON.parse(v.policy_json),
   approvalId:v.id+':'+v.revision,approvedAt:v.approved_at,approvedBy:v.approved_by,supplierName:v.supplier_name})),sites,input,now);
}
