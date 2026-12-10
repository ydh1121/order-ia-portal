// These restrictions apply to current QA examples only. Recorded artifact
// identities keep their original source and associated review threads.
const q2Modes = Object.freeze({single:['detailed'],mixed:['detailed'],unknown:['simple']});
export function calculatorQaModes(screen,state) {
  return screen==='q2' && Object.hasOwn(q2Modes,state) ? q2Modes[state] : null;
}
export function currentCalculatorQaAllowed(screen,state,mode) {
  return calculatorQaModes(screen,state)?.includes(mode) ?? true;
}
