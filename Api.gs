/** Public server-side API called by google.script.run. */
function getAppInit() {
  assertAuthorizedUser_();
  const profile = getAuthenticatedUserProfile_();
  const isAdminTrainer = String(profile.role || '') === 'Admin Trainer';
  const visibleNavigation = (GTCMS.NAVIGATION || []).map(group => ({...group,items:(group.items||[]).filter(item => item.active && (isAdminTrainer || gtcmsRolePermission_(profile.role,item.id).VIEW))})).filter(group => group.items.length);
  // Database disiapkan satu kali per versi skema, bukan pada setiap login.
  // Setelah marker versi tersedia, Login hanya mengambil data yang dibutuhkan Dashboard.
  if (isAdminTrainer) {
    const setupProperty = GTCMS.DATABASE_SETUP_VERSION_PROPERTY || 'GTCMS_DATABASE_SETUP_VERSION';
    const setupVersion = GTCMS.DATABASE_SETUP_VERSION || GTCMS.VERSION;
    if (String(PropertiesService.getScriptProperties().getProperty(setupProperty) || '') !== setupVersion) setupDatabase();
  }
  const properties = PropertiesService.getScriptProperties();
  return {
    appName: GTCMS.APP_NAME,
    shortName: GTCMS.APP_SHORT_NAME,
    version: GTCMS.VERSION,
    tagline: GTCMS.TAGLINE,
    profile: profile,
    timeZone: GTCMS.TIME_ZONE,
    sourceCacheTtlSeconds: GTCMS.SOURCE_CACHE_TTL_SECONDS || 45,
    today: todayIso_(),
    navigation: visibleNavigation,
    restrictedRoleLanding: visibleNavigation.length === 0,
    options: visibleNavigation.length ? getGtcmsOptions_() : {},
    employeeWritebackEnabled: String(properties.getProperty(GTCMS.EMPLOYEE_WRITEBACK_PROPERTY) || '').toLowerCase() === 'true',
    versatilityWritebackEnabled: String(properties.getProperty(GTCMS.VERSATILITY_WRITEBACK_PROPERTY) || '').toLowerCase() === 'true',
    logoDataUri: '' // Logo statis dipanaskan oleh getLoginAssets() dan cache IndexedDB browser
  };
}

function getLogoDataUri_() {
  try {
    const blob = DriveApp.getFileById(GTCMS.LOGO_FILE_ID).getBlob();
    const contentType = blob.getContentType() || 'image/png';
    const bytes = Utilities.base64Encode(blob.getBytes());
    return 'data:' + contentType + ';base64,' + bytes;
  } catch (err) {
    console.warn('Logo belum dapat dimuat: ' + err.message);
    return '';
  }
}

function dashboardReadOptional_(sheetName) {
  try { return sheetName ? readObjects_(sheetName) : []; }
  catch (err) { console.warn('Dashboard: sheet '+sheetName+' belum tersedia: '+(err.message||err)); return []; }
}
function dashboardReadSourceOptional_(sheetName) {
  try { return sheetName ? readSourceObjects_(sheetName) : []; }
  catch (err) { console.warn('Dashboard: sumber '+sheetName+' belum tersedia: '+(err.message||err)); return []; }
}
function dashboardNumericValue_(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const number=Number(String(value).trim().replace(',','.'));
  return Number.isFinite(number)?number:null;
}
function dashboardCountFiniteAverage_(rows, field) {
  const values=(rows||[]).map(r=>dashboardNumericValue_(r[field])).filter(n=>n!==null);
  return values.length?Math.round(values.reduce((a,b)=>a+b,0)/values.length*100)/100:0;
}

function getDashboardData() {
  assertAuthorizedUser_();
  const candidates = readObjects_(GTCMS.TABS.CANDIDATES).filter(r => !isDeleted_(r));
  const practical = readObjects_(GTCMS.TABS.PRACTICAL_TESTS);
  const cards = readObjects_(GTCMS.TABS.ORIENTATION_CARDS);
  const refresh = readObjects_(GTCMS.TABS.REFRESH);
  const closes = readObjects_(GTCMS.TABS.ORIENTATION_CLOSE);
  const training = readObjects_(GTCMS.TABS.TRAINING_MASTER).filter(r => !isDeleted_(r));
  const programs = readObjects_(GTCMS.TABS.TRAINING_PROGRAMS).filter(r => !isDeleted_(r));
  const attendance = readObjects_(GTCMS.TABS.TRAINING_ATTENDANCE);
  const orientationAttendance = readObjects_(GTCMS.TABS.ORIENTATION_ATTENDANCE);
  const recruitmentMaster = buildRecruitmentMaster_(candidates, practical, cards, refresh, closes, orientationAttendance);
  const latestCandidates = recruitmentMaster.slice(0, 8);
  const statusCounts = countBy_(training, 'Status');
  const programTypeCounts = countBy_(training, 'Training Code');

  // Ringkasan seluruh modul aktif G-TCMS V2.0. Pembacaan opsional agar Dashboard
  // tetap terbuka bila salah satu sheet belum pernah digunakan/dibuat.
  const v2InductionRows = dashboardReadOptional_(GTCMS.V2_TABS.INDUCTION);
  const v2VersatilityRows = dashboardReadSourceOptional_(GTCMS.SOURCE_VERSATILITY_SHEET);
  const v2MentoringMaster = dashboardReadOptional_(GTCMS.V2_TABS.MENTORING_MASTER);
  const v2MentoringRecap = dashboardReadOptional_(GTCMS.V2_TABS.MENTORING_RECAP);
  const v2SimulatorRows = dashboardReadOptional_(GTCMS.V2_TABS.SIMULATOR);
  const v2SimperRows = dashboardReadOptional_(GTCMS.V2_TABS.SIMPER_REGISTRATION);
  const v2SimperLvHolders = dashboardReadOptional_(GTCMS.V2_TABS.SIMPER_LV_HOLDERS);
  const v2SimperBusHolders = dashboardReadOptional_(GTCMS.V2_TABS.SIMPER_BUS_HOLDERS);
  const v2SimperMovingRows = dashboardReadOptional_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION);
  const inductionAssessments = v2InductionRows.filter(r => String(r['ASSESSMENT ID'] || '').trim());
  const inductionScores = inductionAssessments.map(r => dashboardNumericValue_(r['NILAI ASSESSMENT'])).filter(n => n !== null);
  const inductionManual = v2InductionRows.filter(r => String(r['METODE INPUT'] || '').trim().toLowerCase() === 'manual');
  const mentoringDone = v2MentoringMaster.filter(r => String(r['TRAINER'] || '').trim() || String(r['TANGGAL MENTORING'] || '').trim());
  const simperMovingStatus = countBy_(v2SimperMovingRows,'Status');
  const simperRegistrationStatus = countBy_(v2SimperRows,'STATUS');
  const simulatorStatus = countBy_(v2SimulatorRows,'STATUS');
  const inductionLatest = v2InductionRows.slice().map(r=>({...r,__date:normalizeGtcmsDate_(r['TANGGAL INDUKSI'])})).sort((a,b)=>String(b.__date||'').localeCompare(String(a.__date||''))).slice(0,6).map(r=>({
    nik:r.NIK||'',name:r.NAMA||'',position:r.JABATAN||'',department:r.DEPARTEMEN||'',trainer:r.TRAINER||'',date:r.__date||'',score:r['NILAI ASSESSMENT']??'',method:r['METODE INPUT']||''
  }));
  const orientationPresent = orientationAttendance.filter(r => String(r['Status Kehadiran'] || '').trim().toLowerCase() === 'hadir');
  const v2Summary = {
    versatilityTotal:v2VersatilityRows.length,
    orientationAttendanceTotal:orientationAttendance.length,
    orientationAttendancePresent:orientationPresent.length,
    inductionTotal:v2InductionRows.length,
    inductionAssessmentCount:inductionAssessments.length,
    inductionScoredCount:inductionScores.length,
    inductionManualCount:inductionManual.length,
    inductionAverageScore:inductionScores.length?Math.round(inductionScores.reduce((a,b)=>a+b,0)/inductionScores.length*100)/100:0,
    inductionByMethod:countBy_(v2InductionRows,'METODE INPUT'),
    inductionLatest:inductionLatest,
    mentoringMasterTotal:v2MentoringMaster.length,
    mentoringCompleted:mentoringDone.length,
    mentoringRecapTotal:v2MentoringRecap.length,
    mentoringAverageScore:dashboardCountFiniteAverage_(v2MentoringRecap,'NILAI'),
    simulatorTotal:v2SimulatorRows.length,
    simulatorByStatus:simulatorStatus,
    simperRegistrationTotal:v2SimperRows.length,
    simperRegistrationByStatus:simperRegistrationStatus,
    simperHoldersTotal:v2SimperLvHolders.length+v2SimperBusHolders.length,
    simperHoldersActive:v2SimperLvHolders.concat(v2SimperBusHolders).filter(r=>String(r.STATUS||'').trim().toUpperCase()==='AKTIF').length,
    simperMovingTotal:v2SimperMovingRows.length,
    simperMovingByStatus:simperMovingStatus
  };
  const response = {
    employees: getEmployeeCount_(),
    candidates: candidates.length,
    candidatesInterviewed: candidates.length,
    candidatesPractical: recruitmentMaster.filter(r => Boolean(r.practicalDate)).length,
    orientationActive: recruitmentMaster.filter(r => r.progress === 'Orientasi Hari ke-X').length,
    orientationAttendanceRecords: orientationAttendance.length,
    orientationAttendancePresent: orientationPresent.length,
    trainingPrograms: programs.length,
    trainingParticipants: training.length,
    trainingContinue: statusCounts.Continue || 0,
    trainingClose: statusCounts.Close || 0,
    trainingHold: statusCounts.Hold || 0,
    trainingCancel: statusCounts.Cancel || 0,
    attendanceRecords: attendance.length,
    recruitmentStages: buildStageCounts_(recruitmentMaster),
    trainingCodeCounts: programTypeCounts,
    v2: v2Summary,
    latestCandidates: latestCandidates
  };
  const profile=getAuthenticatedUserProfile_();
  if (profile && profile.role === 'Guest') {
    response.latestCandidates=[];
    response.v2.inductionLatest=[];
  }
  return response;
}

