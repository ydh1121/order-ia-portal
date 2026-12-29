// The containing document owns scrolling, navigation and saved-business tools.
export const researchQuoteFormCss=`
/* The regular document owns its scrollbar. In the embedded workspace the
 * application document owns scrolling, so reserving two inner gutters would
 * move every calculator control an extra 15px away from the page edge. */
#order-app-quote [data-research-quote]{box-sizing:border-box;min-width:0;scrollbar-gutter:auto}
#order-app-quote [data-research-quote]:not(.ui-modal-locked):not(.ui-modal-body-locked){overflow:visible}
[data-research-quote] .main{width:min(calc(100% - 48px),var(--max));margin:0 auto;padding-bottom:40px}
#order-app-quote [data-research-quote] .r3-draft-status[hidden]{display:none}
/* The review menu opens the same hidden product trigger. */
#order-app-quote [data-research-quote] #quote-mode-switch{display:none}
/* Customer quotes retain their mobile reading width on a desktop canvas. */
#order-single:has(#order-app-quote:not([hidden])) #order-app-header{box-sizing:border-box;width:min(100%,390px);margin-inline:auto;padding-inline:24px}
#order-app-quote [data-research-quote] .main{width:calc(100% - 48px);max-width:342px;margin-inline:auto}
/* Guests have no business actions row to separate the region and submit controls. */
#order-app-quote [data-research-quote=simple] #section-q3 .r3-saved-business-actions[hidden]+.stage-footer{padding-block-start:var(--ui-field-nested-gap)}
@media(forced-colors:none){#order-app-quote #saved-business-picker :is(.directory-link,.directory-scope select,.directory-next):focus-visible{outline:none}}
@media(forced-colors:none){
  #order-app-quote :is(#site-directory-choice,#saved-business-picker) input:focus-visible+.q4-check-icon{outline:none}
}
#order-app-quote [data-research-quote] #site-editor-dialog .r3-input-glyphs>span{font-weight:inherit;letter-spacing:inherit}
`;
