// Offline audits use the original immutable deltas and their common PR34 base.
import * as published from './r3-ui/r3-reviewed-pr39-history.gen.mjs';
import * as authored from './r3-ui/r3-reviewed-pr39-authored-history.gen.mjs';

import * as pr40 from './r3-ui/r3-reviewed-pr40-history.gen.mjs';
import * as pr44 from './r3-ui/r3-reviewed-pr44-history.gen.mjs';
import * as followup from './r3-ui/r3-reviewed-qa44-followup-history.gen.mjs';
import * as board from './r3-ui/r3-reviewed-qa44-board-history.gen.mjs';
import * as price59 from './r3-ui/r3-reviewed-qa44-price-history.gen.mjs';

export const createPr40Archive=(reader,base)=>reader(pr40,base);
export const createPr44Archive=(reader,base)=>reader(pr44,base);
export const createFollowupArchive=(reader,base)=>reader(followup,base);
export const createSignatureBoardArchive=(reader,base)=>reader(board,base);
export const createPrice59Archive=(reader,base)=>reader(price59,base);
export const createPr39Archives=(reader,base)=>[reader(published,base),reader(authored,base)];