function countBy_(rows, key) {
  return rows.reduce((acc, row) => {
    const value = String(row[key] || 'Belum Diisi');
    acc[value] = (acc[value] || 0) + 1;
    return acc;
  }, {});
}

function getEmployeeCount_() {
  try { return readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).length; }
  catch (e) { return 0; }
}

function employeeDto_(row) {
  const fields = [
    ['NIK',['NIK','NI Karyawan','Employee ID']],['Nama Karyawan',['Nama Karyawan','Nama','Employee Name']],
    ['Departemen',['Departemen','Department']],['Gol. Staff / Non Staff',['Gol. Staff / Non Staff','Gol Staff Non Staff','Golongan']],
    ['Jabatan Akhir',['Jabatan Akhir','Jabatan','Position']],['Lokal / Non Lokal',['Lokal / Non Lokal','Kategori Karyawan']],
    ['Kota / Kab. POH',['Kota / Kab. POH','Kota Kab POH','POH']],['DOH',['DOH','Date of Hire','Tanggal Masuk']],
    ['Masa Kerja',['Masa Kerja','Length of Service']],['Alasan Resign',['Alasan Resign']],['Resign Date',['Resign Date','Tanggal Resign']],
    ['Cuti Periodik (Roster)',['Cuti Periodik (Roster)','Cuti Periodik','Roster']],['Mess/Non Mess',['Mess/Non Mess','Mess Non Mess']],
    ['Nama Mess',['Nama Mess']],['Status Kerja',['Status Kerja','Employment Status']],['Pendidikan Terakhir',['Pendidikan Terakhir','Pendidikan']],
    ['Agama',['Agama']],['Jenis Kelamin',['Jenis Kelamin','Gender']],['Tempat Lahir',['Tempat Lahir']],
    ['Tanggal Lahir',['Tanggal Lahir','Date of Birth']],['Usia / Umur',['Usia / Umur','Usia','Umur']],['No SIM',['No SIM','Nomor SIM']],
    ['NIK KTP',['NIK KTP','Nomor KTP']],['Alamat Karyawan',['Alamat Karyawan','Alamat']],['Provinsi',['Provinsi']],
    ['Kota / Kabupaten Asal',['Kota / Kabupaten Asal','Kota Kabupaten Asal']],['Kecamatan',['Kecamatan']],['Desa/Kelurahan',['Desa/Kelurahan','Desa Kelurahan']],
    ['Email',['Email']],['No. Telp',['No. Telp','No Telp','Telepon']],['Nama Kontak Emergency',['Nama Kontak Emergency','Emergency Contact Name']],
    ['No. Kontak Emergency',['No. Kontak Emergency','Nomor Kontak Emergency','Emergency Contact Number']],
    ['Status Aktif / Non Aktif',['Status Aktif / Non Aktif','Status Aktif Non Aktif']]
  ];
  const dto = {};
  fields.forEach(([label, aliases]) => dto[label] = pickValue_(row, aliases));
  return dto;
}

function listEmployees(params) {
  assertAuthorizedUser_();
  params = params || {};
  const q = String(params.search || '').toLowerCase().trim();
  const page = Math.max(1, Number(params.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize || GTCMS.PAGE_SIZE)));
  const rows = readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).map(employeeDto_);
  const filtered = q ? rows.filter(r => [r.NIK,r['Nama Karyawan'],r.Departemen,r['Jabatan Akhir']].join(' ').toLowerCase().includes(q)) : rows;
  const sorted = sortObjects_(filtered, params.sortBy, params.sortDir, ['NIK','Nama Karyawan','Departemen','Jabatan Akhir']);
  const start = (page - 1) * pageSize;
  // Privasi: daftar hanya mengirim kolom ringkas. Field sensitif diminta melalui getEmployeeDetail.
  const summaryRows = sorted.slice(start, start + pageSize).map((r, index) => ({
    'No.': start + index + 1,
    NIK:r.NIK, 'Nama Karyawan':r['Nama Karyawan'], Departemen:r.Departemen, 'Jabatan Akhir':r['Jabatan Akhir']
  }));
  return { rows: summaryRows, total: filtered.length, page: page, pageSize: pageSize };
}

function searchEmployees(query) {
  assertAuthorizedUser_();
  const q = String(query || '').toLowerCase().trim();
  if (q.length < 2) return [];
  const rows = readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).map(employeeDto_);
  return rows.filter(r => [r.NIK,r['Nama Karyawan'],r.Departemen,r['Jabatan Akhir']].join(' ').toLowerCase().includes(q))
    .slice(0, 15).map(r => ({ nik: r.NIK, name: r['Nama Karyawan'], position: r['Jabatan Akhir'], department: r.Departemen, doh: r.DOH, tenure: r['Masa Kerja'], status: r['Status Aktif / Non Aktif'] }));
}

function getEmployeeDetail(nik) {
  assertAuthorizedUser_();
  const rows = readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET);
  const row = rows.find(r => String(pickValue_(r, ['NIK','NI Karyawan','Employee ID'])) === String(nik));
  if (!row) throw new Error('Data karyawan dengan NIK tersebut tidak ditemukan.');
  return employeeDto_(row);
}

function employeeFieldAliases_(label) {
  const map = {
    'Nama Karyawan':['Nama Karyawan','Nama','Employee Name'],
    'Departemen':['Departemen','Department'],
    'Gol. Staff / Non Staff':['Gol. Staff / Non Staff','Gol Staff Non Staff','Golongan'],
    'Jabatan Akhir':['Jabatan Akhir','Jabatan','Position'],
    'Lokal / Non Lokal':['Lokal / Non Lokal','Kategori Karyawan'],
    'Kota / Kab. POH':['Kota / Kab. POH','Kota Kab POH','POH'],
    'DOH':['DOH','Date of Hire','Tanggal Masuk'],
    'Masa Kerja':['Masa Kerja','Length of Service'],
    'Alasan Resign':['Alasan Resign'],
    'Resign Date':['Resign Date','Tanggal Resign'],
    'Cuti Periodik (Roster)':['Cuti Periodik (Roster)','Cuti Periodik','Roster'],
    'Mess/Non Mess':['Mess/Non Mess','Mess Non Mess'],
    'Nama Mess':['Nama Mess'],
    'Status Kerja':['Status Kerja','Employment Status'],
    'Pendidikan Terakhir':['Pendidikan Terakhir','Pendidikan'],
    'Agama':['Agama'],
    'Jenis Kelamin':['Jenis Kelamin','Gender'],
    'Tempat Lahir':['Tempat Lahir'],
    'Tanggal Lahir':['Tanggal Lahir','Date of Birth'],
    'Usia / Umur':['Usia / Umur','Usia','Umur'],
    'No SIM':['No SIM','Nomor SIM'],
    'NIK KTP':['NIK KTP','Nomor KTP'],
    'Alamat Karyawan':['Alamat Karyawan','Alamat'],
    'Provinsi':['Provinsi'],
    'Kota / Kabupaten Asal':['Kota / Kabupaten Asal','Kota Kabupaten Asal'],
    'Kecamatan':['Kecamatan'],
    'Desa/Kelurahan':['Desa/Kelurahan','Desa Kelurahan'],
    'Email':['Email'],
    'No. Telp':['No. Telp','No Telp','Telepon'],
    'Nama Kontak Emergency':['Nama Kontak Emergency','Emergency Contact Name'],
    'No. Kontak Emergency':['No. Kontak Emergency','Nomor Kontak Emergency','Emergency Contact Number'],
    'Status Aktif / Non Aktif':['Status Aktif / Non Aktif','Status Aktif Non Aktif']
  };
  return map[label] || [label];
}

function updateEmployee(nik, updates) {
  assertAuthorizedUser_();
  return withScriptLock_(() => {
    const enabled = String(PropertiesService.getScriptProperties().getProperty(GTCMS.EMPLOYEE_WRITEBACK_PROPERTY) || '').toLowerCase() === 'true';
    if (!enabled) throw new Error('Edit Master Data Karyawan belum diaktifkan. Aktifkan hanya setelah pemilik MP PT.GPE menyetujui write-back.');
    if (!nik || !updates || typeof updates !== 'object' || Array.isArray(updates)) throw new Error('Data perubahan tidak valid.');
    const info = getHeaderMap_(GTCMS.SOURCE_EMPLOYEE_SHEET);
    const nikCol = info.map[normalizeHeader_('NIK')] || info.map[normalizeHeader_('NI Karyawan')] || info.map[normalizeHeader_('Employee ID')];
    if (!nikCol) throw new Error('Kolom NIK/Employee ID tidak ditemukan pada tab MP PT.GPE.');
    const lastRow = info.sheet.getLastRow();
    if (lastRow < 2) throw new Error('Tab MP PT.GPE belum memiliki data.');
    const rows = info.sheet.getRange(2, 1, lastRow - 1, info.headers.length).getDisplayValues();
    const idx = rows.findIndex(row => String(row[nikCol - 1]) === String(nik));
    if (idx < 0) throw new Error('Karyawan tidak ditemukan.');
    const allowed = ['Nama Karyawan','Departemen','Gol. Staff / Non Staff','Jabatan Akhir','Lokal / Non Lokal','Kota / Kab. POH','DOH','Masa Kerja','Alasan Resign','Resign Date','Cuti Periodik (Roster)','Mess/Non Mess','Nama Mess','Status Kerja','Pendidikan Terakhir','Agama','Jenis Kelamin','Tempat Lahir','Tanggal Lahir','Usia / Umur','No SIM','NIK KTP','Alamat Karyawan','Provinsi','Kota / Kabupaten Asal','Kecamatan','Desa/Kelurahan','Email','No. Telp','Nama Kontak Emergency','No. Kontak Emergency','Status Aktif / Non Aktif'];
    Object.keys(updates).forEach(key => {
      if (!allowed.includes(key)) return;
      const aliases = employeeFieldAliases_(key);
      const col = aliases.map(a => info.map[normalizeHeader_(a)]).find(Boolean);
      if (!col) throw new Error('Kolom sumber untuk field ' + key + ' tidak ditemukan pada MP PT.GPE. Tidak ada perubahan yang disimpan.');
      const dateFields = ['DOH','Resign Date','Tanggal Lahir'];
      const value = updates[key] == null ? '' : updates[key];
      if (dateFields.includes(key) && value !== '') parseDateIso_(value, key);
      // Tulis hanya sel yang diubah agar formula, format, dan nilai lain pada MP PT.GPE tetap terjaga.
      info.sheet.getRange(idx + 2, col).setValue(value);
    });
    clearSourceCache_(GTCMS.SOURCE_EMPLOYEE_SHEET);
    return { success: true, message: 'Data karyawan berhasil diperbarui.' };
  });
}

