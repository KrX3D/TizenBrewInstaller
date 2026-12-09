"use strict";

const https = require('https');

// Hosts whose certificates are not checked. svdca.samsungqbe.com had an
// expired certificate Samsung never fixed, and the Samsung certificate flow
// also downloads from download.tizen.org, which older TVs could not verify.
// Every other host, including api.github.com with the saved GitHub token,
// keeps normal certificate checks.
const RELAXED_HOSTS = ['svdca.samsungqbe.com', 'download.tizen.org'];

function hostOf(options) {
    const host = String(options.servername || options.hostname || options.host || '').toLowerCase();
    return host.replace(/:\d+$/, '');
}

// The tizen library calls node-fetch without an agent, so its requests use
// https.globalAgent. Patch that instance: replacing https.globalAgent does not
// work on Node 4 (Tizen 5.5), where https.request keeps its own reference.
function scopeCertBypassToHosts(hosts, agent) {
    agent = agent || https.globalAgent;
    if (agent.__certBypassHosts) return;
    agent.__certBypassHosts = hosts;
    const original = agent.createConnection;
    agent.createConnection = function (options) {
        const args = Array.prototype.slice.call(arguments);
        if (options && typeof options === 'object' && hosts.indexOf(hostOf(options)) !== -1) {
            args[0] = Object.assign({}, options, { rejectUnauthorized: false });
        }
        return original.apply(this, args);
    };
}

function isCertError(err) {
    const msg = String(err && err.message || err);
    return /certificate|unable to get local issuer|self signed|unable to verify/i.test(msg);
}

// Tries a normal, checked request first and only retries without certificate
// checks when the first attempt failed on the certificate. Use it only for
// requests that carry no secrets.
function fetchWithCertFallback(fetch, url, options) {
    return fetch(url, options).catch(err => {
        if (!isCertError(err)) throw err;
        console.warn('[TLS fallback] Retrying with relaxed certificate validation for:', url);
        return fetch(url, Object.assign({}, options, {
            agent: new https.Agent({ rejectUnauthorized: false })
        }));
    });
}

module.exports = {
    RELAXED_HOSTS,
    scopeCertBypassToHosts,
    isCertError,
    fetchWithCertFallback
};
