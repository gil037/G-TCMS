/**
 * G-TCMS Version 2.0 API
 * Modul baru: Mentoring, Induksi, Simulator Training, Pendaftaran SIMPER LV/BUS,
 * Monitoring SIMPER LV/BUS. Baseline API Version 1.0 tetap berada pada Api.gs.
 */

/* ---------------------------- Shared V2 helpers ---------------------------- */
function v2Pick_(row, aliases) {
  const keys = Object.keys(row || {});
  for (const alias of aliases) {
    const found = keys.find(k => normalizeHeader_(k) === normalizeHeader_(alias));
    if (found !== undefined && row[found] !== '' && row[found] !== null && row[found] !== undefined) return row[found];
  }
  return '';
}

function v2GetEmployeeByNik_(nik) {
  const target = String(nik || '').trim();
  if (!target) return null;
  const rows = readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET);
  for (const raw of rows) {
    const dto = employeeDto_(raw);
    if (String(dto.NIK || '').trim() === target) return dto;
  }
  return null;
}

function v2EmployeeStatus_(employee) {
  if (!employee) return '';
  const raw = String(employee['Status Aktif / Non Aktif'] || '').trim().toUpperCase();
  if (raw.includes('NON') || raw.includes('TIDAK') || raw.includes('INACTIVE') || raw.includes('NOT ACTIVE') || raw.includes('RESIGN')) return 'NON AKTIF';
  if (raw.includes('AKTIF') || raw.includes('ACTIVE')) return 'AKTIF';
  return raw;
}

function v2NextNo_(sheetName) {
  const sh = getSheetOrThrow_(sheetName);
  return Math.max(0, sh.getLastRow() - 1) + 1;
}

function v2DateIso_(value) {
  if (value === null || value === undefined || value === '') return '';
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, GTCMS.TIME_ZONE, 'yyyy-MM-dd');
  }
  const s=String(value).trim();
  if (!s) return '';
  let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[ T])/);
  if (m) {
    const y=Number(m[1]),mo=Number(m[2]),d=Number(m[3]);
    const date=new Date(Date.UTC(y,mo-1,d));
    return date.getUTCFullYear()===y&&date.getUTCMonth()===mo-1&&date.getUTCDate()===d ? y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0') : '';
  }
  // Tampilan spreadsheet Indonesia umumnya dd/MM/yyyy atau dd-MM-yyyy.
  m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
  if (m) {
    const d=Number(m[1]),mo=Number(m[2]),y=Number(m[3]);
    const date=new Date(Date.UTC(y,mo-1,d));
    return date.getUTCFullYear()===y&&date.getUTCMonth()===mo-1&&date.getUTCDate()===d ? y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0') : '';
  }
  const months={jan:1,january:1,feb:2,february:2,mar:3,march:3,apr:4,april:4,mei:5,may:5,jun:6,june:6,jul:7,july:7,agu:8,aug:8,august:8,sep:9,september:9,okt:10,oct:10,october:10,nov:11,november:11,des:12,dec:12,december:12};
  m=s.toLowerCase().match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
  if (m && months[m[2]]) { const d=Number(m[1]),mo=months[m[2]],y=Number(m[3]); const date=new Date(Date.UTC(y,mo-1,d)); return date.getUTCFullYear()===y&&date.getUTCMonth()===mo-1&&date.getUTCDate()===d ? y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0') : ''; }
  return '';
}
function v2NormalizeDate_(value, label, optional) {
  if (!value && optional) return '';
  const iso=v2DateIso_(value);
  if (!iso) throw new Error((label || 'Tanggal') + ' tidak valid.');
  return iso;
}

function v2AddDays_(date, days) {
  return addDaysIso_(date, days);
}

function v2ParsePeriod_(params) {
  params = params || {};
  let start = String(params.startDate || '').trim();
  let end = String(params.endDate || '').trim();
  if (params.mode === 'all') return {start:'',end:'',label:'All Periode'};
  if (params.mode === 'custom' || start || end) {
    if (!start || !end) throw new Error('Tanggal Mulai dan Tanggal Akhir harus diisi untuk Custom Date.');
    parseDateIso_(start, 'Tanggal Mulai'); parseDateIso_(end, 'Tanggal Akhir');
    if (start > end) throw new Error('Tanggal Mulai tidak boleh melebihi Tanggal Akhir.');
    return { start:start, end:end, label:start+' s.d. '+end };
  }
  const year = Number(params.year || todayIso_().slice(0,4));
  const month = Number(params.month || todayIso_().slice(5,7));
  if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) throw new Error('Periode Tahun/Bulan tidak valid.');
  if (params.mode === 'weekly' || params.weekStart) {
    const weekStart = String(params.weekStart || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) throw new Error('Pilih Week yang valid.');
    const d = new Date(weekStart+'T00:00:00Z');
    if (d.getUTCDay() !== 1) throw new Error('Awal Week harus hari Senin.');
    return { start:weekStart, end:addDaysIso_(weekStart,6), label:weekStart+' s.d. '+addDaysIso_(weekStart,6) };
  }
  if (params.mode === 'yearly') return {start:year+'-01-01',end:year+'-12-31',label:'Tahunan '+year};
  const startMonth = year+'-'+String(month).padStart(2,'0')+'-01';
  const last = new Date(Date.UTC(year,month,0)).getUTCDate();
  return { start:startMonth, end:year+'-'+String(month).padStart(2,'0')+'-'+String(last).padStart(2,'0'), label:'Bulanan '+String(month).padStart(2,'0')+'/'+year };
}

function v2WeeksOfMonth_(year, month) {
  const first = new Date(Date.UTC(Number(year), Number(month)-1, 1));
  const lastDay = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  const offset = (first.getUTCDay()+6)%7;
  first.setUTCDate(first.getUTCDate()-offset);
  const result=[];
  for (let i=0;i<6;i++) {
    const start = new Date(first.getTime()); start.setUTCDate(start.getUTCDate()+i*7);
    const end = new Date(start.getTime()); end.setUTCDate(end.getUTCDate()+6);
    const startIso = Utilities.formatDate(start, 'UTC', 'yyyy-MM-dd');
    const endIso = Utilities.formatDate(end, 'UTC', 'yyyy-MM-dd');
    const monthStart = String(year)+'-'+String(month).padStart(2,'0')+'-01';
    const monthEnd = String(year)+'-'+String(month).padStart(2,'0')+'-'+String(lastDay).padStart(2,'0');
    if (endIso < monthStart || startIso > monthEnd) continue;
    result.push({week:i+1, start:startIso, end:endIso, label:'Week '+(result.length+1)+' · '+startIso+' – '+endIso});
  }
  return result;
}

function v2FilterDate_(rows, dateField, period) {
  if (!period || (!period.start && !period.end)) return (rows || []).slice();
  return (rows || []).filter(r => {
    const d = v2DateIso_(v2Pick_(r,[dateField]));
    return d && d >= period.start && d <= period.end;
  });
}

function v2CountBy_(rows, field) {
  return (rows || []).reduce((out,r)=>{ const k=String(v2Pick_(r,[field]) || 'Belum Diisi'); out[k]=(out[k]||0)+1; return out; },{});
}

function v2DateBuckets_(rows, dateField, mode) {
  const out={};
  (rows||[]).forEach(r=>{
    const d=v2DateIso_(v2Pick_(r,[dateField])); if(!d)return;
    let key=d;
    if(mode==='monthly') key=d.slice(0,7);
    if(mode==='weekly') { const dt=new Date(d+'T00:00:00Z'); const day=(dt.getUTCDay()+6)%7; dt.setUTCDate(dt.getUTCDate()-day); key=Utilities.formatDate(dt,'UTC','yyyy-MM-dd'); }
    out[key]=(out[key]||0)+1;
  });
  return out;
}

/* ------------------------------ Mentoring --------------------------------- */
function mentoringDto_(row) {
  const nik=String(v2Pick_(row,['NIK','NI KARYAWAN'])||'').trim();
  const trainer=String(v2Pick_(row,['TRAINER'])||'').trim();
  const date=v2DateIso_(v2Pick_(row,['TANGGAL MENTORING']));
  return {
    no:v2Pick_(row,['NO']), nik:nik, name:v2Pick_(row,['NAMA','NAMA KARYAWAN']), department:v2Pick_(row,['DEPARTEMEN','DEPARTMENT']),
    position:v2Pick_(row,['JABATAN']), doh:v2Pick_(row,['DOH']), tenure:v2Pick_(row,['MASA KERJA']),
    trainer:trainer, mentoringDate:date, status:(trainer || date) ? 'Assesment Done' : 'Not Assesment Available',
    shift:v2Pick_(row,['SHIFT']), phone:v2Pick_(row,['NOMER TELP','NOMOR TELP','NO TELP']),
    previous:v2Pick_(row,['MENTORING SEBELUMNYA']), unitEquipment:v2Pick_(row,['UNIT/EQUIPMENT','UNIT MENTORING','UNIT'])
  };
}

