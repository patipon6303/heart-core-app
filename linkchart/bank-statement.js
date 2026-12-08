/* MaxPolices 2026-11-26 (ผู้ใช้: "ทำเลย" — สเตทเมนต์ธนาคารทุกธนาคาร ไม่ต้องมีไฟล์ตัวอย่าง ส่วนมากเป็น PDF)
   อ่านสเตทเมนต์ตามคอลัมน์: หาแถวหัวตารางจากคำที่ทุกธนาคารใช้ (วันที่ เวลา ถอน ฝาก คงเหลือ รายการ …)
   → หน้าจับคู่คอลัมน์ (โปรแกรมเดาให้ แก้ได้ จำแบบไว้ในเครื่อง)
   → คำนวณ: ตรวจยอดคงเหลือทุกแถว · รวมเข้า/ออก · หาบัญชีคู่โอนจากรายละเอียด · รวมเส้นละคู่
   → ตาราง Link Chart → หน้าตรวจสอบก่อนนำเข้าเดิม
   PDF ตัวหนังสือ: ใช้ตำแหน่งซ้าย-ขวาแบ่งคอลัมน์ · PDF สแกน / ภาพ: OCR พร้อมตำแหน่งคำ
   ไม่เดาเลขบัญชีเอง: ดึงไม่ได้ → "ไม่ทราบบัญชีคู่โอน" ให้ผู้ใช้แก้ */