function getVersatilityAbilityHeaders_(headers) {
  const clean = (headers || []).map(h => String(h || '').trim()).filter(Boolean);
  const normalized = clean.map(normalizeHeader_);
  const start = normalized.findIndex(h => h === 'pc1250' || (h.startsWith('pc') && h.includes('1250')));
  if (start < 0) {
    // Fallback aman bila header sumber menggunakan penamaan PC1250 yang tidak standar.
    const excluded = ['no','nik','nama','jabatan','tanggalmasuk','akhirprob','tahunkerja','jumlahversty','verstyloader','verstyhauler','verstysuprt','coalhauling','kolom1','keterangan','departemen'];
    return clean.filter(h => !excluded.includes(normalizeHeader_(h)));
  }
  let end = -1;
  for (let i = start; i < normalized.length; i++) {
    const h = normalized[i];
    if (h === 'lowboy' || h.startsWith('lowboy') || h === 'lowboyfh' || h.startsWith('lowboyvolvo')) { end = i; break; }
  }
  // Jika sheet memiliki lebih dari satu kolom Lowboy, ambil sampai kolom Lowboy terakhir.
  if (end >= 0) {
    let lastLowboy = end;
    for (let i = end + 1; i < normalized.length; i++) {
      const h = normalized[i];
      if (h === 'lowboy' || h.startsWith('lowboy') || h.startsWith('lowboyvolvo')) lastLowboy = i;
    }
    end = lastLowboy;
  }
  if (end < start) {
    const stb = normalized.findIndex((h, i) => i >= start && h === 'stb');
    end = stb >= start ? stb - 1 : clean.length - 1;
  }
  return clean.slice(start, Math.max(start, end) + 1);
}

function listVersatility(params) {
  assertAuthorizedUser_();
  params = params || {};
  const q = String(params.search || '').toLowerCase().trim();
  const sourceRows = readSourceObjects_(GTCMS.SOURCE_VERSATILITY_SHEET);
  const sourceHeaders = Object.keys(sourceRows[0] || {}).filter(h => h !== '__normalized');
  const abilityHeaders = getVersatilityAbilityHeaders_(sourceHeaders);
  const employeeMap = {};
  readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).forEach(row => {
    const e = employeeDto_(row); if (e.NIK) employeeMap[String(e.NIK)] = e;
  });
  const rows = sourceRows.map(row => {
    const nik = String(pickValue_(row, ['NIK']) || '');
    const emp = employeeMap[nik] || {};
    const abilities = abilityHeaders.map(k => ({ unit: k, value: row[k] == null ? '' : row[k] }));
    return {
      NIK: nik,
      Nama: pickValue_(row, ['Nama']) || emp['Nama Karyawan'] || '',
      Departemen: emp.Departemen || '',
      Jabatan: pickValue_(row, ['Jabatan']) || emp['Jabatan Akhir'] || '',
      Versatility: abilities,
      VersatilityFields: abilityHeaders,
      'Jumlah Versty': pickValue_(row, ['Jumlah Versty'])
    };
  });
  const filtered = q ? rows.filter(r => [r.NIK,r.Nama,r.Departemen,r.Jabatan,r.Versatility.filter(x=>String(x.value).trim()).map(x=>x.unit+' '+x.value).join(' ')].join(' ').toLowerCase().includes(q)) : rows;
  const sorted = sortObjects_(filtered, params.sortBy, params.sortDir, ['NIK','Nama','Departemen','Jabatan','Jumlah Versty']);
  const page = Math.max(1, Number(params.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize || GTCMS.PAGE_SIZE)));
  const start = (page - 1) * pageSize;
  const pageRows = sorted.slice(start, start + pageSize).map((row, index) => Object.assign({ 'No.': start + index + 1 }, row));
  return { rows: pageRows, total: filtered.length, page: page, pageSize: pageSize, abilityFields: abilityHeaders };
}

function updateVersatility(nik, updates) {
  assertAuthorizedUser_();
  return withScriptLock_(() => {
    const enabled = String(PropertiesService.getScriptProperties().getProperty(GTCMS.VERSATILITY_WRITEBACK_PROPERTY) || '').toLowerCase() === 'true';
    if (!enabled) throw new Error('Edit Master Data Versatility belum diaktifkan. Aktifkan GTCMS_ENABLE_VERSATILITY_WRITEBACK setelah pemilik data menyetujui perubahan pada tab Versatility Karyawan.');
    if (!nik || !updates || typeof updates !== 'object' || Array.isArray(updates)) throw new Error('Data perubahan versatility tidak valid.');
    const info = getHeaderMap_(GTCMS.SOURCE_VERSATILITY_SHEET);
    const nikCol = info.map[normalizeHeader_('NIK')];
    if (!nikCol) throw new Error('Kolom NIK tidak ditemukan pada tab Versatility Karyawan.');
    const allowedFields = getVersatilityAbilityHeaders_(info.headers);
    const lastRow = info.sheet.getLastRow();
    if (lastRow < 2) throw new Error('Tab Versatility Karyawan belum memiliki data.');
    const values = info.sheet.getRange(2, 1, lastRow - 1, info.headers.length).getDisplayValues();
    const idx = values.findIndex(row => String(row[nikCol - 1]).trim() === String(nik).trim());
    if (idx < 0) throw new Error('Karyawan tidak ditemukan pada tab Versatility Karyawan.');
    const keys = Object.keys(updates);
    if (!keys.length) throw new Error('Tidak ada perubahan yang akan disimpan.');
    // Validasi seluruh kolom terlebih dahulu agar kegagalan satu field tidak meninggalkan update parsial.
    const operations = keys.map(key => {
      if (!allowedFields.includes(key)) throw new Error('Kolom ' + key + ' tidak termasuk kolom kemampuan PC 1250 sampai LOWBOY.');
      const col = info.map[normalizeHeader_(key)];
      if (!col) throw new Error('Kolom sumber ' + key + ' tidak ditemukan. Tidak ada perubahan yang disimpan.');
      const raw = updates[key] == null ? '' : String(updates[key]).trim();
      const value = raw !== '' && /^-?(?:0|[1-9]\d*)(?:[.,]\d+)?$/.test(raw) ? Number(raw.replace(',', '.')) : raw;
      return { col: col, value: value };
    });
    operations.forEach(op => info.sheet.getRange(idx + 2, op.col).setValue(op.value));
    clearSourceCache_(GTCMS.SOURCE_VERSATILITY_SHEET);
    return { success: true, message: 'Data versatility karyawan berhasil diperbarui.' };
  });
}

function createCandidateId_(interviewDate) {
  const d = new Date(interviewDate + 'T00:00:00+07:00');
  const datePart = Utilities.formatDate(d, GTCMS.TIME_ZONE, 'ddMMyy');
  const prefix = 'KAN-' + datePart + '-';
  const ids = readObjects_(GTCMS.TABS.CANDIDATES).map(r => String(r['Candidate ID'] || '')).filter(id => id.indexOf(prefix) === 0);
  const max = ids.reduce((m, id) => Math.max(m, Number(id.slice(prefix.length)) || 0), 0);
  return prefix + String(max + 1).padStart(4, '0');
}

function saveCandidateInterview(payload) {
  assertAuthorizedUser_();
  payload = payload || {};
  const date = parseDateIso_(payload.interviewDate, 'Tanggal Interview');
  if (!String(payload.fullName || '').trim()) throw new Error('Nama lengkap wajib diisi.');
  if (!GTCMS.POSITIONS.includes(payload.position)) throw new Error('Posisi pelamar tidak valid.');
  if (!GTCMS.RECRUITMENT_CATEGORIES.includes(payload.recruitmentCategory)) throw new Error('Kategori rekrutmen tidak valid.');
  if (!GTCMS.JOBSITES.includes(payload.jobsite)) throw new Error('Penempatan jobsite tidak valid.');
  if (!['Lulus','Tidak Lulus'].includes(payload.interviewResult)) throw new Error('Hasil interview tidak valid.');
  const score = asNumber_(payload.theoryScore);
  return withScriptLock_(() => {
    const candidateId = payload.candidateId || createCandidateId_(date);
    const existing = getObjectBy_(GTCMS.TABS.CANDIDATES, 'Candidate ID', candidateId);
    if (payload.candidateId && (!existing || isDeleted_(existing))) {
      throw new Error('ID Kandidat yang diperbarui tidak ditemukan atau sudah diarsipkan.');
    }
    const now = nowIso_();
    const data = {
      'Record ID': existing ? existing['Record ID'] : newId_('CAN'),
      'Candidate ID': candidateId,
      'Nama Lengkap': String(payload.fullName).trim(),
      'Posisi Pelamar': payload.position,
      'Tanggal Interview': date,
      'Kategori Rekrutmen': payload.recruitmentCategory,
      'Penempatan Jobsite': payload.jobsite,
      'Nilai Teori': score,
      'Hasil Interview': payload.interviewResult,
      'Remarks': String(payload.remarks || '').trim(),
      'Is Deleted': false,
      'Created At': existing ? existing['Created At'] : now,
      'Updated At': now
    };
    if (existing) updateObjectBy_(GTCMS.TABS.CANDIDATES, 'Candidate ID', candidateId, data);
    else appendObject_(GTCMS.TABS.CANDIDATES, data);
    return { success: true, candidateId: candidateId, message: 'Data interview berhasil disimpan.' };
  });
}

