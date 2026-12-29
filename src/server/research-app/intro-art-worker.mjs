// Pages serves already sealed scenes. Never regenerate missing artwork from
// another release or include a second copy of the images in the Worker.
export const researchAssets=null;
export function introArt(){throw Error('RESEARCH_SEALED_INTRO_REQUIRED');}
export function quoteInput(){throw Error('RESEARCH_SEALED_QUOTE_REQUIRED');}
