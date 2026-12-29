/**
 * G-TCMS | Sub Menu 14 - Pendaftaran SIMPER Moving & Instruktur
 * Modul terisolasi: tidak mengubah proses SIMPER LV/BUS maupun modul GTCMS lainnya.
 */

function sm14EnsureSheets_() {
  ensureOperationalSheet_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION, GTCMS.HEADERS[GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION]);
  ensureOperationalSheet_(GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE, GTCMS.HEADERS[GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE]);
}

function sm14Constants_() {
  return {
    types: ['Moving', 'Instruktur'],
    remarks: [
      'Tes Teori', 'Tes Teori Mengulang', 'Tes Praktek Internal', 'Tes Praktek GAM',
      'Pengajuan Resume', 'Waiting BAST', 'Pengajuan Simper', 'Complate', 'Hold',
      'Cancel', "Re'assesment", 'Waiting Tes Teori'
    ],
    statuses: ['Close', 'Continue', 'Hold', 'Cancel'],
    autoRemarks: ['Waiting Tes Teori', 'Tes Teori', 'Tes Praktek Internal', 'Tes Praktek GAM'],
    certificateTypes: {
      'application/pdf': ['pdf'],
      'image/jpeg': ['jpg', 'jpeg'],
      'image/png': ['png']
    },
    maxCertificateBytes: 8 * 1024 * 1024
  };
}

function getSimperMovingBootstrap() {
  assertAuthorizedUser_();
  sm14EnsureSheets_();
  const currentYear = Number(Utilities.formatDate(new Date(), GTCMS.TIME_ZONE || 'Asia/Jakarta', 'yyyy'));
  const constants = sm14Constants_();
  return {
    types: constants.types,
    jobsites: (GTCMS.JOBSITES || []).slice(),
    movingTypes: (GTCMS.SIMPER_MOVING_TYPES || []).slice(),
    versatility: (GTCMS.TRAINING_VERSATILITY || []).slice(),
    pics: (GTCMS.PICS || []).slice(),
    remarks: constants.remarks,
    statuses: constants.statuses,
    years: Array.from({ length: 21 }, function (_, i) { return currentYear - 10 + i; }),
    currentYear: currentYear,
    today: todayIso_()
  };
}

function sm14NormalizeDepartment_(value) {
  return normalizeHeader_(String(value || '').trim());
}

function sm14IsEligibleDepartment_(type, department) {
  const d = sm14NormalizeDepartment_(department);
  if (type === 'Instruktur') return d === 'trainingcenter';
  if (type === 'Moving') return d === 'plant' || d === 'plantjo';
  return false;
}

function sm14EmployeeFromRaw_(raw) {
  return {
    nik: String(pickValue_(raw, ['NIK', 'NI Karyawan', 'Employee ID']) || '').trim(),
    name: String(pickValue_(raw, ['Nama Karyawan', 'Nama', 'Employee Name']) || '').trim(),
    position: String(pickValue_(raw, ['Jabatan Akhir', 'Jabatan', 'Position']) || '').trim(),
    jobsite: String(pickValue_(raw, ['Jobsite', 'Job Site', 'Site', 'Penempatan Jobsite', 'Penempatan', 'Project', 'Lokasi Kerja']) || '').trim(),
    department: String(pickValue_(raw, ['Departemen', 'Departement', 'Department', 'Dept']) || '').trim(),
    section: String(pickValue_(raw, ['Section', 'Section Akhir', 'Seksi', 'Seksi Akhir', 'Sub Section', 'Sub-Section']) || '').trim()
  };
}

function sm14FindEmployeeByNik_(nik) {
  const target = String(nik || '').trim();
  if (!target) return null;
  const rows = readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET);
  for (let i = 0; i < rows.length; i++) {
    const employee = sm14EmployeeFromRaw_(rows[i]);
    if (employee.nik === target) return employee;
  }
  return null;
}

/** Search only NIK/name and strictly filter departments according to the selected SIMPER type. */
function searchSimperMovingEmployees(query, typeSimper) {
  assertAuthorizedUser_();
  const q = String(query || '').trim().toLowerCase();
  const type = String(typeSimper || '').trim();
  if (['Moving', 'Instruktur'].indexOf(type) < 0) throw new Error('Pilih Type Simper terlebih dahulu.');
  if (q.length < 2) return [];
  return readSourceObjects_(GTCMS.SOURCE_EMPLOYEE_SHEET).map(sm14EmployeeFromRaw_)
    .filter(function (e) {
      return sm14IsEligibleDepartment_(type, e.department) &&
        (e.nik.toLowerCase().indexOf(q) >= 0 || e.name.toLowerCase().indexOf(q) >= 0);
    })
    .slice(0, 15);
}

function sm14GetField_(row, names) {
  const keys = Object.keys(row || {});
  for (let i = 0; i < names.length; i++) {
    const wanted = normalizeHeader_(names[i]);
    const actual = keys.find(function (k) { return normalizeHeader_(k) === wanted; });
    if (actual !== undefined && row[actual] !== null && row[actual] !== undefined) return row[actual];
  }
  return '';
}

