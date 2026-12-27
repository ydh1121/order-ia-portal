export function installAvatar(win){
  win.ORDER_AVATAR_PICKER=(host,{src='',label,signal,onChange})=>{
    const d=host.ownerDocument,select=d.createElement('button'),remove=d.createElement('button'),input=d.createElement('input'),note=d.createElement('small');
    host.classList.add('avatar-field');select.type=remove.type='button';remove.textContent='삭제';
    input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;
    select.setAttribute('aria-label',label+' 선택');select.onclick=()=>input.click();
    note.setAttribute('role','status');host.replaceChildren(select,remove,input,note);
    const paint=value=>{
      const badge=d.createElement('span');
      if(value&&/^data:image\/(jpeg|png|webp);base64,/.test(value)){
        const image=d.createElement('img');image.alt='';image.src=value;badge.append(image);
      }else badge.innerHTML='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="2" y="6" width="20" height="15" rx="4"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="13" r="4"/></svg>';
      select.replaceChildren(badge,d.createTextNode(label+(value?' 변경':' 추가')));remove.hidden=!value;
    };
    paint(src);let seq=0;
    remove.onclick=()=>{seq++;paint('');note.textContent='';onChange('');};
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
