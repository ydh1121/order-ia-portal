import {savedBusinessActionsCss} from '../order-engine/browser/business-directory.mjs';
export const calculatorSiteCss=`
/* Every site editor field keeps its real label above the control at rest,
 * while typing and on error, including the mounted phone and email controls. */
#site-editor-dialog #site-editor [data-q3-field]>.ui-field-title{position:static;transform:none;transition:none;pointer-events:auto;color:var(--text-primary,var(--ink))}
#site-editor-dialog #site-editor [data-q3-field][data-error=true]>.ui-field-title{color:var(--ui-danger)}
#site-editor-dialog #site-editor .ui-phone-shell{justify-content:flex-start;padding-inline:12px}
#site-editor-dialog #site-editor .ui-phone-shell>.ui-phone-part{flex:0 1 4ch;width:4ch;text-align:left;padding-inline:0}
#site-editor-dialog #site-editor .ui-phone-shell>.ui-phone-part:first-child{flex-basis:3ch;width:3ch}
#site-editor-dialog #site-editor [data-q3-field=email] input::placeholder{opacity:1}
${savedBusinessActionsCss}
`;
