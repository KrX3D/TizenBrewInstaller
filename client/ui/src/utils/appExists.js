// Whether an app is (still) installed, used after an uninstall: the shell
// output differs between firmwares, the app registry does not.
// `application` is tizen.application. Returns { data: { exists } } or { error }.
export function checkAppExists(application, appId) {
    try {
        application.getAppInfo(String(appId));
        return { data: { exists: true } };
    } catch (err) {
        if (err && err.name === 'NotFoundError') return { data: { exists: false } };
        // Some firmwares throw a generic "get app info failed" for a
        // missing app: compare with the error for an ID that cannot exist.
        try {
            application.getAppInfo('zz' + Date.now() + '.missing');
        } catch (probe) {
            if (probe && err && probe.name === err.name && probe.message === err.message) return { data: { exists: false } };
        }
        return { error: 'appsFailed: ' + ((err && (err.message || err.name)) || err) };
    }
}
