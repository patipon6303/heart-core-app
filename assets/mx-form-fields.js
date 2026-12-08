/* Fill only recorded values in the existing approved-form layouts. */
(function(root){
'use strict';
const blank='……………………';
const checks={
 arrest:/ได้(?:ร่วมกัน)?จับกุม|(?:จึง|เข้าทำการ|ร่วมกัน)จับกุม|การจับกุม(?:ผู้ถูกจับ|ผู้ต้องหา)?(?:ครั้งนี้|ในครั้งนี้)|ผู้ถูกจับ(?:ได้|ทราบ|รับว่า)|จับกุมเมื่อ|วัน[ /]*เวลา(?:ที่)?จับกุม/,
 search:/ได้(?:ทำการ|เข้าทำการ)?(?:ตรวจค้น|เข้าค้น)|ตรวจค้นต่อหน้า|การตรวจค้น.*ครั้งนี้|ได้แสดงหมายค้น|ยินยอม(?:ให้|ในการ)?ตรวจค้น/,
 seizure:/ได้(?:ร่วมกัน)?ตรวจยึด|(?:จึง|ร่วมกัน)(?:ได้)?ตรวจยึด|ใน(?:การ|ส่วนการ)ตรวจยึด.*ครั้งนี้|(?:ผู้ตรวจยึด|ตำรวจ)(?:ได้)?นำ(?:รถ|ของกลาง)ไปเก็บ|ภาพถ่ายรถที่ตรวจยึด/,
 charges:/แจ้งข้อกล่าวหา|ได้แจ้งข้อหา|รับทราบข้อกล่าวหา|ผู้ต้องหาให้การรับสารภาพ/,
 rights:/แจ้งสิทธิ|ทราบสิทธิ(?:์)?แล้ว|ทราบและเข้าใจสิทธิ/,
 handoff:/ส่งมอบตัว|(?:นำ|มอบ)ตัว.*ส่ง(?:ให้)?(?:พนักงาน|เจ้าพนักงาน|พงส\.)|จึงได้ควบคุมตัว|ควบคุมตัวผู้ถูกจับไว้|ได้ส่งตัว|(?:มี|ได้)ผู้มารับตัว/
};
const otherDefault=/^(อนึ่ง[ ,\s]*ในการ|ในการจับกุมและควบคุม)|ได้อ่านบันทึก|อ่านให้.*ฟังแล้ว|ได้ลงลายมือชื่อ|ต่างรับว่าถูกต้อง|มิได้(?:กระทำละเมิด|ทำให้ทรัพย์สิน|บังคับ[ ,]*ขู่เข็ญ|เรียก[ ,]*รับ)|บันทึกภาพและเสียงอย่างต่อเนื่อง|ไม่ได้กระทำการใด ๆ อันเป็นการทรมาน|จึงจัดให้.*เป็นล่าม.*แล้ว|ได้แสดงและอ่านหมายจับ/;
const norm=t=>String(t??'').replace(/[\s\u00a0\u200b]+/g,' ').trim();
function neutral(t,flags){
 const s=norm(t);
 if(!s)return null;
 if(!flags.arrest&&/^(วัน เดือน ปี ที่จับกุม|วันเวลาจับกุม|สถานที่จับกุม)(?:\s|$)/.test(s))
  return s.match(/^(วัน เดือน ปี ที่จับกุม|วันเวลาจับกุม|สถานที่จับกุม)/)[0]+' '+blank;
 if(!flags.seizure&&/^(วัน เดือน ปี ที่ตรวจยึด|สถานที่ตรวจยึด)(?:\s|$)/.test(s))
  return s.match(/^(วัน เดือน ปี ที่ตรวจยึด|สถานที่ตรวจยึด)/)[0]+' '+blank;
 if(!flags.arrest&&/^ได้(?:ร่วมกัน)?จับกุมผู้ต้องหา/.test(s))return 'บุคคลที่ระบุในข้อมูลคดี';
 if(!flags.seizure&&/^ได้(?:ร่วมกัน)?ตรวจยึดของกลาง/.test(s))return 'รายการสิ่งของที่ระบุในข้อมูลคดี';
 if(!flags.rights&&/^(เจ้าพนักงานชุดจับกุมได้แจ้งสิทธิ|ผู้ถูกจับทราบสิทธิ)/.test(s))return 'การแจ้งสิทธิ '+blank;
 if(/^พฤติการณ์(?:ใน)?การ(?:จับกุม|ตรวจยึด)/.test(s)&&Object.entries(checks).some(([k,p])=>!flags[k]&&p.test(s)))
  return s.match(/^พฤติการณ์(?:ใน)?การ(?:จับกุม|ตรวจยึด)/)[0]+' '+blank;
 if(Object.entries(checks).some(([k,p])=>!flags[k]&&p.test(s))||otherDefault.test(s))return blank;
 return null;
}
function apply(doc,flags){
 for(const page of doc.querySelectorAll('#docs .page')){
   if(page.matches('.xq'))continue;
   for(const mark of page.querySelectorAll('.cb'))if(/[✓✔☑🗹√]/u.test(mark.textContent))mark.textContent='☐';
   for(const el of page.querySelectorAll('p,td,div')){
     // Only adjust leaf text blocks; keep headers, page grid, evidence images, tables and signature lines.
     if(el.matches('.tag,.pgtag,.ttl,.ttl2,.title,.subtitle,.sigline')||el.closest('.sigline,.tbox')||
        el.querySelector('p,td,div,table,img,svg')||el.closest('p')&&el.tagName!=='P')continue;
     const t=neutral(el.textContent,flags);
     if(t===null)continue;
     const mark=el.querySelector('.cb');
     if(mark){const cb=mark.cloneNode(true);cb.textContent='☐';el.replaceChildren(cb,doc.createTextNode(' '+t));}
     else el.textContent=t;
   }
 }
}
const api={neutral,apply};if(typeof module==='object'&&module.exports)module.exports=api;else root.MXFormFields=api;
})(typeof globalThis==='undefined'?this:globalThis);