function savePracticalTest(payload) {
  assertAuthorizedUser_();
  payload = payload || {};
  const candidateId = String(payload.candidateId || '');
  const date = parseDateIso_(payload.testDate, 'Tanggal Tes Praktek');
  if (!['Lulus','Tidak Lulus'].includes(payload.result)) throw new Error('Hasil tes praktik tidak valid.');
  const versatility = Array.isArray(payload.versatility) ? Array.from(new Set(payload.versatility)) : [];
  if (!versatility.length) throw new Error('Pilih minimal satu versatility unit.');
  const invalidVersatility = versatility.filter(value => !GTCMS.PRACTICAL_VERSATILITY.includes(value));
  if (invalidVersatility.length) throw new Error('Versatility unit tidak valid: ' + invalidVersatility.join(', '));
  return withScriptLock_(() => {
    const candidate = getObjectBy_(GTCMS.TABS.CANDIDATES, 'Candidate ID', candidateId);
    if (!candidate || isDeleted_(candidate)) throw new Error('Kandidat tidak ditemukan atau sudah diarsipkan.');
    const existing = getObjectBy_(GTCMS.TABS.PRACTICAL_TESTS, 'Candidate ID', candidateId);
    const data = {
      'Record ID': existing ? existing['Record ID'] : newId_('TST'), 'Candidate ID': candidateId,
      'Tanggal Tes Praktek': date, 'Nilai Tes Praktek': asNumber_(payload.score),
      'Hasil Tes Praktek': payload.result, 'Versatility Unit': versatility,
      'Created At': existing ? existing['Created At'] : nowIso_(), 'Updated At': nowIso_()
    };
    if (existing) updateObjectBy_(GTCMS.TABS.PRACTICAL_TESTS, 'Candidate ID', candidateId, data);
    else appendObject_(GTCMS.TABS.PRACTICAL_TESTS, data);
    return { success: true, message: 'Data tes praktik berhasil disimpan.' };
  });
}

function saveOrientationCard(payload) {
  assertAuthorizedUser_();
  payload = payload || {};
  const candidateId = String(payload.candidateId || '');
  const requestDate = parseDateIso_(payload.requestDate, 'Tanggal Pengajuan');
  if (!String(payload.employeeNik || '').trim()) throw new Error('NI Karyawan wajib diisi.');
  if (!String(payload.bastNumber || '').trim()) throw new Error('Nomor BAST wajib diisi.');
  const progress = payload.progress || '';
  if (progress && !GTCMS.ORIENTATION_PROGRESS.includes(progress)) throw new Error('Progress kartu orientasi tidak valid.');
  return withScriptLock_(() => {
    const candidate = getObjectBy_(GTCMS.TABS.CANDIDATES, 'Candidate ID', candidateId);
    const practical = getObjectBy_(GTCMS.TABS.PRACTICAL_TESTS, 'Candidate ID', candidateId);
    if (!candidate || isDeleted_(candidate)) throw new Error('Kandidat tidak ditemukan atau sudah diarsipkan.');
    if (!practical || practical['Hasil Tes Praktek'] !== 'Lulus') throw new Error('Kartu orientasi hanya dapat diajukan untuk kandidat dengan hasil tes praktik Lulus.');
    const existing = getObjectBy_(GTCMS.TABS.ORIENTATION_CARDS, 'Candidate ID', candidateId);
    const data = {
      'Record ID': existing ? existing['Record ID'] : newId_('ORI'), 'Candidate ID': candidateId,
      'NI Karyawan': String(payload.employeeNik).trim(), 'No. BAST': String(payload.bastNumber).trim(),
      'Tanggal Pengajuan': requestDate, 'Progress': progress || (existing ? (existing.Progress || 'Pengajuan Admin') : 'Pengajuan Admin'),
      'Created At': existing ? existing['Created At'] : nowIso_(), 'Updated At': nowIso_()
    };
    if (existing) updateObjectBy_(GTCMS.TABS.ORIENTATION_CARDS, 'Candidate ID', candidateId, data);
    else appendObject_(GTCMS.TABS.ORIENTATION_CARDS, data);
    return { success: true, message: 'Pengajuan kartu orientasi berhasil disimpan.' };
  });
}

function updateOrientationProgress(candidateId, progress) {
  assertAuthorizedUser_();
  if (!GTCMS.ORIENTATION_PROGRESS.includes(progress)) throw new Error('Progress kartu orientasi tidak valid.');
  return withScriptLock_(() => {
    const candidate = getObjectBy_(GTCMS.TABS.CANDIDATES, 'Candidate ID', candidateId);
    const practical = getObjectBy_(GTCMS.TABS.PRACTICAL_TESTS, 'Candidate ID', candidateId);
    if (!candidate || isDeleted_(candidate) || !practical || practical['Hasil Tes Praktek'] !== 'Lulus') {
      throw new Error('Progress kartu hanya dapat diperbarui untuk kandidat yang lulus Tes Praktik.');
    }
    const exists = updateObjectBy_(GTCMS.TABS.ORIENTATION_CARDS, 'Candidate ID', candidateId, { 'Progress': progress, 'Updated At': nowIso_() });
    if (!exists) throw new Error('Data kartu orientasi tidak ditemukan.');
    return { success: true, message: 'Progress kartu orientasi berhasil diperbarui.' };
  });
}

function recruitmentNormalizeEmployeeStatus_(value) {
  const raw=String(value||'').trim().toUpperCase().replace(/[\s_-]+/g,' ');
  if (!raw) return '';
  if (/NON AKTIF|TIDAK AKTIF|INACTIVE|NOT ACTIVE|RESIGN|RESIGNED|TERMINATED/.test(raw)) return 'NON AKTIF';
  if (/\bAKTIF\b|\bACTIVE\b/.test(raw)) return 'AKTIF';
  return '';
}
function recruitmentEmployeeStatus_(employee, refresh) {
  const source=employee||{}, saved=refresh||{};
  const masterStatus=recruitmentNormalizeEmployeeStatus_(source['Status Aktif / Non Aktif'] || source['Status Kerja']);
  // Status eksplisit dari MP PT.GPE menjadi sumber utama, termasuk ketika karyawan direkrut kembali.
  if (masterStatus) return masterStatus;
  const resignationDate=String(source['Resign Date']||source['Tanggal Resign']||'').trim();
  const resignationReason=String(source['Alasan Resign']||'').trim();
  if (resignationDate || resignationReason) return 'NON AKTIF';
  const savedStatus=recruitmentNormalizeEmployeeStatus_(saved['STATUS KARYAWAN']);
  if (savedStatus) return savedStatus;
  // Setelah Refresh Karyawan Baru, status awal ditetapkan AKTIF sampai master karyawan menyatakan sebaliknya.
  return saved['Record ID'] || saved['Tanggal Refresh'] ? 'AKTIF' : '—';
}
function recruitmentLookupEmployee_(nik) {
  const key=String(nik||'').trim();
  if (!key) return {};
  try {
    // Refresh status from the current MP PT.GPE value when a refresh record is saved.
    clearSourceCache_(GTCMS.SOURCE_EMPLOYEE_SHEET);
    const row=readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).find(r=>String(pickValue_(r,['NIK','NI Karyawan','Employee ID'])||'').trim()===key);
    return row ? employeeDto_(row) : {};
  } catch (err) {
    console.warn('Status karyawan tidak dapat dibaca dari MP PT.GPE: '+err.message);
    return {};
  }
}

function migrateRecruitmentRefreshStatuses_() {
  const refreshRows=readObjects_(GTCMS.TABS.REFRESH);
  if (!refreshRows.length) return {updated:0};
  clearSourceCache_(GTCMS.SOURCE_EMPLOYEE_SHEET);
  const employees={};
  try {
    readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).forEach(row=>{
      const nik=String(pickValue_(row,['NIK','NI Karyawan','Employee ID'])||'').trim();
      if (nik) employees[nik]=employeeDto_(row);
    });
  } catch(err) { console.warn('Migrasi status refresh tidak dapat membaca MP PT.GPE: '+err.message); }
  const cards=latestRowsByCandidate_(readObjects_(GTCMS.TABS.ORIENTATION_CARDS));
  const info=getHeaderMap_(GTCMS.TABS.REFRESH),statusCol=info.map[normalizeHeader_('STATUS KARYAWAN')];
  if (!statusCol) throw new Error('Kolom STATUS KARYAWAN tidak ditemukan pada data Refresh Karyawan Baru.');
  const values=refreshRows.map(row=>{
    const candidateId=String(row['Candidate ID']||'');
    const card=cards[candidateId]||{};
    const nik=String(card['NI Karyawan']||'').trim();
    const status=recruitmentEmployeeStatus_(employees[nik]||{},row);
    return [status==='—'?'AKTIF':status];
  });
  const current=info.sheet.getRange(2,statusCol,refreshRows.length,1).getDisplayValues();
  let updated=0;
  values.forEach((value,i)=>{if(String(current[i][0]||'').trim().toUpperCase()!==value[0])updated++;});
  if (updated) info.sheet.getRange(2,statusCol,values.length,1).setValues(values);
  return {updated:updated};
}

function saveNewEmployeeRefresh(payload) {
  assertAuthorizedUser_();
  payload = payload || {};
  const candidateId = String(payload.candidateId || '');
  const date = parseDateIso_(payload.refreshDate, 'Tanggal Refresh');
  if (!GTCMS.REFRESH_LOCATIONS.includes(payload.location)) throw new Error('Lokasi refresh tidak valid.');
  const score = asNumber_(payload.score);
  return withScriptLock_(() => {
    const candidate = getObjectBy_(GTCMS.TABS.CANDIDATES, 'Candidate ID', candidateId);
    const practical = getObjectBy_(GTCMS.TABS.PRACTICAL_TESTS, 'Candidate ID', candidateId);
    const card = getObjectBy_(GTCMS.TABS.ORIENTATION_CARDS, 'Candidate ID', candidateId);
    if (!candidate || isDeleted_(candidate)) throw new Error('Kandidat tidak ditemukan atau sudah diarsipkan.');
    if (!practical || practical['Hasil Tes Praktek'] !== 'Lulus') throw new Error('Refresh hanya dapat dicatat untuk kandidat yang lulus tes praktik.');
    if (!card || card.Progress !== 'Terbit Kartu Orientasi') throw new Error('Refresh hanya dapat dicatat setelah kartu orientasi terbit.');
    const existing = getObjectBy_(GTCMS.TABS.REFRESH, 'Candidate ID', candidateId);
    const employee = recruitmentLookupEmployee_(String(card['NI Karyawan']||''));
    const status = recruitmentEmployeeStatus_(employee, Object.assign({},existing||{}, {'Record ID':existing?existing['Record ID']:'NEW','Tanggal Refresh':date}));
    const data = {
      'Record ID': existing ? existing['Record ID'] : newId_('RFS'), 'Candidate ID': candidateId,
      'Tanggal Refresh': date, 'Lokasi Orientasi': payload.location, 'Nilai Refresh': score,
      'STATUS KARYAWAN': status === '—' ? 'AKTIF' : status,
      'Created At': existing ? existing['Created At'] : nowIso_(), 'Updated At': nowIso_()
    };
    if (existing) updateObjectBy_(GTCMS.TABS.REFRESH, 'Candidate ID', candidateId, data);
    else appendObject_(GTCMS.TABS.REFRESH, data);
    return { success: true, message: 'Data refresh karyawan baru berhasil disimpan.' };
  });
}