(function(){
'use strict';
const RULES_KEY='lc_bank_stmt_rules_v1';
const ROLES=[['','— ไม่ใช้ —'],['date','วันที่'],['datetime','วันที่+เวลา'],['time','เวลา'],['out','ถอน / เงินออก'],['in','ฝาก / เงินเข้า'],['amount','จำนวนเงิน (ช่องเดียว)'],['kind','ประเภท (DR/CR)'],['balance','ยอดคงเหลือ'],['desc','รายการ / รายละเอียด'],['cp','บัญชี / ชื่อคู่โอน'],['channel','ช่องทาง / สาขา']];
const THD=s=>String(s==null?'':s).replace(/[๐-๙]/g,c=>String(c.charCodeAt(0)-0x0E50));
const S=v=>THD(v instanceof Date?v.toISOString():v).replace(/\s+/g,' ').trim();
const PUA={0xF700:'ฐ',0xF701:'ิ',0xF702:'ี',0xF703:'ึ',0xF704:'ื',0xF705:'่',0xF706:'้',0xF707:'๊',0xF708:'๋',0xF709:'์',0xF70A:'่',0xF70B:'้',0xF70C:'๊',0xF70D:'๋',0xF70E:'์',0xF70F:'ญ',0xF710:'ั',0xF711:'ํ',0xF712:'็',0xF713:'่',0xF714:'้',0xF715:'๊',0xF716:'๋',0xF717:'์',0xF718:'ุ',0xF719:'ู',0xF71A:'ฺ'};
const fixThai=s=>String(s||'').replace(/[\uF700-\uF71A]/g,c=>PUA[c.charCodeAt(0)]||'').replace(/\u0000/g,'').replace(/ํา/g,'ำ').replace(/ +(?=[ะ-ฺ็-๎])/g,'');

/* ---------- หัวคอลัมน์ ---------- */
function roleOf(h){
  const t=S(h).toLowerCase().replace(/\s+/g,'');
  if(!t)return '';
  if(/คงเหลือ|balance|ยอดเงินคงเหลือ/.test(t))return 'balance';
  if(/(วันที่|วัน|date).*(เวลา|time)|^วัน\/เวลา|datetime/.test(t))return 'datetime';
  if(/วันที่|^วัน|date|วันทำรายการ|valuedate|postingdate/.test(t))return 'date';
  if(/^เวลา|^time|เวลาทำรายการ/.test(t))return 'time';
  if(/ถอน|เดบิต|debit|withdraw|เงินออก|โอนออก|^จ่าย|^dr$/.test(t))return 'out';
  if(/ฝาก|เครดิต|credit|deposit|เงินเข้า|^cr$/.test(t))return 'in';
  if(/จำนวนเงิน|amount|ยอดเงิน|^จำนวน$/.test(t))return 'amount';
  if(/ช่องทาง|channel|สาขา|branch|teller|terminal/.test(t))return 'channel';
  if(/คู่รายการ|คู่โอน|ผู้โอน|ผู้รับ|to\/from|counter|บัญชีปลายทาง|บัญชีต้นทาง|เลขที่บัญชี|ชื่อบัญชี/.test(t))return 'cp';
  if(/ประเภท|^type|^code$|รหัสรายการ|dr\/cr/.test(t))return 'kind';
  if(/รายการ|รายละเอียด|description|detail|คำอธิบาย|transaction|หมายเหตุ|remark|particular|narrative/.test(t))return 'desc';
  return '';
}
function headerScore(row){
  const roles=(row||[]).map(roleOf).filter(Boolean),set=new Set(roles);
  const money=set.has('out')||set.has('in')||set.has('amount');
  const when=set.has('date')||set.has('datetime');
  return money&&when?set.size:0;
}
function findHeader(rows){
  let best=-1,score=0;
  for(let i=0;i<Math.min(rows.length,40);i++){const s=headerScore(rows[i]);if(s>=3&&s>score){best=i;score=s;}}
  return best;
}
const guessRoles=header=>{const used=new Set();return header.map(h=>{const r=roleOf(h);if(!r||(used.has(r)&&r!=='desc'))return '';used.add(r);return r;});};

/* ---------- ตัวเลข วันที่ ---------- */
function cents(v){
  if(typeof v==='number')return Number.isFinite(v)?Math.round(v*100):null;
  let s=S(v).replace(/฿|บาท|thb/gi,'').replace(/\s/g,'');
  if(!s||s==='-'||s==='--')return null;
  let neg=false;
  if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1);}
  if(/^-/.test(s)){neg=true;s=s.slice(1);}
  if(/-$/.test(s)){neg=true;s=s.slice(0,-1);}
  if(/dr$/i.test(s)){neg=true;s=s.slice(0,-2);}else if(/cr$/i.test(s))s=s.slice(0,-2);
  if(!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/.test(s)){
    /* OCR / PDF: คำอื่นหลุดมาติดในช่องตัวเลข (เช่น "8,949.75 รับโอ") → ใช้ตัวเลขเงินตัวเดียวในช่อง */
    const toks=S(v).match(/[-(]?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}\)?-?/g);
    return toks&&toks.length===1&&!/\d[\/:]\d/.test(S(v))?cents(toks[0]):null;
  }
  const [w,f='']=s.replace(/,/g,'').split('.');const c=Number(w)*100+Number(f.padEnd(2,'0'));
  return Number.isSafeInteger(c)?(neg?-c:c):null;
}
const money=c=>(Math.abs(c)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const TMON={'ม.ค':1,'มกราคม':1,'ก.พ':2,'กุมภาพันธ์':2,'มี.ค':3,'มีนาคม':3,'เม.ย':4,'เมษายน':4,'พ.ค':5,'พฤษภาคม':5,'มิ.ย':6,'มิถุนายน':6,'ก.ค':7,'กรกฎาคม':7,'ส.ค':8,'สิงหาคม':8,'ก.ย':9,'กันยายน':9,'ต.ค':10,'ตุลาคม':10,'พ.ย':11,'พฤศจิกายน':11,'ธ.ค':12,'ธันวาคม':12,jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
const p2=n=>String(n).padStart(2,'0');
function yearOf(y){y=+y;if(y<100)y=y>=50?2500+y:2000+y;if(y>2400)y-=543;return y;}
function parseWhen(dateCell,timeCell){
  let d=null,rest='';
  if(dateCell instanceof Date&&!isNaN(dateCell)){d={y:dateCell.getFullYear(),m:dateCell.getMonth()+1,d:dateCell.getDate()};const hh=dateCell.getHours(),mm=dateCell.getMinutes();if(hh||mm)rest=p2(hh)+':'+p2(mm);if(d.y>2400)d.y-=543;}
  else{
    const s=S(dateCell);let m;
    if((m=s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)))d={y:yearOf(m[1]),m:+m[2],d:+m[3]};
    else if((m=s.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?!\d)/)))d={y:yearOf(m[3]),m:+m[2],d:+m[1]};
    else if((m=s.match(/(\d{1,2})\s*([ก-๙]+\.?[ก-๙]*\.?|[A-Za-z]{3,9})\s*(\d{2,4})(?!\d)/))){const k=m[2].replace(/\.$/,'').toLowerCase(),mo=TMON[k]||TMON[k.slice(0,3)];if(mo)d={y:yearOf(m[3]),m:mo,d:+m[1]};}
    if(m)rest=s.slice(s.indexOf(m[0])+m[0].length);
  }
  if(!d||d.m<1||d.m>12||d.d<1||d.d>31||d.y<1990||d.y>2100)return null;
  const tm=(S(timeCell)||rest).match(/(\d{1,2})[:.](\d{2})/);
  const okT=tm&&+tm[1]<24&&+tm[2]<60;
  return {day:d.y+'-'+p2(d.m)+'-'+p2(d.d),time:okT?p2(+tm[1])+':'+tm[2]:''};
}
const TM=['','ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const thDay=iso=>{const m=/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(iso||'');return m?{y:+m[1]+543,mo:+m[2],d:+m[3],t:m[4]||''}:null;};
function thRange(a,b){const x=thDay(a),y=thDay(b);if(!x)return '';if(!y||a===b)return x.d+' '+TM[x.mo]+' '+x.y+(x.t?' '+x.t:'');if(x.y===y.y&&x.mo===y.mo)return x.d===y.d?x.d+' '+TM[x.mo]+' '+x.y:x.d+'–'+y.d+' '+TM[x.mo]+' '+x.y;if(x.y===y.y)return x.d+' '+TM[x.mo]+' – '+y.d+' '+TM[y.mo]+' '+y.y;return x.d+' '+TM[x.mo]+' '+x.y+' – '+y.d+' '+TM[y.mo]+' '+y.y;}

/* ---------- ธนาคาร ---------- */
const BANK_WORDS=[[/kbank|kbnk|กสิกร/i,'KBANK'],[/\bscb\b|ไทยพาณิชย์/i,'SCB'],[/\bbbl\b|ธนาคารกรุงเทพ|bangkok bank|(^|[^ก-๙])กรุงเทพ(?!มหานคร)/i,'BBL'],[/\bktb\b|กรุงไทย|krungthai/i,'KTB'],[/\bbay\b|กรุงศรี|krungsri/i,'BAY'],[/\bttb\b|\btmb\b|ทีทีบี|ทหารไทย|ธนชาต/i,'TTB'],[/\bgsb\b|ออมสิน/i,'GSB'],[/\bbaac\b|ธ\.ก\.ส|เพื่อการเกษตร/i,'BAAC'],[/\buob\b|ยูโอบี/i,'UOB'],[/\bcimb\b|ซีไอเอ็มบี/i,'CIMB'],[/\bkkp\b|เกียรตินาคิน/i,'KKP'],[/tisco|ทิสโก้/i,'TISCO'],[/\blhb?\b|แลนด์ แอนด์ เฮ้าส์/i,'LH'],[/\bghb\b|อาคารสงเคราะห์|ธอส/i,'GHB'],[/ibank|อิสลาม/i,'IBANK']];
const bankIn=s=>{for(const [re,c] of BANK_WORDS)if(re.test(s))return c;return '';};
const BANK_NAME=c=>(typeof THAI_BANK_NAMES!=='undefined'&&THAI_BANK_NAMES[c])||c;

/* ---------- คู่โอนจากรายละเอียด ---------- */
function counterparty(text,dir){
  const t=S(text),low=t.toLowerCase();
  if(/ค่าธรรมเนียม|ดอกเบี้ย|ภาษี|ค่าบริการ|\bfee\b|interest|withholding|\btax\b/i.test(t))return {skip:/ดอกเบี้ย|interest/i.test(t)?'ดอกเบี้ย':/ภาษี|tax|withholding/i.test(t)?'ภาษี':'ค่าธรรมเนียม'};
  const bank=bankIn(t);
  const name=(t.match(/(?:นางสาว|น\.ส\.|นาย|นาง|mr\.?|mrs\.?|ms\.?|miss)\s*[ก-๙a-z]+(?:\s+[ก-๙a-z]{2,})?/i)||[])[0]||'';
  const pp=/พร้อมเพย์|promptpay|prompt pay/i.test(t);
  let m=t.match(/(?<![\d])(\d{3})[-\s](\d)[-\s](\d{5})[-\s](\d)(?![\d])/)||t.match(/(?<![\d])(\d{3})-(\d{6})-(\d)(?![\d])/);
  if(m){const acct=m.slice(1).join('');return {key:'A:'+(bank||'')+':'+acct,type:'account',bank,name:bank?bank+':'+acct:'บัญชี '+acct,note:name&&'ชื่อตามรายการ: '+name};}
  m=t.match(/(?<![\d])(\d{13})(?![\d])/);
  if(m&&pp)return {key:'PP:'+m[1],type:'promptpay',name:'พร้อมเพย์ '+m[1],note:name&&'ชื่อตามรายการ: '+name};
  m=t.match(/(?<![\d])(0[689]\d{8})(?![\d])/);
  if(m&&(pp||!bank))return {key:'PP:'+m[1],type:'promptpay',name:'พร้อมเพย์ '+m[1],note:name&&'ชื่อตามรายการ: '+name};
  m=t.match(/(?<![\d])(\d{10,12})(?![\d])/);
  if(m)return {key:'A:'+(bank||'')+':'+m[1],type:'account',bank,name:bank?bank+':'+m[1]:'บัญชี '+m[1],note:name&&'ชื่อตามรายการ: '+name};
  m=t.match(/(?<![a-wyzA-WYZ])[xX*]+[-\s]?[xX*\-]*(\d{3,6})(?:-?[xX*])?(?![\d])/);
  if(m){const tail=m[1].slice(-4);return {key:'M:'+(bank||'')+':'+tail+':'+name,type:'account',bank,name:(bank?BANK_NAME(bank).replace(/^ธนาคาร/,'')+' ':'')+'บัญชีลงท้าย '+tail+(name?' '+name:''),note:'เลขบัญชีในสเตทเมนต์ถูกปิดบางหลัก ('+m[0]+') ต้องขอข้อมูลเต็มจากธนาคาร'};}
  if(name)return {key:'N:'+name,type:'person',name,note:bank?'ธนาคาร '+BANK_NAME(bank):''};
  if(/ถอนเงินสด|ฝากเงินสด|เงินสด|\bcash\b|\batm\b|\bcdm\b|ตู้/i.test(t))return {key:'CASH:'+dir,type:'cash',name:dir==='in'?'ฝากเงินสด (ตู้ / สาขา)':'ถอนเงินสด (ตู้ / สาขา)'};
  return {key:'UNK:'+dir,type:'other',name:dir==='in'?'ไม่ทราบบัญชีคู่โอน (เงินเข้า)':'ไม่ทราบบัญชีคู่โอน (เงินออก)',unknown:true};
}

/* ---------- อ่านไฟล์เป็นตาราง ---------- */
function gridFromItems(pages){
  /* pages: [[{str,x,y,w,h}]] y นับจากบนลงล่าง */
  const out=[],top=[],pageRows=[];let cols=null,headerTxt=null;
  for(const items of pages){
    const lines=[];
    for(const it of items.filter(i=>i.str&&i.str.trim()).sort((a,b)=>a.y-b.y||a.x-b.x)){
      const tol=Math.max(3,(it.h||8)*0.45);
      let ln=lines.find(l=>Math.abs(l.y-it.y)<tol);
      if(!ln){ln={y:it.y,items:[]};lines.push(ln);}
      ln.items.push(it);
    }
    lines.sort((a,b)=>a.y-b.y);
    for(const ln of lines){
      ln.items.sort((a,b)=>a.x-b.x);
      /* ต่อคำที่ติดกันเป็นช่องเดียว */
      const cells=[];
      for(const it of ln.items){const last=cells[cells.length-1],gap=last?it.x-(last.x+last.w):99;if(last&&gap<Math.max(4,(it.h||8)*0.6)){last.str+=(gap>1.5?' ':'')+it.str;last.w=it.x+it.w-last.x;}else cells.push({str:it.str,x:it.x,w:it.w});}
      const texts=cells.map(c=>fixThai(c.str).trim());
      if(headerScore(texts)>=3){
        if(!cols){cols=cells.map(c=>({x0:c.x,x1:c.x+c.w}));headerTxt=texts;out.push(texts);}
        continue;
      }
      if(!cols){top.push(texts.join(' '));continue;}
      const row=cols.map(()=>[]);
      for(const c of cells){
        const cx=c.x+c.w/2;let bi=0,bs=-Infinity;
        cols.forEach((k,i)=>{const ov=Math.min(c.x+c.w,k.x1)-Math.max(c.x,k.x0);const sc=ov>0?ov:-Math.abs(cx-(k.x0+k.x1)/2);if(sc>bs){bs=sc;bi=i;}});
        row[bi].push(fixThai(c.str).trim());
      }
      const lh=Math.max(...ln.items.map(i=>i.h||8));
      pageRows.push({cells:row.map(a=>a.join(' ')),y:ln.y+lh/2,h:lh});
    }
    /* รายละเอียดยาวที่ตัดบรรทัด: บางธนาคารวางไว้เหนือและใต้แถวตัวเลข → รวมบรรทัดที่ไม่มีวันที่/ตัวเลขเข้ากับแถวที่ใกล้ที่สุดในแนวตั้ง */
    const isAnchor=r=>r.cells.some(v=>parseWhen(v,''))||r.cells.some(v=>/\d\.\d{2}/.test(v)&&cents(v)!=null);
    const anchors=pageRows.filter(isAnchor);
    for(const r of pageRows){
      if(isAnchor(r)||!anchors.length)continue;
      let best=null,bd=Infinity;for(const a of anchors){const d=Math.abs(a.y-r.y)+(a.y<r.y?0:0.01);if(d<bd){bd=d;best=a;}}
      if(best&&bd<=Math.max(best.h,r.h)*2.6){(best.extra=best.extra||[]).push(r);r.merged=true;}
    }
    for(const r of pageRows){
      if(r.merged)continue;
      if(r.extra){const parts=[...r.extra,r].sort((a,b)=>a.y-b.y);out.push(r.cells.map((_,i)=>parts.map(p=>p.cells[i]).filter(Boolean).join(' ')));}
      else out.push(r.cells);
    }
    pageRows.length=0;
  }
  return {rows:out,top,header:headerTxt};
}
async function pdfGrid(file,progress){
  const {pdf}=await loadImportReaders();
  const doc=await pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()).slice(),isEvalSupported:false}).promise;
  let ocr=null;
  try{
    if(doc.numPages>60)throw Error('PDF เกิน 60 หน้า กรุณาแบ่งไฟล์');
    const pages=[];let scanned=0;
    for(let i=1;i<=doc.numPages;i++){
      progress('อ่าน PDF หน้า '+i+' / '+doc.numPages);
      const page=await doc.getPage(i),vp=page.getViewport({scale:1});
      const items=(await page.getTextContent()).items.filter(it=>typeof it.str==='string'&&it.str.trim()).map(it=>{const h=Math.hypot(it.transform[2],it.transform[3])||10;return {str:it.str,x:it.transform[4],y:vp.height-it.transform[5]-h,w:it.width,h};});
      if(items.length>5)pages.push(items);
      else{
        scanned++;
        const sc=Math.min(2.4,2600/Math.max(vp.width,vp.height)),v2=page.getViewport({scale:sc});
        const cv=document.createElement('canvas');cv.width=Math.ceil(v2.width);cv.height=Math.ceil(v2.height);
        await page.render({canvasContext:cv.getContext('2d'),viewport:v2}).promise;
        if(!ocr)ocr=await createImportOCR(t=>progress('หน้า '+i+' · '+t));
        pages.push(await ocrItems(ocr,cv));
      }
      page.cleanup();
    }
    const g=gridFromItems(pages);g.scanned=scanned;g.pages=doc.numPages;return g;
  }finally{if(ocr)await ocr.terminate();await doc.destroy();}
}
async function ocrItems(worker,canvas){
  const r=await worker.recognize(canvas,{},{blocks:true,text:true});
  const words=[];
  const walk=b=>(b||[]).forEach(bl=>(bl.paragraphs||[]).forEach(p=>(p.lines||[]).forEach(l=>(l.words||[]).forEach(w=>words.push(w)))));
  walk(r.data.blocks);
  if(!words.length&&r.data.words)words.push(...r.data.words);
  return words.filter(w=>w.text&&w.text.trim()&&w.confidence>20).map(w=>({str:w.text.replace(/[|]/g,''),x:w.bbox.x0,y:w.bbox.y0,w:w.bbox.x1-w.bbox.x0,h:w.bbox.y1-w.bbox.y0}));
}
async function imageGrid(file,progress){
  const bmp=await createImageBitmap(file);
  try{
    const sc=Math.min(2,2800/Math.max(bmp.width,bmp.height));
    const cv=document.createElement('canvas');cv.width=Math.round(bmp.width*sc);cv.height=Math.round(bmp.height*sc);
    cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
    const w=await createImportOCR(progress);
    try{const g=gridFromItems([await ocrItems(w,cv)]);g.scanned=1;return g;}finally{await w.terminate();}
  }finally{bmp.close();}
}
function sheetGrid(buf){
  inspectXlsxZip(buf);
  const book=XLSX.read(buf,{type:'array',cellDates:true});
  for(const name of book.SheetNames){
    const sh=book.Sheets[name];if(!sh||!sh['!ref'])continue;
    const raw=XLSX.utils.sheet_to_json(sh,{header:1,defval:'',raw:true,blankrows:false});
    const txt=XLSX.utils.sheet_to_json(sh,{header:1,defval:'',raw:false,blankrows:false});
    /* ใช้ค่าดิบสำหรับวันที่ (Date) ใช้ข้อความที่แสดงสำหรับที่เหลือ (เลขบัญชีศูนย์นำหน้า) */
    const rows=txt.map((r,i)=>r.map((v,j)=>raw[i]&&raw[i][j] instanceof Date?raw[i][j]:v));
    const hi=findHeader(rows);
    if(hi>=0)return {rows:rows.slice(hi),top:rows.slice(0,hi).map(r=>r.map(S).join(' ')),header:rows[hi]};
  }
  return null;
}
function textGrid(text,delim){
  const rows=parseTableCSV(text,delim,40),hi=findHeader(rows);
  return hi>=0?{rows:rows.slice(hi),top:rows.slice(0,hi).map(r=>r.join(' ')),header:rows[hi]}:null;
}

