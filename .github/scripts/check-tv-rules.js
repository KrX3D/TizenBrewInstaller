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

// 1. RemoteHTMLPage.js is one String.raw template literal: a backtick ends it
//    early and a dollar-brace starts an interpolation.
function checkStringRaw(file) {
    const src = fs.readFileSync(file, 'utf8');
    const ticks = (src.match(/`/g) || []).length;
    if (!/String\.raw`/.test(src)) fail(file, 'must stay a String.raw template literal');
    if (ticks !== 2) fail(file, 'found ' + ticks + ' backticks, expected exactly 2 (open and close of the String.raw template)');
    const lines = src.split('\n');
    lines.forEach(function (line, i) {
        if (line.indexOf('${') !== -1) fail(file, '"${" is not allowed inside the String.raw page', i + 1);
    });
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

const remotePage = path.join(utils, 'RemoteHTMLPage.js');
checkStringRaw(remotePage);
checkEs5Scripts(remotePage);
checkEs5Scripts(path.join(utils, 'GitHubTokenHTMLPage.js'));
checkLangKeys();

if (failures) {
    console.log(failures + ' TV rule check(s) failed.');
    process.exit(1);
}
console.log('TV rule checks passed: String.raw page, ES5 inline scripts, en/de keys.');
