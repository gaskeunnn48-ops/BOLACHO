/**
 * Operational Dashboard CHO FIXED & MOBILE — Google Apps Script Backend v2.9
 *
 * Fitur keamanan & integrasi:
 * 1. Password disimpan sebagai SHA-256 + random salt di ScriptProperties (bukan di sel Google Sheet).
 * 2. Autentikasi session token (TTL 4 jam) via CacheService + RBAC ('view' | 'input' | 'admin') + Unit Access ('both' | 'fixed' | 'mobile') + brute-force rate-limit.
 * 3. LockService untuk mencegah race condition saat tulis/edit/hapus paralel.
 * 4. Multi-Unit terisolasi dalam 1 Spreadsheet: tab CHO Fixed ('Overtime', 'Briefing', 'Gangguan Sistem', 'Pansol', 'ALL DATA') & CHO Mobile ('Overtime Mobile', 'Briefing Mobile', 'Gangguan Sistem Mobile', 'Pansol Mobile', 'ALL DATA Mobile').
 * 5. Manajemen akun user (Admin, Inputer, Viewer) + hak akses unit melalui ScriptProperties.
 * 6. Upload foto Briefing, PDF Pansol, & file menu dinamis ke Google Drive otomatis per unit.
 * 7. Kelola Menu Dinamis (Custom Modules) terpisah per unit tanpa perlu ubah kode.
 * 8. Proteksi formula injection saat menulis teks ke Google Sheet.
 * 9. Status Pansol (Aktif / Expired) & penanda pengganti konten (Inputer & Admin).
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
var TAB_PANSOL = 'Pansol';
var TAB_ALL_DATA = 'ALL DATA';

function normalizeUnit(rawUnit) {
  return String(rawUnit || '').trim().toLowerCase() === 'mobile' ? 'mobile' : 'fixed';
}

function normalizeUnitAccess(rawAccess) {
  var val = String(rawAccess || '').trim().toLowerCase();
  if (val === 'fixed') return 'fixed';
  if (val === 'mobile') return 'mobile';
  return 'both';
}

function getUnitTabs(rawUnit) {
  var unit = normalizeUnit(rawUnit);
  if (unit === 'mobile') {
    return {
      unit: 'mobile',
      overtime: 'Overtime Mobile',
      briefing: 'Briefing Mobile',
      issue: 'Gangguan Sistem Mobile',
      pansol: 'Pansol Mobile',
      allData: 'ALL DATA Mobile',
      customMenusProp: 'CUSTOM_MENUS_MOBILE_JSON',
      briefingFolderProp: 'BRIEFING_PHOTO_MOBILE_FOLDER_ID',
      briefingFolderName: 'BOLA - Briefing Foto Mobile',
      pansolFolderProp: 'PANSOL_PDF_MOBILE_FOLDER_ID',
      pansolFolderName: 'BOLA - Pansol PDF Mobile',
      customFolderProp: 'CUSTOM_FILES_MOBILE_FOLDER_ID',
      customFolderName: 'BOLA - Custom Files Mobile'
    };
  }
  return {
    unit: 'fixed',
    overtime: TAB_OVERTIME,
    briefing: TAB_BRIEFING,
    issue: TAB_ISSUE,
    pansol: TAB_PANSOL,
    allData: TAB_ALL_DATA,
    customMenusProp: 'CUSTOM_MENUS_JSON',
    briefingFolderProp: 'BRIEFING_PHOTO_FOLDER_ID',
    briefingFolderName: 'BOLA - Briefing Foto',
    pansolFolderProp: 'PANSOL_PDF_FOLDER_ID',
    pansolFolderName: 'BOLA - Pansol PDF',
    customFolderProp: 'CUSTOM_FILES_FOLDER_ID',
    customFolderName: 'BOLA - Custom Files'
  };
}

var HEADERS_PANSOL = [
  'ID',
  'Tipe',
  'Tgl Upload',
  'Jam Upload',
  'Creator',
  'Judul Pansol',
  'Nama File PDF',
  'PDF URL',
  'Waktu Input',
  'Input Oleh',
  'Status',
  'Digantikan ID',
  'Digantikan Oleh'
];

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
 * Jalankan SEKALI dari Apps Script Editor untuk menginisialisasi salt & hash akun admin awal.
 * Cara aman: isi Script Property INITIAL_ADMIN_PASSWORD (min. 8 karakter) di Project Settings,
 * atau panggil setupInitialSecurity('PasswordKuatAnda!'). Property tersebut otomatis dihapus setelah selesai.
 */