function sm14ParseSelections_(value) {
  if (Array.isArray(value)) return value.map(function (x) { return String(x).trim(); }).filter(Boolean);
  const text = String(value || '').trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed.map(function (x) { return String(x).trim(); }).filter(Boolean);
  } catch (ignored) {}
  return text.split('|').map(function (x) { return x.trim(); }).filter(Boolean);
}

function sm14SerializeSelections_(values) {
  return (values || []).map(function (x) { return String(x).trim(); }).filter(Boolean).join(' | ');
}

function sm14NormalizeSelections_(values, label, allowNone) {
  const list = Array.isArray(values) ? values : (values ? [values] : []);
  const unique = Array.from(new Set(list.map(function (x) { return String(x || '').trim(); }).filter(Boolean)));
  const allowed = GTCMS.TRAINING_VERSATILITY || [];
  if (allowNone && unique.indexOf('-') >= 0) {
    if (unique.length > 1) throw new Error(label + ': pilihan "-" tidak dapat digabung dengan pilihan Versatility lain.');
    return ['-'];
  }
  unique.forEach(function (item) {
    if (allowed.indexOf(item) < 0) throw new Error(label + ' berisi pilihan yang tidak tersedia pada konfigurasi TRAINING_VERSATILITY: ' + item);
  });
  if (allowNone && !unique.length) return ['-'];
  return unique;
}

function sm14NormalizeScore_(value, label) {
  if (value === null || value === undefined || String(value).trim() === '') return '';
  const text = String(value).trim().replace(',', '.');
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(text)) throw new Error(label + ' harus berupa angka dengan maksimal dua angka desimal.');
  const number = Number(text);
  if (!Number.isFinite(number) || number < 0 || number > 100) throw new Error(label + ' harus berada pada rentang 0–100.');
  return number.toFixed(2);
}

function sm14NormalizeOptionalDate_(value, label) {
  if (value === null || value === undefined || String(value).trim() === '') return '';
  const date = v2DateIso_(value);
  if (!date) throw new Error(label + ' tidak valid.');
  return date;
}

function sm14StatusFromRemarks_(remarks) {
  if (remarks === 'Complate' || remarks === "Re'assesment") return 'Close';
  if (remarks === 'Hold') return 'Hold';
  if (remarks === 'Cancel') return 'Cancel';
  return 'Continue';
}

function sm14IsAutoRemark_(remarks) {
  return sm14Constants_().autoRemarks.indexOf(String(remarks || '')) >= 0;
}

function sm14AutoRemarkFromDates_(type, theoryDate, gpeDate, gamDate) {
  if (gamDate) return 'Tes Praktek GAM';
  if (type === 'Moving' && gpeDate) return 'Tes Praktek Internal';
  if (theoryDate) return 'Tes Teori';
  return 'Waiting Tes Teori';
}

function sm14GetYear_(value, existingYear) {
  const year = Number(value);
  if (!Number.isInteger(year) || String(value).trim() === '') throw new Error('Tahun pengajuan wajib dipilih.');
  const current = Number(Utilities.formatDate(new Date(), GTCMS.TIME_ZONE || 'Asia/Jakarta', 'yyyy'));
  if (year === Number(existingYear)) return year;
  if (year < current - 10 || year > current + 10) throw new Error('Tahun harus berada dalam rentang 10 tahun sebelum hingga 10 tahun sesudah tahun berjalan.');
  return year;
}

function sm14ExpandVersatilityOption_(option) {
  const raw = String(option || '').trim();
  if (!raw) return [];
  const pieces = raw.split(/\s*,\s*/).map(function (x) { return x.trim(); }).filter(Boolean);
  if (pieces.length < 2) return [raw];
  const expanded = [raw];
  let prefix = '';
  pieces.forEach(function (part, index) {
    if (index === 0) {
      expanded.push(part);
      if (/\s\d{2,4}$/.test(part)) prefix = part.replace(/\d{2,4}$/, '');
      else if (/^DZ\s+D\d+/i.test(part)) prefix = 'DZ ';
      else if (/^Lowboy\s+Volvo\s+/i.test(part)) prefix = 'Lowboy Volvo ';
      else prefix = '';
      return;
    }
    if (/^\d{2,4}$/.test(part) && prefix) expanded.push(prefix + part);
    else if (/^D\d+[A-Z]*$/i.test(part) && /^DZ\s*$/i.test(prefix)) expanded.push(prefix + part);
    else if (/^FH16\b/i.test(part) && /^Lowboy Volvo\s*$/i.test(prefix)) expanded.push(prefix + part);
    else {
      expanded.push(part);
      if (/\s\d{2,4}$/.test(part)) prefix = part.replace(/\d{2,4}$/, '');
      else if (/^DZ\s+D\d+/i.test(part)) prefix = 'DZ ';
      else if (/^Lowboy\s+Volvo\s+/i.test(part)) prefix = 'Lowboy Volvo ';
      else prefix = '';
    }
  });
  return Array.from(new Set(expanded.map(function (x) { return normalizeHeader_(x); }).filter(Boolean)));
}