function getCandidateRecords() {
  assertAuthorizedUser_();
  const candidates = readObjects_(GTCMS.TABS.CANDIDATES).filter(r => !isDeleted_(r));
  return buildRecruitmentMaster_(candidates, readObjects_(GTCMS.TABS.PRACTICAL_TESTS), readObjects_(GTCMS.TABS.ORIENTATION_CARDS), readObjects_(GTCMS.TABS.REFRESH), readObjects_(GTCMS.TABS.ORIENTATION_CLOSE), readObjects_(GTCMS.TABS.ORIENTATION_ATTENDANCE));
}

function buildOrientationAttendanceDayMap_(attendanceRows, asOfDate) {
  const cutoff = normalizeGtcmsDate_(asOfDate || todayIso_()) || todayIso_();
  const map = {};
  (attendanceRows || []).forEach(row => {
    const candidateId = String(row['Candidate ID'] || '').trim();
    const date = normalizeGtcmsDate_(row['Tanggal Orientasi']);
    if (!candidateId || !date || date > cutoff) return;
    if (!map[candidateId]) map[candidateId] = {};
    const stamp = String(row['Updated At'] || row['Created At'] || '');
    const previous = map[candidateId][date];
    // Satu tanggal hanya dihitung sekali. Jika ada record ganda, status terakhir menjadi sumber.
    if (!previous || stamp >= previous.stamp) {
      map[candidateId][date] = { status: String(row['Status Kehadiran'] || '').trim(), stamp: stamp };
    }
  });
  return map;
}

function getOrientationAttendanceDayInfo_(attendanceDayMap, candidateId, startDate, endDate) {
  const start = normalizeGtcmsDate_(startDate);
  const end = normalizeGtcmsDate_(endDate);
  const candidateDates = attendanceDayMap && attendanceDayMap[String(candidateId)] || {};
  const dates = Object.keys(candidateDates).filter(date =>
    String(candidateDates[date].status || '').trim().toLowerCase() === 'hadir' &&
    (!start || date >= start) && (!end || date <= end)
  ).sort();
  return { days: dates.length, lastDate: dates.length ? dates[dates.length - 1] : '' };
}

function latestRowsByCandidate_(rows) {
  const map = {};
  (rows || []).forEach(row => {
    const id = String(row['Candidate ID'] || '');
    if (!id) return;
    const stamp = String(row['Updated At'] || row['Created At'] || '');
    if (!map[id] || stamp >= map[id].__stamp) map[id] = Object.assign({}, row, { __stamp: stamp });
  });
  Object.keys(map).forEach(id => { delete map[id].__stamp; });
  return map;
}

function buildRecruitmentMaster_(candidates, practical, cards, refresh, closes, attendance) {
  attendance = attendance || [];
  const attendanceDayMap = buildOrientationAttendanceDayMap_(attendance, todayIso_());
  const pMap = latestRowsByCandidate_(practical), cMap = latestRowsByCandidate_(cards),
    rMap = latestRowsByCandidate_(refresh), xMap = latestRowsByCandidate_(closes);
  const employeeMap = {};
  // Join department using NIK from the orientation card, without writing to either source tab.
  try {
    readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).forEach(row => {
      const nik = String(pickValue_(row, ['NIK','NI Karyawan','Employee ID']) || '').trim();
      if (nik) employeeMap[nik] = employeeDto_(row);
    });
  } catch (err) { console.warn('Referensi departemen karyawan tidak tersedia: ' + err.message); }
  const attendanceDates = {};
  (attendance || []).forEach(row => {
    const id = String(row['Candidate ID'] || ''), date = normalizeGtcmsDate_(row['Tanggal Orientasi']);
    if (!id || !date || date > todayIso_()) return;
    if (!attendanceDates[id]) attendanceDates[id] = new Set();
    attendanceDates[id].add(date);
  });
  return candidates.filter(c => !isDeleted_(c)).map(c => {
    const id = c['Candidate ID']; const p = pMap[id], card = cMap[id], r = rMap[id], close = xMap[id];
    let progress = 'Interview & Verifikasi Berkas';
    if (p) progress = 'Tes Praktek';
    if (card) progress = 'Pengajuan Kartu Orientasi';
    if (r) progress = 'Refresh Karyawan Baru';
    if (r && !close) progress = 'Orientasi Hari ke-X';
    if (close) progress = 'Close Orientasi / Penyerahan Dept.';
    const orientationInfo = getOrientationAttendanceDayInfo_(attendanceDayMap, id, r ? r['Tanggal Refresh'] : '');
    const nik = card ? String(card['NI Karyawan'] || '') : '';
    const employee = employeeMap[nik] || {};
    const activityDates = [c['Tanggal Interview'], p && p['Tanggal Tes Praktek'], card && card['Tanggal Pengajuan'],
      r && r['Tanggal Refresh'], close && close['Tanggal Close Orientasi']]
      .map(normalizeGtcmsDate_).filter(Boolean);
    Array.from(attendanceDates[id] || []).forEach(date => activityDates.push(date));
    return {
      candidateId: id, nik: nik, name: c['Nama Lengkap'], position: c['Posisi Pelamar'],
      department: employee.Departemen || '', versatility: p ? parseJsonArray_(p['Versatility Unit']).join(', ') : '', progress: progress,
      status: recruitmentEmployeeStatus_(employee, r),
      orientationDay: r ? orientationInfo.days : 0, attendedDays: r ? orientationInfo.days : 0,
      lastOrientationAttendance: orientationInfo.lastDate, activityDates: Array.from(new Set(activityDates)),
      interviewResult: c['Hasil Interview'], practicalResult: p ? p['Hasil Tes Praktek'] : '',
      orientationProgress: card ? card.Progress : '', refreshDate: r ? r['Tanggal Refresh'] : '',
      closeDate: close ? close['Tanggal Close Orientasi'] : '', interviewDate: c['Tanggal Interview'],
      practicalDate: p ? p['Tanggal Tes Praktek'] : '', cardRequestDate: card ? card['Tanggal Pengajuan'] : '',
      theoryScore: c['Nilai Teori'], practicalScore: p ? p['Nilai Tes Praktek'] : '',
      refreshScore: r ? r['Nilai Refresh'] : '', recruitmentCategory: c['Kategori Rekrutmen'],
      jobsite: c['Penempatan Jobsite'], remarks: c.Remarks || '', createdAt: c['Created At']
    };
  }).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function buildStageCounts_(rows) {
  return rows.reduce((acc, row) => { acc[row.progress] = (acc[row.progress] || 0) + 1; return acc; }, {});
}

function deleteCandidate(candidateId) {
  assertAuthorizedUser_();
  return withScriptLock_(() => {
    const found = updateObjectBy_(GTCMS.TABS.CANDIDATES, 'Candidate ID', candidateId, { 'Is Deleted': true, 'Updated At': nowIso_() });
    if (!found) throw new Error('Kandidat tidak ditemukan.');
    return { success: true, message: 'Kandidat diarsipkan. Riwayat proses tetap tersimpan.' };
  });
}

function getOrientationEligibleCandidates() {
  assertAuthorizedUser_();
  clearSourceCache_(GTCMS.SOURCE_EMPLOYEE_SHEET);
  const candidates = getCandidateRecords();
  const refreshRows = readObjects_(GTCMS.TABS.REFRESH);
  const cardRows = readObjects_(GTCMS.TABS.ORIENTATION_CARDS);
  const practicalRows = readObjects_(GTCMS.TABS.PRACTICAL_TESTS);
  const closeIds = new Set(Object.keys(latestRowsByCandidate_(readObjects_(GTCMS.TABS.ORIENTATION_CLOSE))));
  const rMap = latestRowsByCandidate_(refreshRows), cMap = latestRowsByCandidate_(cardRows), pMap = latestRowsByCandidate_(practicalRows);
  return candidates.filter(c => rMap[c.candidateId] && !closeIds.has(c.candidateId) && String(c.status||'AKTIF').toUpperCase() !== 'NON AKTIF').map(c => {
    const card = cMap[c.candidateId], refresh = rMap[c.candidateId], practical = pMap[c.candidateId];
    return { ...c, nik: card ? card['NI Karyawan'] : '', location: refresh ? refresh['Lokasi Orientasi'] : '',
      site: '', refreshDate: refresh ? refresh['Tanggal Refresh'] : '',
      versatility: practical ? parseJsonArray_(practical['Versatility Unit']).join(', ') : '' };
  });
}

