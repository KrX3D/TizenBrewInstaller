// Browser dashboard for http://<tv>:8091/remote, loaded by remote/dashboard.html.
// Overview, install a file or link, saved repos and lists, apps on the TV,
// TV info, GitHub token, backup and an activity log. English and German,
// picked from the browser language. Keep it plain ES5 so any browser works.

var de = /^de/i.test(navigator.language || '');
var T = de ? {
  pinTitle:'PIN eingeben', pinHint:'Die 6-stellige PIN steht auf dem TV unter "Browser-Zugriff".', pinSave:'Weiter',
  pin:'Falsche PIN. Bitte die PIN vom TV prüfen.', pinLocked:'Zu viele falsche PINs. Bitte eine Minute warten.',
  navOverview:'Übersicht', navInstall:'Installieren', navRepos:'Repos', navLists:'Repo-Listen', navApps:'TV-Apps', navTv:'TV & Dienst', navToken:'GitHub-Token', navBackup:'Sicherung', navLog:'Protokoll', navConsole:'Konsole', consoleRun:'Ausführen', consoleClear:'Leeren', consoleHint:'Schickt einen Befehl an den sdb-Dienst des TVs und zeigt die Antwort. Der TV erlaubt meist nur Befehle der Form "0 <befehl>", z. B. 0 applist. Pfeil hoch/runter blättert durch frühere Befehle.', 'remote.shell':'Konsole: ', badCommand:'Ungültiger Befehl (eine Zeile, max. 1000 Zeichen).', noOutputShort:'(keine Ausgabe)',
  tvOpen:'Installer auf dem TV geöffnet', tvClosed:'Installer auf dem TV nicht geöffnet', tvOffline:'TV nicht erreichbar',
  statInstaller:'Installer auf dem TV', statUpdates:'Updates verfügbar', statToken:'GitHub-Token', statRate:'GitHub-Limit',
  open:'Geöffnet', closed:'Nicht geöffnet', saved:'Gespeichert', none:'Keiner', resetAt:'zurückgesetzt um ',
  reposTitle:'Gespeicherte Repos', manageRepos:'Repos verwalten →', lastActivity:'Letzte Aktivität', noActivity:'Noch nichts passiert.',
  installFile:'Datei installieren', installHint:'Eine .wgt- oder .tpk-Datei hierher ziehen oder klicken. Sie wird an den TV gesendet und dort installiert.',
  dropHint:'.wgt / .tpk hierher ziehen oder klicken', installUrl:'Von einem Link installieren',
  installUrlHint:'Direkter Link zu einer .wgt/.tpk-Datei, oder ein GitHub-Repo bzw. Release-Link (github.com/owner/repo/releases/tag/v1.0).',
  installBtn:'Auf TV installieren', progress:'Fortschritt', uploading:'Wird hochgeladen... ', badUrl:'Bitte einen http(s)-Link eingeben.',
  tooBig:'Die Datei ist größer als 200 MB.', notPackage:'Das ist kein .wgt- oder .tpk-Paket.',
  'remote.sent':'An den TV gesendet, Installation startet...', 'remote.needsCertificate':'Samsung-Zertifikat nötig. Am TV anmelden (QR-Code dort), dann erneut versuchen.',
  'remote.notConnectedToTV':'Der PC ist nicht mit dem TV verbunden. Erst in der Desktop-App verbinden.', 'remote.downloadFailed':'Download fehlgeschlagen: ',
  'remote.uninstalled':'Deinstalliert: ', 'remote.uninstalling':'Deinstalliere: ', 'remote.uninstallFinished':'Deinstallation beendet: ', notRemoved:'App ist noch installiert', noOutput:'Keine Antwort vom TV, Ergebnis unklar', 'remote.sdbTimeout':'Keine Verbindung zum TV-Dienst (sdb) innerhalb von 10 s.', 'remote.uninstallFailed':'Deinstallation fehlgeschlagen: ', 'remote.tokenReceived':'GitHub-Token empfangen',
  'remote.certificateDeleted':'Samsung-Zertifikat gelöscht', 'remote.action.addRepo':'Repo hinzugefügt: ', 'remote.action.removeRepo':'Repo entfernt: ',
  'remote.action.addList':'Liste hinzugefügt: ', 'remote.action.removeList':'Liste entfernt: ', 'remote.action.installRepo':'Installation angefordert',
  'remote.action.updateAll':'Alle aktualisieren gestartet', 'remote.action.removeToken':'GitHub-Token entfernt', 'remote.action.restore':'Sicherung wiederhergestellt', 'remote.action.launchApp':'App gestartet: ',
  'installStatus.fetching':'Paket wird geladen...', 'installStatus.resigning':'Paket wird signiert...', 'installStatus.parsing':'Paket wird geprüft...',
  'installStatus.installing':'Wird auf dem TV installiert...', 'installStatus.installed':'Installation abgeschlossen.', 'installStatus.installFailed':'Installation fehlgeschlagen: ',
  'errors.badPackageId':'Das Paket hat eine ungültige Paket-ID in seiner config.xml und wurde nicht installiert.', 'errors.installTimeout':'Die Installation wurde nicht innerhalb von 3 Minuten fertig. Prüfe am TV, ob die App installiert wurde.',
  'errors.debuggingNotEnabled':'Keine Verbindung zum SDB-Dienst. Host-PC-IP im Entwicklermodus auf 127.0.0.1 setzen, dann TV neu starten.',
  'errors.githubRateLimit':'GitHub-Limit erreicht. Ein Token hilft.', 'errors.githubRateLimitWithToken':'GitHub-Limit trotz Token erreicht.', 'errors.githubBadToken':'GitHub hat den Token abgelehnt.',
  reposHint:'GitHub-Repos, aus denen der TV installiert und nach Updates sucht.', add:'Hinzufügen', remove:'Entfernen', checkVersions:'Versionen prüfen', updateAll:'Alle aktualisieren',
  thRepo:'Repo', thInstalled:'Installiert', thLatest:'Neueste', install:'Installieren', update:'Aktualisieren', reinstall:'Neu installieren', versions:'Version…', upToDate:'aktuell',
  active:'aktiv', fromList:'aus Liste', locked:'gesperrt', lock:'Sperren', unlock:'Entsperren', checking:'Wird geprüft...', installStarted:'Installation gestartet, siehe Installieren.',
  updatesStarted:'Updates gestartet: ', noUpdates:'Keine Updates verfügbar.', pickVersion:'Version wählen', loadMore:'Ältere laden…',
  listsTitle:'Repo-Listen', listsHint:'Dateien auf GitHub mit einem "owner/repo" pro Zeile. Ihre Repos werden automatisch hinzugefügt und entfernt.',
  sync:'Jetzt synchronisieren', syncing:'Wird synchronisiert...', synced:'Synchronisiert.', enable:'Aktivieren', disable:'Deaktivieren',
  nested:'verschachtelt', disabled:'deaktiviert', listError:'Fehler beim Laden', repos:' Repos', empty:'Keine Einträge.',
  badRepo:'Bitte als "owner/repo" eingeben.', badList:'Bitte als "owner/repo/pfad/datei.md" (oder .txt/.list) eingeben.', confirmRemove:'Wirklich entfernen?',
  timeout:'Der TV hat nicht rechtzeitig geantwortet.', notOpen:'TizenBrew Installer ist auf dem TV nicht geöffnet. Bitte öffnen.',
  appsTitle:'Apps auf dem TV', appsHint:'Alle installierten Apps, auch versteckte Dienste. Eigene Apps starten oder entfernen, vorinstallierte Samsung-Apps entfernen (Debloat).',
  appsWarn:'Vorinstallierte Apps zu entfernen ist auf eigene Gefahr: manche lassen sich nicht entfernen, manche kommen mit einem Firmware-Update zurück, und Sprachassistenten zu entfernen kann die Mikrofon-Taste lahmlegen. Rückgängig nur per Werksreset.',
  reload:'Neu laden', presetBtn:'Debloat-Vorschlag auswählen', exportList:'Liste exportieren', uninstallSel:'Ausgewählte deinstallieren', filter:'Apps filtern...',
  chipAll:'Alle', appsLoaded:' Apps geladen in ', removing:'wird entfernt...', chipSystem:'System', chipApps:'Apps', chipHidden:'Versteckt', chipPreset:'Debloat-Vorschlag', chipSelected:'Ausgewählt',
  thName:'Name', thId:'App-ID / Paket', thType:'Typ', thCategory:'Kategorie', thRisk:'Risiko', thVersion:'Version',
  typeSystem:'System', typeApp:'App', typeYours:'TizenBrew', hiddenTag:'versteckt', launch:'Starten',
  riskLow:'gering', riskMed:'mittel', riskHigh:'hoch',
  catAds:'Werbung / Tracking', catAmbient:'Ambient / Bildschirmschoner', catIot:'SmartThings / IoT', catVoice:'Sprachassistent', catExtras:'Extras', catStore:'Store / Bezahlung', catSystem:'System', catApp:'App', catPreApp:'Vorinstallierte App',
  loadingApps:'Apps werden geladen...', appsFromSdb:'Liste kommt aus "0 applist" (ohne Typ- und Versionsinfos).',
  confirmUninstall:'Diese Apps deinstallieren? Das lässt sich nicht rückgängig machen:\n\n', uninstalling:'Deinstalliere ', done:'Fertig: ',
  okCount:' entfernt, ', failCount:' fehlgeschlagen', noTizen:'Die TV-App kann hier keine Apps auflisten.',
  tvInfo:'TV', serviceTitle:'Installer-Dienst', model:'Modell', modelCode:'Modellcode', firmware:'Firmware', platform:'Tizen-Version', ip:'IP-Adresse',
  screen:'Bildschirm', storage:'Speicher frei', installerVersion:'Installer-Version', devMode:'Entwicklermodus (Host-PC-IP 127.0.0.1)', certificate:'Samsung-Zertifikat',
  tizen7:'Neu signieren nötig (Tizen 7+)', node:'Node.js im Dienst', yes:'ja', no:'nein', unknown:'unbekannt', present:'vorhanden', missing:'fehlt',
  certHint:'Bei "Check certificate error" das gespeicherte Samsung-Zertifikat löschen; beim nächsten Installieren wird ein neues erstellt.', certDelete:'Zertifikat löschen', certDeleted:'Zertifikat gelöscht.',
  tokenHint:'Erhöht das GitHub-Limit von 60 auf 5000 Anfragen pro Stunde. Nur Lesezugriff auf öffentliche Repos nötig. Der Token bleibt auf dem TV.',
  tokenCreate:'Token auf GitHub erstellen', tokenSave:'Auf TV speichern', tokenRemove:'Token entfernen', tokenSaved:'Token gespeichert: ', tokenNone:'Kein Token gespeichert.',
  tokenSent:'Gespeichert.', tokenRemoved:'Token entfernt.', badToken:'Das sieht nicht wie ein GitHub-Token aus.', rateLeft:'Noch {r} von {l} Anfragen, zurückgesetzt um {t}.',
  exportTitle:'Exportieren', exportHint:'Gespeicherte Repos, Listen und Sperren als Datei sichern, z. B. um sie auf den zweiten TV zu übertragen.', exportToken:'GitHub-Token mitsichern', exportBtn:'Sicherung herunterladen',
  importTitle:'Wiederherstellen', importHint:'Eine Sicherungsdatei laden. Ersetzt die gespeicherten Repos und Listen auf diesem TV.', importBtn:'Wiederherstellen', badBackup:'Das ist keine TizenBrew-Installer-Sicherung.', restored:'Wiederhergestellt.',
  failed:'Fehler: '
} : {
  pinTitle:'Enter PIN', pinHint:'The 6-digit PIN is shown on the TV under "Browser access".', pinSave:'Continue',
  pin:'Wrong PIN. Check the PIN shown on the TV.', pinLocked:'Too many wrong PINs. Wait a minute.',
  navOverview:'Overview', navInstall:'Install', navRepos:'Repos', navLists:'Repo lists', navApps:'TV apps', navTv:'TV & service', navToken:'GitHub token', navBackup:'Backup', navLog:'Log', navConsole:'Console', consoleRun:'Run', consoleClear:'Clear', consoleHint:'Sends one command to the TV\'s sdb service and shows the answer. The TV usually only allows commands of the form "0 <command>", e.g. 0 applist. Arrow up/down goes through earlier commands.', 'remote.shell':'Console: ', badCommand:'Invalid command (one line, max. 1000 characters).', noOutputShort:'(no output)',
  tvOpen:'Installer open on the TV', tvClosed:'Installer not open on the TV', tvOffline:'Cannot reach the TV',
  statInstaller:'Installer on TV', statUpdates:'Updates available', statToken:'GitHub token', statRate:'GitHub limit',
  open:'Open', closed:'Not open', saved:'Saved', none:'None', resetAt:'resets at ',
  reposTitle:'Saved repos', manageRepos:'Manage repos →', lastActivity:'Last activity', noActivity:'Nothing happened yet.',
  installFile:'Install a file', installHint:'Drop a .wgt or .tpk file here or click. It is sent to the TV and installed there.',
  dropHint:'Drop a .wgt / .tpk here or click', installUrl:'Install from a link',
  installUrlHint:'A direct link to a .wgt/.tpk file, or a GitHub repo or release link (github.com/owner/repo/releases/tag/v1.0).',
  installBtn:'Install on TV', progress:'Progress', uploading:'Uploading... ', badUrl:'Enter an http(s) link.',
  tooBig:'The file is larger than 200 MB.', notPackage:'That is not a .wgt or .tpk package.',
  'remote.sent':'Sent to the TV, installation is starting...', 'remote.needsCertificate':'Samsung certificate required. Sign in on the TV (QR code there), then try again.',
  'remote.notConnectedToTV':'This PC is not connected to the TV. Connect in the desktop app first.', 'remote.downloadFailed':'Download failed: ',
  'remote.uninstalled':'Uninstalled: ', 'remote.uninstalling':'Uninstalling: ', 'remote.uninstallFinished':'Uninstall finished: ', notRemoved:'App is still installed', noOutput:'No output from the TV, result unknown', 'remote.sdbTimeout':'No connection to the TV service (sdb) within 10 s.', 'remote.uninstallFailed':'Uninstall failed: ', 'remote.tokenReceived':'GitHub token received',
  'remote.certificateDeleted':'Samsung certificate deleted', 'remote.action.addRepo':'Repo added: ', 'remote.action.removeRepo':'Repo removed: ',
  'remote.action.addList':'List added: ', 'remote.action.removeList':'List removed: ', 'remote.action.installRepo':'Install requested',
  'remote.action.updateAll':'Update all started', 'remote.action.removeToken':'GitHub token removed', 'remote.action.restore':'Backup restored', 'remote.action.launchApp':'App launched: ',
  'installStatus.fetching':'Downloading package...', 'installStatus.resigning':'Signing package...', 'installStatus.parsing':'Checking package...',
  'installStatus.installing':'Installing on TV...', 'installStatus.installed':'Installation finished.', 'installStatus.installFailed':'Installation failed: ',
  'errors.badPackageId':'The package has an invalid package ID in its config.xml; it was not installed.', 'errors.installTimeout':'The installation did not finish within 3 minutes. Check on the TV whether the app was installed.',
  'errors.debuggingNotEnabled':'Cannot connect to the SDB daemon. Set Host PC IP to 127.0.0.1 in Developer Mode, then restart the TV.',
  'errors.githubRateLimit':'GitHub limit reached. A token helps.', 'errors.githubRateLimitWithToken':'GitHub limit reached even with the token.', 'errors.githubBadToken':'GitHub rejected the token.',
  reposHint:'GitHub repos the TV installs from and checks for updates.', add:'Add', remove:'Remove', checkVersions:'Check versions', updateAll:'Update all',
  thRepo:'Repo', thInstalled:'Installed', thLatest:'Latest', install:'Install', update:'Update', reinstall:'Reinstall', versions:'Version…', upToDate:'up to date',
  active:'active', fromList:'from list', locked:'locked', lock:'Lock', unlock:'Unlock', checking:'Checking...', installStarted:'Install started, see Install.',
  updatesStarted:'Updates started: ', noUpdates:'No updates available.', pickVersion:'Pick a version', loadMore:'Load older…',
  listsTitle:'Repo lists', listsHint:'Files on GitHub with one "owner/repo" per line. Their repos are added and removed automatically.',
  sync:'Sync now', syncing:'Syncing...', synced:'Synced.', enable:'Enable', disable:'Disable',
  nested:'nested', disabled:'disabled', listError:'failed to load', repos:' repos', empty:'Nothing here.',
  badRepo:'Enter it as "owner/repo".', badList:'Enter it as "owner/repo/path/file.md" (or .txt/.list).', confirmRemove:'Remove it?',
  timeout:'The TV did not answer in time.', notOpen:'TizenBrew Installer is not open on the TV. Open it there.',
  appsTitle:'Apps on the TV', appsHint:'Every installed app, hidden services included. Launch or remove your own apps, remove preinstalled Samsung apps (debloat).',
  appsWarn:'Removing preinstalled apps is at your own risk: some cannot be removed, some come back with a firmware update, and removing voice assistants can break the mic button. Only a factory reset undoes it.',
  reload:'Reload', presetBtn:'Select debloat suggestion', exportList:'Export list', uninstallSel:'Uninstall selected', filter:'Filter apps...',
  chipAll:'All', appsLoaded:' apps loaded in ', removing:'removing...', chipSystem:'System', chipApps:'Apps', chipHidden:'Hidden', chipPreset:'Debloat suggestion', chipSelected:'Selected',
  thName:'Name', thId:'App ID / package', thType:'Type', thCategory:'Category', thRisk:'Risk', thVersion:'Version',
  typeSystem:'System', typeApp:'App', typeYours:'TizenBrew', hiddenTag:'hidden', launch:'Launch',
  riskLow:'low', riskMed:'medium', riskHigh:'high',
  catAds:'Ads / tracking', catAmbient:'Ambient / screensaver', catIot:'SmartThings / IoT', catVoice:'Voice assistant', catExtras:'Extras', catStore:'Store / payments', catSystem:'System', catApp:'App', catPreApp:'Preinstalled app',
  loadingApps:'Loading apps...', appsFromSdb:'List comes from "0 applist" (no type or version info).',
  confirmUninstall:'Uninstall these apps? This cannot be undone:\n\n', uninstalling:'Uninstalling ', done:'Done: ',
  okCount:' removed, ', failCount:' failed', noTizen:'The TV app cannot list apps here.',
  tvInfo:'TV', serviceTitle:'Installer service', model:'Model', modelCode:'Model code', firmware:'Firmware', platform:'Tizen version', ip:'IP address',
  screen:'Screen', storage:'Free storage', installerVersion:'Installer version', devMode:'Developer mode (Host PC IP 127.0.0.1)', certificate:'Samsung certificate',
  tizen7:'Re-signing needed (Tizen 7+)', node:'Node.js in the service', yes:'yes', no:'no', unknown:'unknown', present:'present', missing:'missing',
  certHint:'On "Check certificate error", delete the saved Samsung certificate; a new one is created on the next install.', certDelete:'Delete certificate', certDeleted:'Certificate deleted.',
  tokenHint:'Raises the GitHub limit from 60 to 5000 requests per hour. Only read access to public repos is needed. The token stays on the TV.',
  tokenCreate:'Create token on GitHub', tokenSave:'Save on TV', tokenRemove:'Remove token', tokenSaved:'Token saved: ', tokenNone:'No token saved.',
  tokenSent:'Saved.', tokenRemoved:'Token removed.', badToken:'That does not look like a GitHub token.', rateLeft:'{r} of {l} requests left, resets at {t}.',
  exportTitle:'Export', exportHint:'Save saved repos, lists and locks as a file, e.g. to copy them to your second TV.', exportToken:'Include the GitHub token', exportBtn:'Download backup',
  importTitle:'Restore', importHint:'Load a backup file. Replaces the saved repos and lists on this TV.', importBtn:'Restore', badBackup:'That is not a TizenBrew Installer backup.', restored:'Restored.',
  failed:'Error: '
};