function listMentoringMaster(params) {
  assertAuthorizedUser_(); params=params||{};
  const allRows=readObjects_(GTCMS.V2_TABS.MENTORING_MASTER).map(mentoringDto_).filter(r=>r.nik);
  const unique=key=>Array.from(new Set(allRows.map(r=>String(r[key]||'').trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'id',{numeric:true,sensitivity:'base'}));
  const facets={departments:unique('department'),positions:unique('position'),trainers:unique('trainer'),shifts:unique('shift'),tenures:unique('tenure')};
  let rows=allRows;
  const q=String(params.search||'').trim().toLowerCase();
  if(q) rows=rows.filter(r=>[r.nik,r.name].join(' ').toLowerCase().includes(q));
  ['status','department','position','trainer','shift'].forEach(k=>{if(params[k])rows=rows.filter(r=>String(r[k]||'')===String(params[k]));});
  if(params.tenure) rows=rows.filter(r=>String(r.tenure||'')===String(params.tenure));
  if(params.startDate) rows=rows.filter(r=>r.mentoringDate&&r.mentoringDate>=params.startDate);
  if(params.endDate) rows=rows.filter(r=>r.mentoringDate&&r.mentoringDate<=params.endDate);
  const allowed=['nik','name','department','position','trainer','mentoringDate','tenure','status','shift'];
  rows=sortObjects_(rows,params.sortBy||'name',params.sortDir||'asc',allowed);
  const total=rows.length,page=Math.max(1,Number(params.page||1)),size=Math.min(100,Math.max(1,Number(params.pageSize||25))),offset=(page-1)*size;
  return {rows:rows.slice(offset,offset+size),total:total,page:page,pageSize:size,facets:facets};
}

function getMentoringDetail(nik) {
  assertAuthorizedUser_();
  const row=readObjects_(GTCMS.V2_TABS.MENTORING_MASTER).find(r=>String(v2Pick_(r,['NIK','NI KARYAWAN']))===String(nik));
  if(!row) throw new Error('Data karyawan tidak ditemukan pada Master Data Mentoring.');
  return mentoringDto_(row);
}

function mentoringGrade_(score) {
  const n=Number(score);
  if(!Number.isFinite(n)||n<0||n>100) throw new Error('Nilai observasi harus berada pada rentang 0–100.');
  return n>=90?'A':n>=80?'B':n>=70?'C':n>=60?'D':'E';
}

function saveMentoring(payload) {
  assertAuthorizedUser_(); payload=payload||{};
  const nik=String(payload.nik||'').trim(); if(!nik) throw new Error('Pilih karyawan terlebih dahulu.');
  const trainer=String(payload.trainer||'').trim(); if(!GTCMS.MENTORING_TRAINERS.includes(trainer)) throw new Error('Trainer tidak terdaftar.');
  const date=parseDateIso_(payload.date,'Tanggal Mentoring');
  const unitEquipment=String(payload.unitEquipment||'').trim();
  if(!unitEquipment) throw new Error('Unit/Equipment mentoring wajib dipilih atau diisi.');
  if(unitEquipment.length>80) throw new Error('Nama Unit/Equipment maksimal 80 karakter.');
  if(payload.observation1===undefined||payload.observation1===''||payload.observation2===undefined||payload.observation2==='') throw new Error('Observasi 1 dan Observasi 2 wajib diisi.');
  const obs1=asNumber_(payload.observation1), obs2=asNumber_(payload.observation2);
  if(!Number.isFinite(obs1)||!Number.isFinite(obs2)||obs1<0||obs1>100||obs2<0||obs2>100) throw new Error('Nilai Observasi 1 dan 2 harus berada pada rentang 0–100.');
  const score=(obs1+obs2)/2, grade=mentoringGrade_(score);
  return withScriptLock_(()=>{
    const info=getHeaderMap_(GTCMS.V2_TABS.MENTORING_MASTER);
    const nikCol=info.map[normalizeHeader_('NIK')]||info.map[normalizeHeader_('NI KARYAWAN')];
    const trainerCol=info.map[normalizeHeader_('TRAINER')], dateCol=info.map[normalizeHeader_('TANGGAL MENTORING')];
    if(!nikCol||!trainerCol||!dateCol) throw new Error('Header NIK, TRAINER, atau TANGGAL MENTORING tidak ditemukan.');
    const raw=info.sheet.getDataRange().getDisplayValues();
    const index=raw.slice(1).findIndex(row=>String(row[nikCol-1]).trim()===nik);
    if(index<0) throw new Error('NIK tidak ditemukan pada Master Data Mentoring.');
    const sourceRow=index+2;
    const sourceHeaders=raw[0].map(h=>String(h||'').trim());
    const source={}; sourceHeaders.forEach((h,i)=>{if(h)source[h]=raw[index+1][i]||'';});
    const name=v2Pick_(source,['NAMA']), position=v2Pick_(source,['JABATAN']);
    const recap=GTCMS.V2_TABS.MENTORING_RECAP;
    const recapNo=v2NextNo_(recap);
    const recapRow={NO:recapNo,'ID BADGE':nik,TANGGAL:date,PERUSAHAAN:'PT.GPE',NAMA:name,JABATAN:position,'OBSERVASI 1':obs1,'OBSERVASI 2':obs2,NILAI:score,GRADE:grade,INSTRUKTUR:trainer,'RECORD ID':newId_('MTR'),'CREATED AT':nowIso_(),'UNIT/EQUIPMENT':unitEquipment};
    let appendedRow=0;
    const oldTrainer=info.sheet.getRange(sourceRow,trainerCol).getValue();
    const oldDate=info.sheet.getRange(sourceRow,dateCol).getValue();
    try {
      appendObject_(recap,recapRow); appendedRow=getSheetOrThrow_(recap).getLastRow();
      // Hanya dua field sesuai keputusan produk yang boleh diperbarui pada Master Data Mentoring.
      info.sheet.getRange(sourceRow,trainerCol).setValue(trainer);
      info.sheet.getRange(sourceRow,dateCol).setValue(date);
    } catch(err) {
      try { if(appendedRow) getSheetOrThrow_(recap).deleteRow(appendedRow); } catch(rollbackErr) { console.error('Rollback recap mentoring gagal: '+rollbackErr.message); }
      try { info.sheet.getRange(sourceRow,trainerCol).setValue(oldTrainer); info.sheet.getRange(sourceRow,dateCol).setValue(oldDate); } catch(rollbackErr) {}
      throw err;
    }
    return {success:true,message:'Mentoring berhasil disimpan. Master Data diperbarui dan riwayat baru ditambahkan.',score:score,grade:grade};
  });
}

function getMentoringTargetSettings(year,month) {
  assertAuthorizedUser_();
  const y=Number(year||todayIso_().slice(0,4)), m=Number(month||todayIso_().slice(5,7));
  const weeks=v2WeeksOfMonth_(y,m), rows=readObjects_(GTCMS.V2_TABS.MENTORING_TARGET);
  const targets=rows.filter(r=>String(v2Pick_(r,['TAHUN']))===String(y)&&String(v2Pick_(r,['BULAN']))===String(m));
  const weekly=weeks.map(w=>{const r=targets.find(x=>String(v2Pick_(x,['PERIODE'])).toUpperCase()==='WEEKLY'&&v2DateIso_(v2Pick_(x,['WEEK START']))===w.start);return {...w,target:r?Number(v2Pick_(r,['TARGET'])||0):null};});
  const monthlyRow=targets.find(r=>String(v2Pick_(r,['PERIODE'])).toUpperCase()==='MONTHLY');
  return {year:y,month:m,weeks:weekly,monthlyTarget:monthlyRow?Number(v2Pick_(monthlyRow,['TARGET'])||0):null};
}

function saveMentoringTarget(payload) {
  assertAuthorizedUser_(); payload=payload||{};
  const period=String(payload.period||'').toUpperCase();
  if(!['WEEKLY','MONTHLY'].includes(period)) throw new Error('Periode target tidak valid.');
  const year=Number(payload.year), month=Number(payload.month), target=Number(payload.target);
  if(!Number.isInteger(year)||year<2000||year>2100||!Number.isInteger(month)||month<1||month>12) throw new Error('Tahun/Bulan target tidak valid.');
  if(!Number.isFinite(target)||target<0||!Number.isInteger(target)) throw new Error('Target harus berupa bilangan bulat minimal 0.');
  let weekStart='',weekEnd='';
  if(period==='WEEKLY') {
    weekStart=parseDateIso_(payload.weekStart,'Awal Week');
    if(new Date(weekStart+'T00:00:00Z').getUTCDay()!==1) throw new Error('Target weekly harus menggunakan awal minggu hari Senin.');
    const validWeeks=v2WeeksOfMonth_(year,month);
    if(!validWeeks.some(w=>w.start===weekStart)) throw new Error('Week yang dipilih tidak termasuk kalender bulan dan tahun tersebut.');
    weekEnd=addDaysIso_(weekStart,6);
  }
  return withScriptLock_(()=>{
    const rows=readObjects_(GTCMS.V2_TABS.MENTORING_TARGET);
    const existing=rows.find(r=>String(v2Pick_(r,['PERIODE'])).toUpperCase()===period&&String(v2Pick_(r,['TAHUN']))===String(year)&&String(v2Pick_(r,['BULAN']))===String(month)&&(period==='MONTHLY'||v2DateIso_(v2Pick_(r,['WEEK START']))===weekStart));
    const data={PERIODE:period,TAHUN:year,BULAN:month,'WEEK START':weekStart,'WEEK END':weekEnd,TARGET:target,'UPDATED AT':nowIso_(),'UPDATED BY':Session.getActiveUser().getEmail()||'Admin Trainer'};
    if(existing) {
      const rowNo=rows.indexOf(existing)+2; const info=getHeaderMap_(GTCMS.V2_TABS.MENTORING_TARGET);
      Object.keys(data).forEach(k=>{const c=info.map[normalizeHeader_(k)];if(c)info.sheet.getRange(rowNo,c).setValue(data[k]);});
    } else appendObject_(GTCMS.V2_TABS.MENTORING_TARGET,data);
    return {success:true,message:'Target mentoring berhasil diperbarui.'};
  });
}

function v2MentoringActivityRows_(period) {
  const masters=readObjects_(GTCMS.V2_TABS.MENTORING_MASTER).map(mentoringDto_).filter(r=>r.nik);
  const masterByNik={}; masters.forEach(r=>{masterByNik[r.nik]=r;});
  const recapRows=readObjects_(GTCMS.V2_TABS.MENTORING_RECAP);
  const activities=[], recapKeys={};
  recapRows.forEach((r,index)=>{
    const nik=String(v2Pick_(r,['ID BADGE','NIK'])||'').trim();
    const date=v2DateIso_(v2Pick_(r,['TANGGAL']));
    if(!date || date<period.start || date>period.end) return;
    const key=nik+'|'+date; recapKeys[key]=true;
    const master=masterByNik[nik]||{};
    activities.push({
      'NO':v2Pick_(r,['NO'])||index+1,'ID BADGE':nik,'TANGGAL':date,
      'PERUSAHAAN':v2Pick_(r,['PERUSAHAAN'])||'PT.GPE',
      'NAMA':v2Pick_(r,['NAMA'])||master.name||'—',
      'JABATAN':v2Pick_(r,['JABATAN'])||master.position||'—',
      'OBSERVASI 1':v2Pick_(r,['OBSERVASI 1']),'OBSERVASI 2':v2Pick_(r,['OBSERVASI 2']),
      'NILAI':v2Pick_(r,['NILAI']),'GRADE':v2Pick_(r,['GRADE']),
      'INSTRUKTUR':v2Pick_(r,['INSTRUKTUR'])||master.trainer||'—',
      'UNIT/EQUIPMENT':v2Pick_(r,['UNIT/EQUIPMENT','UNIT MENTORING','UNIT'])||'Belum Diisi',
      'SUMBER REKAP':'Rekap Mentoring'
    });
  });
  // Master yang sudah diisi manual tetap tampil pada Overview meskipun tab Rekap Mentoring belum berisi row-nya.
  masters.forEach((m,index)=>{
    const key=m.nik+'|'+m.mentoringDate;
    if(m.status!=='Assesment Done'||!m.mentoringDate||m.mentoringDate<period.start||m.mentoringDate>period.end||recapKeys[key]) return;
    activities.push({
      'NO':m.no||index+1,'ID BADGE':m.nik,'TANGGAL':m.mentoringDate,'PERUSAHAAN':'PT.GPE',
      'NAMA':m.name||'—','JABATAN':m.position||'—','OBSERVASI 1':'','OBSERVASI 2':'','NILAI':'','GRADE':'',
      'INSTRUKTUR':m.trainer||'—','UNIT/EQUIPMENT':m.unitEquipment||'Belum Diisi','SUMBER REKAP':'Master Data Mentoring'
    });
  });
  return activities.sort((a,b)=>String(b.TANGGAL).localeCompare(String(a.TANGGAL))||String(a.NAMA).localeCompare(String(b.NAMA),'id'));
}

function v2WeeksForPeriod_(period, year, month) {
  if (year && month) return v2WeeksOfMonth_(year,month);
  const start=period.start,end=period.end;
  const first=new Date(start+'T00:00:00Z');
  first.setUTCDate(first.getUTCDate()-((first.getUTCDay()+6)%7));
  const result=[];
  for(let i=0;i<12;i++){
    const a=new Date(first);a.setUTCDate(a.getUTCDate()+i*7);
    const b=new Date(a);b.setUTCDate(b.getUTCDate()+6);
    const aIso=Utilities.formatDate(a,'UTC','yyyy-MM-dd'),bIso=Utilities.formatDate(b,'UTC','yyyy-MM-dd');
    if(aIso>end)break;
    if(bIso<start)continue;
    result.push({week:result.length+1,start:aIso,end:bIso,label:'Week '+(result.length+1)+' · '+aIso+' – '+bIso});
  }
  return result;
}

function getMentoringOverview(params) {
  assertAuthorizedUser_(); params=params||{};
  const period=v2ParsePeriod_(params);
  const year=Number(params.year||period.start.slice(0,4));
  const month=Number(params.month||Number(period.start.slice(5,7)));
  const monthPeriod=v2ParsePeriod_({year:year,month:month,mode:'monthly'});
  const weeks=v2WeeksOfMonth_(year,month);
  // Rekap mingguan menggunakan kalender Senin–Minggu penuh, termasuk hari lintas bulan.
  // Contoh Desember 2026 dimulai Senin, 30 November 2026.
  const calendarPeriod={start:weeks[0]?weeks[0].start:monthPeriod.start,end:weeks.length?weeks[weeks.length-1].end:monthPeriod.end,label:monthPeriod.label};
  const masters=readObjects_(GTCMS.V2_TABS.MENTORING_MASTER).map(mentoringDto_).filter(r=>r.nik);
  const monthActivities=v2MentoringActivityRows_(calendarPeriod);
  const activities=(params.mode==='weekly'||params.mode==='custom')
    ? monthActivities.filter(r=>r.TANGGAL>=period.start&&r.TANGGAL<=period.end)
    : monthActivities;
  const assessed=masters.filter(r=>r.status==='Assesment Done').length;
  const scoreValues=activities.map(r=>Number(r.NILAI)).filter(n=>Number.isFinite(n)&&n>=0&&n<=100);
  const scoreAverage=scoreValues.length?Math.round(scoreValues.reduce((a,b)=>a+b,0)/scoreValues.length*100)/100:0;
  const byDepartment={},byUnit={},byGrade={},byInstructor={};
  const unitPeople={}, departmentPeople={};
  activities.forEach(r=>{
    const master=masters.find(m=>m.nik===String(r['ID BADGE']))||{};
    const dept=master.department||'Belum Diisi',unit=r['UNIT/EQUIPMENT']||'Belum Diisi';
    const nik=String(r['ID BADGE']||'').trim()||('NO-NIK-'+String(r.NO));
    if(!departmentPeople[dept])departmentPeople[dept]=new Set();departmentPeople[dept].add(nik);
    if(!unitPeople[unit])unitPeople[unit]=new Set();unitPeople[unit].add(nik);
    if(r.GRADE)byGrade[r.GRADE]=(byGrade[r.GRADE]||0)+1;
    const instr=r.INSTRUKTUR||'Belum Diisi';byInstructor[instr]=(byInstructor[instr]||0)+1;
  });
  Object.keys(departmentPeople).forEach(k=>byDepartment[k]=departmentPeople[k].size);
  Object.keys(unitPeople).forEach(k=>byUnit[k]=unitPeople[k].size);
  const undatedMasterRecords=masters.filter(m=>m.status==='Assesment Done'&&!m.mentoringDate).map((m,index)=>({
    'NO':m.no||index+1,'ID BADGE':m.nik,'TANGGAL':'','PERUSAHAAN':'PT.GPE','NAMA':m.name||'—','JABATAN':m.position||'—',
    'OBSERVASI 1':'','OBSERVASI 2':'','NILAI':'','GRADE':'','INSTRUKTUR':m.trainer||'—',
    'UNIT/EQUIPMENT':m.unitEquipment||'Belum Diisi','SUMBER REKAP':'Master Data Mentoring','CATATAN':'Tanggal Mentoring belum diisi'
  }));
  const targetRows=readObjects_(GTCMS.V2_TABS.MENTORING_TARGET);
  const weeklySummary=weeks.map(w=>{
    const weekRows=monthActivities.filter(r=>r.TANGGAL>=w.start&&r.TANGGAL<=w.end);
    const targetRow=targetRows.find(r=>String(v2Pick_(r,['PERIODE'])).toUpperCase()==='WEEKLY'&&Number(v2Pick_(r,['TAHUN']))===year&&Number(v2Pick_(r,['BULAN']))===month&&v2DateIso_(v2Pick_(r,['WEEK START']))===w.start);
    const weekPeople=new Set(weekRows.map(r=>String(r['ID BADGE']||'').trim()).filter(Boolean));
    const unitPeople={};weekRows.forEach(r=>{const u=r['UNIT/EQUIPMENT']||'Belum Diisi';if(!unitPeople[u])unitPeople[u]=new Set();const nik=String(r['ID BADGE']||'').trim()||('NO-NIK-'+String(r.NO));unitPeople[u].add(nik);});
    const unitCounts={};Object.keys(unitPeople).forEach(k=>unitCounts[k]=unitPeople[k].size);
    return {...w,total:weekPeople.size,target:targetRow?Number(v2Pick_(targetRow,['TARGET'])||0):null,units:unitCounts,records:weekRows};
  });
  const monthlyRow=targetRows.find(r=>String(v2Pick_(r,['PERIODE'])).toUpperCase()==='MONTHLY'&&Number(v2Pick_(r,['TAHUN']))===year&&Number(v2Pick_(r,['BULAN']))===month);
  const selectedWeekStart=params.weekStart||period.start;
  const selectedWeek=weeklySummary.find(w=>w.start===selectedWeekStart)||weeklySummary.find(w=>period.start>=w.start&&period.start<=w.end)||null;
  const trendDaily=v2DateBuckets_(activities,'TANGGAL','daily');
  const trendWeekly={};weeklySummary.forEach(w=>trendWeekly[w.start]=w.total);
  const trendMonthly=v2DateBuckets_(activities,'TANGGAL','monthly');
  const weeklyChart={};weeklySummary.forEach(w=>weeklyChart['Week '+w.week]=w.total);
  return {
    period:period,monthPeriod:monthPeriod,totalMaster:masters.length,assessed:assessed,pending:masters.length-assessed,
    activities:new Set(activities.map(r=>String(r['ID BADGE']||'').trim()).filter(Boolean)).size,activityRecords:activities.length,monthActivities:new Set(monthActivities.map(r=>String(r['ID BADGE']||'').trim()).filter(Boolean)).size,monthActivityRecords:monthActivities.length,averageScore:scoreAverage,byDepartment:byDepartment,byUnit:byUnit,byGrade:byGrade,byInstructor:byInstructor,
    trendDaily:trendDaily,trendWeekly:trendWeekly,trendMonthly:trendMonthly,weeklyChart:weeklyChart,
    weeklySummary:weeklySummary,selectedWeek:selectedWeek,monthlyTarget:monthlyRow?Number(v2Pick_(monthlyRow,['TARGET'])||0):null,
    recaps:activities.slice(0,500),undatedMasterRecords:undatedMasterRecords.slice(0,500)
  };
}

/* ------------------------------- Induction -------------------------------- */
function v2FindDuplicates_(sheetName,nikField,dateField) {
  const seen={};
  readObjects_(sheetName).forEach(r=>{const key=String(v2Pick_(r,[nikField])).trim()+'|'+v2DateIso_(v2Pick_(r,[dateField]));if(key!=='|')seen[key]=true;});
  return seen;
}

function saveInductionManual(payload) {
  assertAuthorizedUser_(); payload=payload||{};
  const date=parseDateIso_(payload.date,'Tanggal Induksi');
  const trainer=String(payload.trainer||'').trim();
  if(!GTCMS.MENTORING_TRAINERS.includes(trainer)) throw new Error('Trainer Induksi tidak valid.');
  const entries=Array.isArray(payload.entries)?payload.entries:[];
  if(!entries.length) throw new Error('Tambahkan minimal satu peserta Induksi.');
  return withScriptLock_(()=>{
    const tab=GTCMS.V2_TABS.INDUCTION, existing=v2FindDuplicates_(tab,'NIK','TANGGAL INDUKSI');
    const inBatch={}, valid=[], rejected=[];
    entries.forEach(item=>{
      const nik=String(item.nik||'').trim();
      if(!nik){rejected.push({nik:'',reason:'NIK belum dipilih.'});return;}
      const key=nik+'|'+date;
      if(existing[key]||inBatch[key]){rejected.push({nik:nik,reason:'Duplikat NIK dan Tanggal Induksi.'});return;}
      const emp=v2GetEmployeeByNik_(nik);
      if(!emp){rejected.push({nik:nik,reason:'NIK tidak ditemukan pada MP PT.GPE.'});return;}
      inBatch[key]=true;
      valid.push({NO:v2NextNo_(tab)+valid.length,NIK:emp.NIK,NAMA:emp['Nama Karyawan'],DEPARTEMEN:emp.Departemen,JABATAN:emp['Jabatan Akhir'],TRAINER:trainer,'TANGGAL INDUKSI':date,'PLAN INDUKSI BERIKUTNYA':addDaysIso_(date,100),'METODE INPUT':'Manual','CREATED AT':nowIso_()});
    });
    if(valid.length) appendObjects_(tab,valid);
    return {success:true,saved:valid.length,rejected:rejected.length,details:rejected,message:valid.length+' data Induksi berhasil disimpan'+(rejected.length?'; '+rejected.length+' data dilewati karena validasi/duplikasi.':'.')};
  });
}

function listInductionRecords(params) {
  assertAuthorizedUser_(); params=params||{};
  const allRows=readObjects_(GTCMS.V2_TABS.INDUCTION).map(r=>({...r,'TANGGAL INDUKSI':v2DateIso_(v2Pick_(r,['TANGGAL INDUKSI'])),'PLAN INDUKSI BERIKUTNYA':v2DateIso_(v2Pick_(r,['PLAN INDUKSI BERIKUTNYA']))}));
  const facet=k=>Array.from(new Set(allRows.map(r=>String(v2Pick_(r,[k])||'')).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'id',{sensitivity:'base'}));
  let rows=allRows;
  const q=String(params.search||'').toLowerCase().trim();
  if(q) rows=rows.filter(r=>[v2Pick_(r,['NIK']),v2Pick_(r,['NAMA']),v2Pick_(r,['DEPARTEMEN']),v2Pick_(r,['JABATAN']),v2Pick_(r,['TRAINER'])].join(' ').toLowerCase().includes(q));
  ['trainer','department','position','method','bankCode','assessmentStatus'].forEach(k=>{if(params[k]){const field={trainer:'TRAINER',department:'DEPARTEMEN',position:'JABATAN',method:'METODE INPUT',bankCode:'BANK CODE',assessmentStatus:'STATUS ASSESSMENT'}[k];rows=rows.filter(r=>String(v2Pick_(r,[field]))===String(params[k]));}});
  if(params.startDate) rows=rows.filter(r=>r['TANGGAL INDUKSI']&&r['TANGGAL INDUKSI']>=params.startDate);
  if(params.endDate) rows=rows.filter(r=>r['TANGGAL INDUKSI']&&r['TANGGAL INDUKSI']<=params.endDate);
  const total=rows.length; rows=sortObjects_(rows,params.sortBy||'TANGGAL INDUKSI',params.sortDir||'desc',['NIK','NAMA','DEPARTEMEN','JABATAN','TRAINER','TANGGAL INDUKSI','PLAN INDUKSI BERIKUTNYA','NILAI ASSESSMENT','BANK CODE','STATUS ASSESSMENT']);
  const allowedPageSizes=[5,10,25,50,100];
  const requestedSize=Number(params.pageSize||10);
  const size=allowedPageSizes.includes(requestedSize)?requestedSize:10;
  const totalPages=Math.max(1,Math.ceil(total/size));
  const page=Math.min(totalPages,Math.max(1,Math.floor(Number(params.page||1)||1)));
  const start=(page-1)*size;
  return {rows:rows.slice(start,start+size),total:total,page:page,pageSize:size,totalPages:totalPages,facets:{departments:facet('DEPARTEMEN'),positions:facet('JABATAN'),trainers:facet('TRAINER'),methods:facet('METODE INPUT'),bankCodes:facet('BANK CODE'),assessmentStatuses:facet('STATUS ASSESSMENT')}};
}

function inductionScoreNumber_(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const number = Number(String(value).replace(',', '.'));
  return Number.isFinite(number) ? number : null;
}

function inductionSummary_(rows) {
  const source = Array.isArray(rows) ? rows : [];
  const assessments = source.filter(r => String(v2Pick_(r,['ASSESSMENT ID']) || '').trim());
  const manualRecords = source.filter(r => String(v2Pick_(r,['METODE INPUT']) || '').trim().toLowerCase() === 'manual');
  const scores = assessments.map(r => inductionScoreNumber_(v2Pick_(r,['NILAI ASSESSMENT']))).filter(n => n !== null);
  return {
    total: source.length,
    assessmentCount: assessments.length,
    manualCount: manualRecords.length,
    scoredAssessmentCount: scores.length,
    averageAssessmentScore: scores.length ? Math.round(scores.reduce((a,b)=>a+b,0)/scores.length*100)/100 : 0,
    byQuestionBank: v2CountBy_(assessments,'NAMA BANK SOAL'),
    byAssessmentStatus: v2CountBy_(assessments,'STATUS ASSESSMENT'),
    byTrainer: v2CountBy_(source,'TRAINER'),
    byDepartment: v2CountBy_(source,'DEPARTEMEN'),
    byPosition: v2CountBy_(source,'JABATAN'),
    byMethod: v2CountBy_(source,'METODE INPUT'),
    daily: v2DateBuckets_(source,'TANGGAL INDUKSI','daily'),
    weekly: v2DateBuckets_(source,'TANGGAL INDUKSI','weekly'),
    monthly: v2DateBuckets_(source,'TANGGAL INDUKSI','monthly')
  };
}

function getInductionOverview(params) {
  assertAuthorizedUser_(); params = params || {};
  const period = v2ParsePeriod_(params);
  const allRows = readObjects_(GTCMS.V2_TABS.INDUCTION).map(r => ({
    ...r,
    'TANGGAL INDUKSI': v2DateIso_(v2Pick_(r,['TANGGAL INDUKSI'])),
    'PLAN INDUKSI BERIKUTNYA': v2DateIso_(v2Pick_(r,['PLAN INDUKSI BERIKUTNYA']))
  }));
  const rows = v2FilterDate_(allRows,'TANGGAL INDUKSI',period);
  const selected = inductionSummary_(rows);
  const allTime = inductionSummary_(allRows);
  const today = todayIso_();
  const upcoming = allRows.filter(r => r['PLAN INDUKSI BERIKUTNYA'] && r['PLAN INDUKSI BERIKUTNYA'] >= today).length;
  const recentRecords = allRows.slice().sort((a,b) => String(b['TANGGAL INDUKSI'] || '').localeCompare(String(a['TANGGAL INDUKSI'] || ''))).slice(0,8).map(r => ({
    NIK: v2Pick_(r,['NIK']),
    NAMA: v2Pick_(r,['NAMA']),
    DEPARTEMEN: v2Pick_(r,['DEPARTEMEN']),
    JABATAN: v2Pick_(r,['JABATAN']),
    TRAINER: v2Pick_(r,['TRAINER']),
    'TANGGAL INDUKSI': r['TANGGAL INDUKSI'],
    'NILAI ASSESSMENT': v2Pick_(r,['NILAI ASSESSMENT']),
    'METODE INPUT': v2Pick_(r,['METODE INPUT']),
    'NAMA BANK SOAL': v2Pick_(r,['NAMA BANK SOAL'])
  }));
  return {
    period: period,
    total: selected.total,
    assessmentCount: selected.assessmentCount,
    manualCount: selected.manualCount,
    averageAssessmentScore: selected.averageAssessmentScore,
    assessmentScoredCount: selected.scoredAssessmentCount,
    byQuestionBank: selected.byQuestionBank,
    byAssessmentStatus: selected.byAssessmentStatus,
    byTrainer: selected.byTrainer,
    byDepartment: selected.byDepartment,
    byPosition: selected.byPosition,
    byMethod: selected.byMethod,
    daily: selected.daily,
    weekly: selected.weekly,
    monthly: selected.monthly,
    upcoming: upcoming,
    allTimeTotal: allTime.total,
    allTimeAssessmentCount: allTime.assessmentCount,
    allTimeManualCount: allTime.manualCount,
    allTimeAverageAssessmentScore: allTime.averageAssessmentScore,
    allTimeAssessmentScoredCount: allTime.scoredAssessmentCount,
    allTimeByMethod: allTime.byMethod,
    allTimeByQuestionBank: allTime.byQuestionBank,
    recentRecords: recentRecords
  };
}

function getInductionCertificateAsset_(fileId, assetLabel) {
  try {
    if (!fileId) throw new Error('ID file belum dikonfigurasi.');
    const file = DriveApp.getFileById(fileId);
    const blob = file.getBlob();
    const bytes = blob.getBytes();
    if (!bytes || !bytes.length) throw new Error('File gambar kosong.');
    if (bytes.length > 8 * 1024 * 1024) throw new Error('Ukuran file gambar melebihi 8 MB.');
    const mime = String(blob.getContentType() || file.getMimeType() || 'image/png').toLowerCase();
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(mime)) throw new Error('Format gambar harus PNG, JPG, JPEG, atau WEBP.');
    return { dataUri:'data:'+mime+';base64,'+Utilities.base64Encode(bytes), mimeType:mime, available:true };
  } catch (err) {
    console.warn('Aset sertifikat '+assetLabel+' tidak dapat dimuat: '+(err.message || err));
    return { dataUri:'', mimeType:'', available:false, error:'File '+assetLabel+' belum dapat diakses. Pastikan akun deployment memiliki izin baca.' };
  }
}

