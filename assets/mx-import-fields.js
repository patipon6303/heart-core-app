(function(root){
'use strict';
const clean=s=>String(s??'').replace(/\r/g,'').replace(/[\u200b-\u200d\ufeff\u2060]/g,'').replace(/ํา/g,'ำ');
const pdfLabels=v=>clean(v).replace(/^\s*(สถานที|หน่วยที|หน่วยงานที)(?=ทำการ|ทำบันทึก|บันทึก|จับกุม|ตรวจยึด)/gm,m=>m.replace(/ที$/,'ที่')).replace(/^(\s*วัน\s*เดือน\s*)ป(?=\s|:)/gm,'$1ปี').replace(/^(\s*วัน\s*เดือน\s*ปี\s*)ที(?=\s*บันทึก)/gm,'$1ที่');
const digits=s=>String(s??'').replace(/[๐-๙]/g,d=>String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)));
const titleKind=l=>{
 const s=l.trim();
 if(s.length>80)return '';
 if(/^บัญชีของกลางลำดับที่/.test(s))return '';   /* หัวช่องกรอกมุมกระดาษ ไม่ใช่ชื่อเอกสาร */
 if(/^บันทึก(?:การ)?ตรวจยึด/.test(s))return 'seizure';
 if(/^บันทึก(?:การ)?ตรวจค้น(?:และ)?จับ(?:กุม)?(?:\s|$|[(/–-])/.test(s))return 'arrest';   /* "บันทึกการตรวจค้นจับกุม" (แบบทหารพราน) */
 if(/^บันทึก(?:การ)?จับ(?:กุม)?(?:\s|$|[(/–-])/.test(s))return 'arrest';
 if(/^(?:บันทึก(?:การ)?(?:ยินยอม|ตรวจค้น|ควบคุม|แจ้งสิทธิ)|หนังสือ(?:ยินยอม|ส่งตรวจ)|บัญชีของกลาง|แบบ(?:แจ้ง|บันทึกการควบคุม)|ภาพถ่ายประกอบ|ใบรายงานผล|เอกสารแนบ|สำเนาบัตร)/.test(s))return 'annex';
 return '';
};
function split(v){
 const lines=clean(v).split('\n'), cuts=[];
 for(let i=0;i<lines.length;i++){
   const l=lines[i].trim(),k=titleKind(l);if(!k)continue;
   // A short title at the start of a line, not a phrase in a case narrative.
   const prev=cuts.at(-1);if(prev&&prev.label===l&&i-prev.at<8)continue;
   cuts.push({at:i,kind:k,label:l});
 }
 if(!cuts.some(c=>c.kind!=='annex')){
   const stop=cuts.find(c=>c.at>0)?.at??lines.length;
   return [{kind:'unknown',label:'ช่วงต้นฉบับก่อนเอกสารแนบ',text:lines.slice(0,stop).join('\n')}];
 }
 return cuts.map((c,i)=>({...c,text:lines.slice(i===0?0:c.at,cuts[i+1]?.at??lines.length).join('\n')})).filter(c=>c.kind!=='annex'&&c.text.trim()).slice(0,20);
}
function first(t,patterns){
 for(const p of patterns){const x=p.exec(t);const v=x?.[1]?.replace(/^[\s:：–-]+/,'').trim();if(v&&/[^\s.…_]/.test(v))return v;}
 return '';
}
const placeEnd=/\s+(?:พิกัด|Latitude|Lat\.?\s*[:=]|วัน\s*เดือน\s*ปี|เวลา\s*[:：])/i;
const safePlace=s=>s.split(placeEnd)[0].trim();
const RANK='(?<![ก-๙.])(?:ว่าที่\\s*)?(?:พล\\.[ตทอ]\\.[อทต]\\.|พ\\.[ตทอ]\\.(?:[อทต]\\.)?|ร\\.[ตทอ]\\.(?:[อทต]\\.)?|ด\\.ต\\.|จ\\.ส\\.[ตทอ]\\.|ส\\.[ตทอ]\\.(?:[อทต]\\.)?|จ\\.[ตทอ]\\.|อส\\.(?:ทพ\\.|ต\\.)?|นายหมวด(?:เอก|โท|ตรี)|นายหมู่(?:ใหญ่|เอก|โท|ตรี)|สมาชิก(?:เอก|โท|ตรี)|ม\\.[ญทต]\\.)';   /* impseizure-20261206 */
/* บันทึกที่เรียงรายชื่อเป็นย่อหน้าตามหน่วย: หัวข้อหน่วยไม่มียศ จึงข้ามไป */
function unitTeam(t){
 const a=/(?:จับกุม|ตรวจยึด)ประกอบด้วย\s*[:：]?[ \t]*\n/.exec(t);if(!a)return [];
 const rest=t.slice(a.index+a[0].length), stop=rest.search(/\n\s*ได้ร่วมกัน/);if(stop<0)return [];
 const rank=new RegExp(RANK), cut=new RegExp('\\s*,\\s*|\\s+และ\\s*(?='+RANK.replace('(?<![ก-๙.])','')+')'), out=[];
 /* บางไฟล์พิมพ์วรรณยุกต์ก่อนสระ (ตาเห็นเหมือนกัน): สลับเฉพาะตอนค้นยศ ความยาวเท่าเดิม ชื่อคัดตามต้นฉบับ */
 const norm=s=>s.replace(/([\u0e48-\u0e4b])([\u0e31\u0e34-\u0e3a])/g,'$2$1');
 for(const line of rest.slice(0,stop).split('\n')){
   if(/ลงชื่อ|^\s*\(/.test(line))continue;
   for(const piece of line.split(cut)){const m=rank.exec(norm(piece));if(!m)continue;const who=piece.slice(m.index).replace(/\s*และ\s*$/,'').replace(/\s{2,}/g,' ').trim();if(who.length>5&&!out.includes(who))out.push(who);}
 }
 return out;
}
function points(t,place){
 if(!/^จุดเกิดเหตุที่/.test(place))return place;
 const lines=t.split('\n'), at=lines.findIndex(l=>l.includes(place)), got=[];
 for(let i=at;i>=0&&i<lines.length;i++){const l=lines[i].trim();if(!l||/^\(?\s*พิกัด/.test(l))continue;if(!/^จุดเกิดเหตุที่/.test(l))break;got.push(safePlace(l));}
 return got.join(' ')||place;
}
/* ข้อมีเลขลำดับ: ต่อบรรทัดที่ถูกตัดกลับเข้าข้อเดิม แล้วตัดเลขลำดับออก */
function numbered(lines){
 const no=/^[\d๐-๙]{1,2}\s*[.)](?![\d๐-๙])\s*/, L=lines.filter(l=>!/\(\s*ลงชื่อ\s*\)|^[.…_\s]+$/.test(l));
 if(!L.length||!no.test(L[0]))return L;
 return L.reduce((o,l)=>{if(no.test(l))o.push(l.replace(no,''));else o[o.length-1]+=' '+l;return o;},[]);
}
/* "นำโดย พ.ต.ท.ก ข สว.อก.(…)ร.ต.อ.ค ง รอง สว.สส.ฯ, ด.ต.จ ฉ, …" → ตัดตามยศ เก็บเฉพาะ ยศ+ชื่อ+สกุล (ตำแหน่งท้ายชื่อไม่เอา) */
function rankSplit(s){
 const re=new RegExp(RANK,'g'), at=[]; let m; s=String(s).replace(/พร้อมด้วย|ประกอบด้วย/g,' ');
 while((m=re.exec(s)))at.push(m.index);
 return at.map((a,i)=>s.slice(a,at[i+1]??s.length).replace(/[\s,]+$/,'').replace(/\s+และ$/,'').trim()).map(p=>{const n=new RegExp('^('+RANK.replace('(?<![ก-๙.])','')+')\\s*([ก-๙]{2,})\\s+([ก-๙]{2,})').exec(p);return n?(/\.$/.test(n[1])?n[1]:n[1]+' ')+n[2]+' '+n[3]:p;}).filter(p=>p.length>5);
}
function meta(raw){
 const t=clean(raw);
 const sourceUnit=first(t,[/^\s*(?:หน่วย(?:งาน)?ที่บันทึก|สังกัด(?:ของเจ้าหน้าที่ผู้จับกุม)?|ชื่อสถานี)\s*[:：]?\s*([^\n]+)/m, /^(?:\s*ที่\s*)?((?:สถานีตำรวจ(?:ภูธร|นครบาล)|สภ\.|สน\.)[^\n]{2,75})$/m, /^\s*สถานที่(?:ทำการ|จัดทำ|ทำ)?บันทึก(?:ฯ)?\s*[:：]?\s*((?:สภ\.|สน\.|สถานีตำรวจ(?:ภูธร|นครบาล)?)\s*[ก-๙]+)/m]);
 const recPlace=safePlace(first(t,[/^\s*(?:สถานที่(?:ทำการ|จัดทำ|ทำ)?บันทึก|เขียนที่)\s*[:：]?\s*([^\n]+)/m]));
 const place=points(t,safePlace(first(t,[/^\s*สถานที่(?:ทำการ)?จับ(?:กุม)?(?:\s*(?:\/|และ)\s*(?:ที่)?เกิดเหตุ)?\s*[:：]?\s*([^\n]+)/m,/^\s*(?:สถานที่ตรวจยึด(?:\s*(?:และ|\/)\s*(?:ที่)?เกิดเหตุ)?|สถานที่พบของกลาง)\s*[:：]?\s*([^\n]+)/m])));
 const grab=(p)=>{const x=p.exec(digits(t));return x?.[1]??'';};
 // Coordinates only on explicitly labelled lines. Never infer from an address or an arbitrary number pair.
 let lat=grab(/(?:ละติจูด|\bLat(?:itude)?\.?)\s*[:=：]?\s*(-?\d{1,2}\.\d+)/i);
 let lng=grab(/(?:ลองจิจูด|ลองติจูด|\bLong?(?:itude)?\.?)\s*[:=：]?\s*(-?\d{1,3}\.\d+)/i);
 if(!lat&&!lng){const m=/พิกัด(?:จับกุม|ตรวจยึด)?\s*[:：]?\s*(-?\d{1,2}\.\d+)\s*[,，]\s*(-?\d{1,3}\.\d+)/i.exec(digits(t));if(m){lat=m[1];lng=m[2];}}
 if(!lat||!lng||Math.abs(+lat)>90||Math.abs(+lng)>180){lat='';lng='';}
 let lead=first(t,[/^\s*(?:หัวหน้า(?:ชุด)?จับกุม|นำโดย)\s*[:：]?\s*([^\n]+)/m, /^(?:เจ้าหน้าที่ตำรวจ[^\n]{0,75})\s*นำโดย\s+([^\n,]{4,130}?)(?=\s*(?:พร้อมด้วย|ประกอบด้วย)|$)/m]);
 const teamLine=first(t,[/^\s*(?:เจ้าหน้าที่(?:ตำรวจ)?(?:ผู้)?จับกุม|ชุดจับกุม)\s*[:：]\s*([^\n]+)/m]);
 const commander=first(t,[/^\s*อำนวยการสั่งการ(?:จับกุม)?โดย\s*[:：]?\s*([^\n]+)/m,/^\s*(?:ชุดอำนวยการ|ภายใต้การอำนวยการ(?:ของ)?)\s*[:：]?\s*([^\n]+)/m]).replace(/\s*ได้สั่งการ.*$/,'');
 const list=s=>s.split(/\s*,\s*|\s+และ(?=\s*(?:พ\.|ร\.|ด\.|ส\.|พล\.))/).map(l=>l.trim()).filter(Boolean).slice(0,80);
 let recorder=first(t,[/^\s*(?:ผู้บันทึกจับกุม|ผู้บันทึก)\s*[:：]\s*([^\n]+)/m]);
 const led=(()=>{const m=/^(?:เจ้าหน้าที่[^\n]{0,200}?)?นำโดย\s+([^\n]+)$/m.exec(t);return m?rankSplit(m[1]):[];})();
 if(led.length&&(!lead||lead.startsWith(led[0])||led[0].startsWith(lead.slice(0,12))))lead=led[0];
 let team=list(teamLine);
 if(!team.length&&led.length>1)team=led.slice(1);
 if(!team.length){team=unitTeam(t);if(team.length&&/หน\.\s*(?:ชุด|ชปข)|หัวหน้าชุด/.test(team[0])){if(!lead)lead=team[0];if(lead===team[0])team=team.slice(1);}}
 if(!recorder){const r=/ผู้จับกุม\s*\/(?:[^\n/]*\/)*\s*บันทึก[^\n]*\n\s*\(\s*([^)\n]+?)\s*\)/.exec(t);if(r&&/[ก-๙]{2,}/.test(r[1])){const n=r[1].replace(/\s+/g,' ');recorder=[lead,...team].find(w=>w.includes(n))||n;}}
 const given=first(t,[/^\s*(?:จำนวนผู้ถูกจับ(?:กุม)?|จำนวนผู้ต้องหา|ผู้ถูกจับ(?:กุม)?\s*จำนวน|ผู้ต้องหา\s*จำนวน)\s*[:：]?\s*([๐-๙\d]+)(?=\s*(?:ราย|คน|$))/m]);
 const section=(begin,ends)=>{const a=begin.exec(t);if(!a)return '';const rest=t.slice(a.index+a[0].length), stop=rest.search(ends);return (stop<0?rest:rest.slice(0,stop)).trim();};
 const charges=section(/^\s*(?:(?:โดย)?กล่าวหาว่า(?:ได้กระทำความผิด(?:ตาม)?(?:กฎหมาย)?(?:ใน)?ฐาน)?|ข้อกล่าวหา(?:ตามต้นฉบับ)?|ในฐานความผิด(?:ว่า)?)\s*[:：]?\s*/m,/\n\s*(?:ก่อนทำการ|พฤติการณ์|แจ้งข้อกล่าวหา|การแจ้ง|คำให้การ|ผู้ถูกจับ|ลงชื่อ|บันทึก|ของกลาง|พร้อมด้วย|พยานหลักฐาน|เอกสารประกอบ|สิทธิ|แจ้งสิทธิ|รายการของกลาง|เจ้าพนักงาน(?:ชุด)?จับกุม)/).replace(/[ \t]+(?:และ\s*)?(?=แจ้งข้อกล่าวหาเพิ่มเติม)/g,'\n').split('\n').map(l=>l.replace(/^\s*[\d๐-๙]+[.)]\s*/,'').trim()).filter(Boolean).slice(0,16);
 const notified=section(/^\s*(?:ได้)?แจ้งข้อกล่าวหา(?:ให้[^\n]{0,40}ทราบ)?ว่า\s*[:：]?\s*/m,/\n\s*(?:แจ้งสิทธิ|การแจ้งสิทธิ|ผู้ถูกจับ|คำให้การ|พฤติการณ์|ลงชื่อ|บันทึก)/);
 const narrative=section(/^\s*พฤติการณ์(?:ในการจับกุม|การจับกุม|แห่งคดี|ในคดี(?:ดังกล่าว)?)?\s*(?:กล่าวคือ|ดังนี้|คือ)?\s*[:：]?\s*/m,/\n\s*(?:แจ้งสิทธิ|การแจ้งสิทธิ|ได้แจ้งให้[^\n]{0,50}ทราบว่าตนมีสิทธิ|ได้แจ้งสิทธิ|คำให้การ|ถ้อยคำให้การ|การควบคุมตัว|ลงชื่อ|\(ลงชื่อ\)|บันทึกยินยอม)/);
 const items=numbered(section(/^\s*(?:ได้ร่วมกันตรวจยึดของกลาง(?:มี)?\s*(?:ดังนี้)?|พร้อมด้วยของกลาง(?:มี|ดังนี้)?|(?:รายการ)?ของกลาง(?!ลำดับ)(?:หลักฐาน(?:ที่ตรวจยึด)?)?(?:\s*[\d๐-๙]+\s*รายการ)?\s*(?:คือ|ได้แก่|ดังนี้|มี|พร้อมด้วยพยานหลักฐานอื่น|และพยานหลักฐาน)?)\s*[:：]?\s*/m,/\n\s*(?:ตำแหน่งที่พบ|เอกสารประกอบ|โดยกล่าว(?:หา|โทษ)|ข้อกล่าวหา|พฤติการณ์|คำให้การ|ลงชื่อ|ก่อนทำการ|เจ้าพนักงาน(?:ชุด)?จับกุม|ผู้ถูกจับทราบ)/).split('\n').map(l=>l.trim()).filter(Boolean)).filter(l=>!/^(?:บัญชี|ผลการตรวจ|ผลตรวจ|บันทึก|ภาพถ่าย|ใบรายงาน|หนังสือ|เอกสาร)/.test(l)).slice(0,40);
 let confession=section(/^\s*(?:คำให้การ(?:ผู้ถูกจับ|ผู้ต้องหา)?|ถ้อยคำให้การ(?:ผู้ถูกจับ|ผู้ต้องหา)?)(?:\s*ดังนี้)?\s*[:：]?\s*/m,/\n\s*(?:แจ้งสิทธิ|การแจ้งสิทธิ|ลงชื่อ|บันทึก|\(ลงชื่อ\))/);
 if(!confession)confession=section(/^\s*ในชั้นจับกุม[^\n]{0,60}สอบปากคำ[^\n]*\n/m,/\n\s*(?:พฤติการณ์|ลงชื่อ|\(ลงชื่อ\)|บันทึก)/);
 return {sourceUnit,recPlace,place,lat,lng,lead,recorder,given,charges,notified,narrative,items,confession,team,cmd:list(commander)};
}
const api={split,meta,pdfLabels};
if(typeof module==='object'&&module.exports)module.exports=api;else root.MXImportFields=api;
})(typeof globalThis==='undefined'?this:globalThis);
