/** G-TCMS V1 completion extensions. */
function matchesPeriod_(value, params) {
  const d = normalizeGtcmsDate_(value);
  if (!d) return false;
  if (params.year && d.slice(0, 4) !== String(params.year)) return false;
  if (params.month && d.slice(5, 7) !== String(params.month).padStart(2, '0')) return false;
  if (params.week && String(Math.ceil(Number(d.slice(8, 10)) / 7)) !== String(params.week)) return false;
  if (params.startDate && d < params.startDate) return false;
  if (params.endDate && d > params.endDate) return false;
  return true;
}

function scoreFrequency_(rows, key) {
  const result = {};
  rows.forEach(row => {
    const raw = row[key];
    if (raw === '' || raw === null || raw === undefined || !Number.isFinite(Number(raw))) return;
    const label = String(Number(raw));
    result[label] = (result[label] || 0) + 1;
  });
  return result;
}

function getRecruitmentAnalytics(params) {
  assertAuthorizedUser_();
  params = params || {};
  const candidates = readObjects_(GTCMS.TABS.CANDIDATES).filter(r => !isDeleted_(r));
  const practical = readObjects_(GTCMS.TABS.PRACTICAL_TESTS);
  const cards = readObjects_(GTCMS.TABS.ORIENTATION_CARDS);
  const refresh = readObjects_(GTCMS.TABS.REFRESH);
  const attendance = readObjects_(GTCMS.TABS.ORIENTATION_ATTENDANCE);
  const closes = readObjects_(GTCMS.TABS.ORIENTATION_CLOSE);
  const pMap = latestRowsByCandidate_(practical);
  const cMap = latestRowsByCandidate_(cards);
  const rMap = latestRowsByCandidate_(refresh);
  const xMap = latestRowsByCandidate_(closes);
  const search = String(params.search || '').toLowerCase().trim();
  let candidateRows = candidates.filter(c => !search || [c['Candidate ID'],c['Nama Lengkap'],c['Posisi Pelamar']].join(' ').toLowerCase().includes(search));
  if (params.progress) {
    const master = buildRecruitmentMaster_(candidates, practical, cards, refresh, closes, attendance);
    const eligibleIds = new Set(master.filter(r => r.progress === params.progress).map(r => r.candidateId));
    candidateRows = candidateRows.filter(c => eligibleIds.has(c['Candidate ID']));
  }
  const candidateIds = new Set(candidateRows.map(c => String(c['Candidate ID'])));
  const inPeriod = value => matchesPeriod_(value, params);
  const uniqueIds = rows => new Set(rows.map(r => String(r.candidateId || r['Candidate ID'] || '')).filter(Boolean)).size;
  const interviewRows = candidateRows.filter(c => inPeriod(c['Tanggal Interview'])).map(c => ({
    candidateId:c['Candidate ID'], name:c['Nama Lengkap'], position:c['Posisi Pelamar'], date:normalizeGtcmsDate_(c['Tanggal Interview']),
    score:c['Nilai Teori'], result:c['Hasil Interview'], remarks:c.Remarks || ''
  }));
  const practicalRows = candidateRows.filter(c => pMap[c['Candidate ID']] && inPeriod(pMap[c['Candidate ID']]['Tanggal Tes Praktek'])).map(c => {
    const r=pMap[c['Candidate ID']]; return {candidateId:c['Candidate ID'],name:c['Nama Lengkap'],position:c['Posisi Pelamar'],date:normalizeGtcmsDate_(r['Tanggal Tes Praktek']),score:r['Nilai Tes Praktek'],result:r['Hasil Tes Praktek'],versatility:parseJsonArray_(r['Versatility Unit']).join(', ')};
  });
  const cardRows = candidateRows.filter(c => cMap[c['Candidate ID']] && inPeriod(cMap[c['Candidate ID']]['Tanggal Pengajuan'])).map(c => {
    const r=cMap[c['Candidate ID']]; return {candidateId:c['Candidate ID'],name:c['Nama Lengkap'],position:c['Posisi Pelamar'],date:normalizeGtcmsDate_(r['Tanggal Pengajuan']),progress:r.Progress,bast:r['No. BAST']};
  });
  const refreshRows = candidateRows.filter(c => rMap[c['Candidate ID']] && inPeriod(rMap[c['Candidate ID']]['Tanggal Refresh'])).map(c => {
    const r=rMap[c['Candidate ID']]; return {candidateId:c['Candidate ID'],name:c['Nama Lengkap'],position:c['Posisi Pelamar'],date:normalizeGtcmsDate_(r['Tanggal Refresh']),score:r['Nilai Refresh'],location:r['Lokasi Orientasi']};
  });

  // Kehadiran dideduplikasi per kandidat/tanggal. Bila ditemukan record lama ganda,
  // catatan yang paling baru diperbarui menjadi sumber status hari tersebut.
  const attendanceMap = {};
  attendance.forEach(row => {
    const id=String(row['Candidate ID'] || ''), date=normalizeGtcmsDate_(row['Tanggal Orientasi']);
    if (!candidateIds.has(id) || !date || !inPeriod(date)) return;
    const key=id+'|'+date, stamp=String(row['Updated At'] || row['Created At'] || '');
    if (!attendanceMap[key] || stamp >= attendanceMap[key].stamp) attendanceMap[key]={row:row,stamp:stamp};
  });
  const allAttendanceDayMap = buildOrientationAttendanceDayMap_(attendance, todayIso_());
  const orientationRows = Object.keys(attendanceMap).map(key => attendanceMap[key].row).map(r => {
    const id = String(r['Candidate ID'] || '');
    const eventDate = normalizeGtcmsDate_(r['Tanggal Orientasi']);
    const refreshDate = normalizeGtcmsDate_((rMap[id] || {})['Tanggal Refresh']);
    const orientationDay = getOrientationAttendanceDayInfo_(allAttendanceDayMap, id, refreshDate, eventDate).days;
    return {
      'Candidate ID':id, 'NIK':r.NIK || '', 'Nama':r.Nama || '', 'Posisi':r.Posisi || '',
      'Status Kehadiran':r['Status Kehadiran'], 'Tanggal Orientasi':eventDate,
      'Site':r.Site || '', 'Lokasi Orientasi':r['Lokasi Orientasi'] || '', 'Jam Pulang':r['Jam Pulang'] || '', 'Remarks':r.Remarks || '', 'Orientasi Hari ke-X':orientationDay
    };
  }).sort((a,b)=>String(b['Tanggal Orientasi']).localeCompare(String(a['Tanggal Orientasi'])));
  const closeRows = candidateRows.filter(c => xMap[c['Candidate ID']] && inPeriod(xMap[c['Candidate ID']]['Tanggal Close Orientasi'])).map(c => {
    const r=xMap[c['Candidate ID']]; return {candidateId:c['Candidate ID'],name:c['Nama Lengkap'],position:c['Posisi Pelamar'],date:normalizeGtcmsDate_(r['Tanggal Close Orientasi']),score:r['Nilai Orientasi']};
  });

  // Orientasi aktif dihitung dari peserta yang sudah Refresh dan belum Close,
  // termasuk peserta yang belum mempunyai catatan absensi pertama.
  const hasPeriod = Boolean(params.year || params.month || params.week || params.startDate || params.endDate);
  const attendanceDatesByCandidate = {};
  orientationRows.forEach(r => {
    const id=String(r['Candidate ID']);
    if (!attendanceDatesByCandidate[id]) attendanceDatesByCandidate[id]=[];
    attendanceDatesByCandidate[id].push(r['Tanggal Orientasi']);
  });
  const activeOrientationRows = candidateRows.filter(c => {
    const id=String(c['Candidate ID']), refreshRecord=rMap[id], closeRecord=xMap[id];
    if (!refreshRecord || closeRecord) return false;
    if (!hasPeriod) return true;
    const dates=[refreshRecord['Tanggal Refresh']].concat(attendanceDatesByCandidate[id] || []);
    return dates.some(inPeriod);
  }).map(c => ({candidateId:c['Candidate ID'],name:c['Nama Lengkap'],position:c['Posisi Pelamar'],date:String(rMap[c['Candidate ID']]['Tanggal Refresh'] || '').slice(0,10)}));

  const avg = (rows, key) => {
    const vals=rows.filter(r=>r[key]!==''&&r[key]!==null&&r[key]!==undefined).map(r=>Number(r[key])).filter(Number.isFinite);
    return vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length*100)/100:0;
  };
  const trendDaily = {}, trendWeekly = {}, trendMonthly = {}, trendYearly = {}, trendByStage = {};
  const trendEvents = [];
  const addEvents = (rows, stage) => rows.forEach(r => { if (r.date) trendEvents.push({date:r.date,stage:stage,candidateId:r.candidateId}); });
  addEvents(interviewRows, 'Interview');
  addEvents(practicalRows, 'Tes Praktik');
  addEvents(cardRows, 'Kartu Orientasi');
  addEvents(refreshRows, 'Refresh');
  addEvents(orientationRows.map(r=>({date:r['Tanggal Orientasi'],candidateId:r['Candidate ID']})), 'Kehadiran Orientasi');
  addEvents(closeRows, 'Close Orientasi');
  trendEvents.forEach(event => {
    const date=event.date, year=date.slice(0,4), month=date.slice(5,7), day=Number(date.slice(8,10));
    trendDaily[date]=(trendDaily[date]||0)+1;
    const week=year+'-'+month+'-W'+String(Math.ceil(day/7)).padStart(2,'0');
    trendWeekly[week]=(trendWeekly[week]||0)+1;
    trendMonthly[year+'-'+month]=(trendMonthly[year+'-'+month]||0)+1;
    trendYearly[year]=(trendYearly[year]||0)+1;
    trendByStage[event.stage]=(trendByStage[event.stage]||0)+1;
  });
  const byPosition = countBy_(interviewRows.map(r=>({'Posisi':r.position})), 'Posisi');
  const stageCounts = {
    'Interview & Verifikasi Berkas': uniqueIds(interviewRows),
    'Tes Praktek': uniqueIds(practicalRows),
    'Pengajuan Kartu Orientasi': uniqueIds(cardRows),
    'Refresh Karyawan Baru': uniqueIds(refreshRows),
    'Orientasi Hari ke-X': uniqueIds(activeOrientationRows),
    'Close Orientasi / Penyerahan Dept.': uniqueIds(closeRows)
  };
  const sortRows = rows => rows.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  sortRows(interviewRows); sortRows(practicalRows); sortRows(cardRows); sortRows(refreshRows); sortRows(closeRows);
  const orientationStatus = countBy_(orientationRows,'Status Kehadiran');
  return {
    stages: stageCounts,
    currentProgress: countBy_(buildRecruitmentMaster_(candidates, practical, cards, refresh, closes, attendance).filter(r=>candidateIds.has(String(r.candidateId))), 'progress'),
    interview: {rows:interviewRows,count:interviewRows.length,averageScore:avg(interviewRows,'score'),result:countBy_(interviewRows,'result')},
    practical: {rows:practicalRows,count:practicalRows.length,averageScore:avg(practicalRows,'score'),result:countBy_(practicalRows,'result')},
    cards: {rows:cardRows,count:cardRows.length,progress:countBy_(cardRows,'progress')},
    refresh: {rows:refreshRows,count:refreshRows.length,averageScore:avg(refreshRows,'score'),locations:countBy_(refreshRows,'location')},
    orientation: {rows:orientationRows,count:orientationRows.length,attendance:orientationStatus,uniqueCandidates:uniqueIds(orientationRows),activeCandidates:activeOrientationRows.length},
    close: {rows:closeRows,count:closeRows.length,averageScore:avg(closeRows,'score')},
    byPosition,
    scoreDistribution: {
      interview: scoreFrequency_(interviewRows, 'score'),
      practical: scoreFrequency_(practicalRows, 'score'),
      refresh: scoreFrequency_(refreshRows, 'score'),
      orientation: scoreFrequency_(closeRows, 'score')
    },
    trend: trendMonthly, trendDaily: trendDaily, trendWeekly: trendWeekly, trendMonthly: trendMonthly, trendYearly: trendYearly,
    trendByStage: trendByStage, totalActivities: trendEvents.length
  };
}

