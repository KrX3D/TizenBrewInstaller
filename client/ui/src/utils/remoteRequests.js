import { normalizeRepo, fetchAllVersionInfo, fetchReleaseList } from './versionInfo.js';
import { parseListPath, syncRepoLists } from './repoLists.js';
import { getGitHubToken, setGitHubToken, maskToken, githubFetch, looksLikeGitHubToken } from './githubToken.js';
import { startQueue } from './installQueue.js';

// Handles requests from the browser page (http://<tv>:8091/remote), relayed
// by the service. The TV app owns saved repos, lists and the token, and only
// it can use the Tizen app APIs. The reducer writes localStorage
// synchronously on dispatch, so replies read the new state back from there.

function readJson(key, fallback) {
    try {
        var stored = localStorage.getItem(key);
        if (stored) return JSON.parse(stored);
    } catch (_) {}
    return fallback;
}

function readSources() {
    return {
        repoList: readJson('tizenBrewRepoList', []),
        repoLists: readJson('tizenBrewRepoLists', []),
        repoMeta: readJson('tizenBrewRepoMeta', {}),
        activeRepo: localStorage.getItem('tizenBrewRepo') || ''
    };
}

// "owner/repo", github.com URLs and ".git" suffixes; keeps the user's casing.
function cleanRepo(input) {
    var repo = String(input || '').trim()
        .replace(/^https?:\/\/github\.com\//i, '')
        .replace(/\.git$/i, '')
        .replace(/^github:/i, '')
        .replace(/^\/+|\/+$/g, '');
    return /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : null;
}

function tokenStatus() {
    var token = getGitHubToken();
    return { saved: !!token, masked: token ? maskToken(token) : '' };
}

// GitHub's /rate_limit call does not count against the limit.
function fetchRateLimit() {
    return githubFetch('https://api.github.com/rate_limit')
        .then(function(res) { return res.json(); })
        .then(function(json) {
            var core = json && json.resources && json.resources.core;
            return core ? { limit: core.limit, remaining: core.remaining, reset: core.reset } : null;
        })
        .catch(function() { return null; });
}

function hasTizen() {
    return typeof tizen !== 'undefined' && tizen.application;
}

function tryValue(fn) {
    try { return fn(); } catch (_) { return null; }
}

function listApps() {
    if (!hasTizen() || !tizen.application.getAppsInfo) return Promise.resolve({ error: 'noTizen' });
    var apps = new Promise(function(resolve, reject) {
        tizen.application.getAppsInfo(resolve, reject);
    });
    var packages = new Promise(function(resolve) {
        try {
            if (!tizen.package || !tizen.package.getPackagesInfo) return resolve([]);
            tizen.package.getPackagesInfo(resolve, function() { resolve([]); });
        } catch (_) { resolve([]); }
    });
    return Promise.all([apps, packages]).then(function(results) {
        var byPackage = {};
        (results[1] || []).forEach(function(p) { byPackage[p.id] = p; });
        var items = (results[0] || []).map(function(a) {
            var p = byPackage[a.packageId] || {};
            return {
                appId: a.id,
                packageId: a.packageId,
                name: a.name,
                version: a.version,
                show: a.show,
                author: p.author || ''
            };
        });
        return { data: { apps: items, source: 'tizen' } };
    }).catch(function(err) {
        return { error: 'appsFailed: ' + ((err && (err.message || err.name)) || err) };
    });
}

function tvInfo() {
    var info = {};
    if (typeof webapis !== 'undefined' && webapis.productinfo) {
        info.model = tryValue(function() { return webapis.productinfo.getRealModel ? webapis.productinfo.getRealModel() : webapis.productinfo.getModel(); });
        info.modelCode = tryValue(function() { return webapis.productinfo.getModelCode(); });
        info.firmware = tryValue(function() { return webapis.productinfo.getFirmware(); });
    }
    if (typeof webapis !== 'undefined' && webapis.network) {
        info.ip = tryValue(function() { return webapis.network.getIp(); });
    }
    if (typeof tizen !== 'undefined' && tizen.systeminfo) {
        info.platformVersion = tryValue(function() { return tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version'); });
    }
    if (hasTizen()) {
        info.installerVersion = tryValue(function() { return tizen.application.getCurrentApplication().appInfo.version; });
    }
    info.screen = (window.screen && window.screen.width) ? window.screen.width + 'x' + window.screen.height : null;
    var storage = new Promise(function(resolve) {
        try {
            if (typeof tizen === 'undefined' || !tizen.systeminfo) return resolve(null);
            tizen.systeminfo.getPropertyValue('STORAGE', function(s) {
                resolve((s.units || []).map(function(u) {
                    return { type: u.type, capacity: u.capacity, available: u.availableCapacity };
                }));
            }, function() { resolve(null); });
        } catch (_) { resolve(null); }
    });
    return storage.then(function(units) {
        info.storage = units;
        return { data: info };
    });
}

function backup(includeToken) {
    var s = readSources();
    var out = {
        app: 'TizenBrewInstaller',
        format: 1,
        exportedAt: new Date().toISOString(),
        repoList: s.repoList,
        repoLists: s.repoLists,
        repoMeta: s.repoMeta,
        tizenBrewRepo: s.activeRepo
    };
    if (includeToken && getGitHubToken()) out.githubToken = getGitHubToken();
    return out;
}

function restore(data, dispatch) {
    if (!data || data.app !== 'TizenBrewInstaller' || !Array.isArray(data.repoList)) return { error: 'badBackup' };
    var repoList = data.repoList.filter(function(r) { return typeof r === 'string' && cleanRepo(r); });
    var repoLists = Array.isArray(data.repoLists) ? data.repoLists.filter(function(l) { return l && l.id && l.owner && l.repo && l.path; }) : [];
    var repoMeta = data.repoMeta && typeof data.repoMeta === 'object' ? data.repoMeta : {};
    dispatch({ type: 'RESTORE_SETTINGS', payload: { repoList: repoList, repoLists: repoLists, repoMeta: repoMeta, tizenBrewRepo: data.tizenBrewRepo } });
    if (data.githubToken && looksLikeGitHubToken(data.githubToken)) setGitHubToken(data.githubToken);
    return { data: readSources() };
}

// Resolves to { data } or { error } (an error code the browser page knows).
// `client` is the WebSocket client (for installs), `installEvent` the
// InstallPackage event number.
export function runRemoteRequest(request, client, installEvent) {
    var dispatch = client.context.dispatch;
    var value = request.value;
    switch (request.action) {
        case 'get':
            break;
        case 'addRepo': {
            var repo = cleanRepo(value);
            if (!repo) return Promise.resolve({ error: 'badRepo' });
            // Same repo with different casing: pin the existing entry instead.
            var existing = readSources().repoList.filter(function(r) { return normalizeRepo(r) === normalizeRepo(repo); })[0];
            dispatch({ type: 'ADD_REPO', payload: existing || repo });
            break;
        }
        case 'removeRepo':
            dispatch({ type: 'REMOVE_REPO', payload: value });
            break;
        case 'toggleLock':
            if (readSources().repoList.indexOf(value) >= 0) dispatch({ type: 'TOGGLE_REPO_LOCK', payload: value });
            break;
        case 'addList':
            if (!parseListPath(value)) return Promise.resolve({ error: 'badList' });
            dispatch({ type: 'ADD_REPO_LIST', payload: value });
            break;
        case 'removeList':
            dispatch({ type: 'REMOVE_REPO_LIST', payload: value });
            break;
        case 'toggleList':
            dispatch({ type: 'TOGGLE_REPO_LIST', payload: value });
            break;
        case 'sync':
            return syncRepoLists(readSources(), dispatch)
                .catch(function() { return null; })
                .then(function() { return { data: readSources() }; });
        case 'overview':
            return fetchRateLimit().then(function(rate) {
                var s = readSources();
                return { data: { token: tokenStatus(), rate: rate, repoCount: s.repoList.length, listCount: s.repoLists.length, activeRepo: s.activeRepo } };
            });
        case 'versions':
            return fetchAllVersionInfo(readSources().repoList, value === 'force').then(function(rows) {
                return { data: rows.map(function(r) {
                    return {
                        repo: r.repo,
                        appId: r.appId,
                        installedVersion: r.installedVersion,
                        latestVersion: r.latestVersion,
                        updateAvailable: r.updateAvailable,
                        error: r.error ? (r.error.key || String(r.error)) : null
                    };
                }) };
            });
        case 'releases': {
            var v = value || {};
            var relRepo = cleanRepo(v.repo);
            if (!relRepo) return Promise.resolve({ error: 'badRepo' });
            return fetchReleaseList(relRepo, v.page || 1).then(function(list) {
                return { data: { hasMore: list.hasMore, items: list.items.map(function(r) {
                    return { tag: r.tag, version: r.version, prerelease: r.prerelease, publishedAt: r.publishedAt };
                }) } };
            });
        }
        case 'installRepo': {
            var iv = value || {};
            var installRepo = cleanRepo(iv.repo);
            if (!installRepo) return Promise.resolve({ error: 'badRepo' });
            var payload = { url: installRepo };
            if (iv.tag) payload.tag = String(iv.tag);
            client.send({ type: installEvent, payload: payload });
            return Promise.resolve({ data: { started: true } });
        }
        case 'updateAll':
            return fetchAllVersionInfo(readSources().repoList, true).then(function(rows) {
                var updatable = rows.filter(function(r) { return r.updateAvailable; });
                if (updatable.length) startQueue(client, updatable, function() { dispatch({ type: 'REFRESH_VERSIONS' }); });
                return { data: { count: updatable.length } };
            });
        case 'tokenStatus':
            return Promise.resolve({ data: tokenStatus() });
        case 'removeToken':
            setGitHubToken('');
            return Promise.resolve({ data: tokenStatus() });
        case 'backup':
            return Promise.resolve({ data: backup(value === 'withToken') });
        case 'restore':
            return Promise.resolve(restore(value, dispatch));
        case 'apps':
            return listApps();
        case 'launchApp':
            if (!hasTizen()) return Promise.resolve({ error: 'noTizen' });
            return new Promise(function(resolve) {
                try {
                    tizen.application.launch(String(value), function() { resolve({ data: { launched: true } }); },
                        function(err) { resolve({ error: 'launchFailed: ' + (err && err.message) }); });
                } catch (err) { resolve({ error: 'launchFailed: ' + (err && err.message) }); }
            });
        case 'appExists':
            // Used after an uninstall: the shell output differs between
            // firmwares, the app registry does not.
            if (!hasTizen() || !tizen.application.getAppInfo) return Promise.resolve({ error: 'noTizen' });
            try {
                tizen.application.getAppInfo(String(value));
                return Promise.resolve({ data: { exists: true } });
            } catch (err) {
                if (err && err.name === 'NotFoundError') return Promise.resolve({ data: { exists: false } });
                // Some firmwares throw a generic "get app info failed" for a
                // missing app: compare with the error for an ID that cannot exist.
                try {
                    tizen.application.getAppInfo('zz' + Date.now() + '.missing');
                } catch (probe) {
                    if (probe && err && probe.name === err.name && probe.message === err.message) return Promise.resolve({ data: { exists: false } });
                }
                return Promise.resolve({ error: 'appsFailed: ' + ((err && (err.message || err.name)) || err) });
            }
        case 'tvInfo':
            return tvInfo();
        default:
            return Promise.resolve({ error: 'unknownAction' });
    }
    return Promise.resolve({ data: readSources() });
}
