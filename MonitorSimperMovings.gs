/**
 * G-TCMS | Sub Menu 15 - Monitoring SIMPER Moving
 * Modul tambahan (additive). Membaca dan mengelola record Moving yang dibuat Sub Menu 14.
 * Tidak membuat database pendaftaran baru dan tidak mengubah proses SIMPER LV/BUS.
 */

/**
 * Validasi sumber data tanpa membuat sheet kosong secara otomatis.
 * Monitoring wajib membaca sheet transaksi yang sama dengan Sub Menu 14.
 */
function sm15EnsureSheets_() {
  var ss = getDb_();
  var registrationName = GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION;
  var registrationSheet = ss.getSheetByName(registrationName);
  if (!registrationSheet) {
    var similar = ss.getSheets().filter(function (sh) { return /simper.*moving|moving.*simper/i.test(sh.getName()); })
      .map(function (sh) { return sh.getName() + ' (' + Math.max(0, sh.getLastRow() - 1) + ' data)'; });
    throw new Error('Sheet sumber Sub Menu 14 tidak ditemukan: "' + registrationName + '". Monitoring tidak membuat sheet transaksi baru. Periksa nama tab database dan GTCMS.SPREADSHEET_ID.' +
      (similar.length ? ' Tab terkait yang ditemukan: ' + similar.join('; ') + '.' : ' Tidak ditemukan tab lain yang namanya mengandung SIMPER Moving.'));
  }
  return registrationSheet;
}

function sm15EnsureArchiveSheet_() {
  var ss = getDb_();
  var archiveName = GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE;
  var archiveSheet = ss.getSheetByName(archiveName);
  if (!archiveSheet) throw new Error('Sheet arsip Sub Menu 14 tidak ditemukan: "' + archiveName + '". Jalankan setup database Sub Menu 14 terlebih dahulu.');
  return archiveSheet;
}

function sm15GetField_(row, names) {
  if (typeof sm14GetField_ === 'function') return sm14GetField_(row, names);
  var keys = Object.keys(row || {});
  for (var i = 0; i < names.length; i++) {
    var wanted = normalizeHeader_(names[i]);
    var actual = keys.find(function (key) { return normalizeHeader_(key) === wanted; });
    if (actual !== undefined && row[actual] !== null && row[actual] !== undefined) return row[actual];
  }
  return '';
}

function sm15IsMoving_(row) {
  var type = normalizeHeader_(String(sm15GetField_(row, ['Type Simper', 'Tipe Simper', 'Jenis Simper']) || ''));
  return type === 'moving' || type === 'simpermoving' || type === 'mov' || (type.indexOf('moving') >= 0 && type.indexOf('instruktur') < 0);
}

/** Ringkasan diagnosis sumber untuk membedakan sheet kosong, Type Simper berbeda, dan filter keliru. */
function sm15BuildSourceDiagnostics_(rows, sheetName) {
  rows = rows || [];
  var typeCounts = {};
  var movingCount = 0;
  rows.forEach(function (row) {
    var rawType = String(sm15GetField_(row, ['Type Simper', 'Tipe Simper', 'Jenis Simper']) || '').trim();
    var label = rawType || '(kosong)';
    typeCounts[label] = (typeCounts[label] || 0) + 1;
    if (sm15IsMoving_(row)) movingCount++;
  });
  var ss = getDb_();
  var sheet = ss.getSheetByName(sheetName);
  var actualHeaders = sheet && sheet.getLastColumn()
    ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0]
    : [];
  var hasTypeColumn = actualHeaders.some(function (header) { return normalizeHeader_(header) === 'typesimper'; });
  var relatedSheets = ss.getSheets().filter(function (sh) {
    return sh.getName() !== sheetName && /simper.*moving|moving.*simper/i.test(sh.getName()) && sh.getLastRow() > 1;
  }).map(function (sh) {
    return { name: sh.getName(), records: Math.max(0, sh.getLastRow() - 1) };
  });
  return {
    spreadsheetName: ss.getName(),
    sheetName: sheetName,
    sheetExists: !!sheet,
    sheetLastRow: sheet ? sheet.getLastRow() : 0,
    hasTypeColumn: hasTypeColumn,
    actualHeaders: actualHeaders,
    totalRecords: rows.length,
    movingRecords: movingCount,
    typeCounts: typeCounts,
    relatedSheetsWithData: relatedSheets
  };
}

