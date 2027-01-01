import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {cssGzip} from '../src/server/product-ui/catalog.gen.mjs';
import {brandPanelUiCss} from '../src/server/order-engine/browser/brand-panel-ui.gen.mjs';
import {activeCatalogFocusCss} from '../src/server/product-ui/selection-controls.mjs';

test('live catalogue and scoped panel suppress inherited rings and retain semantic control styles', () => {
  const catalogue = gunzipSync(Buffer.from(cssGzip, 'base64')).toString();
  for (const [source, prefix] of [[catalogue, '.ds'], [brandPanelUiCss, '.obm-panel.ds']]) {
    const live = activeCatalogFocusCss(source);
    for (const selector of [' :focus-visible', ' .ops-file-drop:focus-within']) {
      const target = prefix + selector;
      assert.ok(!live.includes(target + '{outline:0}'));
      assert.ok(live.includes('@media(forced-colors:active){' + target + '{outline:2px solid Highlight;'));
    }
    assert.doesNotMatch(live, /outline:\s*3px solid #(?:8ca8ff|315de65c)/);
    assert.equal(activeCatalogFocusCss(live), live);
    const semantic = style => [...style.matchAll(/[^{}]*\{[^{}]*\}/g)]
      .map(match => match[0].trim())
      .filter(rule => /aria-invalid|:checked|\.input-shell:focus-within|\.otp-digit:focus/.test(rule));
    assert.ok(semantic(source).length);
    assert.deepEqual(semantic(live), semantic(source));
  }
  const live = activeCatalogFocusCss(catalogue);
  assert.ok(live.includes('.qa-admin .qa-cost-day:hover'));
  assert.ok(!live.includes('.qa-admin .qa-cost-day:focus-visible'));
});