function saveOrientationAttendance(payload) {
  assertAuthorizedUser_();
  payload = payload || {};
  const candidateId = String(payload.candidateId || '');
  const date = parseDateIso_(payload.date, 'Tanggal Orientasi');
  const status = payload.status || 'Belum Absen';
  if (!GTCMS.ATTENDANCE_STATUSES.includes(status)) throw new Error('Status kehadiran tidak valid.');
  const time = String(payload.returnTime || '').trim();
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Format Jam Pulang tidak valid.');
  return withScriptLock_(() => {
    const eligible = getOrientationEligibleCandidates().find(c => c.candidateId === candidateId);
    if (!eligible) throw new Error('Karyawan tidak berada dalam daftar orientasi aktif.');
    const existingRows = readObjects_(GTCMS.TABS.ORIENTATION_ATTENDANCE);
    const existing = existingRows.find(r => String(r['Candidate ID']) === candidateId && normalizeGtcmsDate_(r['Tanggal Orientasi']) === date);
    const site = payload.site !== undefined ? String(payload.site || '') : (existing ? existing.Site : '');
    const location = payload.location !== undefined ? String(payload.location || '') : (existing ? existing['Lokasi Orientasi'] : eligible.location || '');
    if (site && !GTCMS.ORIENTATION_SITES.includes(site)) throw new Error('Site orientasi tidak valid.');
    if (location && !GTCMS.REFRESH_LOCATIONS.includes(location)) throw new Error('Lokasi orientasi tidak valid.');
    const finalStatus = (time && status === 'Belum Absen') ? 'Hadir' : status;
    const data = {
      'Record ID': existing ? existing['Record ID'] : newId_('OAT'), 'Candidate ID': candidateId, 'NIK': eligible.nik,
      'Nama': eligible.name, 'Posisi': eligible.position, 'Versatility': eligible.versatility,
      'Site': site, 'Lokasi Orientasi': location, 'Tanggal Orientasi': date, 'Jam Pulang': time,
      'Status Kehadiran': finalStatus, 'Remarks': String(payload.remarks || (existing ? existing.Remarks : '')),
      'Created At': existing ? existing['Created At'] : nowIso_(), 'Updated At': nowIso_()
    };
    if (existing) updateObjectBy_(GTCMS.TABS.ORIENTATION_ATTENDANCE, 'Record ID', existing['Record ID'], data);
    else appendObject_(GTCMS.TABS.ORIENTATION_ATTENDANCE, data);
    return { success: true, status: finalStatus, message: 'Kehadiran orientasi berhasil disimpan.' };
  });
}

function listOrientationAttendance(date) {
  assertAuthorizedUser_();
  const selectedDate = normalizeGtcmsDate_(date || todayIso_()) || todayIso_();
  const eligible = getOrientationEligibleCandidates();
  const records = readObjects_(GTCMS.TABS.ORIENTATION_ATTENDANCE).filter(r => normalizeGtcmsDate_(r['Tanggal Orientasi']) === selectedDate);
  const map = records.reduce((m, r) => { const id=String(r['Candidate ID']||''); const stamp=String(r['Updated At']||r['Created At']||''); if(id && (!m[id] || stamp >= m[id].__stamp)) m[id]=Object.assign({},r,{__stamp:stamp}); return m; }, {});
  return eligible.map(c => {
    const rec = map[c.candidateId];
    return { ...c, date: selectedDate, returnTime: rec ? rec['Jam Pulang'] : '17:00', status: rec ? rec['Status Kehadiran'] : 'Belum Absen', site: rec ? rec.Site : (c.site || ''), remarks: rec ? rec.Remarks : '' };
  });
}

function getOrientationCloseList() {
  assertAuthorizedUser_();
  const attendance = readObjects_(GTCMS.TABS.ORIENTATION_ATTENDANCE);
  const attendanceDayMap = buildOrientationAttendanceDayMap_(attendance, todayIso_());
  const latestLocationByCandidate = {};
  attendance.forEach(row => {
    const id = String(row['Candidate ID'] || '');
    const date = normalizeGtcmsDate_(row['Tanggal Orientasi']);
    if (!id || !date || date > todayIso_()) return;
    const stamp = String(row['Updated At'] || row['Created At'] || '');
    const current = latestLocationByCandidate[id] || (latestLocationByCandidate[id] = {});
    const site = String(row.Site || '').trim();
    const location = String(row['Lokasi Orientasi'] || '').trim();
    if (site && (!current.siteDate || date > current.siteDate || (date === current.siteDate && stamp >= current.siteStamp))) {
      current.site = site;
      current.siteDate = date;
      current.siteStamp = stamp;
    }
    if (location && (!current.locationDate || date > current.locationDate || (date === current.locationDate && stamp >= current.locationStamp))) {
      current.location = location;
      current.locationDate = date;
      current.locationStamp = stamp;
    }
  });
  return getOrientationEligibleCandidates().map(c => {
    const dayInfo = getOrientationAttendanceDayInfo_(attendanceDayMap, c.candidateId, c.refreshDate);
    const latestLocation = latestLocationByCandidate[c.candidateId] || {};
    return {
      ...c,
      site: latestLocation.site || c.site || '',
      location: latestLocation.location || c.location || '',
      orientationDay: dayInfo.days,
      attendedDays: dayInfo.days,
      lastAttendanceDate: dayInfo.lastDate
    };
  });
}

function closeOrientation(payload) {
  assertAuthorizedUser_();
  payload = payload || {};
  const candidateId = String(payload.candidateId || '');
  const date = parseDateIso_(payload.closeDate, 'Tanggal Close Orientasi');
  if (payload.score === '' || payload.score === null || payload.score === undefined) throw new Error('Nilai Orientasi wajib diisi.');
  const score = asNumber_(payload.score);
  return withScriptLock_(() => {
    const eligible = getOrientationEligibleCandidates().find(c => c.candidateId === candidateId);
    if (!eligible) throw new Error('Kandidat tidak ditemukan atau orientasi sudah ditutup.');
    const existing = getObjectBy_(GTCMS.TABS.ORIENTATION_CLOSE, 'Candidate ID', candidateId);
    const data = {
      'Record ID': existing ? existing['Record ID'] : newId_('CLS'), 'Candidate ID': candidateId, 'NIK': eligible.nik,
      'Nama': eligible.name, 'Tanggal Close Orientasi': date, 'Nilai Orientasi': score,
      'Created At': existing ? existing['Created At'] : nowIso_(), 'Updated At': nowIso_()
    };
    if (existing) updateObjectBy_(GTCMS.TABS.ORIENTATION_CLOSE, 'Candidate ID', candidateId, data);
    else appendObject_(GTCMS.TABS.ORIENTATION_CLOSE, data);
    return { success: true, message: 'Close Orientasi berhasil disimpan.' };
  });
}

function getRecruitmentMonitoring(params) {
  assertAuthorizedUser_();
  params = params || {};
  const rows = getCandidateRecords();
  const q = String(params.search || '').toLowerCase().trim();
  const hasPeriod = Boolean(params.year || params.month || params.week || params.startDate || params.endDate);
  const filtered = rows.filter(r => {
    const qMatch = !q || [r.candidateId,r.nik,r.name,r.position,r.progress,r.versatility,r.department].join(' ').toLowerCase().includes(q);
    const pMatch = !params.progress || r.progress === params.progress;
    // Master List mencari kandidat berdasarkan tanggal aktivitas pada tahapan mana pun,
    // bukan hanya Tanggal Interview. Ini menyamakan konteks filter dengan monitoring per tahap.
    const dates = Array.isArray(r.activityDates) ? r.activityDates : [r.interviewDate];
    const dateMatch = !hasPeriod || dates.some(date => matchesPeriod_(date, {
      year: params.year, month: params.month, week: params.week,
      startDate: params.startDate, endDate: params.endDate
    }));
    return qMatch && pMatch && dateMatch;
  });
  const sorted = sortObjects_(filtered, params.sortBy, params.sortDir, ['candidateId','nik','name','position','progress','interviewDate']);
  const page = Math.max(1, Number(params.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize || GTCMS.PAGE_SIZE)));
  return { rows: sorted.slice((page - 1) * pageSize, page * pageSize), stageCounts: buildStageCounts_(filtered), total: filtered.length, page: page, pageSize: pageSize };
}

function getCandidateDetail(candidateId) {
  assertAuthorizedUser_();
  const candidate = getObjectBy_(GTCMS.TABS.CANDIDATES, 'Candidate ID', candidateId);
  if (!candidate || isDeleted_(candidate)) throw new Error('Kandidat tidak ditemukan.');
  const latest = rows => latestRowsByCandidate_(rows)[String(candidateId)] || null;
  const allAttendance = readObjects_(GTCMS.TABS.ORIENTATION_ATTENDANCE).filter(r => String(r['Candidate ID']) === String(candidateId));
  const dayMap = buildOrientationAttendanceDayMap_(allAttendance, todayIso_())[String(candidateId)] || {};
  const refresh = latest(readObjects_(GTCMS.TABS.REFRESH));
  // Detail kandidat mempertahankan Jam Pulang dan Remarks, sementara status harian
  // ditentukan dari catatan terbaru per tanggal agar riwayat duplikat tidak membingungkan.
  const latestByDate = {};
  allAttendance.forEach(row => {
    const date=normalizeGtcmsDate_(row['Tanggal Orientasi']);
    if (!date || date > todayIso_()) return;
    const stamp=String(row['Updated At']||row['Created At']||'');
    if (!latestByDate[date] || stamp >= latestByDate[date].__stamp) latestByDate[date]=Object.assign({},row,{__stamp:stamp});
  });
  const attendance = Object.keys(latestByDate).sort().map(date => {
    const row=latestByDate[date]; delete row.__stamp; return row;
  });
  const practical = latest(readObjects_(GTCMS.TABS.PRACTICAL_TESTS));
  const card = latest(readObjects_(GTCMS.TABS.ORIENTATION_CARDS));
  const close = latest(readObjects_(GTCMS.TABS.ORIENTATION_CLOSE));
  return {
    interview: candidate,
    practical: practical,
    orientationCard: card,
    refresh: refresh,
    attendance: attendance,
    orientationDay: getOrientationAttendanceDayInfo_({[candidateId]:dayMap}, candidateId, refresh ? refresh['Tanggal Refresh'] : '').days,
    close: close
  };
}

function trainingCode_(programType) {
  const match = GTCMS.PROGRAM_TYPES.find(p => p.name === programType);
  if (!match) throw new Error('Program Type tidak valid.');
  return match.code;
}

function probationDate_(endDate, programType) {
  if (!endDate) return '';
  switch (programType) {
    case 'Green Training': return addMonthsIso_(endDate, 3);
    case 'Multi Skill Training': return addMonthsIso_(endDate, 1);
    case 'Skill Up Training':
    case 'Similar Training': return addDaysIso_(endDate, 7);
    case 'Add Versatility Type Full': return endDate;
    default: return '';
  }
}

