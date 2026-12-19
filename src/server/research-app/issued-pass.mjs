// Both the live quote renderer and the saved-quote panel use this exact card.
// Pass ONLY values already projected for the current viewer. Neither a raw
// order nor a stored quote is fetched or serialized by this presentation.
export function mountIssuedPass(doc,ticket,{
  amounts=[],validity='',onClose,onSame,expired=true,subject='',quantity='',site='',lines=[],actionLabel='동일한 조건'
}={}){
  const add=(parent,tag,name,copy)=>{
    const element=doc.createElement(tag);
    element.className='oq-'+name;
    if(copy!=null)element.textContent=String(copy);
    parent.append(element);
    return element;
  };
  const action=(parent,name,label,fn)=>{
    const button=add(parent,'button',name,label);
    button.type='button';button.onclick=fn;
    return button;
  };
  ticket.replaceChildren();
  ticket.classList.add('oq-previous-pass');
  const heading=add(ticket,'div','pass-head');
  add(heading,'strong','pass-brand','오더 패스');
  add(heading,'span','pass-status',expired?'만료':'유효');
  action(heading,'pass-close','닫기',onClose);
  const body=add(ticket,'div','pass-body');
  const front=add(body,'div','pass-face');
  const back=add(body,'div','pass-face');
  const title=subject||site||lines[0]?.productName;
  const product=lines.length>1&&!subject&&!site?title+' 외 '+(lines.length-1)+'개':title;
  const headingText=[product,quantity].filter(Boolean).join(' · ');
  if(headingText)add(front,'strong','pass-product',headingText);
  const disclosed=amounts.filter(item=>item?.value!=null&&item.value!=='');
  if(disclosed.length){
    const pair=add(front,'div','pass-pair');
    for(const {label,value} of disclosed){
      const amount=add(pair,'div','pass-amount');
      add(amount,'span','pass-label',label);
      add(amount,'strong','pass-value',value+' 원');
    }
  }else if(!headingText){
    add(front,'strong','pass-product',expired?'만료된 견적':'저장한 견적');
  }
  if(validity)add(front,'p','dialog-copy',validity);
  const list=add(back,'div','pass-lines');
  add(list,'strong','pass-product',site||'견적 정보');
  for(const {productName,quantity:qty} of lines){
    add(list,'p','pass-line',[productName,qty].filter(Boolean).join(' · '));
  }
  if(!lines.length&&headingText)add(list,'p','pass-line',headingText);
  if(!lines.length&&validity)add(list,'p','pass-line',validity);
  if(expired)add(list,'p','pass-explain',disclosed.length?'발급 당시 가격이에요. 다시 비교하면 현재 납품가를 확인할 수 있어요.':'견적 유효기간이 지났어요. 다시 비교하면 현재 납품가를 확인할 수 있어요.');
  if(!expired&&!lines.length&&!headingText&&!validity)add(list,'p','pass-explain','앞면에서 견적을 확인할 수 있어요.');
  const tools=add(ticket,'div','pass-controls');
  const flip=action(tools,'pass-flip','뒷면 보기',()=>turn(ticket.dataset.side!=='back'));
  const turn=reversed=>{
    ticket.dataset.side=reversed?'back':'front';
    flip.textContent=reversed?'앞면 보기':'뒷면 보기';
    for(const [face,hidden] of [[front,reversed],[back,!reversed]]){
      face.toggleAttribute('inert',hidden);
      face.setAttribute('aria-hidden',String(hidden));
    }
  };
  turn(false);
  if(typeof onSame==='function')action(tools,'pass-cta',actionLabel,onSame);
}

