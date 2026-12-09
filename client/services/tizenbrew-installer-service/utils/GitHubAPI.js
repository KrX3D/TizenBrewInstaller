const fetch = require('node-fetch');
const crypto = require('crypto');
const { fetchWithCertFallback } = require('./tls.js');

// Turns a failed GitHub API response into an Error carrying an i18n key the UI
// can show, so a rate limit or a bad token says so instead of "Forbidden".
function gitHubError(response, hasToken) {
    const err = new Error(`GitHub API error: ${response.status} ${response.statusText}`);
    const remaining = response.headers.get('x-ratelimit-remaining');
    const reset = parseInt(response.headers.get('x-ratelimit-reset'), 10);
    if (response.status === 401) {
        err.i18nKey = 'errors.githubBadToken';
        err.i18nArgs = {};
    } else if (response.status === 429 || (response.status === 403 && (remaining === '0' || remaining === null))) {
        err.i18nKey = hasToken ? 'errors.githubRateLimitWithToken' : 'errors.githubRateLimit';
        // The UI formats the time in the TV's local time zone.
        err.i18nArgs = { reset: reset || 0 };
    }
    return err;
}

// Fetches the latest release, or a specific one when a tag is given. The
// optional token raises GitHub's limit from 60 to 5000 requests per hour.
function fetchRelease(repo, tag, token) {
    const url = tag
        ? `https://api.github.com/repos/${repo}/releases/tags/${encodeURIComponent(tag)}`
        : `https://api.github.com/repos/${repo}/releases/latest`;
    const headers = { 'User-Agent': 'TizenBrewInstaller' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    // The token is only ever sent with certificate checks on. Without a
    // token nothing secret goes out, so a certificate error may fall back
    // like the downloads do.
    const request = token ? fetch(url, { headers }) : fetchWithCertFallback(fetch, url, { headers });
    return request
        .then(response => {
            if (!response.ok) {
                throw gitHubError(response, !!token);
            }
            return response.json();
        });
}

// Checks a downloaded release asset against the size and sha256 digest the
// GitHub API reports for it. Downloads may fall back to relaxed TLS, so this
// catches broken or swapped files before they get installed. Assets uploaded
// before GitHub added "digest" (mid 2025) only get the size check.
function verifyAsset(buffer, asset) {
    if (typeof asset.size === 'number' && buffer.length !== asset.size) {
        throw new Error(`Downloaded ${asset.name} has ${buffer.length} bytes, GitHub lists ${asset.size}. The download is broken or was changed.`);
    }
    const match = /^sha256:([0-9a-f]{64})$/i.exec(asset.digest || '');
    if (!match) return;
    const actual = crypto.createHash('sha256').update(buffer).digest('hex');
    if (actual !== match[1].toLowerCase()) {
        throw new Error(`Downloaded ${asset.name} does not match its GitHub sha256 digest (expected ${match[1].toLowerCase()}, got ${actual}). The download is broken or was changed.`);
    }
}

module.exports = {
    fetchRelease,
    verifyAsset
};