function sm14SelectionAtoms_(values) {
  const set = {};
  (values || []).forEach(function (v) {
    if (v === '-') return;
    sm14ExpandVersatilityOption_(v).forEach(function (atom) {
      const normalized = normalizeHeader_(atom);
      if (normalized) set[normalized] = true;
    });
  });
  return set;
}

function sm14IntersectAtoms_(left, right) {
  return Object.keys(left || {}).filter(function (key) { return !!(right || {})[key]; });
}

function sm14DuplicateWarnings_(record, activeRows, excludedId) {
  const requested = sm14ParseSelections_(record['Versatility']);
  const current = sm14ParseSelections_(record['Versatility Saat Ini']).filter(function (x) { return x !== '-'; });
  const requestedAtoms = sm14SelectionAtoms_(requested);
  const currentAtoms = sm14SelectionAtoms_(current);
  const warnings = [];
  const seenRequested = {};
  let duplicateInsideRequest = false;
  requested.forEach(function (option) {
    const atoms = sm14SelectionAtoms_([option]);
    Object.keys(atoms).forEach(function (atom) {
      if (seenRequested[atom]) duplicateInsideRequest = true;
      seenRequested[atom] = true;
    });
  });
  if (duplicateInsideRequest) warnings.push('Pilihan Versatility yang diajukan memuat unit yang sama lebih dari satu kali.');
  const inCurrent = sm14IntersectAtoms_(requestedAtoms, currentAtoms);
  if (inCurrent.length) {
    warnings.push('Satu atau beberapa unit pada Versatility yang diajukan sudah terdapat pada Versatility Saat Ini.');
  }
  (activeRows || []).forEach(function (row) {
    if (String(sm14GetField_(row, ['ID Pendaftar'])) === String(excludedId || '')) return;
    if (String(sm14GetField_(row, ['NIK'])) !== String(record.NIK)) return;
    if (String(sm14GetField_(row, ['Type Simper'])) !== String(record['Type Simper'])) return;
    const previousRequested = sm14SelectionAtoms_(sm14ParseSelections_(sm14GetField_(row, ['Versatility'])));
    const previousCurrent = sm14SelectionAtoms_(sm14ParseSelections_(sm14GetField_(row, ['Versatility Saat Ini'])));
    const sameYear = Number(sm14GetField_(row, ['Tahun'])) === Number(record.Tahun);
    if (sameYear && sm14IntersectAtoms_(requestedAtoms, previousRequested).length) {
      warnings.push('Ditemukan pengajuan Versatility serupa pada tahun yang sama (' + sm14GetField_(row, ['ID Pendaftar']) + ').');
    }
    if (sm14IntersectAtoms_(requestedAtoms, previousCurrent).length) {
      warnings.push('Satu atau beberapa unit sudah tercatat pada Versatility Saat Ini di pengajuan sebelumnya (' + sm14GetField_(row, ['ID Pendaftar']) + ').');
    }
  });
  return Array.from(new Set(warnings));
}

function sm14GetRowNumberById_(sheetName, id) {
  const info = getHeaderMap_(sheetName);
  const keyCol = info.map[normalizeHeader_('ID Pendaftar')];
  if (!keyCol || info.sheet.getLastRow() < 2) return 0;
  const values = info.sheet.getRange(2, keyCol, info.sheet.getLastRow() - 1, 1).getDisplayValues();
  for (let i = 0; i < values.length; i++) if (String(values[i][0]) === String(id)) return i + 2;
  return 0;
}

function sm14NextApplicantId_(type, year, activeRows, archivedRows) {
  const prefix = (type === 'Moving' ? 'MOV-' : 'INS-') + year + '-';
  let max = 0;
  (activeRows || []).concat(archivedRows || []).forEach(function (row) {
    const id = String(sm14GetField_(row, ['ID Pendaftar']) || '');
    if (id.indexOf(prefix) !== 0) return;
    const n = Number(id.slice(prefix.length));
    if (Number.isInteger(n) && n > max) max = n;
  });
  return prefix + String(max + 1).padStart(4, '0');
}