/** Returns a normalized induction certificate payload by exact employee/date key. */
function getInductionCertificatePreview(nik, inductionDate) {
  assertAuthorizedUser_();
  const employeeNik = String(nik || '').trim();
  if (!employeeNik) throw new Error('NIK karyawan tidak tersedia.');
  const date = parseDateIso_(inductionDate,'Tanggal Induksi');
  const rows = readObjects_(GTCMS.V2_TABS.INDUCTION);
  const row = rows.find(r => String(v2Pick_(r,['NIK']) || '').trim() === employeeNik && v2DateIso_(v2Pick_(r,['TANGGAL INDUKSI'])) === date);
  if (!row) throw new Error('Record Induksi untuk NIK dan tanggal tersebut tidak ditemukan. Muat ulang Master List lalu coba kembali.');
  const recordName = String(v2Pick_(row,['NAMA']) || '').trim();
  const recordPosition = String(v2Pick_(row,['JABATAN']) || '').trim();
  const recordDepartment = String(v2Pick_(row,['DEPARTEMEN']) || '').trim();
  let employee = {};
  // MP PT.GPE hanya dibaca jika detail pada record Induksi belum lengkap.
  // Dengan begitu, preview tetap dapat dibuat dari record Induksi yang valid
  // meskipun sumber master sedang tidak dapat diakses.
  if (!recordName || !recordPosition || !recordDepartment) {
    try { employee = v2GetEmployeeByNik_(employeeNik) || {}; }
    catch (lookupError) { console.warn('Master Data karyawan tidak dapat dibaca untuk sertifikat '+employeeNik+': '+(lookupError.message||lookupError)); }
  }
  const name = recordName || String(employee['Nama Karyawan'] || '').trim();
  const position = recordPosition || String(employee['Jabatan Akhir'] || '').trim();
  const department = recordDepartment || String(employee.Departemen || '').trim();
  if (!name) throw new Error('Nama karyawan tidak ditemukan pada record Induksi maupun Master Data Karyawan.');
  if (!position) throw new Error('Jabatan karyawan tidak ditemukan pada record Induksi maupun Master Data Karyawan.');
  const rawScore = v2Pick_(row,['NILAI ASSESSMENT']);
  const score = inductionScoreNumber_(rawScore);
  const method = String(v2Pick_(row,['METODE INPUT']) || 'Self Assessment').trim();
  const scoreDisplay = score !== null ? score.toFixed(2)+' / 100' : (method.toLowerCase() === 'manual' ? 'Tidak dinilai (Input Manual)' : 'Belum ada nilai assessment');
  const dateParts=date.split('-').map(Number);
  const monthNames=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const dateLabel = dateParts[2]+' '+monthNames[dateParts[1]-1]+' '+dateParts[0];
  const bank = String(v2Pick_(row,['NAMA BANK SOAL']) || '').trim();
  const trainer = String(v2Pick_(row,['TRAINER']) || '').trim();
  const certificateAssets = {
    gpe: getInductionCertificateAsset_(GTCMS.LOGO_GPE_SELF_ID,'Logo GPE'),
    tc: getInductionCertificateAsset_(GTCMS.LOGO_TC_SELF_ID,'Logo Training Center'),
    signature: getInductionCertificateAsset_(GTCMS.INDUCTION_CERT_SIGNATURE_FILE_ID,'Tanda tangan Regen Tolanda')
  };
  return {
    nik: employeeNik,
    name: name,
    position: position,
    department: department,
    trainer: trainer,
    inductionDate: date,
    inductionDateLabel: dateLabel,
    score: score,
    scoreDisplay: scoreDisplay,
    scoreNumeric: score !== null,
    inputMethod: method,
    assessmentStatus: String(v2Pick_(row,['STATUS ASSESSMENT']) || '').trim(),
    questionBank: bank,
    totalQuestions: v2Pick_(row,['JUMLAH SOAL']),
    correctAnswers: v2Pick_(row,['JAWAB BENAR']),
    certificateAssets: certificateAssets,
    signerName: 'Regen Tolanda',
    signerTitle: 'Pjs Superintendent TC-GPE'
  };
}

/* ------------------------------- Simulator -------------------------------- */
function saveSimulatorManual(payload) {
  assertAuthorizedUser_(); payload=payload||{};
  const date=parseDateIso_(payload.date,'Tanggal Simulator');
  const entries=Array.isArray(payload.entries)?payload.entries:[];
  if(!entries.length) throw new Error('Tambahkan minimal satu peserta Simulator.');
  return withScriptLock_(()=>{
    const tab=GTCMS.V2_TABS.SIMULATOR, existing=v2FindDuplicates_(tab,'NIK','TANGGAL SIMULATOR');
    const inBatch={}, valid=[], rejected=[];
    entries.forEach(item=>{
      const nik=String(item.nik||'').trim(); if(!nik){rejected.push({nik:'',reason:'NIK belum dipilih.'});return;}
      const key=nik+'|'+date; if(existing[key]||inBatch[key]){rejected.push({nik:nik,reason:'Duplikat NIK dan Tanggal Simulator.'});return;}
      const emp=v2GetEmployeeByNik_(nik); if(!emp){rejected.push({nik:nik,reason:'NIK tidak ditemukan pada MP PT.GPE.'});return;}
      inBatch[key]=true;
      valid.push({NO:v2NextNo_(tab)+valid.length,NIK:emp.NIK,NAMA:emp['Nama Karyawan'],DEPARTEMEN:emp.Departemen,JABATAN:emp['Jabatan Akhir'],DOH:emp.DOH,'MASA KERJA':emp['Masa Kerja'],'TANGGAL SIMULATOR':date,'PLAN BERIKUTNYA':addDaysIso_(date,120),STATUS:v2EmployeeStatus_(emp),'FOTO SIMULATOR':'','METODE INPUT':'Manual','CREATED AT':nowIso_()});
    });
    if(valid.length) appendObjects_(tab,valid);
    return {success:true,saved:valid.length,rejected:rejected.length,details:rejected,message:valid.length+' data Simulator berhasil disimpan'+(rejected.length?'; '+rejected.length+' data dilewati.':'.')};
  });
}

function listSimulatorRecords(params) {
  assertAuthorizedUser_(); params=params||{};
  const allRows=readObjects_(GTCMS.V2_TABS.SIMULATOR).map(r=>({...r,'TANGGAL SIMULATOR':v2DateIso_(v2Pick_(r,['TANGGAL SIMULATOR'])),'PLAN BERIKUTNYA':v2DateIso_(v2Pick_(r,['PLAN BERIKUTNYA']))}));
  const facet=k=>Array.from(new Set(allRows.map(r=>String(v2Pick_(r,[k])||'')).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'id',{sensitivity:'base'}));
  let rows=allRows;
  const q=String(params.search||'').toLowerCase().trim();
  if(q) rows=rows.filter(r=>[v2Pick_(r,['NIK']),v2Pick_(r,['NAMA']),v2Pick_(r,['DEPARTEMEN']),v2Pick_(r,['JABATAN'])].join(' ').toLowerCase().includes(q));
  if(params.status) rows=rows.filter(r=>String(v2Pick_(r,['STATUS']))===String(params.status));
  if(params.department) rows=rows.filter(r=>String(v2Pick_(r,['DEPARTEMEN']))===String(params.department));
  if(params.position) rows=rows.filter(r=>String(v2Pick_(r,['JABATAN']))===String(params.position));
  if(params.method) rows=rows.filter(r=>String(v2Pick_(r,['METODE INPUT']))===String(params.method));
  if(params.startDate) rows=rows.filter(r=>r['TANGGAL SIMULATOR']&&r['TANGGAL SIMULATOR']>=params.startDate);
  if(params.endDate) rows=rows.filter(r=>r['TANGGAL SIMULATOR']&&r['TANGGAL SIMULATOR']<=params.endDate);
  const total=rows.length; rows=sortObjects_(rows,params.sortBy||'TANGGAL SIMULATOR',params.sortDir||'desc',['NIK','NAMA','DEPARTEMEN','JABATAN','TANGGAL SIMULATOR','PLAN BERIKUTNYA','STATUS']);
  const page=Math.max(1,Number(params.page||1)),size=Math.min(100,Math.max(1,Number(params.pageSize||25))),start=(page-1)*size;
  return {rows:rows.slice(start,start+size),total:total,page:page,pageSize:size,facets:{departments:facet('DEPARTEMEN'),positions:facet('JABATAN'),methods:facet('METODE INPUT'),statuses:facet('STATUS')}};
}

function getSimulatorOverview(params) {
  assertAuthorizedUser_(); params=params||{};
  const period=v2ParsePeriod_(params), rows=v2FilterDate_(readObjects_(GTCMS.V2_TABS.SIMULATOR),'TANGGAL SIMULATOR',period);
  return {period:period,total:rows.length,active:rows.filter(r=>String(v2Pick_(r,['STATUS'])).toUpperCase()==='AKTIF').length,inactive:rows.filter(r=>String(v2Pick_(r,['STATUS'])).toUpperCase()==='NON AKTIF').length,byDepartment:v2CountBy_(rows,'DEPARTEMEN'),byPosition:v2CountBy_(rows,'JABATAN'),byMethod:v2CountBy_(rows,'METODE INPUT'),daily:v2DateBuckets_(rows,'TANGGAL SIMULATOR','daily'),weekly:v2DateBuckets_(rows,'TANGGAL SIMULATOR','weekly'),monthly:v2DateBuckets_(rows,'TANGGAL SIMULATOR','monthly'),upcoming:rows.filter(r=>v2DateIso_(v2Pick_(r,['PLAN BERIKUTNYA']))>=todayIso_()).length};
}

