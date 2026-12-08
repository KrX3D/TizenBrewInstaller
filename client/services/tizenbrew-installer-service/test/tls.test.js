"use strict";

// Plain Node test (no framework) so it runs on the TV Node versions too:
// Node 4.4.3 (Tizen 5.5) and Node 12.16.3 (Tizen 6.5).
// Starts an HTTPS server with a self-signed certificate. "localhost" plays the
// Samsung host that may skip checks; "127.0.0.1" plays api.github.com.

const assert = require('assert');
const https = require('https');
const forge = require('node-forge');
const fetch = require('node-fetch');
const tls = require('../utils/tls.js');

assert.notStrictEqual(process.env.NODE_TLS_REJECT_UNAUTHORIZED, '0', 'run without NODE_TLS_REJECT_UNAUTHORIZED=0');

function selfSignedCert() {
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date(Date.now() - 60000);
    cert.validity.notAfter = new Date(Date.now() + 86400000);
    const attrs = [{ name: 'commonName', value: 'localhost' }];
    cert.setSubject(attrs);
    cert.setIssuer(attrs);
    cert.setExtensions([{ name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }] }]);
    cert.sign(keys.privateKey, forge.md.sha256.create());
    return { key: forge.pki.privateKeyToPem(keys.privateKey), cert: forge.pki.certificateToPem(cert) };
}

const results = [];
function check(name, promise) {
    return promise.then(
        () => results.push({ name, ok: true }),
        err => results.push({ name, ok: false, err })
    );
}

const server = https.createServer(selfSignedCert(), (req, res) => {
    res.end(JSON.stringify({ auth: req.headers.authorization || null }));
});

server.listen(0, '127.0.0.1', () => {
    const port = server.address().port;
    const relaxedUrl = 'https://localhost:' + port + '/';
    const strictUrl = 'https://127.0.0.1:' + port + '/';

    tls.scopeCertBypassToHosts(['localhost']);
    // Calling it twice must not wrap the agent twice.
    tls.scopeCertBypassToHosts(['localhost']);

    const noKeepAlive = { headers: { Connection: 'close' } };

    check('Samsung host (relaxed) skips the certificate check',
        fetch(relaxedUrl, noKeepAlive).then(res => assert.strictEqual(res.status, 200))
    ).then(() => check('other hosts keep the certificate check (token request is refused)',
        fetch(strictUrl, { headers: { Authorization: 'Bearer secret', Connection: 'close' } }).then(
            () => { throw new Error('request with a token went through an unchecked certificate'); },
            err => assert.ok(tls.isCertError(err), 'expected a certificate error, got: ' + err.message)
        )
    )).then(() => check('fetchWithCertFallback retries after a certificate error',
        tls.fetchWithCertFallback(fetch, strictUrl, noKeepAlive).then(res => assert.strictEqual(res.status, 200))
    )).then(() => check('fetchWithCertFallback passes other errors through',
        tls.fetchWithCertFallback(fetch, 'https://127.0.0.1:1/', noKeepAlive).then(
            () => { throw new Error('expected a connection error'); },
            err => assert.ok(!tls.isCertError(err), 'unexpected certificate error: ' + err.message)
        )
    )).then(() => {
        server.close();
        let failed = 0;
        results.forEach(r => {
            console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.ok ? '' : ' -> ' + (r.err && r.err.message)));
            if (!r.ok) failed++;
        });
        console.log('node ' + process.version + ': ' + (results.length - failed) + '/' + results.length + ' passed');
        process.exit(failed ? 1 : 0);
    });
});
