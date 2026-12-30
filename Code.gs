/**
 * Web App utama memakai Global Login G-TCMS.
 * Otorisasi setiap API dilakukan oleh dispatchApi() melalui session token.
 * Self Absensi tetap memakai token publik khusus dan tidak melewati Global Login.
 */
/** Render a public Self Absensi page using a validated active token. */
function renderSelfAbsensiPage_(selfType,selfToken) {
  const template=HtmlService.createTemplateFromFile('SelfAbsensi');
  template.selfType=String(selfType||'').toLowerCase();
  template.selfToken=String(selfToken||'');
  template.selfBuild='GTCMS-V2.0-INDUCTION-ASSESSMENT-2026.12.25.04';
  return template.evaluate()
    .setTitle('G-TCMS | '+(template.selfType==='induksi'?'Assessment Induksi Karyawan':'Self Absensi Simulator'))
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function renderInvalidSelfLink_() {
  return HtmlService.createHtmlOutput('<!doctype html><html lang="id"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Link Tidak Berlaku</title></head><body style="font:15px Arial,sans-serif;background:#f3f6fa;color:#142e4d;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px"><main style="max-width:440px;padding:28px;background:#fff;border:1px solid #e2e8f0;border-radius:18px;text-align:center;box-shadow:0 12px 36px #142e4d18"><h2>Link Self Absensi Tidak Berlaku</h2><p>Link ini tidak ditemukan, sudah dinonaktifkan, atau telah diganti. Silakan hubungi Admin Trainer untuk meminta link terbaru.</p></main></body></html>')
    .setTitle('G-TCMS | Link Tidak Berlaku');
}

/** Resolve the approved GitHub Pages origin used by the iframe API bridge. */
function gtcmsFrontendUrl_() {
  const value=String(PropertiesService.getScriptProperties().getProperty(GTCMS.FRONTEND_URL_PROPERTY)||'').trim();
  if(!value) throw new Error('API G-TCMS belum dikonfigurasi. Isi Script Property GTCMS_FRONTEND_URL dengan URL GitHub Pages.');
  if(!/^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[^?#]*)?\/?$/i.test(value)) throw new Error('GTCMS_FRONTEND_URL harus berupa URL HTTPS GitHub Pages tanpa query atau hash.');
  return value.replace(/\/+$/,'');
}

function gtcmsFrontendOrigin_() {
  return String(gtcmsFrontendUrl_().match(/^https:\/\/[^/]+/i)[0]).toLowerCase();
}

function gtcmsBridgeSafeJson_(value) {
  return JSON.stringify(value===undefined?null:value)
    .replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026')
    .replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
}

/** Return an HTML frame response so GitHub Pages can receive it without CORS. */
function gtcmsBridgeResponse_(id,origin,result,error) {
  const message={type:'GTCMS_API_RESPONSE',id:String(id||''),success:!error};
  if(error) message.error=String(error.message||error);
  else message.result=result===undefined?null:result;
  const html='<!doctype html><html><head><meta charset="utf-8"><title>G-TCMS API</title></head><body><script>window.parent.postMessage('+gtcmsBridgeSafeJson_(message)+','+gtcmsBridgeSafeJson_(origin||'*')+');</scr'+'ipt></body></html>';
  return HtmlService.createHtmlOutput(html).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** HTTP bridge used by the static GitHub Pages frontend. */
function doPost(e) {
  let request=null;
  let origin='*';
  try {
    const raw=String(e&&e.parameter&&e.parameter.gtcmsBridgeRequest||'');
    if(!raw) throw new Error('Permintaan API G-TCMS tidak ditemukan.');
    request=JSON.parse(raw);
    const requestOrigin=String(request.origin||'');
    if(!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(requestOrigin)) throw new Error('Origin frontend tidak valid.');
    origin=requestOrigin;
    const approvedOrigin=gtcmsFrontendOrigin_();
    if(requestOrigin.toLowerCase()!==approvedOrigin) throw new Error('Origin frontend tidak terdaftar pada GTCMS_FRONTEND_URL.');
    if(String(request.id||'').length<8||String(request.id||'').length>100) throw new Error('ID permintaan API tidak valid.');
    const args=Array.isArray(request.args)?request.args:[];
    let result;
    if(request.kind==='dispatch') {
      result=dispatchApi(request.name,args,request.token);
    } else if(request.kind==='public') {
      const handlers={
        getLoginAssets:function(){return getLoginAssets();},
        loginUser:function(){return loginUser.apply(null,args);},
        loginGuest:function(){return loginGuest.apply(null,args);},
        logoutUser:function(){return logoutUser.apply(null,args);},
        getSelfAbsenceConfig:function(){return getSelfAbsenceConfig.apply(null,args);},
        searchSelfAttendanceEmployees:function(){return searchSelfAttendanceEmployees.apply(null,args);},
        getSelfInductionQuestionSet:function(){return getSelfInductionQuestionSet.apply(null,args);},
        submitSelfInductionAssessment:function(){return submitSelfInductionAssessment.apply(null,args);},
        submitSelfSimulator:function(){return submitSelfSimulator.apply(null,args);},
        resolveSelfAttendanceRoute:function(){return resolveSelfAttendanceRoute.apply(null,args);}
      };
      const handler=handlers[String(request.name||'')];
      if(!handler) throw new Error('API publik tidak diizinkan: '+String(request.name||''));
      result=handler();
    } else {
      throw new Error('Jenis permintaan API tidak dikenal.');
    }
    return gtcmsBridgeResponse_(request.id,origin,result,null);
  } catch(err) {
    return gtcmsBridgeResponse_(request&&request.id,origin,null,err);
  }
}

/** Web entry point. */
function doGet(e) {
  const params=(e&&e.parameter)||{};
  // Short route is resolved server-side; the token is never exposed in the shared URL.
  if(params.r) {
    const resolved=resolveSelfAttendanceShortCode_(params.r);
    return resolved?renderSelfAbsensiPage_(resolved.type,resolved.token):renderInvalidSelfLink_();
  }
  // Backward compatibility for links created before short-link support.
  const selfType=String(params.self||'').toLowerCase();
  if(selfType==='induksi'||selfType==='simulator') return renderSelfAbsensiPage_(selfType,String(params.token||''));
  // Halaman utama selalu menampilkan Global Login. Akses data tetap terkunci di backend
  // sampai pengguna memiliki session token yang valid.
  return HtmlService.createTemplateFromFile('Index').evaluate()
    .setTitle(GTCMS.APP_SHORT_NAME+' | '+GTCMS.APP_NAME)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('G-TCMS')
    .addItem('Setup Database', 'setupDatabase')
    .addItem('Periksa Struktur Tab', 'getModuleHealth')
    .addSeparator()
    .addItem('Buat Backup Database Sekarang', 'createGtcmsBackup')
    .addItem('Aktifkan Backup Harian (02.00)', 'installDailyBackupTrigger')
    .addItem('Nonaktifkan Backup Harian', 'removeDailyBackupTrigger')
    .addToUi();
}
