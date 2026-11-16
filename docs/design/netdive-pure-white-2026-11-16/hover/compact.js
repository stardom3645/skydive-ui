function compactPreview(raw){
 const doc=new DOMParser().parseFromString(raw,'text/html'),root=doc.querySelector('article'),$=s=>root.querySelector(s),$$=s=>[...root.querySelectorAll(s)],txt=e=>e?.textContent.trim()||'',esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const name=txt($('.topology-object-card__name')),kind=(root.getAttribute('aria-label')||'').split(':')[0],icon=$('.topology-object-icon'),group=$('.topology-resource-group-summary');let tail='',body='',sub='';
 if(group){
  const counts=$$('.topology-resource-group-summary__counts strong').map(txt),whole=counts[0],direct=counts[1];tail='<span class="cp-count" title="직접 하위 자원 수">'+(whole!==direct?'직접 ':'')+esc(direct)+'</span>';
  sub=esc(kind)+(whole!==direct?' · 전체 '+esc(whole)+'개':'');
  let states=$$('.topology-group-summary__state').filter(e=>Number(txt(e.querySelector('strong')))>0).map(e=>'<span class="cp-health '+(e.classList.contains('is-normal')?'ok':e.classList.contains('is-warning')?'warn':'critical')+'"><i></i>'+esc(txt(e.querySelector('.topology-group-summary__state-label')))+' <b>'+esc(txt(e.querySelector('strong')))+'</b></span>');
  const inactive=$('.topology-group-summary__inactive');if(inactive)states.push('<span class="cp-health">'+esc(txt(inactive))+'</span>');body='<div class="cp-healths">'+states.join('')+'</div>';
  const ops=$$('.topology-link-state-summary > span').slice(1);if(ops.length)body+='<div class="cp-ops">'+ops.map(e=>'<span>'+esc(txt(e).replace(/(Up|Down|미확인)\s*/, '$1 '))+'</span>').join('')+'</div>';
 }else{
  const status=$('.topology-object-status'),label=txt(status?.querySelector('.topology-object-status__label'))||txt(status),state=status?.classList.contains('is-warning')?'warn':status?.classList.contains('is-critical')?'critical':status?.classList.contains('is-normal')?'ok':'unknown';tail=status?'<span class="cp-state '+state+'" title="'+esc(label)+'" aria-label="'+esc(label)+'"><i></i>'+esc(label==='이상 없음'||label==='정상'?'':label)+'</span>':'';
  const subtitle=txt($('.topology-object-card__subtitle')),role=txt($('.topology-system-vm-information__role'));sub=esc(role||subtitle||kind);
  const network=txt($('.topology-object-card__network-name'));if(network)body+='<div class="cp-context">'+esc(network)+'</div>';
  const chips=$$('.topology-metric-chip');if(chips.length)body+='<div class="cp-rows">'+chips.map(e=>'<div class="cp-row" title="'+esc(e.title)+'"><span>'+esc(txt(e.querySelector('.topology-metric-chip__label')))+'</span><strong>'+esc(txt(e.querySelector('strong')))+'</strong></div>').join('')+'</div>';
  const purpose=txt($('.topology-system-vm-information__purpose'));if(purpose)body+='<div class="cp-note">'+esc(purpose)+'</div>';
  const operation=$('.topology-object-card__operation');if(operation)body+='<div class="cp-note">'+esc(txt(operation))+'</div>';
 }
 return '<section class="cp-card" aria-label="'+esc(kind+': '+name)+'"><header><span class="cp-icon">'+(icon?icon.innerHTML:'')+'</span><div class="cp-identity"><strong>'+esc(name)+'</strong><span>'+sub+'</span></div>'+tail+'</header>'+body+'</section>';
}
