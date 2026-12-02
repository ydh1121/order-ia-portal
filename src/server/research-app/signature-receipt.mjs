// Figma 1415:9080. Export the whole 64px component to preserve the outer
// ring (1415:9078) and the check (1415:9079) with their original stroke caps.
export const signatureReceiptSvg = `<svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M58.6673 32.0006C58.6673 46.7282 46.7282 58.6673 32.0006 58.6673C17.2731 58.6673 5.33398 46.7282 5.33398 32.0006C5.33398 17.2731 17.2731 5.33398 32.0006 5.33398C46.7282 5.33398 58.6673 17.2731 58.6673 32.0006Z" stroke-width="3" stroke="#315DE6"/>
<path d="M18.666 32.0007L26.666 40.0007L45.3327 21.334" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke="#315DE6"/>
</svg>
`;

export const signatureReceiptMarkup = signatureReceiptSvg.replace('<svg ', '<svg aria-hidden="true" data-signature-receipt="" ');
