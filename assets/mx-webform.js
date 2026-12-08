/* ฟอร์มเหมือนเว็บ บช.ปส. (ระบบซักถาม > บันทึกการจับกุม) · โหมดเบา เก็บเองในเครื่องนี้ ไม่ยุ่งกับข้อมูลคดีหลัก
   หน้าตา/ลำดับ/ตัวเลือกตามเว็บ nsbqdrugs.go.th/arrest/record (อ่านจากหน้าจริง 2026-12-06)
   กด "คัดลอก" แล้วกดบุ๊กมาร์ก "กรอกจากแอพ" บนเว็บ ตัวกรอกอ่านข้อมูลชุดเดียวกับปุ่ม 📋 กรอกเว็บราชการ */
(function () {
  'use strict';
  var KEY = 'v26.webform', F = null, dlg = null;
  var PREFIX = ['นาย', 'นาง', 'นางสาว', 'เด็กชาย', 'เด็กหญิง', 'Mr.', 'Mrs.', 'Ms.'];
  var DRUG = ['ยาบ้า', 'ไอซ์', 'เฮโรอีน', 'ยาอี'], UNIT = ['เม็ด', 'กก.', 'ใบ'];
  var VEH = ['รถยนต์', 'รถจักรยานยนต์', 'รถบรรทุก', 'รถยนต์เก๋ง', 'รถยนต์กระบะ'];
  var CTYPE = ['ผลิต', 'นำเข้า', 'ส่งออก', 'ครอบครอง', 'จำหน่าย', 'เสพ', 'ครอบครองเพื่อเสพ'];
  var blank = function () {
    return { unit: '', date: '', time: '', place: '', prov: '', dist: '', sub: '', lat: '', lng: '', cmd: '', lead: '', team: '', people: [{ sex: 'ชาย', nat: 'ไทย' }], drugs: [], veh: [], phone: [], cash: '', chg: [], story: '' };
  };
  var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var load = function () { try { var t = localStorage.getItem(KEY); F = t ? JSON.parse(t) : blank(); if (!F || typeof F !== 'object' || !Array.isArray(F.people)) F = blank(); } catch (e) { F = blank(); } };
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(F)); } catch (e) { } };
  var getp = function (path) { var o = F, p = path.split('.'); for (var i = 0; i < p.length && o != null; i++) o = o[p[i]]; return o; };
  var setp = function (path, v) { var o = F, p = path.split('.'); for (var i = 0; i < p.length - 1; i++) o = o[p[i]]; o[p[p.length - 1]] = v; };
  var inp = function (path, label, ph, cls) { return '<label class="wfl ' + (cls || '') + '"><span>' + label + '</span><input data-k="' + path + '" value="' + esc(getp(path)) + '" placeholder="' + esc(ph || '') + '"></label>'; };
  var sel = function (path, label, list) { var v = getp(path) || ''; if (v && list.indexOf(v) < 0) list = list.concat([v]);   /* ค่าจากคดี (เช่น กรัม คีตามีน) ที่ไม่อยู่ในรายการเดิม ต้องแสดงได้ ไม่ใช่ "-- เลือก --" */ return '<label class="wfl"><span>' + label + '</span><select data-k="' + path + '"><option value="">-- เลือก --</option>' + list.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>'; };
  var ta = function (path, label, ph, rows) { return '<label class="wfl wide"><span>' + label + '</span><textarea data-k="' + path + '" rows="' + (rows || 3) + '" placeholder="' + esc(ph || '') + '">' + esc(getp(path)) + '</textarea></label>'; };
  var card = function (title, del, body) { return '<div class="wfc"><div class="wfch"><b>' + title + '</b>' + (del ? '<button type="button" class="wfx" data-del="' + del + '">ลบ</button>' : '') + '</div><div class="wfg">' + body + '</div></div>'; };
  var render = function () {
    var h = '<div class="wfh"><b>ฟอร์มเหมือนเว็บ บช.ปส. · บันทึกการจับกุม</b><span class="wfs" id="wfstat"></span><button type="button" class="wfb" data-act="fill">⬇ เติมจากคดีที่เปิดอยู่</button><button type="button" class="wfb go" data-act="copy">📋 คัดลอกไปกรอกเว็บ</button><button type="button" class="wfb" data-act="clear">ล้างฟอร์ม</button><button type="button" class="wfb" data-act="close">ปิด</button></div><div class="wfbody">';
    h += '<p class="wfnote">กรอกให้เหมือนหน้าเว็บ แล้วกด “คัดลอกไปกรอกเว็บ” จากนั้นเปิดหน้า บันทึกการจับกุม ของเว็บ บช.ปส. กดบุ๊กมาร์ก “กรอกจากแอพ” (ตัวเดียวกับปุ่ม 📋 กรอกเว็บราชการ) · ข้อมูลเก็บในเครื่องนี้เท่านั้น กด “ล้างฟอร์ม” เมื่อเสร็จ · โปรแกรมไม่กดบันทึกให้ คุณตรวจแล้วกดเอง</p>';
    h += '<h3>หน่วยงานที่บันทึก · เวลา · สถานที่จับกุม</h3><div class="wfg">' + inp('unit', 'ชื่อสถานี/หน่วยงานที่บันทึก', 'เช่น สภ.เมืองมุกดาหาร') + inp('date', 'วัน/เดือน/ปี ที่จับกุม', 'วว/ดด/ปปปป (พ.ศ.)') + inp('time', 'เวลา', 'HH:mm') + inp('place', 'จับกุมผู้ต้องหาได้ บริเวณ', '', 'wide') + inp('prov', 'จังหวัด') + inp('dist', 'อำเภอ/เขต') + inp('sub', 'ตำบล/แขวง') + inp('lat', 'พิกัดจับกุม Lat', '16.5264') + inp('lng', 'พิกัด Long', '104.7366') + '</div>';
    h += '<h3>เจ้าหน้าที่จับกุม</h3><div class="wfg">' + ta('cmd', 'ชุดอำนวยการ (บรรทัดละ 1 คน)', 'ยศ ชื่อ สกุล ตำแหน่ง') + inp('lead', 'หัวหน้าชุดจับกุมและตำแหน่ง', 'ยศ ชื่อ สกุล และตำแหน่ง', 'wide') + ta('team', 'ชุดจับกุม (บรรทัดละ 1 คน)', 'ยศ ชื่อ สกุล') + '</div>';
    h += '<h3>ผู้ต้องหา (' + F.people.length + ')</h3>';
    F.people.forEach(function (p, i) { var b = '<div class="wfl"><span>เพศ</span><div class="wfr">' + ['ชาย', 'หญิง'].map(function (s) { return '<label><input type="radio" name="sex' + i + '" data-k="people.' + i + '.sex" value="' + s + '"' + (p.sex === s ? ' checked' : '') + '> ' + s + '</label>'; }).join('') + '</div></div>' + sel('people.' + i + '.prefix', 'คำนำหน้า', PREFIX) + inp('people.' + i + '.first', 'ชื่อ') + inp('people.' + i + '.mid', 'ชื่อกลาง') + inp('people.' + i + '.last', 'นามสกุล') + inp('people.' + i + '.nick', 'ชื่อเล่น/ฉายา') + inp('people.' + i + '.idn', 'เลขบัตรประชาชน', '13 หลัก') + inp('people.' + i + '.pass', 'เลขหนังสือเดินทาง') + inp('people.' + i + '.birth', 'วันเดือนปีเกิด', 'วว/ดด/ปปปป (พ.ศ.)') + inp('people.' + i + '.age', 'อายุ (ปี)') + inp('people.' + i + '.nat', 'สัญชาติ') + inp('people.' + i + '.house', 'ที่อยู่', '', 'wide') + inp('people.' + i + '.prov', 'จังหวัด') + inp('people.' + i + '.dist', 'อำเภอ/เขต') + inp('people.' + i + '.sub', 'ตำบล/แขวง'); h += card('ผู้ต้องหาที่ ' + (i + 1), F.people.length > 1 ? 'people.' + i : '', b); });
    h += '<button type="button" class="wfa" data-add="people">+ เพิ่มชื่อผู้ต้องหา</button><p class="wfnote">รูปถ่ายผู้ต้องหา แนบเองบนเว็บ</p>';
    h += '<h3>พร้อมด้วยของกลาง</h3><h4>ยาเสพติด (' + F.drugs.length + ')</h4>';
    F.drugs.forEach(function (x, i) { h += card('ของกลางยา ' + (i + 1), 'drugs.' + i, '<div class="wfl"><span>ประเภท</span><b class="wfk">ประเภทที่ 1</b></div>' + sel('drugs.' + i + '.kind', 'ชื่อยาเสพติด', DRUG) + inp('drugs.' + i + '.num', 'จำนวน') + sel('drugs.' + i + '.unit', 'หน่วย', UNIT) + ta('drugs.' + i + '.desc', 'รูปร่างลักษณะยาเสพติด สี ยี่ห้อ ตำแหน่งที่พบ', '', 2)); });
    h += '<button type="button" class="wfa" data-add="drugs">+ เพิ่มของกลางยาเสพติด</button><h4>ยานพาหนะ (' + F.veh.length + ')</h4>';
    F.veh.forEach(function (x, i) { h += card('ยานพาหนะ ' + (i + 1), 'veh.' + i, sel('veh.' + i + '.type', 'ประเภท', VEH) + inp('veh.' + i + '.brand', 'ยี่ห้อ') + inp('veh.' + i + '.color', 'สี') + inp('veh.' + i + '.plate', 'ทะเบียน (หมวดอักษร+เลข)', 'เช่น 1กข1234') + inp('veh.' + i + '.prov', 'จังหวัดทะเบียน') + inp('veh.' + i + '.posn', 'ติดแผ่นป้ายทะเบียน', 'เช่น หน้า-หลัง')); });
    h += '<button type="button" class="wfa" data-add="veh">+ เพิ่มของกลางยานพาหนะ</button><h4>อุปกรณ์สื่อสาร (' + F.phone.length + ')</h4>';
    F.phone.forEach(function (x, i) { h += card('โทรศัพท์ ' + (i + 1), 'phone.' + i, inp('phone.' + i + '.brand', 'ยี่ห้อ รุ่น', 'เช่น Samsung Galaxy S24') + inp('phone.' + i + '.color', 'สี') + inp('phone.' + i + '.sim1', 'เบอร์ซิม 1', '08XXXXXXXX') + inp('phone.' + i + '.net1', 'เครือข่าย (ลงในรายละเอียด)') + inp('phone.' + i + '.imei1', 'IMEI 1') + inp('phone.' + i + '.imei2', 'IMEI 2')); });
    h += '<button type="button" class="wfa" data-add="phone">+ เพิ่มของกลางอุปกรณ์สื่อสาร</button><div class="wfg">' + inp('cash', 'เงินสดที่ยึด (บาท) → ของกลางอื่นๆ') + '</div><p class="wfnote">บัญชีธนาคาร ปืน พยานหลักฐาน กรอกเองบนเว็บ</p>';
    h += '<h3>โดยกล่าวหาว่า · ข้อกล่าวหา (' + F.chg.length + ')</h3>';
    F.chg.forEach(function (c, i) { var who = F.people.map(function (p, k) { return '<label><input type="checkbox" data-w="' + i + '.' + k + '"' + ((c.who || []).indexOf(k) >= 0 ? ' checked' : '') + '> ผู้ต้องหาที่ ' + (k + 1) + '</label>'; }).join(''); var ty = CTYPE.map(function (t) { return '<label><input type="checkbox" data-t="' + i + '.' + t + '"' + ((c.types || []).indexOf(t) >= 0 ? ' checked' : '') + '> ' + t + '</label>'; }).join(''); h += card('ข้อกล่าวหาที่ ' + (i + 1), 'chg.' + i, '<div class="wfl wide"><span>ผู้ต้องหา</span><div class="wfr">' + who + '</div></div><div class="wfl wide"><span>ลักษณะการกระทำ</span><div class="wfr"><label><input type="checkbox" data-j="' + i + '"' + (c.joint ? ' checked' : '') + '> ร่วมกัน</label></div></div><div class="wfl wide"><span>ประเภทข้อหา</span><div class="wfr">' + ty + '</div></div>' + ta('chg.' + i + '.text', 'รายละเอียดข้อกล่าวหา', 'เช่น ร่วมกันมีไว้ในครอบครองซึ่งยาเสพติดให้โทษประเภท 1 ... เพื่อจำหน่าย โดยไม่ได้รับอนุญาต', 2)); });
    h += '<button type="button" class="wfa" data-add="chg">+ เพิ่มข้อกล่าวหา</button><p class="wfnote">“ข้อหา” (ช่องเลือกจากรายการ) และเหตุเพิ่มโทษ เลือกเองบนเว็บ</p>';
    h += '<h3>พฤติการณ์ในการจับกุม</h3><div class="wfg">' + ta('story', 'พฤติการณ์', '', 8) + '</div></div>';
    dlg.innerHTML = '<div class="wfbox" role="dialog" aria-modal="true" aria-label="ฟอร์มเหมือนเว็บ บช.ปส.">' + h + '</div>';
  };
  var css = function () {
    if (document.getElementById('wfcss')) return; var s = document.createElement('style'); s.id = 'wfcss';
    s.textContent = '#wfdlg{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9999;display:flex;align-items:center;justify-content:center}#wfdlg[hidden]{display:none}.wfbox{background:#fff;color:#0f172a;width:min(980px,96vw);height:94vh;border-radius:12px;display:flex;flex-direction:column;overflow:hidden;font-size:15px}.wfh{display:flex;gap:8px;align-items:center;padding:10px 14px;border-bottom:1px solid #e2e8f0;flex-wrap:wrap}.wfh b{flex:1;min-width:200px}.wfs{font-size:13px;color:#047857}.wfb{border:1px solid #cbd5e1;background:#fff;border-radius:8px;padding:7px 12px;cursor:pointer;font:inherit}.wfb.go{background:#1d4ed8;color:#fff;border-color:#1d4ed8}.wfbody{overflow:auto;padding:6px 16px 24px}.wfbody h3{margin:18px 0 6px;font-size:16px;border-left:4px solid #1d4ed8;padding-left:8px}.wfbody h4{margin:12px 0 4px;font-size:14px;color:#334155}.wfnote{font-size:13px;color:#475569;margin:6px 0}.wfg{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}.wfl{display:flex;flex-direction:column;gap:2px;font-size:13px}.wfl.wide{grid-column:1/-1}.wfl>span{color:#475569}.wfl input[type=text],.wfl input:not([type]),.wfl select,.wfl textarea{border:1px solid #cbd5e1;border-radius:6px;padding:7px 8px;font:inherit;width:100%;box-sizing:border-box}.wfr{display:flex;flex-wrap:wrap;gap:6px 14px;padding:4px 0}.wfr label{display:flex;gap:4px;align-items:center}.wfc{border:1px solid #e2e8f0;border-radius:10px;margin:8px 0;padding:8px 10px;background:#f8fafc}.wfch{display:flex;justify-content:space-between;margin-bottom:6px}.wfx{border:0;background:none;color:#b42318;cursor:pointer;font:inherit}.wfa{border:1px dashed #1d4ed8;color:#1d4ed8;background:#fff;border-radius:8px;padding:6px 12px;cursor:pointer;font:inherit;margin:4px 0}.wfk{padding:7px 0}.wfbox button{width:auto!important;min-height:0!important;height:auto!important;margin:0;box-shadow:none;flex:none;line-height:1.3;font-size:14px}.wfbox .wfb.go{background:#1d4ed8;color:#fff}.wfbox .wfa{margin:4px 0}.wfbox input[type=checkbox],.wfbox input[type=radio]{width:auto;min-height:0}';
    document.head.appendChild(s);
  };
  var toD = function () {
    var T = function (s) { return String(s == null ? '' : s).trim(); }, lines = function (s) { return T(s).split(/\r?\n/).map(T).filter(Boolean); };
    var m = /^([0-9]{1,2})\/([0-9]{1,2})\/([0-9]{4})$/.exec(T(F.date)), iso = m ? (+m[3] > 2400 ? +m[3] - 543 : +m[3]) + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : '';
    var people = F.people.map(function (p, i) { var ch = F.chg.filter(function (c) { return (c.who || []).indexOf(i) >= 0 && T(c.text); }).map(function (c) { return T(c.text); }); var o = { sex: p.sex || '', prefix: T(p.prefix), first: T(p.first), mid: T(p.mid), last: T(p.last), nick: T(p.nick), idn: T(p.idn).replace(/[^0-9]/g, ''), pass: T(p.pass), age: T(p.age), nat: T(p.nat) || 'ไทย', birth: T(p.birth), house: T(p.house), prov: T(p.prov), dist: T(p.dist), sub: T(p.sub), charges: ch, behave: i === 0 ? T(F.story) : '', tel: '' }; return o; }).filter(function (p) { return p.first || p.last || p.idn; });
    var keep = F.people.map(function (p) { return !!(T(p.first) || T(p.last) || T(p.idn)); });
    var idx = []; keep.forEach(function (k, i) { if (k) idx.push(i); });
    var chgx = F.chg.filter(function (c) { return T(c.text) || (c.types || []).length; }).map(function (c) { return { who: (c.who || []).map(function (w) { return idx.indexOf(w); }).filter(function (w) { return w >= 0; }), joint: !!c.joint, types: c.types || [], text: T(c.text) }; });
    if (people[0]) people[0].behave = T(F.story);
    return {
      v26fill: 1, seizeOnly: 0, xc: null, people: people, chgx: chgx, unit: T(F.unit), unitFull: T(F.unit), unitLoc: {}, webUnit: {}, ago: {},
      drugs: F.drugs.filter(function (x) { return T(x.kind) || T(x.num); }).map(function (x) { return { kind: T(x.kind), num: T(x.num), unit: T(x.unit), desc: T(x.desc) }; }),
      ev: { veh: F.veh.filter(function (x) { return T(x.plate) || T(x.brand); }).map(function (x) { return { type: T(x.type), brand: T(x.brand), color: T(x.color), plate: T(x.plate), prov: T(x.prov), posn: T(x.posn) }; }), phone: F.phone.filter(function (x) { return T(x.brand) || T(x.imei1); }).map(function (x) { return { brand: T(x.brand), color: T(x.color), imei1: T(x.imei1), imei2: T(x.imei2), net1: T(x.net1), sim1: T(x.sim1) }; }), bank: [], gun: [], ammo: [], cash: T(F.cash).replace(/[^0-9.]/g, '') },
      arrest: { date: T(F.date), time: T(F.time), place: T(F.place), lat: T(F.lat), lng: T(F.lng), prov: T(F.prov), dist: T(F.dist), sub: T(F.sub), iso: iso },
      cmd: lines(F.cmd).join(' , '), lead: T(F.lead), team: lines(F.team)
    };
  };
  var fromCase = function () {
    if (typeof window.__webFillData !== 'function') { alert('ยังไม่มีคดีที่เปิดอยู่ให้เติม'); return; }
    var d; try { d = window.__webFillData(); } catch (e) { alert('เติมจากคดีไม่ได้: ' + e.message); return; }
    var n = blank(), a = d.arrest || {};
    n.unit = d.unitFull || d.unit || ''; n.date = a.date || ''; n.time = a.time || ''; n.place = a.place || ''; n.prov = a.prov || ''; n.dist = a.dist || ''; n.sub = a.sub || ''; n.lat = a.lat || ''; n.lng = a.lng || '';
    n.cmd = String(d.cmd || '').split(/\s*,\s+(?=[ก-๙])/).join('\n'); n.lead = d.lead || ''; n.team = (d.team || []).join('\n');
    n.people = (d.people || []).map(function (p) { var o = {}; ['sex', 'prefix', 'first', 'mid', 'last', 'nick', 'idn', 'pass', 'birth', 'age', 'nat', 'house', 'prov', 'dist', 'sub'].forEach(function (k) { o[k] = p[k] || ''; }); return o; });
    if (!n.people.length) n.people = [{ sex: 'ชาย', nat: 'ไทย' }];
    n.story = ((d.people || [])[0] || {}).behave || '';
    (d.drugs || []).forEach(function (x) { n.drugs.push({ kind: /ไอซ์|ผลึก/.test(x.kind) ? 'ไอซ์' : /ยาบ้า|เมทแอมเฟตามีน/.test(x.kind) ? 'ยาบ้า' : x.kind, num: x.num, unit: /กิโล|กก/.test(x.unit || '') ? 'กก.' : x.unit || '', desc: x.desc || '' }); });
    var e = d.ev || {}; (e.veh || []).forEach(function (x) { n.veh.push({ type: x.type || '', brand: x.brand || '', color: x.color || '', plate: x.plate || '', prov: x.prov || '', posn: x.posn || '' }); }); (e.phone || []).forEach(function (x) { n.phone.push({ brand: x.brand || '', color: x.color || '', imei1: x.imei1 || '', imei2: x.imei2 || '', net1: x.net1 || '', sim1: x.sim1 || '' }); }); n.cash = e.cash || '';
    var seen = {}; (d.people || []).forEach(function (p, i) { (p.charges || []).forEach(function (c) { if (!seen[c]) { seen[c] = { who: [], joint: /^ร่วมกัน/.test(c), types: [], text: c }; n.chg.push(seen[c]); var s = c.replace(/^ร่วมกัน/, ''); if (/เพื่อเสพ/.test(s)) seen[c].types.push('ครอบครองเพื่อเสพ'); else { if (/^เสพ/.test(s)) seen[c].types.push('เสพ'); if (/จำหน่าย/.test(s)) seen[c].types.push('จำหน่าย'); if (/ครอบครอง/.test(s)) seen[c].types.push('ครอบครอง'); if (/ผลิต/.test(s)) seen[c].types.push('ผลิต'); if (/นำเข้า/.test(s)) seen[c].types.push('นำเข้า'); if (/ส่งออก/.test(s)) seen[c].types.push('ส่งออก'); } } seen[c].who.push(i); }); });
    F = n; save(); render(); stat('เติมจากคดีที่เปิดอยู่แล้ว ตรวจทานได้');
  };
  var stat = function (t) { var s = document.getElementById('wfstat'); if (s) { s.textContent = t; setTimeout(function () { if (s.textContent === t) s.textContent = ''; }, 4000); } };
  var open = function () { css(); load(); if (!dlg) { dlg = document.createElement('div'); dlg.id = 'wfdlg'; document.body.appendChild(dlg); bind(); } dlg.hidden = false; render(); };
  /* ยืนยันในหน้าเอง (ไม่ใช้ confirm() เพราะบางหน้าต่างไม่แสดง/ตอบยกเลิกเอง ทำให้ปุ่มดูเหมือนไม่ทำงาน) · กดครั้งแรกเปลี่ยนข้อความปุ่ม กดซ้ำภายใน 5 วินาทีจึงทำ · ฟอร์มว่างทำทันที */
  var arm = function (b, label, armedLabel, fn, skipBlank) {
    if (skipBlank && JSON.stringify(F) === JSON.stringify(blank())) { fn(); return; }
    if (b.getAttribute('data-armed')) { b.removeAttribute('data-armed'); b.textContent = label; fn(); return; }
    b.setAttribute('data-armed', '1'); b.textContent = armedLabel;
    setTimeout(function () { if (b.getAttribute('data-armed')) { b.removeAttribute('data-armed'); b.textContent = label; } }, 5000);
  };
  var bind = function () {
    dlg.addEventListener('input', function (e) { var t = e.target, k = t.getAttribute('data-k'); if (k && t.type !== 'radio') { setp(k, t.value); save(); } });
    dlg.addEventListener('change', function (e) {
      var t = e.target, k = t.getAttribute('data-k'); if (k) { setp(k, t.value); save(); return; }
      var w = t.getAttribute('data-w'), ty = t.getAttribute('data-t'), j = t.getAttribute('data-j');
      if (w) { var a = w.split('.'), c = F.chg[+a[0]], p = +a[1]; c.who = c.who || []; var q = c.who.indexOf(p); if (t.checked && q < 0) c.who.push(p); if (!t.checked && q >= 0) c.who.splice(q, 1); }
      if (ty) { var b = ty.split('.'), c2 = F.chg[+b[0]]; c2.types = c2.types || []; var r = c2.types.indexOf(b[1]); if (t.checked && r < 0) c2.types.push(b[1]); if (!t.checked && r >= 0) c2.types.splice(r, 1); }
      if (j != null) F.chg[+j].joint = t.checked;
      save();
    });
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var act = b.getAttribute('data-act'), add = b.getAttribute('data-add'), del = b.getAttribute('data-del');
      if (add) { F[add].push(add === 'people' ? { sex: 'ชาย', nat: 'ไทย' } : add === 'chg' ? { who: [0], joint: false, types: [], text: '' } : {}); save(); render(); }
      else if (del) { var a = del.split('.'); F[a[0]].splice(+a[1], 1); if (a[0] === 'people') F.chg.forEach(function (c) { c.who = (c.who || []).filter(function (w) { return w !== +a[1]; }).map(function (w) { return w > +a[1] ? w - 1 : w; }); }); save(); render(); }
      else if (act === 'close') dlg.hidden = true;
      else if (act === 'clear') { arm(b, 'ล้างฟอร์ม', 'กดอีกครั้งเพื่อล้างทั้งหมด', function () { F = blank(); save(); render(); }); }
      else if (act === 'fill') { arm(b, '⬇ เติมจากคดีที่เปิดอยู่', 'กดอีกครั้งเพื่อแทนที่ข้อมูลในฟอร์ม', fromCase, true); }
      else if (act === 'copy') { var txt = JSON.stringify(toD()); try { sessionStorage.removeItem('v26fill'); } catch (er) { } (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { stat('✅ คัดลอกแล้ว ไปที่เว็บแล้วกดบุ๊กมาร์ก “กรอกจากแอพ”'); }, function () { prompt('คัดลอกข้อความนี้ (Ctrl+C) แล้วกดบุ๊กมาร์กบนเว็บ', txt); }); }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dlg && !dlg.hidden) dlg.hidden = true; });
  };
  document.addEventListener('click', function (e) { if (e.target.closest('[data-wform]')) { open(); } });
  window.MXWebForm = { open: open, toD: function () { load(); return toD(); } };
})();
