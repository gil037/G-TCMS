/**
 * G-TCMS | Configuration
 * Versi 1.0 - PT Graha Prima Energy | Jobsite PT.GAM
 * Zona waktu operasional: Asia/Jakarta
 */
const GTCMS = Object.freeze({
  APP_NAME: 'GPE Training Management System',
  APP_SHORT_NAME: 'G-TCMS',
  VERSION: '2.0',
  TAGLINE: 'Integrated System for Training, Administration & Development',
  TIME_ZONE: 'Asia/Jakarta',
  SPREADSHEET_ID: '1GJm6G5FvEvsYSrPDVUrgv55ziToRqAId4SL0lXTFwjc',
  DRIVE_FOLDER_ID: '1movLXUUp_zTkAzC_bg-nk6-bzRGeIiPm',
  LOGO_FILE_ID: '1SuyChGmNURxnMQg_y8_t7RFlZ36YiVhL',
  LOGO_TC_SELF_ID: '1Q1a93Ckm4dwZt53SVHk6FP9-rXh5KHur',
  LOGO_GPE_SELF_ID: '1JbtgLtdlb6ssiEF73DBcY2Bqa3iyPCfw',
  INDUCTION_CERT_SIGNATURE_FILE_ID: '10dd2GzsNePf4yIxwp-RmETI40Ttgv2ZQ', // Tanda tangan Pjs Superintendent TC-GPE, Regen Tolanda
  SELF_ABSENCE_WEBAPP_URL_PROPERTY: 'GTCMS_SELF_ABSENCE_WEBAPP_URL', // URL deployment khusus Execute as: Me untuk Self Absensi
  SELF_ABSENCE_SHORT_BASE_URL_PROPERTY: 'GTCMS_SELF_ABSENCE_SHORT_BASE_URL', // Opsional: domain pendek yang diarahkan ke Cloudflare Worker
  FRONTEND_URL_PROPERTY: 'GTCMS_FRONTEND_URL', // URL dasar GitHub Pages, contoh https://gil037.github.io/G-TCMS/
  INDUCTION_PASSING_SCORE_PROPERTY: 'GTCMS_INDUCTION_PASSING_SCORE', // Opsional; kosong = assessment selesai tanpa status lulus/gagal
  INDUCTION_POSITION_MAPPING_MIGRATION_PROPERTY: 'GTCMS_INDUCTION_POSITION_MAPPING_MIGRATION',
  SIMPER_REMINDER_LAST_SENT_PROPERTY: 'GTCMS_SIMPER_REMINDER_LAST_SENT',
  SIMPER_REMINDER_OWNER_PROPERTY: 'GTCMS_SIMPER_REMINDER_OWNER_EMAIL',
  SIMPER_REMINDER_HOUR: 6,
  SOURCE_EMPLOYEE_SHEET: 'MP PT.GPE',
  SOURCE_VERSATILITY_SHEET: 'Versatility Karyawan',
  EMPLOYEE_WRITEBACK_PROPERTY: 'GTCMS_ENABLE_EMPLOYEE_WRITEBACK',
  VERSATILITY_WRITEBACK_PROPERTY: 'GTCMS_ENABLE_VERSATILITY_WRITEBACK',
  SIMPER_COUNTER_LV_PROPERTY: 'GTCMS_SIMPER_COUNTER_LV',
  SIMPER_COUNTER_BUS_PROPERTY: 'GTCMS_SIMPER_COUNTER_BUS',
  SIMPER_HOLDER_COUNTER_LV_PROPERTY: 'GTCMS_SIMPER_HOLDER_COUNTER_LV',
  SIMPER_HOLDER_COUNTER_BUS_PROPERTY: 'GTCMS_SIMPER_HOLDER_COUNTER_BUS',
  ALLOWED_USERS_PROPERTY: 'GTCMS_ALLOWED_EMAILS', // tetap digunakan untuk daftar penerima notifikasi email legacy
  LOGIN_SLIDE_FILE_IDS: [
    '1TYldMSY8qPtZshlm2g4fZ8-MggGtIy8Z',
    '1gK1E6sbHH9kX8dknhgfo7_bsKslHc5fv',
    '15-uIRhZlILoiSxD6bhVSstegCUyohxxU',
    '1Fw82YugbwOvsblCAt1mdR1LzpWrOwty7'
  ],
  LOGIN_GPE_LOGO_FILE_ID: '1JbtgLtdlb6ssiEF73DBcY2Bqa3iyPCfw',
  LOGIN_TC_LOGO_FILE_ID: '1Q1a93Ckm4dwZt53SVHk6FP9-rXh5KHur', // aset pendukung; tidak ditampilkan pada layout Login saat ini
  LOGIN_SLOGAN_FILE_ID: '10NwWo95D3Mxheuo9xD05adijdjcwKga4',
  LOGIN_MASCOT_FILE_ID: '1OpUolVa9bCs4CoEmeHRJfEMq58zpAMzS', // maskot hanya digunakan pada Splash Screen
  LOGIN_ASSET_CACHE_VERSION: 'GTCMS-LOGIN-ASSETS-2026-12-28-V2',
  DATABASE_SETUP_VERSION: 'GTCMS-SCHEMA-2026-12-28-V3',
  DATABASE_SETUP_VERSION_PROPERTY: 'GTCMS_DATABASE_SETUP_VERSION',
  LOGIN_SESSION_REMEMBER_DAYS: 7,
  LOGIN_SESSION_DEFAULT_MINUTES: 30, // sesi biasa: idle timeout bergulir 30 menit
  SOURCE_CACHE_TTL_SECONDS: 45, // cache sumber MP PT.GPE dan Versatility Karyawan; perubahan eksternal tampil maksimal sekitar 45 detik
  PAGE_SIZE: 25,
  MAX_PARTICIPANTS: 100,
  // Keputusan sementara yang masih menunggu pengesahan pemilik proses.
  ORIENTATION_SITES: ['GAM', 'JO-IC'],
  ORIENTATION_DAY_MODE: 'ATTENDANCE', // Hari orientasi dihitung dari tanggal unik dengan status Hadir
  WEEK_MODE: 'MONTH_BLOCK', // Week 1-5: tanggal 1-7, 8-14, 15-21, 22-28, 29-akhir bulan

  NAVIGATION: [
    { group: 'Dashboard', icon: 'layout-dashboard', items: [
      { id: 'dashboard', label: 'Dashboard', active: true }
    ]},
    { group: 'Master Data', icon: 'database', items: [
      { id: 'employees', label: 'Master Data Karyawan', active: true },
      { id: 'versatility', label: 'Master Data Versatility', active: true }
    ]},
    { group: 'Recruitment Management', icon: 'users', items: [
      { id: 'candidates', label: 'Pendaftaran Calon Karyawan', active: true },
      { id: 'orientationAttendance', label: 'Kehadiran Orientasi', active: true },
      { id: 'recruitmentMonitoring', label: 'Monitoring Rekrutmen', active: true }
    ]},
    { group: 'Training Management', icon: 'graduation-cap', items: [
      { id: 'trainingRequest', label: 'Pengajuan Training', active: true },
      { id: 'trainingAttendance', label: 'Kehadiran Training', active: true },
      { id: 'trainingMonitoring', label: 'Monitoring Training', active: true }
    ]},
    { group: 'Employee Development', icon: 'trending-up', items: [
      { id: 'v2_mentoring', label: 'Mentoring Karyawan', active: true },
      { id: 'v2_induction', label: 'Induksi Karyawan', active: true },
      { id: 'v2_simulator', label: 'Simulator Training', active: true }
    ]},
    { group: 'SIMPER Management', icon: 'truck', items: [
      { id: 'v2_simper_lvb', label: 'Pendaftaran Simper LV dan BUS', active: true },
      { id: 'v2_monitor_simper_lvb', label: 'Monitoring Simper LV dan BUS', active: true },
      { id: 'v2_simper_moving', label: 'Pendaftaran Simper Moving & Instruktur', active: true },
      { id: 'v2_monitor_simper_moving', label: 'Monitoring SIMPER Moving', active: true }
    ]},
    { group: 'Administration', icon: 'folder-open', items: [
      { id: 'v2_documents', label: 'Manajemen Dokumen', active: false },
      { id: 'v2_daily_activity', label: 'Daily Activity', active: false }
    ]},
    { group: 'System Management', icon: 'settings', items: [
      { id: 'v2_about', label: 'About', active: false },
      { id: 'v2_permissions', label: 'User Permission & Settings', active: true },
      { id: 'v2_logs', label: 'Activity Logs', active: false }
    ]}
  ],
  POSITIONS: [
    'Non Skill', 'Driver Crane Truck', 'Driver DT Hino', 'Driver DT Volvo', 'Driver Dutro',
    'Driver FT', 'Driver LT', 'Driver WT', 'Driver LV', 'Operator Compact', 'Operator Dozer',
    'Operator Grader', 'Operator Excavator', 'Operator HD'
  ],
  PRACTICAL_VERSATILITY: [
    'Non-Skill','PC KOM 200/210','PC KOM 400','PC KOM 800','PC KOM 1250','HIT ZX 350','HIT ZX 470','HIT ZX 870','HIT ZX 1200',
    'MG KOMATSU 535','MG KOMATSU 705','MG KOMATSU 755','MG KOMATSU 825','DZ D85ESS','DZ D6','DZ D8','DZ D9','DZ D155A',
    'CP SV 525D','CP BW 211D','HD KOM 465','HD KOM 785','OHT CAT 773','DT VOLVO FMX 370','DT VOLVO FMX 400','DT VOLVO FMX 420',
    'DT HINO 300','DT HINO 500','WT HINO 500','FT HINO 500','FT TRAILER VOLVO FH16 550','LT HINO 300','LT HINO 500',
    'LT VOLVO FMX 370','LT VOLVO FMX 440','CT HINO 500','LOWBOY FH16 550 - 80 T','LOWBOY FH16 540 - 120 T'
  ],
  TRAINING_UNITS: [
    'Excavator','Motor Grader','Bulldozer','Compactor','Heavy Dump','Lowboy','Trailer','Dump Truck','Lube Truck',
    'Fuel Truck','Water Truck','Crane Truck','Off Highway Truck'
  ],
  // Daftar awal Type Moving khusus Sub Menu 14. Dipisahkan dari TRAINING_UNITS agar modul lain tidak terpengaruh.
  SIMPER_MOVING_TYPES: ['All Unit', 'Wheel', 'Track'],
  TRAINING_VERSATILITY: [
    'DT Volvo FMX 370','DT Volvo FMX 400','DT Volvo FMX 420','DT Volvo FMX 370,400,420','DT Volvo FMX 400,420',
    'DT Hino 300','DT Hino 500','DT Hino 300,500','FT Hino 500','FT Trailer Volvo FH 16 550','WT Hino 500',
    'LT Hino 300','LT Hino 500','LT Volvo FMX 370','LT Volvo FMX 440','LT Hino 300,500','LT Volvo FMX 370,440',
    'Compact SV 525D','Compact BW 211D','Compact SV 525D, BW 211D','HD Komatsu 465','HD Komatsu 785','OHT CAT 773',
    'HD Komatsu 465, OHT CAT 773','HD Komatsu 465,785','Crane Truck Hino 500','Lowboy Volvo FH16 550 - 80 T',
    'Lowboy Volvo FH16 540 - 120 T','Lowboy Volvo FH16 550 - 80 T, FH16 540 - 120 T','Excavator PC 200/210',
    'Excavator PC 400','Excavator PC 800','Excavator PC 1250','Excavator HIT ZX 350','Excavator HIT ZX 470',
    'Excavator HIT ZX 870','Excavator HIT ZX 1200','Excavator HIT ZX 350,400, Excavator PC 400',
    'Excavator HIT ZX 870, Excavator PC 800','Excavator HIT ZX 1200, Excavator PC 1250',
    'Excavator HIT ZX 870,1200, Excavator PC 800,1250','MG Komatsu 535','MG Komatsu 705','MG Komatsu 755',
    'MG Komatsu 825','MG Komatsu 535,705','MG Komatsu 535,755','MG Komatsu 705,755','MG Komatsu 535,705,755',
    'DZ D85ESS','DZ D6','DZ D155A','DZ D8','DZ D9','DZ D85ESS,D6','DZ D155A,D8','DZ D85ESS,D155A',
    'DZ D6,D8','DZ D6,D155A,D8'
  ],
  PICS: [
    'Regen Tolanda','Helbin PS','Asep Setyabudi Hanora','Catur Herdian Joko Lelono','Hasim',
    'Subakir','Ricki Supriyanto','Juni','Demma Massolo','Didik Setiawan'
  ],
  REFRESH_LOCATIONS: ['BCM Selatan','BCM Utara','Rental Utara','Rental Selatan','JO Selatan','Office M 32'],
  JOBSITES: ['GAM','JO-IC'],
  RECRUITMENT_CATEGORIES: ['Lokal','Non Lokal'],
  ORIENTATION_PROGRESS: [
    'Pengajuan Admin','Custodian GAM','MCU','HSE Tahap 1','Verifikasi Nilai Induksi',
    'Tes Simper TC-GAM','HSE Tahap 2','Approve KTT','Terbit Kartu Orientasi'
  ],
  ATTENDANCE_STATUSES: ['Belum Absen','Hadir','Ijin','Sakit','Alpa','STB'],
  PROGRAM_TYPES: [
    { name: 'Green Training', code: 'GT' },
    { name: 'Multi Skill Training', code: 'MST' },
    { name: 'Skill Up Training', code: 'SKU' },
    { name: 'Similar Training', code: 'ST' },
    { name: 'Add Versatility Type Full', code: 'AV' }
  ],
  TRAINING_REMARKS: [
    'Inclass','Waiting KO','Training Praktek 1','Training Praktek 2','On Job Training','Probation',
    "Re'assesment",'Complated','Hold','Cancel','Simulator'
  ],
  TRAINING_STATUS_BY_REMARKS: {
    'Inclass':'Continue','Waiting KO':'Continue','Training Praktek 1':'Continue','Training Praktek 2':'Continue',
    'On Job Training':'Continue','Probation':'Continue',"Re'assesment":'Continue','Complated':'Close',
    'Hold':'Hold','Cancel':'Cancel','Simulator':'Continue'
  },
  MENTORING_EQUIPMENT: ['Excavator','DT Volvo','DT Hino','Heavy Dump','Off Highway Truck','Motor Grader','Bulldozer','Compactor','Lowboy','Trailer','Dump Truck','Lube Truck','Fuel Truck','Water Truck','Crane Truck','Coal Hauling','Other'],
  MENTORING_TRAINERS: [
    'Regen Tolanda','Helbin PS','Asep Setyabudi Hanora','Catur Herdian Joko Lelono','Hasim',
    'Subakir','Ricki Supriyanto','Juni','Demma Massolo','Didik Setiawan'
  ],
  SIMPER_DEPARTMENTS: [
    {name:'ENGINEERING',code:'ENG'}, {name:'HRGA',code:'HRGA'}, {name:'HSE',code:'HSE'},
    {name:'LOGISTIC',code:'LOG'}, {name:'MANAGEMENT',code:'MGT'}, {name:'MINING SERVICE',code:'MS'},
    {name:'PLANT',code:'PLANT'}, {name:'PRODUKSI',code:'PROD'}, {name:'TRAINING CENTER',code:'TC'},
    {name:'VENDOR AIR MINUM PAK EPEN',code:'VAMP'}, {name:'VENDOR BUANA JAYA (BJR)',code:'BJR'},
    {name:'VENDOR DUI',code:'DUI'}, {name:'VENDOR GAP',code:'GAP'}, {name:'VENDOR IPS',code:'IPS'},
    {name:'VENDOR KBS',code:'KBS'}, {name:'VENDOR KMT',code:'KMT'}, {name:'VENDOR MSK',code:'MSK'},
    {name:'VENDOR PT KKN',code:'KKN'}, {name:'VENDOR PT TRANSKON',code:'TRK'},
    {name:'VENDOR PT WARGI',code:'WGI'}, {name:'VENDOR UT',code:'UT'}, {name:'VENDOR LONDRY BAROKAH',code:'LB'}
  ],
  SIMPER_JENIS_SIM: ['SIM A','SIM BI','SIM BII','SIM BI UMUM','SIM BII UMUM'],
  SIMPER_UNITS: ['LV','BUS'],
  SELF_LINK_TYPES: ['INDUKSI','SIMULATOR'],
  V2_TABS: {
    MENTORING_MASTER: 'Master Data Mentoring',
    MENTORING_RECAP: 'Rekap Mentoring',
    MENTORING_TARGET: 'Target Mentoring',
    INDUCTION: 'Induksi Karyawan',
    INDUCTION_QUESTION_BANK: 'Bank Soal Induksi',
    INDUCTION_POSITION_MAP: 'Pemetaan Soal Induksi',
    SIMULATOR: 'Master Data Simulator',
    SIMPER_REGISTRATION: 'Pendaftaran LV dan BUS',
    SIMPER_MOVING_REGISTRATION: 'Pendaftaran SIMPER Moving & Instruktur',
    SIMPER_MOVING_ARCHIVE: 'Arsip SIMPER Moving & Instruktur',
    SIMPER_LV_HOLDERS: 'Pemegang Simper LV',
    SIMPER_BUS_HOLDERS: 'Pemegang Simper BUS',
    SIMPER_RATIO_LV: 'Rasio Populasi SIMPER LV',
    SELF_LINKS: 'Self Absensi Links',
    ROLE_PERMISSIONS: 'GTCMS_Role_Permissions'
  },
  TABS: {
    CANDIDATES: 'TC_Candidates',
    PRACTICAL_TESTS: 'TC_PracticalTests',
    ORIENTATION_CARDS: 'TC_OrientationCards',
    REFRESH: 'TC_NewEmployeeRefresh',
    ORIENTATION_ATTENDANCE: 'TC_OrientationAttendance',
    ORIENTATION_CLOSE: 'TC_OrientationClose',
    TRAINING_PROGRAMS: 'TC_TrainingPrograms',
    TRAINING_MASTER: 'Master Data Training',
    TRAINING_ATTENDANCE: 'Kehadiran Training',
    LOGIN_USERS: 'GTCMS_Users'
  },
  HEADERS: {
    TC_Candidates: ['Record ID','Candidate ID','Nama Lengkap','Posisi Pelamar','Tanggal Interview','Kategori Rekrutmen','Penempatan Jobsite','Nilai Teori','Hasil Interview','Remarks','Is Deleted','Created At','Updated At'],
    TC_PracticalTests: ['Record ID','Candidate ID','Tanggal Tes Praktek','Nilai Tes Praktek','Hasil Tes Praktek','Versatility Unit','Created At','Updated At'],
    TC_OrientationCards: ['Record ID','Candidate ID','NI Karyawan','No. BAST','Tanggal Pengajuan','Progress','Created At','Updated At'],
    TC_NewEmployeeRefresh: ['Record ID','Candidate ID','Tanggal Refresh','Lokasi Orientasi','Nilai Refresh','STATUS KARYAWAN','Created At','Updated At'],
    TC_OrientationAttendance: ['Record ID','Candidate ID','NIK','Nama','Posisi','Versatility','Site','Lokasi Orientasi','Tanggal Orientasi','Jam Pulang','Status Kehadiran','Remarks','Created At','Updated At'],
    TC_OrientationClose: ['Record ID','Candidate ID','NIK','Nama','Tanggal Close Orientasi','Nilai Orientasi','Created At','Updated At'],
    TC_TrainingPrograms: ['Program ID','Nama Program','Program Type','Training Code','Training Unit','Versatility Training','PIC Training','Tanggal Training','Jobsite','Tahun','Partisipan Training','Created At','Updated At','Is Deleted'],
    'Master Data Training': [
      'No.','Employee ID','Employee Name','Jobsite','Department','Training Code','Training Unit','Training Versatility','Year','PIC','Position',
      'Initial Versatility','Final Versatility','Start Date','End Date','Post Test Score','TP Evaluation Score 1','TP Evaluation Score 2',
      'HM Progress','Probation Hand Over',"Re'assessment Date",'Remarks','Status',
      'Program ID','Training Name','Record ID','Created At','Updated At','Is Deleted'
    ],
    'Kehadiran Training': ['Record ID','Program ID','Employee ID/NIK','Nama','Tanggal Kehadiran','Jam Pulang','Status Kehadiran','Created At','Updated At'],
    'GTCMS_Users': ['USER ID','USERNAME','USERNAME NORMALIZED','NIK','SECTION','POSITION','ROLE','JOBSITE','PASSWORD HASH','PASSWORD SALT','MUST CHANGE PASSWORD','ACTIVE','CREATED AT','UPDATED AT','LAST LOGIN AT'],
    'GTCMS_Role_Permissions': ['ROLE','MODULE ID','VIEW','CREATE','EDIT','DELETE','CONFIGURE','UPDATED AT','UPDATED BY'],
    'Master Data Mentoring': ['NO','NIK','NAMA','DEPARTEMEN','JABATAN','DOH','MASA KERJA','TRAINER','TANGGAL MENTORING','STATUS','SHIFT','NOMER TELP','MENTORING SEBELUMNYA'],
    'Rekap Mentoring': ['NO','ID BADGE','TANGGAL','PERUSAHAAN','NAMA','JABATAN','OBSERVASI 1','OBSERVASI 2','NILAI','GRADE','INSTRUKTUR','RECORD ID','CREATED AT','UNIT/EQUIPMENT'],
    'Target Mentoring': ['PERIODE','TAHUN','BULAN','WEEK START','WEEK END','TARGET','UPDATED AT','UPDATED BY'],
    'Induksi Karyawan': ['NO','NIK','NAMA','DEPARTEMEN','JABATAN','TRAINER','TANGGAL INDUKSI','PLAN INDUKSI BERIKUTNYA','METODE INPUT','CREATED AT','BANK CODE','NAMA BANK SOAL','JUMLAH SOAL','JAWAB BENAR','JAWAB SALAH','NILAI ASSESSMENT','STATUS ASSESSMENT','ASSESSMENT ID','JAWABAN JSON'],
    'Bank Soal Induksi': ['BANK CODE','NAMA KATEGORI','NO SOAL','PERTANYAAN','OPSI A','OPSI B','OPSI C','OPSI D','KUNCI JAWABAN','AKTIF'],
    'Pemetaan Soal Induksi': ['JABATAN / ALIAS','BANK CODE','NAMA KATEGORI','STATUS','KETERANGAN'],
    'Master Data Simulator': ['NO','NIK','NAMA','DEPARTEMEN','JABATAN','DOH','MASA KERJA','TANGGAL SIMULATOR','PLAN BERIKUTNYA','STATUS','FOTO SIMULATOR','METODE INPUT','CREATED AT'],
    'Pendaftaran LV dan BUS': ['NO','NIK','ID MINE PERMIT','ID PENDAFTAR','NAMA','JABATAN','DEPARTEMENT','UNIT','TGL PENGAJUAN','TGL TES TEORI 1','HASIL TES TEORI 1','TGL TES TEORI 2','HASIL TES TEORI 2','TGL TES PRAKTEK 1','HASIL TES PRAKTEK 1','TGL TES PRAKTEK 2','HASIL TES PRAKTEK 2','TGL TES PRAKTEK 3','HASIL TES PRAKTEK 3','NILAI TES TEORI','NILAI TES PRAKTEK','STATUS','BAST','BASO','ID RECORD','KODE DEPARTMENT','CREATED AT','UPDATED AT','TANGGAL PRAKTEK LULUS','TANGGAL BAST DIPERBARUI','TANGGAL BASO DIPERBARUI'],
    'Pendaftaran SIMPER Moving & Instruktur': [
      'ID Pendaftar','NIK','Nama','Position','Section','Jobsite','Departemen','Type Simper','Type Moving','PIC',
      'Versatility','Tahun','Versatility Saat Ini','Final Versatility','Tanggal Teori','Avr. Nilai Teori',
      'Tanggal Tes Praktek GPE','Avr. Nilai Praktek GPE','Tanggal Praktek GAM','Avr. Nilai Praktek GAM',
      'Sertifikat','Certificate File ID','Certificate URL','Certificate File Name','Certificate MIME Type','Certificate History',
      'Remarks','Status','Created At','Created By','Updated At','Updated By'
    ],
    'Arsip SIMPER Moving & Instruktur': [
      'ID Pendaftar','NIK','Nama','Position','Section','Jobsite','Departemen','Type Simper','Type Moving','PIC',
      'Versatility','Tahun','Versatility Saat Ini','Final Versatility','Tanggal Teori','Avr. Nilai Teori',
      'Tanggal Tes Praktek GPE','Avr. Nilai Praktek GPE','Tanggal Praktek GAM','Avr. Nilai Praktek GAM',
      'Sertifikat','Certificate File ID','Certificate URL','Certificate File Name','Certificate MIME Type','Certificate History',
      'Remarks','Status','Created At','Created By','Updated At','Updated By','Archived At','Archived By','Archive Reason'
    ],
    'Pemegang Simper LV': ['NO','NI KARYAWAN','ID SIMPER','NAMA','DEPARTEMEN','JABATAN','PERUSAHAAN','TANGGAL MASUK','JENIS SIM','EXP SIMPOL','EXP DAY SIMPOL','TYPE SIMPER','EXP SIMPER','EXP DAY SIMPER','STATUS','ID PENDAFTAR','STATUS OVERRIDE','UPDATED AT'],
    'Pemegang Simper BUS': ['NO','NI KARYAWAN','ID SIMPER','NAMA','DEPARTEMEN','JABATAN','PERUSAHAAN','TANGGAL MASUK','JENIS SIM','EXP SIMPOL','EXP DAY SIMPOL','TYPE SIMPER','EXP SIMPER','EXP DAY SIMPER','STATUS','ID PENDAFTAR','STATUS OVERRIDE','UPDATED AT'],
    'Rasio Populasi SIMPER LV': ['COMPANY','DEPARTMENT','UNIT LV','MAX MP','ACTUAL MP','QUOTA','REMARKS','UPDATED AT','UPDATED BY'],
    'Self Absensi Links': ['RECORD ID','TYPE','TOKEN HASH','SHORT CODE','ACTIVE','CREATED AT','REVOKED AT','CREATED BY']
  }
});

