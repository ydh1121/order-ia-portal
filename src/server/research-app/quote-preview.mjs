export {quoteLockMarkup,quoteLockCss,mountQuoteLock} from '../order-engine/browser/quote-controls.mjs';

export function installReviewQuoteLock(markup, mount) {
  (window.ORDER_DESIGN_MODULES ||= []).push({id:'quote-result', mount(root, initial, api) {
    const host = root.querySelector('[data-review-result]');
    const actions = {signup:['signup','empty'], verify:['business','empty'], consult:['role-consult','']};
    let request;
    function display(state) {
      request?.abort();
      request=new AbortController();
      const pending=request;
      const audience = state === 'locked-guest' ? 'guest' : 'unverified';
      host.dataset.view = state;
      const fixture=api.reviewScenario === true ? {band:'medium',direction:'lower'} : null;
      const updatePreview=mount(host, markup(audience,fixture), action => api.select(...actions[action]));
      if(!fixture&&typeof api.readQuotePreview==='function'){
        Promise.resolve(api.readQuotePreview(pending.signal)).then(preview=>{
          if(preview&&!pending.signal.aborted)updatePreview(markup(audience,preview));
        }).catch(()=>{});
      }
    }
    const refresh = () => {if(!root.ownerDocument.hidden)display(host.dataset.view);};
    const update = event => display(event.detail.state);
    root.ownerDocument.addEventListener('visibilitychange',refresh);
    root.addEventListener('r3-result-state', update);
    display(initial);
    return () => {request?.abort();root.ownerDocument.removeEventListener('visibilitychange',refresh);root.removeEventListener('r3-result-state', update);host.replaceChildren();};
  }});
}