/* ---------- เจ้าของบัญชีจากหัวกระดาษ ---------- */
function ownerFrom(top,fileName){
  const t=S(top.join(' \n '));
  const m=t.match(/(?:เลขที่บัญชี|บัญชีเลขที่|เลขบัญชี|หมายเลขบัญชี|account\s*(?:no|number)\.?)\s*[:：]?\s*([\d][\d\-\s]{8,18}\d)/i);
  const acct=m?m[1].replace(/\D/g,''):'';
  const nm=(t.match(/(?:ชื่อบัญชี|ชื่อผู้ถือบัญชี|account\s*name)\s*[:：]?\s*([^\n:]{3,60}?)(?=\s{2,}|\s*(?:เลขที่|บัญชีเลข|account|สาขา|branch|$))/i)||[])[1]||'';
  return {acct:acct.length>=10&&acct.length<=15?acct:'',bank:bankIn(t)||bankIn(fileName||''),name:nm.trim()};
}

/* ---------- คำนวณ ---------- */
function compute(grid,roles,opt){
  const at=r=>roles.indexOf(r),all=r=>roles.map((x,i)=>x===r?i:-1).filter(i=>i>=0);
  const iD=at('date'),iDT=at('datetime'),iT=at('time'),iO=at('out'),iI=at('in'),iA=at('amount'),iK=at('kind'),iB=at('balance'),iDesc=all('desc'),iCp=all('cp'),iCh=all('channel');
  if(iD<0&&iDT<0)throw Error('เลือกคอลัมน์วันที่ก่อน');
  if(iO<0&&iI<0&&iA<0)throw Error('เลือกคอลัมน์ถอน / ฝาก หรือจำนวนเงินก่อน');
  const tx=[];let opening=null,skippedRows=0;
  const cell=(r,i)=>i<0?'':r[i];
  grid.rows.slice(1).forEach((r,ri)=>{
    if(!r||r.every(v=>!S(v)))return;
    if(headerScore(r.map(S))>=3)return;
    const when=parseWhen(cell(r,iDT>=0?iDT:iD),cell(r,iT));
    const o=iO>=0?cents(r[iO]):null,inn=iI>=0?cents(r[iI]):null,a=iA>=0?cents(r[iA]):null,bal=iB>=0?cents(r[iB]):null;
    const desc=iDesc.map(i=>S(r[i])).filter(Boolean).join(' ');
    const allTxt=r.map(S).join(' ');
    const flat=allTxt.replace(/\s/g,'');
    const hasMoney=[o,inn,a].some(v=>v!=null&&v!==0);
    const setOpening=()=>{if(!opening||opening.before!==0||!tx.length)opening={bal,before:tx.length};};
    if(/ยอดยกมา|ยกมา|broughtforward|b\/f|openingbalance|beginningbalance|ยอดคงเหลือต้นงวด/i.test(flat)){if(bal!=null)setOpening();return;}
    if(/ยอดยกไป|carriedforward|c\/f|closingbalance|ยอดรวม|^รวม|total/i.test(flat)&&!when){return;}
    if(!hasMoney&&bal!=null){setOpening();return;}   /* แถวที่มีแต่ยอดคงเหลือ = ยอดยกมา/ยกไป (OCR อ่านคำไม่ชัด) */
    if(!when&&!hasMoney){const last=tx[tx.length-1];const extra=r.map(S).filter(Boolean).join(' ');if(last&&extra)last.desc=(last.desc+' '+extra).trim();return;}
    if(!hasMoney){skippedRows++;return;}
    if(!when){
      /* วันที่อ่านไม่ออก (OCR) แต่มีเวลาและยอดเงิน → เก็บรายการไว้ ใช้วันที่ของแถวข้างเคียง และแจ้งให้ตรวจ */
      if(!/\d{1,2}[:.]\d{2}/.test(S(cell(r,iT))+' '+S(cell(r,iDT>=0?iDT:iD)))){skippedRows++;return;}
    }
    let dir='',amt=0;
    if(o){dir='out';amt=Math.abs(o);}else if(inn){dir='in';amt=Math.abs(inn);}
    else{amt=Math.abs(a);const k=S(cell(r,iK)).toLowerCase();
      if(a<0||/^dr|debit|ถอน|โอนออก|จ่าย|withdraw|ชำระ/.test(k))dir='out';else if(/^cr|credit|ฝาก|รับ|deposit|โอนเข้า/.test(k))dir='in';}
    const tm=when?null:(S(cell(r,iT))+' '+S(cell(r,iDT>=0?iDT:iD))).match(/(\d{1,2})[:.](\d{2})/);
    tx.push({line:ri+2,date:when?when.day:'',guess:!when,time:when?when.time:(tm&&+tm[1]<24?p2(+tm[1])+':'+tm[2]:''),dir,amt,bal,desc,cp:iCp.map(i=>S(r[i])).filter(Boolean).join(' '),ch:iCh.map(i=>S(r[i])).filter(Boolean).join(' ')});
  });
  if(!tx.filter(t=>!t.guess).length)throw Error('ไม่พบรายการที่มีวันที่และยอดเงิน กรุณาตรวจการเลือกคอลัมน์');
  tx.forEach((t,i)=>{if(!t.guess)return;let j=i-1;while(j>=0&&tx[j].guess)j--;if(j<0){j=i+1;while(j<tx.length&&tx[j].guess)j++;}t.date=tx[j].date;});
  const guessed=tx.filter(t=>t.guess);
  /* ทิศเงินที่ยังไม่รู้ → ใช้ยอดคงเหลือ · เลือกลำดับแถว (เก่า→ใหม่ หรือ ใหม่→เก่า) ที่ยอดตรงมากกว่า */
  const sign=t=>t.dir==='out'?-t.amt:t.amt;
  /* ลำดับแถว: ดูจากวันที่ก่อน (ใหม่→เก่า หรือ เก่า→ใหม่) วันเท่ากันดูว่ายอดคงเหลือเรียงแบบไหนตรงกว่า */
  const stamp=t=>t.date+' '+(t.time||'');
  const score=rev=>{let ok=0;for(let i=1;i<tx.length;i++){const p=tx[i-1],c=tx[i];if(p.bal==null||c.bal==null)continue;const d=Math.abs(c.bal-p.bal);if(d===(rev?p.amt:c.amt))ok++;}return ok;};
  const first=stamp(tx[0]),last=stamp(tx[tx.length-1]);
  const rev=first>last?true:first<last?false:score(true)>score(false);
  const openBal=opening&&(rev?opening.before>=tx.length:opening.before===0)?opening.bal:null;
  const prevBal=i=>{const n=rev?tx[i+1]:tx[i-1];if(n)return n.bal;return openBal;};
  /* ทิศเงินที่ยังไม่รู้ → จากยอดคงเหลือก่อนหน้า */
  tx.forEach((t,i)=>{if(t.dir)return;const pb=prevBal(i);if(pb!=null&&t.bal!=null)t.dir=t.bal-pb===t.amt?'in':pb-t.bal===t.amt?'out':'';});
  const unknownDir=tx.filter(t=>!t.dir).length;tx.forEach(t=>{if(!t.dir)t.dir='in';});
  let ok=0;const bad=[];
  for(let i=0;i<tx.length;i++){
    const c=tx[i];if(c.bal==null)continue;
    const pb=prevBal(i);
    if(pb==null)continue;
    if(c.bal===pb+sign(c))ok++;else bad.push(c);
  }
  /* รวมคู่ */
  const nodes=new Map(),pairs=new Map(),skip={};
  const src=('สเตทเมนต์ '+(opt.bank?BANK_NAME(opt.bank).replace(/^ธนาคาร/,'')+' ':'')+(opt.acct||'')+' · '+opt.fileName).slice(0,200);
  const ownName=opt.acct?(opt.bank?opt.bank+':'+opt.acct:'บัญชี '+opt.acct):'บัญชีเจ้าของสเตทเมนต์';
  nodes.set('OWN',['รายการ','OWN',ownName.slice(0,80),'account','','','',src,'','','pending',opt.acct&&opt.bank?opt.bank:'']);
  let sumIn=0,sumOut=0,nIn=0,nOut=0,unknownTx=0;
  for(const t of tx){
    if(t.dir==='in'){sumIn+=t.amt;nIn++;}else{sumOut+=t.amt;nOut++;}
    const c=counterparty([t.cp,t.desc,t.ch].join(' '),t.dir);
    if(c.skip){skip[c.skip]=(skip[c.skip]||0)+1;continue;}
    if(c.unknown){unknownTx++;t.unk=1;}
    if(opt.acct&&c.type==='account'&&c.key.endsWith(':'+opt.acct)){skip['โอนภายในบัญชีเดียวกัน']=(skip['โอนภายในบัญชีเดียวกัน']||0)+1;continue;}
    const id='C'+(nodes.size);
    if(![...nodes.values()].some(n=>n.ck===c.key)){const row=['รายการ',id,c.name.slice(0,80),c.type,'','','',src,c.note||'','','pending',c.type==='account'&&c.bank&&/^A:/.test(c.key)?c.bank:''];row.ck=c.key;nodes.set(id,row);}
    const nid=[...nodes.values()].find(n=>n.ck===c.key)[1];
    const from=t.dir==='in'?nid:'OWN',to=t.dir==='in'?'OWN':nid,stamp=t.date+(t.time?' '+t.time:'');
    const key=opt.combine?from+'>'+to:from+'>'+to+'#'+tx.indexOf(t);
    const p=pairs.get(key)||{from,to,sum:0,n:0,d0:'',d1:'',min:Infinity,max:0,desc:[],lines:[]};
    p.sum+=t.amt;p.n++;p.min=Math.min(p.min,t.amt);p.max=Math.max(p.max,t.amt);if(!p.d0||stamp<p.d0)p.d0=stamp;if(!p.d1||stamp>p.d1)p.d1=stamp;
    if(t.desc&&p.desc.length<3&&!p.desc.includes(t.desc))p.desc.push(t.desc.slice(0,80));p.lines.push(t.line);pairs.set(key,p);
  }
  const edges=[...pairs.values()].map(p=>{
    const label=(p.n===1?thRange(p.d0,p.d0)+' จำนวน '+money(p.sum)+' บาท':thRange(p.d0,p.d1)+' · จำนวน '+money(p.sum)+' บาท · '+p.n+' ครั้ง').slice(0,80);
    const notes=['ช่วง '+p.d0+(p.d1!==p.d0?' ถึง '+p.d1:''),p.n>1?'ต่อครั้ง '+money(p.min)+(p.max!==p.min?'–'+money(p.max):'')+' บาท':'',p.desc.length?'รายการ: '+p.desc.join(' | '):'','แถวในสเตทเมนต์ '+p.lines.slice(0,12).join(', ')+(p.lines.length>12?' …':'')].filter(Boolean).join(' · ');
    const date=/ \d{2}:\d{2}$/.test(p.d0)?p.d0:'';
    return ['เส้น','','','',p.from,p.to,label,src,notes,date,'pending',''];
  });
  const sk=Object.entries(skip).map(([k,v])=>k+' '+v).join(', ');
  const check=bad.length?'ยอดคงเหลือไม่ตรง '+bad.length+' แถว (แถว '+bad.slice(0,10).map(b=>b.line).join(', ')+(bad.length>10?' …':'')+')':'';
  nodes.get('OWN')[8]=[opt.name?'ชื่อบัญชีตามสเตทเมนต์: '+opt.name:'',
    'สเตทเมนต์ '+thRange(tx.reduce((a,t)=>t.date<a?t.date:a,tx[0].date),tx.reduce((a,t)=>t.date>a?t.date:a,tx[0].date))+' · '+tx.length+' รายการ',
    'ตรวจยอดคงเหลือ: ตรง '+ok+' แถว'+(bad.length?' · ไม่ตรง '+bad.length+' แถว':''),
    guessed.length?'วันที่อ่านไม่ชัด '+guessed.length+' แถว (แถว '+guessed.map(g=>g.line).join(', ')+') ใช้วันที่ของแถวข้างเคียง':'',
    sk?'ไม่ใส่ในผัง: '+sk:''].filter(Boolean).join('\n');
  const rows=[TABLE_BANK_HEADERS.slice(),...[...nodes.values()].map(r=>r.slice()),...edges];
  return {rows,guessed,tx,ok,bad,unknownTx,unknownDir,skip,skippedRows,sumIn,sumOut,nIn,nOut,check,rev};
}