function getGtcmsOptions_() {
  return {
    positions: GTCMS.POSITIONS,
    practicalVersatility: GTCMS.PRACTICAL_VERSATILITY,
    trainingUnits: GTCMS.TRAINING_UNITS,
    simperMovingTypes: GTCMS.SIMPER_MOVING_TYPES,
    trainingVersatility: GTCMS.TRAINING_VERSATILITY,
    pics: GTCMS.PICS,
    mentoringTrainers: GTCMS.MENTORING_TRAINERS,
    mentoringEquipment: GTCMS.MENTORING_EQUIPMENT,
    simperDepartments: GTCMS.SIMPER_DEPARTMENTS,
    simperJenisSim: GTCMS.SIMPER_JENIS_SIM,
    simperUnits: GTCMS.SIMPER_UNITS,
    refreshLocations: GTCMS.REFRESH_LOCATIONS,
    jobsites: GTCMS.JOBSITES,
    orientationSites: GTCMS.ORIENTATION_SITES,
    weekMode: GTCMS.WEEK_MODE,
    orientationDayMode: GTCMS.ORIENTATION_DAY_MODE,
    recruitmentCategories: GTCMS.RECRUITMENT_CATEGORIES,
    orientationProgress: GTCMS.ORIENTATION_PROGRESS,
    attendanceStatuses: GTCMS.ATTENDANCE_STATUSES,
    programTypes: GTCMS.PROGRAM_TYPES,
    trainingRemarks: GTCMS.TRAINING_REMARKS,
    years: Array.from({length: 21}, (_, i) => new Date().getFullYear() - 10 + i)
  };
}
