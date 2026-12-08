/* Case-local person references. No inference from a prior free-text name. */
(function(G){
'use strict';
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const txt=x=>String(x??'').trim();
const rows=(f,k)=>Array.isArray(f?.nsb?.[k])?f.nsb[k]:[];
const personRE=/^p[a-f0-9]{24}$/;
const refKeys={qaLog:'person',statement:'person',charge:'person',rightsLog:'person',deliveryLog:'person',finding:'who'};
function ensure(f){
 const used=new Set();let change=false;
 for(const p of rows(f,'person')){
  if(!p||typeof p!=='object')continue;
  if(!personRE.test(p.pid)||used.has(p.pid)){
   let id;do{id='p'+Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');}while(used.has(id));
   p.pid=id;change=true;
  }
  used.add(p.pid);
 }
 return change;
}
const people=f=>rows(f,'person').filter(p=>p&&personRE.test(p.pid));
const personName=p=>[p?.prefix,p?.fname,p?.mname,p?.lname].map(txt).filter(Boolean).join(' ');
const person=(f,id)=>people(f).find(p=>p.pid===id);
const personLabel=(f,id)=>{
 const p=person(f,id);if(!p)return '';
 const ix=people(f).indexOf(p)+1;
 return 'คนที่ '+ix+' · '+(personName(p)||'ยังไม่ระบุชื่อ');
};
function options(f,id='',hint='— ไม่ผูกรายชื่อ —'){
 const list=people(f);
 return '<option value="">'+E(hint)+'</option>'+list.map(p=>'<option value="'+p.pid+'"'+(p.pid===id?' selected':'')+'>'+E(personLabel(f,p.pid))+'</option>').join('')+(id&&!list.some(p=>p.pid===id)?'<option value="" selected disabled>ไม่พบคนเดิมในรายชื่อ</option>':'');
}
function decorateCard(card,f,k,o){
 if(!Object.hasOwn(refKeys,k))return;
 const oldField=card.querySelector('[data-nsb-field="'+refKeys[k]+'"]');
 if(oldField){
  const holder=oldField.closest('.fg');
  if(holder){
   holder.hidden=!!o?.personId;
   if(!holder.hidden&&txt(o?.[refKeys[k]])){
    const label=holder.querySelector('span:first-child');if(label&&!label.textContent.endsWith(' (ข้อความเดิม)'))label.textContent+=' (ข้อความเดิม)';
   }
  }
 }
 const h=card.querySelector('.pill-item-head')||card.firstElementChild;
 h?.insertAdjacentHTML('afterend','<label class="fg mxf46-person"><span>เลือกบุคคลจากรายชื่อในคดี</span><select class="dot-inp" data-mxf46-link aria-label="เลือกบุคคลจากรายชื่อในคดี">'+options(f,o?.personId)+'</select></label>');
 if(k==='qaLog')drawPairs(card,o);
}
function refreshSelects(host,f){
 for(const e of host.querySelectorAll('[data-mxf46-link]')){
  const key=e.closest('[data-nsb-list]')?.dataset.nsbList,i=Number(e.closest('[data-nsb-row]')?.dataset.nsbRow),o=rows(f,key)[i];
  if(o)e.innerHTML=options(f,o.personId);
 }
}
function kv(k,v){return txt(v)?k+' : '+txt(v):''}
function describe(f,k,o,labels){
 const ref=refKeys[k];
 const out=Object.entries(labels).filter(([x])=>!(o?.personId&&x===ref)).map(([x,l])=>kv(l,o?.[x])).filter(Boolean);
 if(ref&&o?.personId){
  const l=personLabel(f,o.personId);
  out.unshift(kv(labels[ref]||'บุคคลที่เกี่ยวข้อง',l||'ไม่พบคนเดิมในรายชื่อ'+(txt(o.personSnapshot)?' · '+o.personSnapshot:'')));
 }
 if(k==='qaLog'){
  for(const [i,q] of pairs(o).entries())if(txt(q.q)||txt(q.a)||txt(q.status)){
   out.push('ถาม '+(i+1)+' : '+(txt(q.q)||'ไม่ได้ระบุคำถาม'),kv('ตอบ',q.a),kv('สถานะคำตอบ',q.status));
  }
 }
 return out.filter(Boolean);
}
const common=[
 'ขอให้เล่าเหตุการณ์ตามลำดับจากที่ท่านจำได้',
 'ช่วงนั้นท่านอยู่ที่ไหนและทำอะไรอยู่',
 'ท่านเห็นหรือได้ยินอะไรด้วยตนเอง และส่วนใดเป็นข้อมูลที่ได้รับจากผู้อื่น',
 'มีเอกสารหรือสิ่งใดที่ท่านต้องการอ้างถึงหรืออธิบายเพิ่มเติมหรือไม่',
 'มีจุดใดที่ท่านจำไม่ได้ ไม่แน่ใจ หรือต้องการแก้ไขหรือเพิ่มเติมหรือไม่'
];
const pairs=o=>Array.isArray(o?.pairs)?o.pairs:[];
function drawPairs(card,o){
 const box=card.querySelector('[data-mxf46-pairs]');if(!box)return;
 box.innerHTML=pairs(o).map((q,i)=>'<fieldset data-mxf46-pair="'+i+'"><legend>ข้อ '+(i+1)+'</legend><label>คำถาม<textarea data-mxf46-pairfield="q" aria-label="คำถาม ข้อ '+(i+1)+'" rows="2">'+E(q.q)+'</textarea></label><label>คำตอบตามที่ให้จริง<textarea data-mxf46-pairfield="a" aria-label="คำตอบ ข้อ '+(i+1)+'" rows="2">'+E(q.a)+'</textarea></label><label>สถานะคำตอบ<select data-mxf46-pairfield="status" aria-label="สถานะคำตอบ ข้อ '+(i+1)+'">'+['','ไม่ตอบ','จำไม่ได้','ไม่ทราบ','ขอให้บันทึกเพิ่มเติม'].map(v=>'<option'+(v===(q.status||'')?' selected':'')+' value="'+E(v)+'">'+E(v||'— ไม่ระบุ —')+'</option>').join('')+'</select></label><button class="del-link" type="button" data-mxf46-paircmd="del">ลบข้อ '+(i+1)+'</button></fieldset>').join('');
}
function field(k,t){
 return '<label class="fg"><span>'+E(t)+'</span><input type="text" class="dot-inp" data-nsb-field="'+k+'" aria-label="'+E(t)+'" autocomplete="off"></label>';
}
const qaFields={person:'ผู้ให้ถ้อยคำ',when:'วันและเวลาซักถาม',where:'สถานที่ซักถาม',by:'ผู้ซักถาม / ผู้บันทึก',notes:'รายละเอียดก่อนเริ่มหรือข้อสังเกตที่บันทึกจริง'};
G.mxNsbRowLabels.qaLog=qaFields;
G.mxNsbRowTemplates.qaLog='<div class="pill-item-head"><strong><span class="idx-sq">1</span>บันทึกซักถาม</strong><button type="button" class="del-link" data-nsb-remove>ลบรายการ</button></div><div class="mxf45-fields">'+Object.entries(qaFields).map(([k,t])=>field(k,t)).join('')+'</div><p class="mxf45-note">ใช้คำถามไม่ชี้นำ บันทึกตามที่ให้จริง เว้นว่างหรือระบุว่าไม่ตอบได้</p><div data-mxf46-pairs></div><div class="mxf45-toolbar"><button class="xbtn" type="button" data-mxf46-paircmd="add">+ เพิ่มข้อถามเอง</button><button class="xbtn" type="button" data-mxf46-paircmd="seed">เพิ่มคำถามพื้นฐาน</button></div>';
const referral={hospital:'โรงพยาบาล / ผู้รับหนังสือ',sender:'หน่วยงาน / ผู้ส่งตรวจ',collected:'วันเวลาเก็บสิ่งส่งตรวจที่บันทึกไว้',sample:'รหัสตัวอย่างปัสสาวะ / เลขอ้างอิงสิ่งส่งตรวจ',request:'รายการตรวจที่ขอ',contact:'ช่องทางติดต่อหน่วยผู้ส่ง (ถ้ามี)'};
Object.assign(G.mxNsbRowLabels.finding,referral);
G.mxNsbRowTemplates.finding+='<details class="mxf45-urine"><summary>ร่างหนังสือส่งตรวจปัสสาวะ (ถ้ามี)</summary><div class="mxf45-fields">'+Object.entries(referral).map(([k,t])=>field(k,t)).join('')+'</div><p class="mxf45-note">ใส่เลขหนังสือในช่องเลขที่หนังสือส่งตรวจด้านบน ไฟล์เป็นร่าง ไม่ใช่ผลตรวจหรือการยืนยันว่าได้ส่งแล้ว</p><button class="xbtn" type="button" data-mxf46-letter>ดาวน์โหลดร่างหนังสือส่งตรวจ Word</button><p role="status" data-mxf46-status></p></details>';
function letter(f,o){
 if(![o.hospital,o.sender,o.collected,o.sample,o.request,o.contact].some(txt))return [];
 const p=person(f,o.personId);
 const subject=p?(personName(p)||personLabel(f,o.personId)):o.personId?'':txt(o.who);
 return ['ร่างหนังสือส่งตรวจปัสสาวะ','เอกสารร่างสำหรับตรวจทาน ไม่ยืนยันว่าได้ส่งตรวจหรือว่าได้รับผลตรวจ','',
  'ที่ '+(txt(o.ref)||'................................'), 'จาก '+(txt(o.sender)||'................................'),
  'เรียน '+(txt(o.hospital)||'................................'),'เรื่อง ขอส่งตรวจตัวอย่างปัสสาวะ','',
  'บุคคลหรือสิ่งส่งตรวจ '+(subject||'................................'),
  'รหัสสิ่งส่งตรวจ '+(txt(o.sample)||'................................'),
  'วันเวลาเก็บสิ่งส่งตรวจ '+(txt(o.collected)||'................................'),
  'รายการตรวจที่ขอ '+(txt(o.request)||'................................'),
  ...(txt(o.contact)?['ติดต่อ '+txt(o.contact)]:[]),'','ผู้ลงนาม ................................'];
}
function install(A){
 const H=A.host;
 const hit=e=>{
  const f=A.state(), card=e.target.closest('[data-nsb-row]'), k=card?.closest('[data-nsb-list]')?.dataset.nsbList, o=card&&rows(f,k)[Number(card.dataset.nsbRow)];
  return f&&card&&o&&A.allowed()?{f,card,o,k}:null;
 };
 const change=e=>{
  const x=hit(e);if(!x)return;const {f,card,o,k}=x, t=e.target;
  if(t.hasAttribute('data-mxf46-link')){
   if(t.value&&!person(f,t.value))return;
   o.personId=t.value;if(t.value)o.personSnapshot=personName(person(f,t.value));else delete o.personSnapshot;
   const old=card.querySelector('[data-nsb-field="'+refKeys[k]+'"]')?.closest('.fg');if(old)old.hidden=!!t.value;
   A.save();return;
  }
  const key=t.dataset.mxf46Pairfield;
  if(k==='qaLog'&&['q','a','status'].includes(key)){
   const pair=pairs(o)[Number(t.closest('[data-mxf46-pair]')?.dataset.mxf46Pair)];
   if(pair){pair[key]=t.value;A.save();}
  }
 };
 H.addEventListener('input',change);H.addEventListener('change',change);
 H.addEventListener('click',async e=>{
  const cmd=e.target.closest('[data-mxf46-paircmd],[data-mxf46-letter]');if(!cmd)return;
  const x=hit(e);if(!x)return;const {card,f,o,k}=x;
  if(cmd.hasAttribute('data-mxf46-letter')){
   const status=card.querySelector('[data-mxf46-status]'),lines=letter(f,o);
   if(!lines.length){status.textContent='กรอกรายละเอียดการส่งตรวจก่อนดาวน์โหลดร่าง';return;}
   if(o.personId&&!person(f,o.personId)){status.textContent='ไม่พบผู้รับการตรวจเดิม ตรวจสอบและเลือกคนก่อน';return;}
   try{const v=await A.word(lines);A.download(new Blob([v],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}),'ร่างหนังสือส่งตรวจปัสสาวะ.docx');status.textContent='ดาวน์โหลดร่างแล้ว ยังไม่ได้ส่งตรวจ';}catch(err){status.textContent='สร้างไฟล์ไม่ได้: '+err.message;}return;
  }
  if(k!=='qaLog')return;
  if(!Array.isArray(o.pairs))o.pairs=[];
  const act=cmd.dataset.mxf46Paircmd;
  if(act==='add'){if(o.pairs.length<80)o.pairs.push({});}
  else if(act==='seed'){for(const q of common)if(o.pairs.length<80&&!o.pairs.some(p=>p.q===q))o.pairs.push({q});}
  else if(act==='del'){const i=Number(cmd.closest('[data-mxf46-pair]')?.dataset.mxf46Pair);if(!Number.isInteger(i)||i<0||i>=o.pairs.length)return;o.pairs.splice(i,1);}
  A.save();drawPairs(card,o);
 });
}
G.MXFreePerson={ensure,people,person,personName,personLabel,options,decorateCard,refreshSelects,describe,letter,install};
})(window);
