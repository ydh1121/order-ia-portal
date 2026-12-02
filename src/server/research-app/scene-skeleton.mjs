// A selected loading state uses its own ready layout and renderer. The geometry
// owner paints that layout without enabling its controls until the scenario ends.
const loadingScenes = {
  'admin-overview': ['loading', 'normal', 'error'],
  'negotiation': ['submitting', 'filled', 'error'],
  'store-home': ['loading', 'normal', 'error'],
  'customer-orders': ['loading', 'list', 'error'],
  'supplier-home': ['loading', 'normal', 'error'],
  'admin-analytics': ['loading', 'normal', 'partial']
};

export function skeletonReadyState(screen, state) {
  const entry = loadingScenes[screen];
  return entry && entry[0] === state ? entry[1] : null;
}

export function mountSceneSkeleton(page, route, select) {
  const region = page.querySelector('.qa-admin-main,.ops-content,.mf-page');
  if (!region) throw Error('RESEARCH_SKELETON_REGION_MISSING');
  const win = page.ownerDocument.defaultView;
  const shapeSelector = [
    '.pm-widget', '.pm-widget-edit', '.pm-widget-grid>article', '.pm-widget-grid>section', '.ops-panel', '.ops-metric',
    '.mf-next-delivery', '.mf-metric-row>*', '.mf-product-head', '.mf-row', '.check-row', '.input-shell',
    'button', 'input:not([type=hidden])', 'select', 'textarea', 'svg', 'img', 'canvas'
  ].join(',');
  const motion = win.ORDER_ASYNC_MOTION.mount(page, {source: 'controlled-qa'});
  region.dataset.researchSkeleton = route.screen;
  let active = true;
  const response = ({signal}) => new Promise((resolve, reject) => {
    const onScenario = event => {
      const mode = event.detail?.mode;
      if (!['complete', 'normal', 'offline', 'error'].includes(mode)) return;
      page.removeEventListener('r3-motion-scenario', onScenario);
      if (mode === 'offline' || mode === 'error') reject(Error(mode));
      else resolve();
    };
    page.addEventListener('r3-motion-scenario', onScenario, {signal});
    signal.addEventListener('abort', () => reject(signal.reason), {once: true});
  });
  const [, ready, error] = loadingScenes[route.screen];
  const pending = route.screen === 'negotiation' ? '협상 요청을 제출하는 중입니다.' : '화면을 불러오는 중입니다.';
  motion.reveal(region, response, {shapeSelector, requestId: 'selected-loading', labels: {pending}}).then(
    () => { if (active) select(route.screen, route.screen === 'negotiation' ? 'submitted' : ready); },
    () => { if (active) select(route.screen, error); }
  );
  return () => {
    active = false;
    motion.destroy();
    delete region.dataset.researchSkeleton;
  };
}
