/** Database helpers. Source tabs MP PT.GPE and Versatility Karyawan are never changed by setup. */
function getDb_() {
  return SpreadsheetApp.openById(GTCMS.SPREADSHEET_ID);
}

function setupDatabase() {
  assertAuthorizedUser_();
  const ss = getDb_();
  const created = [];
  Object.keys(GTCMS.HEADERS).forEach(name => {
    const existed = !!ss.getSheetByName(name);
    ensureOperationalSheet_(name, GTCMS.HEADERS[name]);
    if (!existed) created.push(name);
  });
  [GTCMS.SOURCE_EMPLOYEE_SHEET, GTCMS.SOURCE_VERSATILITY_SHEET].forEach(name => {
    if (!ss.getSheetByName(name)) throw new Error('Tab sumber wajib tidak ditemukan: ' + name + '. Pastikan nama tab sesuai PRD.');
  });
  seedSimperRatioDepartments_();
  seedRolePermissions_();
  const recruitmentRefreshStatusMigration = migrateRecruitmentRefreshStatuses_();
  const inductionQuestionSeed = seedInductionQuestionBank_();
  const inductionMappingSeed = seedInductionPositionMapping_();
  const inductionMappingMigration = migrateInductionCraneDutroMapping_();
  try {
    DriveApp.getFolderById(GTCMS.DRIVE_FOLDER_ID);
  } catch (err) {
    console.warn('Folder penyimpanan belum dapat diverifikasi: ' + err.message);
  }
  PropertiesService.getScriptProperties().setProperty(
    GTCMS.DATABASE_SETUP_VERSION_PROPERTY || 'GTCMS_DATABASE_SETUP_VERSION',
    GTCMS.DATABASE_SETUP_VERSION || GTCMS.VERSION
  );
  return { success: true, createdSheets: created, recruitmentRefreshStatusMigration: recruitmentRefreshStatusMigration, inductionQuestionBank: inductionQuestionSeed, inductionPositionMapping: inductionMappingSeed, inductionMappingMigration: inductionMappingMigration, message: created.length ? 'Struktur database berhasil disiapkan.' : 'Struktur database sudah tersedia.' };
}


/** Seed 22 department rows for Simper LV population ratio; Unit LV defaults to 0 and remains editable. */
function seedSimperRatioDepartments_() {
  const tab = GTCMS.V2_TABS.SIMPER_RATIO_LV;
  const sh = getSheetOrThrow_(tab);
  if (sh.getLastRow() > 1) return;
  const rows = GTCMS.SIMPER_DEPARTMENTS.map(d => [
    'PT.GPE', d.name, 0, 0, 0, 0, 'Kurang', nowIso_(), 'SYSTEM'
  ]);
  if (rows.length) sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
}

function ensureOperationalSheet_(sheetName, requiredHeaders) {
  const ss = getDb_();
  let sh = ss.getSheetByName(sheetName);
  if (!sh) sh = ss.insertSheet(sheetName);
  const lastCol = Math.max(sh.getLastColumn(), 1);
  let existing = sh.getLastRow() ? sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0] : [];
  if (!existing.length || existing.every(v => !String(v).trim())) {
    sh.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
    formatHeader_(sh, requiredHeaders.length);
    return sh;
  }
  const normalized = existing.map(normalizeHeader_);
  const missing = requiredHeaders.filter(h => !normalized.includes(normalizeHeader_(h)));
  if (missing.length) {
    sh.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
  }
  formatHeader_(sh, sh.getLastColumn());
  return sh;
}

function formatHeader_(sh, width) {
  if (!width) return;
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, width)
    .setBackground('#142E4D')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setWrap(true);
  sh.autoResizeColumns(1, Math.min(width, 12));
}

