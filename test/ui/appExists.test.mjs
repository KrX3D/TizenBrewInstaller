// checkAppExists with stand-ins for tizen.application that throw the way
// the different firmwares do.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkAppExists } from '../../client/ui/src/utils/appExists.js';

function tizenError(name, message) {
    const e = new Error(message);
    e.name = name;
    return e;
}

// installed: IDs getAppInfo knows. missing(id): the error it throws otherwise.
function fakeApplication(installed, missing) {
    const calls = [];
    return {
        calls,
        getAppInfo(id) {
            calls.push(id);
            if (installed.indexOf(id) >= 0) return { id, name: id };
            throw missing(id);
        }
    };
}

describe('checkAppExists', () => {
    it('reports an installed app', () => {
        const app = fakeApplication(['A2ZSVGVXAj.TizenTube'], () => tizenError('NotFoundError', 'x'));
        assert.deepEqual(checkAppExists(app, 'A2ZSVGVXAj.TizenTube'), { data: { exists: true } });
    });

    it('reports a missing app on NotFoundError without probing', () => {
        const app = fakeApplication([], () => tizenError('NotFoundError', 'Application not found'));
        assert.deepEqual(checkAppExists(app, 'A2ZSVGVXAj.TizenTube'), { data: { exists: false } });
        assert.equal(app.calls.length, 1);
    });

    it('reports a missing app when the firmware throws a generic "get app info failed"', () => {
        const app = fakeApplication([], () => tizenError('UnknownError', 'get app info failed'));
        assert.deepEqual(checkAppExists(app, 'A2ZSVGVXAj.TizenTube'), { data: { exists: false } });
        assert.equal(app.calls.length, 2);
        assert.match(app.calls[1], /^zz\d+\.missing$/);
    });

    it('reports an error when the generic error differs from the probe error', () => {
        const app = fakeApplication([], id => id.indexOf('.missing') > 0
            ? tizenError('UnknownError', 'get app info failed')
            : tizenError('SecurityError', 'Permission denied'));
        assert.deepEqual(checkAppExists(app, 'A2ZSVGVXAj.TizenTube'), { error: 'appsFailed: Permission denied' });
    });

    it('reports an error when the probe does not throw', () => {
        let first = true;
        const app = {
            getAppInfo() {
                if (first) { first = false; throw tizenError('UnknownError', 'get app info failed'); }
                return {};
            }
        };
        assert.deepEqual(checkAppExists(app, 'x.y'), { error: 'appsFailed: get app info failed' });
    });

    it('passes the ID as a string', () => {
        const app = fakeApplication(['123'], () => tizenError('NotFoundError', 'x'));
        assert.deepEqual(checkAppExists(app, 123), { data: { exists: true } });
        assert.equal(app.calls[0], '123');
    });
});
