import {mountOrderHistory as mountHistory,ui} from '../order-engine/browser/customer-operations.mjs';

export function mountOrderHistory(shell,options){
  const list=mountHistory(shell,options);
  if(options.review){
    const {btn,icon}=ui(shell.ownerDocument),{navigate}=options;
    const recurring=btn('정기발주',()=>navigate({screen:'customer-orders',state:'recurring'}),'plain');
    recurring.prepend(icon('calendar'));
    shell.querySelector('.page-title').append(recurring);
  }
  return list;
}