function el(id) { return document.getElementById(id); }
function tx(k) { return T[k] !== undefined ? T[k] : k; }
function setText(node, text, cls) { node.textContent = text || ''; if (cls !== undefined) node.className = 'status ' + cls; }
function make(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
function pill(text, cls) { return make('span', 'pill ' + cls, text); }
function btn(text, cls, onclick) { var b = make('button', 'btn sm ' + (cls || ''), text); b.onclick = onclick; return b; }
function hhmm(ms) { var d = new Date(ms); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function fmtBytes(n) { if (!n && n !== 0) return ''; var u = ['B','KB','MB','GB','TB'], i = 0; while (n >= 1024 && i < 4) { n /= 1024; i++; } return n.toFixed(i ? 1 : 0) + ' ' + u[i]; }

var nodes = document.querySelectorAll('[data-t]');
for (var i = 0; i < nodes.length; i++) nodes[i].textContent = tx(nodes[i].getAttribute('data-t'));
el('appFilter').placeholder = T.filter;

var pinMatch = /[?&]pin=([0-9]+)/.exec(location.search);
var pin = pinMatch ? pinMatch[1] : (sessionStorage.getItem('tbiPin') || '');
var isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';

function errText(res, status) {
  if (res && res.code && T[res.code]) return T[res.code];
  if (res && res.error && T[res.error]) return T[res.error];
  return T.failed + ((res && res.error) || (status ? 'HTTP ' + status : 'network'));
}

function request(method, url, body, done, opts) {
  var xhr = new XMLHttpRequest();
  xhr.open(method, url);
  xhr.setRequestHeader('X-PIN', pin);
  if (opts && opts.headers) for (var h in opts.headers) xhr.setRequestHeader(h, opts.headers[h]);
  if (opts && opts.progress && xhr.upload) xhr.upload.onprogress = opts.progress;
  xhr.onload = function () {
    var res = {};
    try { res = JSON.parse(xhr.responseText); } catch (e) {}
    if ((xhr.status === 403 && res.code === 'pin') || xhr.status === 429) showPin(errText(res, xhr.status));
    done(xhr.status, res);
  };
  xhr.onerror = function () { done(0, { error: 'network' }); };
  if (opts && opts.timeout) { xhr.timeout = opts.timeout; xhr.ontimeout = function () { done(0, { code: 'timeout' }); }; }
  xhr.send(body);
}
function postJson(url, obj, done, timeout) { request('POST', url, JSON.stringify(obj), done, { headers: { 'Content-Type': 'application/json' }, timeout: timeout }); }
// Status line with a spinner and a running seconds counter; returns stop().
function busy(node, text) {
  var start = Date.now();
  function paint() {
    node.className = 'status'; node.textContent = '';
    node.appendChild(make('span', 'spin'));
    node.appendChild(document.createTextNode(text + ' ' + Math.floor((Date.now() - start) / 1000) + ' s'));
  }
  paint();
  var timer = setInterval(paint, 1000);
  return function () { clearInterval(timer); return ((Date.now() - start) / 1000).toFixed(1) + ' s'; };
}
// Ask the TV app; cb(errorText or null, data)
function ui(action, value, cb) {
  postJson('/remote/api/ui', { action: action, value: value === undefined ? '' : value }, function (status, res) {
    if (status === 200 && res.ok) cb(null, res.data); else cb(errText(res, status));
  });
}

// ---------- PIN ----------
function showPin(msg) {
  el('pinView').className = 'pinwrap';
  el('appView').className = 'app hidden';
  setText(el('pinStatus'), msg || '', 'err');
  el('pinInput').value = '';
  el('pinInput').focus();
}
var started = false;
function unlocked() {
  sessionStorage.setItem('tbiPin', pin);
  el('pinView').className = 'pinwrap hidden';
  el('appView').className = 'app';
  if (!started) { started = true; route(); }
}
el('pinSave').onclick = function () { pin = el('pinInput').value.trim(); poll(true); };
el('pinInput').onkeydown = function (e) { if (e.keyCode === 13) el('pinSave').onclick(); };

// ---------- navigation ----------
var views = ['overview','install','repos','lists','apps','tv','token','backup','console','log'];
var loaders = {};
function route() {
  var v = (location.hash || '#overview').slice(1);
  if (views.indexOf(v) < 0) v = 'overview';
  for (var i = 0; i < views.length; i++) el('v-' + views[i]).className = views[i] === v ? '' : 'hidden';
  var links = el('nav').getElementsByTagName('a');
  for (var j = 0; j < links.length; j++) links[j].className = links[j].getAttribute('data-view') === v ? 'on' : '';
  if (loaders[v]) loaders[v]();
}
window.onhashchange = route;
(function () {
  var links = document.querySelectorAll('[data-view],[data-go]');
  for (var i = 0; i < links.length; i++) links[i].onclick = function () { location.hash = this.getAttribute('data-view') || this.getAttribute('data-go'); };
})();

// ---------- state polling ----------
var lastState = null;
var watchSeq = -1;
function describe(e) {
  var text = tx(e.key || '');
  var a = e.args || {};
  if (a.value) text += a.value;
  if (a.name && e.key === 'remote.sent') text += ' (' + a.name + ')';
  if (a.line) text += (a.value ? ' – ' : '') + a.line;
  return text;
}
function renderLog(node, entries, max) {
  node.innerHTML = '';
  var list = (entries || []).slice(-max).reverse();
  if (!list.length) node.appendChild(make('div', 'muted', T.noActivity));
  list.forEach(function (e) {
    var row = make('div', e.kind === 'error' ? 'err' : (e.kind === 'done' ? 'ok' : ''));
    row.appendChild(make('span', 'time', hhmm(e.at)));
    row.appendChild(document.createTextNode(describe(e)));
    node.appendChild(row);
  });
}
function poll(first) {
  request('GET', '/remote/api/state', null, function (status, res) {
    var line = el('tvLine');
    if (status === 200) {
      if (first) unlocked();
      lastState = res;
      line.className = 'tvline ' + (res.uiOpen ? 'ok' : 'warn');
      line.textContent = '● ' + (res.uiOpen ? T.tvOpen : T.tvClosed);
      el('stInstaller').textContent = res.uiOpen ? T.open : T.closed;
      el('stInstaller').style.color = res.uiOpen ? '#6ee7b7' : '#fcd34d';
      renderLog(el('ovLog'), res.activity, 6);
      renderLog(el('installLog'), res.activity, 10);
      renderLog(el('fullLog'), res.activity, 100);
      var s = res.status || {};
      if (watchSeq >= 0 && s.seq >= watchSeq && s.kind !== 'idle') {
        var cls = s.kind === 'error' ? 'err' : (s.kind === 'done' ? 'ok' : '');
        setText(el('installStatus'), describe(s), cls);
        setText(el('ovInstallStatus'), describe(s), cls);
        if (s.kind === 'error' || s.kind === 'done') { watchSeq = -1; if (s.kind === 'done') loadVersions(false); }
      }
      if (!el('v-tv').className) renderService();
    } else if (status === 0) {
      line.className = 'tvline err';
      line.textContent = '● ' + T.tvOffline;
    }
  });
}

// ---------- install ----------
function watch(seq) { watchSeq = seq; }
function uploadFile(file) {
  var out = el('installStatus'), ov = el('ovInstallStatus');
  if (!/\.(wgt|tpk)$/i.test(file.name)) { setText(out, T.notPackage, 'err'); setText(ov, T.notPackage, 'err'); return; }
  var bar = el('uploadProgress');
  bar.className = 'mt'; bar.value = 0;
  setText(out, T.uploading + file.name, ''); setText(ov, T.uploading + file.name, '');
  request('POST', '/remote/api/install', file, function (status, res) {
    bar.className = 'hidden';
    if (status === 200 && res.ok) { watch(res.seq); setText(out, T['remote.sent'], ''); setText(ov, T['remote.sent'], ''); }
    else { setText(out, errText(res, status), 'err'); setText(ov, errText(res, status), 'err'); }
  }, {
    headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name).slice(0, 100) },
    progress: function (e) { if (e.lengthComputable) bar.value = Math.round(e.loaded * 100 / e.total); }
  });
}
function setupDrop(zone) {
  zone.onclick = function () { el('file').click(); };
  zone.ondragover = function (e) { e.preventDefault(); zone.className = 'drop over'; };
  zone.ondragleave = function () { zone.className = 'drop'; };
  zone.ondrop = function (e) { e.preventDefault(); zone.className = 'drop'; if (e.dataTransfer.files[0]) uploadFile(e.dataTransfer.files[0]); };
}
setupDrop(el('drop')); setupDrop(el('ovDrop'));
el('file').onchange = function () { if (this.files[0]) uploadFile(this.files[0]); this.value = ''; };

