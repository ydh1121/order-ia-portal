// Only the designated demonstration routes use these fixed records. The
// clock and purchase list come from the caller, never from an account store.
export function reviewBuyerExamples(route,now,purchases){
  if(route.screen==='saved-quote'){
    const date=offset=>new Date(now+offset*86400000).toISOString().slice(0,10)+'T09:00:00Z';
    const pass=(id,businessName,days,total,...items)=>({
      id:'example-'+id,businessName,issued_at:date(days-7),expires_at:date(days),total,
      lines:items.map(([productName,quantity])=>({productName,quantity,unit:'tray'}))
    });
    return {businesses:[],quotes:[
      pass(1,'오더 종로점',2,'234000',['특란 30구',40]),
      pass(2,'오더 광화문점',5,'332000',['대란 30구',40],['특란 30구',20]),
      pass(3,'오더 종로점',-5,null,['특란 30구',30]),
      pass(4,'오더 광화문점',-12,null,['대란 30구',60]),
      pass(5,'오더 종로점',-19,null,['대란 30구',30],['특란 30구',20]),
      pass(6,'오더 광화문점',-26,null,['왕란 30구',20])
    ]};
  }
  if(route.screen==='profile'){
    const day=offset=>new Date(now+9*3600000+offset*86400000).toISOString().slice(0,10);
    const scheduled=purchases.map((order,index)=>({...order,product:index%2?'무항생제 특란 30구':'신선 대란 30구',serviceDate:day(index+1)}));
    const pending=['서초점','강남점','삼성점'].map((businessName,index)=>({kind:'delivery',state:'SETTLEMENT_REVIEW',businessName,
      id:'settlement-'+index,updated_at:day(-index),order_id:scheduled[index]?.id}));
    return {purchases:scheduled,cases:pending};
  }
  function directoryExample({state,mode}){
    if(['guest','member-empty','incomplete'].includes(state))return [];
    // A single saved site auto-fills and commits the simple region. These
    // add-site previews need a blank member directory before the editor opens.
    if(mode==='simple'&&['new-site','address-search'].includes(state))return [];
    const name=state==='long-name'?'오더 연구 매장 서울 종로구 중앙시장 본점 별관 2층 식자재 입고 담당 사업장':'오더 종로점';
    const base={id:'qa-review-jongno',revision:1,updatedAt:'2026-12-13T00:00:00.000Z',profile:{
      name,road:'서울특별시 종로구 세종대로 175',postal:'03172',detail:'검토용 매장',contactName:'담당자',contactPhone:'010-0000-0000',
      storePhone:'',email:'',dropoff:'',jibun:'',region:'서울특별시 종로구',providerId:'',addressProvider:'',
      regionSelection:{rootCode:'1100000000',leafCode:'1111000000',rootLabel:'서울특별시',leafLabel:'종로구',referenceVersion:'kr-legal-region-code-20261001-observed-20261112'}
    }};
    if(state!=='saved-picker')return [base];
    // The selected sites can span folders and include an unfiled branch.
    // These are local examples only, and use the same role API as management.
    return [
      ['직영점','종로점'],['직영점','종로 2호점'],['직영점','광화문점'],
      ['가맹점','세종로점'],['가맹점','사직점'],['가맹점','통인점'],
      ['가맹점','서촌점'],['','종로 물류센터']
    ].map(([folder,branch],index)=>({...base,id:base.id+'-'+index,
      profile:{...base.profile,folder,name:'오더 '+branch,detail:'검토용 '+(index+1)+'호'}}));
  }
  if(route.screen==='store-settings'){
    const state=route.state==='empty'?'member-empty':route.state==='long'?'long-name':'saved-picker';
    return directoryExample({state}).map((r,i)=>({...r,profile:{...r.profile,detail:(i+1)+'층'}}));
  }
  return directoryExample(route);
}

/** Environment composition. Product navigation and forms do not import this
 * fixture implementation. Promotion supplies the real transport at this seam. */