function getOrientationAttendanceOverview(date) {
  assertAuthorizedUser_();
  const selectedDate = date || todayIso_();
  const rows = listOrientationAttendance(selectedDate);
  const statuses = Object.assign({ 'Belum Absen': 0, 'Hadir': 0, 'Ijin': 0, 'Sakit': 0, 'Alpa': 0, 'STB': 0 }, countBy_(rows, 'status'));
  const sites = countBy_(rows, 'site');
  const locations = countBy_(rows, 'location');
  // status dipertahankan sebagai alias agar kompatibel dengan frontend lama.
  return {
    date: selectedDate,
    total: rows.length,
    statuses: statuses,
    status: statuses,
    sites: sites,
    locations: locations,
    present: statuses.Hadir || 0,
    notMarked: statuses['Belum Absen'] || 0,
    other: (statuses.Ijin || 0) + (statuses.Sakit || 0) + (statuses.Alpa || 0) + (statuses.STB || 0)
  };
}

/** Ringkasan Overview khusus halaman Pendaftaran Calon Karyawan. */
function getCandidateRegistrationOverview() {
  assertAuthorizedUser_();
  const rows = getCandidateRecords();
  const analytics = getRecruitmentAnalytics({});
  return {
    total: rows.length,
    stages: analytics.stages || {},
    currentProgress: analytics.currentProgress || {},
    byPosition: analytics.byPosition || {},
    interviewResults: analytics.interview && analytics.interview.result || {},
    practicalResults: analytics.practical && analytics.practical.result || {},
    interviewAverage: analytics.interview && analytics.interview.averageScore || 0,
    practicalAverage: analytics.practical && analytics.practical.averageScore || 0,
    refreshAverage: analytics.refresh && analytics.refresh.averageScore || 0,
    orientationAverage: analytics.close && analytics.close.averageScore || 0,
    activeOrientation: (analytics.stages || {})['Orientasi Hari ke-X'] || 0,
    closedOrientation: (analytics.stages || {})['Close Orientasi / Penyerahan Dept.'] || 0
  };
}

