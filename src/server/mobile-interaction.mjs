// The QA host owns the top-level viewport. The same product also runs as a
// standalone document, so apply the same rules at both document boundaries.
export const touchViewport='width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,viewport-fit=cover';
export const touchCss=String.raw`
@media (any-pointer:coarse){
  html,body{touch-action:pan-x pan-y;-webkit-text-size-adjust:none;text-size-adjust:none}
  html{font-size:16px}
  /* Safari may extend the page behind its bars. Inset content, not the sheet
     backdrop, so a notch or the home indicator cannot obscure a control. */
  #order-single{
    box-sizing:border-box;padding-block-start:env(safe-area-inset-top,0px);
    padding-inline:env(safe-area-inset-left,0px) env(safe-area-inset-right,0px)
  }
  @media (orientation:landscape){
    #order-single :is(.auth-sheet,.ob-drawer,.functional-drawer,.r3-bottom-panel){
      padding-left:max(24px,env(safe-area-inset-left,0px));
      padding-right:max(24px,env(safe-area-inset-right,0px))
    }
  }
  html,body,body *{-webkit-tap-highlight-color:transparent}
  /* The editable text must already be large enough before focus. Preserve
     the OTP cells and quantity editors, which use their own larger type. */
  input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden],[type=button],[type=submit],.otp-digit,[data-numeric-state]),
  select,textarea,[contenteditable=true]{font-size:16px!important}
}
`;

// WebKit can dispatch a native gesture independently of the viewport limits.
// Keep single-finger panning, selection, keyboard focus and app drag handlers.
export function installTouchViewport(){
  if(!('ongesturestart' in window)||!matchMedia('(any-pointer:coarse)').matches)return;
  const holdScale=event=>{if(event.cancelable)event.preventDefault();};
  for(const name of ['gesturestart','gesturechange'])window.addEventListener(name,holdScale,{passive:false,capture:true});
}
