import {mountToolbarSelect} from './toolbar-select.mjs';
import {passRows,installPassCollection as installCollection,createWalletRenderer} from '../order-engine/browser/passes.mjs';
export {passRows as researchPassRows};

function reviewRows(rows,api,adapter,renderer,state){
        if(api.reviewScenario===true&&adapter.fixture?.inspect().source.kind==='dummy'){
          // Review the published examples without mutating a purchase, its
          // receipt permissions, or the session's ordinary order collection.
          if(renderer.screen==='passes'&&state==='empty')rows=[];
          if(renderer.screen==='passes'&&state==='expired'&&!rows.some(row=>row.tone==='expired')){
            const expired=renderer.reviewPasses.find(row=>row.tone==='expired');
            rows=[...rows,expired];
          }
          if(renderer.screen==='search'&&['empty','detail'].includes(state)){
            const compound=rows.find(row=>row.lines.length>1)||renderer.reviewPasses.find(row=>row.lines.length>1);
            rows=[compound,...rows.filter(row=>row.id!==compound.id)];
          }
        }
  return rows;
}

function searchQuery(state,passes,dictionary,matches){
  const terms=[];
  const keyword=state==='suggestions'?Array.from(passes[0]?.lines?.[0]?.[0]?.trim()||dictionary.find(Boolean)||'')[0]||'':'';
  if(state==='results'&&dictionary.some(Boolean))terms.push(dictionary.find(Boolean));
  if(state==='none'){
    const first=dictionary.find(Boolean);
    if(first){
      const hits=passes.filter(row=>matches(row,[first]));
      const other=dictionary.find(term=>term&&!hits.some(row=>matches(row,[term])));
      if(other)terms.push(first,other);
    }
  }
  return {terms,keyword,suggestions:state==='suggestions',items:state==='none'?[]:passes,
    selectedId:state==='detail'?passes[0]?.id:undefined};
}

// The standalone wallet has no fixture or scene state.
export function installPassCollection(win=window,bindToolbarMenu,options={}){
  return installCollection(win,bindToolbarMenu,{mountToolbarSelect,...options});
}

export function installResearchPasses(win=window,bindToolbarMenu){
  if(win.ORDER_RESEARCH_PASSES)return win.ORDER_RESEARCH_PASSES;
  const collection=installPassCollection(win,bindToolbarMenu,{adjustRows:reviewRows,sourceName:adapter=>adapter.fixture?'qa-fixture':'service'});
  const installed={
    mount:collection.mount,
    renderer:(ui,controls,screen)=>createWalletRenderer(win,ui,controls,{screen,searchQuery}),
    destroy(){collection.destroy();delete win.ORDER_RESEARCH_PASSES;}
  };
  win.ORDER_RESEARCH_PASSES=installed;
  return installed;
}
