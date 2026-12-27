// The signed reviewer, never a PIN or a displayed email, establishes identity.
// Limit attempts atomically across sessions. CAS prevents stale updates.
const enc=new TextEncoder();
const decode=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const encode=value=>btoa(String.fromCharCode(...new Uint8Array(value)));
async function keyFor(secret,subject,pin,salt){
  const mac=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const seed=await crypto.subtle.sign('HMAC',mac,enc.encode('order.qa.pin.v1/'+subject+'/'+pin));
  const key=await crypto.subtle.importKey('raw',seed,'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:100000,hash:'SHA-256'},key,
    {name:'HMAC',hash:'SHA-256',length:256},false,['sign','verify']);
}
export async function handlePin({db,env,subject,now,body,asJson}){
  const secret=env.IA_OWNER_SESSION_KEY,context=enc.encode('qa-pin/check/'+subject);
  const {action,pin,previous,confirm}=body;
  const format=value=>typeof value==='string'&&/^\d{6}$/.test(value);
  const reject=(status=403)=>asJson({error:'PIN_UNAVAILABLE'},status,status===429?{'Retry-After':'900'}:{});
  if(typeof secret!=='string'||secret.length<32)return reject(503);
  if(action==='status'){
    const row=await db.prepare('SELECT created,updated FROM qa_pin WHERE actor=?').bind(subject).first();
    return asJson({registered:!!row,...row});
  }
  if(!['register','change','delete','verify'].includes(action)||!format(pin))return reject(400);
  if(['change','register'].includes(action)&&(pin!==confirm||previous===pin))return reject(400);
  if(action==='change'&&!format(previous))return reject(400);
  let row;
  if(action!=='register'){
    row=await db.prepare(`UPDATE qa_pin SET attempts=CASE WHEN retry<=? THEN 1 ELSE attempts+1 END,
      retry=CASE WHEN retry<=? THEN ? ELSE retry END WHERE actor=? AND (attempts<5 OR retry<=?)
      RETURNING verifier,salt,created,updated`).bind(now,now,now+900000,subject,now).first();
    if(!row)return reject(429);
    const key=await keyFor(secret,subject,action==='change'?previous:pin,decode(row.salt));
    if(!await crypto.subtle.verify('HMAC',key,decode(row.verifier),context))return reject();
    if(action==='delete'||action==='verify'){
      const sql=action==='delete'?'DELETE FROM qa_pin':'UPDATE qa_pin SET attempts=0,retry=0';
      if(!(await db.prepare(sql+' WHERE actor=? AND verifier=? RETURNING actor').bind(subject,row.verifier).first()))return reject(409);
      return asJson(action==='delete'?{registered:false}:{maskedEmail:'or***@example.com'});
    }
  }
  const salt=crypto.getRandomValues(new Uint8Array(24));
  const verifier=encode(await crypto.subtle.sign('HMAC',await keyFor(secret,subject,pin,salt),context));
  const result=row?await db.prepare('UPDATE qa_pin SET salt=?,verifier=?,updated=?,attempts=0,retry=0 WHERE actor=? AND verifier=? RETURNING created,updated').bind(encode(salt),verifier,now,subject,row.verifier).first():
    await db.prepare('INSERT INTO qa_pin(actor,salt,verifier,created,updated) VALUES(?,?,?,?,?) ON CONFLICT(actor) DO NOTHING RETURNING created,updated').bind(subject,encode(salt),verifier,now,now).first();
  return result?asJson({registered:true,...result}):reject(409);
}
