import {DatabaseSync} from 'node:sqlite';
import {mkdir,chmod} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

export async function readPages(get,{since,release='MSG0585-R3'}) {
  const items=[],seen=new Set();let until,offset=0;
  for(;;){
    const query=new URLSearchParams({release,...(since===null?{initial:'1'}:{since:String(since)})});
    if(until!==undefined){query.set('until',String(until));query.set('offset',String(offset));}
    const page=await get(query);
    if(page.release!==release||page.since!==(since??0)||page.initial!==(since===null)||!Number.isSafeInteger(page.until)||page.until<(since??0)
      ||(until!==undefined&&page.until!==until)||!Array.isArray(page.items)||typeof page.hasMore!=='boolean')throw Error('Invalid QA audit snapshot');
    until=page.until;
    for(const item of page.items){
      const key=JSON.stringify([item.origin,item.id]);
      if(seen.has(key))throw Error('Duplicate QA opinion across pages');
      seen.add(key);items.push(item);
    }
    if(page.offset!==offset||!Number.isSafeInteger(page.scanned)||page.scanned<0||page.scanned>40||page.scanned<page.items.length)throw Error('Missing QA audit page');
    if(!page.hasMore)break;
    if(!Number.isSafeInteger(page.nextOffset)||page.nextOffset<=offset||page.nextOffset!==offset+page.scanned)throw Error('Missing QA audit page');
    offset=page.nextOffset;
  }
  return {release,since,until,items};
}

export function openHandoff(file) {
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS qa_cursor(source TEXT PRIMARY KEY,cursor INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS qa_batch(source TEXT NOT NULL,until INTEGER NOT NULL,content TEXT NOT NULL,PRIMARY KEY(source,until));`);
  return db;
}
export function persistBatch(db,source,expected,batch){
  db.exec('BEGIN IMMEDIATE');
  try{
    const current=db.prepare('SELECT cursor FROM qa_cursor WHERE source=?').get(source)?.cursor??null;
    if(current!==expected)throw Error('QA cursor advanced elsewhere; reread from the saved cursor');
    if(batch.until!==current){
      db.prepare('INSERT INTO qa_batch VALUES(?,?,?)').run(source,batch.until,JSON.stringify(batch));
      db.prepare('INSERT INTO qa_cursor VALUES(?,?) ON CONFLICT(source) DO UPDATE SET cursor=excluded.cursor').run(source,batch.until);
    }
    db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}
}

async function main() {
  const {values}=parseArgs({options:{state:{type:'string'},from:{type:'string'},initial:{type:'boolean'},
    origin:{type:'string',default:'https://order-ia-portal.pages.dev'},'report-only':{type:'boolean'}}});
  const url=new URL(values.origin);
  if(url.protocol!=='https:'||!/^([a-z0-9-]+\.)?order-ia-portal\.pages\.dev$/.test(url.hostname)||url.username||url.password||url.port||url.pathname!=='/')throw Error('Use the authenticated Order research QA origin');
  if(!values.state||values.initial&&values.from!==undefined||values.from!==undefined&&(!/^\d+$/.test(values.from)||!Number.isSafeInteger(Number(values.from))))throw Error('Use --state FILE and, on first run, exactly one of --from CURSOR or --initial');
  const cookie=process.env.ORDER_QA_SESSION_COOKIE;
  if(!cookie)throw Error('Provide an authenticated owner session in ORDER_QA_SESSION_COOKIE');
  const file=resolve(values.state);await mkdir(dirname(file),{recursive:true,mode:0o700});
  process.umask(0o077);const db=openHandoff(file);await chmod(file,0o600);
  try{
    const release='MSG0585-R3',source=url.origin+'/api/ia/r3-qa/feedback-audit#'+release;
    const stored=db.prepare('SELECT cursor FROM qa_cursor WHERE source=?').get(source)?.cursor??null;
    if(stored===null&&!values.initial&&values.from===undefined)throw Error('New handoff needs the known QA cursor or an explicit initial active-only audit');
    if(stored!==null&&(values.initial||values.from!==undefined&&Number(values.from)!==stored))throw Error('Use the saved QA cursor for subsequent runs');
    const since=stored??(values.initial?null:Number(values.from));
    const batch=await readPages(async query=>{
      const endpoint=new URL('/api/ia/r3-qa/feedback-audit',url);endpoint.search=query;
      const res=await fetch(endpoint,{headers:{Cookie:cookie,Accept:'application/json'},redirect:'error'});
      if(!res.ok)throw Error('QA audit returned HTTP '+res.status);return res.json();
    },{since,release});
    if(!values['report-only'])persistBatch(db,source,stored,batch);
    process.stdout.write(JSON.stringify(batch)+'\n');
  }finally{db.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await main();
