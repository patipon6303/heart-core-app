/* Mixed case only. No network transfer, automatic charge, or status inferred. */
(function(G){
'use strict';
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const field=(k,t,large=false)=>'<label class="fg"><span>'+E(t)+'</span>'+(large?'<textarea rows="2" class="dot-ta-inline"':'<input class="dot-inp" type="text"')+' data-nsb-field="'+k+'" aria-label="'+E(t)+'" autocomplete="off">'+(large?'</textarea>':'')+'</label>';
const rights={person:'ผู้ถูกจับที่เกี่ยวข้อง',notified:'การแจ้งสิทธิผู้ถูกจับตามที่เกิดขึ้นจริง',drugRight:'การให้ข้อมูลเรื่องสิทธิในคดียาเสพติด (ถ้ามี)',treatment:'การสอบถามหรือส่งบำบัด (ถ้ามี)',health:'สภาพร่างกายที่สังเกตได้',recording:'การบันทึกภาพและเสียงขณะจับ',phoneConsent:'การขอความยินยอมเข้าถึงข้อมูลโทรศัพท์ (ถ้ามี)',relative:'การแจ้งญาติหรือผู้ไว้ใจ'};
const delivery={person:'ผู้ถูกนำส่ง',recipient:'พนักงานสอบสวนผู้รับตัว',place:'สถานที่ควบคุม / สถานที่นำส่ง',arrival:'วันเวลาถึงสถานที่ควบคุม',actual:'รายละเอียดการนำส่งที่เกิดขึ้นจริง'};
const groups={rightsLog:['บันทึกสิทธิและการควบคุมตัว',rights],deliveryLog:['บันทึกการนำส่ง',delivery]};
for(const [k,[title,fields]] of Object.entries(groups)){
 G.mxNsbRowLabels[k]=fields;
 G.mxNsbRowTemplates[k]='<div class="pill-item-head"><strong><span class="idx-sq">1</span>'+title+'</strong><button type="button" class="del-link" data-nsb-remove>ลบรายการ</button></div><div class="mxf45-fields">'+Object.entries(fields).map(([k,t])=>field(k,t,['notified','actual'].includes(k))).join('')+'</div>';
}
const assays=['เมทแอมเฟตามีน (MET)','คีตามีน (KET)','เอ็มดีเอ็มเอ / ยาอี (MDMA)','โคเคน (COC)'];
G.mxNsbRowLabels.finding.assays='สารที่ชุดทดสอบปัสสาวะครอบคลุม';
G.mxNsbRowTemplates.finding+='<details class="mxf45-urine"><summary>ชุดทดสอบปัสสาวะ (ถ้ามี)</summary><p>เลือกเฉพาะสารที่ชุดตรวจครอบคลุม การเลือกสารไม่ได้หมายความว่าตรวจพบ</p><fieldset><legend>สารที่ชุดทดสอบปัสสาวะครอบคลุม</legend>'+assays.map(x=>'<label><input type="checkbox" data-mxf45-assay value="'+E(x)+'"> '+E(x)+'</label>').join('')+'</fieldset></details>';
const slots={scene:'ภาพขณะจับกุม',front:'ภาพด้านหน้า',back:'ภาพด้านหลัง',left:'ภาพด้านซ้าย',right:'ภาพด้านขวา'};
const prefix='mxF45_', faces=['front','back','left','right'], focusPhoto=new WeakMap();
const validPhotoKey=id=>/^(?:scene|front|back|left|right|extra[0-9]+|face_p[a-f0-9]{24}_(?:front|back|left|right))$/.test(id);
const cmds=[['preview','ดูตัวอย่าง'],['word','ส่งออก Word'],['nsb','ไฟล์นำเข้าเว็บ บช.ปส.'],['web','กรอกเว็บราชการ'],['map','ผังความเชื่อมโยง'],['lc','เปิด Link Chart'],['import','ดึงจากไฟล์บันทึกจับกุม'],['pack','เอกสารทั้งชุด']];
const btn=(k,l)=>'<button type="button" class="xbtn" data-mxf45-cmd="'+k+'">'+E(l)+'</button>';
const sections=Object.entries(groups).map(([k,[title]])=>'<section class="mxf45-block"><h2>'+E(k==='rightsLog'?'การแจ้งสิทธิผู้ถูกจับและการควบคุมตัว':'นำส่งพนักงานสอบสวน')+'</h2><div class="pill-box"><div data-nsb-list="'+k+'"></div><div class="pill-foot"><button type="button" class="btn-solid-blue" data-nsb-add="'+k+'">+ เพิ่ม'+title+'</button></div></div></section>').join('');
const qaSection='<details class="mx-nsb-optional mxf46-qa"><summary>บันทึกซักถามรายคน (ถ้ามี)</summary><p>เลือกบุคคลจากรายชื่อ เพิ่มข้อถามเองหรือใช้คำถามพื้นฐาน คำตอบจะไม่ถูกเติมให้</p><div data-nsb-list="qaLog"></div><div class="pill-foot"><button type="button" class="btn-solid-blue" data-nsb-add="qaLog">+ เพิ่มบันทึกซักถาม</button></div></details>';
const photoSection='<section class="mxf45-block"><h2>ภาพถ่าย / ไฟล์แนบ</h2><div id="mxf45Photos"></div><p class="mxf45-note">ภาพเก็บในเครื่องและแนบแยกในชุดเอกสาร เลือก JPG, PNG หรือ WebP</p></section>';
const bar='<div class="mxf45-toolbar" role="group" aria-label="เครื่องมือคดีผสม">'+cmds.map(x=>btn(...x)).join('')+'</div>';
const draw=(host,photos,f)=>{
 const area=host.querySelector('#mxf45Photos'); if(!area)return;
 const photo=(id,label)=>{const u=photos[prefix+id],cap=f?.photoCaps?.[id]||'';
  return '<div class="mxf45-photo"><label class="mxf45-photo-pick">'+(jpeg(u)?'<img alt="'+E(label)+'" src="'+u+'">':'<span aria-hidden="true">📷</span>')+'<b>'+E(label)+'</b><input type="file" data-mxf45-photo="'+id+'" aria-label="'+E('เลือกรูป '+label)+'" accept="image/jpeg,image/png,image/webp"></label>'+(jpeg(u)?'<label>คำบรรยาย <input type="text" maxlength="250" data-mxf45-cap="'+id+'" value="'+E(cap)+'"></label>'+btn('photo-remove:'+id,'นำรูปออก'):'')+'</div>';
 };
 const extras=Object.keys(photos).map(k=>k.match(/^mxF45_(extra[0-9]+)$/)?.[1]).filter(Boolean);
 const m=G.MXFreePerson, list=m?.people(f)||[];
 const selection=focusPhoto.get(f)||'';
 const id=m?.person(f,selection)?selection:'';
 const old=faces.filter(k=>jpeg(photos[prefix+k]));
 const orphan=Object.keys(photos).map(k=>k.slice(prefix.length)).filter(k=>k.startsWith('face_')&&validPhotoKey(k)&&!m?.person(f,k.split('_')[1])&&jpeg(photos[prefix+k]));
 const legacy=[...old,...orphan].map(k=>photo(k,(slots[k]||slots[k.split('_')[2]]||'ภาพเดิม')+' · ยังไม่ผูกกับรายชื่อปัจจุบัน'));
 area.innerHTML='<div class="mxf45-photos">'+photo('scene',slots.scene)+extras.map((x,i)=>photo(x,'ภาพเพิ่มเติม '+(i+1))).join('')+'</div><div class="mxf45-photo-more"><label class="xbtn">ถ่ายภาพเพิ่มเติม <input type="file" accept="image/*" capture="environment" data-mxf45-photo="extra" aria-label="ถ่ายภาพเพิ่มเติม"></label><label class="xbtn">เลือกจากเครื่อง <input type="file" accept="image/jpeg,image/png,image/webp" multiple data-mxf45-photo="extra" aria-label="เลือกภาพเพิ่มเติมจากเครื่อง"></label></div><h3>ภาพ 4 ด้านแยกรายคน</h3>'+
 (list.length?'<label class="mxf46-person">เลือกผู้ต้องหาสำหรับภาพ 4 ด้าน <select data-mxf46-photo-person aria-label="เลือกผู้ต้องหาสำหรับภาพ 4 ด้าน">'+m.options(f,id,'— เลือกผู้ต้องหา —')+'</select></label>':'<p class="mxf45-note">เพิ่มรายชื่อผู้ต้องหาก่อนแนบภาพ 4 ด้าน</p>')+
 (id?'<div class="mxf45-photos">'+faces.map(k=>photo('face_'+id+'_'+k,slots[k])).join('')+'</div>':'')+
 (legacy.length?'<details class="mx-nsb-optional"><summary>ภาพเดิมที่ยังไม่ได้ผูกกับรายชื่อ</summary><div class="mxf45-photos">'+legacy.join('')+'</div></details>':'');
};
function jpeg(s){return typeof s==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s)}
function photoData(p,f){
 return Object.keys(p).flatMap(k=>{
  if(!k.startsWith(prefix))return [];
  const id=k.slice(prefix.length);if(!validPhotoKey(id)||!jpeg(p[k]))return [];
  const [tag,pid,side]=id.split('_');
  const name=tag==='face'?[slots[side],G.MXFreePerson?.personLabel(f,pid)||'ไม่พบคนเดิมในรายชื่อ'].join(' · '):slots[id]?(faces.includes(id)?slots[id]+' · ยังไม่ระบุบุคคล':slots[id]):'ภาพเพิ่มเติม '+id.slice(5);
  return [{id,url:p[k],name,caption:f?.photoCaps?.[id]||''}];
 });
}
function paragraph(name,value){return String(value??'').trim()?name+' : '+String(value).trim():''}
function rows(f,k){return Array.isArray(f?.nsb?.[k])?f.nsb[k]:[]}
function formLines(f){
 const a=['บันทึกการจับกุม (ไฟล์สำหรับนำเข้าระบบ บช.ปส.)','เอกสารร่างจากข้อมูลที่บันทึกไว้ ตรวจทานก่อนนำเข้า',''];
 for(const [k,l] of Object.entries({recordPlace:'สถานที่ทำการบันทึก',recordDate:'วันที่บันทึก',recordTime:'เวลาบันทึก',arrestDate:'วันที่จับกุม',arrestTime:'เวลาจับกุม',arrestPlace:'สถานที่จับกุม',arrLat:'พิกัดจับกุม Lat',arrLng:'พิกัดจับกุม Long',count:'จำนวนผู้ถูกจับ'}))a.push(paragraph(l,f[k]));
 for(const o of rows(f,'dir'))a.push(paragraph('ชุดอำนวยการ',o.members));
 for(const o of rows(f,'team'))a.push(paragraph('หัวหน้าชุดจับกุม',o.lead),paragraph('เจ้าหน้าที่ชุดจับกุม',o.members));
 rows(f,'person').forEach((o,i)=>{
  const address=[o.addr,o.tam&&'ตำบล '+o.tam,o.amp&&'อำเภอ '+o.amp,o.prov&&'จังหวัด '+o.prov].filter(Boolean).join(' ');
  a.push('','ผู้ต้องหาที่ '+(i+1),...Object.entries({prefix:'คำนำหน้า',fname:'ชื่อ',mname:'ชื่อกลาง',lname:'นามสกุล',age:'อายุ',cid:'เลขประจำตัวประชาชน',pass:'เลขหนังสือเดินทาง',tel:'เบอร์โทรศัพท์',nat:'สัญชาติ'}).map(([k,l])=>paragraph(l,o[k])),paragraph('ที่อยู่',address));
 });
 for(const k of Object.keys(G.mxNsbEvidence||{}))for(const o of rows(f,k)){
  const values=Object.entries(G.mxNsbRowLabels[k]||{}).map(([x,l])=>paragraph(l,o[x])).filter(Boolean);
  if(values.length)a.push('',G.mxNsbEvidence[k],...values);
 }
 for(const o of rows(f,'charge'))if(o.text)a.push('',paragraph('ข้อกล่าวหา',o.text),paragraph('ผู้ต้องหาที่เกี่ยวข้อง',o.personId?(G.MXFreePerson?.personLabel(f,o.personId)||'ไม่พบคนเดิมในรายชื่อ'):o.person));
 a.push('',paragraph('พฤติการณ์ในการจับกุม',f.story)); return a.filter(Boolean).flatMap(s=>s.split(/\r?\n/));
}
function graph(f){
 const title=String(f.topic||'ผังคดีผสม').slice(0,160),nodes=[],edges=[];
 const add=(type,name,notes='')=>{if(!String(name).trim())return '';const i=nodes.length,id='mxm'+(i+1);nodes.push({id,type,name:String(name).slice(0,160),notes:String(notes),showNotes:!!notes,x:180+(i%4)*330,y:160+Math.floor(i/4)*205});return id;};
 for(const o of rows(f,'person'))add('person',[o.prefix,o.fname,o.mname,o.lname].filter(Boolean).join(' '),'ระบุในบันทึกคดีผสม');
 if(f.arrestPlace)add('place',f.arrestPlace,'สถานที่จับกุมที่บันทึก');
 let last='';
 for(const o of rows(f,'sequence')){
  if(![o.when,o.where,o.observation,o.source].some(x=>String(x||'').trim()))continue;
  const id=add('event',o.when||o.where||'เหตุการณ์ที่บันทึก',[o.where,o.observation,o.source].filter(Boolean).join('\n'));
  if(last)edges.push({id:'mxme'+edges.length,from:last,to:id,label:'ตามลำดับที่บันทึก'});last=id;
 }
 return {title,nodes,edges};
}
function install(A){
 const host=A.host,D=document;
 const status=s=>{const e=host.querySelector('#mxf45Status');if(e)e.textContent=s;};
 const dialog=(title,inner)=>{
  let el=D.getElementById('mxf45Dialog');
  if(!el){el=D.createElement('dialog');el.id='mxf45Dialog';D.body.append(el);}
  el.innerHTML='<header><h2>'+E(title)+'</h2><button type="button" class="xbtn" data-close>ปิด</button></header><div class="mxf45-dialog-body">'+inner+'</div>';
  el.querySelector('[data-close]').onclick=()=>el.close();if(!el.open)el.showModal();return el;
 };
 const renderPhotos=()=>draw(host,A.photos(),A.state());
 const statusPrefix='ตรวจทานก่อนใช้ เอกสารยังไม่ได้ส่งเข้าระบบหรือส่งมอบ';
 host.addEventListener('change',async e=>{
  const el=e.target,id=el.dataset?.mxf45Photo;if(!A.allowed())return;
  const f=A.state(),P=A.photos();if(!f)return;
  if(el.hasAttribute('data-mxf46-photo-person')){focusPhoto.set(f,el.value);renderPhotos();return;}
  if(id!=='extra'&&!validPhotoKey(id))return;
  for(const file of Array.from(el.files||[])){
   if(Object.keys(P).filter(x=>/^mxF45_extra[0-9]+$/.test(x)).length>=12&&id==='extra'){status('เพิ่มภาพเพิ่มเติมได้ไม่เกิน 12 ภาพ');break;}
   if(file.size>25*1024*1024){status('ไฟล์ภาพใหญ่เกิน 25 MB');break;}
   const u=await A.shrink(file);
   if(A.state()!==f||A.photos()!==P)return;
   if(!jpeg(u)){status('เปิดภาพนี้ไม่ได้ ลองใช้ JPG, PNG หรือ WebP');break;}
   if(id.startsWith('face_')&&!G.MXFreePerson?.person(f,id.split('_')[1])){status('ไม่พบคนที่เลือก ไม่ได้บันทึกรูป');return;}
   let n=Date.now();while(id==='extra'&&Object.hasOwn(P,prefix+'extra'+n))n++;
   const key=prefix+(id==='extra'?'extra'+n:id);
   const prev=P[key];P[key]=u;
   if(!A.savePhotos()){if(prev)P[key]=prev;else delete P[key];status('พื้นที่เก็บภาพในเครื่องเต็ม รูปเดิมยังอยู่');break;}
   status('เก็บภาพไว้ในเครื่องแล้ว');
  }
  renderPhotos();
 });
 host.addEventListener('input',e=>{const id=e.target.dataset?.mxf45Cap,f=A.state();if(!f||!id||!A.allowed()||!jpeg(A.photos()[prefix+id]))return;f.photoCaps=f.photoCaps||{};f.photoCaps[id]=e.target.value;A.save();});
 host.addEventListener('click',async e=>{
  const command=e.target.closest('[data-mxf45-cmd]')?.dataset.mxf45Cmd, f=A.state();
  if(!command||!f||!A.allowed())return;
  try{
   if(command.startsWith('photo-remove:')){
    const k=command.split(':')[1],P=A.photos(),old=P[prefix+k];delete P[prefix+k];
    if(!A.savePhotos()){P[prefix+k]=old;status('ลบรูปไม่ได้');return;}
    if(f.photoCaps)delete f.photoCaps[k];A.save();renderPhotos();return;
   }
   if(command==='import'){A.importRecord();return;}
   if(command==='lc'){window.open('linkchart/index.html','maxpolices_linkchart');return;}
   const all=A.lines(),pics=photoData(A.photos(),f);
   if(command==='map'){
    const chart=graph(f);
    if(!chart.nodes.length){status('กรอกชื่อบุคคลหรือสถานที่ หรือเพิ่มช่วงเหตุการณ์ก่อนทำผัง');return;}
    const d=dialog('ผังความเชื่อมโยง','<p>แสดงเฉพาะบุคคล สถานที่ และลำดับเหตุที่กรอกไว้ ไม่สร้างความสัมพันธ์ระหว่างคนให้อัตโนมัติ</p><div class="mxf45-map">'+chart.nodes.map(n=>'<article><b>'+E(n.name)+'</b><div>'+E(n.notes)+'</div></article>').join('')+'</div><button type="button" class="xbtn" data-open-chart>เปิดผังนี้ใน Link Chart</button>');
    d.querySelector('[data-open-chart]').onclick=()=>{try{localStorage.setItem('lc_pending_chart_v1',JSON.stringify({v:1,chart,at:Date.now()}));if(!window.open('linkchart/index.html','maxpolices_linkchart'))status('อนุญาตหน้าต่างใหม่แล้วกดอีกครั้ง');}catch(_){status('ส่งผังในเครื่องไม่ได้');}};return;
   }
   if(command==='preview'){
    if(!all.length&&!pics.length){status('ยังไม่มีข้อมูลให้ดูตัวอย่าง');return;}
    const content='<h3>บันทึกการจับกุม (คดีผสม)</h3><p>'+statusPrefix+'</p><pre>'+E(all.join('\n'))+'</pre>'+pics.map(p=>'<figure><img alt="'+E(p.name)+'" src="'+p.url+'"><figcaption>'+E([p.name,p.caption].filter(Boolean).join(' · '))+'</figcaption></figure>').join('');
    const d=dialog('ดูตัวอย่างเอกสาร','<button type="button" class="xbtn" data-print>พิมพ์ / บันทึก PDF</button>'+content);
    d.querySelector('[data-print]').onclick=()=>{const w=window.open('','_blank');if(!w){status('อนุญาตหน้าต่างใหม่เพื่อพิมพ์');return;}w.opener=null;w.document.open();w.document.write('<!doctype html><html lang="th"><meta charset="utf-8"><title>คดีผสม</title><style>@page{size:A4;margin:18mm}body{font:16px/1.55 Tahoma,sans-serif}pre{white-space:pre-wrap;font:inherit;overflow-wrap:anywhere}figure{break-inside:avoid;margin:12px 0}img{max-width:100%;max-height:170mm}</style>'+content);w.document.close();Promise.all(Array.from(w.document.images,im=>im.decode().catch(()=>{}))).then(()=>{w.focus();w.print();});};return;
   }
   if(command==='web'){
    const links=A.portals().map(([n,u])=>'<a class="xbtn" target="_blank" rel="noopener noreferrer" href="'+E(u)+'">'+E(n)+'</a>').join('');
    const d=dialog('กรอกเว็บราชการ','<p>ทบทวนแล้วคัดลอกเฉพาะช่องที่ต้องใช้ แอปไม่ส่งข้อมูลหรือกดบันทึกบนเว็บให้</p><div class="mxf45-toolbar">'+links+'</div><label>ข้อมูลสำหรับคัดลอก<textarea rows="10" readonly>'+E(all.join('\n'))+'</textarea></label><button type="button" class="xbtn" data-copy>คัดลอกข้อความ</button><p role="status" data-copied></p>');
    d.querySelector('[data-copy]').onclick=async()=>{const ta=d.querySelector('textarea');try{await navigator.clipboard.writeText(ta.value);d.querySelector('[data-copied]').textContent='คัดลอกแล้ว';}catch(_){ta.focus();ta.select();d.querySelector('[data-copied]').textContent='กด Ctrl+C เพื่อคัดลอก';}};return;
   }
   if(!all.length&&!pics.length){status('กรอกข้อมูลก่อนสร้างไฟล์');return;}
   const mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
   if(command==='word'||command==='nsb'){
    const nsb=command==='nsb',lines=nsb?formLines(f):['บันทึกการจับกุม (คดีผสม)',statusPrefix,'',...all];
    if(nsb&&lines.length<=2){status('ยังไม่มีข้อมูลสำหรับใส่ไฟล์ บช.ปส.');return;}
    const bytes=await A.word(lines);
    A.download(new Blob([bytes],{type:mime}),nsb?'ร่างนำเข้า-บชปส-คดีผสม.docx':'บันทึกคดีผสม.docx');
    status(nsb?'ดาวน์โหลดร่างแล้ว ยังไม่ได้ตรวจว่าระบบ บช.ปส. รับครบทุกช่อง':'ดาวน์โหลด Word แล้ว ภาพอยู่ในชุดเอกสาร ZIP');return;
   }
   if(command==='pack'){
    const files={};
    if(all.length)files['01-บันทึกคดีผสม.docx']=await A.word(['บันทึกการจับกุม (คดีผสม)',statusPrefix,'',...all]);
    for(const [key,n] of [['rightsLog','02-บันทึกสิทธิและการควบคุมตัว'],['deliveryLog','03-บันทึกการนำส่ง'],['finding','04-บันทึกผลตรวจ'],['qaLog','05-บันทึกซักถาม']]){
     const labels=G.mxNsbRowLabels[key],parts=rows(f,key).flatMap(o=>{const x=G.MXFreePerson?.describe(f,key,o,labels)||Object.entries(labels).map(([k,l])=>paragraph(l,o[k])).filter(Boolean);return x.length?['',...x]:[];});
     if(parts.length)files[n+'.docx']=await A.word([n.slice(3),statusPrefix,...parts]);
    }
    for(const [i,o] of rows(f,'finding').entries()){const letter=G.MXFreePerson?.letter(f,o);if(letter?.length&&(!o.personId||G.MXFreePerson.person(f,o.personId)))files['06-ร่างหนังสือส่งตรวจปัสสาวะ-'+(i+1)+'.docx']=await A.word(letter);}
    for(const [i,p] of pics.entries())files['ภาพแนบ/'+String(i+1).padStart(2,'0')+'-'+p.name.replace(/[^\p{L}\p{M}\p{N} .·_-]/gu,'_').slice(0,120)+'.jpg']=Uint8Array.from(atob(p.url.split(',')[1]),c=>c.charCodeAt(0));
    if(pics.length)files['ภาพแนบ/รายการภาพ.txt']=new TextEncoder().encode(pics.map((p,i)=>(i+1)+'. '+p.name+(p.caption?' : '+p.caption:'')).join('\r\n'));
    A.download(new Blob([await A.zip(files)],{type:'application/zip'}),'ชุดเอกสารคดีผสม.zip');status('ดาวน์โหลดชุดเอกสารแล้ว ยังไม่ได้ส่งหรือมอบให้ใคร');
   }
  }catch(err){status('ทำรายการไม่สำเร็จ: '+err.message);}
 });
}
function decorate(host,f,photos){
 const paper=host.querySelector('.mx-nsb');if(!paper)return;
 paper.insertAdjacentHTML('afterbegin',bar+'<p id="mxf45Status" role="status" aria-live="polite"></p>');
 const statement=paper.querySelector('[data-nsb-list="statement"]')?.closest('.pill-wrap');
 if(statement)statement.insertAdjacentHTML('afterend',qaSection);else paper.insertAdjacentHTML('beforeend',qaSection);
 paper.insertAdjacentHTML('beforeend',sections+photoSection+'<div class="mxf45-bottom">'+btn('preview','ดูเอกสาร / พิมพ์')+'</div>');
 draw(host,photos,f);
}
function applyImport(f,M){
 const dst={};for(const [into,from] of Object.entries({recordPlace:'recPlace',arrestPlace:'place',recordDate:'rdate',recordTime:'rtime',arrestDate:'date',arrestTime:'time',arrLat:'lat',arrLng:'lng',story:'story',count:'given'})){if(M[from])dst[into]=String(M[from]);}
 if(M.sourceUnit)dst.caseSource='ต้นฉบับจาก '+M.sourceUnit;
 const by={};
 if(M.cmd?.length)by.dir=[{members:M.cmd.join('\n')}];
 if(M.lead||M.team?.length)by.team=[{lead:M.lead||'',members:(M.team||[]).join('\n')}];
 if(M.people?.length)by.person=M.people.map(o=>({prefix:o.prefix||'',fname:o.first||'',mname:o.mid||'',lname:o.last||'',age:o.age||'',cid:o.idn||'',addr:o.addr||''}));
 if(M.charges?.length)by.charge=M.charges.map(text=>({text}));
 if(M.items?.length)by.other=M.items.map(desc=>({desc}));
 if(M.stmt)by.statement=[{text:M.stmt}];
 f.nsb=f.nsb||{};
 // Fill blank scalar fields and append reviewed rows without changing existing facts.
 for(const [key,value] of Object.entries(dst))if(!String(f[key]??'').trim())f[key]=value;
 for(const [key,values] of Object.entries(by)){
  const list=Array.isArray(f.nsb[key])?f.nsb[key]:(f.nsb[key]=[]);
  for(const value of values)if(!list.some(x=>Object.keys(value).every(k=>String(x?.[k]??'')===String(value[k]??''))))list.push(value);
 }
}
G.MXFreeTools={install,decorate,applyImport,assays,groups,refreshPhotos:draw};
})(window);
