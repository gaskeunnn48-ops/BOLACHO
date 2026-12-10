/**
 * Operational Dashboard CHO FIXED — Google Apps Script Backend v2.0
 *
 * Fitur keamanan & integrasi:
 * 1. Password disimpan sebagai SHA-256 + random salt di ScriptProperties (bukan plaintext di frontend).
 * 2. Autentikasi session token (TTL 4 jam) via CacheService + RBAC ('view' | 'input' | 'admin').
 * 3. LockService untuk mencegah race condition saat tulis/hapus paralel.
 * 4. Dual-write ke tab spesifik ('Overtime', 'Briefing', 'Gangguan Sistem') & sheet pertama ('ALL DATA').
 * 5. Upload foto Briefing ke Google Drive folder (opsional) dengan fallback metadata aman.
 * 6. Hapus baris Overtime sinkron across 'Overtime' dan 'ALL DATA'.
 *
 * Cara setup awal:
 * 1. Tempel kode ini di Extensions -> Apps Script pada Google Spreadsheet Anda.
 * 2. Ganti placeholder password sementara di setupInitialSecurity() lalu jalankan fungsi tersebut SEKALI.
 * 3. Segera hapus password plaintext tersebut dari kode setelah setupInitialSecurity() selesai,
 *    atau ubah langsung nilainya di Project Settings -> Script Properties.
 * 4. Deploy -> New deployment -> Web app -> Execute as: Me -> Who has access: Anyone.
 */

var SESSION_TTL_SECONDS = 14400; // 4 jam
var TAB_OVERTIME = 'Overtime';
var TAB_BRIEFING = 'Briefing';
var TAB_ISSUE = 'Gangguan Sistem';
var TAB_ALL_DATA = 'ALL DATA';

var HEADERS_OVERTIME = [
  'ID',
  'Tipe',
  'Tanggal',
  'Nama',
  'Shift',
  'Jadwal OT',
  'Durasi (Jam)',
  'Reason OT',
  'Detail',
  'Waktu Input',
  'Input Oleh'
];

var HEADERS_BRIEFING = [
  'ID',
  'Tipe',
  'Tanggal',
  'Kategori',
  'Materi',
  'PIC',
  'Foto URL',
  'Waktu Input',
  'Input Oleh'
];

var HEADERS_ISSUE = [
  'ID',
  'Tipe',
  'Tanggal',
  'Aplikasi',
  'Jam Mulai',
  'Downtime (Menit)',
  'Root Cause',
  'Waktu Input',
  'Input Oleh'
];

var HEADERS_ALL_DATA = [
  'Tipe',
  'Tanggal',
  'Kolom 2',
  'Kolom 3',
  'Kolom 4',
  'Kolom 5',
  'Kolom 6',
  'Kolom 7',
  'ID / Foto'
];

/**
 * Jalankan SEKALI dari Apps Script Editor untuk menginisialisasi salt & hash akun.
 * Setelah selesai, ganti teks password di bawah dengan string kosong agar tidak tersimpan di script.
 */
function setupInitialSecurity() {
  var props = PropertiesService.getScriptProperties();
  var salt = props.getProperty('AUTH_SALT');
  if (!salt) {
    salt = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    props.setProperty('AUTH_SALT', salt);
  }

  // Ganti password awal sebelum menjalankan setupInitialSecurity()
  var initialAccounts = [
    { username: 'viewer', role: 'view', password: 'ChangeMeView!2026' },
    { username: 'operator', role: 'input', password: 'ChangeMeInput!2026' },
    { username: 'admin', role: 'admin', password: 'ChangeMeAdmin!2026' }
  ];

  var usersMap = {};
  for (var i = 0; i < initialAccounts.length; i++) {
    var acc = initialAccounts[i];
    usersMap[acc.username.toLowerCase()] = {
      username: acc.username,
      role: acc.role,
      hash: hashPassword(acc.password, salt)
    };
  }

  props.setProperty('AUTH_USERS_JSON', JSON.stringify(usersMap));

  // Opsional: isi ID folder Google Drive untuk menyimpan foto Briefing
  if (!props.getProperty('BRIEFING_PHOTO_FOLDER_ID')) {
    props.setProperty('BRIEFING_PHOTO_FOLDER_ID', '');
  }

  Logger.log('Setup keamanan selesai. Akun terdaftar: viewer (view), operator (input), admin (admin).');
}

function hashPassword(password, salt) {
  var rawBytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt || '') + ':' + String(password || ''),
    Utilities.Charset.UTF_8
  );
  var hex = [];
  for (var i = 0; i < rawBytes.length; i++) {
    var byteVal = rawBytes[i];
    if (byteVal < 0) byteVal += 256;
    var h = byteVal.toString(16);
    if (h.length === 1) h = '0' + h;
    hex.push(h);
  }
  return hex.join('');
}