/** Normalize Sheet/display date strings to yyyy-MM-dd (timezone-aware). */
function normalizeGtcmsDate_(value) {
  if (value === null || value === undefined || value === '') return '';
  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, GTCMS.TIME_ZONE || 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  const text = String(value).trim();
  if (!text) return '';
  let m = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (m) {
    const y=Number(m[1]), mo=Number(m[2]), d=Number(m[3]);
    const dt=new Date(Date.UTC(y,mo-1,d));
    return dt.getUTCFullYear()===y && dt.getUTCMonth()===mo-1 && dt.getUTCDate()===d
      ? [String(y),String(mo).padStart(2,'0'),String(d).padStart(2,'0')].join('-') : '';
  }
  // Google Sheets commonly displays Indonesian dates as d/M/yyyy or dd-MM-yyyy.
  m = text.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (m) {
    const d=Number(m[1]), mo=Number(m[2]), y=Number(m[3]);
    const dt=new Date(Date.UTC(y,mo-1,d));
    return dt.getUTCFullYear()===y && dt.getUTCMonth()===mo-1 && dt.getUTCDate()===d
      ? [String(y),String(mo).padStart(2,'0'),String(d).padStart(2,'0')].join('-') : '';
  }
  const monthNames={jan:1,january:1,feb:2,february:2,mar:3,march:3,apr:4,april:4,may:5,jun:6,june:6,jul:7,july:7,aug:8,august:8,sep:9,sept:9,september:9,oct:10,october:10,nov:11,november:11,dec:12,december:12,
    jan:1,jan:1,feb:2,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,agu:8,ags:8,sep:9,okt:10,oct:10,nov:11,des:12,dec:12};
  m = text.toLowerCase().replace(/,/g,' ').replace(/\s+/g,' ').match(/^(\d{1,2})[\s\-]([a-z]+)[\s\-](\d{4})$/);
  if (m) {
    const d=Number(m[1]), mo=monthNames[m[2]], y=Number(m[3]);
    if (!mo) return '';
    const dt=new Date(Date.UTC(y,mo-1,d));
    return dt.getUTCFullYear()===y && dt.getUTCMonth()===mo-1 && dt.getUTCDate()===d
      ? [String(y),String(mo).padStart(2,'0'),String(d).padStart(2,'0')].join('-') : '';
  }
  return '';
}

