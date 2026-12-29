import {mountToolbarSelect} from '../order-engine/browser/quantity-menu.mjs';
export {mountToolbarSelect};

// Only selectors that choose the contents of one list belong here. The report
// date range, editable capacity grid, simulations and submission forms have
// their own controllers and presentations.
const listFilter = {
  'admin-quotes': ['.qa-list-tools select[aria-label="견적 상태 필터"]', 'quote-status'],
  'admin-buyers': ['.ops-list-tools select[name=status]', 'status'],
  'admin-suppliers': ['.ops-list-tools select[name=status]', 'status'],
  'admin-facilities': ['.ops-list-tools select[name=status]', 'status'],
  'admin-catalog': ['.ops-list-tools select[name=status]', 'status'],
  'admin-settlements': ['.ops-heading select[name=period]', 'settlement'],
  'supplier-settlements': ['.ops-heading select[name=period]', 'settlement'],
  'admin-icon-library': ['.admin-icon-usage select', 'icon']
};

function filterSettlementRows(root, select) {
  const months = [...select.options].map(option => /^(\d{4})년\s*(\d{1,2})월$/.exec(option.value));
  const selected = months[select.selectedIndex];
  if (!selected) return;
  for (const row of root.querySelectorAll('.ops-table tbody tr')) {
    // Issued research rows display MM.DD–MM.DD without a year. Reconcile that
    // month with the available periods only when it has one possible year.
    const start = /^(?:(\d{4})[.-])?(\d{1,2})[.-]\d{1,2}/.exec(row.cells[0]?.textContent.trim() || '');
    if (!start) continue;
    const candidates = months.filter(period => period && Number(period[2]) === Number(start[2]));
    const year = start[1] || (candidates.length === 1 ? candidates[0][1] : null);
    if (year) row.hidden = year !== selected[1] || Number(start[2]) !== Number(selected[2]);
  }
}

export function mountResearchListFilter(root, screen, bindMenu) {
  const config = listFilter[screen];
  if (!config || !bindMenu) return;
  const [selector, kind] = config;
  const select = root.querySelector(selector);
  if (!select) return;
  const dispose = mountToolbarSelect(select, bindMenu, 'order-list-filter-' + screen);
  select.closest('.order-toolbar-field').dataset.listFilter = kind;
  const refreshPeriod = () => filterSettlementRows(root, select);
  if (kind === 'settlement') {
    select.addEventListener('change', refreshPeriod);
    refreshPeriod();
  }
  return () => {select.removeEventListener('change', refreshPeriod); dispose();};
}
