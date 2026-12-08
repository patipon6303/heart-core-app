/* Multi-file staging. The chart changes only through the final table preview. */
let activeImportBatch=null;
let importReaderPromise=null;

function loadImportScript(src){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=src;
    script.onload=resolve;
    script.onerror=()=>{script.remove();reject(Error('ไม่พบส่วนอ่านเอกสาร กรุณาเก็บโฟลเดอร์ vendor ไว้ข้าง index.html'))};
    document.head.append(script);
  });
}
function importBlobURL(text,type='text/javascript'){
  return URL.createObjectURL(new Blob([text],{type}));
}
async function loadImportReaders(){
  if(!importReaderPromise){
    importReaderPromise=(async()=>{
      await loadImportScript('vendor/import/readers.js');
      await loadImportScript('vendor/import/tesseract.min.js');
      const assets=window.LinkChartReaders;
      const pdfURL=importBlobURL(assets.pdf);
      try{
        const pdf=await import(pdfURL);
        pdf.GlobalWorkerOptions.workerSrc=importBlobURL(assets.pdfWorker);
        return {pdf,assets};
      }finally{URL.revokeObjectURL(pdfURL)}
    })().catch(error=>{importReaderPromise=null;throw error});
  }
  return importReaderPromise;
}
async function createImportOCR(progress){
  const {assets}=await loadImportReaders();
  // Tesseract 7 initializes inline language objects using their data instead of code.
  // Correct this one initialization expression in the pinned worker bundle.
  const ocrWorker=assets.ocrWorker.replace('a.map((function(t){return"string"==typeof t?t:t.data})).join("+")','a.map((function(t){return"string"==typeof t?t:t.code})).join("+")');
  const workerURL=importBlobURL(assets.ocrCore+'\n'+ocrWorker);
  const languages=['tha','eng'].map(code=>({code,data:Uint8Array.from(atob(assets[code]),char=>char.charCodeAt(0))}));
  try{
    const worker=await Tesseract.createWorker(languages,1,{
      workerPath:workerURL,workerBlobURL:false,cacheMethod:'none',
      logger:message=>progress('อ่านตัวอักษร '+Math.round((message.progress||0)*100)+'%'),
      errorHandler:()=>{}
    });
    await worker.setParameters({preserve_interword_spaces:'1'});
    return worker;
  }finally{
    URL.revokeObjectURL(workerURL);
  }
}
function pdfImportLines(items){
  const lines=[];
  for(const item of items.filter(item=>typeof item.str==='string'&&item.str.trim()).sort((a,b)=>b.transform[5]-a.transform[5]||a.transform[4]-b.transform[4])){
    let line=lines.find(line=>Math.abs(line.y-item.transform[5])<3);
    if(!line){line={y:item.transform[5],items:[]};lines.push(line)}
    line.items.push(item);
  }
  return lines.map(line=>{
    let end=null;
    return line.items.sort((a,b)=>a.transform[4]-b.transform[4]).map(item=>{
      const x=item.transform[4],gap=end===null?'':x-end>12?'\t':' ';
      end=x+item.width;
      return gap+item.str;
    }).join('');
  }).join('\n');
}
async function readImportDocument(file,progress){
  const {pdf}=await loadImportReaders();
  let worker=null;
  const recognize=async image=>{
    if(!worker)worker=await createImportOCR(progress);
    const result=await worker.recognize(image);
    return result.data.text;
  };
  try{
    if(/\.pdf$/i.test(file.name)){
      const document=await pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
      try{
        if(document.numPages>20)throw Error('PDF เกิน 20 หน้า กรุณาแบ่งเป็นไฟล์ย่อย');
        const pages=[];
        for(let i=1;i<=document.numPages;i++){
          progress('อ่าน PDF หน้า '+i+' / '+document.numPages);
          const page=await document.getPage(i);
          let text=pdfImportLines((await page.getTextContent()).items);
          if(!text.trim()){
            const natural=page.getViewport({scale:1});
            const viewport=page.getViewport({scale:Math.min(2,2400/Math.max(natural.width,natural.height))});
            const canvas=documentCreateImportCanvas(viewport.width,viewport.height);
            await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
            text=await recognize(canvas);
          }
          pages.push(text);
          page.cleanup();
          if(pages.join('\n').length>5*1024*1024)throw Error('ข้อความใน PDF ยาวเกินกำหนด กรุณาแบ่งไฟล์');
        }
        return pages.join('\n');
      }finally{await document.destroy()}
    }
    const image=await createImageBitmap(file);
    try{
      if(image.width*image.height>40000000)throw Error('ภาพใหญ่เกิน 40 ล้านพิกเซล กรุณาย่อหรือแบ่งภาพ');
      const scale=Math.min(1,2800/Math.max(image.width,image.height));
      const canvas=documentCreateImportCanvas(image.width*scale,image.height*scale);
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      return await recognize(canvas);
    }finally{image.close()}
  }finally{if(worker)await worker.terminate()}
}
function documentCreateImportCanvas(width,height){
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.ceil(width));canvas.height=Math.max(1,Math.ceil(height));
  return canvas;
}
function releaseImportBatch(batch){
  for(const entry of batch.entries)if(entry.previewURL){URL.revokeObjectURL(entry.previewURL);delete entry.previewURL}
}
function beginBatchImport(files,context={}){
  if(!files.length)throw Error('เลือกไฟล์ก่อน');
  if(files.length>20)throw Error('เลือกได้สูงสุด 20 ไฟล์ต่อชุด');
  if(files.reduce((sum,file)=>sum+file.size,0)>50*1024*1024)throw Error('ไฟล์รวมเกิน 50 MB กรุณาแบ่งชุด');
  if(activeImportBatch&&!confirm('มีคิวไฟล์เดิมอยู่ ต้องการแทนที่คิวเดิมหรือไม่?'))return;
  if(activeImportBatch)releaseImportBatch(activeImportBatch);
  const supported=/\.(csv|tsv|txt|xlsx|pdf|png|jpe?g|webp|bmp)$/i;
  activeImportBatch={context,entries:files.map(file=>({file,status:supported.test(file.name)?'pending':'error',error:supported.test(file.name)?'':'ยังไม่รองรับนามสกุลไฟล์นี้'}))};
  showBatchImport(activeImportBatch);
}
function showBatchImport(batch){
  if(activeImportBatch!==batch)return;
  const status={pending:'รอตรวจ',ready:'ตรวจแล้ว',skipped:'ข้ามไฟล์นี้',error:'ต้องแก้ไข'};
  modal('คิวนำเข้าหลายไฟล์','ตรวจแต่ละไฟล์ก่อนรวมลงผัง',`
    <p>Excel / CSV / TSV / TXT ไม่เกิน 5 MB ต่อไฟล์ · PDF และภาพไม่เกิน 10 MB · PDF สูงสุด 20 หน้า</p>
    <div class="chart-table-rows">${batch.entries.map((entry,i)=>`<div class="chart-table-row"><div><b>${i+1}. ${esc(entry.file.name)}</b><small>${esc(status[entry.status])}${entry.plan?' · '+entry.plan.specs.length+' กล่อง / '+entry.plan.links.length+' เส้น':''}</small>${entry.error?'<small role="alert">'+esc(entry.error)+'</small>':''}</div><div class="row" style="flex-wrap:wrap"><button type="button" class="btn" data-batch-review="${i}">${entry.status==='ready'?'ตรวจใหม่':'ตรวจไฟล์'}</button><button type="button" class="btn" data-batch-skip="${i}">${entry.status==='skipped'?'คืนไฟล์':'ข้าม'}</button></div></div>`).join('')}</div>
    <label class="field"><span><input type="checkbox" name="mergeBatch" style="width:auto" ${batch.merge?'checked':''}> รวมบัญชีที่เลขและธนาคารตรงกัน เบอร์โทรที่ตรงกัน และรายการแม่แบบที่รหัสกับข้อมูลตรงกัน</span></label>
    <p>รายการทั่วไปที่ชื่อเหมือนกันแต่รหัสต่างกันจะเป็นคนละกล่อง ตรวจทุกไฟล์หรือกดข้ามก่อนดูผังรวม คิวเก็บไว้ระหว่างเปิดหน้านี้ หลังปิดหรือรีเฟรชให้เลือกไฟล์ใหม่</p>
    <button type="button" class="btn danger" id="discardImportBatch">ล้างคิวนี้</button>`, 'ตรวจผังรวมก่อนนำเข้า',form=>{
      if(batch.entries.some(entry=>!['ready','skipped'].includes(entry.status)))throw Error('ยังมีไฟล์รอตรวจหรือมีข้อผิดพลาด กรุณาตรวจหรือข้ามให้ครบ');
      batch.merge=form.has('mergeBatch');
      const plan=mergeImportPlans(batch.entries,batch.merge);
      plan.batchSummary='รวมจาก '+batch.entries.filter(entry=>entry.status==='ready').length+' ไฟล์ · ข้าม '+batch.entries.filter(entry=>entry.status==='skipped').length+' ไฟล์'+(plan.possibleDuplicates?' · อาจมีรายการซ้ำ '+plan.possibleDuplicates+' เส้น กรุณาตรวจต้นฉบับ':'');
      plan.onImported=()=>{releaseImportBatch(batch);if(activeImportBatch===batch)activeImportBatch=null};
      const {personId,general}=batch.context;
      if(personId&&general)choosePersonImportData(plan,personId);
      else if(personId)choosePersonImportAccount(plan,personId);
      else tablePreview(plan,true);
      return false;
    });
  const rememberMerge=()=>{batch.merge=$('form').elements.mergeBatch.checked};
  for(const button of $('fields').querySelectorAll('[data-batch-review]'))button.onclick=()=>{rememberMerge();reviewBatchImportFile(batch,Number(button.dataset.batchReview))};
  for(const button of $('fields').querySelectorAll('[data-batch-skip]'))button.onclick=()=>{
    rememberMerge();const entry=batch.entries[Number(button.dataset.batchSkip)];
    entry.status=entry.status==='skipped'?(entry.plan?'ready':'pending'):'skipped';showBatchImport(batch);
  };
  $('discardImportBatch').onclick=()=>{
    if(!confirm('ล้างคิวไฟล์ที่เตรียมไว้หรือไม่?'))return;
    releaseImportBatch(batch);activeImportBatch=null;tableIntro(batch.context.personId,batch.context.general);
  };
}
function importSpecIdentity(spec){
  const account=spec.type==='account'&&nodeAccountIdentity(spec);
  if(account)return 'account:'+account;
  const phone=spec.type==='phone'&&spec.name.replace(/[\s-]/g,'');
  if(phone&&/^\+?\d{7,15}$/.test(phone))return 'phone:'+phone;
  return JSON.stringify([spec.type,spec.key,spec.name,spec.bankCode||'']);
}
function mergeImportPlans(entries,merge){
  const specs=[],links=[],identities=new Map(),seen=new Set();
  let possibleDuplicates=0;
  entries.forEach((entry,index)=>{
    if(entry.status!=='ready')return;
    const keys=new Map();
    for(const spec of entry.plan.specs){
      const identity=importSpecIdentity(spec);
      let existing=merge?identities.get(identity):null;
      if(!existing){
        existing={...spec,key:'batch'+index+':'+spec.key,source:spec.source||entry.file.name.slice(0,200)};
        specs.push(existing);identities.set(identity,existing);
      }else{
        existing.notes=[existing.notes,'ไฟล์เพิ่มเติม: '+entry.file.name,spec.source,spec.notes].filter(Boolean).join(' · ').slice(0,20000);
        existing.claimStatus=existing.claimStatus==='conflicting'||spec.claimStatus==='conflicting'?'conflicting':existing.claimStatus==='reviewed'&&spec.claimStatus==='reviewed'?'reviewed':'pending';
      }
      const key=existing.key;
      keys.set(spec.key,key);
    }
    for(const edge of entry.plan.links){
      const from=keys.get(edge.from),to=keys.get(edge.to);
      if(!from||!to||from===to)throw Error(entry.file.name+' มีเส้นที่จับคู่ต้นทางหรือปลายทางไม่ได้');
      const fingerprint=JSON.stringify([from,to,edge.date||'',edge.label]);
      if(seen.has(fingerprint))possibleDuplicates++;
      seen.add(fingerprint);
      links.push({...edge,from,to,source:edge.source||entry.file.name.slice(0,200),notes:('ไฟล์: '+entry.file.name+' · '+(edge.notes||'')).slice(0,20000)});
    }
  });
  if(!specs.length)throw Error('ยังไม่มีไฟล์ที่ตรวจแล้ว');
  if(specs.length>2000||links.length>10000)throw Error('ชุดรวมเกิน 2,000 กล่องหรือ 10,000 เส้น กรุณาแบ่งนำเข้า');
  return {specs,links,possibleDuplicates};
}
async function reviewBatchImportFile(batch,index){
  const entry=batch.entries[index],file=entry.file;
  if(entry.reading)return toast('ไฟล์นี้กำลังอ่านอยู่ กรุณารอสักครู่');
  entry.reading=true;
  const documentFile=/\.(pdf|png|jpe?g|webp|bmp)$/i.test(file.name);
  modal('กำลังอ่านไฟล์',file.name,'<p id="batchReadProgress" role="status">กำลังเปิดไฟล์ในเครื่อง…</p>','กลับคิว',()=>{showBatchImport(batch);return false});
  const marker=$('batchReadProgress');
  try{
    if(file.size>(documentFile?10:5)*1024*1024)throw Error('ไฟล์ใหญ่เกินกำหนด กรุณาแบ่งไฟล์');
    if(documentFile){
      entry.text=entry.text??await readImportDocument(file,text=>{if($('batchReadProgress')===marker)marker.textContent=text});
      if($('batchReadProgress')===marker)reviewDocumentImport(batch,entry);
    }else{
      let rows;
      if(/\.xlsx$/i.test(file.name))rows=xlsxTable(await file.arrayBuffer(),false,34,true);
      else if(/\.(csv|tsv|txt)$/i.test(file.name)){
        let text;
        try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}
        catch(error){throw Error('เปิดข้อความไม่ได้ กรุณาบันทึกเป็น UTF-8')}
        rows=parseTableCSV(text,/\.tsv$/i.test(file.name)?'\t':tableDelimiter(text),34);
      }else throw Error('นามสกุลไฟล์นี้ยังไม่รองรับ');
      if($('batchReadProgress')===marker)reviewBatchTable(batch,entry,rows);
    }
  }catch(error){
    const friendly={PasswordException:'PDF มีรหัสผ่าน กรุณาปลดล็อกไฟล์ก่อนนำเข้า',InvalidPDFException:'โครงสร้าง PDF เสียหรือไม่ใช่ไฟล์ PDF กรุณาตรวจต้นฉบับ',InvalidStateError:'เปิดภาพนี้ไม่ได้ กรุณาบันทึกเป็น PNG หรือ JPG แล้วลองใหม่'};
    entry.status='error';entry.error=friendly[error.name]||error.message||'อ่านไฟล์ไม่ได้';
    if($('batchReadProgress')===marker)showBatchImport(batch);
  }finally{entry.reading=false}
}
function reviewDocumentImport(batch,entry){
  const text=entry.text||'';
  if(!entry.previewURL)entry.previewURL=URL.createObjectURL(entry.file);
  modal('ตรวจข้อความจากเอกสาร',entry.file.name,`
    <p>ตรวจเลขบัญชี เบอร์โทร วันเวลา และยอดเงินเทียบต้นฉบับ การอ่านภาพอาจคลาดเคลื่อน</p>
    <p><a href="${esc(entry.previewURL)}" target="_blank" rel="noopener">เปิดไฟล์ต้นฉบับเพื่อเทียบข้อมูล</a></p>
    <details><summary>ข้อความที่อ่านได้</summary><pre style="white-space:pre-wrap;max-height:180px;overflow:auto">${esc(text)}</pre></details>
    <label class="field">ตารางที่จะนำเข้า พร้อมหัวคอลัมน์<textarea name="documentTable" rows="9" placeholder="เช่น บัญชีต้นทาง,บัญชีปลายทาง,ยอดเงิน,วันเวลา">${esc(entry.correctedText??text)}</textarea></label>
    <p>จัดหนึ่งรายการต่อบรรทัด แยกคอลัมน์ด้วยแท็บหรือจุลภาค ลบหัวกระดาษและยอดสรุปที่ไม่ใช่ธุรกรรม</p>
    <label class="field"><span><input type="checkbox" name="reviewedDocument" style="width:auto"> ตรวจตารางกับเอกสารต้นฉบับแล้ว</span></label>
    <button type="button" class="btn" id="documentBackQueue">กลับคิว</button>
    <p id="documentImportError" role="alert" style="color:#b42318"></p>`, 'จับคู่คอลัมน์และตรวจข้อมูล',form=>{
      try{
        entry.correctedText=String(form.get('documentTable')||'');
        if(!form.has('reviewedDocument'))throw Error('ตรวจตัวเลขกับต้นฉบับและทำเครื่องหมายยืนยันก่อน');
        if(entry.correctedText.length>5*1024*1024)throw Error('ข้อความยาวเกินกำหนด');
        const rows=parseTableCSV(entry.correctedText,tableDelimiter(entry.correctedText),34);
        if(rows[0]?.length<2)throw Error('กรุณาแบ่งอย่างน้อยสองคอลัมน์ด้วยแท็บหรือจุลภาค');
        const uneven=rows.findIndex((row,i)=>i>0&&row.some(cell=>cell.trim())&&row.length!==rows[0].length);
        if(uneven>0)throw Error('แถว '+(uneven+1)+' แบ่งคอลัมน์ไม่ตรงหัวตาราง กรุณาตรวจเครื่องหมายคั่นก่อนนำเข้า');
        reviewBatchTable(batch,entry,rows);
      }catch(error){$('documentImportError').textContent=error.message}
      return false;
    });
  $('documentBackQueue').onclick=()=>{entry.correctedText=$('form').elements.documentTable.value;showBatchImport(batch)};
}
function reviewBatchTable(batch,entry,rows){
  if(!rows.slice(1).some(row=>row.some(value=>String(value).trim())))throw Error('ไม่พบแถวข้อมูลใต้หัวคอลัมน์');
  const done=plan=>{
    entry.plan=plan;entry.status='ready';entry.error='';showBatchImport(batch);
  };
  if(isLinkChartHeader(rows[0])){
    const plan=buildTable(rows);
    if(rows.locations)for(const edge of plan.links)edge.notes=[rows.locations[edge.line-1],edge.notes].filter(Boolean).join(' · ').slice(0,20000);
    done(plan);
  }else if(statementFormat(rows[0]).format){
    done(buildStatementTable(rows,entry.file.name.slice(0,200)));
  }else{
    const detected=detectTableMode(rows[0]);
    const mode=detected||(batch.context.mode==='template'?'mapping':batch.context.mode);
    tableMapping(rows,mode,null,!detected,false,done);
    const back=document.createElement('button');
    back.type='button';back.className='btn';back.textContent='กลับคิวไฟล์';
    back.onclick=()=>showBatchImport(batch);$('fields').append(back);
  }
}
