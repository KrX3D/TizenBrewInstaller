const { execSync } = require('child_process');
const xml2js = require('xml2js');
const JSZip = require('jszip');

// Only wascmd is implemented, as pkgcmd (or native apps) are not available in Tizen 3.

// The package ID comes from the package's config.xml / tizen-manifest.xml and
// ends up on a shell command line, so only plain IDs are allowed.
const PACKAGE_ID_RE = /^[\w.-]{3,200}$/;
function isValidPackageId(id) {
    return typeof id === 'string' && PACKAGE_ID_RE.test(id);
}

// Large packages can take a while; past this the install counts as hung.
const INSTALL_TIMEOUT_MS = 180000;

// runShell: the service's sdb shell runner (one command at a time, time limit).
// Without it (Tizen 3 on the TV) wascmd is run directly.
function installPackage(packagePath, id, runShell) {
    if (!isValidPackageId(id)) return Promise.reject(new Error('errors.badPackageId'));
    if (runShell) {
        // vd_appinstall is the wascmd wrapper sdb allows.
        return runShell(`0 vd_appinstall ${id} ${packagePath}`, 'spend time', { timeoutMs: INSTALL_TIMEOUT_MS, failOnTimeout: true })
            .then(output => String(output || ''));
    }
    try {
        return Promise.resolve(execSync(`wascmd -i ${id} -p ${packagePath}`, { encoding: 'utf8', timeout: INSTALL_TIMEOUT_MS }));
    } catch (error) {
        if (error.code === 'ETIMEDOUT') return Promise.reject(new Error('errors.installTimeout'));
        return Promise.resolve(String(error.stdout || error.message));
    }
}

function parsePackage(buffer) {
    // Only WGT packages are supported, as Tizen 3 does not support native apps.
    const parser = new xml2js.Parser();
    return JSZip.loadAsync(buffer)
        .then(zip => {
            const isWgt = Object.keys(zip.files).indexOf('config.xml') !== -1;
            const configXmlFile = isWgt ? zip.files['config.xml'] : zip.files['tizen-manifest.xml'];
            if (configXmlFile) {
                return configXmlFile.async('string')
                    .then(xmlString => parser.parseStringPromise(xmlString))
                    .then(result => {
                        let packageId, appId, version;
                        if (!isWgt) {
                            packageId = result.manifest.$.package;
                            version = result.manifest.$.version;
                            appId = result.manifest['ui-application']?.[0]?.$?.appid || packageId;
                        } else {
                            packageId = result.widget['tizen:application'][0].$.package;
                            appId = result.widget['tizen:application'][0].$.id;
                            version = result.widget.$.version;
                        }
                        return {
                            packageId,
                            appId,
                            version,
                            isWgt
                        };
                    });
            } else {
                return null;
            }
        });
}

module.exports = {
    installPackage,
    isValidPackageId,
    parsePackage
};