function sm14MergeExistingPayload_(payload, existing) {
  const out = Object.assign({}, payload || {});
  if (!existing) return out;
  const fields = [
    [['typeSimper','Type Simper'],'Type Simper'], [['nik','NIK'],'NIK'],
    [['name','Nama'],'Nama'], [['position','Position'],'Position'],
    [['section','Section'],'Section'], [['jobsite','Jobsite'],'Jobsite'],
    [['department','Departemen'],'Departemen'], [['typeMoving','Type Moving'],'Type Moving'],
    [['pic','PIC'],'PIC'], [['versatility','Versatility'],'Versatility'],
    [['year','Tahun'],'Tahun'], [['versatilityCurrent','Versatility Saat Ini'],'Versatility Saat Ini'],
    [['tanggalTeori','Tanggal Teori'],'Tanggal Teori'], [['nilaiTeori','Avr. Nilai Teori'],'Avr. Nilai Teori'],
    [['tanggalTesPraktekGpe','Tanggal Tes Praktek GPE'],'Tanggal Tes Praktek GPE'],
    [['nilaiPraktekGpe','Avr. Nilai Praktek GPE'],'Avr. Nilai Praktek GPE'],
    [['tanggalPraktekGam','Tanggal Praktek GAM'],'Tanggal Praktek GAM'],
    [['nilaiPraktekGam','Avr. Nilai Praktek GAM'],'Avr. Nilai Praktek GAM'],
    [['remarks','Remarks'],'Remarks']
  ];
  fields.forEach(function (pair) {
    const aliases = pair[0], sourceKey = pair[1];
    const hasValue = aliases.some(function (key) {
      return Object.prototype.hasOwnProperty.call(out, key) && out[key] !== undefined && out[key] !== null && String(out[key]).trim() !== '';
    });
    if (!hasValue && existing[sourceKey] !== undefined && existing[sourceKey] !== null && String(existing[sourceKey]).trim() !== '') {
      // Field multi-select disimpan sebagai teks berpemisah '|', sedangkan normalisasi form menerima array.
      out[aliases[0]] = (sourceKey === 'Versatility' || sourceKey === 'Versatility Saat Ini')
        ? sm14ParseSelections_(existing[sourceKey])
        : existing[sourceKey];
    }
  });
  return out;
}

