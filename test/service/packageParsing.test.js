// parsePackage on .wgt / .tpk files built in memory, laid out like the
// packages tizenjs and the Tizen Studio produce.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('path');

const SERVICE = join(__dirname, '../../client/services/tizenbrew-installer-service');
const JSZip = require(join(SERVICE, 'node_modules/jszip'));
const { parsePackage } = require(join(SERVICE, 'utils/PackageInstallation.js'));

function zip(files) {
    const z = new JSZip();
    Object.keys(files).forEach(name => z.file(name, files[name]));
    return z.generateAsync({ type: 'nodebuffer' });
}

const WGT_CONFIG = `<?xml version="1.0" encoding="UTF-8"?>
<widget xmlns="http://www.w3.org/ns/widgets" xmlns:tizen="http://tizen.org/ns/widgets" id="http://tizentube.example/" version="1.6.2" viewmodes="maximized">
    <tizen:application id="A2ZSVGVXAj.TizenTube" package="A2ZSVGVXAj" required_version="3.0"/>
    <content src="index.html"/>
    <name>TizenTube</name>
    <tizen:privilege name="http://tizen.org/privilege/application.launch"/>
    <tizen:service id="A2ZSVGVXAj.Service" auto-restart="false" on-boot="false">
        <tizen:content src="service/index.js"/>
    </tizen:service>
</widget>`;

const TPK_MANIFEST = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns="http://tizen.org/ns/packages" api-version="5.5" package="org.example.native" version="2.0.1">
    <profile name="tv-samsung"/>
    <ui-application appid="org.example.native.ui" exec="native" type="capp">
        <label>Native</label>
    </ui-application>
</manifest>`;

describe('parsePackage', () => {
    it('reads IDs and version from a .wgt config.xml', async () => {
        const buf = await zip({ 'config.xml': WGT_CONFIG, 'index.html': '<html></html>', 'service/index.js': '' });
        assert.deepEqual(await parsePackage(buf), {
            packageId: 'A2ZSVGVXAj',
            appId: 'A2ZSVGVXAj.TizenTube',
            version: '1.6.2',
            isWgt: true
        });
    });

    it('reads IDs and version from a .tpk tizen-manifest.xml', async () => {
        const buf = await zip({ 'tizen-manifest.xml': TPK_MANIFEST, 'bin/native': 'x' });
        assert.deepEqual(await parsePackage(buf), {
            packageId: 'org.example.native',
            appId: 'org.example.native.ui',
            version: '2.0.1',
            isWgt: false
        });
    });

    it('falls back to the package ID for a .tpk without ui-application', async () => {
        const manifest = '<manifest xmlns="http://tizen.org/ns/packages" package="org.example.svc" version="1.0.0"><service-application appid="org.example.svc.s"/></manifest>';
        const r = await parsePackage(await zip({ 'tizen-manifest.xml': manifest }));
        assert.equal(r.appId, 'org.example.svc');
        assert.equal(r.packageId, 'org.example.svc');
    });

    it('prefers config.xml when both files are present', async () => {
        const r = await parsePackage(await zip({ 'config.xml': WGT_CONFIG, 'tizen-manifest.xml': TPK_MANIFEST }));
        assert.equal(r.isWgt, true);
        assert.equal(r.appId, 'A2ZSVGVXAj.TizenTube');
    });

    it('returns null for a zip that is not a package', async () => {
        assert.equal(await parsePackage(await zip({ 'readme.txt': 'hi' })), null);
    });

    it('does not take a config.xml from a sub folder', async () => {
        assert.equal(await parsePackage(await zip({ 'res/config.xml': WGT_CONFIG })), null);
    });

    it('rejects data that is not a zip', async () => {
        await assert.rejects(parsePackage(Buffer.from('not a zip')));
    });

    it('rejects a config.xml without tizen:application', async () => {
        const config = '<widget xmlns="http://www.w3.org/ns/widgets" version="1.0.0"><name>x</name></widget>';
        await assert.rejects(parsePackage(await zip({ 'config.xml': config })));
    });
});