function createTrainingRequest(payload) {
  assertAuthorizedUser_();
  payload = payload || {};
  const type = String(payload.programType || '');
  const code = trainingCode_(type);
  const programName = String(payload.programName || '').trim();
  if (!programName) throw new Error('Nama Program wajib diisi.');
  if (!GTCMS.TRAINING_UNITS.includes(payload.trainingUnit)) throw new Error('Training Unit tidak valid.');
  if (!GTCMS.TRAINING_VERSATILITY.includes(payload.trainingVersatility)) throw new Error('Versatility Training tidak valid.');
  if (!GTCMS.PICS.includes(payload.pic)) throw new Error('PIC Training tidak valid.');
  const date = parseDateIso_(payload.trainingDate, 'Tanggal Training');
  if (!GTCMS.JOBSITES.includes(payload.jobsite)) throw new Error('Jobsite tidak valid.');
  const count = Number(payload.participantCount || 0);
  if (!Number.isInteger(count) || count < 1 || count > GTCMS.MAX_PARTICIPANTS) throw new Error('Jumlah peserta harus 1–100 orang.');
  const participants = Array.isArray(payload.participants) ? payload.participants : [];
  if (participants.length !== count) throw new Error('Jumlah peserta terpilih harus sama dengan Partisipan Training.');
  const nikList = participants.map(p => String(p.nik || '').trim());
  if (nikList.some(x => !x)) throw new Error('Setiap peserta harus dipilih dari Master Data Karyawan.');
  if (new Set(nikList).size !== nikList.length) throw new Error('NIK karyawan yang sama tidak boleh dipilih dua kali dalam satu pengajuan.');
  const employeeRows = readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET);
  const employeeMap = {};
  employeeRows.forEach(row => { const e = employeeDto_(row); if (e.NIK) employeeMap[e.NIK] = e; });
  const cleanParticipants = participants.map(p => {
    const employee = employeeMap[String(p.nik).trim()];
    if (!employee) throw new Error('Karyawan dengan NIK ' + p.nik + ' tidak ditemukan pada MP PT.GPE.');
    const versatility = Array.isArray(p.initialVersatility) ? p.initialVersatility : [];
    if (!versatility.length) throw new Error('Versatility Awal wajib dipilih untuk ' + employee['Nama Karyawan'] + '.');
    const invalid = versatility.filter(v => !GTCMS.PRACTICAL_VERSATILITY.includes(v));
    if (invalid.length) throw new Error('Versatility Awal tidak valid untuk ' + employee['Nama Karyawan'] + ': ' + invalid.join(', '));
    return { employee: employee, versatility: Array.from(new Set(versatility)) };
  });
  const programId = newId_('PRG');
  const now = nowIso_();
  const year = Number(payload.year || date.slice(0,4));
  const currentYear = Number(Utilities.formatDate(new Date(), GTCMS.TIME_ZONE, 'yyyy'));
  if (!Number.isInteger(year) || year < currentYear - 10 || year > currentYear + 10) throw new Error('Tahun harus berada dalam rentang 10 tahun sebelum sampai 10 tahun sesudah tahun berjalan.');
  const programRecord = {
    'Program ID': programId, 'Nama Program': programName, 'Program Type': type, 'Training Code': code,
    'Training Unit': payload.trainingUnit, 'Versatility Training': payload.trainingVersatility, 'PIC Training': payload.pic,
    'Tanggal Training': date, 'Jobsite': payload.jobsite, 'Tahun': year, 'Partisipan Training': count,
    'Created At': now, 'Updated At': now, 'Is Deleted': false
  };
  const masterRecords = cleanParticipants.map((p, index) => ({
    'No.': '',
    'Employee ID': p.employee.NIK, 'Employee Name': p.employee['Nama Karyawan'], 'Jobsite': payload.jobsite,
    'Department': p.employee.Departemen, 'Training Code': code, 'Training Unit': payload.trainingUnit,
    'Training Versatility': payload.trainingVersatility, 'Year': year, 'PIC': payload.pic,
    'Position': p.employee['Jabatan Akhir'], 'Initial Versatility': p.versatility,
    'Final Versatility': '', 'Start Date': date, 'End Date': '', 'Post Test Score': '',
    'TP Evaluation Score 1': '', 'TP Evaluation Score 2': '', 'HM Progress': '', 'Probation Hand Over': '',
    "Re'assessment Date": '', 'Remarks': 'Inclass', 'Status': 'Continue', 'Program ID': programId,
    'Training Name': programName, 'Record ID': newId_('TRN'), 'Created At': now, 'Updated At': now, 'Is Deleted': false
  }));
  return withScriptLock_(() => {
    try {
      const currentTrainingCount = readObjects_(GTCMS.TABS.TRAINING_MASTER).length;
      masterRecords.forEach((record, index) => { record['No.'] = currentTrainingCount + index + 1; });
      appendObject_(GTCMS.TABS.TRAINING_PROGRAMS, programRecord);
      appendObjects_(GTCMS.TABS.TRAINING_MASTER, masterRecords);
      return { success: true, programId: programId, createdParticipants: masterRecords.length, message: 'Pengajuan berhasil. Master Data Training dibuat otomatis untuk seluruh peserta.' };
    } catch (err) {
      try { updateObjectBy_(GTCMS.TABS.TRAINING_PROGRAMS, 'Program ID', programId, { 'Is Deleted': true, 'Updated At': nowIso_() }); } catch (ignored) {}
      try { masterRecords.forEach(r => updateObjectBy_(GTCMS.TABS.TRAINING_MASTER, 'Record ID', r['Record ID'], { 'Is Deleted': true, 'Updated At': nowIso_() })); } catch (ignored) {}
      throw new Error('Pengajuan gagal disimpan secara lengkap. Data yang sempat dibuat telah ditandai nonaktif. Detail: ' + err.message);
    }
  });
}

function listTrainingPrograms() {
  assertAuthorizedUser_();
  return readObjects_(GTCMS.TABS.TRAINING_PROGRAMS).filter(r => !isDeleted_(r)).sort((a,b) => String(b['Created At']).localeCompare(String(a['Created At'])));
}

function filterTrainingRows_(sourceRows, params) {
  params = params || {};
  let rows = sourceRows.filter(r => !isDeleted_(r));
  const q = String(params.search || '').toLowerCase().trim();
  if (q) rows = rows.filter(r => ['Employee ID','Employee Name','Department','Training Code','Training Unit','Training Versatility','PIC','Position','Training Name'].some(k => String(r[k] || '').toLowerCase().includes(q)));
  const filters = ['Year','Jobsite','Training Code','Training Unit','Training Versatility','PIC','Position','Status','Remarks'];
  filters.forEach(k => { if (params[k] !== undefined && params[k] !== '' && params[k] !== 'All') rows = rows.filter(r => String(r[k] || '') === String(params[k])); });
  if (params.Month) rows = rows.filter(r => String(r['Start Date'] || '').slice(5,7) === String(params.Month).padStart(2,'0'));
  if (params.Week) rows = rows.filter(r => { const day = Number(String(r['Start Date'] || '').slice(8,10)); return day > 0 && String(Math.ceil(day / 7)) === String(params.Week); });
  if (params.startDate) rows = rows.filter(r => String(r['Start Date'] || '').slice(0,10) >= params.startDate);
  if (params.endDate) rows = rows.filter(r => String(r['Start Date'] || '').slice(0,10) <= params.endDate);
  return rows;
}

function listTrainingRecords(params) {
  assertAuthorizedUser_();
  params = params || {};
  const filtered = filterTrainingRows_(readObjects_(GTCMS.TABS.TRAINING_MASTER), params);
  const rows = sortObjects_(filtered, params.sortBy, params.sortDir, ['Employee ID','Employee Name','Start Date','Year','Training Code','Training Unit','PIC','Position','Status','Remarks','Training Name']);
  const total = rows.length;
  const page = Math.max(1, Number(params.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize || GTCMS.PAGE_SIZE)));
  return { rows: rows.slice((page - 1) * pageSize, page * pageSize), total: total, page: page, pageSize: pageSize };
}

function updateTrainingRecord(recordId, payload) {
  assertAuthorizedUser_();
  return withScriptLock_(() => updateTrainingRecordLocked_(recordId, payload));
}

function updateTrainingRecordLocked_(recordId, payload) {
  payload = payload || {};
  const existing = getObjectBy_(GTCMS.TABS.TRAINING_MASTER, 'Record ID', recordId);
  if (!existing || isDeleted_(existing)) throw new Error('Record training tidak ditemukan.');
  const updates = { 'Updated At': nowIso_() };
  if (payload.finalVersatility !== undefined) {
    if (!Array.isArray(payload.finalVersatility)) throw new Error('Final Versatility harus berupa daftar pilihan.');
    const finalVersatility = Array.from(new Set(payload.finalVersatility));
    const invalid = finalVersatility.filter(value => !GTCMS.PRACTICAL_VERSATILITY.includes(value));
    if (invalid.length) throw new Error('Final Versatility tidak valid: ' + invalid.join(', '));
    updates['Final Versatility'] = finalVersatility;
  }
  if (payload.endDate !== undefined) updates['End Date'] = payload.endDate ? parseDateIso_(payload.endDate, 'End Date') : '';
  ['postTestScore','tpEvaluationScore1','tpEvaluationScore2','hmProgress'].forEach((key, i) => {
    if (payload[key] !== undefined) updates[['Post Test Score','TP Evaluation Score 1','TP Evaluation Score 2','HM Progress'][i]] = payload[key] === '' ? '' : asNumber_(payload[key]);
  });
  if (payload.remarks !== undefined) {
    if (!GTCMS.TRAINING_REMARKS.includes(payload.remarks)) throw new Error('Remarks tidak valid.');
    updates['Remarks'] = payload.remarks;
    updates['Status'] = GTCMS.TRAINING_STATUS_BY_REMARKS[payload.remarks];
  }
  const endDate = updates['End Date'] !== undefined ? updates['End Date'] : existing['End Date'];
  if (endDate && existing['Start Date'] && endDate < String(existing['Start Date']).slice(0,10)) {
    throw new Error('End Date tidak boleh lebih awal daripada Start Date.');
  }
  const program = getObjectBy_(GTCMS.TABS.TRAINING_PROGRAMS, 'Program ID', existing['Program ID']);
  const type = program ? program['Program Type'] : '';
  const endDateChanged = updates['End Date'] !== undefined && String(updates['End Date'] || '') !== String(existing['End Date'] || '');
  const submittedProbation = payload.probationHandOver === undefined ? undefined : String(payload.probationHandOver || '').trim();
  const probationChangedByUser = submittedProbation !== undefined && submittedProbation !== String(existing['Probation Hand Over'] || '');
  if (probationChangedByUser && submittedProbation) {
    updates['Probation Hand Over'] = parseDateIso_(submittedProbation, 'Probation Hand Over');
  } else if (endDateChanged || (probationChangedByUser && !submittedProbation)) {
    // End Date berubah: hitung ulang otomatis, kecuali user benar-benar mengubah tanggal manual.
    updates['Probation Hand Over'] = endDate ? probationDate_(endDate, type) : '';
  }
  const probation = updates['Probation Hand Over'] !== undefined ? updates['Probation Hand Over'] : existing['Probation Hand Over'];
  if (updates['Probation Hand Over'] !== undefined) updates["Re'assessment Date"] = probation ? addMonthsIso_(probation, 3) : '';
  else if (probation) updates["Re'assessment Date"] = addMonthsIso_(probation, 3);
  updateObjectBy_(GTCMS.TABS.TRAINING_MASTER, 'Record ID', recordId, updates);
  return { success: true, message: 'Monitoring training berhasil diperbarui.' };
}

