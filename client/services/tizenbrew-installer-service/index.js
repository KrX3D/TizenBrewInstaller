"use strict";

const isTV = typeof tizen !== 'undefined';
// Required due to svdca.samsungqbe.com certificate expiring and Samsung not doing anything.
// Also for older Tizen TVs who had their root certificate break.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

// To remove the DeprecationWarning displayed.
process.removeAllListeners('warning');

module.exports.onStart = function () {
    console.log('Service started');
    const express = require('express');
    const fetch = require('node-fetch');
    const https = require('https');
    const adbhost = require('adbhost');
    const {
        readConfig,
        writeConfig,
        deleteConfig,
        tryFixConfigPermissions
    } = require('./utils/configuration.js');
    const { fetchRelease, verifyAsset } = require('./utils/GitHubAPI.js');
    const { createSamsungCertificate, resignPackage } = require('./utils/SamsungCertificateCreation.js');
    const { writeFileSync, readFileSync, readdirSync, statSync, mkdirSync, existsSync } = require('fs');
    const { setValue } = require('./utils/Buxton2.js');
    const { join, dirname } = require('path');
    const { parsePackage, installPackage } = require('./utils/PackageInstallation.js');
    const { Connection, Events } = require('./utils/wsCommunication.js');
    const { homedir, networkInterfaces, tmpdir } = require('os');
    const { execSync } = require('child_process');
    const AccessInfoHTMLPage = require('./utils/HTMLPage.js');
    const GitHubTokenHTMLPage = require('./utils/GitHubTokenHTMLPage.js');
    // The /remote dashboard is plain static files (ES5 JS, so any browser
    // works). Read once here; ncc copies them next to dist/index.js.
    const remoteDashboard = {
        html: readFileSync(join(__dirname, 'remote', 'dashboard.html'), 'utf8'),
        js: readFileSync(join(__dirname, 'remote', 'dashboard.js'), 'utf8'),
        css: readFileSync(join(__dirname, 'remote', 'dashboard.css'), 'utf8')
    };
    const PushFile = require('./utils/FilePusher.js');

    let WebSocket;
    let adbClient;
    let wsClient = null;
    let canConnectToDevice = null;
    let isConnected = false;
    if (process.version === 'v4.4.3') {
        WebSocket = require('ws-old');
    } else {
        WebSocket = require('ws-new');
    }

    const app = express();

    // 8091 listens on every interface so a phone or PC can reach the browser
    // pages (/remote and /github-token), but the WebSocket API behind it can
    // install packages. Only the TV itself (or the PC running the desktop
    // build) gets anything else. Every action from the network needs the PIN
    // shown on the TV (also in its QR code); wrong PINs are throttled.
    function isLoopback(addr) {
        return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
    }
    const REMOTE_PIN = String(Math.floor(100000 + Math.random() * 900000));
    const GITHUB_TOKEN_PATH = '/github-token';
    const REMOTE_PATH = '/remote';
    const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
    function isRemotePath(path) {
        return path === GITHUB_TOKEN_PATH || path === REMOTE_PATH || path.indexOf(REMOTE_PATH + '/') === 0;
    }
    app.use((req, res, next) => {
        if (isLoopback(req.socket.remoteAddress) || isRemotePath(req.path)) return next();
        res.status(403).send('Only the browser pages (/remote) are reachable from the network.');
    });

    // At most 5 wrong PINs per minute, so the PIN cannot be guessed.
    const pinFailures = [];
    function checkPin(req, res) {
        if (isLoopback(req.socket.remoteAddress)) return true;
        const now = Date.now();
        while (pinFailures.length && now - pinFailures[0] > 60000) pinFailures.shift();
        if (pinFailures.length >= 5) {
            res.status(429).json({ code: 'pinLocked', error: 'Too many wrong PINs. Wait a minute and try again.' });
            return false;
        }
        const pin = String(req.get('x-pin') || (req.body && req.body.pin) || req.query.pin || '').trim();
        if (pin === REMOTE_PIN) return true;
        pinFailures.push(now);
        res.status(403).json({ code: 'pin', error: 'Wrong PIN. Check the PIN shown on the TV.' });
        return false;
    }
    function requireUI(res) {
        if (wsClient) return true;
        res.status(503).json({ code: 'notOpen', error: 'TizenBrew Installer is not open on the TV. Open it and try again.' });
        return false;
    }

    // Last install progress, so the browser page can show it.
    let remoteStatus = { seq: 0, kind: 'idle' };
    const activity = [];
    function logActivity(entry) {
        activity.push(Object.assign({ at: Date.now() }, entry));
        if (activity.length > 100) activity.shift();
    }
    function setRemoteStatus(next) {
        remoteStatus = Object.assign({ seq: remoteStatus.seq + 1, at: Date.now() }, next);
        logActivity({ kind: next.kind, key: next.key, args: next.args });
    }
    function recordStatus(data) {
        if (!data) return;
        const payload = data.payload;
        if (data.type === Events.InstallationStatus) {
            setRemoteStatus({ kind: payload === 'installStatus.installed' ? 'done' : 'progress', key: payload });
        } else if (data.type === Events.Error) {
            if (payload && typeof payload === 'object') setRemoteStatus({ kind: 'error', key: payload.key, args: payload.args });
            else setRemoteStatus({ kind: 'error', key: String(payload) });
        } else if (data.type === Events.ConnectToTV && payload && !payload.success) {
            setRemoteStatus({ kind: 'error', key: 'remote.notConnectedToTV' });
        } else if (data.type === Events.InstallPackage && payload) {
            if (payload.response === 2) {
                setRemoteStatus({ kind: 'error', key: 'remote.needsCertificate' });
            } else if (payload.response === 0) {
                const failed = String(payload.result || '').split('\n').filter(line => line.indexOf('install failed') !== -1)[0];
                setRemoteStatus(failed ? { kind: 'error', key: 'installStatus.installFailed', args: { line: failed } } : { kind: 'done', key: 'installStatus.installed' });
            }
        }
    }

    // Requests from the browser that change the UI's saved repos and lists:
    // the UI owns that data, so it is asked over the WebSocket and answers
    // with the new state.
    let remoteRequestId = 0;
    const pendingRemote = {};
    function askUI(request, timeoutMs) {
        return new Promise((resolve, reject) => {
            const id = ++remoteRequestId;
            const timer = setTimeout(() => {
                delete pendingRemote[id];
                reject(new Error('The TV did not answer in time.'));
            }, timeoutMs);
            pendingRemote[id] = (reply) => {
                clearTimeout(timer);
                delete pendingRemote[id];
                resolve(reply);
            };
            wsClient.send(wsClient.Event(Events.RemoteSources, Object.assign({ id }, request)));
        });
    }

    // The client folder (with ui/dist): inside the packaged desktop build it
    // is in the pkg snapshot; otherwise it is found relative to this file,
    // which is either the service source folder or its dist/ bundle.
    function clientRoot() {
        const snapshot = `${process.platform === 'win32' ? 'C:\\' : '/'}snapshot/client`;
        if (existsSync(snapshot)) return snapshot;
        const candidates = [join(__dirname, '../../'), join(__dirname, '../../../')];
        for (let i = 0; i < candidates.length; i++) {
            if (existsSync(join(candidates[i], 'ui/dist/index.html'))) return candidates[i];
        }
        return candidates[0];
    }

    if (!isTV) {
        console.log('Open up http://localhost:8091/ui/dist/index.html to access the TizenBrew Installer.');
        app.use(express.static(clientRoot()));
    }

    app.get('/ui/dist/index.html/desktop', (_, res) => {
        res.sendFile(join(clientRoot(), 'ui/dist/index.html'));
    });

    // Lets a phone or PC on the same network hand over a GitHub token, so
    // nobody has to type 40+ characters with the TV remote. The token goes
    // straight to the UI (which keeps it); it is never sent back out here.
    app.get(GITHUB_TOKEN_PATH, (_, res) => {
        res.send(GitHubTokenHTMLPage);
    });
    app.post(GITHUB_TOKEN_PATH, express.urlencoded({ extended: false }), (req, res) => {
        if (!checkPin(req, res)) return;
        const token = String((req.body && req.body.token) || '').trim();
        if (!/^[A-Za-z0-9_]{20,255}$/.test(token)) {
            return res.status(400).json({ code: 'badToken', error: 'That does not look like a GitHub token.' });
        }
        if (!requireUI(res)) return;
        wsClient.send(wsClient.Event(Events.GitHubToken, { token }));
        logActivity({ kind: 'done', key: 'remote.tokenReceived' });
        res.json({ ok: true });
    });

    // Browser main page: install a file from the PC, manage saved repos and
    // repo lists, open the token page.
    app.get(REMOTE_PATH, (_, res) => {
        res.type('html').send(remoteDashboard.html);
    });
    app.get(REMOTE_PATH + '/dashboard.js', (_, res) => {
        res.type('js').send(remoteDashboard.js);
    });
    app.get(REMOTE_PATH + '/dashboard.css', (_, res) => {
        res.type('css').send(remoteDashboard.css);
    });
    app.get(REMOTE_PATH + '/api/state', (req, res) => {
        if (!checkPin(req, res)) return;
        let hasCertificate = false;
        try {
            const config = readConfig();
            hasCertificate = !!(config.authorCert && config.distributorCert && config.password);
        } catch (_) {}
        res.json({
            uiOpen: !!wsClient,
            status: remoteStatus,
            activity: activity.slice(-50),
            tv: {
                isTV,
                desktopConnected: !isTV && !!adbClient && isConnected,
                tizen7OrHigher: !!isTizen7OrHigher,
                tizen3: !!isTizen3,
                developerMode: canConnectToDevice,
                hasCertificate,
                nodeVersion: process.version
            }
        });
    });
    app.post(REMOTE_PATH + '/api/install', (req, res) => {
        if (!checkPin(req, res) || !requireUI(res)) return req.resume();
        let name = String(req.get('x-file-name') || 'package');
        try { name = decodeURIComponent(name); } catch (_) {}
        name = name.replace(/[^\w.\- ()]/g, '_').slice(0, 100);
        const chunks = [];
        let size = 0;
        let tooBig = false;
        req.on('data', chunk => {
            if (tooBig) return;
            size += chunk.length;
            if (size > MAX_UPLOAD_BYTES) { tooBig = true; return; }
            chunks.push(chunk);
        });
        req.on('end', () => {
            if (tooBig) return res.status(413).json({ code: 'tooBig', error: 'The file is larger than 200 MB.' });
            storeUploadAndInstall(Buffer.concat(chunks), name, res);
        });
    });
    // Actions the TV app (UI) carries out: it owns saved repos, lists, the
    // token and the Tizen app APIs. Slow ones get a longer timeout.
    const UI_ACTIONS = {
        get: 5000, addRepo: 5000, removeRepo: 5000, toggleLock: 5000, addList: 5000, removeList: 5000, toggleList: 5000,
        sync: 30000, overview: 20000, versions: 45000, releases: 20000, installRepo: 5000, updateAll: 45000,
        tokenStatus: 5000, removeToken: 5000, backup: 5000, restore: 5000, apps: 20000, appExists: 5000, launchApp: 5000, tvInfo: 10000
    };
    const LOGGED_ACTIONS = { addRepo: 1, removeRepo: 1, addList: 1, removeList: 1, installRepo: 1, updateAll: 1, removeToken: 1, restore: 1, launchApp: 1 };
    app.post(REMOTE_PATH + '/api/ui', express.json({ limit: '512kb' }), (req, res) => {
        if (!checkPin(req, res) || !requireUI(res)) return;
        const action = String((req.body && req.body.action) || '');
        if (!UI_ACTIONS.hasOwnProperty(action)) return res.status(400).json({ code: 'unknownAction', error: 'Unknown action.' });
        let value = req.body ? req.body.value : '';
        if (typeof value === 'string') value = value.trim().slice(0, 500);
        askUI({ action, value }, UI_ACTIONS[action])
            .then(reply => {
                if (reply.error) return res.status(400).json({ code: reply.error, error: reply.error });
                if (LOGGED_ACTIONS[action]) logActivity({ kind: 'info', key: 'remote.action.' + action, args: { value: typeof value === 'string' ? value : '' } });
                res.json({ ok: true, data: reply.data });
            })
            .catch(err => res.status(504).json({ code: 'timeout', error: err.message }));
    });

    function storeUploadAndInstall(buffer, name, res) {
        // .wgt and .tpk are zip files.
        if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
            return res.status(400).json({ code: 'notPackage', error: 'That is not a .wgt or .tpk package.' });
        }
        if (!requireUI(res)) return;
        try {
            let path;
            if (isTV) {
                const dir = '/home/owner/share/tmp/sdk_tools';
                if (!existsSync(dir)) mkdirRecursive(dir);
                path = dir + '/remote-upload.pkg';
            } else {
                path = join(tmpdir(), 'tizenbrew-remote-upload.pkg');
            }
            writeFileSync(path, buffer);
            setRemoteStatus({ kind: 'progress', key: 'remote.sent', args: { name } });
            wsClient.send(wsClient.Event(Events.RemoteInstall, { path, name }));
            res.json({ ok: true, seq: remoteStatus.seq });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    }

    // Install a package from a direct link (.wgt/.tpk URL).
    app.post(REMOTE_PATH + '/api/install-url', express.json({ limit: '8kb' }), (req, res) => {
        if (!checkPin(req, res) || !requireUI(res)) return;
        const url = String((req.body && req.body.url) || '').trim();
        if (!/^https?:\/\/[^\s]+$/i.test(url)) return res.status(400).json({ code: 'badUrl', error: 'Enter an http(s) link.' });
        const name = decodeURIComponent(url.split('?')[0].split('/').pop() || 'package').replace(/[^\w.\- ()]/g, '_').slice(0, 100);
        setRemoteStatus({ kind: 'progress', key: 'installStatus.fetching' });
        fetchWithCertFallback(url, { size: MAX_UPLOAD_BYTES })
            .then(r => {
                if (!r.ok) throw new Error(`HTTP ${r.status} ${r.statusText}`);
                return r.buffer();
            })
            .then(buffer => storeUploadAndInstall(buffer, name, res))
            .catch(err => {
                setRemoteStatus({ kind: 'error', key: 'remote.downloadFailed', args: { line: err.message } });
                res.status(502).json({ code: 'downloadFailed', error: err.message });
            });
    });

    // sdb shell commands go one at a time; the TV allows only the
    // whitelisted "0 <command>" form (vd_appinstall, vd_appuninstall, applist...).
    let shellChain = Promise.resolve();
    function runShell(command, doneMarker) {
        const run = () => {
            if (isTV && !isTizen3 && canConnectToDevice === false) return Promise.reject(new Error('errors.debuggingNotEnabled'));
            if (!isTV && (!adbClient || !isConnected)) return Promise.reject(new Error('remote.notConnectedToTV'));
            // createAdbConnection() can stay pending forever (no connect, no
            // error); without a limit that would block every later command.
            const getClient = isTV ? Promise.race([
                createAdbConnection(),
                new Promise((_, reject) => setTimeout(() => reject(new Error('remote.sdbTimeout')), 10000))
            ]) : Promise.resolve(adbClient);
            return getClient.then(client => new Promise((resolve) => {
                let data = '';
                let finished = false;
                const finish = () => {
                    if (finished) return;
                    finished = true;
                    clearTimeout(timer);
                    if (isTV) setTimeout(() => { try { client._stream.end(); client._stream.destroy(); } catch (_) {} }, 500);
                    resolve(data);
                };
                const timer = setTimeout(finish, 60000);
                const stream = client.createStream('shell:' + command);
                stream.on('data', chunk => {
                    data += chunk;
                    // vd_app* commands print "spend time ..." as their last line.
                    if (doneMarker && data.indexOf(doneMarker) !== -1) finish();
                });
                stream.on('error', err => { data += `\nERROR: ${err}`; finish(); });
                // adbhost answers the device's CLSE with stream.end(), which
                // only emits 'finish' (never 'end'/'close').
                stream.on('finish', finish);
                stream.on('end', finish);
                stream.on('close', finish);
            }));
        };
        const next = shellChain.then(run, run);
        shellChain = next.catch(() => {});
        return next;
    }

    const SELF_PACKAGE = 'xvvl3S1bTI';
    app.post(REMOTE_PATH + '/api/uninstall', express.json({ limit: '4kb' }), (req, res) => {
        if (!checkPin(req, res)) return;
        const id = String((req.body && req.body.id) || '').trim();
        if (!/^[\w.-]{3,200}$/.test(id)) return res.status(400).json({ code: 'badId', error: 'Invalid app ID.' });
        if (id === SELF_PACKAGE || id.indexOf(SELF_PACKAGE + '.') === 0) return res.status(400).json({ code: 'selfUninstall', error: 'The installer cannot uninstall itself.' });
        logActivity({ kind: 'info', key: 'remote.uninstalling', args: { value: id } });
        let result;
        if (isTV && isTizen3) {
            try { result = Promise.resolve(execSync(`wascmd -u ${id}`, { encoding: 'utf8' })); } catch (err) { result = Promise.resolve(String(err.stdout || err.message)); }
        } else {
            result = runShell(`0 vd_appuninstall ${id}`, 'spend time');
        }
        result
            .then(output => {
                const text = String(output || '').replace(/\0/g, '').trim();
                const failRe = /fail|error|not allowed|not removable|invalid|no such|not installed|not exist/i;
                const lines = text.split('\n').map(l => l.trim()).filter(l => l && !/^spend time/i.test(l));
                // A guess only: the page double-checks with the TV app whether the app is gone.
                const failed = !text || failRe.test(text);
                const line = lines.filter(l => failRe.test(l))[0] || lines.slice(-1)[0] || '';
                logActivity({ kind: 'info', key: 'remote.uninstallFinished', args: { value: id, line: line || '-' } });
                res.json({ ok: !failed, output: text, line });
            })
            .catch(err => {
                logActivity({ kind: 'error', key: 'remote.uninstallFailed', args: { value: id, line: err.message } });
                res.status(502).json({ code: err.message, error: err.message });
            });
    });

    // Raw "0 applist" output; the page uses it when the TV app cannot list
    // apps itself (desktop build).
    app.get(REMOTE_PATH + '/api/applist', (req, res) => {
        if (!checkPin(req, res)) return;
        runShell('0 applist')
            .then(output => res.json({ ok: true, output: String(output || '') }))
            .catch(err => res.status(502).json({ code: err.message, error: err.message }));
    });

    // Console: one sdb shell command, output back as text. The TV's sdbd
    // decides what it allows (usually only the "0 <command>" set).
    app.post(REMOTE_PATH + '/api/shell', express.json({ limit: '4kb' }), (req, res) => {
        if (!checkPin(req, res)) return;
        const command = String((req.body && req.body.command) || '').trim();
        if (!command || command.length > 1000 || /[\r\n\0]/.test(command)) return res.status(400).json({ code: 'badCommand', error: 'Invalid command.' });
        logActivity({ kind: 'info', key: 'remote.shell', args: { value: command } });
        const started = Date.now();
        runShell(command, /vd_app/.test(command) ? 'spend time' : undefined)
            .then(output => res.json({ ok: true, output: String(output || '').replace(/\0/g, '').slice(0, 512 * 1024), ms: Date.now() - started }))
            .catch(err => res.status(502).json({ code: err.message, error: err.message }));
    });

    app.post(REMOTE_PATH + '/api/certificate/delete', (req, res) => {
        if (!checkPin(req, res)) return;
        let result = deleteConfig();
        if (!result.success) {
            const fixResult = tryFixConfigPermissions();
            if (fixResult.success) result = deleteConfig();
        }
        logActivity({ kind: result.success ? 'done' : 'error', key: 'remote.certificateDeleted' });
        res.json({ ok: !!result.success });
    });

    function lanAddresses() {
        const out = [];
        try {
            const ifaces = networkInterfaces();
            Object.keys(ifaces).forEach(name => {
                (ifaces[name] || []).forEach(addr => {
                    if ((addr.family === 'IPv4' || addr.family === 4) && !addr.internal) out.push(addr.address);
                });
            });
        } catch (_) {}
        return out;
    }

    let isTizen7OrHigher = isTV && Number(tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version').split('.')[0]) >= 7;
    const isTizen3 = isTV && tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version').startsWith('3.0');
    const wsServer = new WebSocket.Server({
        server: app.listen(8091),
        verifyClient: (info) => isLoopback(info.req.socket.remoteAddress)
    });

    function checkCanConnectToDevice() {
        fetch('http://127.0.0.1:8001/api/v2/').then(res => res.json())
            .then(json => {
                canConnectToDevice = (json.device.developerIP === '127.0.0.1' || json.device.developerIP === '1.0.0.127') && json.device.developerMode === '1';
            }).catch(() => {
                setTimeout(checkCanConnectToDevice, 1000);
            });
    }

    isTV && checkCanConnectToDevice();

    function createAdbConnection(ip) {
        return new Promise((resolve, reject) => {
            try {
                if (adbClient) {
                    if (adbClient._stream) {
                        adbClient._stream.removeAllListeners('connect');
                        adbClient._stream.removeAllListeners('error');
                        adbClient._stream.removeAllListeners('close');
                    }
                }

                adbClient = adbhost.createConnection({ host: ip || '127.0.0.1', port: 26101 });
                let hasConnected = false;
                const waitTimeout = setTimeout(() => {
                    if (hasConnected) resolve(adbClient);
                }, 1000);

                adbClient._stream.on('connect', () => {
                    hasConnected = true;
                    isConnected = true;
                    if (isTV) {
                        clearTimeout(waitTimeout);
                        resolve(adbClient);
                    }
                });

                adbClient._stream.on('error', (e) => {
                    adbClient = null;
                    hasConnected = false;
                    clearTimeout(waitTimeout);
                    if (e.code === 'ECONNREFUSED') {
                        reject(new Error('installerDesktop.sdbConnectionRefused'));
                    } else if (e.code === 'ECONNRESET') {
                        reject(new Error('installerDesktop.sdbConnectionReset'));
                    } else {
                        reject(new Error('ADB connection error: ' + e));
                    }
                });

                adbClient._stream.on('close', () => {
                    adbClient = null;
                    isConnected = false;
                    clearTimeout(waitTimeout);
                    reject(new Error('ADB connection closed.'));
                });
            } catch (e) {
                reject(new Error('ADB connection error: ' + e));
            }
        });
    }

    function mkdirRecursive(targetDir) {
        if (existsSync(targetDir)) return;
        const parent = dirname(targetDir);
        if (!existsSync(parent)) mkdirRecursive(parent);
        mkdirSync(targetDir);
    }

    function fetchWithCertFallback(url, options) {
        return fetch(url, options).catch(err => {
            const msg = String(err && err.message || err);
            const certErr = /certificate|unable to get local issuer|self signed/i.test(msg);
            if (!certErr) throw err;
            console.warn('[TLS fallback] Retrying download with relaxed certificate validation for:', url);
            return fetch(url, {
                ...options,
                agent: new https.Agent({ rejectUnauthorized: false })
            });
        });
    }

    wsServer.on('connection', (ws) => {
        const wsConn = new Connection(ws);
        const rawSend = wsConn.send.bind(wsConn);
        wsConn.send = (data) => {
            recordStatus(data);
            rawSend(data);
        };
        wsClient = wsConn;
        ws.on('close', () => {
            if (wsClient === wsConn) wsClient = null;
        });
        ws.on('message', (message) => {
            let msg;
            try {
                msg = JSON.parse(message);
            } catch (e) {
                return wsConn.send(wsConn.Event(Events.Error, `Invalid JSON: ${message}`));
            }

            function parseAndInstall(buffer) {
                parsePackage(buffer)
                    .then(pkg => {
                        wsConn.send(wsConn.Event(Events.InstallationStatus, 'installStatus.installing'));
                        if (isTV) {
                            if (!existsSync('/home/owner/share/tmp/sdk_tools')) mkdirRecursive(`/home/owner/share/tmp/sdk_tools`);
                            writeFileSync(`/home/owner/share/tmp/sdk_tools/package.${pkg.isWgt ? 'wgt' : 'tpk'}`, buffer);
                        } else {
                            PushFile(adbClient, `/home/owner/share/tmp/sdk_tools/package.${pkg.isWgt ? 'wgt' : 'tpk'}`, buffer, () => {
                                installPackage(`/home/owner/share/tmp/sdk_tools/package.${pkg.isWgt ? 'wgt' : 'tpk'}`, pkg.packageId, adbClient)
                                    .then(result => {
                                        wsConn.send(wsConn.Event(Events.InstallationStatus, 'installStatus.installed'));
                                        wsConn.send(wsConn.Event(Events.InstallPackage, { response: 0, result, packageInfo: { appId: pkg.appId } }));
                                    });
                            });
                            return;
                        }

                        if (payload.url && payload.url === 'reisxd/TizenBrewInstaller' &&
                            !isTV && existsSync(`${homedir()}/share/tizenbrewInstallerConfig.json`)) {
                            // Send the existing config to the TV
                            PushFile(adbClient, '/home/owner/share/tizenbrewInstallerConfig.json', readFileSync(`${homedir()}/share/tizenbrewInstallerConfig.json`), () => {
                                console.log('Config pushed to TV for Installer');
                            });
                        }

                        // Installing ourselves closes the app; let the UI schedule its relaunch first.
                        const selfUpdate = isTV && pkg.packageId === SELF_PACKAGE;
                        if (selfUpdate) wsConn.send(wsConn.Event(Events.SelfUpdate, { appId: pkg.appId }));
                        setTimeout(() => {
                            if (isTizen3 && isTV) {
                                const result = installPackage(`/home/owner/share/tmp/sdk_tools/package.${pkg.isWgt ? 'wgt' : 'tpk'}`, pkg.packageId);
                                setValue('db/sdk/develop/ip', 'string', '127.0.0.1');
                                setValue('db/sdk/develop/mode', 'int32', '1');
                                wsConn.send(wsConn.Event(Events.InstallationStatus, 'installStatus.installed'));
                                wsConn.send(wsConn.Event(Events.InstallPackage, { response: 0, result, packageInfo: { appId: pkg.appId } }));
                            } else if (isTV) {
                                createAdbConnection()
                                    .then(adbClient => {
                                        installPackage(`/home/owner/share/tmp/sdk_tools/package.${pkg.isWgt ? 'wgt' : 'tpk'}`, pkg.packageId, adbClient)
                                            .then(result => {
                                                wsConn.send(wsConn.Event(Events.InstallationStatus, 'installStatus.installed'));
                                                wsConn.send(wsConn.Event(Events.InstallPackage, { response: 0, result, packageInfo: { appId: pkg.appId } }));
                                                setTimeout(() => {
                                                    adbClient._stream.end();
                                                    adbClient._stream.destroy();
                                                }, 5000);
                                            });
                                    })
                                    .catch(err => {
                                        wsConn.send(wsConn.Event(Events.Error, err.message.includes('.') ? err.message : `Error creating ADB connection: ${err.message}`));
                                    });
                            }
                        }, selfUpdate ? 1500 : 0);
                    })
                    .catch(err => {
                        wsConn.send(wsConn.Event(Events.Error, `Error parsing package: ${err.message}`));
                        console.error(err);
                    });
            }

            function resignOrInstall(buffer) {
                if (isTizen7OrHigher) {
                    const config = readConfig();
                    const certificates = {
                        authorCert: Buffer.from(config.authorCert, 'base64').toString('binary'),
                        distributorCert: Buffer.from(config.distributorCert, 'base64').toString('binary'),
                        password: config.password
                    };

                    wsConn.send(wsConn.Event(Events.InstallationStatus, 'installStatus.resigning'));
                    resignPackage(certificates, buffer)
                        .then(resignedBuffer => {
                            wsConn.send(wsConn.Event(Events.InstallationStatus, 'installStatus.parsing'));
                            parseAndInstall(resignedBuffer);
                        })
                        .catch(err => {
                            wsConn.send(wsConn.Event(Events.Error, `Error resigning package: ${err.message}`));
                        });
                } else {
                    wsConn.send(wsConn.Event(Events.InstallationStatus, 'installStatus.parsing'));
                    parseAndInstall(buffer);
                }
            }

            function checkPrecondition() {
                if (!isTizen3 && isTV) {
                    if (canConnectToDevice !== null && !canConnectToDevice) {
                        wsConn.send(wsConn.Event(Events.Error, 'errors.debuggingNotEnabled'));
                        return false;
                    } else if (canConnectToDevice === null) return false;
                }
                if (isTizen7OrHigher) {
                    // Check if we have author and distributor certificates
                    const config = readConfig();
                    if (!config.authorCert || !config.distributorCert || !config.password) {
                        wsConn.send(wsConn.Event(Events.InstallPackage, { response: 2 }));
                        return false;
                    }
                }

                if (!isTV && (!adbClient || !isConnected)) {
                    // Somethings wrong.
                    wsConn.send(wsConn.Event(Events.ConnectToTV, { success: false }))
                    return false;
                }

                return true;
            }

            const { type, payload } = msg;

            switch (type) {
                case Events.InstallPackage: {
                    if (!checkPrecondition()) return;

                    if (payload.url.split('/').length === 2) {
                        wsConn.send(wsConn.Event(Events.InstallationStatus, 'installStatus.fetching'));
                        fetchRelease(payload.url, payload.tag, payload.githubToken)
                            .then(release => {
                                const asset = release.assets.find(a => a.name.endsWith('.wgt') || a.name.endsWith('.tpk'));
                                if (!asset) throw new Error(`No .wgt/.tpk asset found in ${payload.tag ? `release ${payload.tag}` : 'latest release'}.`);
                                fetchWithCertFallback(asset.browser_download_url)
                                    .then(res => {
                                        if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
                                        return res.buffer();
                                    })
                                    .then(buffer => {
                                        verifyAsset(buffer, asset);
                                        resignOrInstall(buffer);
                                    })
                                    .catch(err => {
                                        wsConn.send(wsConn.Event(Events.Error, `Error fetching release asset: ${err.message}`));
                                    });
                            }).catch(err => {
                                if (err.i18nKey) {
                                    wsConn.send(wsConn.Event(Events.Error, { key: err.i18nKey, args: err.i18nArgs || {} }));
                                    return;
                                }
                                wsConn.send(wsConn.Event(Events.Error, `Error fetching GitHub release: ${err.message}`));
                            });
                    } else {
                        const fileBuffer = readFileSync(payload.url);
                        resignOrInstall(fileBuffer);
                    }
                    break;
                }

                case Events.GitHubTokenAddress: {
                    const ips = lanAddresses();
                    const urls = ips.map(ip => `http://${ip}:8091${GITHUB_TOKEN_PATH}?pin=${REMOTE_PIN}`);
                    const remoteUrls = ips.map(ip => `http://${ip}:8091${REMOTE_PATH}`);
                    wsConn.send(wsConn.Event(Events.GitHubTokenAddress, { urls, remoteUrls, pin: REMOTE_PIN }));
                    break;
                }

                case Events.RemoteSources: {
                    if (payload && pendingRemote[payload.id]) pendingRemote[payload.id](payload);
                    break;
                }

                case Events.NavigateDirectory: {
                    const directory = readdirSync(payload);
                    const metadata = [{
                        name: 'Go up one directory',
                        path: payload !== '/media' ? join(payload, '..') : '/media',
                        isDirectory: true
                    }];
                    for (const file of directory) {
                        const filePath = join(payload, file);
                        try {
                            const stats = statSync(filePath);
                            metadata.push({ name: file, path: filePath, isDirectory: stats.isDirectory() });
                        } catch (e) {}
                    }
                    wsConn.send(wsConn.Event(Events.NavigateDirectory, metadata));
                    break;
                }
                case Events.InstallFile: {
                    if (!checkPrecondition()) return;
                    const fileBuffer = Buffer.from(payload, 'base64');
                    resignOrInstall(fileBuffer);
                    break;
                }
                case Events.DeleteConfiguration: {
                    let result = deleteConfig();
                    if (!result.success) {
                        const fixResult = tryFixConfigPermissions();
                        if (fixResult.success) result = deleteConfig();
                    }
                    wsConn.send(wsConn.Event(Events.DeleteConfiguration, result));
                    break;
                }

                case Events.ConnectToTV: {
                    try {
                        createAdbConnection(payload)
                            .then(client => {
                                adbClient = client;
                                wsConn.send(wsConn.Event(Events.ConnectToTV, { success: true }));
                                const sysinfoCommand = adbClient.createStream('sysinfo:');
                                sysinfoCommand.on('data', (data) => {
                                    const INFOBUF_MAXLEN = 64;
                                    const platform_version = data.slice(INFOBUF_MAXLEN * 3, INFOBUF_MAXLEN * 4).toString().replace(/\0/g, '');
                                    isTizen7OrHigher = Number(platform_version.split('.')[0]) >= 7;
                                });
                            })
                            .catch(err => {
                                wsConn.send(wsConn.Event(Events.ConnectToTV, { success: false, error: err.message }));
                            });
                    } catch (e) {
                        wsConn.send(wsConn.Event(Events.ConnectToTV, { success: false, error: e.message }));
                    }
                    break;
                }

                default: {
                    wsConn.send(wsConn.Event(Events.Error, 'Invalid event type.'));
                    break;
                }
            }
        });
    });

    const appAccess = express();
    appAccess.use(express.urlencoded({ extended: false }));
    appAccess.use((request, response) => {
        if (request.method !== 'GET') {
            const body = JSON.parse(request.body.code);
            const accessInfo = { accessToken: body.access_token, userId: body.userId };
            const password = Math.random().toString(36).slice(-10) + Math.random().toString(36).slice(-10) + Math.random().toString(36).slice(-4);
            const authorInfo = {
                name: 'TizenBrew',
                email: body.inputEmailID,
                password,
                privilegeLevel: 'Partner'
            };

            function createCert() {
                createSamsungCertificate(authorInfo, accessInfo, adbClient, isTV)
                    .then(certificate => {
                        const currentConfig = readConfig();
                        currentConfig.authorCert = Buffer.from(certificate.authorCert, 'binary').toString('base64');
                        currentConfig.distributorCert = Buffer.from(certificate.distributorCert, 'binary').toString('base64');
                        currentConfig.password = password;
                        if (isTV) {
                            if (!existsSync('/home/owner/share/tmp/sdk_tools')) mkdirRecursive('/home/owner/share/tmp/sdk_tools');
                            writeFileSync('/home/owner/share/tmp/sdk_tools/device-profile.xml', certificate.distributorXML);
                        } else {
                            PushFile(adbClient, '/home/owner/share/tmp/sdk_tools/device-profile.xml', Buffer.from(certificate.distributorXML, 'utf8'), () => {
                                console.log('Device profile pushed to TV');
                            });
                        }
                        writeConfig(currentConfig);
                        if (wsClient) wsClient.send(wsClient.Event(Events.InstallPackage, { response: 1 }));
                        response.status(200).send('Certificate creation was successful. You can now close this window.');
                    })
                    .catch(err => { response.status(500).json({ error: err.message }); });
            }

            if (isTV) {
                if (!adbClient && !isConnected) {
                    createAdbConnection().then(adbClient => {
                        createCert();
                    }).catch(err => {
                        response.status(500).json({ error: err.message });
                    });
                } else createCert();
            } else if (!adbClient || !isConnected) {
                response.send('Connection between the TV and the device was broken. Please reconnect to your TV from the previous page and try again.');
                if (wsClient) wsClient.send(wsClient.Event(Events.ConnectToTV, { success: false }))
            } else createCert();
        } else {
            response.send(AccessInfoHTMLPage);
        }
    });

    appAccess.listen(4794);
};

!isTV && module.exports.onStart();