function sm14NormalizePayload_(payload, existing) {
  payload = sm14MergeExistingPayload_(payload, existing);
  const type = String(payload.typeSimper || payload['Type Simper'] || '').trim();
  if (type !== 'Moving' && type !== 'Instruktur') throw new Error('Type Simper wajib dipilih.');
  const nik = String(payload.nik || payload.NIK || '').trim();
  if (!nik) throw new Error('Karyawan wajib dipilih berdasarkan NIK atau Nama dari MP PT.GPE.');
  const employee = sm14FindEmployeeByNik_(nik);
  if (!employee && !(existing && nik === String(existing.NIK || '').trim())) throw new Error('NIK tidak ditemukan pada MP PT.GPE. Silakan cari dan pilih ulang karyawan.');
  const employeeData = employee || {nik:nik,name:String(existing.Nama||''),department:String(existing.Departemen||''),position:String(existing.Position||''),section:String(existing.Section||''),jobsite:String(existing.Jobsite||'')};
  const currentDepartment = String(payload.department || payload.Departemen || (existing && existing.Departemen) || employeeData.department || '').trim();
  if (!sm14IsEligibleDepartment_(type, currentDepartment)) {
    throw new Error(type === 'Instruktur'
      ? 'SIMPER Instruktur hanya diperuntukkan bagi karyawan Departemen Training Center.'
      : 'SIMPER Moving hanya diperuntukkan bagi karyawan Departemen Plant atau Plant-JO.');
  }

  const versatility = sm14NormalizeSelections_(payload.versatility || payload.Versatility, 'Versatility', false);
  if (!versatility.length) throw new Error('Versatility yang akan ditambahkan wajib dipilih.');
  const currentVersatility = sm14NormalizeSelections_(payload.versatilityCurrent || payload['Versatility Saat Ini'], 'Versatility Saat Ini', true);
  const year = sm14GetYear_(payload.year || payload.Tahun, existing ? existing.Tahun : '');
  const movingType = type === 'Moving' ? String(payload.typeMoving || payload['Type Moving'] || '').trim() : '';
  if (type === 'Moving' && (GTCMS.SIMPER_MOVING_TYPES || []).indexOf(movingType) < 0) throw new Error('Type Moving wajib dipilih dari daftar konfigurasi.');
  const pic = type === 'Moving' ? String(payload.pic || payload.PIC || '').trim() : '';
  if (type === 'Moving' && (GTCMS.PICS || []).indexOf(pic) < 0) throw new Error('PIC wajib dipilih dari konfigurasi PICS.');

  const theoryDate = sm14NormalizeOptionalDate_(payload.tanggalTeori !== undefined ? payload.tanggalTeori : payload['Tanggal Teori'], 'Tanggal Teori');
  const gpeDate = type === 'Moving' ? sm14NormalizeOptionalDate_(payload.tanggalTesPraktekGpe !== undefined ? payload.tanggalTesPraktekGpe : payload['Tanggal Tes Praktek GPE'], 'Tanggal Tes Praktek GPE') : '';
  const gamDate = sm14NormalizeOptionalDate_(payload.tanggalPraktekGam !== undefined ? payload.tanggalPraktekGam : payload['Tanggal Praktek GAM'], 'Tanggal Praktek GAM');
  const theoryScore = sm14NormalizeScore_(payload.nilaiTeori !== undefined ? payload.nilaiTeori : payload['Avr. Nilai Teori'], 'Avr. Nilai Teori');
  const gpeScore = type === 'Moving' ? sm14NormalizeScore_(payload.nilaiPraktekGpe !== undefined ? payload.nilaiPraktekGpe : payload['Avr. Nilai Praktek GPE'], 'Avr. Nilai Praktek GPE') : '';
  const gamScore = sm14NormalizeScore_(payload.nilaiPraktekGam !== undefined ? payload.nilaiPraktekGam : payload['Avr. Nilai Praktek GAM'], 'Avr. Nilai Praktek GAM');

  const constants = sm14Constants_();
  let remarks = String(payload.remarks || payload.Remarks || (existing && existing.Remarks) || 'Waiting Tes Teori').trim();
  if (constants.remarks.indexOf(remarks) < 0) throw new Error('Remarks tidak valid.');
  if (sm14IsAutoRemark_(remarks)) remarks = sm14AutoRemarkFromDates_(type, theoryDate, gpeDate, gamDate);
  const status = sm14StatusFromRemarks_(remarks);

  const changedNik = !!(existing && nik !== String(existing.NIK || '').trim());
  const masterSection = employeeData.section || '';
  const section = type === 'Moving' ? (String(payload.section || payload.Section || '').trim() || (!changedNik && existing ? String(existing.Section || '') : masterSection)) : '';
  const jobsite = String(payload.jobsite || payload.Jobsite || '').trim() || (!changedNik && existing ? String(existing.Jobsite || '') : '') || employeeData.jobsite;
  const allowedJobsites = (GTCMS.JOBSITES || []).map(function (x) { return String(x).trim(); });
  if (!jobsite || allowedJobsites.indexOf(jobsite) < 0) throw new Error('Jobsite wajib dipilih dari konfigurasi JOBSITES: ' + allowedJobsites.join(', ') + '.');
  const position = String(payload.position || payload.Position || '').trim() || (!changedNik && existing ? String(existing.Position || '') : '') || employeeData.position;
  const name = String(payload.name || payload.Nama || '').trim() || (!changedNik && existing ? String(existing.Nama || '') : '') || employeeData.name;
  const department = String(payload.department || payload.Departemen || '').trim() || (!changedNik && existing ? String(existing.Departemen || '') : '') || employeeData.department;
  const now = nowIso_();
  const out = {
    'NIK': employeeData.nik || nik,
    'Nama': name,
    'Position': position,
    'Section': section,
    'Jobsite': jobsite,
    'Departemen': department,
    'Type Simper': type,
    'Type Moving': movingType,
    'Versatility': sm14SerializeSelections_(versatility),
    'Tahun': year,
    'Versatility Saat Ini': sm14SerializeSelections_(currentVersatility),
    'Final Versatility': sm14SerializeSelections_(Array.from(new Set(currentVersatility.concat(versatility).filter(function (x) { return x !== '-'; })))),
    'Tanggal Teori': theoryDate,
    'Avr. Nilai Teori': theoryScore,
    'Tanggal Tes Praktek GPE': gpeDate,
    'Avr. Nilai Praktek GPE': gpeScore,
    'Tanggal Praktek GAM': gamDate,
    'Avr. Nilai Praktek GAM': gamScore,
    'Remarks': remarks,
    'Status': status,
    'Updated At': now
  };
  if (type === 'Moving') out.PIC = pic;
  else out.PIC = '';
  if (existing) {
    out['Sertifikat'] = existing['Sertifikat'] || 'Belum Memiliki';
    out['Certificate File ID'] = existing['Certificate File ID'] || '';
    out['Certificate URL'] = existing['Certificate URL'] || '';
    out['Certificate File Name'] = existing['Certificate File Name'] || '';
    out['Certificate MIME Type'] = existing['Certificate MIME Type'] || '';
    out['Certificate History'] = existing['Certificate History'] || '[]';
    out['Created At'] = existing['Created At'] || now;
    out['Created By'] = existing['Created By'] || '';
    out['Updated By'] = assertAuthorizedUser_();
  } else {
    out['Sertifikat'] = 'Belum Memiliki';
    out['Certificate File ID'] = '';
    out['Certificate URL'] = '';
    out['Certificate File Name'] = '';
    out['Certificate MIME Type'] = '';
    out['Certificate History'] = '[]';
    out['Created At'] = now;
    out['Created By'] = assertAuthorizedUser_();
    out['Updated By'] = assertAuthorizedUser_();
  }
  return out;
}

