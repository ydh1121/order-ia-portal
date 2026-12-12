import test from 'node:test';
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
import {getProductApplicationDocument} from '../src/server/product-ui/documents.mjs';
import {researchSceneSource} from '../src/server/research-app/scene-source-adapter.mjs';

test('product buttons use a centered press without pointer-following labels in research scenes',async()=>{
  const {mount}=await getProductApplicationDocument('store-purchase','select');
  const current=researchSceneSource('product',mount);
  assert.match(mount,/window\.OrderMagneticAction\(button,/);
  assert.doesNotMatch(current,/OrderMagneticAction\(button|mountButtons\(/);
  assert.match(current,/applyShared=scope=>\{for\(const input of scope\.querySelectorAll\('input,textarea'\)\)if\(owned\(input\)\)shared\?\.syncField/);
  assert.doesNotThrow(()=>new Script(current));
  assert.throws(()=>researchSceneSource('product',mount.replace('mountButtons(scope);','')),/RESEARCH_PRODUCT_BUTTON_SOURCE_CHANGED/);
});
