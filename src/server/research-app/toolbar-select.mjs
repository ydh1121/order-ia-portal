import {createCommonControlPaint} from '../r3-common-motion.mjs';

/** Keep the native select as the business value. The regular quantity-menu
 * controller owns opening, viewport placement, keyboard selection and focus. */
export function mountToolbarSelect(select, bindMenu, id, motion = 'spring') {
  if (!select) return () => {};
  const doc = select.ownerDocument, fieldLabel = select.labels?.[0];
  const label = select.getAttribute('aria-label') || fieldLabel?.firstChild?.textContent?.trim() || '선택';
  const host = doc.createElement('div'), choice = doc.createElement('div');
  host.className = 'order-toolbar-field';
  host.dataset.nativeSelect = '';
  choice.className = 'ui-quantity-choice order-toolbar-choice';
  const arrow = createCommonControlPaint(doc).chevron({size: 16, strokeWidth: 1.8, linecap: 'round', linejoin: 'round', focusable: false});
  arrow.classList.add('order-toolbar-chevron');
  arrow.setAttribute('aria-hidden', 'true');
  select.before(host); host.append(choice); choice.append(select);
  if (!bindMenu) { choice.append(arrow); return () => {}; }
  const baseId = id; let index = 1;
  while (doc.getElementById(id)) id = baseId + '-' + (++index);
  const trigger = doc.createElement('button'), value = doc.createElement('span');
  trigger.type = 'button'; trigger.id = id + '-trigger'; trigger.dataset.unitTrigger = '';
  trigger.className = 'order-toolbar-trigger'; trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox'); trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', id); value.className = 'ui-quantity-label';
  trigger.append(value, arrow); choice.append(trigger); select.hidden = true;
  const previousFor = fieldLabel?.getAttribute('for');
  if (fieldLabel) fieldLabel.htmlFor = trigger.id;
  const lifetime = new doc.defaultView.AbortController();
  const portal = host.closest('[popover],dialog[open]') || doc.body;
  let closing;
  function dismiss(popup, immediate) {
    if (closing) {
      if (!immediate) return;
      closing.cancel(); closing = null;
    }
    const finish = () => {popup.hidden = true; popup.inert = false; popup.removeAttribute('aria-hidden'); popup.replaceChildren();};
    const view = doc.defaultView;
    if (immediate || popup.hidden || view.matchMedia('(prefers-reduced-motion: reduce)').matches || !popup.animate) {
      finish(); return;
    }
    const style = view.getComputedStyle(popup);
    popup.inert = true; popup.setAttribute('aria-hidden', 'true');
    const exit = popup.animate([{opacity: style.opacity, transform: style.transform}, {opacity: 0, transform: 'scaleY(.94)'}],
      {duration: 130, easing: 'ease-in', fill: 'both'});
    closing = exit;
    exit.finished.then(() => {if (closing === exit) {closing = null; finish(); exit.cancel();}}, () => {});
  }
  const menu = bindMenu(host, {toolbar: {id, label, portal, motion, dismiss: motion === 'spring' ? dismiss : null, signal: lifetime.signal}});
  select.addEventListener('change', () => menu.refresh(), {signal: lifetime.signal});
  menu.refresh();
  return () => {
    lifetime.abort(); select.hidden = false; host.replaceWith(select);
    if (fieldLabel) {
      if (previousFor == null) fieldLabel.removeAttribute('for');
      else fieldLabel.htmlFor = previousFor;
    }
  };
}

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