/** Fungsi diagnosis yang dapat dijalankan manual dari Apps Script editor. */
function diagnoseSimperMovingMonitorData() {
  assertAuthorizedUser_();
  var sheet = sm15EnsureSheets_();
  var rows = readObjects_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION);
  var diagnostics = sm15BuildSourceDiagnostics_(rows, GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION);
  diagnostics.expectedSheet = GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION;
  diagnostics.expectedHeaders = GTCMS.HEADERS[GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION];
  diagnostics.actualHeaders = sheet.getLastColumn() ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0] : [];
  diagnostics.message = diagnostics.movingRecords
    ? 'Data Moving ditemukan pada sheet sumber.'
    : !diagnostics.hasTypeColumn
      ? 'Kolom Type Simper tidak ditemukan pada header sheet sumber.'
      : diagnostics.totalRecords
        ? 'Sheet berisi data, tetapi nilai Type Simper belum dikenali sebagai Moving. Periksa typeCounts.'
        : 'Sheet sumber ditemukan tetapi belum memiliki record.';
  Logger.log(JSON.stringify(diagnostics, null, 2));
  return diagnostics;
}

function sm15ParseHistory_(value) {
  try {
    var parsed = JSON.parse(String(value || '[]'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

function sm15Dto_(row, includePrivate) {
  var dto = typeof sm14RecordDto_ === 'function' ? sm14RecordDto_(row) : Object.assign({}, row || {});
  var history = sm15ParseHistory_(row && row['Certificate History']);
  dto.certificate = {
    status: String(row && row['Sertifikat'] || 'Belum Memiliki'),
    fileId: String(row && row['Certificate File ID'] || ''),
    fileName: String(row && row['Certificate File Name'] || ''),
    mimeType: String(row && row['Certificate MIME Type'] || ''),
    url: String(row && row['Certificate URL'] || ''),
    history: history
  };
  if (!includePrivate) {
    delete dto['Certificate File ID'];
    delete dto['Certificate File Name'];
    delete dto['Certificate URL'];
    delete dto['Certificate MIME Type'];
    delete dto['Certificate History'];
    dto.certificate = { status: String(row && row['Sertifikat'] || 'Belum Memiliki'), historyCount: history.length };
  }
  return dto;
}

function getSimperMovingMonitorBootstrap() {
  assertAuthorizedUser_();
  sm15EnsureSheets_();
  var base = getSimperMovingBootstrap();
  return {
    jobsites: base.jobsites || [],
    movingTypes: base.movingTypes || [],
    versatility: base.versatility || [],
    pics: base.pics || [],
    remarks: base.remarks || [],
    statuses: base.statuses || [],
    years: base.years || [],
    currentYear: base.currentYear,
    today: base.today
  };
}

function sm15GroupCount_(rows, field) {
  var result = {};
  (rows || []).forEach(function (row) {
    var key = String(row[field] || 'Belum Diisi').trim() || 'Belum Diisi';
    result[key] = (result[key] || 0) + 1;
  });
  return result;
}

function sm15Overview_(rows) {
  rows = (rows || []).filter(sm15IsMoving_);
  var count = function (fn) { return rows.filter(fn).length; };
  return {
    total: rows.length,
    continue: count(function (r) { return String(r.Status) === 'Continue'; }),
    close: count(function (r) { return String(r.Status) === 'Close'; }),
    hold: count(function (r) { return String(r.Status) === 'Hold'; }),
    cancel: count(function (r) { return String(r.Status) === 'Cancel'; }),
    certificate: count(function (r) { return String(r.Sertifikat) === 'Sudah Memiliki'; }),
    noCertificate: count(function (r) { return String(r.Sertifikat) !== 'Sudah Memiliki'; }),
    byRemarks: sm15GroupCount_(rows, 'Remarks'),
    byJobsite: sm15GroupCount_(rows, 'Jobsite'),
    byMovingType: sm15GroupCount_(rows, 'Type Moving'),
    byPic: sm15GroupCount_(rows, 'PIC'),
    bySection: sm15GroupCount_(rows, 'Section'),
    byYear: sm15GroupCount_(rows, 'Tahun')
  };
}

function sm15FilterRows_(rows, params) {
  params = params || {};
  var search = String(params.search || '').trim().toLowerCase();
  var filters = {
    year: String(params.year || '').trim(),
    jobsite: String(params.jobsite || '').trim(),
    section: String(params.section || '').trim(),
    movingType: String(params.movingType || '').trim(),
    pic: String(params.pic || '').trim(),
    remarks: String(params.remarks || '').trim(),
    status: String(params.status || '').trim(),
    certificate: String(params.certificate || '').trim()
  };
  return (rows || []).filter(function (r) {
    if (!sm15IsMoving_(r)) return false;
    var haystack = [r['ID Pendaftar'], r.NIK, r.Nama, r.Position, r.Section, r.Jobsite, r.Departemen,
      r['Type Moving'], r.PIC, r.Versatility, r['Versatility Saat Ini'], r['Final Versatility'], r.Tahun,
      r.Remarks, r.Status].join(' ').toLowerCase();
    if (search && haystack.indexOf(search) < 0) return false;
    if (filters.year && String(r.Tahun) !== filters.year) return false;
    if (filters.jobsite && String(r.Jobsite) !== filters.jobsite) return false;
    if (filters.section && String(r.Section) !== filters.section) return false;
    if (filters.movingType && String(r['Type Moving']) !== filters.movingType) return false;
    if (filters.pic && String(r.PIC) !== filters.pic) return false;
    if (filters.remarks && String(r.Remarks) !== filters.remarks) return false;
    if (filters.status && String(r.Status) !== filters.status) return false;
    if (filters.certificate === 'yes' && String(r.Sertifikat) !== 'Sudah Memiliki') return false;
    if (filters.certificate === 'no' && String(r.Sertifikat) === 'Sudah Memiliki') return false;
    return true;
  });
}

function sm15SortRows_(rows) {
  return rows.sort(function (a, b) {
    var dateA = String(a['Archived At'] || a['Updated At'] || a['Created At'] || '');
    var dateB = String(b['Archived At'] || b['Updated At'] || b['Created At'] || '');
    return dateB.localeCompare(dateA) || String(b['ID Pendaftar'] || '').localeCompare(String(a['ID Pendaftar'] || ''));
  });
}

function sm15PageResult_(rows, params, includePrivate) {
  params = params || {};
  var total = rows.length;
  var requestedPageSize = Number(params.pageSize || 25);
  var pageSize = Number.isFinite(requestedPageSize) ? Math.min(100, Math.max(1, Math.trunc(requestedPageSize))) : 25;
  var pageCount = Math.max(1, Math.ceil(total / pageSize));
  var requestedPage = Number(params.page || 1);
  var page = Number.isFinite(requestedPage) ? Math.min(pageCount, Math.max(1, Math.trunc(requestedPage))) : 1;
  var start = (page - 1) * pageSize;
  var pageRows = rows.slice(start, start + pageSize).map(function (r) { return sm15Dto_(r, !!includePrivate); });
  return { rows: pageRows, total: total, page: page, pageSize: pageSize, pageCount: pageCount };
}

function listSimperMovingMonitorRecords(params) {
  assertAuthorizedUser_();
  sm15EnsureSheets_();
  var allRows = readObjects_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION);
  var sourceDiagnostics = sm15BuildSourceDiagnostics_(allRows, GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION);
  var sourceRows = allRows.filter(sm15IsMoving_);
  var filtered = sm15SortRows_(sm15FilterRows_(sourceRows, params));
  var result = sm15PageResult_(filtered, params, false);
  result.sourceDiagnostics = sourceDiagnostics;
  result.overview = sm15Overview_(sourceRows);
  result.filterOptions = {
    sections: Array.from(new Set(sourceRows.map(function (r) { return String(r.Section || '').trim(); }).filter(Boolean))).sort(),
    years: Array.from(new Set(sourceRows.map(function (r) { return String(r.Tahun || '').trim(); }).filter(Boolean))).sort().reverse()
  };
  return result;
}

function listSimperMovingMonitorArchive(params) {
  assertAuthorizedUser_();
  sm15EnsureSheets_();
  sm15EnsureArchiveSheet_();
  var rows = readObjects_(GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE).filter(sm15IsMoving_);
  var filtered = sm15SortRows_(sm15FilterRows_(rows, params));
  var result = sm15PageResult_(filtered, params, false);
  result.overview = sm15Overview_(readObjects_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION).filter(sm15IsMoving_));
  result.filterOptions = {
    sections: Array.from(new Set(rows.map(function (r) { return String(r.Section || '').trim(); }).filter(Boolean))).sort(),
    years: Array.from(new Set(rows.map(function (r) { return String(r.Tahun || '').trim(); }).filter(Boolean))).sort().reverse()
  };
  return result;
}

function getSimperMovingMonitorRecord(id, archiveMode) {
  assertAuthorizedUser_();
  sm15EnsureSheets_();
  var targetId = String(id || '').trim();
  if (!targetId) throw new Error('ID Pendaftar tidak valid.');
  if (archiveMode) sm15EnsureArchiveSheet_();
  var sheetName = archiveMode ? GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE : GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION;
  var row = getObjectBy_(sheetName, 'ID Pendaftar', targetId);
  if (!row || !sm15IsMoving_(row)) throw new Error('Data SIMPER Moving tidak ditemukan.');
  return sm15Dto_(row, true);
}

/** Update Sub Menu 15 menggunakan satu pintu validasi penyimpanan dari Sub Menu 14. */
function updateSimperMovingMonitorRecord(id, payload) {
  assertAuthorizedUser_();
  sm15EnsureSheets_();
  var targetId = String(id || '').trim();
  var existing = getObjectBy_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION, 'ID Pendaftar', targetId);
  if (!existing || !sm15IsMoving_(existing)) throw new Error('Record aktif SIMPER Moving tidak ditemukan.');
  payload = Object.assign({}, payload || {}, {
    id: targetId,
    typeSimper: 'Moving',
    nik: String(existing.NIK || '')
  });
  return saveSimperMovingRegistration(payload);
}

function archiveSimperMovingMonitorRecord(id) {
  assertAuthorizedUser_();
  sm15EnsureSheets_();
  sm15EnsureArchiveSheet_();
  var row = getObjectBy_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION, 'ID Pendaftar', String(id || '').trim());
  if (!row || !sm15IsMoving_(row)) throw new Error('Record aktif SIMPER Moving tidak ditemukan.');
  return archiveSimperMovingRegistration(id);
}

