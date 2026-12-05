// Installing the installer over itself closes the app. Before that happens,
// ask the system to start it again: two alarms in case the install is slow.
// The fresh instance removes the leftover alarm on start (clearRelaunch).
// Experimental: whether alarms survive the package update depends on the firmware.
var DELAYS = [25, 70];

function hasAlarm() {
    return typeof tizen !== 'undefined' && tizen.alarm && tizen.application;
}

export function scheduleRelaunch() {
    if (!hasAlarm()) return false;
    try {
        var appId = tizen.application.getAppInfo().id;
        tizen.alarm.removeAll();
        DELAYS.forEach(function(seconds) {
            tizen.alarm.add(new tizen.AlarmRelative(seconds), appId);
        });
        return true;
    } catch (err) {
        console.error('Could not schedule relaunch:', err);
        return false;
    }
}

export function clearRelaunch() {
    if (!hasAlarm()) return;
    try { tizen.alarm.removeAll(); } catch (_) {}
}
