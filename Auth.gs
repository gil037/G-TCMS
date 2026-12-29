/**
 * G-TCMS Global Authentication
 * Login berbasis username (nama karyawan) dan password, dengan session token.
 * Token sesi tidak pernah menyimpan atau mengirim ulang password/NIK.
 */
var GTCMS_AUTH_CONTEXT_ = { token: '', user: null, permissionRows: null };

const GTCMS_API_ALLOWLIST_ = Object.freeze([
  'getAppInit','pingSession','getDashboardData','getSystemReadiness','listEmployees','getEmployeeDetail','updateEmployee',
  'listVersatility','updateVersatility','getCandidateRecords','getCandidateDetail','getCandidateRegistrationOverview',
  'saveCandidateInterview','deleteCandidate','savePracticalTest','saveOrientationCard','saveNewEmployeeRefresh',
  'closeOrientation','listOrientationAttendance','getOrientationAttendanceOverview','saveOrientationAttendance',
  'getOrientationCloseList','getRecruitmentMonitoring','getRecruitmentAnalytics','createTrainingRequest',
  'listTrainingPrograms','listTrainingRecords','getTrainingMonitoringSummary','getTrainingParticipantsForAttendance',
  'saveTrainingAttendance','updateTrainingRecord','getMentoringOverview','listMentoringMaster','getMentoringDetail',
  'getMentoringTargetSettings','saveMentoring','saveMentoringTarget','getInductionOverview','listInductionRecords','getInductionCertificatePreview',
  'getInductionQuestionBankStatus','getSelfAttendanceLinks','generateSelfAttendanceLink','revokeSelfAttendanceLink',
  'getSimulatorOverview','listSimulatorRecords','saveInductionManual','saveSimulatorManual','searchEmployees',
  'searchSimperEmployees','getSimperOverview','listSimperRegistrations','saveSimperRegistration','getSimperRatioLv',
  'saveSimperRatioUnit','saveSimperRatioMaxMp','listSimperHolders','updateSimperHolder','resetSimperLvStatusToMaster','resetSimperHolderStatusToMaster','updateSimperProcess',
  'getSimperReminderStatus','installSimperReminderTrigger','removeSimperReminderTrigger','sendSimperReminderNow',
  'getUserPermissionSettings','saveRolePermissions','saveUserAccount',
  'getSimperMovingBootstrap','searchSimperMovingEmployees','saveSimperMovingRegistration',
  'listSimperMovingRegistrations','getSimperMovingRegistration','getSimperMovingArchiveRegistration',
  'listSimperMovingArchive','archiveSimperMovingRegistration','restoreSimperMovingRegistration',
  'uploadSimperMovingCertificate','getSimperMovingMonitorBootstrap','listSimperMovingMonitorRecords',
  'listSimperMovingMonitorArchive','getSimperMovingMonitorRecord','updateSimperMovingMonitorRecord',
  'archiveSimperMovingMonitorRecord','restoreSimperMovingMonitorRecord','getSimperMovingMonitorCertificate',
  'getSimperMovingMonitorCertificatePreview','updateOrientationProgress','changeMyPassword'
]);

const GTCMS_INITIAL_LOGIN_ACCOUNTS_ = Object.freeze([
  // Pemetaan awal mengikuti struktur jabatan yang dibahas: OJT Admin TC = Admin,
  // Supervisor Trainer = Supervisor, Foreman Trainer + Junior Trainer = Foreman.
  { nik:'81.0225.5469', name:'Gilang Yuda Pratama', section:'Training Center', position:'OJT Admin TC', role:'Admin Trainer', jobsite:'GAM' },
  { nik:'81.0625.6215', name:'Roziq Kurniawan', section:'Training Center', position:'OJT Admin TC', role:'Admin Trainer', jobsite:'GAM' },
  { nik:'81.1124.4926', name:'Silitonga Jonathan Jorghi', section:'Training Center', position:'OJT Admin TC', role:'Admin Trainer', jobsite:'GAM' },
  { nik:'81.0124.3832', name:'Helbin P.S', section:'Training Center', position:'Supervisor Trainer', role:'Supervisor Trainer', jobsite:'JO-IC' },
  { nik:'22.0512.436', name:'Regen Tolanda', section:'Training Center', position:'Supervisor Trainer', role:'Supervisor Trainer', jobsite:'GAM' },
  { nik:'81.0924.4666', name:'Asep Setyabudi Hanora', section:'Training Center', position:'Supervisor Trainer', role:'Supervisor Trainer', jobsite:'GAM' },
  { nik:'81.0125.5364', name:'Catur Herdian Joko Lelono', section:'Training Center', position:'Foreman Trainer', role:'Foreman Trainer', jobsite:'GAM' },
  { nik:'81.0225.5658', name:'Ricki Supriyanto', section:'Training Center', position:'Foreman Trainer', role:'Foreman Trainer', jobsite:'GAM' },
  { nik:'81.0625.6203', name:'Hasim', section:'Training Center', position:'Foreman Trainer', role:'Foreman Trainer', jobsite:'GAM' },
  { nik:'81.1026.6787', name:'Subakir', section:'Training Center', position:'Foreman Trainer', role:'Foreman Trainer', jobsite:'GAM' },
  { nik:'82.0122.1885', name:'Demma Massolo', section:'Training Center', position:'Junior Trainer', role:'Foreman Trainer', jobsite:'JO-IC' },
  { nik:'82.0620.1002', name:'Juni', section:'Training Center', position:'Junior Trainer', role:'Foreman Trainer', jobsite:'JO-IC' },
  { nik:'82.0722.2203', name:'Didik Setiawan', section:'Training Center', position:'Junior Trainer', role:'Foreman Trainer', jobsite:'GAM' }
]);