/* ---------- หน้าจับคู่คอลัมน์ ---------- */
const sig=h=>h.map(x=>S(x).toLowerCase()).join('|');
const readRules=()=>{try{return JSON.parse(localStorage.getItem(RULES_KEY)||'{}')||{};}catch(e){return {};}};
function mappingScreen(grid,fileName,ctx){
  const header=grid.rows[0].map(x=>S(x));
  const saved=readRules()[sig(header)];
  const roles=saved&&saved.roles&&saved.roles.length===header.length?saved.roles:guessRoles(header);
  const owner=ownerFrom(grid.top||[],fileName);
  const bank=(saved&&saved.bank)||owner.bank;
  const sample=grid.rows.slice(1).filter(r=>r.some(v=>S(v))).slice(0,8);
  const opts=v=>ROLES.map(([k,l])=>`<option value="${k}"${k===v?' selected':''}>${esc(l)}</option>`).join('');
  const bankOpts=['<option value="">— ไม่ทราบ —</option>'].concat(Object.entries(typeof THAI_BANK_NAMES!=='undefined'?THAI_BANK_NAMES:{}).map(([c,n])=>`<option value="${c}"${c===bank?' selected':''}>${esc(n)} (${c})</option>`)).join('');
  const cellTxt=v=>esc(v instanceof Date?v.toISOString().slice(0,16).replace('T',' '):S(v)).slice(0,60);
  const table=`<div style="overflow:auto;max-height:46vh;border:1px solid #d0d5dd;border-radius:8px"><table id="mxStmtTable" style="border-collapse:collapse;font-size:12px;min-width:100%">
    <thead><tr>${header.map((h,i)=>`<th style="position:sticky;top:0;background:#f2f4f7;padding:6px;border-bottom:1px solid #d0d5dd;text-align:left;min-width:110px"><div style="font-weight:600;margin-bottom:4px">${esc(h||'คอลัมน์ '+(i+1))}</div><select data-col="${i}" style="width:100%">${opts(roles[i])}</select></th>`).join('')}</tr></thead>
    <tbody>${sample.map(r=>`<tr>${header.map((_,i)=>`<td style="padding:4px 6px;border-bottom:1px solid #eaecf0;white-space:nowrap">${cellTxt(r[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  modal('สเตทเมนต์ธนาคาร · จับคู่คอลัมน์',fileName+(grid.scanned?' · อ่านด้วย OCR '+grid.scanned+' หน้า ตรวจตัวเลขให้ดี':'')+' · '+(grid.rows.length-1)+' แถวใต้หัวตาราง',
    `<p>${saved?'ใช้แบบที่จำไว้ของหัวตารางนี้':'โปรแกรมเดาคอลัมน์ให้แล้ว'} · ตรวจช่องเลือกใต้หัวคอลัมน์ ถ้าผิดให้เปลี่ยน แล้วกดตรวจยอด</p>${table}
    <div class="row" style="gap:10px;flex-wrap:wrap;margin-top:10px">
      <label class="field" style="flex:1;min-width:180px">เลขบัญชีเจ้าของสเตทเมนต์<input name="acct" inputmode="numeric" maxlength="20" value="${esc(owner.acct)}" placeholder="เช่น 1234567890"></label>
      <label class="field" style="flex:1;min-width:180px">ธนาคาร<select name="bank">${bankOpts}</select></label>
    </div>
    <label class="field" style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="combine" style="width:auto" ${saved&&saved.combine===false?'':'checked'}> รวมเป็นเส้นเดียวต่อคู่บัญชี (ยอดรวม จำนวนครั้ง ช่วงวันที่) · ไม่ติ๊ก = เส้นละรายการ</label>
    <label class="field" style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="remember" style="width:auto" checked> จำแบบคอลัมน์นี้ไว้ ครั้งต่อไปไม่ต้องตั้งอีก</label>
    <p id="mxStmtErr" role="alert" style="color:#b42318;font-weight:bold;white-space:pre-wrap"></p>`,
    'ตรวจยอดและดูผัง',f=>{
      try{
        const rs=[...document.querySelectorAll('#mxStmtTable select[data-col]')].map(s=>s.value);
        const acct=String(f.get('acct')||'').replace(/\D/g,''),bk=String(f.get('bank')||''),combine=f.has('combine');
        if(acct&&(acct.length<6||acct.length>15))throw Error('เลขบัญชีเจ้าของต้องเป็นตัวเลข 6–15 หลัก หรือเว้นว่าง');
        const res=compute(grid,rs,{acct,bank:bk,combine,fileName,name:owner.name});
        if(f.has('remember')){try{const all=readRules();all[sig(header)]={roles:rs,bank:bk,combine,at:Date.now()};const keys=Object.keys(all).sort((a,b)=>(all[b].at||0)-(all[a].at||0)).slice(0,40);localStorage.setItem(RULES_KEY,JSON.stringify(Object.fromEntries(keys.map(k=>[k,all[k]]))));}catch(e){}}
        const plan=buildTable(res.rows);
        plan.inputRows=res.tx.length;
        plan.importReview={dateOnly:0,repeatedRows:[]};
        /* ผังว่างอยู่ → หลังนำเข้าจัดผังเส้นเงินให้เลย (ป้ายบนเส้นไม่มุดใต้กล่อง) · ผังมีของเดิม → ไม่ย้ายของผู้ใช้ */
        if(window.__mxStmtOwner&&!(ctx&&ctx.personId)){const own=(res.rows.find(r=>r[1]==='OWN')||[])[2]||'';const prev=plan.onImported;plan.onImported=(...a)=>{if(prev)try{prev(...a);}catch(e){}if(window.__mxLinkStmtOwner)window.__mxLinkStmtOwner(own);};}   /* ปุ่มเพิ่มเส้นการเงินของบุคคล */
        else if(!data.nodes.length)plan.onImported=()=>setTimeout(()=>{const b=document.getElementById('moneyFlowLayout');if(b&&data.edges.length)b.click();},350);
        plan.batchSummary=['สเตทเมนต์ '+res.tx.length+' รายการ · เข้า '+money(res.sumIn)+' บาท ('+res.nIn+') · ออก '+money(res.sumOut)+' บาท ('+res.nOut+')',
          res.bad.length?'⚠ ยอดคงเหลือไม่ตรง '+res.bad.length+' แถว ('+res.bad.slice(0,8).map(b=>'แถว '+b.line+' '+b.date+' '+money(b.amt)).join(', ')+') อาจอ่านผิดหรือมีแถวหาย ตรวจกับต้นฉบับก่อน':(res.ok?'✓ ตรวจยอดคงเหลือตรงทุกแถว ('+res.ok+' แถว)':'ไม่มีคอลัมน์ยอดคงเหลือ จึงตรวจยอดไม่ได้'),
          res.unknownTx?'ไม่ทราบบัญชีคู่โอน '+res.unknownTx+' รายการ (รวมไว้ที่กล่อง “ไม่ทราบบัญชีคู่โอน” แก้ชื่อเองได้หลังนำเข้า)':'',
          res.guessed.length?'⚠ วันที่อ่านไม่ชัด '+res.guessed.length+' แถว (แถว '+res.guessed.slice(0,8).map(g=>g.line).join(', ')+') ใช้วันที่ของแถวข้างเคียงไว้ก่อน ตรวจกับต้นฉบับ':'',
          res.unknownDir?'⚠ บอกทิศเงินไม่ได้ '+res.unknownDir+' รายการ (ใส่เป็นเงินเข้าไว้ก่อน)':'',
          Object.keys(res.skip).length?'ไม่ใส่ในผัง: '+Object.entries(res.skip).map(([k,v])=>k+' '+v).join(', '):'',
          res.skippedRows?'ข้ามแถวที่ไม่มีวันที่หรือยอดเงิน '+res.skippedRows+' แถว':''].filter(Boolean).join(' · ');
        window.__mxLastStatement={tx:res.tx.length,ok:res.ok,bad:res.bad.map(b=>b.line),sumIn:res.sumIn,sumOut:res.sumOut,unknownTx:res.unknownTx,unkSample:res.tx.filter(t=>t.unk).slice(0,3).map(t=>t.desc+' | '+t.cp+' | '+t.ch),unknownDir:res.unknownDir,guessed:res.guessed.length,skip:res.skip,specs:plan.specs.length,links:plan.links.length,rev:res.rev};
        const {personId,general}=ctx||{};
        if(personId&&general)choosePersonImportData(plan,personId);else if(personId)choosePersonImportAccount(plan,personId);else tablePreview(plan,true,true);
      }catch(e){const b=document.getElementById('mxStmtErr');if(b)b.textContent=e.message||String(e);}
      return false;
    });
}

/* ---------- ทางเข้า (จาก ขั้นที่ 1 · เลือกตาราง) ---------- */
async function readGrid(file,paste,progress){
  if(paste)return textGrid(paste,'\t');
  const n=file.name;
  if(file.size>25*1024*1024)throw Error('ไฟล์ใหญ่เกิน 25 MB กรุณาแบ่งไฟล์');
  if(/\.xlsx$/i.test(n))return sheetGrid(await file.arrayBuffer());
  if(/\.(csv|tsv|txt)$/i.test(n)){let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}catch(e){t=new TextDecoder('windows-874').decode(await file.arrayBuffer());}return textGrid(t,/\.tsv$/i.test(n)?'\t':tableDelimiter(t));}
  if(/\.pdf$/i.test(n))return pdfGrid(file,progress);
  if(/\.(png|jpe?g|webp|bmp)$/i.test(n))return imageGrid(file,progress);
  throw Error('ใช้ไฟล์ PDF, Excel (.xlsx), CSV หรือภาพ');
}
window.mxBankStatement={
  /* คืน true ถ้ารับไปทำแล้ว · forced = ผู้ใช้เลือก "สเตทเมนต์ธนาคาร" */
  async tryIntro({files,file,paste,mode,personId,general}){
    const forced=mode==='bankstmt';
    if(!forced&&mode!=='template')return false;
    if(files.length>1){if(forced)throw Error('สเตทเมนต์ธนาคาร: เลือกทีละไฟล์');return false;}
    if(!file&&!paste)return false;
    if(!forced){
      if(paste||!file)return false;
      if(/\.(png|jpe?g|webp|bmp)$/i.test(file.name))return false;   /* ภาพ: ใช้คิวเดิม เว้นแต่เลือกสเตทเมนต์ */
      if(/\.xlsx$/i.test(file.name)){
        try{const book=XLSX.read(await file.arrayBuffer(),{type:'array'});if(trueMoneyRows(book))return false;const sh=book.Sheets[book.SheetNames[0]];const r0=sh&&sh['!ref']?XLSX.utils.sheet_to_json(sh,{header:1,defval:'',raw:false})[0]:[];if(isLinkChartHeader(r0)||statementFormat(r0).format)return false;}catch(e){return false;}
      }
      if(/\.csv$/i.test(file.name)){const t=await file.text();const r0=parseTableCSV(t.split(/\r?\n/)[0]||'',tableDelimiter(t),60)[0]||[];if(isLinkChartHeader(r0)||statementFormat(r0).format)return false;}
    }
    const st=document.getElementById('tableInputStatus'),err=document.getElementById('tableError');
    const progress=t=>{if(st)st.textContent=t;};
    if(err)err.textContent='';
    progress('กำลังอ่านสเตทเมนต์ในเครื่องนี้…');
    const grid=await readGrid(file,paste,progress);
    if(!grid||grid.rows.length<2){
      if(forced)throw Error('ไม่พบหัวตารางสเตทเมนต์ (ต้องมีคอลัมน์วันที่ และ ถอน/ฝาก หรือจำนวนเงิน)'+(file&&/\.pdf$/i.test(file.name)?' · ถ้าเป็น PDF สแกนที่ไม่ชัด ให้ลองสแกนใหม่ หรือแปลงเป็น Excel':''));
      return false;
    }
    /* ตารางโอนเงิน/โทรแบบมีต้นทาง-ปลายทาง หรือแม่แบบ Link Chart → ให้ระบบเดิมทำ */
    if(!forced&&(detectTableMode(grid.rows[0].map(S))||isLinkChartHeader(grid.rows[0])||statementFormat(grid.rows[0]).format))return false;
    mappingScreen(grid,file?file.name:'สเตทเมนต์ที่วาง',{personId,general});
    return true;
  },
  _test:{readGrid,roleOf,cents,parseWhen,counterparty,compute,gridFromItems,ownerFrom}
};
})();
