export function installAvatar(win){
  win.ORDER_AVATAR_PICKER=(host,{src='',label,signal,onChange,profile=false})=>{
    const d=host.ownerDocument,select=d.createElement('button'),remove=d.createElement('button'),input=d.createElement('input'),note=d.createElement('small');
    host.classList.add('avatar-field');select.type=remove.type='button';remove.textContent='삭제';
    input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;
    select.setAttribute('aria-label',label+' 선택');select.onclick=()=>input.click();
    note.setAttribute('role','status');host.replaceChildren(select,remove,input,note);
    const camera='<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="6" width="20" height="15" rx="4"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="13" r="4"/></svg>';
    if(profile){
      select.className='avatar-photo';
      remove.setAttribute('aria-label',label+' 삭제');
    }
    const paint=value=>{
      const badge=d.createElement('span');
      const hasImage=Boolean(value&&/^data:image\/(jpeg|png|webp);base64,/.test(value));
      if(hasImage){
        const image=d.createElement('img');image.alt='';image.src=value;badge.append(image);
      }else badge.innerHTML=profile?'<svg aria-hidden="true" viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="25" r="12"/><path d="M6 65a26 24 0 0 1 52 0Z"/></svg>':camera;
      const action=label+(hasImage?' 변경':' 추가');
      if(profile){
        select.setAttribute('aria-label',action);select.title=action;
        select.replaceChildren(badge);select.insertAdjacentHTML('beforeend',camera);
      }else select.replaceChildren(badge,d.createTextNode(action));
      remove.hidden=!hasImage;
    };
    paint(src);let seq=0;
    remove.onclick=()=>{seq++;paint('');note.textContent='';onChange('');if(profile)select.focus();};
    input.onchange=async()=>{
      const file=input.files[0],id=++seq;input.value='';if(!file)return;
      let bitmap;
      try{
        if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5242880)throw Error();
        bitmap=await win.createImageBitmap(file);
        if(signal?.aborted||seq!==id)return;
        const canvas=d.createElement('canvas');canvas.width=canvas.height=192;
        const size=Math.min(bitmap.width,bitmap.height),ctx=canvas.getContext('2d');
        ctx.fillStyle='#fff';ctx.fillRect(0,0,192,192);
        ctx.drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,192,192);
        const value=canvas.toDataURL('image/jpeg',.85);
        paint(value);note.textContent='';onChange(value);
      }catch{note.textContent='5MB 이하의 JPG, PNG, WebP 이미지를 선택해 주세요.';}
      finally{bitmap?.close();}
    };
  };
}