/* -------------------------- Self Absensi links ----------------------------- */
function v2HashToken_(token) {
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(token||''));
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/,'');
}

function v2SelfTokenProperty_(type) { return 'GTCMS_SELF_TOKEN_'+String(type||'').toUpperCase(); }

function v2SelfAbsenceWebAppUrl_() {
  const configured=String(PropertiesService.getScriptProperties().getProperty(GTCMS.SELF_ABSENCE_WEBAPP_URL_PROPERTY)||'').trim();
  if(!configured) throw new Error('Self Absensi belum dikonfigurasi. Isi GTCMS_SELF_ABSENCE_WEBAPP_URL dengan URL deployment khusus /exec.');
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/i.test(configured)) throw new Error('GTCMS_SELF_ABSENCE_WEBAPP_URL harus berisi URL Web App Google Apps Script yang berakhiran /exec.');
  return configured.replace(/\/+$/,'');
}

function v2SelfAbsenceShortBaseUrl_() {
  const configured=String(PropertiesService.getScriptProperties().getProperty(GTCMS.SELF_ABSENCE_SHORT_BASE_URL_PROPERTY)||'').trim();
  if(!configured) return '';
  if(!/^https:\/\/[a-z0-9.-]+(?::\d+)?\/?$/i.test(configured)) throw new Error('GTCMS_SELF_ABSENCE_SHORT_BASE_URL harus berupa domain HTTPS tanpa path. Contoh: https://absen.domain-perusahaan.co.id');
  return configured.replace(/\/+$/,'');
}

function v2ConfiguredFrontendUrl_() {
  const value=String(PropertiesService.getScriptProperties().getProperty(GTCMS.FRONTEND_URL_PROPERTY)||'').trim();
  return value?gtcmsFrontendUrl_():'';
}

function v2BuildSelfAttendanceUrl_(type,shortCode) {
  const customBase=v2SelfAbsenceShortBaseUrl_();
  if(customBase) return customBase+'/'+encodeURIComponent(shortCode);
  const frontendBase=v2ConfiguredFrontendUrl_();
  if(frontendBase) return frontendBase+'/self.html?self='+(String(type||'').toUpperCase()==='INDUKSI'?'induksi':'simulator')+'&r='+encodeURIComponent(shortCode);
  return v2SelfAbsenceWebAppUrl_()+'?r='+encodeURIComponent(shortCode);
}

function v2GenerateShortCode_() {
  const existing=new Set(readObjects_(GTCMS.V2_TABS.SELF_LINKS).map(r=>String(v2Pick_(r,['SHORT CODE'])||'').toLowerCase()).filter(Boolean));
  for(let i=0;i<12;i++) {
    const code=Utilities.getUuid().replace(/-/g,'').slice(0,16).toLowerCase();
    if(!existing.has(code)) return code;
  }
  throw new Error('Kode tautan singkat gagal dibuat. Silakan coba kembali.');
}

/** Resolve short route (?r=CODE) to an active, type-specific Self Absensi token. */
function resolveSelfAttendanceShortCode_(shortCode) {
  const code=String(shortCode||'').trim().toLowerCase();
  if(!/^[a-f0-9]{16}$/.test(code)) return null;
  const row=readObjects_(GTCMS.V2_TABS.SELF_LINKS).find(r=>String(v2Pick_(r,['SHORT CODE'])||'').toLowerCase()===code&&String(v2Pick_(r,['ACTIVE'])).toLowerCase()==='true');
  if(!row) return null;
  const type=String(v2Pick_(row,['TYPE'])||'').toUpperCase();
  if(!GTCMS.SELF_LINK_TYPES.includes(type)) return null;
  const token=String(PropertiesService.getScriptProperties().getProperty(v2SelfTokenProperty_(type))||'');
  if(!token||v2HashToken_(token)!==String(v2Pick_(row,['TOKEN HASH'])||'')) return null;
  return {type:type.toLowerCase(),token:token};
}

/** Public short-link resolver used by the static GitHub Pages Self Absensi page. */
function resolveSelfAttendanceRoute(shortCode) {
  return resolveSelfAttendanceShortCode_(shortCode);
}

function v2ValidateSelfToken_(token,type) {
  const t=String(type||'').toUpperCase();
  if(!GTCMS.SELF_LINK_TYPES.includes(t)||!token) throw new Error('Tautan Self Absensi tidak valid.');
  const hash=v2HashToken_(token);
  const active=readObjects_(GTCMS.V2_TABS.SELF_LINKS).some(r=>String(v2Pick_(r,['TYPE'])).toUpperCase()===t&&String(v2Pick_(r,['TOKEN HASH']))===hash&&String(v2Pick_(r,['ACTIVE'])).toLowerCase()==='true');
  if(!active) throw new Error('Tautan Self Absensi sudah tidak berlaku. Hubungi Admin Trainer untuk mendapatkan tautan terbaru.');
  return t;
}

function generateSelfAttendanceLink(type) {
  assertAuthorizedUser_();
  const t=String(type||'').toUpperCase(); if(!GTCMS.SELF_LINK_TYPES.includes(t)) throw new Error('Jenis Self Absensi tidak valid.');
  if(!v2ConfiguredFrontendUrl_()) v2SelfAbsenceWebAppUrl_(); // link lama tetap mendukung deployment Self Absensi khusus
  v2SelfAbsenceShortBaseUrl_(); // validasi domain custom bila digunakan
  return withScriptLock_(()=>{
    const tab=GTCMS.V2_TABS.SELF_LINKS, info=getHeaderMap_(tab), sheet=info.sheet, now=nowIso_();
    const typeCol=info.map[normalizeHeader_('TYPE')], hashCol=info.map[normalizeHeader_('TOKEN HASH')];
    const shortCodeCol=info.map[normalizeHeader_('SHORT CODE')];
    const activeCol=info.map[normalizeHeader_('ACTIVE')], revokedCol=info.map[normalizeHeader_('REVOKED AT')];
    if(!typeCol||!hashCol||!shortCodeCol||!activeCol||!revokedCol) throw new Error('Kolom SHORT CODE belum tersedia. Jalankan setupDatabase() terlebih dahulu.');
    const values=sheet.getDataRange().getDisplayValues();
    const oldRows=[];
    for(let i=1;i<values.length;i++) if(String(values[i][typeCol-1]).toUpperCase()===t&&String(values[i][activeCol-1]).toLowerCase()==='true') oldRows.push({row:i+1,active:values[i][activeCol-1],revoked:values[i][revokedCol-1]});
    const token=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');
    const shortCode=v2GenerateShortCode_();
    const oldProperty=PropertiesService.getScriptProperties().getProperty(v2SelfTokenProperty_(t));
    const recordId=newId_('LNK');
    let newRow=0;
    try {
      appendObject_(tab,{'RECORD ID':recordId,TYPE:t,'TOKEN HASH':v2HashToken_(token),'SHORT CODE':shortCode,ACTIVE:true,'CREATED AT':now,'REVOKED AT':'','CREATED BY':Session.getActiveUser().getEmail()||'Admin Trainer'});
      newRow=sheet.getLastRow();
      // Link baru sudah tersimpan sebelum link lama dicabut; rollback bila salah satu langkah berikut gagal.
      oldRows.forEach(x=>{sheet.getRange(x.row,activeCol).setValue(false);sheet.getRange(x.row,revokedCol).setValue(now);});
      PropertiesService.getScriptProperties().setProperty(v2SelfTokenProperty_(t),token);
    } catch(err) {
      try { if(newRow>0) sheet.deleteRow(newRow); } catch(rollbackErr) { console.error('Rollback link baru gagal: '+rollbackErr.message); }
      oldRows.forEach(x=>{try{sheet.getRange(x.row,activeCol).setValue(x.active);sheet.getRange(x.row,revokedCol).setValue(x.revoked);}catch(rollbackErr){console.error('Rollback link lama gagal: '+rollbackErr.message);}});
      try { if(oldProperty) PropertiesService.getScriptProperties().setProperty(v2SelfTokenProperty_(t),oldProperty); else PropertiesService.getScriptProperties().deleteProperty(v2SelfTokenProperty_(t)); } catch(rollbackErr) {}
      throw err;
    }
    const url=v2BuildSelfAttendanceUrl_(t,shortCode);
    return {success:true,type:t,url:url,shortCode:shortCode,createdAt:now,message:'Tautan singkat berhasil dibuat. Semua tautan lama untuk modul ini otomatis dicabut.'};
  });
}
function getSelfAttendanceLinks() {
  assertAuthorizedUser_();
  const props=PropertiesService.getScriptProperties();
  const separateDeploymentConfigured=!!String(props.getProperty(GTCMS.SELF_ABSENCE_WEBAPP_URL_PROPERTY)||'').trim();
  const shortDomainConfigured=!!String(props.getProperty(GTCMS.SELF_ABSENCE_SHORT_BASE_URL_PROPERTY)||'').trim();
  const frontendBase=v2ConfiguredFrontendUrl_();
  const baseUrl=frontendBase||(separateDeploymentConfigured?v2SelfAbsenceWebAppUrl_():'');
  const shortBase=v2SelfAbsenceShortBaseUrl_();
  return GTCMS.SELF_LINK_TYPES.map(type=>{
    const token=props.getProperty(v2SelfTokenProperty_(type));
    if(!token)return {type:type,active:false,url:'',separateDeploymentConfigured:separateDeploymentConfigured,frontendConfigured:!!frontendBase,shortDomainConfigured:shortDomainConfigured};
    const hash=v2HashToken_(token);
    const row=readObjects_(GTCMS.V2_TABS.SELF_LINKS).find(r=>String(v2Pick_(r,['TYPE'])).toUpperCase()===type&&String(v2Pick_(r,['TOKEN HASH']))===hash&&String(v2Pick_(r,['ACTIVE'])).toLowerCase()==='true');
    let url='';
    if(row) {
      const code=String(v2Pick_(row,['SHORT CODE'])||'');
      if(code) url=shortBase?shortBase+'/'+encodeURIComponent(code):(frontendBase?v2BuildSelfAttendanceUrl_(type,code):(baseUrl?baseUrl+'?r='+encodeURIComponent(code):''));
      else if(baseUrl) url=frontendBase?baseUrl+'/self.html?self='+(type==='INDUKSI'?'induksi':'simulator')+'&token='+encodeURIComponent(token):baseUrl+'?self='+(type==='INDUKSI'?'induksi':'simulator')+'&token='+encodeURIComponent(token); // link lama tetap didukung
    }
    return {type:type,active:!!row,url:url,shortCode:row?v2Pick_(row,['SHORT CODE']):'',createdAt:row?v2Pick_(row,['CREATED AT']):'',separateDeploymentConfigured:separateDeploymentConfigured,frontendConfigured:!!frontendBase,shortDomainConfigured:shortDomainConfigured};
  });
}

function revokeSelfAttendanceLink(type) {
  assertAuthorizedUser_();
  const t=String(type||'').toUpperCase(); if(!GTCMS.SELF_LINK_TYPES.includes(t)) throw new Error('Jenis Self Absensi tidak valid.');
  return withScriptLock_(()=>{
    const info=getHeaderMap_(GTCMS.V2_TABS.SELF_LINKS), rows=readObjects_(GTCMS.V2_TABS.SELF_LINKS), now=nowIso_();
    rows.forEach((r,i)=>{if(String(v2Pick_(r,['TYPE'])).toUpperCase()===t&&String(v2Pick_(r,['ACTIVE'])).toLowerCase()==='true'){
      info.sheet.getRange(i+2,info.map[normalizeHeader_('ACTIVE')]).setValue(false);
      info.sheet.getRange(i+2,info.map[normalizeHeader_('REVOKED AT')]).setValue(now);
    }});
    PropertiesService.getScriptProperties().deleteProperty(v2SelfTokenProperty_(t));
    return {success:true,message:'Tautan Self Absensi '+t+' berhasil dinonaktifkan.'};
  });
}

function getSelfAbsenceConfig(token,type) {
  try {
    const t=v2ValidateSelfToken_(token,type);
    return {valid:true,type:t,pageMode:t==='INDUKSI'?'ASSESSMENT':'SIMULATOR',pageBuild:'GTCMS-V2.0-INDUCTION-ASSESSMENT-2026.12.25.04',today:todayIso_(),trainers:GTCMS.MENTORING_TRAINERS,logoTc:getLogoDataUriById_(GTCMS.LOGO_TC_SELF_ID),logoGpe:getLogoDataUriById_(GTCMS.LOGO_GPE_SELF_ID)};
  } catch(err) { return {valid:false,message:err.message}; }
}

function getLogoDataUriById_(fileId) {
  try { const blob=DriveApp.getFileById(fileId).getBlob();return 'data:'+(blob.getContentType()||'image/png')+';base64,'+Utilities.base64Encode(blob.getBytes()); }
  catch(err){console.warn('Logo Self Absensi tidak dapat dimuat: '+err.message);return '';}
}

function searchSelfAttendanceEmployees(token,type,query) {
  v2ValidateSelfToken_(token,type);
  const q=String(query||'').trim().toLowerCase();
  if(q.length<2) return [];
  const result=[];
  readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).forEach(raw=>{
    const e=employeeDto_(raw);
    if([e.NIK,e['Nama Karyawan'],e.Departemen,e['Jabatan Akhir']].join(' ').toLowerCase().includes(q)){
      result.push({nik:e.NIK,name:e['Nama Karyawan'],department:e.Departemen,position:e['Jabatan Akhir'],doh:e.DOH,tenure:e['Masa Kerja'],status:e['Status Aktif / Non Aktif']});
    }
  });
  return result.slice(0,12);
}

function isInductionQuestionActive_(value) {
  const normalized=String(value===null||value===undefined?'':value).trim().toLowerCase();
  return !['false','0','no','tidak','nonaktif','inactive'].includes(normalized);
}

/** Audit question rows without modifying the Sheet. Kept in ApiV2.gs so runtime calls do not depend on a separate helper file being refreshed. */
function auditInductionQuestionBankRows_(rows) {
  rows=rows||[];
  const expectedCounts={DT:15,WT:15,FTLT:15,HD:15,COMPACT:10,MG:15,DZ:15,EXCA:15,LV:15};
  const categoryNames={DT:'Dump Truck (DT)',WT:'Water Truck',FTLT:'Fuel Truck / Lube Truck',HD:'Heavy Dump (HD)',COMPACT:'Compactor',MG:'Motor Grader',DZ:'Dozer',EXCA:'Excavator',LV:'Light Vehicle (LV)'};
  return Object.keys(expectedCounts).map(code=>{
    const bankRows=rows.filter(r=>String(v2Pick_(r,['BANK CODE'])||'').trim().toUpperCase()===code);
    const activeRows=bankRows.filter(r=>isInductionQuestionActive_(v2Pick_(r,['AKTIF'])));
    const invalidRows=[];
    const seen={},duplicates=[];
    activeRows.forEach(r=>{
      const no=Number(v2Pick_(r,['NO SOAL']));
      const missing=[];
      if(!Number.isInteger(no)||no<1) missing.push('NO SOAL');
      ['PERTANYAAN','OPSI A','OPSI B','OPSI C','OPSI D'].forEach(field=>{if(!String(v2Pick_(r,[field])||'').trim())missing.push(field);});
      const key=String(v2Pick_(r,['KUNCI JAWABAN'])||'').trim().toUpperCase();
      if(!['A','B','C','D'].includes(key))missing.push('KUNCI JAWABAN');
      if(missing.length) invalidRows.push({no:Number.isFinite(no)?no:null,missing:missing});
      if(Number.isInteger(no)&&no>0){if(seen[no])duplicates.push(no);seen[no]=true;}
    });
    const duplicateNumbers=Array.from(new Set(duplicates)).sort((a,b)=>a-b);
    const expected=expectedCounts[code];
    const allNumbers=bankRows.map(r=>Number(v2Pick_(r,['NO SOAL']))).filter(n=>Number.isInteger(n)&&n>0);
    const missingNumbers=Array.from({length:expected},(_,i)=>i+1).filter(n=>!allNumbers.includes(n));
    const extraNumbers=Array.from(new Set(allNumbers.filter(n=>n>expected))).sort((a,b)=>a-b);
    let status='VALID';
    if(!activeRows.length)status='EMPTY';
    else if(invalidRows.length||duplicateNumbers.length)status='INVALID';
    else if(bankRows.length!==expected||missingNumbers.length||extraNumbers.length)status='INCOMPLETE';
    else if(activeRows.length!==expected)status='ACTIVE_REDUCED';
    return {code:code,name:categoryNames[code],totalRows:bankRows.length,activeQuestions:activeRows.length,expectedQuestions:expected,status:status,invalidRows:invalidRows,duplicateNumbers:duplicateNumbers,missingNumbers:missingNumbers,extraNumbers:extraNumbers};
  });
}

