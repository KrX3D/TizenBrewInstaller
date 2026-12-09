// Sample output follows the vd_appinstall / vd_appuninstall format
// ("app_id[...] ... completed/failed", last line "spend time ..."). It is
// not yet captured from the 5.5 / 6.5 TVs: when a TV prints something new,
// add it here as a case.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { findInstallFailure, parseUninstallOutput } = require('../../client/services/tizenbrew-installer-service/utils/shellOutput.js');

const INSTALL_OK = [
    'app_id[A2ZSVGVXAj.TizenTube] install start',
    'app_id[A2ZSVGVXAj.TizenTube] installing[8]',
    'app_id[A2ZSVGVXAj.TizenTube] installing[100]',
    'app_id[A2ZSVGVXAj.TizenTube] install completed',
    'spend time for wascmd is [5730]ms'
].join('\n');

const INSTALL_CERT_FAIL = [
    'app_id[A2ZSVGVXAj.TizenTube] install start',
    'app_id[A2ZSVGVXAj.TizenTube] installing[19]',
    'app_id[A2ZSVGVXAj.TizenTube] install failed[118, -12], reason: Check certificate error : :Invalid certificate chain with certificate in signature.',
    'spend time for wascmd is [1131]ms'
].join('\n');

describe('findInstallFailure', () => {
    it('finds nothing in a successful install', () => {
        assert.equal(findInstallFailure(INSTALL_OK), undefined);
    });

    it('returns the "install failed" line', () => {
        assert.match(findInstallFailure(INSTALL_CERT_FAIL), /^app_id\[A2ZSVGVXAj\.TizenTube\] install failed\[118, -12\].*Check certificate error/);
    });

    it('handles the chunked output installPackage builds (newline after every chunk)', () => {
        const chunked = 'app_id[X.Y] install start\n\napp_id[X.Y] install failed[1], reason: x\n\n';
        assert.equal(findInstallFailure(chunked), 'app_id[X.Y] install failed[1], reason: x');
    });

    it('copes with missing output', () => {
        assert.equal(findInstallFailure(undefined), undefined);
        assert.equal(findInstallFailure(''), undefined);
    });
});

describe('parseUninstallOutput', () => {
    it('treats "uninstall completed" as success', () => {
        const out = [
            'app_id[A2ZSVGVXAj] uninstall start',
            'app_id[A2ZSVGVXAj] uninstalling[50]',
            'app_id[A2ZSVGVXAj] uninstall completed',
            'spend time for wascmd is [1500]ms'
        ].join('\n');
        assert.deepEqual(parseUninstallOutput(out, 'A2ZSVGVXAj'), {
            ok: true,
            text: out,
            line: 'app_id[A2ZSVGVXAj] uninstall completed'
        });
    });

    it('reports the failed line', () => {
        const out = 'app_id[A2ZSVGVXAj] uninstall start\napp_id[A2ZSVGVXAj] uninstall failed[1], reason: not removable\nspend time for wascmd is [90]ms';
        const r = parseUninstallOutput(out, 'A2ZSVGVXAj');
        assert.equal(r.ok, false);
        assert.equal(r.line, 'app_id[A2ZSVGVXAj] uninstall failed[1], reason: not removable');
    });

    for (const sample of [
        'Operation not allowed',
        'app_id[foo.bar] does not exist',
        'package is not installed',
        'Invalid package id',
        'no such app',
        '\nERROR: Error: socket hang up'
    ]) {
        it(`fails on "${sample.trim()}"`, () => {
            assert.equal(parseUninstallOutput(sample, 'foo.bar').ok, false);
        });
    }

    it('treats no output as failed (result unknown)', () => {
        assert.deepEqual(parseUninstallOutput('', 'foo.bar'), { ok: false, text: '', line: '' });
        assert.equal(parseUninstallOutput(undefined, 'foo.bar').ok, false);
        assert.equal(parseUninstallOutput('\0\0', 'foo.bar').ok, false);
    });

    it('strips NUL bytes sdbd sometimes sends', () => {
        const r = parseUninstallOutput('app_id[foo.bar] uninstall completed\0\n', 'foo.bar');
        assert.equal(r.ok, true);
        assert.equal(r.text, 'app_id[foo.bar] uninstall completed');
    });

    it('does not count failure words inside the app ID', () => {
        for (const id of ['ErrorTest.app', 'invalidApp1', 'abc.FailSafe']) {
            const out = `app_id[${id}] uninstall start\napp_id[${id}] uninstall completed\nspend time for wascmd is [100]ms`;
            assert.equal(parseUninstallOutput(out, id).ok, true, id);
        }
    });

    it('ignores a failure word in the app ID printed by package ID', () => {
        // Asked to remove package "pkg1", the TV names the app "pkg1.ErrorApp".
        const out = 'app_id[pkg1.ErrorApp] uninstall completed';
        assert.equal(parseUninstallOutput(out, 'pkg1').ok, true);
    });

    it('does not take the "spend time" line as the result line', () => {
        const r = parseUninstallOutput('app_id[a.b] uninstall completed\nspend time for wascmd is [1]ms', 'a.b');
        assert.equal(r.line, 'app_id[a.b] uninstall completed');
    });
});