function setupInitialSecurity(initialAdminPassword) {
  var props = PropertiesService.getScriptProperties();
  var salt = props.getProperty('AUTH_SALT');
  if (!salt) {
    salt = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    props.setProperty('AUTH_SALT', salt);
  }

  var existingRaw = props.getProperty('AUTH_USERS_JSON');
  var usersMap = {};
  if (existingRaw) {
    try {
      usersMap = JSON.parse(existingRaw) || {};
    } catch (parseErr) {
      usersMap = {};
    }
  }

  var nowIso = new Date().toISOString();
  var adminKey = 'admin';
  var suppliedPassword = String(
    initialAdminPassword || props.getProperty('INITIAL_ADMIN_PASSWORD') || ''
  ).trim();

  if (suppliedPassword.length < 8) {
    if (usersMap[adminKey] && usersMap[adminKey].hash) {
      Logger.log(
        'Akun admin sudah aktif. Untuk mereset password admin awal, set Script Property INITIAL_ADMIN_PASSWORD (min. 8 karakter) lalu jalankan ulang.'
      );
      return;
    }
    throw new Error(
      'Set Script Property INITIAL_ADMIN_PASSWORD (min. 8 karakter) di Project Settings atau kirim parameter password ke setupInitialSecurity(password).'
    );
  }

  usersMap[adminKey] = {
    username: 'admin',
    role: 'admin',
    hash: hashPassword(suppliedPassword, salt),
    createdAt:
      usersMap[adminKey] && usersMap[adminKey].createdAt
        ? usersMap[adminKey].createdAt
        : nowIso,
    updatedAt: nowIso
  };

  props.setProperty('AUTH_USERS_JSON', JSON.stringify(usersMap));
  props.deleteProperty('INITIAL_ADMIN_PASSWORD');

  // Opsional: isi ID folder Google Drive untuk menyimpan foto Briefing
  if (!props.getProperty('BRIEFING_PHOTO_FOLDER_ID')) {
    props.setProperty('BRIEFING_PHOTO_FOLDER_ID', '');
  }

  Logger.log(
    'Setup keamanan selesai. Akun awal aktif: admin (role: admin). Akun Inputer & Viewer dapat ditambahkan lewat menu Kelola User.'
  );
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

var LOGIN_MAX_FAILS = 5;
var LOGIN_LOCKOUT_SECONDS = 900; // 15 menit

function loginUser(username, password, requestedUnit) {
  var props = PropertiesService.getScriptProperties();
  var salt = props.getProperty('AUTH_SALT');
  var usersRaw = props.getProperty('AUTH_USERS_JSON');

  if (!salt || !usersRaw) {
    return {
      ok: false,
      error: 'Autentikasi server belum diinisialisasi. Jalankan setupInitialSecurity() di Apps Script Editor.'
    };
  }

  var key = String(username || '').trim().toLowerCase();
  if (!key || !password) {
    return { ok: false, error: 'Username dan password wajib diisi.' };
  }

  var cache = CacheService.getScriptCache();
  var failCacheKey = 'login_fail_' + key;
  var failCount = parseInt(cache.get(failCacheKey) || '0', 10) || 0;
  if (failCount >= LOGIN_MAX_FAILS) {
    return {
      ok: false,
      error: 'Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.'
    };
  }

  var usersMap = JSON.parse(usersRaw);
  var account = usersMap[key];
  if (!account) {
    cache.put(failCacheKey, String(failCount + 1), LOGIN_LOCKOUT_SECONDS);
    return { ok: false, error: 'Username atau password tidak valid.' };
  }

  var computedHash = hashPassword(password, salt);
  if (!constantTimeEquals(computedHash, account.hash)) {
    var nextFails = failCount + 1;
    cache.put(failCacheKey, String(nextFails), LOGIN_LOCKOUT_SECONDS);
    if (nextFails >= LOGIN_MAX_FAILS) {
      return {
        ok: false,
        error: 'Terlalu banyak percobaan login gagal. Akun dikunci sementara 15 menit.'
      };
    }
    return { ok: false, error: 'Username atau password tidak valid.' };
  }

  var accUnitAccess = normalizeUnitAccess(account.unitAccess);
  var accAllowedMenus = account.role === 'admin' ? null : normalizeAllowedMenus(account.allowedMenus);
  if (requestedUnit) {
    var reqUnit = normalizeUnit(requestedUnit);
    if (accUnitAccess !== 'both' && accUnitAccess !== reqUnit) {
      var unitLabel = reqUnit === 'mobile' ? 'CHO Mobile' : 'CHO Fixed';
      return {
        ok: false,
        error: 'Akun "' + account.username + '" tidak memiliki akses ke unit ' + unitLabel + '.'
      };
    }
  }

  cache.remove(failCacheKey);

  var token = generateSessionToken();
  var now = new Date().getTime();
  var expiresAt = now + SESSION_TTL_SECONDS * 1000;
  var sessionObj = {
    username: account.username,
    role: account.role,
    unitAccess: accUnitAccess,
    allowedMenus: accAllowedMenus,
    loginAt: now,
    expiresAt: expiresAt
  };

  cache.put('sess_' + token, JSON.stringify(sessionObj), SESSION_TTL_SECONDS);

  return {
    ok: true,
    token: token,
    user: {
      username: account.username,
      role: account.role,
      unitAccess: accUnitAccess,
      allowedMenus: accAllowedMenus
    },
    loginAt: now,
    expiresAt: expiresAt
  };
}

function normalizeAllowedMenus(rawMenus) {
  if (!Array.isArray(rawMenus) || rawMenus.length === 0) return null;
  var validBuiltIn = { briefing: true, overtime: true, issue: true, pansol: true };
  var seen = {};
  var cleaned = [];
  for (var i = 0; i < rawMenus.length; i++) {
    var key = String(rawMenus[i] || '').trim();
    if (!key || seen[key]) continue;
    if (validBuiltIn[key] || (key.indexOf('custom:') === 0 && key.length > 7)) {
      seen[key] = true;
      cleaned.push(key);
    }
  }
  return cleaned.length > 0 ? cleaned : null;
}

function resolveLatestAllowedMenus(sessionObj) {
  if (!sessionObj) return null;
  if (sessionObj.role === 'admin') return null;
  try {
    var props = PropertiesService.getScriptProperties();
    var usersMap = loadUsersMap(props);
    var key = String(sessionObj.username || '').trim().toLowerCase();
    var acc = usersMap[key];
    if (acc) {
      if (acc.role === 'admin') return null;
      return normalizeAllowedMenus(acc.allowedMenus);
    }
  } catch (e) {
    // fallback ke session cache
  }
  return normalizeAllowedMenus(sessionObj.allowedMenus);
}

function isMenuAllowedForSession(sessionObj, menuKey) {
  if (!sessionObj || sessionObj.role === 'admin') return true;
  var allowed = resolveLatestAllowedMenus(sessionObj);
  if (allowed === null) return true;
  return allowed.indexOf(menuKey) !== -1;
}

function resolveRecordMenuKey(rawTipe, rawMenuId) {
  var tipe = String(rawTipe || '').toLowerCase().trim();
  if (tipe === 'overtime') return 'overtime';
  if (tipe === 'briefing') return 'briefing';
  if (tipe === 'issue' || tipe === 'gangguan') return 'issue';
  if (tipe === 'pansol') return 'pansol';
  if (tipe === 'custom') {
    var mId = String(rawMenuId || '').trim();
    return mId ? 'custom:' + mId : '';
  }
  return '';
}

function filterDashboardDataByMenus(data, sessionObj, preResolvedAllowed) {
  var allowed =
    preResolvedAllowed !== undefined
      ? preResolvedAllowed
      : resolveLatestAllowedMenus(sessionObj);
  if (!sessionObj || sessionObj.role === 'admin' || allowed === null) {
    return data;
  }
  var allowedMap = {};
  for (var i = 0; i < allowed.length; i++) {
    allowedMap[allowed[i]] = true;
  }
  var nextCustomMenus = [];
  var nextCustomRecords = {};
  var rawMenus = Array.isArray(data.customMenus) ? data.customMenus : [];
  var rawRecords = data.customRecords || {};
  for (var m = 0; m < rawMenus.length; m++) {
    var menu = rawMenus[m];
    if (menu && allowedMap['custom:' + menu.id]) {
      nextCustomMenus.push(menu);
      nextCustomRecords[menu.id] = rawRecords[menu.id] || [];
    }
  }
  return {
    overtime: allowedMap['overtime'] ? (data.overtime || []) : [],
    briefing: allowedMap['briefing'] ? (data.briefing || []) : [],
    issues: allowedMap['issue'] ? (data.issues || []) : [],
    pansol: allowedMap['pansol'] ? (data.pansol || []) : [],
    customMenus: nextCustomMenus,
    customRecords: nextCustomRecords
  };
}

function verifyUnitAccess(sessionObj, rawUnit) {
  if (!rawUnit) return { ok: true, unit: 'fixed' };
  var unit = normalizeUnit(rawUnit);
  var access = normalizeUnitAccess(sessionObj && sessionObj.unitAccess);
  if (access !== 'both' && access !== unit) {
    var label = unit === 'mobile' ? 'CHO Mobile' : 'CHO Fixed';
    return {
      ok: false,
      error: 'Akses unit ditolak: akun Anda tidak memiliki izin ke ' + label + '.'
    };
  }
  return { ok: true, unit: unit };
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

function loadUsersMap(props) {
  var usersRaw = props.getProperty('AUTH_USERS_JSON');
  if (!usersRaw) return {};
  try {
    return JSON.parse(usersRaw) || {};
  } catch (err) {
    return {};
  }
}

function countAdmins(usersMap) {
  var count = 0;
  var keys = Object.keys(usersMap || {});
  for (var i = 0; i < keys.length; i++) {
    if (usersMap[keys[i]] && usersMap[keys[i]].role === 'admin') {
      count++;
    }
  }
  return count;
}

function formatUserList(usersMap) {
  var list = [];
  var keys = Object.keys(usersMap || {});
  for (var i = 0; i < keys.length; i++) {
    var acc = usersMap[keys[i]];
    if (!acc) continue;
    list.push({
      username: acc.username,
      role: acc.role,
      unitAccess: normalizeUnitAccess(acc.unitAccess),
      allowedMenus: acc.role === 'admin' ? null : normalizeAllowedMenus(acc.allowedMenus),
      createdAt: acc.createdAt || '',
      updatedAt: acc.updatedAt || ''
    });
  }
  list.sort(function (a, b) {
    var rank = { admin: 0, input: 1, view: 2 };
    var ra = rank[a.role] !== undefined ? rank[a.role] : 9;
    var rb = rank[b.role] !== undefined ? rank[b.role] : 9;
    if (ra !== rb) return ra - rb;
    return String(a.username).localeCompare(String(b.username));
  });
  return list;
}

function listUsersAction() {
  var props = PropertiesService.getScriptProperties();
  var usersMap = loadUsersMap(props);
  return {
    ok: true,
    users: formatUserList(usersMap)
  };
}

function upsertUserAction(payload) {
  var props = PropertiesService.getScriptProperties();
  var salt = props.getProperty('AUTH_SALT');
  if (!salt) {
    return {
      ok: false,
      error: 'AUTH_SALT belum diinisialisasi. Jalankan setupInitialSecurity() terlebih dahulu.'
    };
  }

  var rawUsername = String((payload && payload.username) || '').trim();
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(rawUsername)) {
    return {
      ok: false,
      error: 'Username harus 3-32 karakter (huruf, angka, titik, garis bawah, atau hubung).'
    };
  }

  var role = String((payload && payload.role) || '').trim().toLowerCase();
  if (role !== 'admin' && role !== 'input' && role !== 'view') {
    return { ok: false, error: 'Role tidak valid. Pilih Administrator, Inputer, atau Viewer.' };
  }

  var password = String((payload && payload.password) || '');
  var usersMap = loadUsersMap(props);
  var key = rawUsername.toLowerCase();
  var existing = usersMap[key];
  var isNew = Boolean(payload && payload.isNew);

  if (isNew && existing) {
    return { ok: false, error: 'Username "' + rawUsername + '" sudah terdaftar.' };
  }

  if (!existing && password.length < 8) {
    return { ok: false, error: 'Password minimal 8 karakter untuk akun baru.' };
  }

  if (existing && password && password.length < 8) {
    return { ok: false, error: 'Password baru minimal 8 karakter.' };
  }

  if (existing && existing.role === 'admin' && role !== 'admin' && countAdmins(usersMap) <= 1) {
    return {
      ok: false,
      error: 'Tidak dapat menurunkan role Administrator terakhir.'
    };
  }

  var nowIso = new Date().toISOString();
  var unitAccess =
    payload && payload.unitAccess !== undefined
      ? normalizeUnitAccess(payload.unitAccess)
      : normalizeUnitAccess(existing && existing.unitAccess);
  var allowedMenus =
    role === 'admin'
      ? null
      : payload && payload.allowedMenus !== undefined
      ? normalizeAllowedMenus(payload.allowedMenus)
      : normalizeAllowedMenus(existing && existing.allowedMenus);
  usersMap[key] = {
    username: existing ? existing.username : rawUsername,
    role: role,
    unitAccess: unitAccess,
    allowedMenus: allowedMenus,
    hash: password ? hashPassword(password, salt) : existing.hash,
    createdAt: existing && existing.createdAt ? existing.createdAt : nowIso,
    updatedAt: nowIso
  };

  props.setProperty('AUTH_USERS_JSON', JSON.stringify(usersMap));

  return {
    ok: true,
    users: formatUserList(usersMap)
  };
}

function deleteUserAction(payload, actorUsername) {
  var props = PropertiesService.getScriptProperties();
  var rawUsername = String((payload && payload.username) || '').trim();
  var key = rawUsername.toLowerCase();
  if (!key) {
    return { ok: false, error: 'Username target wajib diisi.' };
  }

  if (key === String(actorUsername || '').trim().toLowerCase()) {
    return { ok: false, error: 'Tidak dapat menghapus akun Anda yang sedang login.' };
  }

  var usersMap = loadUsersMap(props);
  var target = usersMap[key];
  if (!target) {
    return { ok: false, error: 'Akun tidak ditemukan.' };
  }

  if (target.role === 'admin' && countAdmins(usersMap) <= 1) {
    return { ok: false, error: 'Tidak dapat menghapus Administrator terakhir.' };
  }

  delete usersMap[key];
  props.setProperty('AUTH_USERS_JSON', JSON.stringify(usersMap));

  return {
    ok: true,
    users: formatUserList(usersMap)
  };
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

function ensureMainSheet(ss, rawUnit) {
  var unit = normalizeUnit(rawUnit);
  if (unit === 'mobile') {
    return getOrCreateSheet(ss, getUnitTabs('mobile').allData, HEADERS_ALL_DATA);
  }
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
      return jsonResponse({
        ok: true,
        status: 'ok',
        version: '2.9',
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'getdata') {
      var auth = verifySession(params.token, ['view', 'input', 'admin']);
      if (!auth.ok) {
        return jsonResponse(auth);
      }
      var gUnitCheck = verifyUnitAccess(auth.session, params.unit);
      if (!gUnitCheck.ok) {
        return jsonResponse(gUnitCheck);
      }
      var gAllowedMenus = resolveLatestAllowedMenus(auth.session);
      var gRawData = readAllDashboardData(ss, gUnitCheck.unit);
      return jsonResponse({
        ok: true,
        unit: gUnitCheck.unit,
        allowedMenus: gAllowedMenus,
        data: filterDashboardDataByMenus(gRawData, auth.session, gAllowedMenus),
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
      return jsonResponse(loginUser(payload.username, payload.password, payload.unit));
    }

    if (action === 'logout') {
      return jsonResponse(logoutUser(payload.token));
    }

    if (action === 'verify') {
      var v = verifySession(payload.token, ['view', 'input', 'admin']);
      if (!v.ok) return jsonResponse(v);
      return jsonResponse({
        ok: true,
        user: {
          username: v.session.username,
          role: v.session.role,
          unitAccess: normalizeUnitAccess(v.session.unitAccess),
          allowedMenus: resolveLatestAllowedMenus(v.session)
        },
        expiresAt: v.session.expiresAt
      });
    }

    if (action === 'getData') {
      var rAuth = verifySession(payload.token, ['view', 'input', 'admin']);
      if (!rAuth.ok) return jsonResponse(rAuth);
      var rUnitCheck = verifyUnitAccess(rAuth.session, payload.unit);
      if (!rUnitCheck.ok) return jsonResponse(rUnitCheck);
      var rAllowedMenus = resolveLatestAllowedMenus(rAuth.session);
      var ssRead = SpreadsheetApp.getActiveSpreadsheet();
      var rRawData = readAllDashboardData(ssRead, rUnitCheck.unit);
      return jsonResponse({
        ok: true,
        unit: rUnitCheck.unit,
        allowedMenus: rAllowedMenus,
        data: filterDashboardDataByMenus(rRawData, rAuth.session, rAllowedMenus),
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'append') {
      var wAuth = verifySession(payload.token, ['input', 'admin']);
      if (!wAuth.ok) return jsonResponse(wAuth);
      var wUnitCheck = verifyUnitAccess(wAuth.session, payload.unit);
      if (!wUnitCheck.ok) return jsonResponse(wUnitCheck);

      var rows = Array.isArray(payload.rows) ? payload.rows : [];
      for (var wr = 0; wr < rows.length; wr++) {
        var rowMenuKey = resolveRecordMenuKey(rows[wr] && rows[wr].tipe, rows[wr] && rows[wr].menuId);
        if (rowMenuKey && !isMenuAllowedForSession(wAuth.session, rowMenuKey)) {
          return jsonResponse({
            ok: false,
            error: 'Akses menu ditolak: akun Anda tidak memiliki izin input pada menu "' + rowMenuKey + '".'
          });
        }
      }

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      var ssWrite = SpreadsheetApp.getActiveSpreadsheet();
      var insertedCount = appendRowsToSheets(ssWrite, rows, wAuth.session.username, wUnitCheck.unit);

      return jsonResponse({
        ok: true,
        unit: wUnitCheck.unit,
        inserted: insertedCount,
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'listUsers') {
      var uListAuth = verifySession(payload.token, ['admin']);
      if (!uListAuth.ok) return jsonResponse(uListAuth);
      return jsonResponse(listUsersAction());
    }

    if (action === 'upsertUser') {
      var uUpsertAuth = verifySession(payload.token, ['admin']);
      if (!uUpsertAuth.ok) return jsonResponse(uUpsertAuth);

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      return jsonResponse(upsertUserAction(payload));
    }

    if (action === 'deleteUser') {
      var uDelAuth = verifySession(payload.token, ['admin']);
      if (!uDelAuth.ok) return jsonResponse(uDelAuth);

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      return jsonResponse(deleteUserAction(payload, uDelAuth.session.username));
    }

    if (action === 'deleteOvertime') {
      var dAuth = verifySession(payload.token, ['admin']);
      if (!dAuth.ok) return jsonResponse(dAuth);
      var dUnitCheck = verifyUnitAccess(dAuth.session, payload.unit);
      if (!dUnitCheck.ok) return jsonResponse(dUnitCheck);

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      var ssDel = SpreadsheetApp.getActiveSpreadsheet();
      var deletedCount = deleteMatchingOvertimeRows(ssDel, payload.target || {}, dUnitCheck.unit);

      return jsonResponse({
        ok: true,
        deleted: deletedCount,
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'updateRecord') {
      var updAuth = verifySession(payload.token, ['admin']);
      if (!updAuth.ok) return jsonResponse(updAuth);
      var updUnitCheck = verifyUnitAccess(updAuth.session, payload.unit);
      if (!updUnitCheck.ok) return jsonResponse(updUnitCheck);
      var updMenuKey = resolveRecordMenuKey(payload.tipe, payload.menuId);
      if (updMenuKey && !isMenuAllowedForSession(updAuth.session, updMenuKey)) {
        return jsonResponse({ ok: false, error: 'Akses menu ditolak untuk mengubah data pada menu ini.' });
      }

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      var ssUpd = SpreadsheetApp.getActiveSpreadsheet();
      var updResult = updateRecordInSheets(ssUpd, payload, updAuth.session.username, updUnitCheck.unit);

      return jsonResponse({
        ok: updResult.updated > 0,
        updated: updResult.updated,
        error: updResult.updated > 0 ? undefined : 'Baris data yang akan diubah tidak ditemukan di Google Sheet.',
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'deleteRecord') {
      var delRecAuth = verifySession(payload.token, ['admin']);
      if (!delRecAuth.ok) return jsonResponse(delRecAuth);
      var delUnitCheck = verifyUnitAccess(delRecAuth.session, payload.unit);
      if (!delUnitCheck.ok) return jsonResponse(delUnitCheck);

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      var ssDelRec = SpreadsheetApp.getActiveSpreadsheet();
      var deletedRecCount = deleteRecordInSheets(ssDelRec, payload, delUnitCheck.unit);

      return jsonResponse({
        ok: true,
        deleted: deletedRecCount,
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'updatePansolStatus') {
      var psAuth = verifySession(payload.token, ['input', 'admin']);
      if (!psAuth.ok) return jsonResponse(psAuth);
      var psUnitCheck = verifyUnitAccess(psAuth.session, payload.unit);
      if (!psUnitCheck.ok) return jsonResponse(psUnitCheck);
      if (!isMenuAllowedForSession(psAuth.session, 'pansol')) {
        return jsonResponse({
          ok: false,
          error: 'Akses menu ditolak: akun Anda tidak memiliki izin pada menu Pansol.'
        });
      }

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      var ssPs = SpreadsheetApp.getActiveSpreadsheet();
      var psResult = updatePansolStatusInSheet(ssPs, payload, psAuth.session.username, psUnitCheck.unit);

      return jsonResponse({
        ok: psResult.updated > 0,
        updated: psResult.updated,
        error: psResult.updated > 0 ? undefined : 'Dokumen Pansol tidak ditemukan di Google Sheet.',
        timestamp: new Date().toISOString()
      });
    }

    if (action === 'getGithubConfig') {
      var ghCfgAuth = verifySession(payload.token, ['admin']);
      if (!ghCfgAuth.ok) return jsonResponse(ghCfgAuth);
      return jsonResponse(getGithubConfigAction());
    }

    if (action === 'saveGithubConfig') {
      var ghSaveAuth = verifySession(payload.token, ['admin']);
      if (!ghSaveAuth.ok) return jsonResponse(ghSaveAuth);

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      return jsonResponse(saveGithubConfigAction(payload));
    }

    if (action === 'listGithubFiles') {
      var ghListAuth = verifySession(payload.token, ['admin']);
      if (!ghListAuth.ok) return jsonResponse(ghListAuth);
      return jsonResponse(listGithubFilesAction(payload));
    }

    if (action === 'getGithubFile') {
      var ghReadAuth = verifySession(payload.token, ['admin']);
      if (!ghReadAuth.ok) return jsonResponse(ghReadAuth);
      return jsonResponse(getGithubFileAction(payload));
    }

    if (action === 'pushGithubCommit') {
      var ghPushAuth = verifySession(payload.token, ['admin']);
      if (!ghPushAuth.ok) return jsonResponse(ghPushAuth);

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      return jsonResponse(pushGithubCommitAction(payload, ghPushAuth.session.username));
    }

    if (action === 'saveCustomMenu') {
      var cmSaveAuth = verifySession(payload.token, ['admin']);
      if (!cmSaveAuth.ok) return jsonResponse(cmSaveAuth);
      var cmSaveUnitCheck = verifyUnitAccess(cmSaveAuth.session, payload.unit);
      if (!cmSaveUnitCheck.ok) return jsonResponse(cmSaveUnitCheck);

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      var ssCmSave = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse(saveCustomMenuAction(ssCmSave, payload, cmSaveUnitCheck.unit));
    }

    if (action === 'deleteCustomMenu') {
      var cmDelAuth = verifySession(payload.token, ['admin']);
      if (!cmDelAuth.ok) return jsonResponse(cmDelAuth);
      var cmDelUnitCheck = verifyUnitAccess(cmDelAuth.session, payload.unit);
      if (!cmDelUnitCheck.ok) return jsonResponse(cmDelUnitCheck);

      lock = LockService.getScriptLock();
      if (!lock.tryLock(15000)) {
        return jsonResponse({ ok: false, error: 'Server sedang sibuk. Coba beberapa detik lagi.' });
      }

      var ssCmDel = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse(deleteCustomMenuAction(ssCmDel, payload, cmDelUnitCheck.unit));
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

function getOrCreateBriefingFolder(rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty(tabs.briefingFolderProp);
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {
      // Folder lama tidak ditemukan, buat baru
    }
  }
  var existing = DriveApp.getFoldersByName(tabs.briefingFolderName);
  var folder = existing.hasNext()
    ? existing.next()
    : DriveApp.createFolder(tabs.briefingFolderName);
  props.setProperty(tabs.briefingFolderProp, folder.getId());
  return folder;
}

function saveBriefingPhoto(row, recordId, rawUnit) {
  if (!row || !row.fotoBase64) return '';
  var base64Data = String(row.fotoBase64);
  var mimeType = String(row.fotoMimeType || 'image/jpeg');
  var fileName = String(row.fotoFileName || ('briefing_' + recordId + '.jpg'));

  if (base64Data.indexOf('base64,') !== -1) {
    base64Data = base64Data.split('base64,')[1];
  }

  try {
    var folder = getOrCreateBriefingFolder(rawUnit);
    var bytes = Utilities.base64Decode(base64Data);
    var blob = Utilities.newBlob(bytes, mimeType, recordId + '_' + fileName);
    var file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return 'https://drive.google.com/file/d/' + file.getId() + '/view';
  } catch (driveErr) {
    Logger.log('Gagal simpan ke Drive, fallback ke data URL: ' + driveErr);
  }

  // Fallback aman jika Drive tidak dapat diakses (dibatasi <= 45.000 char batas sel)
  var fullDataUrl = 'data:' + mimeType + ';base64,' + base64Data;
  if (fullDataUrl.length <= 45000) {
    return fullDataUrl;
  }
  return '';
}

function getOrCreatePansolFolder(rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty(tabs.pansolFolderProp);
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {
      // Folder lama tidak ditemukan, buat baru
    }
  }
  var existing = DriveApp.getFoldersByName(tabs.pansolFolderName);
  var folder = existing.hasNext()
    ? existing.next()
    : DriveApp.createFolder(tabs.pansolFolderName);
  props.setProperty(tabs.pansolFolderProp, folder.getId());
  return folder;
}

function savePansolPdf(row, recordId, rawUnit) {
  if (!row || !row.pdfBase64) return '';
  var base64Data = String(row.pdfBase64);
  var mimeType = String(row.pdfMimeType || 'application/pdf');
  var fileName = String(row.pdfFileName || ('pansol_' + recordId + '.pdf'));

  if (base64Data.indexOf('base64,') !== -1) {
    base64Data = base64Data.split('base64,')[1];
  }

  var folder = getOrCreatePansolFolder(rawUnit);
  var bytes = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(bytes, mimeType, recordId + '_' + fileName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://drive.google.com/file/d/' + file.getId() + '/view';
}

function formatCellTime(val, ss, displayVal) {
  var disp = String(displayVal || '').trim();
  if (disp) {
    var dMatch = disp.match(/(?:^|[\sT])(\d{1,2})[:.](\d{2})(?::\d{2})?(?=$|[\s,]|WIB|WITA|WIT)/i);
    if (dMatch) {
      var dHh = parseInt(dMatch[1], 10);
      var dMm = parseInt(dMatch[2], 10);
      if (dHh >= 0 && dHh <= 23 && dMm >= 0 && dMm <= 59) {
        return (dHh < 10 ? '0' : '') + dHh + ':' + (dMm < 10 ? '0' : '') + dMm;
      }
    }
  }
  if (val instanceof Date && !isNaN(val.getTime())) {
    var tz = (ss && ss.getSpreadsheetTimeZone()) || Session.getScriptTimeZone() || 'Asia/Jakarta';
    return Utilities.formatDate(val, tz, 'HH:mm');
  }
  var raw = String(val || '').trim();
  if (!raw) return '00:00';
  var rMatch = raw.match(/(?:^|[\sT])(\d{1,2})[:.](\d{2})(?::\d{2})?/);
  if (rMatch) {
    var rHh = parseInt(rMatch[1], 10);
    var rMm = parseInt(rMatch[2], 10);
    if (rHh >= 0 && rHh <= 23 && rMm >= 0 && rMm <= 59) {
      return (rHh < 10 ? '0' : '') + rHh + ':' + (rMm < 10 ? '0' : '') + rMm;
    }
  }
  return raw.slice(0, 5);
}

function toPlainTextTime(val, fallback) {
  var clean = formatCellTime(val, null, val);
  if (!clean || (fallback && !String(val || '').trim())) {
    clean = fallback || '00:00';
  }
  return "'" + clean;
}

function sanitizeSheetCell(val) {
  var str = String(val === undefined || val === null ? '' : val);
  var trimmedStart = str.replace(/^ +/, '');
  if (!trimmedStart) return str;
  if (/^-?\d+(\.\d+)?$/.test(trimmedStart.trim())) {
    return str;
  }
  var firstChar = trimmedStart.charAt(0);
  if (
    firstChar === '=' ||
    firstChar === '+' ||
    firstChar === '-' ||
    firstChar === '@' ||
    firstChar === '\t' ||
    firstChar === '\r'
  ) {
    return "'" + str;
  }
  return str;
}

function appendRowsToSheets(ss, rows, actorUsername, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var mainSheet = ensureMainSheet(ss, tabs.unit);
  var otSheet = getOrCreateSheet(ss, tabs.overtime, HEADERS_OVERTIME);
  var brSheet = getOrCreateSheet(ss, tabs.briefing, HEADERS_BRIEFING);
  var isSheet = getOrCreateSheet(ss, tabs.issue, HEADERS_ISSUE);
  var paSheet = getOrCreateSheet(ss, tabs.pansol, HEADERS_PANSOL);
  var nowObj = new Date();
  var nowIso = nowObj.toISOString();
  var tz = ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone() || 'Asia/Jakarta';
  var serverJamUpload = Utilities.formatDate(nowObj, tz, 'HH:mm');
  var count = 0;

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i] || {};
    var tipe = String(r.tipe || '').toLowerCase().trim();
    var recId = String(r.id || Utilities.getUuid().slice(0, 12));

    if (tipe === 'overtime') {
      var safeOtNama = sanitizeSheetCell(String(r.nama || '').toUpperCase());
      var safeOtReasonCat = sanitizeSheetCell(r.reasonCategory || 'Lain Lain');
      var safeOtReasonDetail = sanitizeSheetCell(r.reasonDetail || '');
      otSheet.appendRow([
        recId,
        'overtime',
        r.tanggal || '',
        safeOtNama,
        String(r.shiftCode || 'REG').toUpperCase(),
        r.shiftTime || '',
        Number(r.durasi) || 0,
        safeOtReasonCat,
        safeOtReasonDetail,
        nowIso,
        actorUsername || ''
      ]);

      mainSheet.appendRow([
        'overtime',
        r.tanggal || '',
        safeOtNama,
        String(r.shiftCode || 'REG').toUpperCase(),
        r.shiftTime || '',
        Number(r.durasi) || 0,
        safeOtReasonCat,
        safeOtReasonDetail,
        recId
      ]);
      count++;
    } else if (tipe === 'briefing') {
      var fotoUrl = saveBriefingPhoto(r, recId, tabs.unit);
      var safeBrKat = sanitizeSheetCell(r.kategori || 'Lain Lain');
      var safeBrMateri = sanitizeSheetCell(r.materi || '');
      var safeBrPic = sanitizeSheetCell(String(r.pic || '').toUpperCase());
      brSheet.appendRow([
        recId,
        'briefing',
        r.tanggal || '',
        safeBrKat,
        safeBrMateri,
        safeBrPic,
        fotoUrl,
        nowIso,
        actorUsername || ''
      ]);

      mainSheet.appendRow([
        'briefing',
        r.tanggal || '',
        safeBrKat,
        safeBrMateri,
        safeBrPic,
        '',
        '',
        '',
        fotoUrl || recId
      ]);
      count++;
    } else if (tipe === 'issue' || tipe === 'gangguan') {
      var safeIsApp = sanitizeSheetCell(String(r.aplikasi || '').toUpperCase());
      var safeIsRoot = sanitizeSheetCell(r.rootCause || '');
      var plainJamMulai = toPlainTextTime(r.jamMulai, '00:00');
      isSheet.appendRow([
        recId,
        'issue',
        r.tanggal || '',
        safeIsApp,
        plainJamMulai,
        parseInt(r.downtime, 10) || 0,
        safeIsRoot,
        nowIso,
        actorUsername || ''
      ]);

      mainSheet.appendRow([
        'issue',
        r.tanggal || '',
        safeIsApp,
        plainJamMulai,
        parseInt(r.downtime, 10) || 0,
        '',
        '',
        safeIsRoot,
        recId
      ]);
      count++;
    } else if (tipe === 'pansol') {
      ensurePansolStatusHeaders(paSheet);
      var pdfUrl = savePansolPdf(r, recId, tabs.unit);
      var cleanJudul = sanitizeSheetCell(r.judul || '');
      paSheet.appendRow([
        recId,
        'pansol',
        r.tanggal || '',
        "'" + serverJamUpload,
        sanitizeSheetCell(String(r.creator || '').toUpperCase()),
        cleanJudul,
        sanitizeSheetCell(r.pdfFileName || 'dokumen.pdf'),
        pdfUrl,
        nowIso,
        actorUsername || '',
        'Aktif',
        '',
        ''
      ]);
      if (r.replacesPansolId) {
        updatePansolStatusInSheet(
          ss,
          {
            id: String(r.replacesPansolId),
            status: 'expired',
            replacedById: recId,
            replacedByJudul: String(r.judul || '')
          },
          actorUsername,
          tabs.unit
        );
      }
      count++;
    } else if (tipe === 'custom') {
      var customMenusList = loadCustomMenus(tabs.unit);
      var targetMenu = findCustomMenuById(customMenusList, r.menuId);
      if (targetMenu) {
        targetMenu = ensureCustomMenuSheet(ss, targetMenu);
        saveCustomMenusList(updateMenuInList(customMenusList, targetMenu), tabs.unit);
        var cSheet = ss.getSheetByName(targetMenu.sheetName);
        if (cSheet) {
          var maxCol = getCustomMenuMaxCol(targetMenu);
          var rowArr = [];
          for (var ci = 0; ci < maxCol; ci++) {
            rowArr.push('');
          }
          rowArr[0] = recId;
          rowArr[1] = 'custom:' + targetMenu.id;
          rowArr[2] = r.tanggal || '';
          rowArr[3] = nowIso;
          rowArr[4] = actorUsername || '';

          var valsObj = r.values || {};
          var filesObj = r.files || {};
          for (var fi = 0; fi < targetMenu.fields.length; fi++) {
            var fld = targetMenu.fields[fi];
            var cIdx = Number(fld.colIndex) || (6 + fi);
            while (rowArr.length < cIdx) {
              rowArr.push('');
            }
            if (fld.type === 'auto_time') {
              rowArr[cIdx - 1] = serverJamUpload;
            } else if ((fld.type === 'pdf' || fld.type === 'image') && filesObj[fld.key] && filesObj[fld.key].base64) {
              rowArr[cIdx - 1] = saveCustomFieldFile(filesObj[fld.key], targetMenu.id, recId, fld.key, fld.type, tabs.unit);
            } else if (fld.type === 'number' || fld.type === 'time') {
              rowArr[cIdx - 1] = valsObj[fld.key] !== undefined && valsObj[fld.key] !== null ? String(valsObj[fld.key]) : '';
            } else {
              rowArr[cIdx - 1] = sanitizeSheetCell(valsObj[fld.key] !== undefined && valsObj[fld.key] !== null ? String(valsObj[fld.key]) : '');
            }
          }
          cSheet.appendRow(rowArr);
          count++;
        }
      }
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

function formatCellTimestamp(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString();
  }
  return String(val || '').trim();
}

function deleteMatchingOvertimeRows(ss, target, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var targetId = String(target.id || '').trim();
  var targetNama = normalizeStr(target.nama);
  var targetShift = normalizeStr(target.shiftCode);
  var targetDurasi = Number(target.durasi || 0);
  var targetDate = String(target.tanggal || target.isoDate || '').trim();
  var targetReason = normalizeStr(target.reasonCategory);

  var deleted = 0;

  // 1. Hapus dari tab Overtime
  var otSheet = ss.getSheetByName(tabs.overtime);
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

  // 2. Hapus dari sheet ALL DATA unit terkait
  var mainSheet = ensureMainSheet(ss, tabs.unit);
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

function textPrefix(val, len) {
  return String(val || '').trim().slice(0, len || 80);
}

function updateRecordInSheets(ss, payload, actorUsername, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var tipe = String((payload && payload.tipe) || '').toLowerCase().trim();
  var targetId = String((payload && payload.id) || '').trim();
  var orig = (payload && payload.original) || {};
  var rec = (payload && payload.record) || {};
  var nowIso = new Date().toISOString();
  var updated = 0;

  if (tipe === 'overtime') {
    var otSheet = ss.getSheetByName(tabs.overtime);
    var recId = targetId || Utilities.getUuid().slice(0, 12);
    if (otSheet && otSheet.getLastRow() > 1) {
      var otVals = otSheet.getDataRange().getValues();
      for (var r = 1; r < otVals.length; r++) {
        var row = otVals[r];
        var rowId = String(row[0] || '').trim();
        var rowDate = formatCellDate(row[2]);
        var rowNama = normalizeStr(row[3]);
        var rowShift = normalizeStr(row[4]);
        var rowDurasi = Number(row[6] || 0);

        var matchById = targetId && rowId && rowId === targetId;
        var matchComp =
          normalizeStr(orig.nama) &&
          rowNama === normalizeStr(orig.nama) &&
          (!orig.tanggal || rowDate === String(orig.tanggal).trim()) &&
          (!orig.shiftCode || rowShift === normalizeStr(orig.shiftCode)) &&
          Math.abs(rowDurasi - Number(orig.durasi || 0)) < 0.01;

        if (matchById || matchComp) {
          recId = rowId || recId;
          otSheet.getRange(r + 1, 1, 1, 11).setValues([[
            recId,
            'overtime',
            rec.tanggal || '',
            sanitizeSheetCell(String(rec.nama || '').toUpperCase()),
            String(rec.shiftCode || 'REG').toUpperCase(),
            rec.shiftTime || '',
            Number(rec.durasi) || 0,
            sanitizeSheetCell(rec.reasonCategory || 'Lain Lain'),
            sanitizeSheetCell(rec.reasonDetail || ''),
            row[9] || nowIso,
            actorUsername || row[10] || ''
          ]]);
          updated++;
          break;
        }
      }
    }

    var mainOtSheet = ensureMainSheet(ss, tabs.unit);
    if (mainOtSheet && mainOtSheet.getLastRow() > 1) {
      var mOtVals = mainOtSheet.getDataRange().getValues();
      for (var m = 1; m < mOtVals.length; m++) {
        var mRow = mOtVals[m];
        var mTipe = String(mRow[0] || '').trim().toLowerCase();
        if (mTipe !== 'overtime' && mTipe !== 'ot' && mTipe !== 'lembur') continue;

        var mDate = formatCellDate(mRow[1]);
        var mNama = normalizeStr(mRow[2]);
        var mShift = normalizeStr(mRow[3]);
        var mDurasi = Number(mRow[5] || 0);
        var mId = String(mRow[8] || '').trim();

        var mMatchId = targetId && mId && mId === targetId;
        var mMatchComp =
          normalizeStr(orig.nama) &&
          mNama === normalizeStr(orig.nama) &&
          (!orig.tanggal || mDate === String(orig.tanggal).trim()) &&
          (!orig.shiftCode || mShift === normalizeStr(orig.shiftCode)) &&
          Math.abs(mDurasi - Number(orig.durasi || 0)) < 0.01;

        if (mMatchId || mMatchComp) {
          mainOtSheet.getRange(m + 1, 1, 1, 9).setValues([[
            'overtime',
            rec.tanggal || '',
            sanitizeSheetCell(String(rec.nama || '').toUpperCase()),
            String(rec.shiftCode || 'REG').toUpperCase(),
            rec.shiftTime || '',
            Number(rec.durasi) || 0,
            sanitizeSheetCell(rec.reasonCategory || 'Lain Lain'),
            sanitizeSheetCell(rec.reasonDetail || ''),
            recId
          ]]);
          updated++;
          break;
        }
      }
    }
    return { updated: updated };
  }

  if (tipe === 'briefing') {
    var brSheet = ss.getSheetByName(tabs.briefing);
    var brRecId = targetId || Utilities.getUuid().slice(0, 12);
    var finalFotoUrl = '';
    if (rec.fotoBase64) {
      finalFotoUrl = saveBriefingPhoto(rec, brRecId, tabs.unit);
    } else if (rec.clearPhoto) {
      finalFotoUrl = '';
    } else {
      finalFotoUrl = String(rec.fotoUrl || '');
    }

    if (brSheet && brSheet.getLastRow() > 1) {
      var brVals = brSheet.getDataRange().getValues();
      for (var b = 1; b < brVals.length; b++) {
        var bRow = brVals[b];
        var bId = String(bRow[0] || '').trim();
        var bDate = formatCellDate(bRow[2]);
        var bKat = normalizeStr(bRow[3]);
        var bMat = textPrefix(bRow[4], 60);
        var bPic = normalizeStr(bRow[5]);

        var bMatchId = targetId && bId && bId === targetId;
        var bMatchComp =
          (!orig.tanggal || bDate === String(orig.tanggal).trim()) &&
          (!orig.kategori || bKat === normalizeStr(orig.kategori)) &&
          (!orig.pic || bPic === normalizeStr(orig.pic)) &&
          (!orig.materi || bMat === textPrefix(orig.materi, 60));

        if (bMatchId || bMatchComp) {
          brRecId = bId || brRecId;
          if (!rec.fotoBase64 && !rec.clearPhoto && !finalFotoUrl) {
            finalFotoUrl = String(bRow[6] || '');
          }
          brSheet.getRange(b + 1, 1, 1, 9).setValues([[
            brRecId,
            'briefing',
            rec.tanggal || '',
            sanitizeSheetCell(rec.kategori || 'Lain Lain'),
            sanitizeSheetCell(rec.materi || ''),
            sanitizeSheetCell(String(rec.pic || '').toUpperCase()),
            finalFotoUrl,
            bRow[7] || nowIso,
            actorUsername || bRow[8] || ''
          ]]);
          updated++;
          break;
        }
      }
    }

    var mainBrSheet = ensureMainSheet(ss, tabs.unit);
    if (mainBrSheet && mainBrSheet.getLastRow() > 1) {
      var mBrVals = mainBrSheet.getDataRange().getValues();
      for (var mb = 1; mb < mBrVals.length; mb++) {
        var mbRow = mBrVals[mb];
        var mbTipe = String(mbRow[0] || '').trim().toLowerCase();
        if (mbTipe !== 'briefing' && mbTipe !== 'brief') continue;

        var mbDate = formatCellDate(mbRow[1]);
        var mbKat = normalizeStr(mbRow[2]);
        var mbMat = textPrefix(mbRow[3], 60);
        var mbPic = normalizeStr(mbRow[4]);
        var mbId = String(mbRow[8] || '').trim();

        var mbMatchId = targetId && mbId && mbId === targetId;
        var mbMatchComp =
          (!orig.tanggal || mbDate === String(orig.tanggal).trim()) &&
          (!orig.kategori || mbKat === normalizeStr(orig.kategori)) &&
          (!orig.pic || mbPic === normalizeStr(orig.pic)) &&
          (!orig.materi || mbMat === textPrefix(orig.materi, 60));

        if (mbMatchId || mbMatchComp) {
          mainBrSheet.getRange(mb + 1, 1, 1, 9).setValues([[
            'briefing',
            rec.tanggal || '',
            sanitizeSheetCell(rec.kategori || 'Lain Lain'),
            sanitizeSheetCell(rec.materi || ''),
            sanitizeSheetCell(String(rec.pic || '').toUpperCase()),
            '',
            '',
            '',
            finalFotoUrl || brRecId
          ]]);
          updated++;
          break;
        }
      }
    }
    return { updated: updated };
  }

  if (tipe === 'issue' || tipe === 'gangguan') {
    var isSheet = ss.getSheetByName(tabs.issue);
    var isRecId = targetId || Utilities.getUuid().slice(0, 12);
    if (isSheet && isSheet.getLastRow() > 1) {
      var isVals = isSheet.getDataRange().getValues();
      for (var k = 1; k < isVals.length; k++) {
        var gRow = isVals[k];
        var gId = String(gRow[0] || '').trim();
        var gDate = formatCellDate(gRow[2]);
        var gApp = normalizeStr(gRow[3]);
        var gDt = parseInt(gRow[5], 10) || 0;

        var gMatchId = targetId && gId && gId === targetId;
        var gMatchComp =
          (!orig.tanggal || gDate === String(orig.tanggal).trim()) &&
          (!orig.aplikasi || gApp === normalizeStr(orig.aplikasi)) &&
          Math.abs(gDt - (parseInt(orig.downtime, 10) || 0)) === 0;

        if (gMatchId || gMatchComp) {
          isRecId = gId || isRecId;
          isSheet.getRange(k + 1, 1, 1, 9).setValues([[
            isRecId,
            'issue',
            rec.tanggal || '',
            sanitizeSheetCell(String(rec.aplikasi || '').toUpperCase()),
            toPlainTextTime(rec.jamMulai, '00:00'),
            parseInt(rec.downtime, 10) || 0,
            sanitizeSheetCell(rec.rootCause || ''),
            gRow[7] || nowIso,
            actorUsername || gRow[8] || ''
          ]]);
          updated++;
          break;
        }
      }
    }

    var mainIsSheet = ensureMainSheet(ss, tabs.unit);
    if (mainIsSheet && mainIsSheet.getLastRow() > 1) {
      var mIsVals = mainIsSheet.getDataRange().getValues();
      for (var mi = 1; mi < mIsVals.length; mi++) {
        var miRow = mIsVals[mi];
        var miTipe = String(miRow[0] || '').trim().toLowerCase();
        if (miTipe !== 'issue' && miTipe !== 'gangguan' && miTipe !== 'downtime') continue;

        var miDate = formatCellDate(miRow[1]);
        var miApp = normalizeStr(miRow[2]);
        var miDt = parseInt(miRow[4], 10) || 0;
        var miId = String(miRow[8] || '').trim();

        var miMatchId = targetId && miId && miId === targetId;
        var miMatchComp =
          (!orig.tanggal || miDate === String(orig.tanggal).trim()) &&
          (!orig.aplikasi || miApp === normalizeStr(orig.aplikasi)) &&
          Math.abs(miDt - (parseInt(orig.downtime, 10) || 0)) === 0;

        if (miMatchId || miMatchComp) {
          mainIsSheet.getRange(mi + 1, 1, 1, 9).setValues([[
            'issue',
            rec.tanggal || '',
            sanitizeSheetCell(String(rec.aplikasi || '').toUpperCase()),
            toPlainTextTime(rec.jamMulai, '00:00'),
            parseInt(rec.downtime, 10) || 0,
            '',
            '',
            sanitizeSheetCell(rec.rootCause || ''),
            isRecId
          ]]);
          updated++;
          break;
        }
      }
    }
    return { updated: updated };
  }

  if (tipe === 'pansol') {
    var paSheet = ss.getSheetByName(tabs.pansol);
    var paRecId = targetId || Utilities.getUuid().slice(0, 12);
    if (paSheet && paSheet.getLastRow() > 1) {
      ensurePansolStatusHeaders(paSheet);
      var paVals = paSheet.getDataRange().getValues();
      for (var p = 1; p < paVals.length; p++) {
        var pRow = paVals[p];
        var pId = String(pRow[0] || '').trim();
        var pDate = formatCellDate(pRow[2]);
        var pCreator = normalizeStr(pRow[4]);
        var pJudul = textPrefix(pRow[5], 80);

        var pMatchId = targetId && pId && pId === targetId;
        var pMatchComp =
          (!orig.tanggal || pDate === String(orig.tanggal).trim()) &&
          (!orig.creator || pCreator === normalizeStr(orig.creator)) &&
          (!orig.judul || pJudul === textPrefix(orig.judul, 80));

        if (pMatchId || pMatchComp) {
          paRecId = pId || paRecId;
          var lockedJam = "'" + formatCellTime(pRow[3], ss);
          var nextPdfUrl = rec.pdfBase64
            ? savePansolPdf(rec, paRecId, tabs.unit)
            : String(rec.pdfUrl || pRow[7] || '');
          var nextFileName = String(rec.pdfFileName || pRow[6] || 'dokumen.pdf');
          var nextStatusNorm =
            String(rec.status || '').trim().toLowerCase() === 'expired'
              ? 'Expired'
              : rec.status === 'active'
              ? 'Aktif'
              : (String(pRow[10] || '').trim().toLowerCase() === 'expired' ? 'Expired' : 'Aktif');
          var nextReplacedById =
            nextStatusNorm === 'Expired'
              ? String(rec.replacedById !== undefined ? rec.replacedById : (pRow[11] || '')).trim()
              : '';
          var nextReplacedByJudul =
            nextStatusNorm === 'Expired'
              ? sanitizeSheetCell(String(rec.replacedByJudul !== undefined ? rec.replacedByJudul : (pRow[12] || '')).trim())
              : '';

          paSheet.getRange(p + 1, 1, 1, 13).setValues([[
            paRecId,
            'pansol',
            rec.tanggal || '',
            lockedJam,
            sanitizeSheetCell(String(rec.creator || '').toUpperCase()),
            sanitizeSheetCell(rec.judul || ''),
            sanitizeSheetCell(nextFileName),
            nextPdfUrl,
            pRow[8] || nowIso,
            actorUsername || pRow[9] || '',
            nextStatusNorm,
            nextReplacedById,
            nextReplacedByJudul
          ]]);
          updated++;
          break;
        }
      }
    }
    return { updated: updated };
  }

  if (tipe === 'custom') {
    var cmMenus = loadCustomMenus(tabs.unit);
    var cmMenu = findCustomMenuById(cmMenus, payload.menuId || orig.menuId);
    if (!cmMenu) return { updated: 0 };
    var cmSheet = ss.getSheetByName(cmMenu.sheetName);
    if (!cmSheet || cmSheet.getLastRow() <= 1) return { updated: 0 };

    var cmVals = cmSheet.getDataRange().getValues();
    var cmMaxCol = Math.max(getCustomMenuMaxCol(cmMenu), cmVals[0] ? cmVals[0].length : 5);
    var cmRecVals = rec.values || {};
    var cmRecFiles = rec.files || {};

    for (var cr = 1; cr < cmVals.length; cr++) {
      var cRow = cmVals[cr];
      var cId = String(cRow[0] || '').trim();
      if (targetId && cId && cId === targetId) {
        var nextRow = [];
        for (var cCol = 0; cCol < cmMaxCol; cCol++) {
          nextRow.push(cRow[cCol] !== undefined ? cRow[cCol] : '');
        }
        nextRow[0] = cId;
        nextRow[1] = 'custom:' + cmMenu.id;
        nextRow[2] = rec.tanggal || formatCellDate(cRow[2]);
        nextRow[3] = cRow[3] || nowIso;
        nextRow[4] = actorUsername || cRow[4] || '';

        for (var cf = 0; cf < cmMenu.fields.length; cf++) {
          var cfDef = cmMenu.fields[cf];
          var cfIdx = Number(cfDef.colIndex) || (6 + cf);
          while (nextRow.length < cfIdx) {
            nextRow.push('');
          }
          if (cfDef.type === 'auto_time') {
            nextRow[cfIdx - 1] = formatCellTime(cRow[cfIdx - 1], ss);
          } else if ((cfDef.type === 'pdf' || cfDef.type === 'image') && cmRecFiles[cfDef.key] && cmRecFiles[cfDef.key].base64) {
            nextRow[cfIdx - 1] = saveCustomFieldFile(cmRecFiles[cfDef.key], cmMenu.id, cId, cfDef.key, cfDef.type, tabs.unit);
          } else if (cmRecVals[cfDef.key] !== undefined) {
            if (cfDef.type === 'number' || cfDef.type === 'time') {
              nextRow[cfIdx - 1] = String(cmRecVals[cfDef.key]);
            } else {
              nextRow[cfIdx - 1] = sanitizeSheetCell(String(cmRecVals[cfDef.key]));
            }
          }
        }
        cmSheet.getRange(cr + 1, 1, 1, nextRow.length).setValues([nextRow]);
        updated++;
        break;
      }
    }
    return { updated: updated };
  }

  return { updated: 0 };
}

function deleteMatchingBriefingRows(ss, target, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var targetId = String(target.id || '').trim();
  var targetDate = String(target.tanggal || target.isoDate || '').trim();
  var targetKat = normalizeStr(target.kategori);
  var targetPic = normalizeStr(target.pic);
  var targetMat = textPrefix(target.materi, 60);
  var deleted = 0;

  var brSheet = ss.getSheetByName(tabs.briefing);
  if (brSheet && brSheet.getLastRow() > 1) {
    var brVals = brSheet.getDataRange().getValues();
    for (var r = brVals.length - 1; r >= 1; r--) {
      var row = brVals[r];
      var rowId = String(row[0] || '').trim();
      var rowDate = formatCellDate(row[2]);
      var rowKat = normalizeStr(row[3]);
      var rowMat = textPrefix(row[4], 60);
      var rowPic = normalizeStr(row[5]);

      var matchId = targetId && rowId && rowId === targetId;
      var matchComp =
        (!targetDate || rowDate === targetDate) &&
        (!targetKat || rowKat === targetKat) &&
        (!targetPic || rowPic === targetPic) &&
        (!targetMat || rowMat === targetMat);

      if (matchId || matchComp) {
        brSheet.deleteRow(r + 1);
        deleted++;
      }
    }
  }

  var mainSheet = ensureMainSheet(ss, tabs.unit);
  if (mainSheet && mainSheet.getLastRow() > 1) {
    var mVals = mainSheet.getDataRange().getValues();
    for (var m = mVals.length - 1; m >= 1; m--) {
      var mRow = mVals[m];
      var tipe = String(mRow[0] || '').trim().toLowerCase();
      if (tipe !== 'briefing' && tipe !== 'brief') continue;

      var mDate = formatCellDate(mRow[1]);
      var mKat = normalizeStr(mRow[2]);
      var mMat = textPrefix(mRow[3], 60);
      var mPic = normalizeStr(mRow[4]);
      var mId = String(mRow[8] || '').trim();

      var mMatchId = targetId && mId && mId === targetId;
      var mMatchComp =
        (!targetDate || mDate === targetDate) &&
        (!targetKat || mKat === targetKat) &&
        (!targetPic || mPic === targetPic) &&
        (!targetMat || mMat === targetMat);

      if (mMatchId || mMatchComp) {
        mainSheet.deleteRow(m + 1);
        deleted++;
      }
    }
  }

  return deleted;
}

function deleteMatchingIssueRows(ss, target, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var targetId = String(target.id || '').trim();
  var targetDate = String(target.tanggal || target.isoDate || '').trim();
  var targetApp = normalizeStr(target.aplikasi);
  var targetDt = parseInt(target.downtime, 10) || 0;
  var targetRoot = textPrefix(target.rootCause, 60);
  var deleted = 0;

  var isSheet = ss.getSheetByName(tabs.issue);
  if (isSheet && isSheet.getLastRow() > 1) {
    var isVals = isSheet.getDataRange().getValues();
    for (var r = isVals.length - 1; r >= 1; r--) {
      var row = isVals[r];
      var rowId = String(row[0] || '').trim();
      var rowDate = formatCellDate(row[2]);
      var rowApp = normalizeStr(row[3]);
      var rowDt = parseInt(row[5], 10) || 0;
      var rowRoot = textPrefix(row[6], 60);

      var matchId = targetId && rowId && rowId === targetId;
      var matchComp =
        (!targetDate || rowDate === targetDate) &&
        (!targetApp || rowApp === targetApp) &&
        rowDt === targetDt &&
        (!targetRoot || rowRoot === targetRoot);

      if (matchId || matchComp) {
        isSheet.deleteRow(r + 1);
        deleted++;
      }
    }
  }

  var mainSheet = ensureMainSheet(ss, tabs.unit);
  if (mainSheet && mainSheet.getLastRow() > 1) {
    var mVals = mainSheet.getDataRange().getValues();
    for (var m = mVals.length - 1; m >= 1; m--) {
      var mRow = mVals[m];
      var tipe = String(mRow[0] || '').trim().toLowerCase();
      if (tipe !== 'issue' && tipe !== 'gangguan' && tipe !== 'downtime') continue;

      var mDate = formatCellDate(mRow[1]);
      var mApp = normalizeStr(mRow[2]);
      var mDt = parseInt(mRow[4], 10) || 0;
      var mRoot = textPrefix(mRow[7], 60);
      var mId = String(mRow[8] || '').trim();

      var mMatchId = targetId && mId && mId === targetId;
      var mMatchComp =
        (!targetDate || mDate === targetDate) &&
        (!targetApp || mApp === targetApp) &&
        mDt === targetDt &&
        (!targetRoot || mRoot === targetRoot);

      if (mMatchId || mMatchComp) {
        mainSheet.deleteRow(m + 1);
        deleted++;
      }
    }
  }

  return deleted;
}

function deleteMatchingPansolRows(ss, target, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var targetId = String(target.id || '').trim();
  var targetDate = String(target.tanggal || target.isoDate || '').trim();
  var targetCreator = normalizeStr(target.creator);
  var targetJudul = textPrefix(target.judul, 80);
  var deleted = 0;

  var paSheet = ss.getSheetByName(tabs.pansol);
  if (paSheet && paSheet.getLastRow() > 1) {
    var paVals = paSheet.getDataRange().getValues();
    for (var r = paVals.length - 1; r >= 1; r--) {
      var row = paVals[r];
      var rowId = String(row[0] || '').trim();
      var rowDate = formatCellDate(row[2]);
      var rowCreator = normalizeStr(row[4]);
      var rowJudul = textPrefix(row[5], 80);

      var matchId = targetId && rowId && rowId === targetId;
      var matchComp =
        (!targetDate || rowDate === targetDate) &&
        (!targetCreator || rowCreator === targetCreator) &&
        (!targetJudul || rowJudul === targetJudul);

      if (matchId || matchComp) {
        paSheet.deleteRow(r + 1);
        deleted++;
      }
    }
  }
  return deleted;
}

function deleteRecordInSheets(ss, payload, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var tipe = String((payload && payload.tipe) || '').toLowerCase().trim();
  var target = (payload && payload.target) || {};
  if (tipe === 'overtime') {
    return deleteMatchingOvertimeRows(ss, target, tabs.unit);
  }
  if (tipe === 'briefing') {
    return deleteMatchingBriefingRows(ss, target, tabs.unit);
  }
  if (tipe === 'issue' || tipe === 'gangguan') {
    return deleteMatchingIssueRows(ss, target, tabs.unit);
  }
  if (tipe === 'pansol') {
    return deleteMatchingPansolRows(ss, target, tabs.unit);
  }
  if (tipe === 'custom') {
    return deleteMatchingCustomRows(ss, payload.menuId || target.menuId, target, tabs.unit);
  }
  return 0;
}

function readAllDashboardData(ss, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var overtime = [];
  var briefing = [];
  var issues = [];
  var pansol = [];

  var otSheet = ss.getSheetByName(tabs.overtime);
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
        reasonDetail: String(r[8] || ''),
        createdAt: formatCellTimestamp(r[9])
      });
    }
  }

  var brSheet = ss.getSheetByName(tabs.briefing);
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
        fotoUrl: String(b[6] || ''),
        createdAt: formatCellTimestamp(b[7])
      });
    }
  }

  var isSheet = ss.getSheetByName(tabs.issue);
  if (isSheet && isSheet.getLastRow() > 1) {
    var isRange = isSheet.getDataRange();
    var isRows = isRange.getValues();
    var isDisp = isRange.getDisplayValues();
    for (var k = 1; k < isRows.length; k++) {
      var g = isRows[k];
      if (!g[2] && !g[3]) continue;
      issues.push({
        id: String(g[0] || ('is-' + k)),
        tanggal: formatCellDate(g[2]),
        aplikasi: String(g[3] || '').toUpperCase(),
        jamMulai: formatCellTime(g[4], ss, isDisp[k] ? isDisp[k][4] : ''),
        downtime: parseInt(g[5], 10) || 0,
        rootCause: String(g[6] || ''),
        createdAt: formatCellTimestamp(g[7])
      });
    }
  }

  var paSheet = ss.getSheetByName(tabs.pansol);
  if (paSheet && paSheet.getLastRow() > 1) {
    var paRange = paSheet.getDataRange();
    var paRows = paRange.getValues();
    var paDisp = paRange.getDisplayValues();
    for (var p = 1; p < paRows.length; p++) {
      var pr = paRows[p];
      if (!pr[2] && !pr[5]) continue;
      var rawStatus = String(pr[10] || '').trim().toLowerCase();
      pansol.push({
        id: String(pr[0] || ('pa-' + p)),
        tanggal: formatCellDate(pr[2]),
        jamUpload: formatCellTime(pr[3], ss, paDisp[p] ? paDisp[p][3] : ''),
        creator: String(pr[4] || '').toUpperCase(),
        judul: String(pr[5] || ''),
        pdfFileName: String(pr[6] || 'dokumen.pdf'),
        pdfUrl: String(pr[7] || ''),
        status: rawStatus === 'expired' ? 'expired' : 'active',
        replacedById: String(pr[11] || '').trim(),
        replacedByJudul: String(pr[12] || '').trim(),
        createdAt: formatCellTimestamp(pr[8])
      });
    }
  }

  // Fallback jika data CHO Fixed hanya ada di sheet ALL DATA (sheets[0])
  if (tabs.unit === 'fixed' && overtime.length === 0 && briefing.length === 0 && issues.length === 0) {
    var mainSheet = ss.getSheets()[0];
    if (mainSheet && mainSheet.getLastRow() > 1) {
      var mRange = mainSheet.getDataRange();
      var mRows = mRange.getValues();
      var mDisp = mRange.getDisplayValues();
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
            jamMulai: formatCellTime(mr[3], ss, mDisp[m] ? mDisp[m][3] : ''),
            downtime: parseInt(mr[4], 10) || 0,
            rootCause: String(mr[7] || '')
          });
        }
      }
    }
  }

  var customMenus = loadCustomMenus(tabs.unit);
  var customRecords = {};
  for (var cm = 0; cm < customMenus.length; cm++) {
    var menuDef = customMenus[cm];
    var listForMenu = [];
    var cSheet = ss.getSheetByName(menuDef.sheetName);
    if (cSheet && cSheet.getLastRow() > 1) {
      var cRange = cSheet.getDataRange();
      var cRows = cRange.getValues();
      var cDisp = cRange.getDisplayValues();
      for (var cr = 1; cr < cRows.length; cr++) {
        var row = cRows[cr];
        if (!row[0] && !row[2]) continue;
        var valMap = {};
        for (var fi = 0; fi < (menuDef.fields || []).length; fi++) {
          var fld = menuDef.fields[fi];
          var cIdx = Number(fld.colIndex) || (6 + fi);
          var rawCell = cIdx - 1 < row.length ? row[cIdx - 1] : '';
          var dispCell = cDisp[cr] && cIdx - 1 < cDisp[cr].length ? cDisp[cr][cIdx - 1] : '';
          if (fld.type === 'time' || fld.type === 'auto_time') {
            valMap[fld.key] = (rawCell || dispCell) ? formatCellTime(rawCell, ss, dispCell) : '';
          } else {
            valMap[fld.key] = rawCell !== undefined && rawCell !== null ? String(rawCell) : '';
          }
        }
        listForMenu.push({
          id: String(row[0] || ('cm-' + menuDef.id + '-' + cr)),
          menuId: menuDef.id,
          tanggal: formatCellDate(row[2]),
          values: valMap,
          createdAt: row[3] ? String(row[3]) : '',
          createdBy: row[4] ? String(row[4]) : ''
        });
      }
    }
    customRecords[menuDef.id] = listForMenu;
  }

  return {
    overtime: overtime,
    briefing: briefing,
    issues: issues,
    pansol: pansol,
    customMenus: customMenus,
    customRecords: customRecords
  };
}

/**
 * Jalankan SEKALI di Apps Script Editor untuk menyetujui izin akses UrlFetchApp (GitHub REST API).
 */
function authorizeExternalAccess() {
  var res = UrlFetchApp.fetch('https://api.github.com/zen', { muteHttpExceptions: true });
  Logger.log('Otorisasi akses eksternal OK (HTTP ' + res.getResponseCode() + '): ' + res.getContentText());
}

function getGithubSettings(props) {
  return {
    owner: String(props.getProperty('GITHUB_OWNER') || 'gaskeunnn48-ops').trim(),
    repo: String(props.getProperty('GITHUB_REPO') || 'BOLACHO').trim(),
    branch: String(props.getProperty('GITHUB_BRANCH') || 'main').trim(),
    token: String(props.getProperty('GITHUB_TOKEN') || '').trim()
  };
}

function sanitizeRepoPath(rawPath) {
  var cleaned = String(rawPath || '').trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!cleaned || cleaned.length > 260) return '';
  if (cleaned.indexOf('..') !== -1 || cleaned.indexOf('.git/') === 0 || cleaned === '.git') return '';
  if (/[\r\n\0]/.test(cleaned)) return '';
  return cleaned;
}

function sanitizeBranchName(rawName) {
  var cleaned = String(rawName || '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._/-]/g, '')
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned || cleaned.indexOf('..') !== -1) return '';
  return cleaned;
}

function encodeRepoPath(path) {
  var parts = String(path || '').split('/');
  var encoded = [];
  for (var i = 0; i < parts.length; i++) {
    encoded.push(encodeURIComponent(parts[i]));
  }
  return encoded.join('/');
}

function encodeUtf8ToBase64(text) {
  var bytes = Utilities.newBlob(String(text || ''), 'text/plain; charset=UTF-8').getBytes();
  return Utilities.base64Encode(bytes);
}

function decodeBase64ToUtf8(b64) {
  var cleaned = String(b64 || '').replace(/\s+/g, '');
  var bytes = Utilities.base64Decode(cleaned);
  return Utilities.newBlob(bytes).getDataAsString('UTF-8');
}

function isLikelyTextFile(path, rawText) {
  var lower = String(path || '').toLowerCase();
  if (/\.(png|jpe?g|gif|webp|ico|pdf|zip|woff2?|ttf|eot|mp4|mp3)$/i.test(lower)) {
    return false;
  }
  if (rawText.indexOf('\u0000') !== -1) return false;
  return true;
}

function githubApiRequest(method, endpoint, token, bodyObj) {
  var headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'BOLA-CHO-AppsScript'
  };
  if (token) {
    headers.Authorization = 'Bearer ' + token;
  }

  var options = {
    method: method,
    headers: headers,
    muteHttpExceptions: true
  };
  if (bodyObj !== undefined && bodyObj !== null) {
    options.contentType = 'application/json';
    options.payload = JSON.stringify(bodyObj);
  }

  var res = UrlFetchApp.fetch('https://api.github.com' + endpoint, options);
  var status = res.getResponseCode();
  var text = res.getContentText();
  var data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch (err) {
    data = { message: text };
  }

  return {
    ok: status >= 200 && status < 300,
    status: status,
    data: data,
    error: data && data.message ? String(data.message) : 'GitHub HTTP ' + status
  };
}

function getGithubConfigAction() {
  var props = PropertiesService.getScriptProperties();
  var cfg = getGithubSettings(props);
  return {
    ok: true,
    config: {
      owner: cfg.owner,
      repo: cfg.repo,
      branch: cfg.branch,
      hasToken: Boolean(cfg.token)
    }
  };
}

function saveGithubConfigAction(payload) {
  var props = PropertiesService.getScriptProperties();
  var current = getGithubSettings(props);
  var owner = String((payload && payload.owner) || current.owner).trim();
  var repo = String((payload && payload.repo) || current.repo).trim();
  var branch = sanitizeBranchName((payload && payload.branch) || current.branch) || 'main';
  var newToken = String((payload && payload.githubToken) || '').trim();
  var clearToken = Boolean(payload && payload.clearToken);

  if (!owner || !repo) {
    return { ok: false, error: 'Owner dan nama repository GitHub wajib diisi.' };
  }

  var finalToken = clearToken ? '' : (newToken || current.token);
  if (finalToken) {
    var verifyRes = githubApiRequest(
      'GET',
      '/repos/' + encodeURIComponent(owner) + '/' + encodeURIComponent(repo),
      finalToken
    );
    if (!verifyRes.ok) {
      return {
        ok: false,
        error: 'Gagal mengakses repo GitHub: ' + verifyRes.error + ' (HTTP ' + verifyRes.status + ')'
      };
    }
  }

  props.setProperty('GITHUB_OWNER', owner);
  props.setProperty('GITHUB_REPO', repo);
  props.setProperty('GITHUB_BRANCH', branch);
  if (clearToken) {
    props.deleteProperty('GITHUB_TOKEN');
  } else if (newToken) {
    props.setProperty('GITHUB_TOKEN', newToken);
  }

  return {
    ok: true,
    config: {
      owner: owner,
      repo: repo,
      branch: branch,
      hasToken: Boolean(finalToken)
    }
  };
}

function listGithubFilesAction(payload) {
  var props = PropertiesService.getScriptProperties();
  var cfg = getGithubSettings(props);
  if (!cfg.token) {
    return {
      ok: false,
      error: 'GitHub Token belum dikonfigurasi. Buka Pengaturan GitHub terlebih dahulu.'
    };
  }

  var branch = sanitizeBranchName((payload && payload.branch) || cfg.branch) || cfg.branch;
  var base = '/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo);

  var treeRes = githubApiRequest(
    'GET',
    base + '/git/trees/' + encodeURIComponent(branch) + '?recursive=1',
    cfg.token
  );
  if (!treeRes.ok) {
    return {
      ok: false,
      error: 'Gagal memuat daftar file GitHub: ' + treeRes.error
    };
  }

  var rawTree = Array.isArray(treeRes.data && treeRes.data.tree) ? treeRes.data.tree : [];
  var files = [];
  for (var i = 0; i < rawTree.length; i++) {
    var item = rawTree[i];
    if (item && item.type === 'blob') {
      files.push({
        path: item.path,
        sha: item.sha,
        size: Number(item.size) || 0
      });
    }
  }

  var commitsRes = githubApiRequest(
    'GET',
    base + '/commits?sha=' + encodeURIComponent(branch) + '&per_page=5',
    cfg.token
  );
  var commits = [];
  if (commitsRes.ok && Array.isArray(commitsRes.data)) {
    for (var c = 0; c < commitsRes.data.length; c++) {
      var cm = commitsRes.data[c];
      commits.push({
        sha: String(cm.sha || '').slice(0, 7),
        message: String((cm.commit && cm.commit.message) || '').split('\n')[0],
        author: String((cm.commit && cm.commit.author && cm.commit.author.name) || ''),
        date: String((cm.commit && cm.commit.author && cm.commit.author.date) || ''),
        url: String(cm.html_url || '')
      });
    }
  }

  return {
    ok: true,
    branch: branch,
    files: files,
    commits: commits
  };
}

function getGithubFileAction(payload) {
  var props = PropertiesService.getScriptProperties();
  var cfg = getGithubSettings(props);
  if (!cfg.token) {
    return { ok: false, error: 'GitHub Token belum dikonfigurasi.' };
  }

  var path = sanitizeRepoPath(payload && payload.path);
  if (!path) {
    return { ok: false, error: 'Path file tidak valid.' };
  }

  var branch = sanitizeBranchName((payload && payload.branch) || cfg.branch) || cfg.branch;
  var base = '/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo);
  var res = githubApiRequest(
    'GET',
    base + '/contents/' + encodeRepoPath(path) + '?ref=' + encodeURIComponent(branch),
    cfg.token
  );

  if (!res.ok) {
    return { ok: false, error: 'Gagal membaca file: ' + res.error };
  }

  var rawB64 = String((res.data && res.data.content) || '');
  var decoded = rawB64 ? decodeBase64ToUtf8(rawB64) : '';
  var textSafe = isLikelyTextFile(path, decoded);

  return {
    ok: true,
    path: String(res.data.path || path),
    sha: String(res.data.sha || ''),
    size: Number(res.data.size) || 0,
    content: textSafe ? decoded : '',
    isBinary: !textSafe,
    htmlUrl: String(res.data.html_url || '')
  };
}

function pushGithubCommitAction(payload, actorUsername) {
  var props = PropertiesService.getScriptProperties();
  var cfg = getGithubSettings(props);
  if (!cfg.token) {
    return { ok: false, error: 'GitHub Token belum dikonfigurasi.' };
  }

  var path = sanitizeRepoPath(payload && payload.path);
  if (!path) {
    return { ok: false, error: 'Path file tidak valid.' };
  }

  var message = String((payload && payload.message) || '').trim();
  if (!message) {
    return { ok: false, error: 'Pesan commit wajib diisi.' };
  }

  var mode = String((payload && payload.mode) || 'direct').toLowerCase() === 'pr' ? 'pr' : 'direct';
  var baseBranch = sanitizeBranchName((payload && payload.baseBranch) || cfg.branch) || cfg.branch;
  var base = '/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo);

  var b64Content = '';
  if (payload && payload.contentBase64) {
    var rawUploaded = String(payload.contentBase64);
    b64Content = rawUploaded.indexOf('base64,') !== -1 ? rawUploaded.split('base64,')[1] : rawUploaded;
  } else {
    b64Content = encodeUtf8ToBase64(String((payload && payload.content) || ''));
  }

  var targetBranch = baseBranch;
  if (mode === 'pr') {
    var tz = 'Asia/Jakarta';
    var defaultBranch = 'admin-' + Utilities.formatDate(new Date(), tz, 'yyyyMMdd-HHmmss');
    targetBranch = sanitizeBranchName((payload && payload.branchName) || '') || defaultBranch;

    if (targetBranch === baseBranch) {
      return { ok: false, error: 'Nama branch PR tidak boleh sama dengan branch utama.' };
    }

    var refRes = githubApiRequest(
      'GET',
      base + '/git/ref/heads/' + encodeURIComponent(baseBranch),
      cfg.token
    );
    if (!refRes.ok || !refRes.data || !refRes.data.object || !refRes.data.object.sha) {
      return { ok: false, error: 'Gagal membaca HEAD branch ' + baseBranch + ': ' + refRes.error };
    }

    var createRefRes = githubApiRequest('POST', base + '/git/refs', cfg.token, {
      ref: 'refs/heads/' + targetBranch,
      sha: refRes.data.object.sha
    });
    if (!createRefRes.ok && createRefRes.status !== 422) {
      return { ok: false, error: 'Gagal membuat branch baru "' + targetBranch + '": ' + createRefRes.error };
    }
  }

  // Ambil SHA file terbaru pada targetBranch jika file sudah ada
  var existingRes = githubApiRequest(
    'GET',
    base + '/contents/' + encodeRepoPath(path) + '?ref=' + encodeURIComponent(targetBranch),
    cfg.token
  );
  var existingSha =
    existingRes.ok && existingRes.data && existingRes.data.sha
      ? String(existingRes.data.sha)
      : String((payload && payload.sha) || '');

  var putBody = {
    message: message + ' [Admin: ' + actorUsername + ']',
    content: b64Content,
    branch: targetBranch
  };
  if (existingSha) {
    putBody.sha = existingSha;
  }

  var putRes = githubApiRequest(
    'PUT',
    base + '/contents/' + encodeRepoPath(path),
    cfg.token,
    putBody
  );
  if (!putRes.ok) {
    return {
      ok: false,
      error: 'Gagal commit ke GitHub: ' + putRes.error + ' (HTTP ' + putRes.status + ')'
    };
  }

  var commitObj = (putRes.data && putRes.data.commit) || {};
  var contentObj = (putRes.data && putRes.data.content) || {};

  if (mode === 'pr') {
    var prTitle = String((payload && payload.prTitle) || message).trim();
    var prRes = githubApiRequest('POST', base + '/pulls', cfg.token, {
      title: prTitle,
      head: targetBranch,
      base: baseBranch,
      body:
        'Perubahan pada `' +
        path +
        '` dikirim melalui menu Administrator BOLA oleh `' +
        actorUsername +
        '`.'
    });

    if (!prRes.ok) {
      return {
        ok: false,
        error: 'Commit berhasil di branch "' + targetBranch + '", tetapi gagal membuat Pull Request: ' + prRes.error
      };
    }

    return {
      ok: true,
      mode: 'pr',
      branch: targetBranch,
      commitSha: String(commitObj.sha || '').slice(0, 7),
      commitUrl: String(commitObj.html_url || ''),
      fileUrl: String(contentObj.html_url || ''),
      prNumber: prRes.data && prRes.data.number,
      prUrl: String((prRes.data && prRes.data.html_url) || '')
    };
  }

  return {
    ok: true,
    mode: 'direct',
    branch: targetBranch,
    commitSha: String(commitObj.sha || '').slice(0, 7),
    commitUrl: String(commitObj.html_url || ''),
    fileUrl: String(contentObj.html_url || '')
  };
}

// ============================================================
// KELOLA MENU DINAMIS (CUSTOM MODULES)
// ============================================================

var RESERVED_TAB_NAMES = [
  'overtime',
  'briefing',
  'gangguan sistem',
  'pansol',
  'all data',
  'overtime mobile',
  'briefing mobile',
  'gangguan sistem mobile',
  'pansol mobile',
  'all data mobile'
];

function loadCustomMenus(rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var raw = PropertiesService.getScriptProperties().getProperty(tabs.customMenusProp);
  if (!raw) return [];
  try {
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

function saveCustomMenusList(list, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  PropertiesService.getScriptProperties().setProperty(tabs.customMenusProp, JSON.stringify(list || []));
}

function findCustomMenuById(menus, menuId) {
  var target = String(menuId || '').trim();
  if (!target || !Array.isArray(menus)) return null;
  for (var i = 0; i < menus.length; i++) {
    if (String(menus[i].id || '') === target) return menus[i];
  }
  return null;
}

function updateMenuInList(menus, updatedMenu) {
  var next = [];
  var replaced = false;
  for (var i = 0; i < menus.length; i++) {
    if (menus[i].id === updatedMenu.id) {
      next.push(updatedMenu);
      replaced = true;
    } else {
      next.push(menus[i]);
    }
  }
  if (!replaced) next.push(updatedMenu);
  return next;
}

function sanitizeSheetTabName(rawName) {
  var cleaned = String(rawName || '')
    .replace(/[:\\/?*\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);
  if (!cleaned) cleaned = 'Menu Custom';
  if (RESERVED_TAB_NAMES.indexOf(cleaned.toLowerCase()) !== -1) {
    cleaned = cleaned.slice(0, 41) + ' (Custom)';
  }
  return cleaned;
}

function getCustomMenuMaxCol(menu) {
  var maxCol = 5;
  var fields = (menu && menu.fields) || [];
  for (var i = 0; i < fields.length; i++) {
    var cIdx = Number(fields[i].colIndex) || (6 + i);
    if (cIdx > maxCol) maxCol = cIdx;
  }
  return maxCol;
}

function ensureCustomMenuSheet(ss, menu) {
  var sheet = ss.getSheetByName(menu.sheetName);
  var isNewSheet = false;
  if (!sheet) {
    sheet = ss.insertSheet(menu.sheetName);
    isNewSheet = true;
  }

  var baseHeaders = ['ID', 'Tipe', 'Tanggal', 'Waktu Input', 'Input Oleh'];
  if (isNewSheet || sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, baseHeaders.length).setValues([baseHeaders]);
    sheet.getRange(1, 1, 1, baseHeaders.length)
      .setFontWeight('bold')
      .setBackground('#0F1F3D')
      .setFontColor('#FFFFFF');
  } else {
    for (var b = 0; b < baseHeaders.length; b++) {
      var curHeader = String(sheet.getRange(1, b + 1).getValue() || '').trim();
      if (!curHeader) {
        sheet.getRange(1, b + 1).setValue(baseHeaders[b]);
      }
    }
  }

  var maxAssignedCol = Math.max(5, sheet.getLastColumn());
  var fields = menu.fields || [];
  for (var k = 0; k < fields.length; k++) {
    var existingCol = Number(fields[k].colIndex) || 0;
    if (existingCol > maxAssignedCol) {
      maxAssignedCol = existingCol;
    }
  }

  var updatedFields = [];
  for (var i = 0; i < fields.length; i++) {
    var f = fields[i];
    var colIdx = Number(f.colIndex) || 0;
    if (colIdx < 6) {
      maxAssignedCol++;
      colIdx = maxAssignedCol;
    }
    var headerCell = sheet.getRange(1, colIdx);
    headerCell.setValue(String(f.label || f.key || ('Kolom ' + colIdx)));
    headerCell
      .setFontWeight('bold')
      .setBackground('#0F1F3D')
      .setFontColor('#FFFFFF');

    updatedFields.push({
      key: String(f.key),
      label: String(f.label),
      type: String(f.type || 'text'),
      required: Boolean(f.required),
      options: Array.isArray(f.options) ? f.options : undefined,
      placeholder: f.placeholder ? String(f.placeholder) : undefined,
      colIndex: colIdx
    });
  }

  return {
    id: menu.id,
    name: menu.name,
    sheetName: menu.sheetName,
    description: menu.description || '',
    unitLabel: menu.unitLabel || 'data',
    icon: menu.icon || 'folder',
    color: menu.color || 'royal',
    fields: updatedFields,
    createdAt: menu.createdAt,
    updatedAt: menu.updatedAt
  };
}

function getOrCreateCustomFilesFolder(rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty(tabs.customFolderProp);
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {
      // Folder lama tidak ditemukan
    }
  }
  var existing = DriveApp.getFoldersByName(tabs.customFolderName);
  var folder = existing.hasNext()
    ? existing.next()
    : DriveApp.createFolder(tabs.customFolderName);
  props.setProperty(tabs.customFolderProp, folder.getId());
  return folder;
}

function saveCustomFieldFile(fileObj, menuId, recordId, fieldKey, fieldType, rawUnit) {
  if (!fileObj || !fileObj.base64) return '';
  var base64Data = String(fileObj.base64);
  if (base64Data.indexOf('base64,') !== -1) {
    base64Data = base64Data.split('base64,')[1];
  }
  var defaultMime = fieldType === 'pdf' ? 'application/pdf' : 'image/jpeg';
  var defaultExt = fieldType === 'pdf' ? '.pdf' : '.jpg';
  var mimeType = String(fileObj.mimeType || defaultMime);
  var fileName = String(fileObj.fileName || (menuId + '_' + fieldKey + '_' + recordId + defaultExt));

  var folder = getOrCreateCustomFilesFolder(rawUnit);
  var bytes = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(bytes, mimeType, recordId + '_' + fieldKey + '_' + fileName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  if (fieldType === 'image') {
    return 'https://drive.google.com/uc?export=view&id=' + file.getId();
  }
  return 'https://drive.google.com/file/d/' + file.getId() + '/view';
}

function deleteMatchingCustomRows(ss, menuId, target, rawUnit) {
  var menus = loadCustomMenus(rawUnit);
  var menu = findCustomMenuById(menus, menuId);
  if (!menu) return 0;
  var sheet = ss.getSheetByName(menu.sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return 0;

  var targetId = String((target && target.id) || '').trim();
  if (!targetId) return 0;

  var vals = sheet.getDataRange().getValues();
  var deleted = 0;
  for (var r = vals.length - 1; r >= 1; r--) {
    var rowId = String(vals[r][0] || '').trim();
    if (rowId === targetId) {
      sheet.deleteRow(r + 1);
      deleted++;
    }
  }
  return deleted;
}

function saveCustomMenuAction(ss, payload, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var rawMenu = (payload && payload.menu) || {};
  var menuId = String(rawMenu.id || '').trim();
  var name = String(rawMenu.name || '').trim();
  var defaultSheetBase = tabs.unit === 'mobile' ? (name + ' Mobile') : name;
  var sheetName = sanitizeSheetTabName(rawMenu.sheetName || defaultSheetBase);
  var fields = Array.isArray(rawMenu.fields) ? rawMenu.fields : [];

  if (!menuId || !name) {
    return { ok: false, error: 'ID dan Nama Menu wajib diisi.' };
  }
  if (RESERVED_TAB_NAMES.indexOf(sheetName.toLowerCase()) !== -1) {
    return { ok: false, error: 'Nama tab Google Sheet tidak boleh sama dengan tab bawaan sistem.' };
  }
  if (fields.length === 0) {
    return { ok: false, error: 'Minimal 1 kolom input wajib ditambahkan.' };
  }

  var menus = loadCustomMenus(tabs.unit);
  var existing = findCustomMenuById(menus, menuId);

  for (var i = 0; i < menus.length; i++) {
    if (menus[i].id !== menuId) {
      if (String(menus[i].name || '').trim().toLowerCase() === name.toLowerCase()) {
        return { ok: false, error: 'Nama menu "' + name + '" sudah digunakan.' };
      }
      if (String(menus[i].sheetName || '').trim().toLowerCase() === sheetName.toLowerCase()) {
        return { ok: false, error: 'Nama tab Sheet "' + sheetName + '" sudah digunakan.' };
      }
    }
  }

  // Jika nama tab Google Sheet diubah saat edit, rename tab lamanya bila ada
  if (existing && existing.sheetName && existing.sheetName !== sheetName) {
    var oldSheet = ss.getSheetByName(existing.sheetName);
    var targetSheet = ss.getSheetByName(sheetName);
    if (oldSheet && !targetSheet) {
      oldSheet.setName(sheetName);
    }
  }

  // Pertahankan colIndex kolom lama yang masih ada berdasarkan key
  var oldColMap = {};
  if (existing && Array.isArray(existing.fields)) {
    for (var ef = 0; ef < existing.fields.length; ef++) {
      oldColMap[existing.fields[ef].key] = existing.fields[ef].colIndex;
    }
  }

  var preparedFields = [];
  for (var f = 0; f < fields.length; f++) {
    var fld = fields[f];
    preparedFields.push({
      key: String(fld.key || '').trim(),
      label: String(fld.label || '').trim(),
      type: String(fld.type || 'text'),
      required: Boolean(fld.required),
      options: Array.isArray(fld.options) ? fld.options : undefined,
      placeholder: fld.placeholder ? String(fld.placeholder) : undefined,
      colIndex: Number(fld.colIndex) || oldColMap[fld.key] || 0
    });
  }

  var nowIso = new Date().toISOString();
  var menuDraft = {
    id: menuId,
    name: name,
    sheetName: sheetName,
    description: String(rawMenu.description || '').trim(),
    unitLabel: String(rawMenu.unitLabel || 'data').trim() || 'data',
    icon: String(rawMenu.icon || 'folder'),
    color: String(rawMenu.color || 'royal'),
    fields: preparedFields,
    createdAt: (existing && existing.createdAt) || nowIso,
    updatedAt: nowIso
  };

  var finalizedMenu = ensureCustomMenuSheet(ss, menuDraft);
  var nextMenus = updateMenuInList(menus, finalizedMenu);
  saveCustomMenusList(nextMenus, tabs.unit);

  return {
    ok: true,
    menu: finalizedMenu,
    menus: nextMenus
  };
}

function deleteCustomMenuAction(ss, payload, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var menuId = String((payload && payload.menuId) || '').trim();
  var deleteSheet = Boolean(payload && payload.deleteSheet);
  if (!menuId) {
    return { ok: false, error: 'ID menu target wajib diisi.' };
  }

  var menus = loadCustomMenus(tabs.unit);
  var target = findCustomMenuById(menus, menuId);
  if (!target) {
    return { ok: false, error: 'Menu tidak ditemukan.' };
  }

  var nextMenus = [];
  for (var i = 0; i < menus.length; i++) {
    if (menus[i].id !== menuId) {
      nextMenus.push(menus[i]);
    }
  }
  saveCustomMenusList(nextMenus, tabs.unit);

  if (
    deleteSheet &&
    target.sheetName &&
    RESERVED_TAB_NAMES.indexOf(String(target.sheetName).toLowerCase()) === -1
  ) {
    var sheet = ss.getSheetByName(target.sheetName);
    if (sheet && ss.getSheets().length > 1) {
      ss.deleteSheet(sheet);
    }
  }

  return {
    ok: true,
    menus: nextMenus
  };
}

// ============================================================
// STATUS PANSOL (AKTIF / EXPIRED & PENGGANTI KONTEN)
// ============================================================

function ensurePansolStatusHeaders(paSheet) {
  if (!paSheet) return;
  var cols = ['Status', 'Digantikan ID', 'Digantikan Oleh'];
  for (var i = 0; i < cols.length; i++) {
    var cell = paSheet.getRange(1, 11 + i);
    if (!String(cell.getValue() || '').trim()) {
      cell.setValue(cols[i]);
      cell.setFontWeight('bold').setBackground('#0F1F3D').setFontColor('#FFFFFF');
    }
  }
}

function updatePansolStatusInSheet(ss, payload, actorUsername, rawUnit) {
  var tabs = getUnitTabs(rawUnit);
  var targetId = String((payload && payload.id) || '').trim();
  if (!targetId) return { updated: 0 };

  var paSheet = ss.getSheetByName(tabs.pansol);
  if (!paSheet || paSheet.getLastRow() <= 1) return { updated: 0 };

  ensurePansolStatusHeaders(paSheet);

  var paVals = paSheet.getDataRange().getValues();
  var nextStatus =
    String((payload && payload.status) || '').trim().toLowerCase() === 'expired'
      ? 'Expired'
      : 'Aktif';
  var replacedById =
    nextStatus === 'Expired'
      ? String((payload && payload.replacedById) || '').trim()
      : '';
  var replacedByJudul =
    nextStatus === 'Expired'
      ? String((payload && payload.replacedByJudul) || '').trim()
      : '';

  // Jika replacedById diisi tapi replacedByJudul belum diisi, cari judul dari baris pengganti
  if (nextStatus === 'Expired' && replacedById && !replacedByJudul) {
    for (var k = 1; k < paVals.length; k++) {
      if (String(paVals[k][0] || '').trim() === replacedById) {
        replacedByJudul = String(paVals[k][5] || '').trim();
        break;
      }
    }
  }

  var safeReplacedByJudul = replacedByJudul ? sanitizeSheetCell(replacedByJudul) : '';
  var nowIso = new Date().toISOString();
  var updated = 0;

  for (var r = 1; r < paVals.length; r++) {
    var rowId = String(paVals[r][0] || '').trim();
    if (rowId === targetId) {
      paSheet.getRange(r + 1, 9, 1, 5).setValues([[
        paVals[r][8] || nowIso,
        actorUsername || paVals[r][9] || '',
        nextStatus,
        replacedById,
        safeReplacedByJudul
      ]]);
      updated++;
      break;
    }
  }

  return { updated: updated };
}
