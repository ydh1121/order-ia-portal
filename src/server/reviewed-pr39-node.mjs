// Offline audits use the original immutable deltas and their common PR34 base.
import * as published from './r3-ui/r3-reviewed-pr39-history.gen.mjs';
import * as authored from './r3-ui/r3-reviewed-pr39-authored-history.gen.mjs';

export const createPr39Archives=(reader,base)=>[reader(published,base),reader(authored,base)];