function getSystemReadiness() {
  assertAuthorizedUser_();
  const ss = getDb_();
  const requiredSources = [GTCMS.SOURCE_EMPLOYEE_SHEET, GTCMS.SOURCE_VERSATILITY_SHEET];
  const sources = requiredSources.map(name => {
    const sh=ss.getSheetByName(name);
    return {name,exists:!!sh,rows:sh?Math.max(0,sh.getLastRow()-1):0,headers:sh&&sh.getLastColumn()?sh.getRange(1,1,1,sh.getLastColumn()).getDisplayValues()[0]:[]};
  });
  const operational = getModuleHealth();
  let driveFolder=false, logo=false;
  try { DriveApp.getFolderById(GTCMS.DRIVE_FOLDER_ID); driveFolder=true; } catch(e) {}
  try { DriveApp.getFileById(GTCMS.LOGO_FILE_ID); logo=true; } catch(e) {}
  return {spreadsheetId:GTCMS.SPREADSHEET_ID,sources,operational,driveFolder,logo,timeZone:GTCMS.TIME_ZONE,weekMode:GTCMS.WEEK_MODE,orientationDayMode:GTCMS.ORIENTATION_DAY_MODE};
}


/** Backup hanya dapat diminta pengguna yang ada pada allowlist. */
function createGtcmsBackup() {
  assertAuthorizedUser_();
  return createGtcmsBackupCore_();
}

