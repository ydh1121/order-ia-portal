export {serviceStyle} from '../order-engine/browser/service-center.mjs';
const scope='#order-app-page .customer.service-center';
export const attachmentStyle=`
${scope} .sc-upload{display:flex;flex-direction:column;gap:8px;padding:16px;border:1px solid var(--cu-line);border-radius:14px}
${scope} .sc-upload .cu-plain{padding:0;min-height:32px}
${scope} .sc-upload p{font-size:13px}
`;
