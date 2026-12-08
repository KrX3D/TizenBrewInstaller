// Reading the text that vd_appinstall / vd_appuninstall (sdb) and wascmd
// (Tizen 3) print. The wording differs between firmwares, so these are
// pattern matches; test/service/shellOutput.test.js holds sample output.

const UNINSTALL_FAIL = /fail|error|not allowed|not removable|invalid|no such|not installed|not exist/i;

// First "install failed" line of an install, or undefined when it worked.
function findInstallFailure(result) {
    return String(result || '').split('\n').filter(line => line.indexOf('install failed') !== -1)[0];
}

// ok is a guess only: the remote page double-checks with the TV app whether
// the app is gone. The app ID itself is ignored when looking for failure
// words, so an app called e.g. "ErrorTest" does not count as failed.
function parseUninstallOutput(output, id) {
    const text = String(output || '').replace(/\0/g, '').trim();
    const withoutId = line => (id ? line.split(id).join('') : line).replace(/app_?id\[[^\]]*\]/gi, '');
    const lines = text.split('\n').map(l => l.trim()).filter(l => l && !/^spend time/i.test(l));
    const failedLines = lines.filter(l => UNINSTALL_FAIL.test(withoutId(l)));
    const line = failedLines[0] || lines.slice(-1)[0] || '';
    return { ok: !!text && failedLines.length === 0, text, line };
}

module.exports = {
    findInstallFailure,
    parseUninstallOutput
};
