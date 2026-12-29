// Use the pinned product renderer with the wallet's existing UI and gestures.
export function customerPassRendererSource() {
  return `import {createWalletRenderer as renderWallet} from './src/server/order-engine/browser/passes.mjs';
import {createCustomerControls} from './src/server/r3-customer-controls.mjs';
function createWalletRenderer(w){return renderWallet(w,w.QAUI,createCustomerControls());}`;
}
