// Cheap checks for the rules that break the TVs (run by tv-runtime-checks.yaml).
// Needs `acorn` on NODE_PATH.
'use strict';

const fs = require('fs');
const path = require('path');
const acorn = require('acorn');

const root = path.resolve(__dirname, '..', '..');
const utils = path.join(root, 'client/services/tizenbrew-installer-service/utils');
const langDir = path.join(root, 'client/ui/src/lang');

let failures = 0;
function fail(file, msg, line) {
    failures++;
    // GitHub annotation, shows on the PR diff.
    console.log('::error file=' + path.relative(root, file) + (line ? ',line=' + line : '') + '::' + msg);
}

// 1. The /remote dashboard script is a static file the browser loads as is:
//    it must be ES5 (Chrome 47 on the TV) and dashboard.html must not carry
//    inline scripts that skip this check.
function checkEs5File(file) {
    let src;
    try { src = fs.readFileSync(file, 'utf8'); } catch (e) { fail(file, 'cannot read: ' + e.message); return; }
    try {
        acorn.parse(src, { ecmaVersion: 5, sourceType: 'script' });
    } catch (e) {
        const excerpt = (src.split('\n')[e.loc.line - 1] || '').trim().slice(0, 120);
        fail(file, 'not ES5 (Chrome 47): ' + e.message + ' -> ' + excerpt, e.loc.line);
    }
}
function checkNoInlineScripts(file) {
    const html = fs.readFileSync(file, 'utf8');
    const re = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
    let m;
    while ((m = re.exec(html))) {
        if (m[2].trim()) fail(file, 'inline <script> found; put it in dashboard.js so it is checked as ES5', html.slice(0, m.index).split('\n').length);
    }
}

// 2. Inline scripts of the browser pages must be ES5 (Chrome 47 on the TV).
function checkEs5Scripts(file) {
    let html;
    try {
        delete require.cache[file];
        html = require(file);
    } catch (e) {
        fail(file, 'cannot load module: ' + e.message);
        return;
    }
    if (typeof html !== 'string') { fail(file, 'module does not export a string'); return; }
    // The page starts on the source line with the opening backtick.
    const src = fs.readFileSync(file, 'utf8');
    const pageStartLine = src.slice(0, src.indexOf('`')).split('\n').length;
    const re = /<script[^>]*>([\s\S]*?)<\/script>/gi;
    let m, n = 0;
    while ((m = re.exec(html))) {
        n++;
        try {
            acorn.parse(m[1], { ecmaVersion: 5, sourceType: 'script' });
        } catch (e) {
            const scriptLine = html.slice(0, m.index).split('\n').length;
            const excerpt = (m[1].split('\n')[e.loc.line - 1] || '').trim().slice(0, 120);
            fail(file, 'inline <script> is not ES5 (Chrome 47): ' + e.message + ' -> ' + excerpt,
                pageStartLine + scriptLine + e.loc.line - 2);
        }
    }
    if (n === 0) fail(file, 'no inline <script> found');
}

// 3. en.json and de.json must have the same keys.
function flatten(obj, prefix, out) {
    Object.keys(obj).forEach(function (k) {
        const key = prefix ? prefix + '.' + k : k;
        if (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k])) flatten(obj[k], key, out);
        else out[key] = obj[k];
    });
    return out;
}
function checkLangKeys() {
    const enFile = path.join(langDir, 'en.json');
    const deFile = path.join(langDir, 'de.json');
    let en, de;
    try { en = flatten(JSON.parse(fs.readFileSync(enFile, 'utf8')), '', {}); } catch (e) { fail(enFile, e.message); return; }
    try { de = flatten(JSON.parse(fs.readFileSync(deFile, 'utf8')), '', {}); } catch (e) { fail(deFile, e.message); return; }
    Object.keys(en).forEach(function (k) { if (!(k in de)) fail(deFile, 'missing key "' + k + '" (present in en.json)'); });
    Object.keys(de).forEach(function (k) { if (!(k in en)) fail(enFile, 'missing key "' + k + '" (present in de.json)'); });
    Object.keys(en).forEach(function (k) {
        if (k in de && typeof en[k] === 'string' && en[k] !== '' && de[k] === '') fail(deFile, 'key "' + k + '" is empty');
    });
}

const remoteDir = path.join(root, 'client/services/tizenbrew-installer-service/remote');
checkEs5File(path.join(remoteDir, 'dashboard.js'));
checkNoInlineScripts(path.join(remoteDir, 'dashboard.html'));
checkEs5Scripts(path.join(utils, 'GitHubTokenHTMLPage.js'));
checkLangKeys();

if (failures) {
    console.log(failures + ' TV rule check(s) failed.');
    process.exit(1);
}
console.log('TV rule checks passed: ES5 dashboard and inline scripts, en/de keys.');