el('urlInstall').onclick = function () {
  var url = el('urlInput').value.trim(), out = el('installStatus');
  var gh = /^https?:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/releases(?:\/tag\/([^\/?#]+))?)?\/?(?:[?#].*)?$/i.exec(url);
  if (gh && !/\.(wgt|tpk)$/i.test(url)) {
    ui('installRepo', { repo: gh[1] + '/' + gh[2], tag: gh[3] ? decodeURIComponent(gh[3]) : '' }, function (err) {
      if (err) return setText(out, err, 'err');
      watch((lastState && lastState.status ? lastState.status.seq : 0) + 1);
      setText(out, T.installStarted, '');
    });
    return;
  }
  if (!/^https?:\/\//i.test(url)) return setText(out, T.badUrl, 'err');
  setText(out, tx('installStatus.fetching'), '');
  postJson('/remote/api/install-url', { url: url }, function (status, res) {
    if (status === 200 && res.ok) { watch(res.seq); setText(out, T['remote.sent'], ''); }
    else setText(out, res.code === 'downloadFailed' ? T['remote.downloadFailed'] + res.error : errText(res, status), 'err');
  });
};

// ---------- repos ----------
var sources = null, versions = {}, versionsLoaded = false;
function renderSources(data) { if (data) sources = data; renderRepos(); renderLists(); renderOverviewRepos(); el('navRepoCount').textContent = sources ? sources.repoList.length : ''; }
function loadSources() { ui('get', '', function (err, data) { if (!err) renderSources(data); }); }
function loadVersions(force) {
  setText(el('reposStatus'), T.checking, '');
  ui('versions', force ? 'force' : '', function (err, rows) {
    if (err) { setText(el('reposStatus'), err, 'err'); return; }
    setText(el('reposStatus'), '', '');
    versions = {}; versionsLoaded = true;
    (rows || []).forEach(function (r) { versions[r.repo] = r; });
    renderRepos(); renderOverviewRepos();
  });
}
function installRepo(repo, tag, statusNode) {
  ui('installRepo', { repo: repo, tag: tag || '' }, function (err) {
    if (err) return setText(statusNode, err, 'err');
    watch((lastState && lastState.status ? lastState.status.seq : 0) + 1);
    setText(statusNode, T.installStarted, '');
    setText(el('installStatus'), T.installStarted, '');
  });
}
function versionCells(tr, repo, statusNode, compact) {
  var v = versions[repo];
  var inst = make('td', '', v ? (v.installedVersion || '–') : (versionsLoaded ? '–' : '…'));
  var latest = make('td');
  if (v && v.latestVersion) latest.appendChild(pill(v.latestVersion, v.updateAvailable ? 'p-warn' : (v.installedVersion ? 'p-ok' : 'p-gray')));
  else if (v && v.error) latest.appendChild(pill('?', 'p-bad')), latest.title = tx(v.error);
  else latest.textContent = versionsLoaded ? '–' : '…';
  tr.appendChild(inst); tr.appendChild(latest);
  var act = make('td', 'act');
  var label = v && v.updateAvailable ? T.update : (v && v.installedVersion ? T.reinstall : T.install);
  act.appendChild(btn(label, v && v.updateAvailable ? '' : (v && v.installedVersion ? 'sec' : ''), function () { installRepo(repo, '', statusNode); }));
  if (!compact) {
    act.appendChild(document.createTextNode(' '));
    act.appendChild(btn(T.versions, 'sec', function () { pickVersion(repo, act, statusNode); }));
  }
  tr.appendChild(act);
  return act;
}
function pickVersion(repo, cell, statusNode) {
  var sel = make('select', 't');
  sel.appendChild(make('option', '', T.pickVersion));
  var page = 1;
  function load() {
    ui('releases', { repo: repo, page: page }, function (err, data) {
      if (err) return setText(statusNode, err, 'err');
      var more = sel.querySelector('option[data-more]');
      if (more) sel.removeChild(more);
      data.items.forEach(function (r) {
        var o = make('option', '', r.version + (r.prerelease ? ' (pre)' : '') + (r.publishedAt ? '  ' + r.publishedAt : ''));
        o.value = r.tag; sel.appendChild(o);
      });
      if (data.hasMore) { var m = make('option', '', T.loadMore); m.value = ''; m.setAttribute('data-more', '1'); sel.appendChild(m); }
    });
  }
  sel.onchange = function () {
    var o = sel.options[sel.selectedIndex];
    if (o.getAttribute('data-more')) { page++; sel.selectedIndex = 0; load(); return; }
    if (sel.value) installRepo(repo, sel.value, statusNode);
  };
  cell.innerHTML = ''; cell.appendChild(sel);
  load();
}
function renderRepos() {
  var table = el('repoTable'); table.innerHTML = '';
  if (!sources) return;
  var head = make('tr'); [T.thRepo, '', T.thInstalled, T.thLatest, ''].forEach(function (h) { head.appendChild(make('th', '', h)); }); table.appendChild(head);
  var meta = sources.repoMeta || {};
  sources.repoList.forEach(function (repo) {
    var m = meta[repo], isLocked = !m || m.locked;
    var tr = make('tr');
    tr.appendChild(make('td', 'mono', repo));
    var tags = make('td');
    if (repo === sources.activeRepo) tags.appendChild(pill(T.active, 'p-violet'));
    if (m && m.sources && m.sources.length) tags.appendChild(pill(T.fromList, 'p-info'));
    if (isLocked) tags.appendChild(pill(T.locked, 'p-gray'));
    tr.appendChild(tags);
    var act = versionCells(tr, repo, el('reposStatus'), false);
    act.appendChild(document.createTextNode(' '));
    act.appendChild(btn(isLocked ? T.unlock : T.lock, 'sec', function () { ui('toggleLock', repo, function (err, d) { if (!err) renderSources(d); }); }));
    act.appendChild(document.createTextNode(' '));
    act.appendChild(btn(T.remove, 'red', function () { if (confirm(T.confirmRemove + '\n' + repo)) ui('removeRepo', repo, function (err, d) { if (err) setText(el('reposStatus'), err, 'err'); else renderSources(d); }); }));
    table.appendChild(tr);
  });
  if (!sources.repoList.length) table.appendChild(make('tr')).appendChild(make('td', 'muted', T.empty));
}
function renderOverviewRepos() {
  var table = el('ovRepos'); table.innerHTML = '';
  if (!sources) return;
  var head = make('tr'); [T.thRepo, T.thInstalled, T.thLatest, ''].forEach(function (h) { head.appendChild(make('th', '', h)); }); table.appendChild(head);
  var rows = sources.repoList.slice().sort(function (a, b) { return ((versions[b] || {}).updateAvailable ? 1 : 0) - ((versions[a] || {}).updateAvailable ? 1 : 0); });
  rows.slice(0, 8).forEach(function (repo) {
    var tr = make('tr'); tr.appendChild(make('td', 'mono', repo));
    versionCells(tr, repo, el('ovInstallStatus'), true);
    table.appendChild(tr);
  });
  var updates = 0; for (var r in versions) if (versions[r].updateAvailable) updates++;
  el('stUpdates').textContent = versionsLoaded ? String(updates) : '…';
  el('stUpdates').style.color = updates ? '#fcd34d' : '#6ee7b7';
  var b = el('ovUpdateAll');
  b.className = updates ? 'btn sm' : 'btn sm hidden';
  b.textContent = T.updateAll + ' (' + updates + ')';
}
function updateAll(statusNode) {
  setText(statusNode, T.checking, '');
  ui('updateAll', '', function (err, d) {
    if (err) return setText(statusNode, err, 'err');
    setText(statusNode, d.count ? T.updatesStarted + d.count : T.noUpdates, d.count ? '' : 'ok');
  });
}
el('ovUpdateAll').onclick = function () { updateAll(el('ovInstallStatus')); };
el('reposUpdateAll').onclick = function () { updateAll(el('reposStatus')); };
el('reposRefresh').onclick = function () { loadVersions(true); };
el('repoAdd').onclick = function () {
  var v = el('repoInput').value.trim();
  if (v.indexOf('/') < 0) return setText(el('reposStatus'), T.badRepo, 'err');
  ui('addRepo', v, function (err, d) { if (err) return setText(el('reposStatus'), err, 'err'); el('repoInput').value = ''; renderSources(d); loadVersions(false); });
};
el('repoInput').onkeydown = function (e) { if (e.keyCode === 13) el('repoAdd').onclick(); };

// ---------- lists ----------
function renderLists() {
  var table = el('listTable'); table.innerHTML = '';
  if (!sources) return;
  (sources.repoLists || []).forEach(function (list) {
    var tr = make('tr');
    tr.appendChild(make('td', 'mono', list.owner + '/' + list.repo + '/' + list.path + (list.ref ? '@' + list.ref : '')));
    var tags = make('td');
    if (list.parent) tags.appendChild(pill(T.nested, 'p-info'));
    if (!list.enabled) tags.appendChild(pill(T.disabled, 'p-gray'));
    if (list.status === 'error') tags.appendChild(pill(T.listError, 'p-bad'));
    else if (list.status === 'ok') tags.appendChild(pill(list.count + T.repos, 'p-ok'));
    tr.appendChild(tags);
    var act = make('td', 'act');
    act.appendChild(btn(list.enabled ? T.disable : T.enable, 'sec', function () { ui('toggleList', list.id, function (err, d) { if (!err) renderSources(d); }); }));
    act.appendChild(document.createTextNode(' '));
    act.appendChild(btn(T.remove, 'red', function () { if (confirm(T.confirmRemove)) ui('removeList', list.id, function (err, d) { if (!err) renderSources(d); }); }));
    tr.appendChild(act);
    table.appendChild(tr);
  });
  if (!(sources.repoLists || []).length) table.appendChild(make('tr')).appendChild(make('td', 'muted', T.empty));
}
function syncLists() {
  setText(el('listsStatus'), T.syncing, '');
  ui('sync', '', function (err, d) { if (err) return setText(el('listsStatus'), err, 'err'); setText(el('listsStatus'), T.synced, 'ok'); renderSources(d); });
}
el('listSync').onclick = syncLists;
el('listAdd').onclick = function () {
  var v = el('listInput').value.trim();
  if (!/\.(md|txt|list)/i.test(v)) return setText(el('listsStatus'), T.badList, 'err');
  ui('addList', v, function (err, d) { if (err) return setText(el('listsStatus'), err, 'err'); el('listInput').value = ''; renderSources(d); syncLists(); });
};
el('listInput').onkeydown = function (e) { if (e.keyCode === 13) el('listAdd').onclick(); };

// ---------- TV apps ----------
// Suggested debloat set: ads, tracking, ambient extras and assistants.
var PRESET = ['com.samsung.tv.iot-service-home-cctv_FLUX','com.samsung.tv.cinemagraph-rainyDay','com.samsung.tv.bixby-context-client','com.samsung.tv.tencent-voice-viewer',
  'com.samsung.tv.iotwidget','com.samsung.tv.reminder','com.samsung.tv.gaminghub','com.samsung.tv.billing-helper','com.samsung.tv.iot-service-notification',
  'com.samsung.tv.cinemagraph-firePlace','com.samsung.tv.music-flex','com.samsung.tv.bixby-prov','com.samsung.tv.photo8K-tpl','com.samsung.tv.weather-viewer',
  'com.samsung.tv.cinemagraph-forest','com.samsung.tizen.samsung-analytics','com.samsung.tv.iot-hub-control','com.samsung.tv.adplayer','com.samsung.tv.google-assistant',
  'com.samsung.tv.ContentsBrowserDetail','com.samsung.tv.iot-service-notification-v2','com.samsung.tv.voiceassistant-music','com.samsung.tv.tencent-voice-client',
  'com.samsung.tv.mybixby','com.samsung.tv.bixbycapsuleviewer','com.samsung.tv.airplay-app-2','org.tizen.voice-app','com.samsung.tv.alexa-client','org.tizen.voice-client',
  'com.samsung.tv.targeted-ad-service','com.samsung.tv.wakeup-engine-bixby'];
var RULES = [
  [/adplayer|targeted-ad|analytics|advert|\bads?\b/i, 'catAds', 'low'],
  [/cinemagraph|photo8k|screensaver/i, 'catAmbient', 'low'],
  [/iot|smartthings/i, 'catIot', 'low'],
  [/bixby|alexa|google-assistant|voice|wakeup|tencent/i, 'catVoice', 'med'],
  [/billing/i, 'catStore', 'med'],
  [/airplay/i, 'catExtras', 'med'],
  [/gaminghub|music-flex|weather|reminder|contentsbrowser/i, 'catExtras', 'low'],
  [/netflix|youtube|amazon|primevideo|disney|spotify|appletv|dazn|joyn|rakuten|deezer|twitch|plex|zattoo|waipu/i, 'catPreApp', 'low']
];
var OWN_PACKAGES = ['xvvl3S1bvH','xvvl3S1bTI','xvvl3S1bTU','krx3dYtV01'];
var SYSTEM_ID = /^(com\.samsung|org\.tizen|com\.tizen|org\.volt|samsung\.|com\.samsungtv)/i;
var apps = [], appSource = '', selected = {}, appChip = 'all', appResults = {}, appsLoading = false, uninstalling = false;
function classify(a) {
  var id = a.appId + ' ' + (a.packageId || '');
  a.own = OWN_PACKAGES.indexOf(a.packageId) >= 0 || OWN_PACKAGES.indexOf(String(a.appId).split('.')[0]) >= 0;
  a.system = !a.own && (SYSTEM_ID.test(a.appId) || SYSTEM_ID.test(a.packageId || '') || /samsung/i.test(a.author || '') && !/^[A-Za-z0-9]{10}$/.test(a.packageId || ''));
  a.preset = PRESET.indexOf(a.appId) >= 0 || PRESET.indexOf(a.packageId) >= 0;
  a.cat = a.system ? 'catSystem' : 'catApp'; a.risk = a.system ? 'high' : '';
  for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(id)) { a.cat = RULES[i][1]; a.risk = RULES[i][2]; break; }
  if (!a.system && !a.own) a.risk = '';
  return a;
}
function uninstallId(a) { return a.packageId || a.appId; }
// The installer (and its service) cannot remove itself.
function isLocked(a) { return a.packageId === 'xvvl3S1bTI' || String(a.appId).indexOf('xvvl3S1bTI.') === 0; }
function parseApplist(text) {
  var out = [], seen = {};
  String(text).split('\n').forEach(function (line) {
    var m = /'([^']*)'\s+'([^']+)'/.exec(line);
    var name = m ? m[1] : '', id = m ? m[2] : '';
    if (!m) { var t = /([A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)+)/.exec(line); if (!t) return; id = t[1]; }
    if (seen[id]) return; seen[id] = 1;
    out.push({ appId: id, packageId: '', name: name || id, version: '', show: true });
  });
  return out;
}
function loadApps() {
  if (appsLoading || uninstalling) return;
  appsLoading = true; updateAppButtons();
  var table = el('appTable'); table.innerHTML = '';
  var stop = busy(el('appsStatus'), T.loadingApps);
  function finish() { appsLoading = false; renderApps(); }
  ui('apps', '', function (err, data) {
    if (!err) { apps = data.apps.map(classify); appSource = 'tizen'; setText(el('appsStatus'), apps.length + T.appsLoaded + stop(), 'ok'); finish(); return; }
    request('GET', '/remote/api/applist', null, function (status, res) {
      var took = stop();
      if (status === 200 && res.ok) { apps = parseApplist(res.output).map(classify); appSource = 'sdb'; setText(el('appsStatus'), apps.length + T.appsLoaded + took + ' – ' + T.appsFromSdb, 'warn'); }
      else setText(el('appsStatus'), err + ' / ' + errText(res, status), 'err');
      finish();
    });
  });
}
function chipList() {
  var c = { all: apps.length, system: 0, apps: 0, hidden: 0, preset: 0, selected: 0 };
  apps.forEach(function (a) { if (a.system) c.system++; else c.apps++; if (a.show === false) c.hidden++; if (a.preset) c.preset++; if (selected[a.appId]) c.selected++; });
  return [['all', T.chipAll], ['system', T.chipSystem], ['apps', T.chipApps], ['hidden', T.chipHidden], ['preset', T.chipPreset], ['selected', T.chipSelected]].map(function (x) { return [x[0], x[1] + ' ' + c[x[0]]]; });
}
function renderApps() {
  for (var k in selected) if (isLocked(selected[k])) delete selected[k];
  var chips = el('appChips'); chips.innerHTML = '';
  chipList().forEach(function (c) {
    var p = pill(c[1], c[0] === 'system' ? 'p-info' : 'p-gray');
    if (c[0] === appChip) p.className += ' on';
    p.onclick = function () { appChip = c[0]; renderApps(); };
    chips.appendChild(p);
  });
  var q = el('appFilter').value.trim().toLowerCase();
  var table = el('appTable'); table.innerHTML = '';
  var head = make('tr'); ['', T.thName, T.thId, T.thType, T.thCategory, T.thRisk, T.thVersion, ''].forEach(function (h) { head.appendChild(make('th', '', h)); }); table.appendChild(head);
  var list = apps.filter(function (a) {
    if (appChip === 'system' && !a.system) return false;
    if (appChip === 'apps' && a.system) return false;
    if (appChip === 'hidden' && a.show !== false) return false;
    if (appChip === 'preset' && !a.preset) return false;
    if (appChip === 'selected' && !selected[a.appId]) return false;
    return !q || (a.appId + ' ' + a.name + ' ' + a.packageId).toLowerCase().indexOf(q) >= 0;
  }).sort(function (a, b) { return (a.system - b.system) || String(a.appId).localeCompare(String(b.appId)); });
  list.forEach(function (a) {
    var tr = make('tr');
    var cb = make('input'); cb.type = 'checkbox'; cb.checked = !!selected[a.appId]; cb.disabled = isLocked(a);
    cb.onchange = function () { if (cb.checked) selected[a.appId] = a; else delete selected[a.appId]; renderApps(); };
    var c0 = make('td'); c0.appendChild(cb); tr.appendChild(c0);
    var nameCell = make('td', '', a.name || ''); if (a.show === false) { nameCell.appendChild(document.createTextNode(' ')); nameCell.appendChild(pill(T.hiddenTag, 'p-gray')); } tr.appendChild(nameCell);
    tr.appendChild(make('td', 'mono', a.appId + (a.packageId && a.packageId !== a.appId && appSource === 'tizen' ? '  (' + a.packageId + ')' : '')));
    var type = make('td'); type.appendChild(a.own ? pill(T.typeYours, 'p-violet') : (a.system ? pill(T.typeSystem, 'p-info') : pill(T.typeApp, 'p-gray'))); tr.appendChild(type);
    tr.appendChild(make('td', 'muted', tx(a.cat)));
    var risk = make('td'); if (a.risk) risk.appendChild(pill(tx(a.risk === 'low' ? 'riskLow' : a.risk === 'med' ? 'riskMed' : 'riskHigh'), a.risk === 'low' ? 'p-ok' : a.risk === 'med' ? 'p-warn' : 'p-bad')); tr.appendChild(risk);
    tr.appendChild(make('td', 'muted', a.version || ''));
    var act = make('td', 'act');
    if (appResults[a.appId] === 'busy') { act.appendChild(make('span', 'spin')); act.appendChild(document.createTextNode(T.removing)); }
    else if (appResults[a.appId]) act.appendChild(pill(appResults[a.appId].text, appResults[a.appId].ok ? 'p-ok' : 'p-bad'));
    else if (a.show !== false && appSource === 'tizen') act.appendChild(btn(T.launch, 'sec', function () { ui('launchApp', a.appId, function (err) { if (err) setText(el('appsStatus'), err, 'err'); }); }));
    tr.appendChild(act);
    table.appendChild(tr);
  });
  if (!list.length) table.appendChild(make('tr')).appendChild(make('td', 'muted', T.empty));
  updateAppButtons();
}
function updateAppButtons() {
  var n = Object.keys(selected).length, b = el('appsUninstall'), locked = appsLoading || uninstalling;
  b.textContent = T.uninstallSel + ' (' + n + ')'; b.disabled = !n || locked;
  el('appsReload').disabled = locked; el('appsPreset').disabled = locked || !apps.length;
}
el('appFilter').oninput = renderApps;
el('appsReload').onclick = function () { appResults = {}; loadApps(); };
el('appsPreset').onclick = function () { apps.forEach(function (a) { if (a.preset && !isLocked(a)) selected[a.appId] = a; }); appChip = 'selected'; renderApps(); };
el('appsExport').onclick = function () {
  download('tv-apps.txt', apps.map(function (a) { return [a.appId, a.packageId, a.name, a.version, a.system ? 'system' : 'app', a.show === false ? 'hidden' : ''].join('\t'); }).join('\n'), 'text/plain');
};
el('appsUninstall').onclick = function () {
  var list = Object.keys(selected).map(function (k) { return selected[k]; });
  if (!list.length || !confirm(T.confirmUninstall + list.map(function (a) { return a.appId; }).join('\n'))) return;
  var okN = 0, failN = 0, i = 0;
  uninstalling = true;
  (function next() {
    if (i >= list.length) {
      uninstalling = false;
      setText(el('appsStatus'), T.done + okN + T.okCount + failN + T.failCount, failN ? 'warn' : 'ok');
      if (appChip === 'selected' && !Object.keys(selected).length) appChip = 'all';
      renderApps();
      return;
    }
    var a = list[i++];
    appResults[a.appId] = 'busy';
    renderApps();
    var stop = busy(el('appsStatus'), T.uninstalling + a.appId + ' (' + i + '/' + list.length + ')');
    // The service gives up on a stuck shell after 60 s; the browser waits a bit longer.
    // Try the package ID first; if the app is still there, try the app ID
    // (vd_appuninstall wants one or the other depending on the firmware).
    var ids = [uninstallId(a)];
    if (a.appId && ids.indexOf(a.appId) < 0) ids.push(a.appId);
    (function attempt(n) {
      postJson('/remote/api/uninstall', { id: ids[n] }, function (status, res) {
        // The shell output differs per firmware and can be empty, so
        // ask the TV app whether the app is really gone; fall back to the guess.
        ui('appExists', a.appId, function (err, info) {
          var ok = err ? status === 200 && res.ok : !info.exists;
          if (!ok && n + 1 < ids.length && status !== 0) return attempt(n + 1);
          stop();
          settle(ok, ok ? '' : status === 200 ? res.line || (err ? T.noOutput : T.notRemoved) : errText(res, status));
        });
      }, 75000);
    })(0);
    function settle(ok, errMsg) {
      if (ok) {
        okN++;
        delete appResults[a.appId];
        delete selected[a.appId];
        apps = apps.filter(function (x) { return x !== a && x.appId !== a.appId; });
      } else {
        failN++;
        appResults[a.appId] = { ok: false, text: errMsg.slice(0, 120) };
      }
      renderApps();
      next();
    }
  })();
};

// ---------- TV & service ----------
function row(table, label, value, cls) { var tr = make('tr'); tr.appendChild(make('td', 'muted', label)); var td = make('td', cls || ''); if (value && value.nodeType) td.appendChild(value); else td.textContent = value === null || value === undefined || value === '' ? '–' : value; tr.appendChild(td); table.appendChild(tr); }
function loadTv() {
  ui('tvInfo', '', function (err, info) {
    var t = el('tvTable'); t.innerHTML = '';
    if (err) return row(t, T.failed, err, 'err');
    row(t, T.model, info.model); row(t, T.modelCode, info.modelCode); row(t, T.firmware, info.firmware); row(t, T.platform, info.platformVersion);
    row(t, T.ip, info.ip); row(t, T.screen, info.screen); row(t, T.installerVersion, info.installerVersion);
    (info.storage || []).forEach(function (s) { if (s.capacity) row(t, T.storage + ' (' + s.type + ')', fmtBytes(s.available) + ' / ' + fmtBytes(s.capacity)); });
  });
  renderService();
}
function yn(v) { return v === null || v === undefined ? pill(T.unknown, 'p-gray') : (v ? pill(T.yes, 'p-ok') : pill(T.no, 'p-bad')); }
function renderService() {
  var t = el('svcTable'); t.innerHTML = '';
  var tv = (lastState && lastState.tv) || {};
  row(t, T.devMode, tv.tizen3 ? pill('Tizen 3', 'p-gray') : yn(tv.developerMode));
  row(t, T.tizen7, yn(tv.tizen7OrHigher));
  row(t, T.certificate, tv.hasCertificate ? pill(T.present, 'p-ok') : pill(T.missing, tv.tizen7OrHigher ? 'p-warn' : 'p-gray'));
  row(t, T.node, tv.nodeVersion);
  el('certBox').className = tv.hasCertificate ? 'mt' : 'mt hidden';
}
el('certDelete').onclick = function () {
  if (!confirm(T.certDelete + '?')) return;
  postJson('/remote/api/certificate/delete', {}, function (status, res) { setText(el('certStatus'), status === 200 && res.ok ? T.certDeleted : errText(res, status), status === 200 && res.ok ? 'ok' : 'err'); poll(false); });
};

// ---------- token ----------
function renderToken(d) {
  var tok = d.token || {};
  el('tokenState').innerHTML = '';
  el('tokenState').appendChild(tok.saved ? pill(T.saved, 'p-ok') : pill(T.none, 'p-gray'));
  el('tokenState').appendChild(document.createTextNode(' ' + (tok.saved ? T.tokenSaved + tok.masked : T.tokenNone)));
  el('tokenRemove').className = tok.saved ? 'btn red' : 'btn red hidden';
  el('navToken').className = 'pill ' + (tok.saved ? 'p-ok' : 'p-gray'); el('navToken').textContent = tok.saved ? '✓' : '–';
  var st = el('stToken'); st.innerHTML = '';
  st.appendChild(tok.saved ? pill(T.saved, 'p-ok') : pill(T.none, 'p-warn'));
  if (tok.saved) st.appendChild(make('span', 'mono', ' ' + tok.masked));
  var r = d.rate;
  el('stRate').innerHTML = '';
  if (r) {
    el('stRate').appendChild(document.createTextNode(r.remaining));
    el('stRate').appendChild(make('span', 'muted', ' / ' + r.limit));
    el('stRate').style.color = r.remaining < 10 ? '#fca5a5' : '';
    el('tokenRate').textContent = T.rateLeft.replace('{r}', r.remaining).replace('{l}', r.limit).replace('{t}', hhmm(r.reset * 1000));
  } else { el('stRate').textContent = '?'; el('tokenRate').textContent = ''; }
}
function loadOverview() { ui('overview', '', function (err, d) { if (!err) renderToken(d); }); }
el('tokenSave').onclick = function () {
  var v = el('tokenInput').value.trim(), out = el('tokenStatus');
  if (!/^[A-Za-z0-9_]{20,255}$/.test(v)) return setText(out, T.badToken, 'err');
  request('POST', '/github-token', 'token=' + encodeURIComponent(v) + '&pin=' + encodeURIComponent(pin), function (status, res) {
    if (status === 200 && res.ok) { el('tokenInput').value = ''; setText(out, T.tokenSent, 'ok'); setTimeout(loadOverview, 500); }
    else setText(out, errText(res, status), 'err');
  }, { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
};
el('tokenRemove').onclick = function () {
  if (!confirm(T.tokenRemove + '?')) return;
  ui('removeToken', '', function (err) { setText(el('tokenStatus'), err || T.tokenRemoved, err ? 'err' : 'ok'); loadOverview(); });
};

// ---------- backup ----------
function download(name, text, type) {
  var blob = new Blob([text], { type: type });
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 1000);
}
el('bkExport').onclick = function () {
  ui('backup', el('bkToken').checked ? 'withToken' : '', function (err, d) {
    if (err) return setText(el('bkStatus'), err, 'err');
    download('tizenbrew-installer-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(d, null, 2), 'application/json');
  });
};
el('bkImport').onclick = function () {
  var f = el('bkFile').files[0], out = el('bkStatus');
  if (!f) return;
  var reader = new FileReader();
  reader.onload = function () {
    var data; try { data = JSON.parse(reader.result); } catch (e) { return setText(out, T.badBackup, 'err'); }
    if (!confirm(T.importHint)) return;
    ui('restore', data, function (err, d) { if (err) return setText(out, err, 'err'); setText(out, T.restored, 'ok'); renderSources(d); loadOverview(); });
  };
  reader.readAsText(f);
};

// ---------- console ----------
var consoleHistory = [], consolePos = 0, consoleBusy = false;
function consoleLine(text, cls) { var out = el('consoleOut'); out.appendChild(make('span', cls || '', text + '\n')); out.scrollTop = out.scrollHeight; }
function runConsole(command) {
  command = String(command || '').trim();
  if (!command || consoleBusy) return;
  if (consoleHistory[consoleHistory.length - 1] !== command) consoleHistory.push(command);
  consolePos = consoleHistory.length;
  el('consoleInput').value = '';
  consoleBusy = true; el('consoleRun').disabled = true;
  consoleLine('$ ' + command, 'cmd');
  postJson('/remote/api/shell', { command: command }, function (status, res) {
    consoleBusy = false; el('consoleRun').disabled = false;
    if (status === 200 && res.ok) consoleLine((res.output.replace(/\s+$/, '') || T.noOutputShort) + '\n(' + res.ms + ' ms)');
    else consoleLine(errText(res, status), 'err');
    el('consoleInput').focus();
  }, 75000);
}
el('consoleRun').onclick = function () { runConsole(el('consoleInput').value); };
el('consoleClear').onclick = function () { el('consoleOut').innerHTML = ''; };
el('consoleInput').onkeydown = function (e) {
  if (e.key === 'Enter') runConsole(this.value);
  else if (e.key === 'ArrowUp' && consolePos > 0) { this.value = consoleHistory[--consolePos]; e.preventDefault(); }
  else if (e.key === 'ArrowDown') { consolePos = Math.min(consolePos + 1, consoleHistory.length); this.value = consoleHistory[consolePos] || ''; e.preventDefault(); }
};
['0 applist', '0 getduid'].forEach(function (c) {
  var p = pill(c, 'p-gray'); p.onclick = function () { el('consoleInput').value = c; el('consoleInput').focus(); }; el('consoleQuick').appendChild(p);
});

// ---------- view loaders ----------
loaders.overview = function () { loadSources(); loadOverview(); if (!versionsLoaded) loadVersions(false); };
loaders.repos = function () { loadSources(); if (!versionsLoaded) loadVersions(false); };
loaders.lists = loadSources;
loaders.apps = function () { if (!apps.length) loadApps(); };
loaders.tv = loadTv;
loaders.token = loadOverview;

if (pin || isLocal) poll(true); else showPin('');
setInterval(function () { if (started && el('appView').className === 'app') poll(false); }, 2000);