function normalizeHeader_(value) {
  return String(value == null ? '' : value)
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function getSheetOrThrow_(sheetName) {
  const sh = getDb_().getSheetByName(sheetName);
  if (!sh) throw new Error('Tab tidak ditemukan: ' + sheetName);
  return sh;
}

function sortObjects_(rows, sortBy, sortDir, allowedFields) {
  if (!sortBy || !allowedFields || allowedFields.indexOf(sortBy) < 0) return rows;
  const direction = String(sortDir || 'asc').toLowerCase() === 'desc' ? -1 : 1;
  return rows.slice().sort((a, b) => {
    const av = a[sortBy] == null ? '' : a[sortBy];
    const bv = b[sortBy] == null ? '' : b[sortBy];
    if (av === '' && bv !== '') return 1;
    if (bv === '' && av !== '') return -1;
    const an = Number(av), bn = Number(bv);
    if (String(av).trim() && String(bv).trim() && Number.isFinite(an) && Number.isFinite(bn)) return (an - bn) * direction;
    return String(av).localeCompare(String(bv), 'id', { numeric: true, sensitivity: 'base' }) * direction;
  });
}

function readObjects_(sheetName) {
  const sh = getSheetOrThrow_(sheetName);
  const values = sh.getDataRange().getDisplayValues();
  if (values.length < 2) return [];
  const headers = values[0].map(h => String(h || '').trim());
  return values.slice(1).filter(row => row.some(v => String(v).trim() !== '')).map(row => {
    const obj = {};
    headers.forEach((h, i) => { if (h) obj[h] = row[i] == null ? '' : row[i]; });
    return obj;
  });
}

function readSourceObjects_(sheetName) {
  const cache = CacheService.getScriptCache();
  const cacheKey = 'GTCMS_SRC_' + normalizeHeader_(sheetName);
  const cacheTtlSeconds = GTCMS.SOURCE_CACHE_TTL_SECONDS || 45;
  const chunkChars = 20000; // tetap di bawah batas ukuran item cache untuk teks UTF-8 multibita.
  try {
    const metaRaw = cache.get(cacheKey + '_META');
    if (metaRaw) {
      const meta = JSON.parse(metaRaw);
      if (meta && Number(meta.chunks) > 0 && Number(meta.chunks) <= 40) {
        let json = '';
        for (let i = 0; i < Number(meta.chunks); i++) {
          const part = cache.get(cacheKey + '_' + i);
          if (part === null) { json = ''; break; }
          json += part;
        }
        if (json) return JSON.parse(json);
      }
      if (meta && meta.empty === true) return [];
    }
  } catch (cacheReadError) {
    console.warn('Cache sumber tidak dapat dibaca; data diambil langsung dari Sheet: ' + cacheReadError.message);
  }

  const sh = getSheetOrThrow_(sheetName);
  const values = sh.getDataRange().getDisplayValues();
  if (values.length < 2) {
    try { cache.put(cacheKey + '_META', JSON.stringify({ empty: true }), cacheTtlSeconds); } catch (ignored) {}
    return [];
  }
  const headers = values[0].map(h => String(h || '').trim());
  const normalizedHeaders = headers.map(normalizeHeader_);
  const rows = values.slice(1).filter(row => row.some(v => String(v).trim() !== '')).map(row => {
    const obj = {};
    headers.forEach((h, i) => { if (h) obj[h] = row[i] == null ? '' : row[i]; });
    obj.__normalized = {};
    normalizedHeaders.forEach((h, i) => { if (h) obj.__normalized[h] = row[i] == null ? '' : row[i]; });
    return obj;
  });

  // Cache dibagi beberapa item kecil. Jika ukuran total terlalu besar atau cache penuh,
  // fungsi tetap mengembalikan hasil baca Sheet tanpa menggagalkan modul.
  try {
    const json = JSON.stringify(rows);
    if (json.length <= 720000) {
      const chunks = [];
      for (let offset = 0; offset < json.length; offset += chunkChars) chunks.push(json.slice(offset, offset + chunkChars));
      chunks.forEach((part, index) => cache.put(cacheKey + '_' + index, part, cacheTtlSeconds));
      cache.put(cacheKey + '_META', JSON.stringify({ chunks: chunks.length }), cacheTtlSeconds);
    }
  } catch (cacheWriteError) {
    console.warn('Cache sumber tidak dapat disimpan; hasil baca Sheet tetap digunakan: ' + cacheWriteError.message);
  }
  return rows;
}

function clearSourceCache_(sheetName) {
  try {
    const cache = CacheService.getScriptCache();
    const cacheKey = 'GTCMS_SRC_' + normalizeHeader_(sheetName);
    const metaRaw = cache.get(cacheKey + '_META');
    if (metaRaw) {
      const meta = JSON.parse(metaRaw);
      for (let i = 0; i < Number(meta.chunks || 0); i++) cache.remove(cacheKey + '_' + i);
    }
    cache.remove(cacheKey + '_META');
  } catch (err) {
    console.warn('Cache sumber tidak berhasil dibersihkan: ' + err.message);
  }
}

function pickValue_(obj, aliases) {
  const normalized = obj && obj.__normalized ? obj.__normalized : null;
  for (const alias of aliases) {
    const key = normalizeHeader_(alias);
    if (normalized && Object.prototype.hasOwnProperty.call(normalized, key)) return normalized[key];
    if (obj && Object.prototype.hasOwnProperty.call(obj, alias)) return obj[alias];
  }
  return '';
}

function getHeaderMap_(sheetName) {
  const sh = getSheetOrThrow_(sheetName);
  const width = Math.max(sh.getLastColumn(), 1);
  const headers = sh.getRange(1, 1, 1, width).getDisplayValues()[0];
  const map = {};
  headers.forEach((h, i) => { if (h) map[normalizeHeader_(h)] = i + 1; });
  return { sheet: sh, headers: headers, map: map };
}

function appendObject_(sheetName, obj) {
  const info = getHeaderMap_(sheetName);
  const row = new Array(info.headers.length).fill('');
  Object.keys(obj).forEach(key => {
    const col = info.map[normalizeHeader_(key)];
    if (col) row[col - 1] = serializeCell_(obj[key]);
  });
  info.sheet.getRange(info.sheet.getLastRow() + 1, 1, 1, row.length).setValues([row]);
  return info.sheet.getLastRow();
}

function appendObjects_(sheetName, objects) {
  if (!objects || !objects.length) return;
  const info = getHeaderMap_(sheetName);
  const rows = objects.map(obj => {
    const row = new Array(info.headers.length).fill('');
    Object.keys(obj).forEach(key => {
      const col = info.map[normalizeHeader_(key)];
      if (col) row[col - 1] = serializeCell_(obj[key]);
    });
    return row;
  });
  info.sheet.getRange(info.sheet.getLastRow() + 1, 1, rows.length, info.headers.length).setValues(rows);
}

function updateObjectBy_(sheetName, keyHeader, keyValue, updates) {
  const info = getHeaderMap_(sheetName);
  const keyCol = info.map[normalizeHeader_(keyHeader)];
  if (!keyCol) throw new Error('Kolom kunci tidak ditemukan: ' + keyHeader);
  const lastRow = info.sheet.getLastRow();
  if (lastRow < 2) return false;
  const values = info.sheet.getRange(2, 1, lastRow - 1, info.headers.length).getDisplayValues();
  const target = String(keyValue);
  for (let r = 0; r < values.length; r++) {
    if (String(values[r][keyCol - 1]) === target) {
      const row = values[r].slice();
      Object.keys(updates).forEach(key => {
        const col = info.map[normalizeHeader_(key)];
        if (col) row[col - 1] = serializeCell_(updates[key]);
      });
      info.sheet.getRange(r + 2, 1, 1, info.headers.length).setValues([row]);
      return true;
    }
  }
  return false;
}

function getObjectBy_(sheetName, keyHeader, keyValue) {
  const rows = readObjects_(sheetName);
  const key = Object.keys(rows[0] || {}).find(h => normalizeHeader_(h) === normalizeHeader_(keyHeader)) || keyHeader;
  return rows.find(row => String(row[key] || '') === String(keyValue)) || null;
}

function serializeCell_(value) {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value) || (typeof value === 'object' && !(value instanceof Date))) return JSON.stringify(value);
  if (value instanceof Date) return Utilities.formatDate(value, GTCMS.TIME_ZONE, 'yyyy-MM-dd');
  return value;
}

