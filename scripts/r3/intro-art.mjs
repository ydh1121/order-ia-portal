import {readFileSync} from 'node:fs';

// Encode only when collecting the private scene. The browser receives the
// selected image inside the signed-in scene request, including on replay.
export function introArt(name){
  const file=new URL('./authored/intro/'+name+'.webp',import.meta.url);
  return 'data:image/webp;base64,'+readFileSync(file,'base64');
}