function saveSimperMovingRegistration(payload) {
  const email = assertAuthorizedUser_();
  payload = payload || {};
  sm14EnsureSheets_();
  return withScriptLock_(function () {
    const activeTab = GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION;
    const archiveTab = GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE;
    const id = String(payload.id || payload['ID Pendaftar'] || '').trim();
    const existing = id ? getObjectBy_(activeTab, 'ID Pendaftar', id) : null;
    if (id && !existing) throw new Error('Data pendaftaran tidak ditemukan atau sudah diarsipkan.');
    const normalized = sm14NormalizePayload_(payload, existing);
    const activeRows = readObjects_(activeTab);
    const archiveRows = readObjects_(archiveTab);
    const warnings = sm14DuplicateWarnings_(normalized, activeRows.concat(archiveRows), id);
    if (warnings.length && payload.allowDuplicates !== true) return { success: false, needsConfirmation: true, warnings: warnings };

    let applicantId = id;
    if (!existing) {
      applicantId = sm14NextApplicantId_(normalized['Type Simper'], normalized.Tahun, activeRows, readObjects_(archiveTab));
      normalized['ID Pendaftar'] = applicantId;
      appendObject_(activeTab, normalized);
    } else {
      const oldType = String(existing['Type Simper'] || '');
      const oldYear = Number(existing.Tahun || 0);
      const typeOrYearChanged = oldType !== normalized['Type Simper'] || oldYear !== Number(normalized.Tahun);
      if (typeOrYearChanged) {
        // Keep the MOV/INS and year portion of the automatic ID consistent after edits.
        applicantId = sm14NextApplicantId_(normalized['Type Simper'], normalized.Tahun,
          activeRows.filter(function (row) { return String(sm14GetField_(row, ['ID Pendaftar'])) !== id; }), archiveRows);
      }
      normalized['ID Pendaftar'] = applicantId;
      if (!updateObjectBy_(activeTab, 'ID Pendaftar', id, normalized)) throw new Error('Perubahan data pendaftaran gagal disimpan.');
    }
    return {
      success: true,
      id: applicantId,
      message: existing ? 'Perubahan pendaftaran ' + applicantId + ' berhasil disimpan.' : 'Pendaftaran SIMPER berhasil disimpan dengan ID ' + applicantId + '.'
    };
  });
}

function sm14RecordDto_(row) {
  const out = Object.assign({}, row || {});
  out['Versatility'] = sm14ParseSelections_(sm14GetField_(row, ['Versatility']));
  out['Versatility Saat Ini'] = sm14ParseSelections_(sm14GetField_(row, ['Versatility Saat Ini']));
  out['Final Versatility'] = sm14ParseSelections_(sm14GetField_(row, ['Final Versatility']));
  ['Tanggal Teori', 'Tanggal Tes Praktek GPE', 'Tanggal Praktek GAM'].forEach(function (key) {
    out[key] = v2DateIso_(sm14GetField_(row, [key])) || '';
  });
  out['Certificate History Count'] = (function () {
    try { const value = JSON.parse(String(sm14GetField_(row, ['Certificate History']) || '[]')); return Array.isArray(value) ? value.length : 0; }
    catch (ignored) { return 0; }
  })();
  return out;
}

function listSimperMovingRegistrations(params) {
  assertAuthorizedUser_();
  sm14EnsureSheets_();
  params = params || {};
  let rows = readObjects_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION);
  const overview = sm14Overview_(rows);
  const search = String(params.search || '').trim().toLowerCase();
  const type = String(params.type || '').trim();
  const status = String(params.status || '').trim();
  const year = String(params.year || '').trim();
  rows = rows.filter(function (r) {
    const matchSearch = !search || [
      sm14GetField_(r, ['ID Pendaftar']), sm14GetField_(r, ['NIK']), sm14GetField_(r, ['Nama']),
      sm14GetField_(r, ['Departemen']), sm14GetField_(r, ['Type Simper']), sm14GetField_(r, ['Type Moving']),
      sm14GetField_(r, ['Versatility']), sm14GetField_(r, ['Final Versatility']), sm14GetField_(r, ['PIC'])
    ].join(' ').toLowerCase().indexOf(search) >= 0;
    return matchSearch && (!type || String(sm14GetField_(r, ['Type Simper'])) === type) &&
      (!status || String(sm14GetField_(r, ['Status'])) === status) &&
      (!year || String(sm14GetField_(r, ['Tahun'])) === year);
  });
  rows.sort(function (a, b) { return String(sm14GetField_(b, ['Created At'])).localeCompare(String(sm14GetField_(a, ['Created At']))); });
  const total = rows.length;
  const page = Math.max(1, Number(params.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize || 25)));
  rows = rows.slice((page - 1) * pageSize, page * pageSize).map(sm14RecordDto_).map(function (r) {
    delete r['Certificate File ID']; delete r['Certificate URL']; delete r['Certificate MIME Type']; delete r['Certificate History'];
    return r;
  });
  return { rows: rows, total: total, page: page, pageSize: pageSize, overview: overview };
}