function restoreSimperMovingMonitorRecord(id) {
  assertAuthorizedUser_();
  sm15EnsureSheets_();
  sm15EnsureArchiveSheet_();
  var row = getObjectBy_(GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE, 'ID Pendaftar', String(id || '').trim());
  if (!row || !sm15IsMoving_(row)) throw new Error('Record arsip SIMPER Moving tidak ditemukan.');
  return restoreSimperMovingRegistration(id);
}

/** Return certificate history for the requested Moving record without changing Drive permissions. */
function getSimperMovingMonitorCertificate(id, historyIndex, archiveMode) {
  assertAuthorizedUser_();
  sm15EnsureSheets_();
  if (archiveMode) sm15EnsureArchiveSheet_();
  var sheetName = archiveMode ? GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE : GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION;
  var row = getObjectBy_(sheetName, 'ID Pendaftar', String(id || '').trim());
  if (!row || !sm15IsMoving_(row)) throw new Error('Record SIMPER Moving tidak ditemukan.');
  var index = historyIndex === null || historyIndex === undefined || historyIndex === '' ? -1 : Number(historyIndex);
  if (!Number.isInteger(index) || index < -1) throw new Error('Indeks riwayat sertifikat tidak valid.');
  if (index < 0) {
    if (!row['Certificate File ID']) throw new Error('Sertifikat aktif belum tersedia.');
    return {
      fileId: String(row['Certificate File ID']),
      fileName: String(row['Certificate File Name'] || 'Sertifikat'),
      mimeType: String(row['Certificate MIME Type'] || ''),
      url: String(row['Certificate URL'] || '')
    };
  }
  var history = sm15ParseHistory_(row['Certificate History']);
  if (!history[index] || !history[index].fileId) throw new Error('Riwayat sertifikat tidak ditemukan.');
  return {
    fileId: String(history[index].fileId),
    fileName: String(history[index].fileName || 'Sertifikat Sebelumnya'),
    mimeType: String(history[index].mimeType || ''),
    url: String(history[index].url || ''),
    replacedAt: String(history[index].replacedAt || ''),
    replacedBy: String(history[index].replacedBy || '')
  };
}