function constantTimeEquals(a, b) {
  var sa = String(a || '');
  var sb = String(b || '');
  if (sa.length !== sb.length) return false;
  var diff = 0;
  for (var i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function generateSessionToken() {
  var uuid = Utilities.getUuid();
  var randBytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    uuid + ':' + new Date().getTime() + ':' + Math.random(),
    Utilities.Charset.UTF_8
  );
  var randomHex = '';
  for (var i = 0; i < 8; i++) {
    var b = randBytes[i] < 0 ? randBytes[i] + 256 : randBytes[i];
    var h = b.toString(16);
    randomHex += h.length === 1 ? '0' + h : h;
  }
  return uuid + '-' + randomHex;
}

function loginUser(username, password) {
  var props = PropertiesService.getScriptProperties();
  var salt = props.getProperty('AUTH_SALT');
  var usersRaw = props.getProperty('AUTH_USERS_JSON');

  if (!salt || !usersRaw) {
    return {
      ok: false,
      error: 'Autentikasi server belum diinisialisasi. Jalankan setupInitialSecurity() di Apps Script Editor.'
    };
  }

  var usersMap = JSON.parse(usersRaw);
  var key = String(username || '').trim().toLowerCase();
  var account = usersMap[key];
  if (!account) {
    return { ok: false, error: 'Username atau password tidak valid.' };
  }

  var computedHash = hashPassword(password, salt);
  if (!constantTimeEquals(computedHash, account.hash)) {
    return { ok: false, error: 'Username atau password tidak valid.' };
  }

  var token = generateSessionToken();
  var now = new Date().getTime();
  var expiresAt = now + SESSION_TTL_SECONDS * 1000;
  var sessionObj = {
    username: account.username,
    role: account.role,
    loginAt: now,
    expiresAt: expiresAt
  };

  CacheService.getScriptCache().put('sess_' + token, JSON.stringify(sessionObj), SESSION_TTL_SECONDS);

  return {
    ok: true,
    token: token,
    user: {
      username: account.username,
      role: account.role
    },
    loginAt: now,
    expiresAt: expiresAt
  };
}

function verifySession(token, allowedRoles) {
  if (!token) {
    return { ok: false, error: 'Token sesi tidak ditemukan.' };
  }

  var cached = CacheService.getScriptCache().get('sess_' + String(token).trim());
  if (!cached) {
    return { ok: false, error: 'Sesi sudah berakhir atau tidak valid. Silakan login ulang.' };
  }

  var sessionObj = JSON.parse(cached);
  if (allowedRoles && allowedRoles.length > 0 && allowedRoles.indexOf(sessionObj.role) === -1) {
    return { ok: false, error: 'Akses ditolak: role "' + sessionObj.role + '" tidak memiliki izin.' };
  }

  return { ok: true, session: sessionObj };
}

function logoutUser(token) {
  if (token) {
    CacheService.getScriptCache().remove('sess_' + String(token).trim());
  }
  return { ok: true };
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length > 0) {
      sheet.appendRow(headers);
    }
  } else if (sheet.getLastRow() === 0 && headers && headers.length > 0) {
    sheet.appendRow(headers);
  }
  return sheet;
}

