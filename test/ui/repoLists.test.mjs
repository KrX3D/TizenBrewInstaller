// Repo lists: path parsing, list file parsing and the sync merge, including
// nested lists (a list line that points at another list file).
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
    parseListPath, parseListText, fetchAllLists, applySyncResults, removeRepoList, addRepoList
} from '../../client/ui/src/utils/repoLists.js';

function list(id, extra) {
    const p = parseListPath(id);
    return Object.assign({ enabled: true, parent: null, status: 'pending', count: 0, syncedAt: null }, p, extra);
}

describe('parseListPath', () => {
    it('accepts owner/repo/path', () => {
        assert.deepEqual(parseListPath('KrX3D/lists/tv/apps.md'), {
            id: 'krx3d/lists/tv/apps.md', owner: 'KrX3D', repo: 'lists', path: 'tv/apps.md', ref: null
        });
    });

    it('accepts an @branch suffix', () => {
        const p = parseListPath('KrX3D/lists/apps.txt@dev');
        assert.equal(p.ref, 'dev');
        assert.equal(p.id, 'krx3d/lists/apps.txt@dev');
    });

    it('accepts github.com blob and raw URLs', () => {
        const blob = parseListPath('https://github.com/KrX3D/lists/blob/main/sub/apps.list');
        const raw = parseListPath('https://raw.githubusercontent.com/KrX3D/lists/main/sub/apps.list');
        assert.deepEqual(blob, raw);
        assert.equal(blob.ref, 'main');
        assert.equal(blob.path, 'sub/apps.list');
    });

    it('rejects plain repos and other file types', () => {
        assert.equal(parseListPath('KrX3D/TizenTube'), null);
        assert.equal(parseListPath('KrX3D/lists/apps.json'), null);
        assert.equal(parseListPath(''), null);
        assert.equal(parseListPath('bad owner/x/a.md'), null);
    });
});

describe('parseListText', () => {
    const TEXT = [
        '﻿# My TV apps',
        '<!-- comment -->',
        '- reisxd/TizenTube',
        '* https://github.com/KrX3D/TizenBrew.git  (my fork)',
        '1. `owner/repo`',
        '+ reisxd/tizentube',
        'KrX3D/lists/nested.md',
        'KrX3D/lists/nested.md',
        'not a repo line',
        '',
        '   '
    ].join('\r\n');

    it('collects repos and nested lists, skips comments and duplicates', () => {
        const r = parseListText(TEXT);
        assert.deepEqual(r.repos, ['reisxd/TizenTube', 'KrX3D/TizenBrew', 'owner/repo']);
        assert.deepEqual(r.lists.map(l => l.id), ['krx3d/lists/nested.md']);
    });

    it('copes with empty input', () => {
        assert.deepEqual(parseListText(undefined), { repos: [], lists: [] });
    });
});

describe('fetchAllLists', () => {
    const realFetch = globalThis.fetch;
    afterEach(() => { globalThis.fetch = realFetch; });

    // files: { 'owner/repo/path': text | Error }
    function serve(files) {
        const seen = [];
        globalThis.fetch = url => {
            const m = /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/([^?]+)\?t=\d+$/.exec(url);
            assert.ok(m, 'unexpected URL ' + url);
            const key = m[1] + '/' + m[2] + '/' + m[4];
            seen.push(key + '@' + m[3]);
            const body = files[key];
            if (body === undefined) return Promise.resolve({ ok: false, status: 404 });
            if (body instanceof Error) return Promise.reject(body);
            return Promise.resolve({ ok: true, text: () => Promise.resolve(body) });
        };
        return seen;
    }

    it('follows nested lists and records failures without rejecting', async () => {
        const seen = serve({
            'a/l/top.md': 'a/one\na/l/nested.md\na/l/broken.md',
            'a/l/nested.md': 'a/two'
        });
        const results = await fetchAllLists([list('a/l/top.md')]);
        assert.deepEqual(seen, ['a/l/top.md@HEAD', 'a/l/nested.md@HEAD', 'a/l/broken.md@HEAD']);
        assert.deepEqual(results['a/l/top.md'].repos, ['a/one']);
        assert.deepEqual(results['a/l/nested.md'].repos, ['a/two']);
        assert.deepEqual(results['a/l/broken.md'], { ok: false });
    });

    it('skips nested lists the user disabled and disabled top-level lists', async () => {
        const seen = serve({ 'a/l/top.md': 'a/l/off.md', 'a/l/other.md': 'x/y' });
        await fetchAllLists([
            list('a/l/top.md'),
            list('a/l/off.md', { parent: 'a/l/top.md', enabled: false }),
            list('a/l/other.md', { enabled: false })
        ]);
        assert.deepEqual(seen, ['a/l/top.md@HEAD']);
    });

    it('stops at the nesting depth limit and survives cycles', async () => {
        const seen = serve({
            'a/l/0.md': 'a/l/1.md',
            'a/l/1.md': 'a/l/2.md',
            'a/l/2.md': 'a/l/3.md',
            'a/l/3.md': 'a/l/4.md\na/l/0.md',
            'a/l/4.md': 'x/y'
        });
        await fetchAllLists([list('a/l/0.md')]);
        assert.deepEqual(seen, ['a/l/0.md@HEAD', 'a/l/1.md@HEAD', 'a/l/2.md@HEAD', 'a/l/3.md@HEAD']);
    });

    it('uses the list branch in the URL', async () => {
        const seen = serve({ 'a/l/top.md': '' });
        await fetchAllLists([list('a/l/top.md@dev')]);
        assert.deepEqual(seen, ['a/l/top.md@dev']);
    });
});

