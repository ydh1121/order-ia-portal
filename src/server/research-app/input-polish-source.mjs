import {researchEvidencePageSource} from './evidence-fixture-source.mjs';
import {browserFunction} from '../browser-source.mjs';
import {bindInputMotion,bindWheel} from '../order-engine/browser/quote-controls.mjs';

// The preserved catalog owns the scope, lifetime and animation controller.
// Use the same body as the customer entry instead of patching its source.
export function researchInputMotionSource(source){
  const wheel=source.indexOf(' function wheel(column,'),endWheel=source.indexOf(' function backdrop(dim,',wheel);
  const from=source.indexOf(' function bindInputs(scope=doc){'),to=source.indexOf(' function nativeSelects(',from);
  if(wheel<0||endWheel<=wheel||from<=endWheel||to<=from||source.indexOf(' function bindInputs(scope=doc){',from+1)!==-1)
    throw Error('RESEARCH_INPUT_MOTION_SOURCE_CHANGED');
  source=source.slice(0,wheel)+
    ` function wheel(column,options){return (${browserFunction(bindWheel)})(column,options,{cleanups,uid});}\n\n`+source.slice(endWheel,from)+
    ` function bindInputs(scope=doc){return (${browserFunction(bindInputMotion)})(scope,{cleanups,animation,quote:'[data-research-quote]',auth:'.product-auth-sheet'});}\n\n`+source.slice(to);
  return source.includes('async function addFile(f,gen){')?researchEvidencePageSource(source):source;
}