function sm14Overview_(rows) {
  const active = rows || [];
  const count = function (predicate) { return active.filter(predicate).length; };
  return {
    total: active.length,
    moving: count(function (r) { return sm14GetField_(r, ['Type Simper']) === 'Moving'; }),
    instruktur: count(function (r) { return sm14GetField_(r, ['Type Simper']) === 'Instruktur'; }),
    close: count(function (r) { return sm14GetField_(r, ['Status']) === 'Close'; }),
    continue: count(function (r) { return sm14GetField_(r, ['Status']) === 'Continue'; }),
    hold: count(function (r) { return sm14GetField_(r, ['Status']) === 'Hold'; }),
    cancel: count(function (r) { return sm14GetField_(r, ['Status']) === 'Cancel'; }),
    certificate: count(function (r) { return sm14GetField_(r, ['Sertifikat']) === 'Sudah Memiliki'; })
  };
}

function getSimperMovingRegistration(id) {
  assertAuthorizedUser_();
  sm14EnsureSheets_();
  const row = getObjectBy_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION, 'ID Pendaftar', String(id || '').trim());
  if (!row) throw new Error('Data pendaftaran SIMPER tidak ditemukan.');
  const out = sm14RecordDto_(row);
  delete out['Certificate File ID']; delete out['Certificate URL']; delete out['Certificate MIME Type']; delete out['Certificate History'];
  return out;
}

function getSimperMovingArchiveRegistration(id) {
  assertAuthorizedUser_();
  sm14EnsureSheets_();
  const row = getObjectBy_(GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE, 'ID Pendaftar', String(id || '').trim());
  if (!row) throw new Error('Data arsip SIMPER tidak ditemukan.');
  return sm14RecordDto_(row);
}

function listSimperMovingArchive(params) {
  assertAuthorizedUser_();
  sm14EnsureSheets_();
  params = params || {};
  let rows = readObjects_(GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE);
  const search = String(params.search || '').trim().toLowerCase();
  const type = String(params.type || '').trim();
  rows = rows.filter(function (r) {
    return (!type || String(sm14GetField_(r, ['Type Simper'])) === type) &&
      (!search || [sm14GetField_(r, ['ID Pendaftar']), sm14GetField_(r, ['NIK']), sm14GetField_(r, ['Nama']), sm14GetField_(r, ['Departemen'])].join(' ').toLowerCase().indexOf(search) >= 0);
  });
  rows.sort(function (a, b) { return String(sm14GetField_(b, ['Archived At'])).localeCompare(String(sm14GetField_(a, ['Archived At']))); });
  const total = rows.length;
  const page = Math.max(1, Number(params.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(params.pageSize || 25)));
  rows = rows.slice((page - 1) * pageSize, page * pageSize).map(sm14RecordDto_).map(function (r) {
    delete r['Certificate File ID']; delete r['Certificate URL']; delete r['Certificate MIME Type']; delete r['Certificate History'];
    return r;
  });
  return { rows: rows, total: total, page: page, pageSize: pageSize };
}

function archiveSimperMovingRegistration(id) {
  const email = assertAuthorizedUser_();
  sm14EnsureSheets_();
  const applicantId = String(id || '').trim();
  if (!applicantId) throw new Error('ID Pendaftar tidak valid.');
  return withScriptLock_(function () {
    const activeTab = GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION;
    const archiveTab = GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE;
    const row = getObjectBy_(activeTab, 'ID Pendaftar', applicantId);
    if (!row) throw new Error('Data pendaftaran tidak ditemukan.');
    const archived = Object.assign({}, row, { 'Archived At': nowIso_(), 'Archived By': email, 'Archive Reason': 'Soft Delete oleh Admin Trainer' });
    appendObject_(archiveTab, archived);
    const rowNumber = sm14GetRowNumberById_(activeTab, applicantId);
    if (!rowNumber) throw new Error('Data berhasil disalin ke arsip, tetapi baris sumber tidak ditemukan. Silakan periksa sheet arsip sebelum mengulang.');
    getSheetOrThrow_(activeTab).deleteRow(rowNumber);
    return { success: true, message: 'Data ' + applicantId + ' dipindahkan ke arsip dan dapat dipulihkan.' };
  });
}

function restoreSimperMovingRegistration(id) {
  const email = assertAuthorizedUser_();
  sm14EnsureSheets_();
  const applicantId = String(id || '').trim();
  if (!applicantId) throw new Error('ID Pendaftar tidak valid.');
  return withScriptLock_(function () {
    const activeTab = GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION;
    const archiveTab = GTCMS.V2_TABS.SIMPER_MOVING_ARCHIVE;
    if (getObjectBy_(activeTab, 'ID Pendaftar', applicantId)) throw new Error('ID Pendaftar sudah terdapat pada daftar aktif.');
    const row = getObjectBy_(archiveTab, 'ID Pendaftar', applicantId);
    if (!row) throw new Error('Data arsip tidak ditemukan.');
    const restored = Object.assign({}, row);
    delete restored['Archived At']; delete restored['Archived By']; delete restored['Archive Reason'];
    restored['Updated At'] = nowIso_(); restored['Updated By'] = email;
    appendObject_(activeTab, restored);
    const rowNumber = sm14GetRowNumberById_(archiveTab, applicantId);
    if (!rowNumber) throw new Error('Data berhasil dipulihkan, tetapi baris arsip tidak ditemukan. Silakan periksa kedua sheet.');
    getSheetOrThrow_(archiveTab).deleteRow(rowNumber);
    return { success: true, message: 'Data ' + applicantId + ' berhasil dipulihkan ke daftar aktif.' };
  });
}