function loginNormalizeUsername_(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');
}

function ensureLoginUsersSheet_() {
  const tab = GTCMS.TABS.LOGIN_USERS;
  const headers = GTCMS.HEADERS[tab];
  if (!tab || !headers) throw new Error('Konfigurasi sheet pengguna G-TCMS belum tersedia.');
  const props = PropertiesService.getScriptProperties();
  const seedMarker = 'GTCMS_LOGIN_USERS_SEED_V1';
  const ss = getDb_();
  let sheet = ss.getSheetByName(tab);
  const seedPending = props.getProperty(seedMarker) !== 'DONE';

  if (!sheet || seedPending) {
    // Siapkan pepper di luar lock karena fungsi hash akan menggunakannya saat seed.
    // Ini menghindari nested ScriptLock pada pembuatan akun awal.
    if (seedPending) getLoginPepper_();
    sheet = withScriptLock_(function () {
      const current = ensureOperationalSheet_(tab, headers);
      if (props.getProperty(seedMarker) !== 'DONE') {
        // Seed hanya sekali. Penghapusan akun oleh Admin di masa depan tidak akan
        // menghidupkan kembali akun awal secara otomatis.
        if (current.getLastRow() <= 1) seedInitialLoginUsers_(current);
        props.setProperty(seedMarker, 'DONE');
      }
      return current;
    });
  }
  return sheet;
}

function getLoginPepper_() {
  const props = PropertiesService.getScriptProperties();
  const key = 'GTCMS_LOGIN_PASSWORD_PEPPER';
  let pepper = props.getProperty(key);
  if (pepper) return pepper;
  return withScriptLock_(function () {
    pepper = props.getProperty(key);
    if (!pepper) {
      pepper = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
      props.setProperty(key, pepper);
    }
    return pepper;
  });
}

function loginPasswordHash_(password, salt) {
  const pepper = getLoginPepper_();
  let value = String(salt) + '|' + String(password) + '|' + pepper;
  // Iterated SHA-256 + secret Script Properties pepper; hash and salt only are stored in Sheets.
  for (let i = 0; i < 3500; i++) {
    value = Utilities.base64EncodeWebSafe(
      Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8)
    );
  }
  return value;
}

function seedInitialLoginUsers_(sheet) {
  const rows = GTCMS_INITIAL_LOGIN_ACCOUNTS_.map(function (account) {
    const salt = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    const now = nowIso_();
    return {
      'USER ID': 'USR-' + account.nik.replace(/[^0-9A-Za-z]/g, ''),
      'USERNAME': account.name,
      'USERNAME NORMALIZED': loginNormalizeUsername_(account.name),
      'NIK': account.nik,
      'SECTION': account.section,
      'POSITION': account.position,
      'ROLE': account.role,
      'JOBSITE': account.jobsite,
      'PASSWORD HASH': loginPasswordHash_(account.nik, salt),
      'PASSWORD SALT': salt,
      'MUST CHANGE PASSWORD': 'TRUE',
      'ACTIVE': 'TRUE',
      'CREATED AT': now,
      'UPDATED AT': now,
      'LAST LOGIN AT': ''
    };
  });
  if (!rows.length) return;
  const headers = GTCMS.HEADERS[GTCMS.TABS.LOGIN_USERS];
  const values = rows.map(function (row) { return headers.map(function (header) { return row[header] === undefined ? '' : row[header]; }); });
  sheet.getRange(2, 1, values.length, headers.length).setValues(values);
  sheet.setFrozenRows(1);
}

function getLoginUserRows_() {
  ensureLoginUsersSheet_();
  return readObjects_(GTCMS.TABS.LOGIN_USERS);
}

function getLoginUserById_(userId) {
  const id = String(userId || '');
  return getLoginUserRows_().find(function (row) { return String(row['USER ID'] || '') === id; }) || null;
}

function loginIsActive_(user) {
  return String(user && user.ACTIVE || '').trim().toUpperCase() === 'TRUE';
}

function loginPublicProfile_(user) {
  if (!user) return null;
  return {
    userId: String(user['USER ID'] || ''),
    username: String(user.USERNAME || ''),
    role: String(user.ROLE || ''),
    jobsite: String(user.JOBSITE || ''),
    section: String(user.SECTION || ''),
    position: String(user.POSITION || ''),
    mustChangePassword: String(user['MUST CHANGE PASSWORD'] || '').toUpperCase() === 'TRUE'
  };
}

