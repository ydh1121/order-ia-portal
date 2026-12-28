import {readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createCommonControlPaint} from '../src/server/r3-common-motion.mjs';
import {browserFunction} from '../src/server/browser-source.mjs';
import {priceMarketReleaseFiles} from './price-market-release.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),directory=path.join(root,'src/server/research-app');
const serverOnly=new Set(['assets.gen.mjs','releases.gen.mjs','release-store.mjs','page.mjs','regular-service-assets.mjs','quote-source-adapter.mjs','price-source-adapter.mjs','environment.mjs','inspector-panels-source.mjs','business-panel-source.mjs','scene-source-adapter.mjs','auth-sheet-source.mjs','regular-address-handler.mjs','research-address-api.mjs','export-snapshot.mjs','regular-iana-reference.mjs']);
serverOnly.add('notification-fixture-source.mjs');
serverOnly.add('evidence-fixture-source.mjs');
serverOnly.add('account-fixture-source.mjs');
serverOnly.add('onboarding-polish.mjs');
serverOnly.add('intro-art-worker.mjs');
serverOnly.add('auth-polish.mjs');
serverOnly.add('auth-signup.mjs');
serverOnly.add('auth-provider-assets.mjs');
serverOnly.add('auth-motion.mjs');
serverOnly.add('strength-motion.mjs');
serverOnly.add('input-polish-source.mjs');
serverOnly.add('quote-preview.mjs');
serverOnly.add('admin-icon-usage.mjs');
serverOnly.add('passes-source.mjs');
serverOnly.add('business-classification-source.mjs');
serverOnly.add('quote-row-swipe.mjs');
const own=(await readdir(directory)).filter(name=>name.endsWith('.mjs')&&!serverOnly.has(name)).sort();
const files=[...own.map(name=>['research/'+name,'src/server/research-app/'+name]),['r3-common-motion.mjs','src/server/r3-common-motion.mjs'],['r3-ui/pin-projection.mjs','src/server/r3-ui/pin-projection.mjs'],...['brand.mjs','code1-jelly.mjs'].map(name=>['order-engine/browser/'+name,'src/server/order-engine/browser/'+name])];
const sources=['src/server/mobile-interaction.mjs',...files.map(([,file])=>file),'src/server/product-ui/calculator-controls.mjs','src/server/product-ui/calculator-period.mjs','src/server/product-ui/calculator-sites.mjs','src/server/product-ui/onboarding-card-resize.mjs','src/server/research-app/page.mjs','src/server/research-app/environment.mjs','src/server/research-app/regular-service-assets.mjs','src/server/research-app/quote-source-adapter.mjs','src/server/research-app/inspector-panels-source.mjs','src/server/r3-ui/review-panels.mjs','src/server/product-ui/catalog.gen.mjs','src/server/product-ui/runtime.gen.mjs','src/server/product-ui/assets.gen.mjs','src/server/product-ui/bootstrap.gen.mjs','src/server/product-ui/documents.mjs','src/server/product-app-adapter.mjs','src/server/product-app-context-adapter.mjs','src/server/product-account-panels.mjs','src/server/product-auth-sheet.mjs','src/server/r3-ui/qa-fixture-adapter.mjs','src/server/r3-product-page.mjs','src/server/quote-input-flow.mjs','src/server/r3-product-extensions.mjs','src/server/r3-product-sources.mjs','src/server/r3-quote-draft-client.mjs','src/server/r3-saved-business-client.mjs'];
// Research ESM imports only paint. Derive that export from its existing owner;
// the complete motion controller remains in the product bootstrap. Bind both
// generator and serializer bytes so a projection change gets a new build ID.
sources.push('src/server/r3-ui/qa-assets.gen.mjs','scripts/build-research-app.mjs','src/server/browser-source.mjs');
sources.push('scripts/r3/intro-art.mjs','scripts/r3/authored/intro/farm-delivery.webp','scripts/r3/authored/intro/multiple-stores.webp');
const commonControlPaintSource='// Generated from the existing common control paint owner.\nexport const createCommonControlPaint=('+browserFunction(createCommonControlPaint)+');\n';
const hash=value=>createHash('sha256').update(value).digest('hex'),identities={};
// Only product-owned UI files are selected. Validate the checked-in bytes
// during both the local build and CI, without reaching a mutable remote.
import {quoteInput} from '#order/research-inputs';
const uiManifest='src/server/order-engine/SOURCE.json';
const {customerUI}=JSON.parse(await readFile(path.join(root,uiManifest)));
const panels=['business-directory.mjs','issued-pass.mjs','management.mjs','notification-preferences-ui.mjs','notifications.mjs','saved-quote-panel.mjs'];
const uiNames=['account-controls.css','address-ui.mjs','bottom-sheet.mjs','brand-account-menu.mjs','calculator-period.mjs','contact-ui.mjs','intro-pagination.mjs','quantity-menu.mjs','spinning-counter.mjs','quote-controls.css','quote-controls.mjs',...panels];
if(!/^[a-f0-9]{40}$/.test(customerUI?.commit)||customerUI.files.length!==uiNames.length)throw Error('Missing customer UI revision');
// Check the candidate even when the generated research index is up to date.
quoteInput('web/index.html');
sources.push(uiManifest);
for(const name of uiNames){
 const source='web/'+name,local='browser/'+(name==='brand-account-menu.mjs'?'customer-':'')+name;
 const file='src/server/order-engine/'+local;
 const entry=customerUI.files.find(item=>item.source===source&&item.path===local);
 if(entry?.sha256!==hash(await readFile(path.join(root,file))))throw Error('Customer UI hash mismatch: '+source);
 sources.push(file);
 files.push([panels.includes(name)?'order-engine/'+local:source,file]);
}
for(const name of (await readdir(directory)).filter(name=>serverOnly.has(name)&&!['assets.gen.mjs','releases.gen.mjs'].includes(name)))sources.push('src/server/research-app/'+name);
sources.push('src/server/product-ui/business-directory.mjs',...['page','client','model','xlsx','import','tree','defaults','qa'].map(name=>'src/server/r3-price-workspace-'+name+'.mjs'));
sources.push('public/vendor/research/nts-industry-2025-edfa839b2a2d90fc.json');
sources.push('src/server/product-ui/auth-feedback.mjs','src/server/account-sign-in.mjs');
// The auth sheet also ships the recovery bootstrap and its separate styles.
sources.push('src/server/account-recovery-bootstrap.mjs','src/server/product-ui/account-recovery.mjs');
sources.push('src/server/product-ui/egg-market-chart.mjs','src/server/product-ui/egg-market-chart-style.mjs','src/server/product-ui/onboarding-market-chart.mjs','src/server/product-ui/market-price-icon.mjs');
sources.push('src/server/product-ui/onboarding-gooey-style.mjs','src/server/product-fonts.mjs','public/vendor/fonts/pretendard-variable-9599f12fd42f.woff2','public/vendor/fonts/Pretendard-LICENSE.txt');
sources.push('src/server/r3-customer-controls.mjs','src/server/product-ui/admin-controls.mjs','src/server/product-ui/pass-search-tag.mjs','src/server/product-ui/selection-controls.mjs',...priceMarketReleaseFiles);
for(const file of [...new Set(sources)].sort())identities[file]=hash(await readFile(path.join(root,file)));
const researchBuild={format:'order-research-build/v1',digest:hash(JSON.stringify(identities)),sources:identities};
const researchAssets={};for(const [name,file]of files){const source=name==='r3-common-motion.mjs'?commonControlPaintSource:await readFile(path.join(root,file));researchAssets[name]=gzipSync(source,{level:9,mtime:0}).toString('base64');}
const output='// Generated by scripts/build-research-app.mjs. App modules have no dependency on the review shell.\nexport const researchBuild='+JSON.stringify(researchBuild)+';\nexport const researchCustomerUI='+JSON.stringify(customerUI)+';\nexport const researchAssets='+JSON.stringify(researchAssets)+';\n';
const target=path.join(directory,'assets.gen.mjs');
if(process.argv.includes('--check')){if(await readFile(target,'utf8')!==output)throw Error('Research application assets need regeneration');}else await writeFile(target,output);
console.log(JSON.stringify({digest:researchBuild.digest,browserModules:files.length,bytes:Buffer.byteLength(output)}));