/** Resolve a job title to the admin-maintained question bank mapping. */
function resolveInductionQuestionBank_(position) {
  const actual=normalizeHeader_(position);
  if(!actual) throw new Error('Jabatan karyawan pada MP PT.GPE belum tersedia. Hubungi Admin Trainer.');
  const rows=readObjects_(GTCMS.V2_TABS.INDUCTION_POSITION_MAP);
  const matches=rows.filter(r=>String(v2Pick_(r,['STATUS'])).toUpperCase()==='AKTIF'&&String(v2Pick_(r,['BANK CODE'])).trim())
    .map(r=>({alias:String(v2Pick_(r,['JABATAN / ALIAS'])).trim(),code:String(v2Pick_(r,['BANK CODE'])).trim().toUpperCase(),category:String(v2Pick_(r,['NAMA KATEGORI'])||v2Pick_(r,['BANK CODE'])).trim()}))
    .filter(r=>{const alias=normalizeHeader_(r.alias);return alias&&(actual===alias||actual.indexOf(alias)>=0);})
    .sort((a,b)=>normalizeHeader_(b.alias).length-normalizeHeader_(a.alias).length);
  if(!matches.length) throw new Error('Soal untuk jabatan "'+position+'" belum dipetakan. Admin Trainer perlu melengkapi tab Pemetaan Soal Induksi sebelum karyawan melanjutkan.');
  const chosen=matches[0];
  const all=readObjects_(GTCMS.V2_TABS.INDUCTION_QUESTION_BANK);
  const codeRows=all.filter(r=>String(v2Pick_(r,['BANK CODE'])).trim().toUpperCase()===chosen.code);
  const bankAudit=auditInductionQuestionBankRows_(all).find(d=>d.code===chosen.code);
  if(!bankAudit||['INVALID','EMPTY','INCOMPLETE'].includes(bankAudit.status)) {
    const reason=bankAudit?bankAudit.status:'BANK CODE tidak dikenali';
    throw new Error('Bank soal '+chosen.code+' tidak lolos pemeriksaan integritas ('+reason+'). Periksa jumlah baris, nomor soal, pilihan A–D, dan kunci jawaban pada tab Bank Soal Induksi. Assessment dihentikan.');
  }
  const activeRows=codeRows.filter(r=>isInductionQuestionActive_(v2Pick_(r,['AKTIF'])));
  if(!activeRows.length) throw new Error('Bank soal '+chosen.code+' belum memiliki soal aktif. Periksa kolom AKTIF pada tab Bank Soal Induksi.');
  const normalizedRows=activeRows.map(r=>({
    no:Number(v2Pick_(r,['NO SOAL'])),
    question:String(v2Pick_(r,['PERTANYAAN'])||'').trim(),
    A:String(v2Pick_(r,['OPSI A'])||'').trim(),
    B:String(v2Pick_(r,['OPSI B'])||'').trim(),
    C:String(v2Pick_(r,['OPSI C'])||'').trim(),
    D:String(v2Pick_(r,['OPSI D'])||'').trim(),
    correct:String(v2Pick_(r,['KUNCI JAWABAN'])||'').trim().toUpperCase()
  }));
  const invalid=normalizedRows.filter(q=>!Number.isInteger(q.no)||q.no<1||!q.question||!q.A||!q.B||!q.C||!q.D||!['A','B','C','D'].includes(q.correct));
  if(invalid.length) throw new Error('Bank soal '+chosen.code+' memiliki '+invalid.length+' baris aktif yang tidak lengkap atau tidak valid. Assessment dihentikan agar peserta tidak menerima soal yang rusak. Periksa tab Bank Soal Induksi.');
  const noCounts={};normalizedRows.forEach(q=>noCounts[q.no]=(noCounts[q.no]||0)+1);
  const duplicates=Object.keys(noCounts).filter(no=>noCounts[no]>1);
  if(duplicates.length) throw new Error('Bank soal '+chosen.code+' memiliki nomor soal ganda: '+duplicates.join(', ')+'. Assessment dihentikan sampai duplikasi diperbaiki.');
  const questions=normalizedRows.sort((a,b)=>a.no-b.no);
  return {code:chosen.code,category:chosen.category,questions:questions};
}

/** Public endpoint: return questions only. Answer keys never leave the server. */
function getSelfInductionQuestionSet(token,payload) {
  v2ValidateSelfToken_(token,'INDUKSI'); payload=payload||{};
  const nik=String(payload.nik||'').trim(),date=parseDateIso_(payload.date,'Tanggal Induksi');
  const trainer=String(payload.trainer||'').trim();
  if(!nik) throw new Error('Pilih nama karyawan terlebih dahulu.');
  if(!GTCMS.MENTORING_TRAINERS.includes(trainer)) throw new Error('Pilih Nama Trainer Induksi dari daftar yang tersedia.');
  const employee=v2GetEmployeeByNik_(nik);
  if(!employee) throw new Error('NIK tidak ditemukan pada MP PT.GPE.');
  const tab=GTCMS.V2_TABS.INDUCTION;
  if(v2FindDuplicates_(tab,'NIK','TANGGAL INDUKSI')[nik+'|'+date]) throw new Error('Induksi untuk karyawan dan tanggal tersebut sudah pernah disubmit. Silakan pilih tanggal lain atau hubungi Admin Trainer.');
  const bank=resolveInductionQuestionBank_(employee['Jabatan Akhir']);
  return {success:true,employee:{nik:employee.NIK,name:employee['Nama Karyawan'],department:employee.Departemen,position:employee['Jabatan Akhir']},trainer:trainer,date:date,bankCode:bank.code,bankName:bank.category,totalQuestions:bank.questions.length,questions:bank.questions.map(q=>({no:q.no,question:q.question,options:[{key:'A',text:q.A},{key:'B',text:q.B},{key:'C',text:q.C},{key:'D',text:q.D}]}))};
}

/** Public endpoint: calculate all results server-side and persist one induction record. */
function submitSelfInductionAssessment(token,payload) {
  v2ValidateSelfToken_(token,'INDUKSI'); payload=payload||{};
  const nik=String(payload.nik||'').trim(),date=parseDateIso_(payload.date,'Tanggal Induksi');
  const trainer=String(payload.trainer||'').trim();
  const answers=Array.isArray(payload.answers)?payload.answers:[];
  if(!nik) throw new Error('Identitas karyawan tidak ditemukan.');
  if(!GTCMS.MENTORING_TRAINERS.includes(trainer)) throw new Error('Nama Trainer Induksi tidak valid. Silakan pilih ulang Trainer.');
  return withScriptLock_(()=>{
    v2ValidateSelfToken_(token,'INDUKSI');
    const employee=v2GetEmployeeByNik_(nik);
    if(!employee) throw new Error('Karyawan tidak ditemukan pada MP PT.GPE.');
    const tab=GTCMS.V2_TABS.INDUCTION,key=nik+'|'+date;
    if(v2FindDuplicates_(tab,'NIK','TANGGAL INDUKSI')[key]) throw new Error('Assessment Induksi untuk NIK dan tanggal tersebut sudah tercatat.');
    const bank=resolveInductionQuestionBank_(employee['Jabatan Akhir']);
    if(answers.length!==bank.questions.length) throw new Error('Jumlah jawaban tidak sesuai dengan jumlah soal. Lengkapi seluruh soal sebelum submit.');
    const answerMap={};
    answers.forEach(a=>{
      const no=Number(a.no),choice=String(a.answer||'').trim().toUpperCase();
      if(!Number.isInteger(no)||!['A','B','C','D'].includes(choice)||answerMap[no]) throw new Error('Data jawaban tidak valid atau terdapat nomor soal ganda.');
      answerMap[no]=choice;
    });
    let correct=0;
    const answerSnapshot=bank.questions.map(q=>{
      const chosen=answerMap[q.no];
      if(!chosen) throw new Error('Soal nomor '+q.no+' belum dijawab.');
      const isCorrect=chosen===q.correct;if(isCorrect)correct++;
      return {no:q.no,answer:chosen,isCorrect:isCorrect};
    });
    const total=bank.questions.length,wrong=total-correct,score=Math.round((correct/total)*10000)/100;
    const configured=String(PropertiesService.getScriptProperties().getProperty(GTCMS.INDUCTION_PASSING_SCORE_PROPERTY)||'').trim();
    let status='Selesai';
    if(configured!==''){
      const threshold=Number(configured);
      if(!Number.isFinite(threshold)||threshold<0||threshold>100) throw new Error('Script Property '+GTCMS.INDUCTION_PASSING_SCORE_PROPERTY+' harus berupa angka 0 sampai 100.');
      status=score>=threshold?'Lulus':'Tidak Lulus';
    }
    const assessmentId=newId_('IAS'),now=nowIso_();
    appendObject_(tab,{
      NO:v2NextNo_(tab),NIK:employee.NIK,NAMA:employee['Nama Karyawan'],DEPARTEMEN:employee.Departemen,JABATAN:employee['Jabatan Akhir'],TRAINER:trainer,
      'TANGGAL INDUKSI':date,'PLAN INDUKSI BERIKUTNYA':addDaysIso_(date,100),'METODE INPUT':'Self Assessment','CREATED AT':now,
      'BANK CODE':bank.code,'NAMA BANK SOAL':bank.category,'JUMLAH SOAL':total,'JAWAB BENAR':correct,'JAWAB SALAH':wrong,
      'NILAI ASSESSMENT':score,'STATUS ASSESSMENT':status,'ASSESSMENT ID':assessmentId,'JAWABAN JSON':JSON.stringify(answerSnapshot)
    });
    return {success:true,assessmentId:assessmentId,bankName:bank.category,trainer:trainer,totalQuestions:total,correctAnswers:correct,wrongAnswers:wrong,score:score,status:status,passingScoreConfigured:configured!=='' ,message:'Assessment Induksi berhasil dikirim.'};
  });
}

/** Admin monitoring: verify seeded banks and find positions requiring mapping. */
function getInductionQuestionBankStatus() {
  assertAuthorizedUser_();
  const banks=readObjects_(GTCMS.V2_TABS.INDUCTION_QUESTION_BANK),mapping=readObjects_(GTCMS.V2_TABS.INDUCTION_POSITION_MAP);
  const diagnostics=auditInductionQuestionBankRows_(banks);
  return {banks:diagnostics.map(d=>({code:d.code,name:d.name,questions:d.activeQuestions,totalRows:d.totalRows,expectedQuestions:d.expectedQuestions,status:d.status,invalidRows:d.invalidRows.length,duplicateNumbers:d.duplicateNumbers,missingNumbers:d.missingNumbers,extraNumbers:d.extraNumbers})),
    unmappedPositions:mapping.filter(r=>String(v2Pick_(r,['STATUS'])).toUpperCase()!=='AKTIF'||!String(v2Pick_(r,['BANK CODE'])).trim()).map(r=>({alias:v2Pick_(r,['JABATAN / ALIAS']),note:v2Pick_(r,['KETERANGAN'])}))};
}

/** Legacy endpoint retained only to return a clear migration message; induction now requires assessment. */
function submitSelfInduction(token,payload) {
  v2ValidateSelfToken_(token,'INDUKSI');
  throw new Error('Alur Self Absensi Induksi telah diganti dengan Assessment Induksi. Silakan muat ulang tautan untuk membuka soal sesuai jabatan.');
}

function submitSelfSimulator(token,payload) {
  v2ValidateSelfToken_(token,'SIMULATOR'); payload=payload||{};
  const nik=String(payload.nik||'').trim(),date=parseDateIso_(payload.date,'Tanggal Simulator');
  const match=String(payload.photoDataUrl||'').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if(!match) throw new Error('Foto Simulator wajib diunggah dalam format JPG, PNG, atau WEBP.');
  if(match[2].length>5*1024*1024) throw new Error('Ukuran foto terlalu besar. Maksimum sekitar 3,5 MB setelah kompresi.');
  return withScriptLock_(()=>{
    v2ValidateSelfToken_(token,'SIMULATOR');
    const emp=v2GetEmployeeByNik_(nik); if(!emp) throw new Error('Karyawan tidak ditemukan pada MP PT.GPE.');
    const tab=GTCMS.V2_TABS.SIMULATOR, key=nik+'|'+date;
    if(v2FindDuplicates_(tab,'NIK','TANGGAL SIMULATOR')[key]) throw new Error('Absensi Simulator untuk NIK dan tanggal tersebut sudah tercatat.');
    let file=null;
    try {
      const bytes=Utilities.base64Decode(match[2]);
      if(bytes.length>4*1024*1024) throw new Error('Foto melebihi batas ukuran 4 MB.');
      const unsigned=bytes.map(b=>(Number(b)+256)%256);
      const signature=String.fromCharCode.apply(null,unsigned.slice(0,12));
      const isJpeg=unsigned.length>=3&&unsigned[0]===0xFF&&unsigned[1]===0xD8&&unsigned[2]===0xFF;
      const isPng=unsigned.length>=8&&unsigned.slice(0,8).join(',')==='137,80,78,71,13,10,26,10';
      const isWebp=unsigned.length>=12&&signature.slice(0,4)==='RIFF'&&signature.slice(8,12)==='WEBP';
      const mimeMatches=(match[1]==='image/jpeg'&&isJpeg)||(match[1]==='image/png'&&isPng)||(match[1]==='image/webp'&&isWebp);
      if(!mimeMatches) throw new Error('Isi file tidak sesuai dengan format foto yang diizinkan.');
      const ext=match[1]==='image/png'?'png':match[1]==='image/webp'?'webp':'jpg';
      const blob=Utilities.newBlob(bytes,match[1],'SIMULATOR_'+nik+'_'+date+'.'+ext);
      file=DriveApp.getFolderById(GTCMS.DRIVE_FOLDER_ID).createFile(blob);
      file.setDescription('Foto Simulator Self Absensi G-TCMS · NIK '+nik+' · Tanggal '+date);
      appendObject_(tab,{NO:v2NextNo_(tab),NIK:emp.NIK,NAMA:emp['Nama Karyawan'],DEPARTEMEN:emp.Departemen,JABATAN:emp['Jabatan Akhir'],DOH:emp.DOH,'MASA KERJA':emp['Masa Kerja'],'TANGGAL SIMULATOR':date,'PLAN BERIKUTNYA':addDaysIso_(date,120),STATUS:v2EmployeeStatus_(emp),'FOTO SIMULATOR':file.getUrl(),'METODE INPUT':'Self Absensi','CREATED AT':nowIso_()});
    } catch(err) { if(file){try{file.setTrashed(true);}catch(cleanupErr){}} throw err; }
    return {success:true,message:'Self Absensi Simulator berhasil disimpan dan foto tersimpan di Google Drive.'};
  });
}

/* ---------------------------- SIMPER helpers ------------------------------- */
function normalizeSimperDepartment_(value) {
  const raw=String(value||'').trim().toUpperCase().replace(/\s+/g,' ');
  const norm=normalizeHeader_(raw);
  const direct=GTCMS.SIMPER_DEPARTMENTS.find(d=>normalizeHeader_(d.name)===norm);
  if(direct)return direct;
  const map={
    'produksijo':'PRODUKSI','produksibcmselatan':'PRODUKSI','produksibcmutara':'PRODUKSI','produksibcm':'PRODUKSI',
    'produksiminingsservice':'MINING SERVICE','produksiminingservice':'MINING SERVICE','plantjo':'PLANT',
    'logisticjo':'LOGISTIC','logisticgam':'LOGISTIC','engineeringgam':'ENGINEERING','hrgajo':'HRGA','hsegam':'HSE','managementjo':'MANAGEMENT'
  };
  const mapped=map[norm]; return mapped?GTCMS.SIMPER_DEPARTMENTS.find(d=>d.name===mapped):null;
}