function loginTokenHash_(token) {
  return Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token || ''), Utilities.Charset.UTF_8)
  ).replace(/=+$/g, '');
}

function loginSessionPropertyKey_(token) {
  return 'GTCMS_LOGIN_SESSION_' + loginTokenHash_(token);
}

function cleanupExpiredLoginSessions_() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  const now = Date.now();
  Object.keys(all).forEach(function (key) {
    if (key.indexOf('GTCMS_LOGIN_SESSION_') !== 0) return;
    try {
      const value = JSON.parse(all[key]);
      if (!value.expiresAt || Number(value.expiresAt) <= now) props.deleteProperty(key);
    } catch (err) {
      props.deleteProperty(key);
    }
  });
}

function createLoginSession_(user, rememberMe) {
  cleanupExpiredLoginSessions_();
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const now = Date.now();
  const rememberDays = Math.max(1, Number(GTCMS.LOGIN_SESSION_REMEMBER_DAYS) || 7);
  const defaultMinutes = Math.max(30, Number(GTCMS.LOGIN_SESSION_DEFAULT_MINUTES) || 30);
  const ttl = rememberMe ? rememberDays * 24 * 60 * 60 * 1000 : defaultMinutes * 60 * 1000;
  const session = {
    userId: String(user['USER ID'] || ''),
    issuedAt: now,
    expiresAt: now + ttl,
    rememberMe: !!rememberMe
  };
  PropertiesService.getScriptProperties().setProperty(loginSessionPropertyKey_(token), JSON.stringify(session));
  return { token: token, expiresAt: session.expiresAt, rememberMe: !!rememberMe };
}

function getSessionUser_(token) {
  const sessionKey = loginSessionPropertyKey_(token);
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(sessionKey);
  if (!raw) throw new Error('Sesi Login tidak ditemukan. Silakan login kembali.');
  let session;
  try { session = JSON.parse(raw); } catch (err) {
    props.deleteProperty(sessionKey);
    throw new Error('Sesi Login tidak valid. Silakan login kembali.');
  }
  if (!session.expiresAt || Number(session.expiresAt) <= Date.now()) {
    props.deleteProperty(sessionKey);
    throw new Error('Sesi Login telah berakhir. Silakan login kembali.');
  }
  const user = getLoginUserById_(session.userId);
  if (!user || !loginIsActive_(user)) {
    props.deleteProperty(sessionKey);
    throw new Error('Akun tidak aktif atau tidak ditemukan. Hubungi Admin Trainer.');
  }
  // Sesi biasa memakai idle timeout bergulir 30 menit. Aktivitas API yang sah
  // memperpanjang sesi, sehingga refresh/hard refresh tidak memutus sesi aktif.
  if (!session.rememberMe) {
    const idleMinutes = Math.max(30, Number(GTCMS.LOGIN_SESSION_DEFAULT_MINUTES) || 30);
    session.expiresAt = Date.now() + idleMinutes * 60 * 1000;
    session.lastActivityAt = Date.now();
    props.setProperty(sessionKey, JSON.stringify(session));
  }
  return { session: session, user: user };
}

/**
 * All protected frontend APIs are routed through this dispatcher.
 * The token is placed in execution-local context, so existing frontend API functions
 * keep their original signatures while assertAuthorizedUser_ validates every call.
 */
const GTCMS_PERMISSION_ROLES_ = Object.freeze(['Admin Trainer','Supervisor Trainer','Foreman Trainer','Guest']);