function deleteTrainingRecord(recordId) {
  assertAuthorizedUser_();
  return withScriptLock_(() => {
    const found = updateObjectBy_(GTCMS.TABS.TRAINING_MASTER, 'Record ID', recordId, { 'Is Deleted': true, 'Updated At': nowIso_() });
    if (!found) throw new Error('Record training tidak ditemukan.');
    return { success: true, message: 'Record peserta berhasil diarsipkan.' };
  });
}

function getTrainingParticipantsForAttendance(programId, date) {
  assertAuthorizedUser_();
  const records = readObjects_(GTCMS.TABS.TRAINING_MASTER).filter(r => r['Program ID'] === programId && !isDeleted_(r));
  const selectedDate = date || todayIso_();
  const attendance = readObjects_(GTCMS.TABS.TRAINING_ATTENDANCE).filter(r => r['Program ID'] === programId && r['Tanggal Kehadiran'] === selectedDate);
  const map = attendance.reduce((m, r) => { m[r['Employee ID/NIK']] = r; return m; }, {});
  return records.map(r => {
    const a = map[r['Employee ID']];
    return { recordId: r['Record ID'], programId: programId, nik: r['Employee ID'], name: r['Employee Name'], position: r.Position,
      date: selectedDate, returnTime: a ? a['Jam Pulang'] : '17:00', status: a ? a['Status Kehadiran'] : 'Belum Absen', remarks: a ? a.Remarks : '' };
  });
}

function saveTrainingAttendance(payload) {
  assertAuthorizedUser_();
  payload = payload || {};
  const date = parseDateIso_(payload.date, 'Tanggal Kehadiran');
  const status = payload.status || 'Belum Absen';
  if (!GTCMS.ATTENDANCE_STATUSES.includes(status)) throw new Error('Status kehadiran tidak valid.');
  const time = String(payload.returnTime || '').trim();
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Format Jam Pulang tidak valid.');
  const finalStatus = time && status === 'Belum Absen' ? 'Hadir' : status;
  return withScriptLock_(() => {
    const program = getObjectBy_(GTCMS.TABS.TRAINING_PROGRAMS, 'Program ID', payload.programId);
    if (!program || isDeleted_(program)) throw new Error('Program training tidak ditemukan.');
    const record = getObjectBy_(GTCMS.TABS.TRAINING_MASTER, 'Record ID', payload.recordId);
    if (!record || record['Program ID'] !== payload.programId || isDeleted_(record)) throw new Error('Peserta tidak sesuai dengan program yang dipilih.');
    const rows = readObjects_(GTCMS.TABS.TRAINING_ATTENDANCE);
    const existing = rows.find(r => r['Program ID'] === payload.programId && r['Employee ID/NIK'] === record['Employee ID'] && r['Tanggal Kehadiran'] === date);
    const data = {
      'Record ID': existing ? existing['Record ID'] : newId_('TAT'), 'Program ID': payload.programId,
      'Employee ID/NIK': record['Employee ID'], 'Nama': record['Employee Name'], 'Tanggal Kehadiran': date,
      'Jam Pulang': time, 'Status Kehadiran': finalStatus,
      'Created At': existing ? existing['Created At'] : nowIso_(), 'Updated At': nowIso_()
    };
    if (existing) updateObjectBy_(GTCMS.TABS.TRAINING_ATTENDANCE, 'Record ID', existing['Record ID'], data);
    else appendObject_(GTCMS.TABS.TRAINING_ATTENDANCE, data);
    return { success: true, status: finalStatus, message: 'Kehadiran training berhasil disimpan.' };
  });
}

function getTrainingMonitoringSummary(params) {
  assertAuthorizedUser_();
  params = params || {};
  // Semua KPI, chart, dan rekap dihitung dari dataset peserta yang sama setelah filter.
  const rows = filterTrainingRows_(readObjects_(GTCMS.TABS.TRAINING_MASTER), params);
  const selectedProgramIds = new Set(rows.map(r => String(r['Program ID'] || '')).filter(Boolean));
  const programs = readObjects_(GTCMS.TABS.TRAINING_PROGRAMS)
    .filter(p => !isDeleted_(p) && selectedProgramIds.has(String(p['Program ID'] || '')));
  const status = countBy_(rows, 'Status');
  const remarks = countBy_(rows, 'Remarks');
  const codes = countBy_(rows, 'Training Code');
  const units = countBy_(rows, 'Training Unit');
  const versatilityTraining = countBy_(rows, 'Training Versatility');
  const positions = countBy_(rows, 'Position');
  const jobsites = countBy_(rows, 'Jobsite');
  const pics = countBy_(rows, 'PIC');
  const initial = {}, final = {};
  rows.forEach(r => {
    parseJsonArray_(r['Initial Versatility']).forEach(v => initial[v] = (initial[v] || 0) + 1);
    parseJsonArray_(r['Final Versatility']).forEach(v => final[v] = (final[v] || 0) + 1);
  });
  const average = key => {
    const values = rows.filter(r => r[key] !== '' && r[key] !== null && r[key] !== undefined)
      .map(r => Number(r[key])).filter(rValueIsNumeric_);
    return values.length ? Math.round(values.reduce((a,b) => a+b,0) / values.length * 100) / 100 : 0;
  };
  const trendDaily = {}, trendWeekly = {}, trendMonthly = {}, trendYearly = {}, participantsByProgram = {};
  const programIdToCode = {}, programIdToName = {};
  rows.forEach(r => {
    const programId = String(r['Program ID'] || '');
    const programLabel = [r['Training Name'] || r['Training Code'], r['Training Code'], r.Jobsite, r['Start Date'], programId].filter(Boolean).join(' · ');
    participantsByProgram[programLabel] = (participantsByProgram[programLabel] || 0) + 1;
    if (programId) { programIdToCode[programId] = String(r['Training Code'] || 'Belum Diisi'); programIdToName[programId] = String(r['Training Name'] || r['Training Code'] || 'Program'); }
    const d = String(r['Start Date'] || '').slice(0,10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    const year = d.slice(0,4), month = d.slice(5,7), day = Number(d.slice(8,10));
    const week = String(Math.ceil(day / 7)).padStart(2,'0');
    trendDaily[d] = (trendDaily[d] || 0) + 1;
    const wk = year + '-' + month + '-W' + week;
    trendWeekly[wk] = (trendWeekly[wk] || 0) + 1;
    trendMonthly[year + '-' + month] = (trendMonthly[year + '-' + month] || 0) + 1;
    trendYearly[year] = (trendYearly[year] || 0) + 1;
  });
  const achievement = {
    'Post Test Score': average('Post Test Score'),
    'TP Evaluation Score 1': average('TP Evaluation Score 1'),
    'TP Evaluation Score 2': average('TP Evaluation Score 2')
  };
  const countNumeric = key => rows.filter(r => r[key] !== '' && r[key] !== null && r[key] !== undefined && Number.isFinite(Number(r[key]))).length;
  const uniqueProgramsByCode = {};
  Object.keys(programIdToCode).forEach(id => { const code = programIdToCode[id]; uniqueProgramsByCode[code] = (uniqueProgramsByCode[code] || 0) + 1; });
  const scoreDistributions = {
    postTest: scoreFrequency_(rows, 'Post Test Score'),
    tpEvaluation1: scoreFrequency_(rows, 'TP Evaluation Score 1'),
    tpEvaluation2: scoreFrequency_(rows, 'TP Evaluation Score 2')
  };
  return { programs: programs.length, participants: rows.length, status, remarks, codes, programsByCode:uniqueProgramsByCode, units, versatilityTraining,
    positions, jobsites, pics, initialVersatility: initial, finalVersatility: final, participantsByProgram, programIdToName, achievement, scoreDistributions, trend:trendMonthly,
    trendDaily, trendWeekly, trendMonthly, trendYearly,
    averagePostTest: average('Post Test Score'), averageTP1: average('TP Evaluation Score 1'), averageTP2: average('TP Evaluation Score 2'),
    countWithPostTest: countNumeric('Post Test Score'), countWithTP1: countNumeric('TP Evaluation Score 1'), countWithTP2: countNumeric('TP Evaluation Score 2') };
}

function rValueIsNumeric_(n) { return Number.isFinite(n); }

function getCandidateForStage() {
  assertAuthorizedUser_();
  const rows = getCandidateRecords();
  return {
    interview: rows,
    practical: rows.filter(r => r.interviewDate),
    orientationCard: rows.filter(r => r.practicalResult === 'Lulus'),
    refresh: rows.filter(r => r.orientationProgress === 'Terbit Kartu Orientasi')
  };
}

function getModuleHealth() {
  assertAuthorizedUser_();
  const ss = getDb_();
  return Object.keys(GTCMS.HEADERS).map(name => ({ name: name, exists: !!ss.getSheetByName(name), rows: ss.getSheetByName(name) ? Math.max(0, ss.getSheetByName(name).getLastRow() - 1) : 0 }));
}