function v2NextSequence_(prefix, sheetName, header, propertyKey) {
  const props=PropertiesService.getScriptProperties();
  let max=Number(props.getProperty(propertyKey)||0);
  readObjects_(sheetName).forEach(r=>{const id=String(v2Pick_(r,[header])||'');if(id.startsWith(prefix)){const n=Number(id.slice(prefix.length));if(Number.isFinite(n))max=Math.max(max,n);}});
  const next=max+1; props.setProperty(propertyKey,String(next));
  return String(next).padStart(4,'0');
}

function searchSimperEmployees(query) {
  assertAuthorizedUser_(); const q=String(query||'').trim().toLowerCase(); if(q.length<2)return [];
  const result=[];
  readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).forEach(raw=>{const e=employeeDto_(raw);if([e.NIK,e['Nama Karyawan'],e.Departemen,e['Jabatan Akhir']].join(' ').toLowerCase().includes(q)){const normalizedDept=normalizeSimperDepartment_(e.Departemen);result.push({nik:e.NIK,name:e['Nama Karyawan'],department:normalizedDept?normalizedDept.name:e.Departemen,sourceDepartment:e.Departemen,departmentMapped:!!normalizedDept,position:e['Jabatan Akhir'],status:e['Status Aktif / Non Aktif']});}});
  return result.slice(0,15);
}

function saveSimperRegistration(payload) {
  assertAuthorizedUser_(); payload=payload||{};
  const unit=String(payload.unit||'').toUpperCase(); if(!GTCMS.SIMPER_UNITS.includes(unit)) throw new Error('Unit hanya boleh LV atau BUS.');
  const minePermit=String(payload.minePermit||'').trim().toUpperCase();
  if(payload.nik && !/^GPE-\d{4}-\d{4}$/.test(minePermit)) throw new Error('ID Mine Permit karyawan internal harus mengikuti format GPE-XXXX-XXXX.');
  if(!payload.nik && minePermit) throw new Error('ID Mine Permit hanya dapat diisi untuk karyawan yang ditemukan pada MP PT.GPE.');
  let dept=normalizeSimperDepartment_(payload.department); if(!dept) throw new Error('Department tidak dikenali. Pilih salah satu dari 22 Department utama.');
  const date=parseDateIso_(payload.requestDate||todayIso_(),'Tanggal Pengajuan');
  return withScriptLock_(()=>{
    const tab=GTCMS.V2_TABS.SIMPER_REGISTRATION;
    let emp=null,nik='',name=String(payload.name||'').trim(),position=String(payload.position||'').trim();
    if(payload.nik) { emp=v2GetEmployeeByNik_(payload.nik); if(!emp) throw new Error('NIK internal tidak ditemukan pada MP PT.GPE. Pilih ulang karyawan atau kosongkan pilihan untuk pendaftar eksternal.'); }
    if(emp){nik=emp.NIK;name=emp['Nama Karyawan'];position=emp['Jabatan Akhir']||position;const masterDept=normalizeSimperDepartment_(emp.Departemen);if(masterDept)dept=masterDept;}
    if(!name) throw new Error('Nama Pendaftar wajib diisi.');
    if(!position) throw new Error('Jabatan wajib diisi.');
    const props=PropertiesService.getScriptProperties();
    const applicantPrefix=unit==='LV'?'ADDLV-':'ADDBUS-';
    const applicantProp=unit==='LV'?GTCMS.SIMPER_COUNTER_LV_PROPERTY:GTCMS.SIMPER_COUNTER_BUS_PROPERTY;
    const extKey='GTCMS_EXT_NIK_'+unit+'_'+dept.code;
    const oldApplicantCounter=props.getProperty(applicantProp);
    const oldExternalCounter=!nik?props.getProperty(extKey):null;
    try {
      if(!nik) {
        const seq=v2NextSequence_(unit+'-'+dept.code+'-',tab,'NIK',extKey);
        nik=unit+'-'+dept.code+'-'+seq;
      }
      const applicantId=applicantPrefix+v2NextSequence_(applicantPrefix,tab,'ID PENDAFTAR',applicantProp);
      const data={NO:v2NextNo_(tab),NIK:nik,'ID MINE PERMIT':minePermit,'ID PENDAFTAR':applicantId,NAMA:name,JABATAN:position,DEPARTEMENT:dept.name,UNIT:unit,'TGL PENGAJUAN':date,STATUS:'Menunggu Tes Teori 1','ID RECORD':newId_('SPR'),'KODE DEPARTMENT':dept.code,'CREATED AT':nowIso_(),'UPDATED AT':nowIso_()};
      appendObject_(tab,data);
      return {success:true,applicantId:applicantId,nik:nik,message:'Pendaftaran SIMPER '+unit+' berhasil disimpan dengan ID '+applicantId+'.'};
    } catch(err) {
      try { if(oldApplicantCounter===null) props.deleteProperty(applicantProp); else props.setProperty(applicantProp,oldApplicantCounter); } catch(rollbackErr) { console.error('Rollback counter pendaftar gagal: '+rollbackErr.message); }
      if(!payload.nik) { try { if(oldExternalCounter===null) props.deleteProperty(extKey); else props.setProperty(extKey,oldExternalCounter); } catch(rollbackErr) { console.error('Rollback counter NIK eksternal gagal: '+rollbackErr.message); } }
      throw err;
    }
  });
}

function listSimperRegistrations(params) {
  assertAuthorizedUser_(); params=params||{};
  const dateFields=['TGL PENGAJUAN','TGL TES TEORI 1','TGL TES TEORI 2','TGL TES PRAKTEK 1','TGL TES PRAKTEK 2','TGL TES PRAKTEK 3'];
  let rows=readObjects_(GTCMS.V2_TABS.SIMPER_REGISTRATION).map(r=>{const out={...r};dateFields.forEach(k=>{const raw=v2Pick_(r,[k]);if(raw)out[k]=v2DateIso_(raw)||raw;});return out;});
  const q=String(params.search||'').toLowerCase().trim(); if(q)rows=rows.filter(r=>[v2Pick_(r,['NIK']),v2Pick_(r,['ID MINE PERMIT']),v2Pick_(r,['ID PENDAFTAR']),v2Pick_(r,['NAMA']),v2Pick_(r,['DEPARTEMENT'])].join(' ').toLowerCase().includes(q));
  if(params.unit && String(params.unit).toUpperCase()!=='ALL') rows=rows.filter(r=>String(v2Pick_(r,['UNIT'])).toUpperCase()===String(params.unit).toUpperCase());
  const exactFields={idPendaftar:'ID PENDAFTAR',nama:'NAMA',nik:'NIK',minePermit:'ID MINE PERMIT',department:'DEPARTEMENT',unit:'UNIT',status:'STATUS'};
  Object.keys(exactFields).forEach(k=>{if(params[k]){const term=String(params[k]).trim().toLowerCase();rows=rows.filter(r=>String(v2Pick_(r,[exactFields[k]])||'').toLowerCase().includes(term));}});
  if(params.startDate)rows=rows.filter(r=>v2DateIso_(v2Pick_(r,['TGL PENGAJUAN']))>=params.startDate);
  if(params.endDate)rows=rows.filter(r=>v2DateIso_(v2Pick_(r,['TGL PENGAJUAN']))<=params.endDate);
  const total=rows.length; rows=sortObjects_(rows,params.sortBy||'TGL PENGAJUAN',params.sortDir||'desc',['NIK','ID MINE PERMIT','ID PENDAFTAR','NAMA','DEPARTEMENT','UNIT','TGL PENGAJUAN','STATUS']);
  const page=Math.max(1,Number(params.page||1)),size=Math.min(100,Math.max(1,Number(params.pageSize||25))),start=(page-1)*size;
  return {rows:rows.slice(start,start+size),total:total,page:page,pageSize:size};
}

function updateSimperProcess(applicantId,payload) {
  assertAuthorizedUser_(); payload=payload||{};
  return withScriptLock_(()=>{
    const tab=GTCMS.V2_TABS.SIMPER_REGISTRATION, row=getObjectBy_(tab,'ID PENDAFTAR',applicantId);
    if(!row) throw new Error('Pendaftar SIMPER tidak ditemukan.');
    if(String(v2Pick_(row,['STATUS'])).toLowerCase()==='close') throw new Error('Proses SIMPER sudah ditutup.');
    const updates={};
    const dateFields=['TGL TES TEORI 1','TGL TES TEORI 2','TGL TES PRAKTEK 1','TGL TES PRAKTEK 2','TGL TES PRAKTEK 3'];
    const resultFields=['HASIL TES TEORI 1','HASIL TES TEORI 2','HASIL TES PRAKTEK 1','HASIL TES PRAKTEK 2','HASIL TES PRAKTEK 3'];
    dateFields.forEach(k=>{if(payload[k]!==undefined)updates[k]=payload[k]?parseDateIso_(payload[k],k):'';});
    resultFields.forEach(k=>{if(payload[k]!==undefined){const val=String(payload[k]||'');if(val&&!['Lulus','Tidak Lulus'].includes(val))throw new Error(k+' hanya boleh Lulus atau Tidak Lulus.');updates[k]=val;}});
    ['NILAI TES TEORI','NILAI TES PRAKTEK'].forEach(k=>{if(payload[k]!==undefined){const val=payload[k]===''?'':asNumber_(payload[k]);if(val!==''&&(!Number.isFinite(val)||val<0))throw new Error(k+' harus berupa angka tidak negatif. Rentang kelulusan belum ditetapkan.');updates[k]=val;}});
    ['BAST','BASO'].forEach(k=>{if(payload[k]!==undefined)updates[k]=String(payload[k]||'').trim();});
    const passFields=['HASIL TES PRAKTEK 1','HASIL TES PRAKTEK 2','HASIL TES PRAKTEK 3'];
    const resultAfter = key => updates[key] !== undefined ? updates[key] : String(v2Pick_(row,[key]) || '');
    const dateAfter = key => updates[key] !== undefined ? updates[key] : v2DateIso_(v2Pick_(row,[key]));
    // Setiap hasil harus mempunyai tanggal tes. Hasil retest hanya dapat dicatat bila tahap sebelumnya Tidak Lulus.
    if(resultAfter('HASIL TES TEORI 1') && !dateAfter('TGL TES TEORI 1')) throw new Error('Tanggal Tes Teori 1 wajib diisi sebelum hasil dicatat.');
    if(resultAfter('HASIL TES TEORI 2')) {
      if(resultAfter('HASIL TES TEORI 1') !== 'Tidak Lulus') throw new Error('Tes Teori 2 hanya dapat diproses setelah Tes Teori 1 Tidak Lulus.');
      if(!dateAfter('TGL TES TEORI 2')) throw new Error('Tanggal Tes Teori 2 wajib diisi sebelum hasil dicatat.');
    }
    const theoryQualified = resultAfter('HASIL TES TEORI 1') === 'Lulus' || resultAfter('HASIL TES TEORI 2') === 'Lulus';
    if(resultAfter('HASIL TES PRAKTEK 1')) {
      if(!theoryQualified) throw new Error('Tes Praktik 1 hanya dapat diproses setelah Tes Teori dinyatakan Lulus.');
      if(!dateAfter('TGL TES PRAKTEK 1')) throw new Error('Tanggal Tes Praktik 1 wajib diisi sebelum hasil dicatat.');
    }
    if(resultAfter('HASIL TES PRAKTEK 2')) {
      if(resultAfter('HASIL TES PRAKTEK 1') !== 'Tidak Lulus') throw new Error('Tes Praktik 2 hanya dapat diproses setelah Tes Praktik 1 Tidak Lulus.');
      if(!dateAfter('TGL TES PRAKTEK 2')) throw new Error('Tanggal Tes Praktik 2 wajib diisi sebelum hasil dicatat.');
    }
    if(resultAfter('HASIL TES PRAKTEK 3')) {
      if(resultAfter('HASIL TES PRAKTEK 2') !== 'Tidak Lulus') throw new Error('Tes Praktik 3 hanya dapat diproses setelah Tes Praktik 2 Tidak Lulus.');
      if(!dateAfter('TGL TES PRAKTEK 3')) throw new Error('Tanggal Tes Praktik 3 wajib diisi sebelum hasil dicatat.');
    }
    const anyPracticalPass = passFields.some(k => resultAfter(k) === 'Lulus');
    const hadPracticalPass = passFields.some(k => String(v2Pick_(row,[k]) || '') === 'Lulus');
    if(anyPracticalPass && !v2Pick_(row,['TANGGAL PRAKTEK LULUS'])) updates['TANGGAL PRAKTEK LULUS']=todayIso_();
    if(!anyPracticalPass && hadPracticalPass) updates['TANGGAL PRAKTEK LULUS']='';
    const newBast=updates.BAST!==undefined&&updates.BAST!==String(v2Pick_(row,['BAST'])||'');
    const newBaso=updates.BASO!==undefined&&updates.BASO!==String(v2Pick_(row,['BASO'])||'');
    if(newBast&&updates.BAST) updates['TANGGAL BAST DIPERBARUI']=todayIso_();
    if(newBaso&&updates.BASO) updates['TANGGAL BASO DIPERBARUI']=todayIso_();
    const date1=updates['TGL TES TEORI 1']||v2DateIso_(v2Pick_(row,['TGL TES TEORI 1']));
    const theory1=updates['HASIL TES TEORI 1']!==undefined?updates['HASIL TES TEORI 1']:v2Pick_(row,['HASIL TES TEORI 1']);
    const theory2=updates['HASIL TES TEORI 2']!==undefined?updates['HASIL TES TEORI 2']:v2Pick_(row,['HASIL TES TEORI 2']);
    const tTheory2=updates['TGL TES TEORI 2']||v2DateIso_(v2Pick_(row,['TGL TES TEORI 2']));
    const practice1=updates['HASIL TES PRAKTEK 1']!==undefined?updates['HASIL TES PRAKTEK 1']:v2Pick_(row,['HASIL TES PRAKTEK 1']);
    const practice2=updates['HASIL TES PRAKTEK 2']!==undefined?updates['HASIL TES PRAKTEK 2']:v2Pick_(row,['HASIL TES PRAKTEK 2']);
    const practice3=updates['HASIL TES PRAKTEK 3']!==undefined?updates['HASIL TES PRAKTEK 3']:v2Pick_(row,['HASIL TES PRAKTEK 3']);
    if(theory1==='Tidak Lulus'&&!tTheory2&&date1) updates['TGL TES TEORI 2']=addDaysIso_(date1,7);
    if(theory1==='Lulus'&&!v2Pick_(row,['TGL TES PRAKTEK 1'])&&!updates['TGL TES PRAKTEK 1']&&date1) updates['TGL TES PRAKTEK 1']=addDaysIso_(date1,1);
    const p1Date=updates['TGL TES PRAKTEK 1']||v2DateIso_(v2Pick_(row,['TGL TES PRAKTEK 1']));
    if(theory2==='Lulus'&&!p1Date&&tTheory2) updates['TGL TES PRAKTEK 1']=addDaysIso_(tTheory2,1);
    if(practice1==='Tidak Lulus'&&!v2Pick_(row,['TGL TES PRAKTEK 2'])&&!updates['TGL TES PRAKTEK 2']&&p1Date) updates['TGL TES PRAKTEK 2']=addDaysIso_(p1Date,14);
    const p2Date=updates['TGL TES PRAKTEK 2']||v2DateIso_(v2Pick_(row,['TGL TES PRAKTEK 2']));
    if(practice2==='Tidak Lulus'&&!v2Pick_(row,['TGL TES PRAKTEK 3'])&&!updates['TGL TES PRAKTEK 3']&&p2Date) updates['TGL TES PRAKTEK 3']=addMonthsIso_(p2Date,3);
    let status='Menunggu Tes Teori 1';
    if(theory2==='Lulus') status='Menunggu Tes Praktik 1';
    else if(theory2==='Tidak Lulus') status='Tidak Memenuhi Persyaratan';
    else if(theory1==='Lulus') status='Menunggu Tes Praktik 1';
    else if(theory1==='Tidak Lulus') status='Menunggu Tes Teori 2';
    if(practice3==='Lulus') status='Menunggu Penutupan';
    else if(practice3==='Tidak Lulus') status='Tidak Memenuhi Persyaratan';
    else if(practice2==='Lulus') status='Menunggu Penutupan';
    else if(practice2==='Tidak Lulus') status='Menunggu Tes Praktik 3';
    else if(practice1==='Lulus') status='Menunggu Penutupan';
    else if(practice1==='Tidak Lulus') status='Menunggu Tes Praktik 2';
    updates.STATUS=status; updates['UPDATED AT']=nowIso_();
    if(!updateObjectBy_(tab,'ID PENDAFTAR',applicantId,updates)) throw new Error('Perubahan proses SIMPER gagal disimpan.');
    const fresh=getObjectBy_(tab,'ID PENDAFTAR',applicantId);
    const unit=String(v2Pick_(fresh,['UNIT']));
    const passed=['HASIL TES PRAKTEK 1','HASIL TES PRAKTEK 2','HASIL TES PRAKTEK 3'].some(k=>v2Pick_(fresh,[k])==='Lulus');
    const closureReady=passed&&String(v2Pick_(fresh,['BAST'])).trim()&&(unit==='LV'||String(v2Pick_(fresh,['BASO'])).trim());
    if(closureReady) closeSimperRegistration_(fresh,unit);
    return {success:true,closed:!!closureReady,message:closureReady?'Proses SIMPER ditutup dan data pemegang SIMPER berhasil dibuat.':'Monitoring SIMPER berhasil diperbarui.'};
  });
}

