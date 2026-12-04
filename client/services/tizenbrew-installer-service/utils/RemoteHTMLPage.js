// Browser main page (http://<tv>:8091/remote): install a .wgt/.tpk from the
// PC or phone, manage saved repos and repo lists, open the token page.
// English and German, picked from the browser language. Plain ES5 so any
// browser works. Keep backslashes and template placeholders out of the
// script below: this whole page is one template literal.
const remoteHtmlPage = `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>TizenBrew Installer</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
        body { background: #1e293b; color: #e2e8f0; font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        .wrap { max-width: 760px; margin: 0 auto; }
        .card { background: #0f172a; border-radius: 16px; padding: 20px; margin-bottom: 16px; }
        h1 { font-size: 24px; color: #a78bfa; margin: 0 0 6px; }
        h2 { font-size: 18px; color: #e2e8f0; margin: 0 0 10px; }
        h3 { font-size: 15px; color: #cbd5e1; margin: 18px 0 8px; }
        p { line-height: 1.5; color: #cbd5e1; margin: 6px 0; }
        .muted { color: #94a3b8; font-size: 14px; }
        button, a.button { background: #7c3aed; color: #fff; border: none; border-radius: 10px; padding: 10px 16px; font-size: 15px; cursor: pointer; text-decoration: none; display: inline-block; }
        button.secondary, a.button.secondary { background: #334155; }
        button.danger { background: #991b1b; }
        button.small { padding: 6px 10px; font-size: 13px; }
        button:disabled { opacity: .5; cursor: default; }
        input[type=text] { flex: 1; min-width: 0; box-sizing: border-box; padding: 10px; border-radius: 10px; border: 1px solid #475569; background: #1e293b; color: #fff; font-size: 15px; }
        .row { display: flex; gap: 8px; align-items: center; margin: 8px 0; flex-wrap: wrap; }
        .row input[type=text] { flex: 1 1 240px; }
        ul { list-style: none; padding: 0; margin: 0; }
        li { display: flex; gap: 8px; align-items: center; justify-content: space-between; padding: 8px 10px; border-radius: 10px; background: #1e293b; margin: 6px 0; }
        li .name { word-break: break-all; }
        li .tags { color: #94a3b8; font-size: 12px; }
        li .actions { display: flex; gap: 6px; flex-shrink: 0; }
        .ok { color: #34d399; } .err { color: #f87171; } .warn { color: #fbbf24; }
        .status { min-height: 1.5em; font-weight: bold; }
        .hidden { display: none; }
        progress { width: 100%; height: 10px; }
    </style>
</head>
<body>
<div class="wrap">
    <div class="card">
        <h1 data-t="title"></h1>
        <p class="muted" data-t="intro"></p>
        <p id="conn" class="status"></p>
    </div>

    <div id="pinCard" class="card hidden">
        <h2 data-t="pinTitle"></h2>
        <p class="muted" data-t="pinHint"></p>
        <div class="row">
            <input id="pinInput" type="text" inputmode="numeric" maxlength="6" autocomplete="off">
            <button id="pinSave" data-t="pinSave"></button>
        </div>
        <p id="pinStatus" class="status err"></p>
    </div>

    <div id="main" class="hidden">
        <div class="card">
            <h2 data-t="installTitle"></h2>
            <p class="muted" data-t="installHint"></p>
            <div class="row">
                <input id="file" type="file" accept=".wgt,.tpk">
                <button id="installBtn" data-t="installBtn"></button>
            </div>
            <progress id="uploadProgress" class="hidden" max="100" value="0"></progress>
            <p id="installStatus" class="status"></p>
        </div>

        <div class="card">
            <h2 data-t="reposTitle"></h2>
            <p class="muted" data-t="reposHint"></p>
            <div class="row">
                <input id="repoInput" type="text" placeholder="owner/repo" autocomplete="off" autocapitalize="off" spellcheck="false">
                <button id="repoAdd" data-t="add"></button>
            </div>
            <ul id="repoList"></ul>

            <h3 data-t="listsTitle"></h3>
            <p class="muted" data-t="listsHint"></p>
            <div class="row">
                <input id="listInput" type="text" placeholder="owner/repo/path/list.md" autocomplete="off" autocapitalize="off" spellcheck="false">
                <button id="listAdd" data-t="add"></button>
                <button id="listSync" class="secondary" data-t="sync"></button>
            </div>
            <ul id="listList"></ul>
            <p id="sourcesStatus" class="status"></p>
        </div>

        <div class="card">
            <h2 data-t="tokenTitle"></h2>
            <p class="muted" data-t="tokenHint"></p>
            <a id="tokenLink" class="button secondary" href="/github-token" data-t="tokenBtn"></a>
        </div>
    </div>
</div>
<script>
    var de = /^de/i.test(navigator.language || '');
    var T = de ? {
        title: 'TizenBrew Installer',
        intro: 'Steuerung vom Browser aus: Datei installieren, Quellen verwalten, GitHub-Token hinterlegen.',
        connected: 'Verbunden mit dem TV.',
        notOpen: 'TizenBrew Installer ist auf dem TV nicht geöffnet. Bitte öffnen.',
        offline: 'TV nicht erreichbar.',
        pinTitle: 'PIN eingeben',
        pinHint: 'Die 6-stellige PIN steht auf dem TV unter "Browser-Zugriff".',
        pinSave: 'Weiter',
        pin: 'Falsche PIN. Bitte die PIN vom TV prüfen.',
        pinLocked: 'Zu viele falsche PINs. Bitte eine Minute warten.',
        installTitle: 'Datei installieren',
        installHint: 'Eine .wgt- oder .tpk-Datei von diesem Gerät auswählen. Sie wird an den TV gesendet und dort installiert.',
        installBtn: 'Auf TV installieren',
        noFile: 'Bitte zuerst eine Datei auswählen.',
        uploading: 'Wird hochgeladen...',
        tooBig: 'Die Datei ist größer als 200 MB.',
        notPackage: 'Das ist kein .wgt- oder .tpk-Paket.',
        'remote.sent': 'An den TV gesendet, Installation startet...',
        'remote.notConnectedToTV': 'Der PC ist nicht mit dem TV verbunden. Erst in der Desktop-App verbinden.',
        'remote.needsCertificate': 'Samsung-Zertifikat nötig. Bitte am TV anmelden (QR-Code dort), dann erneut versuchen.',
        'installStatus.fetching': 'Paket wird geladen...',
        'installStatus.resigning': 'Paket wird signiert...',
        'installStatus.parsing': 'Paket wird geprüft...',
        'installStatus.installing': 'Wird auf dem TV installiert...',
        'installStatus.installed': 'Installation abgeschlossen.',
        'installStatus.installFailed': 'Installation fehlgeschlagen: ',
        'errors.debuggingNotEnabled': 'Keine Verbindung zum SDB-Dienst. Ist die Host-PC-IP 127.0.0.1? Sonst den Ein/Aus-Knopf halten, bis das Samsung-Logo erscheint.',
        reposTitle: 'Gespeicherte Repos',
        reposHint: 'GitHub-Repos, aus denen der TV installiert und nach Updates sucht.',
        listsTitle: 'Repo-Listen',
        listsHint: 'Dateien auf GitHub mit einem "owner/repo" pro Zeile. Ihre Repos werden automatisch hinzugefügt und entfernt.',
        add: 'Hinzufügen',
        remove: 'Entfernen',
        sync: 'Jetzt synchronisieren',
        syncing: 'Wird synchronisiert...',
        synced: 'Synchronisiert.',
        enable: 'Aktivieren',
        disable: 'Deaktivieren',
        lock: 'Sperren',
        unlock: 'Entsperren',
        locked: 'gesperrt',
        fromList: 'aus Liste',
        nested: 'verschachtelt',
        disabled: 'deaktiviert',
        listError: 'Fehler beim Laden',
        repos: ' Repos',
        empty: 'Keine Einträge.',
        active: 'aktiv',
        badRepo: 'Bitte als "owner/repo" eingeben.',
        badList: 'Bitte als "owner/repo/pfad/datei.md" (oder .txt/.list) eingeben.',
        confirmRemove: 'Wirklich entfernen?',
        timeout: 'Der TV hat nicht rechtzeitig geantwortet.',
        tokenTitle: 'GitHub-Token',
        tokenHint: 'Erhöht das GitHub-Limit von 60 auf 5000 Anfragen pro Stunde.',
        tokenBtn: 'Token-Seite öffnen',
        failed: 'Fehler: '
    } : {
        title: 'TizenBrew Installer',
        intro: 'Control it from your browser: install a file, manage sources, add a GitHub token.',
        connected: 'Connected to the TV.',
        notOpen: 'TizenBrew Installer is not open on the TV. Open it there.',
        offline: 'Cannot reach the TV.',
        pinTitle: 'Enter PIN',
        pinHint: 'The 6-digit PIN is shown on the TV under "Browser access".',
        pinSave: 'Continue',
        pin: 'Wrong PIN. Check the PIN shown on the TV.',
        pinLocked: 'Too many wrong PINs. Wait a minute.',
        installTitle: 'Install a file',
        installHint: 'Pick a .wgt or .tpk file on this device. It is sent to the TV and installed there.',
        installBtn: 'Install on TV',
        noFile: 'Pick a file first.',
        uploading: 'Uploading...',
        tooBig: 'The file is larger than 200 MB.',
        notPackage: 'That is not a .wgt or .tpk package.',
        'remote.sent': 'Sent to the TV, installation is starting...',
        'remote.notConnectedToTV': 'This PC is not connected to the TV. Connect in the desktop app first.',
        'remote.needsCertificate': 'Samsung certificate required. Sign in on the TV (QR code there), then try again.',
        'installStatus.fetching': 'Downloading package...',
        'installStatus.resigning': 'Signing package...',
        'installStatus.parsing': 'Checking package...',
        'installStatus.installing': 'Installing on TV...',
        'installStatus.installed': 'Installation finished.',
        'installStatus.installFailed': 'Installation failed: ',
        'errors.debuggingNotEnabled': 'Could not connect to the SDB daemon. Is the Host PC IP set to 127.0.0.1? Otherwise hold the power button until the Samsung logo shows.',
        reposTitle: 'Saved repos',
        reposHint: 'GitHub repos the TV installs from and checks for updates.',
        listsTitle: 'Repo lists',
        listsHint: 'Files on GitHub with one "owner/repo" per line. Their repos are added and removed automatically.',
        add: 'Add',
        remove: 'Remove',
        sync: 'Sync now',
        syncing: 'Syncing...',
        synced: 'Synced.',
        enable: 'Enable',
        disable: 'Disable',
        lock: 'Lock',
        unlock: 'Unlock',
        locked: 'locked',
        fromList: 'from list',
        nested: 'nested',
        disabled: 'disabled',
        listError: 'failed to load',
        repos: ' repos',
        empty: 'Nothing here.',
        active: 'active',
        badRepo: 'Enter it as "owner/repo".',
        badList: 'Enter it as "owner/repo/path/file.md" (or .txt/.list).',
        confirmRemove: 'Remove it?',
        timeout: 'The TV did not answer in time.',
        tokenTitle: 'GitHub token',
        tokenHint: 'Raises the GitHub limit from 60 to 5000 requests per hour.',
        tokenBtn: 'Open token page',
        failed: 'Error: '
    };

    var nodes = document.querySelectorAll('[data-t]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = T[nodes[i].getAttribute('data-t')];
    function el(id) { return document.getElementById(id); }

    var pinMatch = /[?&]pin=([0-9]+)/.exec(location.search);
    var pin = pinMatch ? pinMatch[1] : (sessionStorage.getItem('tbiPin') || '');

    function errText(res, status) {
        if (res && res.code && T[res.code]) return T[res.code];
        return T.failed + ((res && res.error) || ('HTTP ' + status));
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
            if (xhr.status === 403 && res.code === 'pin' || xhr.status === 429) showPin(errText(res, xhr.status));
            done(xhr.status, res);
        };
        xhr.onerror = function () { done(0, { error: 'network' }); };
        xhr.send(body);
    }

    function setStatus(node, cls, text) { node.className = 'status ' + (cls || ''); node.textContent = text || ''; }

    // PIN handling
    function showPin(msg) {
        el('pinCard').className = 'card';
        el('main').className = 'hidden';
        setStatus(el('pinStatus'), 'err', msg || '');
        el('pinInput').value = '';
        el('pinInput').focus();
    }
    function unlocked() {
        sessionStorage.setItem('tbiPin', pin);
        el('pinCard').className = 'card hidden';
        el('main').className = '';
        el('tokenLink').href = '/github-token?pin=' + encodeURIComponent(pin);
    }
    el('pinSave').onclick = function () { pin = el('pinInput').value.trim(); poll(true); };
    el('pinInput').onkeydown = function (e) { if (e.keyCode === 13) el('pinSave').onclick(); };

    // Connection and install status
    var watchSeq = -1;
    function describeStatus(s) {
        var text = T[s.key] || s.key || '';
        if (s.key === 'installStatus.installFailed' && s.args) text += s.args.line;
        return text;
    }
    function poll(first) {
        request('GET', '/remote/api/state', null, function (status, res) {
            if (status === 200) {
                if (first) { unlocked(); loadSources(); }
                setStatus(el('conn'), res.uiOpen ? 'ok' : 'warn', res.uiOpen ? T.connected : T.notOpen);
                var s = res.status || {};
                if (watchSeq >= 0 && s.seq >= watchSeq && s.kind !== 'idle') {
                    setStatus(el('installStatus'), s.kind === 'error' ? 'err' : (s.kind === 'done' ? 'ok' : ''), describeStatus(s));
                    if (s.kind === 'error' || s.kind === 'done') { watchSeq = -1; el('installBtn').disabled = false; }
                }
            } else if (status === 0) {
                setStatus(el('conn'), 'err', T.offline);
            }
        });
    }

    el('installBtn').onclick = function () {
        var file = el('file').files[0];
        var out = el('installStatus');
        if (!file) return setStatus(out, 'err', T.noFile);
        el('installBtn').disabled = true;
        var bar = el('uploadProgress');
        bar.className = ''; bar.value = 0;
        setStatus(out, '', T.uploading);
        request('POST', '/remote/api/install', file, function (status, res) {
            bar.className = 'hidden';
            if (status === 200 && res.ok) {
                watchSeq = res.seq;
                setStatus(out, '', T['remote.sent']);
            } else {
                el('installBtn').disabled = false;
                setStatus(out, 'err', errText(res, status));
            }
        }, {
            headers: { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name).slice(0, 100) },
            progress: function (e) { if (e.lengthComputable) bar.value = Math.round(e.loaded * 100 / e.total); }
        });
    };

    // Sources
    function sources(action, value, done) {
        var out = el('sourcesStatus');
        if (action === 'sync') setStatus(out, '', T.syncing);
        request('POST', '/remote/api/sources', JSON.stringify({ action: action, value: value || '' }), function (status, res) {
            if (status === 200 && res.ok) {
                render(res.data);
                setStatus(out, action === 'sync' ? 'ok' : '', action === 'sync' ? T.synced : '');
                if (done) done(true);
            } else {
                setStatus(out, 'err', errText(res, status));
                if (done) done(false);
            }
        }, { headers: { 'Content-Type': 'application/json' } });
    }
    function loadSources() { sources('get'); }

    function button(label, cls, onclick) {
        var b = document.createElement('button');
        b.className = 'small ' + (cls || '');
        b.textContent = label;
        b.onclick = onclick;
        return b;
    }
    function item(name, tags, buttons) {
        var li = document.createElement('li');
        var left = document.createElement('div');
        var n = document.createElement('div');
        n.className = 'name';
        n.textContent = name;
        left.appendChild(n);
        if (tags.length) {
            var t = document.createElement('div');
            t.className = 'tags';
            t.textContent = tags.join(' · ');
            left.appendChild(t);
        }
        var actions = document.createElement('div');
        actions.className = 'actions';
        for (var i = 0; i < buttons.length; i++) actions.appendChild(buttons[i]);
        li.appendChild(left);
        li.appendChild(actions);
        return li;
    }
    function emptyItem() { var li = document.createElement('li'); li.className = 'muted'; li.textContent = T.empty; return li; }
    function confirmed() { return window.confirm(T.confirmRemove); }

    function render(data) {
        if (!data) return;
        var meta = data.repoMeta || {};
        var repoUl = el('repoList');
        repoUl.innerHTML = '';
        (data.repoList || []).forEach(function (repo) {
            var m = meta[repo];
            var isLocked = !m || m.locked;
            var tags = [];
            if (repo === data.activeRepo) tags.push(T.active);
            if (m && m.sources && m.sources.length) tags.push(T.fromList);
            if (isLocked) tags.push(T.locked);
            repoUl.appendChild(item(repo, tags, [
                button(isLocked ? T.unlock : T.lock, 'secondary', function () { sources('toggleLock', repo); }),
                button(T.remove, 'danger', function () { if (confirmed()) sources('removeRepo', repo); })
            ]));
        });
        if (!repoUl.firstChild) repoUl.appendChild(emptyItem());

        var listUl = el('listList');
        listUl.innerHTML = '';
        (data.repoLists || []).forEach(function (list) {
            var tags = [];
            if (list.parent) tags.push(T.nested);
            if (!list.enabled) tags.push(T.disabled);
            if (list.status === 'error') tags.push(T.listError);
            else if (list.status === 'ok') tags.push(list.count + T.repos);
            var name = list.owner + '/' + list.repo + '/' + list.path + (list.ref ? '@' + list.ref : '');
            listUl.appendChild(item(name, tags, [
                button(list.enabled ? T.disable : T.enable, 'secondary', function () { sources('toggleList', list.id); }),
                button(T.remove, 'danger', function () { if (confirmed()) sources('removeList', list.id); })
            ]));
        });
        if (!listUl.firstChild) listUl.appendChild(emptyItem());
    }

    function addFrom(inputId, action, pattern, badKey) {
        var input = el(inputId);
        var v = input.value.trim();
        if (!pattern.test(v)) return setStatus(el('sourcesStatus'), 'err', T[badKey]);
        sources(action, v, function (ok) {
            if (!ok) return;
            input.value = '';
            if (action === 'addList') sources('sync');
        });
    }
    el('repoAdd').onclick = function () { addFrom('repoInput', 'addRepo', /[/]/, 'badRepo'); };
    el('listAdd').onclick = function () { addFrom('listInput', 'addList', /[.](md|txt|list)/i, 'badList'); };
    el('repoInput').onkeydown = function (e) { if (e.keyCode === 13) el('repoAdd').onclick(); };
    el('listInput').onkeydown = function (e) { if (e.keyCode === 13) el('listAdd').onclick(); };
    el('listSync').onclick = function () { sources('sync'); };

    if (pin || location.hostname === 'localhost' || location.hostname === '127.0.0.1') poll(true);
    else showPin('');
    setInterval(function () { if (el('main').className !== 'hidden') poll(false); }, 2000);
</script>
</body>
</html>
`;

module.exports = remoteHtmlPage;
