import {mountSavedQuotePanel} from '../order-engine/browser/saved-quote-panel.mjs';
import {createOrderModeIcon} from './order-menu.mjs';

export function mountResearchSavedQuotePanel(options){
  const dispose=mountSavedQuotePanel({...options,createOrderModeIcon,expiredPage:'manage.research.saved-quote.expired',
    async readIssued(signal){
      const source=await options.readIssued(signal);
      return source?.emptyExample?{...source,showDrafts:false}:source;
    }
  });
  options.container.querySelector('.saved-quote-panel')?.classList.add('research-saved-quote-panel');
  return dispose;
}