/** Fungsi inti backup; dipanggil wrapper manual dan trigger harian. */
function createGtcmsBackupCore_() {
  const root = DriveApp.getFolderById(GTCMS.DRIVE_FOLDER_ID);
  const folders = root.getFoldersByName('G-TCMS_Backups');
  const backupRoot = folders.hasNext() ? folders.next() : root.createFolder('G-TCMS_Backups');
  const stamp = Utilities.formatDate(new Date(), GTCMS.TIME_ZONE, 'yyyyMMdd_HHmmss');
  const snapshot = backupRoot.createFolder('G-TCMS_Backup_' + stamp);
  const source = DriveApp.getFileById(GTCMS.SPREADSHEET_ID);
  const spreadsheetCopy = source.makeCopy('G-TCMS_Database_' + stamp, snapshot);
  const driveFilesFolder = snapshot.createFolder('DriveFiles');
  const copied = copyDriveFolderContents_(root, driveFilesFolder, true, GTCMS.SPREADSHEET_ID);
  return {
    success: true,
    name: snapshot.getName(),
    folderId: snapshot.getId(),
    folderUrl: snapshot.getUrl(),
    spreadsheetName: spreadsheetCopy.getName(),
    spreadsheetId: spreadsheetCopy.getId(),
    copiedFiles: copied.files,
    copiedFolders: copied.folders,
    createdAt: nowIso_()
  };
}

/** Menyalin isi folder secara rekursif; folder backup sebelumnya selalu dikecualikan. */
function copyDriveFolderContents_(sourceFolder, destinationFolder, skipBackupRoot, excludedFileId) {
  const result = { files: 0, folders: 0 };
  const files = sourceFolder.getFiles();
  while (files.hasNext()) {
    const file = files.next();
    if (excludedFileId && file.getId && file.getId() === excludedFileId) continue;
    file.makeCopy(file.getName(), destinationFolder);
    result.files++;
  }
  const folders = sourceFolder.getFolders();
  while (folders.hasNext()) {
    const folder = folders.next();
    if (skipBackupRoot && folder.getName() === 'G-TCMS_Backups') continue;
    const target = destinationFolder.createFolder(folder.getName());
    const child = copyDriveFolderContents_(folder, target, false, excludedFileId);
    result.folders += 1 + child.folders;
    result.files += child.files;
  }
  return result;
}

