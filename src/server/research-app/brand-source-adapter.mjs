// The product owns menu markup, transitions, focus and unsaved-change guards.
// Only the caller supplies its permissions, business destination and resize driver.
export function researchBrandContext(win, context, navigate) {
  const canAccess=context.canAccess;
  // The session adapter also refreshes mounted menus with context.canAccess.
  context.canAccess=id=>{
    if(id==='manage.quotes'&&['operator','supplier','campaign'].includes(win.ORDER_APP_ADAPTER?.context?.persona))return false;
    return canAccess?.(id)!==false;
  };
  return {...context, panelRoot:win.document?.getElementById('order-single'),nestedConnections:true,navigate,
    openBusiness:()=>navigate({screen:'store-settings',state:'list'}),
    resize:win.ORDER_COMMON_MOTION?.resize?.bind(win.ORDER_COMMON_MOTION)};
}