export function createResearchEnvironment(config, installFixture, installAdapter, readExample) {
  // Draft schema, rather than a deploy hash, owns an ordinary research session.
  // Explicit review scenarios use the quote workspace's separate fixture scope.
  // Supplied only by Pages after validating this owner, active run and persona.
  const run=config.accountRun;
  // A copied URL replays only a sealed example in a separate fixture namespace.
  // It carries no QA bridge, customer session or server-issued lab persona.
  const address=new URLSearchParams(globalThis.location?.search);
  const singlePreview=!run&&!config.inspect&&address.get('preview')==='single'&&
    address.get('view')==='research-r3'&&(!address.has('build')||address.get('build')===config.build);
  const reviewExample=config.inspect||singlePreview;
  const guestPreview=route=>route.screen==='q1'&&route.state==='guest'||
    route.screen==='session-access'&&['expired','signed-out','oauth-cancel','unverified','draft'].includes(route.state);
  const namespace=run?'research:lab:'+run.runId+':'+run.persona:singlePreview?'research:single:'+config.build.slice(0,16):config.inspection?.version==='recorded'?'research:recorded:'+config.build.slice(0,16):'research:v1', storageKey='order-research-session-v1:'+namespace;
  let adapter=null, session=null, saved=null,ownerSession=null,scenarioBackup=null;
  try{saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');}catch{}
  let directoryBackup=null, accountBackup=null;
  const persist=()=>{
    if(!adapter?.fixture)return;
    const value=adapter.fixture.inspect(),active=scenarioBackup||value.data;
    const data=accountBackup?{...active,...accountBackup}:active;
    const controls=directoryBackup?.controls||value.controls;
    try{sessionStorage.setItem(storageKey,JSON.stringify({controls:{...controls,scenario:'normal'},
      data:directoryBackup?{...data,businesses:directoryBackup.businesses}:data,selectedPurchaseId:value.selectedPurchaseId}));}catch{}
  };
  // One price ledger per research app. Opening the chart first must read
  // the same applied versions as opening the editor first.
  let priceStore=null,priceLoading=null,disposed=false;
  async function prices(scenario='normal'){
    if(disposed)throw new DOMException('Research session closed','AbortError');
    if(priceStore)return priceStore;
    if(run){
      if(!adapter)throw Error('PRICE_SESSION_REQUIRED');
      priceStore={request:(path,body,{signal}={})=>adapter.priceRequest(path,body,signal),inspect:()=>({mode:'lab'})};
      return priceStore;
    }
    if(!priceLoading){
      const url=new URL((config.assetBase||'/ia/research-assets/')+'research/price-integrations.mjs',location.href);
      if(url.origin!==location.origin)throw Error('RESEARCH_PRICE_ASSET_ORIGIN');
      priceLoading=import(url.href).then(source=>{
        if(disposed)throw new DOMException('Research session closed','AbortError');
        priceStore=source.createResearchPriceStore({scenario,now:new Date().toISOString()});
        return priceStore;
      }).catch(error=>{priceLoading=null;throw error;});
    }
    return priceLoading;
  }
  return {kind:run?'research-lab':'research-fixture',namespace,singlePreview,
    // The review account is deliberately separate from real credentials,
    // authenticated lab personas and the portal owner's session. Ordinary
    // addresses and passwords never enter this request, storage or logs.
    async loginFixture(root,signal){
      const failed={confirmed:false,error:'AUTH_PROVIDER_UNAVAILABLE'};
      if(run||!adapter?.fixture||config.inspection?.version==='recorded')return failed;
      const address=root.querySelector('[name=email]').value.trim().toLowerCase();
      const sample=['my@order.ooo','buyer@example.com'].includes(address)?'buyer':'missing';
      const password=root.querySelector('[name=password]').value;
      const code=sample==='buyer'&&/^OrderQA![0-9]{4}$/.test(password)?password:'';
      const settings={credentials:'same-origin',cache:'no-store',redirect:'error',signal};
      try{
        const session=await fetch('/api/ia/auth/me',settings);
        if(!session.ok)return failed;
        const {csrf}=await session.json();if(!csrf)return failed;
        const response=await fetch('/api/ia/research-login',{...settings,method:'POST',
          headers:{'Content-Type':'application/json','X-IA-CSRF':csrf},body:JSON.stringify({sample,code})});
        if(!response.ok&&response.status!==429)return failed;
        const result=await response.json();
        if(signal?.aborted||disposed)return failed;
        if(response.ok&&result?.confirmed===true&&result.fixture===true&&sample==='buyer'){
          adapter.fixture.configure({authenticated:true,persona:'buyer'});persist();return result;
        }
        return {...result,confirmed:false};
      }catch{return failed;}
    },
    priceWorkspace:{
      async createTransport({scenario='normal'}={}){
        const store=await prices(scenario);
        if(store.setScenario&&store.inspect().scenario!==scenario)store.setScenario(scenario);
        // The form owns this view. The enclosing session owns the ledger.
        const {destroy,...view}=store;
        return view;
      },
      async readChart(query={},options={}){
        const store=await prices();
        options.signal?.throwIfAborted();
        const params=new URLSearchParams();
        for(const key of ['shell','grade','from','to'])if(query[key])params.set(key,query[key]);
        return store.request('/workspace/chart?'+params,undefined,options);
      }
    },
    regular:{address:{configured:true,fetcher:async(_url,settings={})=>{
      ownerSession??=fetch('/api/ia/auth/me',{credentials:'same-origin',cache:'no-store',redirect:'error'}).then(async response=>{if(!response.ok)throw Error('ADDRESS_SESSION_REQUIRED');const value=await response.json();if(typeof value.csrf!=='string')throw Error('ADDRESS_SESSION_REQUIRED');return value;}).catch(error=>{ownerSession=null;throw error;});
      const identity=await ownerSession,headers=new Headers(settings.headers);headers.set('X-IA-CSRF',identity.csrf);
      return fetch('/api/ia/research-address',{...settings,credentials:'same-origin',headers});
    }}},
    async createAdapter({initial,navigate,signal}){
      if(adapter)return adapter;
      if(run){
        adapter=installAdapter(run,{signal,navigate:(screen,state)=>navigate(typeof screen==='object'?screen:{screen,state})});
        await adapter.ready;return adapter;
      }
      session={...initial,fixture:saved?{...saved.controls,data:saved.data,selectedPurchaseId:saved.selectedPurchaseId}:config.fixture||{}};
      // Product deep links carry no membership grant. Only explicit review
      // examples can supply a synthetic buyer for the detailed form.
      if(!saved&&(initial.screen==='quote-result'&&initial.state==='locked-guest'||
          !reviewExample&&initial.kind==='quote'&&initial.mode==='detailed')){
        session.fixture={authenticated:false,persona:'guest',...session.fixture};
      }
      if(guestPreview(initial))session.fixture={...session.fixture,authenticated:false,persona:'guest'};
      adapter=installFixture(session,(context,options)=>installAdapter(context,{...options,navigate:(screen,state)=>navigate(typeof screen==='object'?screen:{screen,state}),onOperation(operation){options.onOperation?.(operation);persist();}}));
      adapter.fixture.useConsultationPass=(pass,owner)=>{
        const scope={org_id:'qa-store',site_id:'qa-site'};
        const issued={...scope,businessName:pass.site,issued_at:pass.date.replaceAll('.','-'),expires_at:'2099-12-31T00:00:00.000Z'};
        const workspace={businesses:[{...scope,businessName:pass.site}],products:[],quotes:[
          {...issued,id:pass.id,productName:pass.lines.map(line=>line[0]).join(' · '),reviewPassId:pass.id},
          {...issued,id:'qa-existing-quote',productName:'계란 납품 견적',serviceDate:'2026-11-21'}
        ]};
        session.reviewConsultationWorkspace=workspace;
        owner.addEventListener('abort',()=>{if(session.reviewConsultationWorkspace===workspace)delete session.reviewConsultationWorkspace;},{once:true});
      };
      signal.addEventListener('abort',persist,{once:true});return adapter;
    },
    async readSavedQuotes(state,signal){
      // Real lab runs always read the buyer's scoped projection. Review
      // fixtures are local to this view and never enter purchase/role storage.
      const sample=!run&&adapter.fixture?.inspect().source.kind==='dummy';
      if(sample&&(state==='denied'||adapter.context.persona!=='buyer'))throw Object.assign(Error('ACCESS_DENIED'),{status:403});
      if(sample&&state==='empty')return {quotes:[],businesses:[],emptyExample:true};
      const source=await adapter.roleRequest('/workspace',null,signal);
      if(!sample||source.quotes?.length!==1||source.quotes[0].id!=='qa-existing-quote')return source;
      return readExample({screen:'saved-quote',state},Date.now());
    },
    // The product session is scoped to a fixture or an isolated run. Never
    // sign the reviewer out of the IA portal or change its identity cookie.
    endSession(destination){
      if(run){
        const url=new URL('/ia',location.origin);
        url.search=new URLSearchParams({view:'research-r3',labRun:run.runId,persona:'guest',
          screen:destination.screen,state:destination.state,variant:destination.variant,mode:destination.mode}).toString();
        location.replace(url.href);return 'redirect';
      }
      adapter.fixture.configure({authenticated:false,persona:'guest'});
      persist();return 'guest';
    },
    async configure(route,current,fixture){
      if(run)return;
      Object.assign(session,route);
      const authenticated=['login','signup','otp','password','terms'].includes(route.screen)?['success','verified'].includes(route.state)||route.screen==='login'&&route.state==='closed':route.screen==='onboarding'?route.state.startsWith('member-'):!(route.screen==='account-settings'&&route.state==='closed')&&route.state!=='qa-guest'&&!(route.screen==='quote-result'&&route.state==='locked-guest')&&!(route.screen==='price-workspace'&&route.state==='guest');
      if(guestPreview(route))fixture={...fixture,authenticated:false,persona:'guest'};
      const scenario=({'qa-loading':'loading','qa-error':'error','qa-empty':'empty'})[route.state]||'normal';
      // Campaign is a delivery channel of the supplier in this in-memory
      // fixture. Do not introduce a new account grant or a server persona.
      if(route.screen==='onboarding'&&fixture?.persona==='campaign'){
        const purchase=current.fixture.inspect().data.purchases.find(item=>item.channel==='campaign');
        fixture={...fixture,persona:'supplier',selectedPurchaseId:purchase?.id??null};
      }
      // Review-only role examples must never replace a saved directory. Leave
      // other fixture data live and restore this slice on the next selection.
      const storeExample=reviewExample&&route.screen==='store-settings'&&['list','edit','modify','long','unverified','detail','empty'].includes(route.state);
      const siteReview=storeExample||reviewExample&&route.screen==='q3'&&['guest','member-empty','member-saved','saved-picker','new-site','new-site-save','duplicate-site','no-sites','address-search','long-name','incomplete'].includes(route.state);
      if(directoryBackup&&!siteReview){
        current.fixture.configure({data:{businesses:directoryBackup.businesses}});
        directoryBackup=null;
      }
      const selectedScenario=fixture?.scenario||scenario;
      if(accountBackup){
        current.fixture.configure({data:accountBackup});
        accountBackup=null;
      }
      if(selectedScenario==='empty'&&!scenarioBackup)scenarioBackup=current.fixture.inspect().data;
      const restore=selectedScenario!=='empty'&&scenarioBackup?scenarioBackup:null;
      // This sample has linked methods and no orders. Keep the user's
      // fixture separate so withdrawal cannot alter other review states.
      const accountReview=reviewExample&&selectedScenario==='normal'&&!fixture?.data&&
        (route.screen==='profile'&&(['menu','default','personal','profile-menu','account','connections'].includes(route.state)||route.state.startsWith('recovery-register-'))||
        route.screen==='account-settings'&&route.state==='withdraw');
      if(accountReview){
        const {account,purchases}=restore||current.fixture.inspect().data;
        accountBackup={account,purchases};
        const profile={name:'오더 회원',phone:'010-0000-0000',email:'member@example.invalid',emailLogin:true,connections:['kakao','naver','google'],
          connectedAt:{kakao:'2026-09-18',naver:'2026-10-22',google:'2026-11-12'}};
        fixture={...fixture,data:{...restore,account:{revision:1,state:'ACTIVE',profile},purchases:[]}};
      }
      // Keep review examples isolated from live orders and directory records.
      if(reviewExample&&selectedScenario==='normal'&&!fixture?.data&&route.screen==='profile'&&['delivery-summary','payment-summary'].includes(route.state)){
        const {purchases,cases}=restore||current.fixture.inspect().data;
        accountBackup={purchases,cases};
        const summary=readExample(route,Date.now(),purchases);
        fixture={...fixture,data:{...restore,purchases:summary.purchases,cases:[...cases,...summary.cases]}};
      }
      if(siteReview){
        const before=current.fixture.inspect();
        directoryBackup??={businesses:(restore||before.data).businesses,controls:before.controls};
        const member=route.state!=='guest';
        fixture={...fixture,authenticated:member,persona:member?'buyer':'guest',
          data:{...restore,...fixture?.data,businesses:readExample(route)}};
      }
      current.fixture.releasePending({authenticated,persona:authenticated?(route.screen.startsWith('admin-')||route.screen==='member-email-templates'||route.screen==='receipt'||route.screen==='price-workspace'?'operator':route.screen.startsWith('supplier-')?'supplier':'buyer'):'guest',scenario,...(restore?{data:restore}:{}),...(fixture||{})});
      // An explicit QA selection represents one payment method. A live
      // checkout instead keeps the order ID returned by the create operation.
      if(route.screen==='store-purchase'&&['card','cash'].includes(route.state)&&!fixture?.selectedPurchaseId){
        const target=route.state==='card'?'AWAITING_CARD':'AWAITING_CASH';
        const item=current.fixture.inspect().data.purchases.find(row=>row.status===target);
        current.selectedPurchaseId=item?.id??null;
      }
      if(restore)scenarioBackup=null;
      if(route.screen==='passes'&&route.state==='loading')current.fixture.holdNextRead('product','/purchases');
      await current.refreshSession?.();
    },
    dispose(){disposed=true;persist();priceStore?.destroy?.();adapter?.fixture?.dispose();}
  };
}