/**
 * Restore database ke spreadsheet produksi.
 * Wajib memasukkan confirmationText = 'REPLACE_LIVE_DATABASE'.
 * Fungsi membuat backup baru sebelum mengganti tab; jalankan dari editor Apps Script.
 */
function restoreGtcmsDatabaseBackup(backupSpreadsheetId, confirmationText) {
  assertAuthorizedUser_();
  if (String(confirmationText || '') !== 'REPLACE_LIVE_DATABASE') {
    throw new Error("Restore dibatalkan. Konfirmasi harus persis 'REPLACE_LIVE_DATABASE'.");
  }
  if (!backupSpreadsheetId || String(backupSpreadsheetId) === GTCMS.SPREADSHEET_ID) {
    throw new Error('ID spreadsheet backup tidak valid.');
  }
  return withScriptLock_(() => {
    const backup = SpreadsheetApp.openById(String(backupSpreadsheetId));
    const target = getDb_();
    const backupNames = backup.getSheets().map(sh => sh.getName());
    [GTCMS.SOURCE_EMPLOYEE_SHEET, GTCMS.SOURCE_VERSATILITY_SHEET].forEach(name => {
      if (backupNames.indexOf(name) < 0) throw new Error('Backup tidak lengkap. Tab sumber tidak ditemukan: ' + name);
    });
    // Snapshot kondisi saat ini sebelum tindakan restore yang bersifat destruktif.
    const safety = createGtcmsBackup();
    const restored = [];
    backup.getSheets().forEach((sourceSheet, index) => {
      const name = sourceSheet.getName();
      const temporaryName = ('__RESTORE_' + index + '_' + Date.now()).slice(0, 90);
      const copiedSheet = sourceSheet.copyTo(target);
      copiedSheet.setName(temporaryName);
      const existing = target.getSheetByName(name);
      if (existing) target.deleteSheet(existing);
      copiedSheet.setName(name);
      restored.push(name);
    });
    setupDatabase();
    return { success: true, restoredSheets: restored, safetyBackupFolderId: safety.folderId,
      message: 'Restore database selesai. Backup kondisi sebelum restore: ' + safety.folderUrl };
  });
}

/**
 * Menyalin kembali berkas dari folder DriveFiles pada backup ke folder penyimpanan aktif.
 * Berkas dipulihkan sebagai salinan baru; file yang ada tidak dihapus atau ditimpa.
 */
function restoreGtcmsDriveFilesBackup(backupFolderId, confirmationText) {
  assertAuthorizedUser_();
  if (String(confirmationText || '') !== 'RESTORE_DRIVE_FILES') {
    throw new Error("Restore Drive dibatalkan. Konfirmasi harus persis 'RESTORE_DRIVE_FILES'.");
  }
  const backupFolder = DriveApp.getFolderById(String(backupFolderId));
  const children = backupFolder.getFoldersByName('DriveFiles');
  if (!children.hasNext()) throw new Error('Folder DriveFiles tidak ditemukan pada backup.');
  const source = children.next();
  const destination = DriveApp.getFolderById(GTCMS.DRIVE_FOLDER_ID);
  const copied = copyDriveFolderContents_(source, destination, false, '');
  return { success: true, copiedFiles: copied.files, copiedFolders: copied.folders,
    message: 'Berkas dipulihkan sebagai salinan baru. Periksa duplikasi sebelum digunakan.' };
}

/** Pasang backup harian pukul 02.00; dijalankan manual setelah kebijakan backup disetujui. */
function installDailyBackupTrigger() {
  assertAuthorizedUser_();
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'runScheduledGtcmsBackup_').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('runScheduledGtcmsBackup_').timeBased().everyDays(1).atHour(2).create();
  return {success:true, message:'Trigger backup harian pukul 02.00 telah dipasang.'};
}

function removeDailyBackupTrigger() {
  assertAuthorizedUser_();
  let removed = 0;
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'runScheduledGtcmsBackup_').forEach(t => { ScriptApp.deleteTrigger(t); removed++; });
  return {success:true, removed:removed, message:'Trigger backup harian telah dihapus.'};
}

function runScheduledGtcmsBackup_() {
  return createGtcmsBackupCore_();
}