function ensureMainSheet(ss) {
  var sheets = ss.getSheets();
  var mainSheet = sheets.length > 0 ? sheets[0] : ss.insertSheet(TAB_ALL_DATA);
  if (mainSheet.getLastRow() === 0) {
    mainSheet.appendRow(HEADERS_ALL_DATA);
  }
  return mainSheet;
}

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = String(params.action || 'status').toLowerCase();
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'status' || action === 'summary') {
      var otSheet = ss.getSheetByName(TAB_OVERTIME);
      var brSheet = ss.getSheetByName(TAB_BRIEFING);
      var isSheet = ss.getSheetByName(TAB_ISSUE);
      return jsonResponse({
        ok: true,
        status: 'ok',
        version: '2.0',
        spreadsheet: ss.getName(),
        tabs: {
          overtime: otSheet ? Math.max(0, otSheet.getLastRow() - 1) : 0,
          briefing: brSheet ? Math.max(0, brSheet.getLastRow() - 1) : 0,
          issue: isSheet ? Math.max(0, isSheet.getLastRow() - 1) : 0
        },
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'getdata') {
      var auth = verifySession(params.token, ['view', 'input', 'admin']);
      if (!auth.ok) {
        return jsonResponse(auth);
      }
      return jsonResponse({
        ok: true,
        data: readAllDashboardData(ss),
        timestamp: new Date().toISOString()
      });
    }

    return jsonResponse({ ok: false, error: 'Action GET tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  var lock = null;
  try {
    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(rawBody);
    var action = String(payload.action || 'append');

    if (action === 'login') {
      return jsonResponse(loginUser(payload.username, payload.password));
    }

    if (action === 'logout') {
      return jsonResponse(logoutUser(payload.token));
    }

    if (action === 'verify') {
      var v = verifySession(payload.token, ['view', 'input', 'admin']);
      if (!v.ok) return jsonResponse(v);
      return jsonResponse({
        ok: true,
        user: { username: v.session.username, role: v.session.role },
        expiresAt: v.session.expiresAt
      });
    }

    if (action === 'getData') {
      var rAuth = verifySession(payload.token, ['view', 'input', 'admin']);
      if (!rAuth.ok) return jsonResponse(rAuth);
      var ssRead = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse({
        ok: true,
        data: readAllDashboardData(ssRead),
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'append') {
      var wAuth = verifySession(payload.token, ['input', 'admin']);
      if (!wAuth.ok) return jsonResponse(wAuth);

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      var ssWrite = SpreadsheetApp.getActiveSpreadsheet();
      var rows = Array.isArray(payload.rows) ? payload.rows : [];
      var insertedCount = appendRowsToSheets(ssWrite, rows, wAuth.session.username);

      return jsonResponse({
        ok: true,
        inserted: insertedCount,
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'deleteOvertime') {
      var dAuth = verifySession(payload.token, ['input', 'admin']);
      if (!dAuth.ok) return jsonResponse(dAuth);

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      var ssDel = SpreadsheetApp.getActiveSpreadsheet();
      var deletedCount = deleteMatchingOvertimeRows(ssDel, payload.target || {});

      return jsonResponse({
        ok: true,
        deleted: deletedCount,
        timestamp: new Date().toISOString()
      });
    }

    return jsonResponse({ ok: false, error: 'Action POST tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : String(err) });
  } finally {
    if (lock) {
      try {
        lock.releaseLock();
      } catch (releaseErr) {
        // abaikan jika lock sudah dilepas
      }
    }
  }
}

function saveBriefingPhoto(row, recordId) {
  if (!row || !row.fotoBase64) return '';
  var base64Data = String(row.fotoBase64);
  var mimeType = String(row.fotoMimeType || 'image/jpeg');
  var fileName = String(row.fotoFileName || ('briefing_' + recordId + '.jpg'));

  if (base64Data.indexOf('base64,') !== -1) {
    base64Data = base64Data.split('base64,')[1];
  }

  var folderId = PropertiesService.getScriptProperties().getProperty('BRIEFING_PHOTO_FOLDER_ID');
  if (folderId) {
    try {
      var folder = DriveApp.getFolderById(folderId);
      var bytes = Utilities.base64Decode(base64Data);
      var blob = Utilities.newBlob(bytes, mimeType, recordId + '_' + fileName);
      var file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return 'https://drive.google.com/uc?export=view&id=' + file.getId();
    } catch (driveErr) {
      Logger.log('Gagal simpan ke Drive, fallback ke data URL: ' + driveErr);
    }
  }

  // Fallback aman jika folder Drive belum dikonfigurasi (dibatasi <= 45.000 char batas sel)
  var fullDataUrl = 'data:' + mimeType + ';base64,' + base64Data;
  if (fullDataUrl.length <= 45000) {
    return fullDataUrl;
  }
  return '';
}

function appendRowsToSheets(ss, rows, actorUsername) {
  var mainSheet = ensureMainSheet(ss);
  var otSheet = getOrCreateSheet(ss, TAB_OVERTIME, HEADERS_OVERTIME);
  var brSheet = getOrCreateSheet(ss, TAB_BRIEFING, HEADERS_BRIEFING);
  var isSheet = getOrCreateSheet(ss, TAB_ISSUE, HEADERS_ISSUE);
  var nowIso = new Date().toISOString();
  var count = 0;

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i] || {};
    var tipe = String(r.tipe || '').toLowerCase().trim();
    var recId = String(r.id || Utilities.getUuid().slice(0, 12));

    if (tipe === 'overtime') {
      otSheet.appendRow([
        recId,
        'overtime',
        r.tanggal || '',
        String(r.nama || '').toUpperCase(),
        String(r.shiftCode || 'REG').toUpperCase(),
        r.shiftTime || '',
        Number(r.durasi) || 0,
        r.reasonCategory || 'Lain Lain',
        r.reasonDetail || '',
        nowIso,
        actorUsername || ''
      ]);

      mainSheet.appendRow([
        'overtime',
        r.tanggal || '',
        String(r.nama || '').toUpperCase(),
        String(r.shiftCode || 'REG').toUpperCase(),
        r.shiftTime || '',
        Number(r.durasi) || 0,
        r.reasonCategory || 'Lain Lain',
        r.reasonDetail || '',
        recId
      ]);
      count++;
    } else if (tipe === 'briefing') {
      var fotoUrl = saveBriefingPhoto(r, recId);
      brSheet.appendRow([
        recId,
        'briefing',
        r.tanggal || '',
        r.kategori || 'Lain Lain',
        r.materi || '',
        String(r.pic || '').toUpperCase(),
        fotoUrl,
        nowIso,
        actorUsername || ''
      ]);

      mainSheet.appendRow([
        'briefing',
        r.tanggal || '',
        r.kategori || 'Lain Lain',
        r.materi || '',
        String(r.pic || '').toUpperCase(),
        '',
        '',
        '',
        fotoUrl || recId
      ]);
      count++;
    } else if (tipe === 'issue' || tipe === 'gangguan') {
      isSheet.appendRow([
        recId,
        'issue',
        r.tanggal || '',
        String(r.aplikasi || '').toUpperCase(),
        r.jamMulai || '00:00',
        parseInt(r.downtime, 10) || 0,
        r.rootCause || '',
        nowIso,
        actorUsername || ''
      ]);

      mainSheet.appendRow([
        'issue',
        r.tanggal || '',
        String(r.aplikasi || '').toUpperCase(),
        r.jamMulai || '00:00',
        parseInt(r.downtime, 10) || 0,
        '',
        '',
        r.rootCause || '',
        recId
      ]);
      count++;
    }
  }

  return count;
}

function normalizeStr(val) {
  return String(val || '').trim().toUpperCase();
}

function formatCellDate(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  return String(val || '').trim();
}

function deleteMatchingOvertimeRows(ss, target) {
  var targetId = String(target.id || '').trim();
  var targetNama = normalizeStr(target.nama);
  var targetShift = normalizeStr(target.shiftCode);
  var targetDurasi = Number(target.durasi || 0);
  var targetDate = String(target.tanggal || target.isoDate || '').trim();
  var targetReason = normalizeStr(target.reasonCategory);

  var deleted = 0;

  // 1. Hapus dari tab Overtime
  var otSheet = ss.getSheetByName(TAB_OVERTIME);
  if (otSheet && otSheet.getLastRow() > 1) {
    var otVals = otSheet.getDataRange().getValues();
    for (var r = otVals.length - 1; r >= 1; r--) {
      var row = otVals[r];
      var rowId = String(row[0] || '').trim();
      var rowDate = formatCellDate(row[2]);
      var rowNama = normalizeStr(row[3]);
      var rowShift = normalizeStr(row[4]);
      var rowDurasi = Number(row[6] || 0);
      var rowReason = normalizeStr(row[7]);

      var matchById = targetId && rowId && rowId === targetId;
      var matchComposite =
        targetNama &&
        rowNama === targetNama &&
        (!targetDate || rowDate === targetDate) &&
        (!targetShift || rowShift === targetShift) &&
        Math.abs(rowDurasi - targetDurasi) < 0.01 &&
        (!targetReason || rowReason === targetReason);

      if (matchById || matchComposite) {
        otSheet.deleteRow(r + 1);
        deleted++;
      }
    }
  }

  // 2. Hapus dari sheet ALL DATA (sheets[0])
  var mainSheet = ss.getSheets()[0];
  if (mainSheet && mainSheet.getLastRow() > 1) {
    var mVals = mainSheet.getDataRange().getValues();
    for (var m = mVals.length - 1; m >= 1; m--) {
      var mRow = mVals[m];
      var tipe = String(mRow[0] || '').trim().toLowerCase();
      if (tipe !== 'overtime' && tipe !== 'ot' && tipe !== 'lembur') continue;

      var mDate = formatCellDate(mRow[1]);
      var mNama = normalizeStr(mRow[2]);
      var mShift = normalizeStr(mRow[3]);
      var mDurasi = Number(mRow[5] || 0);
      var mReason = normalizeStr(mRow[6]);
      var mId = String(mRow[8] || '').trim();

      var mMatchById = targetId && mId && mId === targetId;
      var mMatchComposite =
        targetNama &&
        mNama === targetNama &&
        (!targetDate || mDate === targetDate) &&
        (!targetShift || mShift === targetShift) &&
        Math.abs(mDurasi - targetDurasi) < 0.01 &&
        (!targetReason || mReason === targetReason);

      if (mMatchById || mMatchComposite) {
        mainSheet.deleteRow(m + 1);
        deleted++;
      }
    }
  }

  return deleted;
}

function readAllDashboardData(ss) {
  var overtime = [];
  var briefing = [];
  var issues = [];

  var otSheet = ss.getSheetByName(TAB_OVERTIME);
  if (otSheet && otSheet.getLastRow() > 1) {
    var otRows = otSheet.getDataRange().getValues();
    for (var i = 1; i < otRows.length; i++) {
      var r = otRows[i];
      if (!r[2] && !r[3]) continue;
      overtime.push({
        id: String(r[0] || ('ot-' + i)),
        tanggal: formatCellDate(r[2]),
        nama: String(r[3] || '').toUpperCase(),
        shiftCode: String(r[4] || 'REG').toUpperCase(),
        shiftTime: String(r[5] || ''),
        durasi: Number(r[6]) || 0,
        reasonCategory: String(r[7] || 'Lain Lain'),
        reasonDetail: String(r[8] || '')
      });
    }
  }

  var brSheet = ss.getSheetByName(TAB_BRIEFING);
  if (brSheet && brSheet.getLastRow() > 1) {
    var brRows = brSheet.getDataRange().getValues();
    for (var j = 1; j < brRows.length; j++) {
      var b = brRows[j];
      if (!b[2] && !b[4]) continue;
      briefing.push({
        id: String(b[0] || ('br-' + j)),
        tanggal: formatCellDate(b[2]),
        kategori: String(b[3] || 'Lain Lain'),
        materi: String(b[4] || ''),
        pic: String(b[5] || '').toUpperCase(),
        fotoUrl: String(b[6] || '')
      });
    }
  }

  var isSheet = ss.getSheetByName(TAB_ISSUE);
  if (isSheet && isSheet.getLastRow() > 1) {
    var isRows = isSheet.getDataRange().getValues();
    for (var k = 1; k < isRows.length; k++) {
      var g = isRows[k];
      if (!g[2] && !g[3]) continue;
      issues.push({
        id: String(g[0] || ('is-' + k)),
        tanggal: formatCellDate(g[2]),
        aplikasi: String(g[3] || '').toUpperCase(),
        jamMulai: String(g[4] || '00:00'),
        downtime: parseInt(g[5], 10) || 0,
        rootCause: String(g[6] || '')
      });
    }
  }

  // Fallback jika data hanya ada di sheet ALL DATA (sheets[0])
  if (overtime.length === 0 && briefing.length === 0 && issues.length === 0) {
    var mainSheet = ss.getSheets()[0];
    if (mainSheet && mainSheet.getLastRow() > 1) {
      var mRows = mainSheet.getDataRange().getValues();
      for (var m = 1; m < mRows.length; m++) {
        var mr = mRows[m];
        var tipe = String(mr[0] || '').trim().toLowerCase();
        if (tipe === 'overtime' || tipe === 'ot' || tipe === 'lembur') {
          overtime.push({
            id: String(mr[8] || ('ot-m-' + m)),
            tanggal: formatCellDate(mr[1]),
            nama: String(mr[2] || '').toUpperCase(),
            shiftCode: String(mr[3] || 'REG').toUpperCase(),
            shiftTime: String(mr[4] || ''),
            durasi: Number(mr[5]) || 0,
            reasonCategory: String(mr[6] || 'Lain Lain'),
            reasonDetail: String(mr[7] || '')
          });
        } else if (tipe === 'briefing' || tipe === 'brief') {
          briefing.push({
            id: 'br-m-' + m,
            tanggal: formatCellDate(mr[1]),
            kategori: String(mr[2] || 'Lain Lain'),
            materi: String(mr[3] || ''),
            pic: String(mr[4] || '').toUpperCase(),
            fotoUrl: String(mr[8] || '').indexOf('http') === 0 || String(mr[8] || '').indexOf('data:') === 0 ? String(mr[8]) : ''
          });
        } else if (tipe === 'issue' || tipe === 'gangguan' || tipe === 'downtime') {
          issues.push({
            id: String(mr[8] || ('is-m-' + m)),
            tanggal: formatCellDate(mr[1]),
            aplikasi: String(mr[2] || '').toUpperCase(),
            jamMulai: String(mr[3] || '00:00'),
            downtime: parseInt(mr[4], 10) || 0,
            rootCause: String(mr[7] || '')
          });
        }
      }
    }
  }

  return {
    overtime: overtime,
    briefing: briefing,
    issues: issues
  };
}
