// Tags search issued passes in the collection, the search screen and the buyer's signed quote desk.
export const passSearchTagCss = `
:is(.ds .pass-search .tag-field, #role-search-tags) .search-tag {
  display:inline-flex;align-items:center;justify-content:center;gap:6px;
  min-inline-size:44px;min-block-size:44px;max-inline-size:100%;box-sizing:border-box;
  padding:6px 10px;border:0;border-radius:8px;
  font-size:.875rem;font-weight:600;line-height:1.4;
  color:var(--order-control-active,#315de6);background:#eef2ff
}
:is(.ds .pass-search, #role-search-tags) .search-tag .pass-tag-label {
  min-inline-size:0;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap
}
:is(.ds .pass-search, #role-search-tags) .search-tag svg {flex:none;width:1rem;height:1rem}
.ds .collection-search summary:focus-visible,:is(.ds .pass-search, #role-search-tags) .search-tag:focus-visible{outline:0}@media(forced-colors:active){.ds .collection-search summary:focus-visible,:is(.ds .pass-search, #role-search-tags) .search-tag:focus-visible{outline:2px solid Highlight;outline-offset:2px}}
`;
