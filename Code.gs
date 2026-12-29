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