function closeSimperRegistration_(registration,unit) {
  const id=String(v2Pick_(registration,['ID PENDAFTAR']));
  const holderTab=unit==='LV'?GTCMS.V2_TABS.SIMPER_LV_HOLDERS:GTCMS.V2_TABS.SIMPER_BUS_HOLDERS;
  if(getObjectBy_(holderTab,'ID PENDAFTAR',id)) { if(!updateObjectBy_(GTCMS.V2_TABS.SIMPER_REGISTRATION,'ID PENDAFTAR',id,{STATUS:'Close','UPDATED AT':nowIso_()})) throw new Error('Status pendaftaran tidak berhasil ditutup.'); return false; }
  const prefix=unit==='LV'?'SIMPER-LV-':'SIMPER-BUS-';
  const prop=unit==='LV'?GTCMS.SIMPER_HOLDER_COUNTER_LV_PROPERTY:GTCMS.SIMPER_HOLDER_COUNTER_BUS_PROPERTY;
  const oldHolderCounter=PropertiesService.getScriptProperties().getProperty(prop);
  const idSimper=prefix+v2NextSequence_(prefix,holderTab,'ID SIMPER',prop);
  const nik=String(v2Pick_(registration,['NIK']));
  const dept=String(v2Pick_(registration,['DEPARTEMENT']));
  const emp=v2GetEmployeeByNik_(nik);
  let status=emp?(v2EmployeeStatus_(emp)||'AKTIF'):'AKTIF';
  const closeDate=unit==='LV'?String(v2Pick_(registration,['TANGGAL PRAKTEK LULUS'])||todayIso_()).slice(0,10):String(v2Pick_(registration,['TANGGAL BASO DIPERBARUI'])||todayIso_()).slice(0,10);
  let holderRow=0;
  try {
    appendObject_(holderTab,{
      NO:v2NextNo_(holderTab),'NI KARYAWAN':nik,'ID SIMPER':idSimper,NAMA:v2Pick_(registration,['NAMA']),DEPARTEMEN:dept,
      JABATAN:v2Pick_(registration,['JABATAN']),PERUSAHAAN:'PT.GPE','TANGGAL MASUK':closeDate,'JENIS SIM':'','EXP SIMPOL':'','EXP DAY SIMPOL':'',
      'TYPE SIMPER':'F','EXP SIMPER':'','EXP DAY SIMPER':'',STATUS:status,'ID PENDAFTAR':id,'STATUS OVERRIDE':'','UPDATED AT':nowIso_()
    });
    holderRow=getSheetOrThrow_(holderTab).getLastRow();
    if(!updateObjectBy_(GTCMS.V2_TABS.SIMPER_REGISTRATION,'ID PENDAFTAR',id,{STATUS:'Close','UPDATED AT':nowIso_()})) throw new Error('Data pendaftaran tidak berhasil ditutup.');
    return true;
  } catch(err) {
    if(holderRow) { try { getSheetOrThrow_(holderTab).deleteRow(holderRow); } catch(rollbackErr) { console.error('Rollback pemegang SIMPER gagal: '+rollbackErr.message); } }
    try { const props=PropertiesService.getScriptProperties(); if(oldHolderCounter===null) props.deleteProperty(prop); else props.setProperty(prop,oldHolderCounter); } catch(rollbackErr) { console.error('Rollback counter ID SIMPER gagal: '+rollbackErr.message); }
    throw err;
  }
}

function v2EmployeeStatusMap_() {
  const map=new Map();
  readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).forEach(raw=>{
    const emp=employeeDto_(raw),nik=String(emp.NIK||'').trim();
    if(!nik)return;
    const status=v2EmployeeStatus_(emp);
    map.set(nik,status==='NON AKTIF'?'NON AKTIF':'AKTIF');
  });
  return map;
}
function v2SyncSimperHolderStatuses_() {
  const employeeStatus=v2EmployeeStatusMap_();
  let changed=0;
  [GTCMS.V2_TABS.SIMPER_LV_HOLDERS,GTCMS.V2_TABS.SIMPER_BUS_HOLDERS].forEach(tab=>{
    const sheet=getSheetOrThrow_(tab),lastRow=sheet.getLastRow(),lastCol=sheet.getLastColumn();
    if(lastRow<2||lastCol<1)return;
    const headers=sheet.getRange(1,1,1,lastCol).getDisplayValues()[0],map={};
    headers.forEach((h,i)=>{if(h)map[normalizeHeader_(h)]=i;});
    const nikCol=map[normalizeHeader_('NI KARYAWAN')],statusCol=map[normalizeHeader_('STATUS')],overrideCol=map[normalizeHeader_('STATUS OVERRIDE')];
    if(nikCol===undefined||statusCol===undefined)return;
    const rows=sheet.getRange(2,1,lastRow-1,lastCol).getDisplayValues(),statusValues=[];let tabChanged=0;
    rows.forEach(values=>{
      if(!values.some(v=>String(v||'').trim())){statusValues.push([values[statusCol]||'']);return;}
      const override=overrideCol===undefined?'':String(values[overrideCol]||'').trim().toUpperCase();
      const nik=String(values[nikCol]||'').trim();
      const desired=['AKTIF','NON AKTIF'].includes(override)?override:(employeeStatus.get(nik)||'AKTIF');
      const current=String(values[statusCol]||'').trim().toUpperCase();
      if(desired!==current){changed++;tabChanged++;}
      statusValues.push([desired]);
    });
    // Satu operasi tulis per tab lebih cepat dibanding setValue untuk setiap pemegang.
    if(statusValues.length&&tabChanged)sheet.getRange(2,statusCol+1,statusValues.length,1).setValues(statusValues);
  });
  return changed;
}
function v2SyncLvHolderStatuses_() { return v2SyncSimperHolderStatuses_(); }

function listSimperHolders(unit,params) {
  assertAuthorizedUser_(); params=params||{}; unit=String(unit||'').toUpperCase();
  if(!GTCMS.SIMPER_UNITS.includes(unit))throw new Error('Unit SIMPER tidak valid.');
  withScriptLock_(()=>v2SyncSimperHolderStatuses_());
  const tab=unit==='LV'?GTCMS.V2_TABS.SIMPER_LV_HOLDERS:GTCMS.V2_TABS.SIMPER_BUS_HOLDERS;
  let rows=readObjects_(tab).map(r=>{
    const expSimPol=v2DateIso_(v2Pick_(r,['EXP SIMPOL'])),expSimper=v2DateIso_(v2Pick_(r,['EXP SIMPER']));
    return {...r,'EXP SIMPOL':expSimPol,'EXP SIMPER':expSimper,'TANGGAL MASUK':v2DateIso_(v2Pick_(r,['TANGGAL MASUK'])),'EXP DAY SIMPOL':v2ExpiryText_(expSimPol),'EXP DAY SIMPER':v2ExpiryText_(expSimper)};
  });
  const q=String(params.search||'').toLowerCase().trim();
  if(q)rows=rows.filter(r=>[v2Pick_(r,['NI KARYAWAN']),v2Pick_(r,['ID SIMPER']),v2Pick_(r,['NAMA']),v2Pick_(r,['DEPARTEMEN']),v2Pick_(r,['JABATAN'])].join(' ').toLowerCase().includes(q));
  if(params.status)rows=rows.filter(r=>String(v2Pick_(r,['STATUS'])).toUpperCase()===String(params.status).toUpperCase());
  const total=rows.length; rows=sortObjects_(rows,params.sortBy||'TANGGAL MASUK',params.sortDir||'desc',['NI KARYAWAN','ID SIMPER','NAMA','DEPARTEMEN','JABATAN','TANGGAL MASUK','STATUS']);
  const page=Math.max(1,Number(params.page||1)),size=Math.min(100,Math.max(1,Number(params.pageSize||25))),start=(page-1)*size;
  return {rows:rows.slice(start,start+size),total:total,page:page,pageSize:size};
}

function v2ExpiryText_(date) {
  if(!date)return '';
  const diff=Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(todayIso_()+'T00:00:00Z'))/86400000);
  if(diff>1)return diff+' HARI LAGI EXPIRED';
  if(diff===1)return '1 HARI LAGI EXPIRED';
  if(diff===0)return 'EXPIRED HARI INI';
  return 'EXPIRED '+Math.abs(diff)+' HARI';
}

function updateSimperHolder(unit,applicantId,payload) {
  assertAdminTrainer_(); payload=payload||{}; unit=String(unit||'').toUpperCase();
  if(!GTCMS.SIMPER_UNITS.includes(unit))throw new Error('Unit SIMPER tidak valid.');
  const tab=unit==='LV'?GTCMS.V2_TABS.SIMPER_LV_HOLDERS:GTCMS.V2_TABS.SIMPER_BUS_HOLDERS;
  const existing=getObjectBy_(tab,'ID PENDAFTAR',applicantId);
  if(!existing)throw new Error('Data pemegang SIMPER tidak ditemukan.');
  const updates={};
  const textFields={nik:'NI KARYAWAN',simperId:'ID SIMPER',name:'NAMA',department:'DEPARTEMEN',position:'JABATAN',company:'PERUSAHAAN',typeSimper:'TYPE SIMPER'};
  Object.keys(textFields).forEach(key=>{
    if(payload[key]!==undefined){const value=String(payload[key]||'').trim();if(key!=='typeSimper'&&!value)throw new Error(textFields[key]+' wajib diisi.');if(value.length>180)throw new Error(textFields[key]+' terlalu panjang.');updates[textFields[key]]=value;}
  });
  if(payload.department!==undefined && !GTCMS.SIMPER_DEPARTMENTS.some(d=>d.name===updates.DEPARTEMEN)) throw new Error('Department tidak valid.');
  if(payload.jenisSim!==undefined){const value=String(payload.jenisSim||'').trim();if(value&&!GTCMS.SIMPER_JENIS_SIM.includes(value))throw new Error('Jenis SIM tidak valid.');updates['JENIS SIM']=value;}
  const dateFields={entryDate:'TANGGAL MASUK',expSimpol:'EXP SIMPOL',expSimper:'EXP SIMPER'};
  Object.keys(dateFields).forEach(key=>{if(payload[key]!==undefined){const value=String(payload[key]||'').trim();updates[dateFields[key]]=value?parseDateIso_(value,dateFields[key]):'';}});
  const oldNik=String(v2Pick_(existing,['NI KARYAWAN'])||'').trim();
  const newNik=String(updates['NI KARYAWAN']!==undefined?updates['NI KARYAWAN']:oldNik).trim();
  const nikChanged=newNik!==oldNik;
  if(payload.status!==undefined){
    const status=String(payload.status||'').trim().toUpperCase();
    if(!['AKTIF','NON AKTIF'].includes(status))throw new Error('Status hanya dapat AKTIF atau NON AKTIF.');
    // Membuka dan menyimpan field lain tidak boleh otomatis mengunci status sebagai override.
    // Override dibuat hanya jika Admin benar-benar mengganti Status yang tampil.
    if(status!==String(v2Pick_(existing,['STATUS'])||'').trim().toUpperCase()){
      updates.STATUS=status;updates['STATUS OVERRIDE']=status;
    }else if(nikChanged){
      // NIK yang berubah harus mengikuti status Master Data untuk NIK yang baru.
      updates['STATUS OVERRIDE']='';
    }
  }else if(nikChanged){
    updates['STATUS OVERRIDE']='';
  }
  updates['UPDATED AT']=nowIso_();
  return withScriptLock_(()=>{
    if(!updateObjectBy_(tab,'ID PENDAFTAR',applicantId,updates))throw new Error('Data pemegang SIMPER gagal diperbarui.');
    v2SyncSimperHolderStatuses_();
    return {success:true,message:'Seluruh perubahan data pemegang SIMPER berhasil disimpan.'};
  });
}
function resetSimperHolderStatusToMaster(unit,applicantId) {
  assertAdminTrainer_(); unit=String(unit||'').toUpperCase();
  if(!GTCMS.SIMPER_UNITS.includes(unit))throw new Error('Unit SIMPER tidak valid.');
  const tab=unit==='LV'?GTCMS.V2_TABS.SIMPER_LV_HOLDERS:GTCMS.V2_TABS.SIMPER_BUS_HOLDERS;
  return withScriptLock_(()=>{
    if(!updateObjectBy_(tab,'ID PENDAFTAR',applicantId,{'STATUS OVERRIDE':'','UPDATED AT':nowIso_()}))throw new Error('Data pemegang SIMPER tidak ditemukan.');
    v2SyncSimperHolderStatuses_();
    return {success:true,message:'Status pemegang SIMPER kembali mengikuti Master Data Karyawan. Jika NIK tidak ditemukan, status default AKTIF.'};
  });
}
function resetSimperLvStatusToMaster(applicantId) { return resetSimperHolderStatusToMaster('LV',applicantId); }

function saveSimperRatioUnit(department,unitCount) {
  assertAuthorizedUser_();
  const dept=String(department||'').trim(); if(!GTCMS.SIMPER_DEPARTMENTS.some(d=>d.name===dept))throw new Error('Department tidak valid.');
  const n=Number(unitCount); if(!Number.isInteger(n)||n<0)throw new Error('Jumlah Unit LV harus berupa bilangan bulat minimal 0.');
  return withScriptLock_(()=>{
    const tab=GTCMS.V2_TABS.SIMPER_RATIO_LV, info=getHeaderMap_(tab), rows=readObjects_(tab), row=rows.find(r=>String(v2Pick_(r,['DEPARTMENT']))===dept);
    if(!row)throw new Error('Baris Department tidak ditemukan di Rasio Populasi SIMPER LV.');
    const index=rows.indexOf(row)+2; info.sheet.getRange(index,info.map[normalizeHeader_('UNIT LV')]).setValue(n);
    info.sheet.getRange(index,info.map[normalizeHeader_('UPDATED AT')]).setValue(nowIso_());info.sheet.getRange(index,info.map[normalizeHeader_('UPDATED BY')]).setValue(Session.getActiveUser().getEmail()||'Admin Trainer');
    return {success:true,message:'Jumlah Unit LV berhasil diperbarui.'};
  });
}


function saveSimperRatioMaxMp(department,maxMp) {
  assertAdminTrainer_();
  const dept=String(department||'').trim(),n=Number(maxMp);
  if(!GTCMS.SIMPER_DEPARTMENTS.some(d=>d.name===dept))throw new Error('Department tidak valid.');
  if(!Number.isInteger(n)||n<0)throw new Error('Max MP harus berupa bilangan bulat minimal 0.');
  return withScriptLock_(()=>{
    const tab=GTCMS.V2_TABS.SIMPER_RATIO_LV,info=getHeaderMap_(tab),rows=readObjects_(tab),row=rows.find(r=>String(v2Pick_(r,['DEPARTMENT']))===dept);
    if(!row)throw new Error('Baris Department tidak ditemukan.');
    const index=rows.indexOf(row)+2,col=info.map[normalizeHeader_('MAX MP')];
    if(!col)throw new Error('Kolom MAX MP tidak tersedia. Jalankan Setup Database.');
    info.sheet.getRange(index,col).setValue(n);
    const updated=info.map[normalizeHeader_('UPDATED AT')],by=info.map[normalizeHeader_('UPDATED BY')];
    if(updated)info.sheet.getRange(index,updated).setValue(nowIso_());if(by)info.sheet.getRange(index,by).setValue(getAuthenticatedUserProfile_().username);
    return {success:true,message:'Max MP '+dept+' berhasil diperbarui.'};
  });
}

