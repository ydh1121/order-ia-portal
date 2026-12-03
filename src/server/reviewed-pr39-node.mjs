// Offline audits use the original immutable delta and retain its reference recipes.
import * as archive from './r3-ui/r3-reviewed-pr39-history.gen.mjs';
export const createPr39Archive=(reader,base)=>reader(archive,base);