function parseJsonArray_(value) {
  if (Array.isArray(value)) return value;
  if (!value) return [];
  try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; }
  catch (e) { return String(value).split(',').map(s => s.trim()).filter(Boolean); }
}

function nowIso_() {
  return Utilities.formatDate(new Date(), GTCMS.TIME_ZONE, "yyyy-MM-dd'T'HH:mm:ss");
}

function todayIso_() {
  return Utilities.formatDate(new Date(), GTCMS.TIME_ZONE, 'yyyy-MM-dd');
}

function newId_(prefix) {
  return (prefix ? prefix + '-' : '') + Utilities.getUuid().replace(/-/g, '').slice(0, 16).toUpperCase();
}

function withScriptLock_(callback) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return callback(); }
  finally { lock.releaseLock(); }
}

function isDeleted_(row) {
  return String(row['Is Deleted'] || '').toLowerCase() === 'true' || String(row['Is Deleted'] || '') === '1';
}

function asNumber_(value) {
  if (value === '' || value === null || value === undefined) return '';
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error('Nilai harus berupa angka.');
  return n;
}

function parseDateIso_(value, fieldLabel) {
  if (!value) throw new Error((fieldLabel || 'Tanggal') + ' wajib diisi.');
  const s = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error((fieldLabel || 'Tanggal') + ' tidak valid.');
  const parts = s.split('-').map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (isNaN(d.getTime()) || d.getUTCFullYear() !== parts[0] || d.getUTCMonth() !== parts[1] - 1 || d.getUTCDate() !== parts[2]) {
    throw new Error((fieldLabel || 'Tanggal') + ' tidak valid.');
  }
  return s;
}

function addMonthsIso_(isoDate, months) {
  if (!isoDate) return '';
  const parts = String(isoDate).split('-').map(Number);
  const year = parts[0], month = parts[1] - 1, day = parts[2];
  const totalMonth = month + Number(months);
  const targetYear = year + Math.floor(totalMonth / 12);
  const targetMonth = ((totalMonth % 12) + 12) % 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const targetDay = Math.min(day, lastDay);
  return [targetYear, String(targetMonth + 1).padStart(2,'0'), String(targetDay).padStart(2,'0')].join('-');
}

function addDaysIso_(isoDate, days) {
  const parts = String(isoDate).split('-').map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  d.setUTCDate(d.getUTCDate() + Number(days));
  return [d.getUTCFullYear(), String(d.getUTCMonth() + 1).padStart(2,'0'), String(d.getUTCDate()).padStart(2,'0')].join('-');
}


/** Default role matrix. Only Admin receives full access on first install. */
function seedRolePermissions_() {
  const tab = GTCMS.V2_TABS.ROLE_PERMISSIONS;
  const sh = getSheetOrThrow_(tab);
  if (sh.getLastRow() > 1) return;
  const roles = GTCMS_PERMISSION_ROLES_;
  const modules = gtcmsPermissionModules_();
  const now = nowIso_();
  const rows = [];
  roles.forEach(role => modules.forEach(module => {
    const admin = role === 'Admin Trainer';
    const defaultView = role !== 'Admin Trainer' && module.id === 'dashboard';
    rows.push([role,module.id,admin || defaultView ? 'TRUE' : 'FALSE',admin ? 'TRUE' : 'FALSE',admin ? 'TRUE' : 'FALSE',admin ? 'TRUE' : 'FALSE',admin ? 'TRUE' : 'FALSE',now,'SYSTEM']);
  }));
  if (rows.length) sh.getRange(2,1,rows.length,rows[0].length).setValues(rows);
  sh.setFrozenRows(1);
}