function getSimperRatioLv() {
  assertAuthorizedUser_();
  return withScriptLock_(()=>{
    v2SyncSimperHolderStatuses_();
    const ratioRows=readObjects_(GTCMS.V2_TABS.SIMPER_RATIO_LV),holders=readObjects_(GTCMS.V2_TABS.SIMPER_LV_HOLDERS);
    const latest={};
    holders.forEach(r=>{const nik=String(v2Pick_(r,['NI KARYAWAN'])).trim();if(!nik)return;const updated=String(v2Pick_(r,['UPDATED AT'])||'');const entered=String(v2DateIso_(v2Pick_(r,['TANGGAL MASUK']))||'');const stamp=updated+'|'+entered;if(!latest[nik]||stamp>=latest[nik].stamp)latest[nik]={row:r,stamp};});
    const actual={};
    Object.values(latest).forEach(x=>{const r=x.row;if(String(v2Pick_(r,['STATUS'])).toUpperCase()!=='AKTIF')return;const d=String(v2Pick_(r,['DEPARTEMEN']));actual[d]=(actual[d]||0)+1;});
    const info=getHeaderMap_(GTCMS.V2_TABS.SIMPER_RATIO_LV),derived=[];
    const rows=ratioRows.map((r,index)=>{
      const department=String(v2Pick_(r,['DEPARTMENT'])),units=Number(v2Pick_(r,['UNIT LV'])||0);
      const configured=v2Pick_(r,['MAX MP']),max=configured===''||configured===null||configured===undefined?units*3:Math.max(0,Number(configured)||0);
      const act=actual[department]||0,delta=max-act,remarks=delta>0?'Kurang':delta<0?'Melebihi':'Tercukupi';
      derived.push([act,delta<0?'+'+Math.abs(delta):delta,remarks]);
      return {company:'PT.GPE',department,unitLv:units,maxMp:max,actualMp:act,quota:delta<0?'+'+Math.abs(delta):delta,quotaValue:delta,remarks};
    });
    // Simpan tiga kolom hasil kalkulasi dalam satu operasi batch, bukan 3 x jumlah departemen.
    const actualCol=info.map[normalizeHeader_('ACTUAL MP')],quotaCol=info.map[normalizeHeader_('QUOTA')],remarksCol=info.map[normalizeHeader_('REMARKS')];
    if(derived.length&&actualCol&&quotaCol===actualCol+1&&remarksCol===quotaCol+1){
      info.sheet.getRange(2,actualCol,derived.length,3).setValues(derived);
    }else if(derived.length){
      derived.forEach((values,index)=>['ACTUAL MP','QUOTA','REMARKS'].forEach((key,j)=>{const col=info.map[normalizeHeader_(key)];if(col)info.sheet.getRange(index+2,col).setValue(values[j]);}));
    }
    const totalUnits=rows.reduce((n,r)=>n+r.unitLv,0),totalMax=rows.reduce((n,r)=>n+r.maxMp,0),totalActual=rows.reduce((n,r)=>n+r.actualMp,0),totalDelta=totalMax-totalActual;
    rows.push({company:'PT.GPE',department:'TOTAL',unitLv:totalUnits,maxMp:totalMax,actualMp:totalActual,quota:totalDelta<0?'+'+Math.abs(totalDelta):totalDelta,quotaValue:totalDelta,remarks:totalDelta>0?'Net Kurang':totalDelta<0?'Net Melebihi':'Net Tercukupi'});
    return rows;
  });
}

function getSimperOverview(params) {
  assertAuthorizedUser_(); params=params||{};
  const period=v2ParsePeriod_(params);
  let regs=v2FilterDate_(readObjects_(GTCMS.V2_TABS.SIMPER_REGISTRATION),'TGL PENGAJUAN',period);
  const holdersLv=readObjects_(GTCMS.V2_TABS.SIMPER_LV_HOLDERS),holdersBus=readObjects_(GTCMS.V2_TABS.SIMPER_BUS_HOLDERS);
  const theoryPass=regs.filter(r=>v2Pick_(r,['HASIL TES TEORI 1'])==='Lulus'||v2Pick_(r,['HASIL TES TEORI 2'])==='Lulus').length;
  const practicalPass=regs.filter(r=>['HASIL TES PRAKTEK 1','HASIL TES PRAKTEK 2','HASIL TES PRAKTEK 3'].some(k=>v2Pick_(r,[k])==='Lulus')).length;
  const retest=regs.filter(r=>['HASIL TES TEORI 2','HASIL TES PRAKTEK 2','HASIL TES PRAKTEK 3'].some(k=>String(v2Pick_(r,[k])||'').trim()!=='')).length;
  const process=regs.filter(r=>String(v2Pick_(r,['STATUS'])).toLowerCase()!=='close'&&!String(v2Pick_(r,['STATUS'])).toLowerCase().includes('tidak memenuhi')).length;
  const latestTheory=regs.map(r=>String(v2Pick_(r,['HASIL TES TEORI 2'])||v2Pick_(r,['HASIL TES TEORI 1'])||'Belum Diisi'));
  const latestPractical=regs.map(r=>String(v2Pick_(r,['HASIL TES PRAKTEK 3'])||v2Pick_(r,['HASIL TES PRAKTEK 2'])||v2Pick_(r,['HASIL TES PRAKTEK 1'])||'Belum Diisi'));
  const theoryResult={'Lulus':latestTheory.filter(x=>x==='Lulus').length,'Tidak Lulus':latestTheory.filter(x=>x==='Tidak Lulus').length,'Belum Diisi':latestTheory.filter(x=>x==='Belum Diisi').length};
  const practicalResult={'Lulus':latestPractical.filter(x=>x==='Lulus').length,'Tidak Lulus':latestPractical.filter(x=>x==='Tidak Lulus').length,'Belum Diisi':latestPractical.filter(x=>x==='Belum Diisi').length};
  return {period:period,kpis:{total:regs.length,lv:regs.filter(r=>v2Pick_(r,['UNIT'])==='LV').length,bus:regs.filter(r=>v2Pick_(r,['UNIT'])==='BUS').length,inProgress:process,theoryPass,practicalPass,holdersLv:new Set(holdersLv.map(r=>String(v2Pick_(r,['NI KARYAWAN']))).filter(Boolean)).size,holdersBus:new Set(holdersBus.map(r=>String(v2Pick_(r,['NI KARYAWAN']))).filter(Boolean)).size,retest},byUnit:v2CountBy_(regs,'UNIT'),byStatus:v2CountBy_(regs,'STATUS'),theoryResult,practicalResult,trendDaily:v2DateBuckets_(regs,'TGL PENGAJUAN','daily'),trendWeekly:v2DateBuckets_(regs,'TGL PENGAJUAN','weekly'),trendMonthly:v2DateBuckets_(regs,'TGL PENGAJUAN','monthly'),quotaLv:getSimperRatioLv()};
}


/* -------------------------- SIMPER schedule reminders ---------------------- */
function getSimperReminderStatus() {
  assertAuthorizedUser_();
  const triggers=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='simperDailyReminderTrigger');
  const props=PropertiesService.getScriptProperties();
  const recipients=String(props.getProperty(GTCMS.ALLOWED_USERS_PROPERTY)||'').split(/[;,\n]/).map(x=>x.trim()).filter(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
  const ownerEmail=String(props.getProperty(GTCMS.SIMPER_REMINDER_OWNER_PROPERTY)||'');
  const currentEmail=Session.getEffectiveUser().getEmail()||Session.getActiveUser().getEmail()||'';
  return {active:triggers.length>0||!!ownerEmail,triggerCount:triggers.length,hour:GTCMS.SIMPER_REMINDER_HOUR||6,timezone:GTCMS.TIME_ZONE,recipientCount:recipients.length,lastSent:props.getProperty(GTCMS.SIMPER_REMINDER_LAST_SENT_PROPERTY)||'',ownerEmail:ownerEmail,ownedByCurrentUser:!!ownerEmail&&ownerEmail.toLowerCase()===currentEmail.toLowerCase()};
}

function installSimperReminderTrigger() {
  assertAuthorizedUser_();
  const props=PropertiesService.getScriptProperties();
  const recipients=String(props.getProperty(GTCMS.ALLOWED_USERS_PROPERTY)||'').split(/[;,\n]/).map(x=>x.trim()).filter(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
  if(!recipients.length) throw new Error('Isi GTCMS_ALLOWED_EMAILS dengan email Admin Trainer yang valid sebelum mengaktifkan reminder.');
  const currentEmail=Session.getEffectiveUser().getEmail()||Session.getActiveUser().getEmail()||'';
  if(!currentEmail) throw new Error('Email akun pengelola trigger tidak dapat diverifikasi. Aktifkan reminder melalui akun Google Workspace Admin Trainer.');
  return withScriptLock_(()=>{
    const ownerEmail=String(props.getProperty(GTCMS.SIMPER_REMINDER_OWNER_PROPERTY)||'');
    if(ownerEmail&&ownerEmail.toLowerCase()!==currentEmail.toLowerCase()) throw new Error('Reminder sudah dikelola oleh '+ownerEmail+'. Untuk mencegah email ganda, hanya akun pengelola tersebut yang dapat memperbarui atau menonaktifkan trigger.');
    // Meminta otorisasi MailApp saat Admin mengaktifkan trigger, bukan menunggu trigger pertama berjalan.
    MailApp.getRemainingDailyQuota();
    removeSimperReminderTrigger_();
    ScriptApp.newTrigger('simperDailyReminderTrigger').timeBased().everyDays(1).atHour(GTCMS.SIMPER_REMINDER_HOUR||6).inTimezone(GTCMS.TIME_ZONE).create();
    props.setProperty(GTCMS.SIMPER_REMINDER_OWNER_PROPERTY,currentEmail);
    return {success:true,message:'Reminder SIMPER otomatis diaktifkan oleh '+currentEmail+'. Ringkasan dikirim ke '+recipients.length+' email Admin Trainer setiap hari sekitar pukul '+String(GTCMS.SIMPER_REMINDER_HOUR||6).padStart(2,'0')+'.00 '+GTCMS.TIME_ZONE+'.'};
  });
}
function removeSimperReminderTrigger_() {
  ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='simperDailyReminderTrigger').forEach(t=>ScriptApp.deleteTrigger(t));
}

function removeSimperReminderTrigger() {
  assertAuthorizedUser_();
  const props=PropertiesService.getScriptProperties();
  const currentEmail=Session.getEffectiveUser().getEmail()||Session.getActiveUser().getEmail()||'';
  return withScriptLock_(()=>{
    const ownerEmail=String(props.getProperty(GTCMS.SIMPER_REMINDER_OWNER_PROPERTY)||'');
    if(ownerEmail&&ownerEmail.toLowerCase()!==currentEmail.toLowerCase()) throw new Error('Reminder dikelola oleh '+ownerEmail+'. Hubungi akun tersebut untuk menonaktifkan trigger.');
    removeSimperReminderTrigger_();
    props.deleteProperty(GTCMS.SIMPER_REMINDER_OWNER_PROPERTY);
    return {success:true,message:'Reminder SIMPER otomatis dinonaktifkan.'};
  });
}

function simperDailyReminderTrigger() {
  return sendSimperReminderDigest_(false);
}

function sendSimperReminderNow() {
  assertAuthorizedUser_();
  return sendSimperReminderDigest_(true);
}

function sendSimperReminderDigest_(force) {
  const props=PropertiesService.getScriptProperties();
  const now=new Date();
  const today=Utilities.formatDate(now,GTCMS.TIME_ZONE,'yyyy-MM-dd');
  if(!force&&props.getProperty(GTCMS.SIMPER_REMINDER_LAST_SENT_PROPERTY)===today) return {sent:false,message:'Reminder hari ini sudah dikirim.'};
  const recipientRaw=String(props.getProperty(GTCMS.ALLOWED_USERS_PROPERTY)||'');
  const recipients=Array.from(new Set(recipientRaw.split(/[;,\n]/).map(x=>x.trim()).filter(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))));
  if(!recipients.length) throw new Error('Tidak ada email Admin Trainer yang valid pada GTCMS_ALLOWED_EMAILS.');
  const rows=readObjects_(GTCMS.V2_TABS.SIMPER_REGISTRATION);
  const tests=[
    ['TGL TES TEORI 1','HASIL TES TEORI 1','Tes Teori 1'],['TGL TES TEORI 2','HASIL TES TEORI 2','Tes Teori 2'],
    ['TGL TES PRAKTEK 1','HASIL TES PRAKTEK 1','Tes Praktik 1'],['TGL TES PRAKTEK 2','HASIL TES PRAKTEK 2','Tes Praktik 2'],['TGL TES PRAKTEK 3','HASIL TES PRAKTEK 3','Tes Praktik 3']
  ];
  const dateToday=new Date(today+'T00:00:00Z');
  const events=[];
  rows.forEach(r=>{
    if(String(v2Pick_(r,['STATUS'])).toLowerCase()==='close'||String(v2Pick_(r,['STATUS'])).toLowerCase().includes('tidak memenuhi')) return;
    tests.forEach(t=>{
      const scheduled=v2DateIso_(v2Pick_(r,[t[0]]));
      const result=String(v2Pick_(r,[t[1]])||'').trim();
      if(!scheduled||result) return;
      const delta=Math.round((new Date(scheduled+'T00:00:00Z')-dateToday)/86400000);
      if(delta>7) return;
      if(delta>=0 && ![7,3,1,0].includes(delta)) return;
      events.push({id:v2Pick_(r,['ID PENDAFTAR']),name:v2Pick_(r,['NAMA']),nik:v2Pick_(r,['NIK']),unit:v2Pick_(r,['UNIT']),department:v2Pick_(r,['DEPARTEMENT']),test:t[2],date:scheduled,delta:delta,permit:v2Pick_(r,['ID MINE PERMIT'])});
    });
  });
  if(!events.length) return {sent:false,count:0,message:'Tidak ada jadwal pada checkpoint H-7/H-3/H-1/Hari H atau jadwal terlewat yang masih menunggu hasil.'};
  events.sort((a,b)=>a.date.localeCompare(b.date)||a.unit.localeCompare(b.unit)||a.name.localeCompare(b.name,'id'));
  const label=delta=>delta<0?'Terlambat '+Math.abs(delta)+' hari':delta===0?'Hari ini':delta===1?'Besok':'Dalam '+delta+' hari';
  const htmlRows=events.map(e=>`<tr><td>${v2Html_(e.id)}</td><td>${v2Html_(e.name)}<br><small>${v2Html_(e.nik)}</small></td><td>${v2Html_(e.unit)}</td><td>${v2Html_(e.test)}</td><td>${v2Html_(e.date)}</td><td><b>${v2Html_(label(e.delta))}</b></td></tr>`).join('');
  const html=`<div style="font-family:Arial,sans-serif;color:#21364d"><h2 style="color:#142E4D">G-TCMS · Reminder Jadwal SIMPER</h2><p>Berikut pengingat pada H-7, H-3, H-1, hari H, serta jadwal terlewat yang belum memiliki hasil tes.</p><table cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:13px"><thead><tr style="background:#142E4D;color:#fff"><th align="left">ID Pendaftar</th><th align="left">Karyawan</th><th align="left">Unit</th><th align="left">Tahap Tes</th><th align="left">Tanggal</th><th align="left">Pengingat</th></tr></thead><tbody>${htmlRows}</tbody></table><p style="font-size:11px;color:#6b7d90">Email otomatis G-TCMS · ${v2Html_(today)} · ${v2Html_(GTCMS.TIME_ZONE)}</p></div>`;
  const subject='G-TCMS | Reminder Jadwal SIMPER | '+today+' ('+events.length+' jadwal)';
  MailApp.sendEmail({to:recipients.join(','),subject:subject,htmlBody:html,body:'Terdapat '+events.length+' jadwal SIMPER yang perlu diperhatikan. Silakan buka aplikasi G-TCMS.'});
  props.setProperty(GTCMS.SIMPER_REMINDER_LAST_SENT_PROPERTY,today);
  return {sent:true,count:events.length,recipients:recipients.length,message:'Reminder berhasil dikirim ke '+recipients.length+' email Admin Trainer untuk '+events.length+' jadwal.'};
}

function v2Html_(value) {
  return String(value==null?'':value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
