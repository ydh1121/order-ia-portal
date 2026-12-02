import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {getQaApplicationDocument} from '../src/server/r3-qa-assets.mjs';
import {mountSelectionControls} from '../src/server/product-ui/selection-controls.mjs';
const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');

test('visual families group existing detail routes once and expose native single selection',async t=>{
  const board=await getQaApplicationDocument('component-library','components','email');
  const dom=new JSDOM(board.body),doc=dom.window.document;
  t.after(()=>dom.window.close());
  const groups=[...doc.querySelectorAll('.qa-visual-family')];
  assert.deepEqual(groups.map(group=>group.querySelector('h2').textContent),['선택 컨트롤','버튼','입력 필드','카드와 목록','탐색과 헤더','상태와 메시지','패널과 오버레이','첨부와 서명']);
  for(const link of doc.querySelectorAll('.qa-family-links a'))assert.ok(doc.getElementById(link.hash.slice(1)));
  const actions=[...doc.querySelectorAll('.qa-visual-family [data-qa-go="component-library"]')].map(b=>b.dataset.qaState);
  assert.equal(actions.length,new Set(actions).size);
  for(const state of actions)assert.ok(await getQaApplicationDocument('component-library',state,'email'),state);
  const radios=doc.querySelectorAll('input[name=choice-example]');radios[1].click();
  assert.equal(radios[0].checked,false);assert.equal(radios[1].checked,true);
  assert.ok(doc.querySelector('#family-documents [data-library-signature-slot]'));
});

test('row paint preserves the original control, document events, labels, group and excluded controls',async t=>{
  const dom=new JSDOM('<form><label class="check-row"><input name="consent" type="checkbox">동의</label><fieldset class="recovery-methods"><label><input name="mode" value="one" type="radio" checked>이메일</label><label><input name="mode" value="two" type="radio">문자</label></fieldset><label class="check-row"><input role="switch" type="checkbox">알림</label><div class="q4-mode-choices"><label><input type="radio"><span>정기</span></label></div></form>');
  const doc=dom.window.document,form=doc.querySelector('form'),consent=form.elements.consent;
  const stop=mountSelectionControls(doc);t.after(()=>{stop();dom.window.close();});
  const mark=consent.nextElementSibling;
  assert.equal(mark.getAttribute('aria-hidden'),'true');assert.ok(mark.querySelector('svg path[pathLength="1"]'));
  let changes=0;form.addEventListener('change',()=>++changes);consent.parentElement.click();
  assert.equal(consent.checked,true);form.elements.mode[1].parentElement.click();
  assert.equal(form.elements.mode.value,'two');assert.equal(changes,2);
  assert.equal(doc.querySelector('[role=switch]+.order-choice-mark'),null);
  assert.equal(doc.querySelector('.q4-mode-choices .order-choice-mark'),null);
  const label=doc.createElement('label');label.className='q4-check-row';label.innerHTML='<input type="checkbox"><span class="q4-check-icon">✓</span>옵션';form.append(label);
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(label.querySelectorAll('.order-choice-mark').length,1);
  assert.equal(label.querySelector('.q4-check-icon').textContent,'');
  assert.equal(label.querySelector('.q4-check-icon').namespaceURI,'http://www.w3.org/1999/xhtml');
});