export const issuedPassCss=`
#order-single dialog.oq-dialog[data-kind=previous][open]{
  display:block;box-sizing:border-box;position:fixed;inset:0;margin:auto;border:0;
  width:min(348px,calc(100% - 32px));height:max-content;max-width:none;max-height:calc(100dvh - 36px);
  padding:0;background:transparent;border-radius:0;box-shadow:none;overflow:auto;
  color:#20272b;text-align:left;font-family:var(--font,Pretendard,sans-serif);
  filter:drop-shadow(0 14px 30px rgb(22 31 49 / 16%))
}
#order-single dialog.oq-dialog[data-kind=previous]::backdrop{background:rgb(22 31 49 / 38%);backdrop-filter:blur(7px)}
#order-single .oq-previous-pass{
  display:grid;isolation:isolate;grid-template-rows:auto auto 90px;
  border-radius:24px;background:white;overflow:hidden;text-align:left;letter-spacing:-.025em;
  mask:radial-gradient(circle 9px at 0 calc(100% - 90px),transparent 8px,#000 9px) left / 51% 100% no-repeat,
       radial-gradient(circle 9px at 100% calc(100% - 90px),transparent 8px,#000 9px) right / 51% 100% no-repeat
}
#order-single .oq-previous-pass :is(p,strong,span,div){box-sizing:border-box;line-height:1.45;margin:0}
#order-single .oq-previous-pass button{
  font:600 14px/1.35 var(--font,Pretendard,sans-serif);cursor:pointer;
  padding:0 12px;border:0;height:46px;min-width:0;letter-spacing:-.025em;
  color:#34445b;background:#f1f3f6;border-radius:12px
}
#order-single .oq-previous-pass .oq-pass-head{padding:12px 14px 12px 22px;display:flex;align-items:center;gap:10px;background:#315de6;color:white}
#order-single .oq-previous-pass .oq-pass-brand{font-size:17px;font-weight:750;display:flex;align-items:center;gap:8px}
#order-single .oq-previous-pass .oq-pass-brand::before{content:'';background:#ff8200;box-shadow:7px 0 #ffa000,14px 0 #ffc700;border-radius:50%;margin-right:14px;width:10px;height:10px}
#order-single .oq-previous-pass .oq-pass-status{display:inline-block;padding:2px 9px;background:rgb(255 255 255/.18);border-radius:30px;font-size:12px;font-weight:600}
#order-single .oq-previous-pass button.oq-pass-close{color:white;background:none;margin-left:auto;padding:0 8px;min-width:44px;height:44px}
#order-single .oq-previous-pass .oq-pass-body{position:relative;display:grid;perspective:850px;min-width:0}
#order-single .oq-previous-pass .oq-pass-face{
  display:grid;align-content:safe center;gap:18px;grid-area:1/1;min-width:0;padding:24px 22px;
  overflow-wrap:anywhere;background:white;backface-visibility:hidden;
  min-height:194px;max-height:min(340px,50dvh);overflow:auto;
  transform:rotateY(0);overscroll-behavior:contain
}
#order-single .oq-previous-pass .oq-pass-face:nth-child(2){transform:rotateY(180deg);align-content:start}
#order-single .oq-previous-pass[data-side=back] .oq-pass-face:first-child{transform:rotateY(-180deg)}
#order-single .oq-previous-pass[data-side=back] .oq-pass-face:nth-child(2){transform:rotateY(0)}
#order-single .oq-previous-pass .oq-pass-product{font-size:16px;color:#20272b;display:block}
#order-single .oq-previous-pass .oq-pass-pair{display:grid;gap:10px;min-width:0}
#order-single .oq-previous-pass .oq-pass-amount{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;text-align:left}
#order-single .oq-previous-pass .oq-pass-label{font-size:14px;color:#535f70}
#order-single .oq-previous-pass .oq-pass-value{font-size:19px;font-weight:700;letter-spacing:-.035em;font-variant-numeric:tabular-nums}
#order-single .oq-previous-pass .oq-pass-amount:last-child .oq-pass-value{color:#315de6}
#order-single .oq-previous-pass :is(.oq-dialog-copy,.oq-pass-explain){padding:12px 14px;color:#535f70;background:#f4f6fa;border-radius:12px;font-size:13px;white-space:pre-line;word-break:keep-all}
#order-single .oq-previous-pass .oq-pass-lines{display:grid;gap:12px}
#order-single .oq-previous-pass .oq-pass-line{color:#34445b;font-size:14px;white-space:pre-line}
#order-single .oq-previous-pass .oq-pass-controls{display:flex;align-items:center;gap:8px;padding:0 6px;margin:0 16px;border-top:1px dashed #c7d1df}
#order-single .oq-previous-pass .oq-pass-controls button{flex:1}
#order-single .oq-previous-pass button.oq-pass-cta{background:#315de6;color:white}
@media(hover:hover){
  #order-single .oq-previous-pass button.oq-pass-flip:hover{background:#e7ecf3}
  #order-single .oq-previous-pass button.oq-pass-cta:hover{background:#214cd2}
}
@media(prefers-reduced-motion:no-preference){
  html:not([data-review-reduced]) #order-single dialog.oq-dialog[data-kind=previous][open]{animation:oq-pass-enter .38s cubic-bezier(.2,.72,.25,1) backwards}
  html:not([data-review-reduced]) #order-single .oq-previous-pass .oq-pass-face{transition:transform .44s cubic-bezier(.22,.65,.33,1)}
}
@keyframes oq-pass-enter{from{translate:0 52vh;opacity:0}to{translate:0 0;opacity:1}}
@media(forced-colors:active){#order-single .oq-previous-pass button:focus-visible{outline:2px solid Highlight;outline-offset:-4px}}
`;
