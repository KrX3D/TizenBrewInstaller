// parseApplist lives in the browser script remote/dashboard.js, so it is
// taken from the file text exactly as the browser gets it.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const page = fs.readFileSync(path.join(__dirname, '../../client/services/tizenbrew-installer-service/remote/dashboard.js'), 'utf8');

function pageFunction(name) {
    const start = page.indexOf('function ' + name + '(');
    assert.ok(start >= 0, name + ' not found in dashboard.js');
    const end = page.indexOf('\n}\n', start);
    return new Function('return ' + page.slice(start, end + 2))();
}
const parseApplist = pageFunction('parseApplist');

// Layout of "0 applist" (tab separated, quoted name and app ID).
const APPLIST = [
    '\tApplication List for user 5001',
    '\tUser\'s Application ',
    '\t Name \t AppID ',
    '\t=================================================',
    '\t\'TizenBrew Installer\'\t \'xvvl3S1bTI.TizenBrewInstaller\'',
    '\t\'TizenTube\'\t \'A2ZSVGVXAj.TizenTube\'',
    '\t\'\'\t \'org.example.noname\'',
    '\t\'TizenTube\'\t \'A2ZSVGVXAj.TizenTube\'',
    '\t=================================================',
    ''
].join('\n');

describe('parseApplist (remote page)', () => {
    it('reads name and app ID, skips headers and duplicates', () => {
        assert.deepEqual(parseApplist(APPLIST), [
            { appId: 'xvvl3S1bTI.TizenBrewInstaller', packageId: '', name: 'TizenBrew Installer', version: '', show: true },
            { appId: 'A2ZSVGVXAj.TizenTube', packageId: '', name: 'TizenTube', version: '', show: true },
            { appId: 'org.example.noname', packageId: '', name: 'org.example.noname', version: '', show: true }
        ]);
    });

    it('falls back to a bare dotted ID when a line has no quotes', () => {
        assert.deepEqual(parseApplist('org.tizen.browser\nsome text\n').map(a => a.appId), ['org.tizen.browser']);
    });

    it('returns nothing for empty output', () => {
        assert.deepEqual(parseApplist(''), []);
    });
});