describe('applySyncResults', () => {
    const TOP = 'a/l/top.md';
    const NESTED = 'a/l/nested.md';
    const ok = (repos, lists) => ({ ok: true, repos, lists: (lists || []).map(parseListPath) });

    it('adds repos and nested lists from a first sync', () => {
        const r = applySyncResults([], [list(TOP)], {}, { [TOP]: ok(['a/one'], [NESTED]) }, 42);
        assert.deepEqual(r.repoList, ['a/one']);
        assert.deepEqual(r.repoMeta, { 'a/one': { locked: false, sources: [TOP] } });
        const top = r.repoLists.find(l => l.id === TOP);
        assert.equal(top.status, 'ok');
        assert.equal(top.count, 1);
        assert.equal(top.syncedAt, 42);
        const nested = r.repoLists.find(l => l.id === NESTED);
        assert.equal(nested.parent, TOP);
        assert.equal(nested.status, 'pending');
    });

    it('removes a repo that left the list, but keeps locked and hand-added ones', () => {
        const meta = {
            'a/gone': { locked: false, sources: [TOP] },
            'a/locked': { locked: true, sources: [TOP] }
        };
        const r = applySyncResults(['mine/app', 'a/gone', 'a/locked'], [list(TOP)], meta, { [TOP]: ok([]) }, 1);
        assert.deepEqual(r.repoList, ['mine/app', 'a/locked']);
        assert.equal(r.repoMeta['a/gone'], undefined);
        assert.deepEqual(r.repoMeta['a/locked'], { locked: true, sources: [] });
    });

    it('keeps a repo another list still names', () => {
        const OTHER = 'a/l/other.md';
        const meta = { 'a/shared': { locked: false, sources: [TOP, OTHER] } };
        const r = applySyncResults(['a/shared'], [list(TOP), list(OTHER)], meta, { [TOP]: ok([]), [OTHER]: ok(['a/shared']) }, 1);
        assert.deepEqual(r.repoList, ['a/shared']);
        assert.deepEqual(r.repoMeta['a/shared'].sources, [OTHER]);
    });

    it('locks a hand-added repo that a list also names', () => {
        const r = applySyncResults(['Reisxd/TizenTube'], [list(TOP)], {}, { [TOP]: ok(['reisxd/tizentube']) }, 1);
        assert.deepEqual(r.repoList, ['Reisxd/TizenTube']);
        assert.deepEqual(r.repoMeta['Reisxd/TizenTube'], { locked: true, sources: [TOP] });
    });

    it('leaves everything untouched when a list failed to load', () => {
        const meta = { 'a/one': { locked: false, sources: [TOP] } };
        const lists = [list(TOP), list(NESTED, { parent: TOP })];
        const r = applySyncResults(['a/one'], lists, meta, { [TOP]: { ok: false } }, 1);
        assert.deepEqual(r.repoList, ['a/one']);
        assert.equal(r.repoLists.length, 2);
        assert.equal(r.repoLists[0].status, 'error');
        assert.deepEqual(r.repoMeta, meta);
    });

    it('drops a nested list (and its nested lists and repos) the parent no longer names', () => {
        const DEEP = 'a/l/deep.md';
        const lists = [list(TOP), list(NESTED, { parent: TOP }), list(DEEP, { parent: NESTED })];
        const meta = {
            'a/n': { locked: false, sources: [NESTED] },
            'a/d': { locked: false, sources: [DEEP] },
            'a/dl': { locked: true, sources: [DEEP] }
        };
        const r = applySyncResults(['a/n', 'a/d', 'a/dl'], lists, meta, { [TOP]: ok([]) }, 1);
        assert.deepEqual(r.repoLists.map(l => l.id), [TOP]);
        assert.deepEqual(r.repoList, ['a/dl']);
    });

    it('does not touch the input objects', () => {
        const lists = [list(TOP)];
        const meta = { 'a/x': { locked: false, sources: [TOP] } };
        const snapshot = JSON.stringify([lists, meta]);
        applySyncResults(['a/x'], lists, meta, { [TOP]: ok([], [NESTED]) }, 1);
        assert.equal(JSON.stringify([lists, meta]), snapshot);
    });

    it('adds no more than 20 lists', () => {
        const many = Array.from({ length: 25 }, (_, i) => 'a/l/n' + i + '.md');
        const r = applySyncResults([], [list(TOP)], {}, { [TOP]: ok([], many) }, 1);
        assert.equal(r.repoLists.length, 20);
    });
});

describe('removeRepoList / addRepoList', () => {
    const TOP = 'a/l/top.md';
    const NESTED = 'a/l/nested.md';

    it('removing a list removes its nested lists and their unlocked repos', () => {
        const lists = [list(TOP), list(NESTED, { parent: TOP })];
        const meta = {
            'a/t': { locked: false, sources: [TOP] },
            'a/n': { locked: false, sources: [NESTED] },
            'a/k': { locked: true, sources: [NESTED] }
        };
        const r = removeRepoList(['mine/x', 'a/t', 'a/n', 'a/k'], lists, meta, TOP);
        assert.deepEqual(r.repoLists, []);
        assert.deepEqual(r.repoList, ['mine/x', 'a/k']);
    });

    it('adding a nested list again promotes it to top level', () => {
        const lists = [list(TOP), list(NESTED, { parent: TOP, enabled: false })];
        const r = addRepoList(lists, 'https://github.com/a/l/blob/HEAD/nested.md');
        // Different ref -> a new list, not a promotion.
        assert.equal(r.length, 3);
        const promoted = addRepoList(lists, NESTED);
        assert.equal(promoted.length, 2);
        assert.equal(promoted[1].parent, null);
        assert.equal(promoted[1].enabled, true);
    });

    it('rejects input that is not a list file', () => {
        assert.equal(addRepoList([], 'a/repo'), null);
    });
});