function gtcmsPermissionModules_() {
  const out=[];
  (GTCMS.NAVIGATION||[]).forEach(group=>(group.items||[]).forEach(item=>out.push({id:item.id,label:item.label,group:group.group,active:!!item.active})));
  return out;
}
function gtcmsToBool_(value) { return value===true || String(value||'').trim().toUpperCase()==='TRUE' || String(value||'')==='1'; }
function gtcmsRolePermissionRows_() {
  if (Array.isArray(GTCMS_AUTH_CONTEXT_.permissionRows)) return GTCMS_AUTH_CONTEXT_.permissionRows;
  try { GTCMS_AUTH_CONTEXT_.permissionRows=readObjects_(GTCMS.V2_TABS.ROLE_PERMISSIONS); } catch(err) { GTCMS_AUTH_CONTEXT_.permissionRows=[]; }
  return GTCMS_AUTH_CONTEXT_.permissionRows;
}
function gtcmsRolePermission_(role,moduleId) {
  if (String(role||'')==='Admin Trainer') return {VIEW:true,CREATE:true,EDIT:true,DELETE:true,CONFIGURE:true};
  // User Permission & Settings adalah area administrasi; Role non-Admin tidak boleh membuka atau mengubahnya.
  if (String(moduleId||'')==='v2_permissions') return {VIEW:false,CREATE:false,EDIT:false,DELETE:false,CONFIGURE:false};
  const row=gtcmsRolePermissionRows_().find(r=>String(r.ROLE||'')===String(role||'') && String(r['MODULE ID']||'')===String(moduleId||''));
  if (!row) return {VIEW:moduleId==='dashboard',CREATE:false,EDIT:false,DELETE:false,CONFIGURE:false};
  return {VIEW:gtcmsToBool_(row.VIEW),CREATE:gtcmsToBool_(row.CREATE),EDIT:gtcmsToBool_(row.EDIT),DELETE:gtcmsToBool_(row.DELETE),CONFIGURE:gtcmsToBool_(row.CONFIGURE)};
}
function gtcmsApiModule_(apiName) {
  const groups={
    dashboard:['getDashboardData','getSystemReadiness'],
    employees:['listEmployees','getEmployeeDetail','updateEmployee','searchEmployees'],
    versatility:['listVersatility','updateVersatility'],
    candidates:['getCandidateRecords','getCandidateDetail','saveCandidateInterview','deleteCandidate','savePracticalTest','saveOrientationCard','saveNewEmployeeRefresh','closeOrientation','getOrientationCloseList','updateOrientationProgress'],
    orientationAttendance:['listOrientationAttendance','getOrientationAttendanceOverview','saveOrientationAttendance'],
    recruitmentMonitoring:['getCandidateRegistrationOverview','getRecruitmentMonitoring','getRecruitmentAnalytics'],
    trainingRequest:['createTrainingRequest'],
    trainingAttendance:['listTrainingPrograms','listTrainingRecords','getTrainingParticipantsForAttendance','saveTrainingAttendance','updateTrainingRecord'],
    trainingMonitoring:['getTrainingMonitoringSummary'],
    v2_mentoring:['getMentoringOverview','listMentoringMaster','getMentoringDetail','getMentoringTargetSettings','saveMentoring','saveMentoringTarget'],
    v2_induction:['getInductionOverview','listInductionRecords','getInductionCertificatePreview','getInductionQuestionBankStatus','getSelfAttendanceLinks','saveInductionManual','generateSelfAttendanceLink','revokeSelfAttendanceLink'],
    v2_simulator:['getSimulatorOverview','listSimulatorRecords','saveSimulatorManual'],
    v2_simper_lvb:['searchSimperEmployees','saveSimperRegistration','listSimperRegistrations'],
    v2_monitor_simper_lvb:['getSimperOverview','listSimperRegistrations','getSimperRatioLv','saveSimperRatioUnit','saveSimperRatioMaxMp','listSimperHolders','updateSimperHolder','resetSimperLvStatusToMaster','resetSimperHolderStatusToMaster','updateSimperProcess','getSimperReminderStatus','installSimperReminderTrigger','removeSimperReminderTrigger','sendSimperReminderNow'],
    v2_simper_moving:['getSimperMovingBootstrap','searchSimperMovingEmployees','saveSimperMovingRegistration','listSimperMovingRegistrations','getSimperMovingRegistration','getSimperMovingArchiveRegistration','listSimperMovingArchive','archiveSimperMovingRegistration','restoreSimperMovingRegistration','uploadSimperMovingCertificate'],
    v2_monitor_simper_moving:['getSimperMovingMonitorBootstrap','listSimperMovingMonitorRecords','listSimperMovingMonitorArchive','getSimperMovingMonitorRecord','updateSimperMovingMonitorRecord','archiveSimperMovingMonitorRecord','restoreSimperMovingMonitorRecord','getSimperMovingMonitorCertificate','getSimperMovingMonitorCertificatePreview'],
    v2_permissions:['getUserPermissionSettings','saveRolePermissions','saveUserAccount'],
    v2_daily_activity:['getDailyActivityOverview','saveDailyActivity','updateDailyActivity'],
    v2_documents:['getDocumentOverview','saveDocument'],
    v2_about:['getSystemReadiness'],
    v2_logs:['getActivityLogs']
  };
  for (const id of Object.keys(groups)) if (groups[id].indexOf(apiName)>=0) return id;
  return '';
}
function gtcmsApiCapability_(apiName) {
  if (['saveSimperRatioMaxMp','saveSimperRatioUnit','installSimperReminderTrigger','removeSimperReminderTrigger','saveRolePermissions','saveUserAccount'].indexOf(apiName)>=0) return 'CONFIGURE';
  if (/^(get|list|search|ping)/.test(apiName) || /Preview$/.test(apiName) || /Bootstrap$/.test(apiName)) return 'VIEW';
  if (/^(delete|archive|remove|revoke)/i.test(apiName)) return 'DELETE';
  if (/^(update|restore|change)/i.test(apiName)) return 'EDIT';
  if (/^(save|create|generate|upload|install|send)/i.test(apiName)) return 'CREATE';
  return 'VIEW';
}
function authorizeApiForRole_(apiName,user) {
  const role=String(user&&user.ROLE||'');
  if (role==='Admin Trainer') return true;
  if (['getAppInit','pingSession','changeMyPassword'].indexOf(apiName)>=0) return true;
  let moduleId=gtcmsApiModule_(apiName);
  if (!moduleId) throw new Error('API tidak memiliki pemetaan hak akses. Hubungi Admin Trainer.');
  const capability=gtcmsApiCapability_(apiName);
  // Pencarian karyawan dipakai sebagai komponen bersama pada beberapa modul operasional.
  if (apiName==='searchEmployees') {
    const consumers=['employees','candidates','orientationAttendance','trainingRequest','trainingAttendance','v2_mentoring','v2_induction','v2_simulator','v2_daily_activity'];
    if (consumers.some(id=>gtcmsRolePermission_(role,id).VIEW)) return true;
    throw new Error('Akses pencarian karyawan tidak diberikan kepada Role '+role+'.');
  }
  if (apiName==='listSimperRegistrations') {
    const registrationPermission=gtcmsRolePermission_(role,'v2_simper_lvb');
    const monitoringPermission=gtcmsRolePermission_(role,'v2_monitor_simper_lvb');
    if (!registrationPermission.VIEW && !monitoringPermission.VIEW) throw new Error('Akses VIEW untuk data SIMPER LV/BUS tidak diberikan kepada Role '+role+'.');
    return true;
  }
  const permission=gtcmsRolePermission_(role,moduleId);
  if (!permission.VIEW || (capability!=='VIEW' && !permission[capability])) throw new Error('Akses '+capability+' untuk modul '+moduleId+' tidak diberikan kepada Role '+role+'.');
  return true;
}
function assertAdminTrainer_() {
  assertAuthorizedUser_();
  const profile=getAuthenticatedUserProfile_();
  if (!profile || profile.role!=='Admin Trainer') throw new Error('Fitur ini hanya dapat dikelola oleh Admin Trainer.');
  return profile;
}
function getUserPermissionSettings() {
  assertAdminTrainer_();
  const modules=gtcmsPermissionModules_(), roles=GTCMS_PERMISSION_ROLES_.slice();
  const permissions=roles.map(role=>({role,modules:modules.map(module=>{
    const p=gtcmsRolePermission_(role,module.id); return {id:module.id,label:module.label,group:module.group,view:p.VIEW,create:p.CREATE,edit:p.EDIT,delete:p.DELETE,configure:p.CONFIGURE};
  })}));
  const accounts=getLoginUserRows_().map(row=>({userId:String(row['USER ID']||''),username:String(row.USERNAME||''),nik:String(row.NIK||''),section:String(row.SECTION||''),position:String(row.POSITION||''),role:String(row.ROLE||''),jobsite:String(row.JOBSITE||''),active:loginIsActive_(row),mustChangePassword:String(row['MUST CHANGE PASSWORD']||'').toUpperCase()==='TRUE',lastLogin:String(row['LAST LOGIN AT']||''),isGuestSystem:String(row['USER ID']||'')==='USR-GUEST'}));
  return {roles,modules,permissions,accounts,generatedAt:nowIso_()};
}
function saveRolePermissions(role,rows) {
  assertAdminTrainer_(); role=String(role||'').trim();
  if (GTCMS_PERMISSION_ROLES_.indexOf(role)<0) throw new Error('Role tidak dikenal.');
  if (role==='Admin Trainer') throw new Error('Hak akses Admin Trainer selalu penuh dan tidak dapat dikurangi.');
  if (!Array.isArray(rows)) throw new Error('Data permission tidak valid.');
  const allowed=new Set(gtcmsPermissionModules_().map(m=>m.id));
  const sh=ensureOperationalSheet_(GTCMS.V2_TABS.ROLE_PERMISSIONS,GTCMS.HEADERS[GTCMS.V2_TABS.ROLE_PERMISSIONS]);
  const headers=GTCMS.HEADERS[GTCMS.V2_TABS.ROLE_PERMISSIONS],current=readObjects_(GTCMS.V2_TABS.ROLE_PERMISSIONS),index={};
  current.forEach((r,i)=>index[String(r.ROLE)+'|'+String(r['MODULE ID'])]=i+2);
  const now=nowIso_(),by=getAuthenticatedUserProfile_().username;
  rows.forEach(item=>{
    const moduleId=String(item.id||item.moduleId||''); if(!allowed.has(moduleId) || moduleId==='v2_permissions') return;
    const values={ROLE:role,'MODULE ID':moduleId,VIEW:item.view?'TRUE':'FALSE',CREATE:item.create?'TRUE':'FALSE',EDIT:item.edit?'TRUE':'FALSE',DELETE:item.delete?'TRUE':'FALSE',CONFIGURE:item.configure?'TRUE':'FALSE','UPDATED AT':now,'UPDATED BY':by};
    const rowNo=index[role+'|'+moduleId];
    if(rowNo) headers.forEach((h,j)=>{if(values[h]!==undefined)sh.getRange(rowNo,j+1).setValue(values[h]);});
    else sh.appendRow(headers.map(h=>values[h]===undefined?'':values[h]));
  });
  return {success:true,message:'Hak akses Role '+role+' berhasil diperbarui.'};
}
function saveUserAccount(payload) {
  assertAdminTrainer_(); payload=payload||{};
  const id=String(payload.userId||'').trim(),username=String(payload.username||'').trim().replace(/\s+/g,' '),nik=String(payload.nik||'').trim();
  const section=String(payload.section||'').trim(),position=String(payload.position||'').trim(),role=String(payload.role||'').trim(),jobsite=String(payload.jobsite||'').trim();
  if(!username||!nik||!role||!jobsite) throw new Error('Nama, NIK, Role, dan Jobsite wajib diisi.');
  if(GTCMS_PERMISSION_ROLES_.indexOf(role)<0) throw new Error('Role akun tidak dikenal.');
  if((GTCMS.JOBSITES||[]).indexOf(jobsite)<0) throw new Error('Jobsite tidak valid.');
  const users=getLoginUserRows_(),existing=id?users.find(r=>String(r['USER ID'])===id):null;
  if(id&&!existing) throw new Error('Akun yang akan diperbarui tidak ditemukan.');
  const normalized=loginNormalizeUsername_(username);
  if(users.some(r=>String(r['USER ID'])!==id && (loginNormalizeUsername_(r.USERNAME)===normalized || String(r.NIK||'').trim()===nik))) throw new Error('Nama pengguna atau NIK sudah digunakan oleh akun lain.');
  const active=payload.active===undefined?(existing?loginIsActive_(existing):true):!!payload.active;
  if(existing && loginIsActive_(existing) && (role!=='Admin Trainer'||!active)) {
    const otherAdmin=users.some(r=>String(r['USER ID'])!==id && loginIsActive_(r) && String(r.ROLE)==='Admin Trainer');
    if(!otherAdmin) throw new Error('Minimal harus tersedia satu akun Admin Trainer aktif.');
  }
  const now=nowIso_(),data={USERNAME:username,'USERNAME NORMALIZED':normalized,NIK:nik,SECTION:section,POSITION:position,ROLE:role,JOBSITE:jobsite,ACTIVE:active?'TRUE':'FALSE','UPDATED AT':now};
  if(existing) {
    if(payload.resetPassword===true){const salt=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');data['PASSWORD SALT']=salt;data['PASSWORD HASH']=loginPasswordHash_(nik,salt);data['MUST CHANGE PASSWORD']='TRUE';}
    if(!updateObjectBy_(GTCMS.TABS.LOGIN_USERS,'USER ID',id,data)) throw new Error('Akun gagal diperbarui.');
    return {success:true,userId:id,message:'Akun '+username+' berhasil diperbarui.'};
  }
  const userId='USR-'+Utilities.getUuid().replace(/-/g,'').slice(0,12).toUpperCase(),salt=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');
  Object.assign(data,{'USER ID':userId,'PASSWORD SALT':salt,'PASSWORD HASH':loginPasswordHash_(nik,salt),'MUST CHANGE PASSWORD':'TRUE','CREATED AT':now,'LAST LOGIN AT':''});
  appendObject_(GTCMS.TABS.LOGIN_USERS,data);
  return {success:true,userId:userId,message:'Akun '+username+' berhasil dibuat. Password awal menggunakan NIK dan wajib diganti pada Login pertama.'};
}

function dispatchApi(name, args, token) {
  const apiName = String(name || '').trim();
  if (GTCMS_API_ALLOWLIST_.indexOf(apiName) < 0) throw new Error('API tidak diizinkan: ' + apiName);
  if (!Array.isArray(args)) args = [];
  const previous = { token: GTCMS_AUTH_CONTEXT_.token, user: GTCMS_AUTH_CONTEXT_.user, permissionRows: GTCMS_AUTH_CONTEXT_.permissionRows };
  GTCMS_AUTH_CONTEXT_.token = String(token || '');
  GTCMS_AUTH_CONTEXT_.user = null;
  // Snapshot permission dibaca sekali per request agar filter navigasi dan API tidak memicu puluhan pembacaan Sheet.
  GTCMS_AUTH_CONTEXT_.permissionRows = null;
  try {
    const context = getSessionUser_(GTCMS_AUTH_CONTEXT_.token);
    GTCMS_AUTH_CONTEXT_.user = context.user;
    authorizeApiForRole_(apiName, context.user);
    const fn = globalThis[apiName];
    if (typeof fn !== 'function') throw new Error('Fungsi aplikasi tidak ditemukan: ' + apiName);
    return fn.apply(globalThis, args);
  } finally {
    GTCMS_AUTH_CONTEXT_.token = previous.token;
    GTCMS_AUTH_CONTEXT_.user = previous.user;
    GTCMS_AUTH_CONTEXT_.permissionRows = previous.permissionRows;
  }
}

/** Public: creates the login user table once and returns only non-sensitive UI metadata. */
function getLoginBootstrap() {
  ensureLoginUsersSheet_();
  return {
    appName: GTCMS.APP_SHORT_NAME,
    tagline: GTCMS.TAGLINE,
    slideCount: GTCMS.LOGIN_SLIDE_FILE_IDS.length,
    usernameLabel: 'Nama Karyawan'
  };
}

/** Internal fixed asset map used by the batch endpoint; callers cannot supply Drive IDs. */
function getLoginAssetMap_() {
  return {
    slide1: GTCMS.LOGIN_SLIDE_FILE_IDS[0],
    slide2: GTCMS.LOGIN_SLIDE_FILE_IDS[1],
    slide3: GTCMS.LOGIN_SLIDE_FILE_IDS[2],
    slide4: GTCMS.LOGIN_SLIDE_FILE_IDS[3],
    gpeLogo: GTCMS.LOGIN_GPE_LOGO_FILE_ID,
    slogan: GTCMS.LOGIN_SLOGAN_FILE_ID,
    mascot: GTCMS.LOGIN_MASCOT_FILE_ID,
    appLogo: GTCMS.LOGO_FILE_ID
  };
}

function readLoginAsset_(key, fileId) {
  try {
    const file = DriveApp.getFileById(fileId);
    const blob = file.getBlob();
    const bytes = blob.getBytes();
    if (!bytes || !bytes.length) throw new Error('File kosong.');
    if (bytes.length > 8 * 1024 * 1024) throw new Error('Ukuran file aset lebih dari 8 MB.');
    const mime = String(blob.getContentType() || file.getMimeType() || 'image/png').toLowerCase();
    if (!/^image\/(png|jpeg|jpg|webp|svg\+xml)$/i.test(mime)) throw new Error('Format aset harus PNG, JPG, JPEG, WEBP, atau SVG.');
    return { key: key, dataUri: 'data:' + mime + ';base64,' + Utilities.base64Encode(bytes), mimeType: mime, sizeBytes: bytes.length };
  } catch (err) {
    return { key: key, error: 'Aset ' + key + ' tidak dapat dimuat dari Google Drive. Pastikan akun deployment memiliki akses baca. Detail: ' + (err.message || String(err)) };
  }
}

/**
 * Public branding endpoint: transfers all fixed visual assets in one RPC.
 * This runs during Splash/Login only and never returns user or operational data.
 */
function getLoginAssets() {
  const map = getLoginAssetMap_();
  const assets = {};
  Object.keys(map).forEach(function (key) {
    if (!map[key]) {
      assets[key] = { key: key, error: 'ID aset ' + key + ' belum dikonfigurasi.' };
      return;
    }
    assets[key] = readLoginAsset_(key, map[key]);
  });
  return {
    success: true,
    version: String(GTCMS.LOGIN_ASSET_CACHE_VERSION || 'GTCMS-LOGIN-ASSETS-V1'),
    assets: assets
  };
}

/** Backward-compatible endpoint for existing integrations that request one asset. */
function getLoginAsset(assetKey) {
  const map = getLoginAssetMap_();
  const key = String(assetKey || '');
  if (!Object.prototype.hasOwnProperty.call(map, key) || !map[key]) throw new Error('Aset Login tidak dikenal: ' + key);
  const result = readLoginAsset_(key, map[key]);
  if (result.error) throw new Error(result.error);
  return result;
}

/** Public Guest sign-in. A unique system account is provisioned once; no password is exposed. */
function loginGuest() {
  ensureLoginUsersSheet_();
  getLoginPepper_();
  return withScriptLock_(function () {
    const rows=readObjects_(GTCMS.TABS.LOGIN_USERS);
    let user=rows.find(function (row) { return String(row['USER ID']||'')==='USR-GUEST'; }) || null;
    if (!user) {
      const salt=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');
      const now=nowIso_();
      const unreachablePassword=Utilities.getUuid()+Utilities.getUuid()+Utilities.getUuid();
      const data={
        'USER ID':'USR-GUEST','USERNAME':'Guest','USERNAME NORMALIZED':'guest','NIK':'',
        'SECTION':'External','POSITION':'Guest Access','ROLE':'Guest','JOBSITE':'ALL',
        'PASSWORD HASH':loginPasswordHash_(unreachablePassword,salt),'PASSWORD SALT':salt,
        'MUST CHANGE PASSWORD':'FALSE','ACTIVE':'TRUE','CREATED AT':now,'UPDATED AT':now,'LAST LOGIN AT':''
      };
      appendObject_(GTCMS.TABS.LOGIN_USERS,data);
      user=readObjects_(GTCMS.TABS.LOGIN_USERS).find(function (row) { return String(row['USER ID']||'')==='USR-GUEST'; }) || null;
    }
    if (!user || !loginIsActive_(user)) throw new Error('Akses Guest sedang dinonaktifkan. Hubungi Admin Trainer.');
    const session=createLoginSession_(user,false);
    updateObjectBy_(GTCMS.TABS.LOGIN_USERS,'USER ID','USR-GUEST',{'LAST LOGIN AT':nowIso_()});
    return {success:true,token:session.token,expiresAt:session.expiresAt,rememberMe:false,mustChangePassword:false,profile:loginPublicProfile_(user)};
  });
}

function loginUser(username, password, rememberMe) {
  ensureLoginUsersSheet_();
  const normalized = loginNormalizeUsername_(username);
  const cache = CacheService.getScriptCache();
  const attemptKey = 'GTCMS_LOGIN_ATTEMPT_' + loginTokenHash_(normalized || 'blank');
  const attempts = Number(cache.get(attemptKey) || 0);
  if (attempts >= 5) throw new Error('Terlalu banyak percobaan Login. Coba kembali setelah 15 menit.');
  if (!normalized || !String(password || '')) {
    cache.put(attemptKey, String(attempts + 1), 900);
    throw new Error('Username atau password tidak sesuai.');
  }

  const user = getLoginUserRows_().find(function (row) {
    return String(row['USERNAME NORMALIZED'] || loginNormalizeUsername_(row.USERNAME)) === normalized;
  });
  const valid = !!user && loginIsActive_(user) &&
    loginPasswordHash_(String(password), String(user['PASSWORD SALT'] || '')) === String(user['PASSWORD HASH'] || '');
  if (!valid) {
    cache.put(attemptKey, String(attempts + 1), 900);
    throw new Error('Username atau password tidak sesuai.');
  }

  cache.remove(attemptKey);
  const session = createLoginSession_(user, rememberMe === true);
  updateObjectBy_(GTCMS.TABS.LOGIN_USERS, 'USER ID', user['USER ID'], { 'LAST LOGIN AT': nowIso_() });
  return {
    success: true,
    token: session.token,
    expiresAt: session.expiresAt,
    rememberMe: session.rememberMe,
    mustChangePassword: String(user['MUST CHANGE PASSWORD'] || '').toUpperCase() === 'TRUE',
    profile: loginPublicProfile_(user)
  };
}

function changeMyPassword(currentPassword, newPassword) {
  const username = assertAuthorizedUser_();
  const user = getLoginUserRows_().find(function (row) { return String(row.USERNAME || '') === username; });
  if (!user) throw new Error('Data akun tidak ditemukan.');
  if (loginPasswordHash_(String(currentPassword || ''), String(user['PASSWORD SALT'] || '')) !== String(user['PASSWORD HASH'] || '')) {
    throw new Error('Password saat ini tidak sesuai.');
  }
  const next = String(newPassword || '');
  if (next.length < 6 || !/[A-Z]/.test(next) || !/[^A-Za-z0-9\s]/.test(next)) {
    throw new Error('Password baru minimal 6 karakter, mengandung setidaknya 1 huruf kapital dan 1 simbol.');
  }
  if (next === String(user.NIK || '')) throw new Error('Password baru tidak boleh sama dengan NIK.');
  const salt = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const updated = updateObjectBy_(GTCMS.TABS.LOGIN_USERS, 'USER ID', user['USER ID'], {
    'PASSWORD HASH': loginPasswordHash_(next, salt),
    'PASSWORD SALT': salt,
    'MUST CHANGE PASSWORD': 'FALSE',
    'UPDATED AT': nowIso_()
  });
  if (!updated) throw new Error('Password tidak berhasil diperbarui.');
  return { success: true, message: 'Password berhasil diperbarui.' };
}

function logoutUser(token) {
  const value = String(token || '');
  if (value) PropertiesService.getScriptProperties().deleteProperty(loginSessionPropertyKey_(value));
  return { success: true };
}

function assertAuthorizedUser_() {
  const token = String((GTCMS_AUTH_CONTEXT_ && GTCMS_AUTH_CONTEXT_.token) || '');
  if (token) {
    if (!GTCMS_AUTH_CONTEXT_.user) {
      const context = getSessionUser_(token);
      GTCMS_AUTH_CONTEXT_.user = context.user;
    }
    return String(GTCMS_AUTH_CONTEXT_.user.USERNAME || '');
  }

  // Kompatibilitas untuk menu internal Spreadsheet dan trigger lama.
  // Web App utama tidak memakai jalur ini: seluruh API browser wajib melalui dispatchApi().
  const props = PropertiesService.getScriptProperties();
  const raw = String(props.getProperty(GTCMS.ALLOWED_USERS_PROPERTY) || '').trim();
  const allowed = raw.split(/[;,\n]/).map(function (v) { return v.trim().toLowerCase(); }).filter(Boolean);
  if (!allowed.length) throw new Error('Sesi Login tidak tersedia. Jalankan operasi dari Web App G-TCMS atau konfigurasi GTCMS_ALLOWED_EMAILS untuk menu internal Spreadsheet.');
  const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  if (!email || allowed.indexOf(email) < 0) throw new Error('Akses internal Spreadsheet ditolak. Akun Google tidak terdaftar pada GTCMS_ALLOWED_EMAILS.');
  return email;
}

/** Lightweight authenticated heartbeat; getSessionUser_ refreshes the 30-minute idle window. */
function pingSession() {
  const username = assertAuthorizedUser_();
  return { success: true, username: username, serverTime: nowIso_() };
}

function getAuthenticatedUserProfile_() {
  if (GTCMS_AUTH_CONTEXT_.user) return loginPublicProfile_(GTCMS_AUTH_CONTEXT_.user);
  const token = String(GTCMS_AUTH_CONTEXT_.token || '');
  if (!token) throw new Error('Profil pengguna tidak tersedia pada sesi ini.');
  const session = getSessionUser_(token);
  GTCMS_AUTH_CONTEXT_.user = session.user;
  return loginPublicProfile_(session.user);
}
