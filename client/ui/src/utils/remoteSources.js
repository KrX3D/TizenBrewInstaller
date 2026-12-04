import { normalizeRepo } from './versionInfo.js';
import { parseListPath, syncRepoLists } from './repoLists.js';

// Handles saved-repo and repo-list requests from the browser page
// (http://<tv>:8091/remote), relayed by the service. The reducer updates
// localStorage synchronously on dispatch, so the reply reads it back.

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

// Resolves to { data } or { error } (an error code the browser page knows).
export function runRemoteSourcesAction(request, dispatch) {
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
        default:
            return Promise.resolve({ error: 'unknownAction' });
    }
    return Promise.resolve({ data: readSources() });
}