function sm14GetCertificateFolder_() {
  const root = DriveApp.getFolderById(GTCMS.DRIVE_FOLDER_ID);
  const folderName = 'Sertifikat SIMPER Moving & Instruktur';
  const matches = root.getFoldersByName(folderName);
  return matches.hasNext() ? matches.next() : root.createFolder(folderName);
}

function uploadSimperMovingCertificate(payload) {
  const email = assertAuthorizedUser_();
  payload = payload || {};
  sm14EnsureSheets_();
  const applicantId = String(payload.id || '').trim();
  const fileName = String(payload.fileName || '').trim();
  let mimeType = String(payload.mimeType || '').toLowerCase().trim();
  let base64 = String(payload.base64 || '').trim();
  if (!applicantId) throw new Error('ID Pendaftar wajib tersedia sebelum sertifikat diunggah.');
  if (!getObjectBy_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION, 'ID Pendaftar', applicantId)) throw new Error('Data pendaftaran aktif tidak ditemukan.');
  if (!fileName || !base64) throw new Error('File sertifikat belum dipilih.');
  base64 = base64.replace(/^data:[^,]*;base64,/i, '').replace(/\s/g, '');
  if (base64.length > Math.ceil(sm14Constants_().maxCertificateBytes * 4 / 3) + 16) throw new Error('Ukuran sertifikat maksimal 8 MB.');
  const extensionMatch = fileName.toLowerCase().match(/\.([a-z0-9]+)$/);
  const extension = extensionMatch ? extensionMatch[1] : '';
  const allowedMime = sm14Constants_().certificateTypes;
  if (!mimeType && extension === 'pdf') mimeType = 'application/pdf';
  if (!mimeType && ['jpg', 'jpeg'].indexOf(extension) >= 0) mimeType = 'image/jpeg';
  if (!mimeType && extension === 'png') mimeType = 'image/png';
  if (!allowedMime[mimeType] || allowedMime[mimeType].indexOf(extension) < 0) throw new Error('Format sertifikat hanya PDF, JPG, JPEG, atau PNG.');
  const bytes = Utilities.base64Decode(base64);
  if (bytes.length > sm14Constants_().maxCertificateBytes) throw new Error('Ukuran sertifikat maksimal 8 MB.');

  let createdFile = null;
  try {
    const folder = sm14GetCertificateFolder_();
    const safeOriginalName = fileName.replace(/[\\/:*?"<>|#%{}~&]/g, '_').slice(0, 140);
    const timestamp = Utilities.formatDate(new Date(), GTCMS.TIME_ZONE || 'Asia/Jakarta', 'yyyyMMdd_HHmmss');
    const storedName = applicantId + '_' + timestamp + '_' + safeOriginalName;
    const blob = Utilities.newBlob(bytes, mimeType, storedName);
    createdFile = folder.createFile(blob);
    createdFile.setDescription('Sertifikat SIMPER ' + applicantId + ' · diunggah oleh ' + email);

    return withScriptLock_(function () {
      const row = getObjectBy_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION, 'ID Pendaftar', applicantId);
      if (!row) throw new Error('Data pendaftaran tidak ditemukan ketika sertifikat akan ditautkan.');
      let history = [];
      try { const parsed = JSON.parse(String(row['Certificate History'] || '[]')); if (Array.isArray(parsed)) history = parsed; } catch (ignored) {}
      if (row['Certificate File ID']) {
        history.push({
          fileId: String(row['Certificate File ID']),
          fileName: String(row['Certificate File Name'] || ''),
          mimeType: String(row['Certificate MIME Type'] || ''),
          url: String(row['Certificate URL'] || ''),
          replacedAt: nowIso_(),
          replacedBy: email
        });
      }
      const updates = {
        'Sertifikat': 'Sudah Memiliki',
        'Certificate File ID': createdFile.getId(),
        'Certificate URL': createdFile.getUrl(),
        'Certificate File Name': safeOriginalName,
        'Certificate MIME Type': mimeType,
        'Certificate History': JSON.stringify(history),
        'Updated At': nowIso_(),
        'Updated By': email
      };
      if (!updateObjectBy_(GTCMS.V2_TABS.SIMPER_MOVING_REGISTRATION, 'ID Pendaftar', applicantId, updates)) throw new Error('Referensi sertifikat gagal ditautkan ke database.');
      return { success: true, message: 'Sertifikat berhasil diunggah. Keterangan berubah menjadi Sudah Memiliki.', certificateStatus: 'Sudah Memiliki', fileName: safeOriginalName, historyCount: history.length };
    });
  } catch (err) {
    if (createdFile) {
      try { createdFile.setTrashed(true); } catch (ignored) {}
    }
    throw err;
  }
}
