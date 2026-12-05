import i18next from 'i18next';
import { recordInstalledAppId } from '../utils/versionInfo.js';
import { getGitHubToken, setGitHubToken, formatResetTime } from '../utils/githubToken.js';
import { onInstallProgress, onInstallResult, onInstallError, onInstallFatal } from '../utils/installQueue.js';
import { runRemoteRequest } from '../utils/remoteRequests.js';
import { scheduleRelaunch } from '../utils/selfRelaunch.js';

const Events = {
    InstallPackage:           1,
    NavigateDirectory:        2,
    Error:                    3,
    InstallationStatus:       4,
    DeleteConfiguration:      5,
    ConnectToTV:              6,
    InstallFile:              7,
    GitHubTokenAddress:       8,
    GitHubToken:              9,
    RemoteInstall:            10,
    RemoteSources:            11,
    SelfUpdate:               12,
};

// The service sends either a plain string (often an i18n key) or
// { key, args } for errors that need values, e.g. the rate-limit reset time.
function errorText(payload) {
    if (payload && typeof payload === 'object' && payload.key) {
        const args = Object.assign({}, payload.args);
        if (args.reset !== undefined) args.time = formatResetTime(args.reset) || '?';
        return i18next.t(payload.key, args);
    }
    return i18next.t(payload);
}

class Client {
    constructor(context) {
        this.context = context;
        this.socket = new WebSocket('ws://localhost:8091');
        this.socket.onopen = this.onOpen.bind(this);
        this.socket.onmessage = this.onMessage.bind(this);
        this.socket.onerror = () => location.reload();
    }

    onOpen() {}

    onMessage(event) {
        const data = JSON.parse(event.data);
        const { type, payload } = data;
        const toast = window.__globalToast;

        switch (type) {
            case Events.InstallPackage: {
                const requiresResigning = payload.response === 2;
                if (requiresResigning) {
                    onInstallFatal(i18next.t('queue.needsCertificate'));
                    this.context.dispatch({ type: 'SET_QR_CODE', payload: true });
                } else if (payload.response === 0) {
                    if (payload.packageInfo?.appId && this.lastInstallUrl && this.lastInstallUrl !== 'reisxd/TizenBrewInstaller') {
                        recordInstalledAppId(this.lastInstallUrl, payload.packageInfo.appId);
                        this.context.dispatch({ type: 'REFRESH_VERSIONS' });
                    }

                    const installFailedLine = payload.result.split('\n').find(line => line.includes('install failed'));
                    onInstallResult(!installFailedLine, installFailedLine);
                    if (installFailedLine) {
                        this.context.dispatch({
                            type: 'SET_ERROR',
                            payload: { message: i18next.t('installStatus.installFailed', { line: installFailedLine }), disappear: false }
                        });
                        if (installFailedLine.includes('Check certificate error')) {
                            this.send({ type: Events.DeleteConfiguration });
                        }
                    }
                } else {
                    this.context.dispatch({ type: 'SET_QR_CODE', payload: false });
                }
                break;
            }
            case Events.NavigateDirectory: {
                this.context.dispatch({ type: 'SET_DIRECTORY', payload });
                break;
            }
            case Events.Error: {
                const message = errorText(payload);
                onInstallError(message);
                this.context.dispatch({
                    type: 'SET_ERROR',
                    payload: { message, disappear: false }
                });
                break;
            }
            case Events.GitHubTokenAddress: {
                this.context.dispatch({ type: 'SET_GITHUB_TOKEN_URLS', payload: payload.urls || [] });
                this.context.dispatch({ type: 'SET_REMOTE_ACCESS', payload: { urls: payload.remoteUrls || [], pin: payload.pin || '' } });
                break;
            }
            // A .wgt/.tpk uploaded from the browser page: install it like a USB file.
            case Events.SelfUpdate: {
                // The installer is about to replace itself and will be closed.
                scheduleRelaunch();
                break;
            }
            case Events.RemoteInstall: {
                if (!payload || !payload.path) break;
                if (toast) toast.info(i18next.t('remoteAccess.installToast', { name: payload.name || '' }), 5000);
                this.send({ type: Events.InstallPackage, payload: { url: payload.path } });
                break;
            }
            case Events.RemoteSources: {
                const id = payload && payload.id;
                runRemoteRequest(payload || {}, this, Events.InstallPackage)
                    .catch(err => ({ error: String((err && err.message) || err) }))
                    .then(reply => this.send({ type: Events.RemoteSources, payload: { id, ...reply } }));
            }
            case Events.GitHubToken: {
                if (payload && payload.token) {
                    setGitHubToken(payload.token);
                    if (toast) toast.success(i18next.t('githubToken.receivedToast'), 5000);
                    // Re-check versions now that the limit is higher.
                    this.context.dispatch({ type: 'REFRESH_VERSIONS' });
                }
                break;
            }
            case Events.InstallationStatus: {
                this.context.dispatch({ type: 'SET_STATE', payload });
                onInstallProgress();
                if (payload === 'installStatus.installed') {
                    this.context.dispatch({ type: 'REFRESH_VERSIONS' });
                }
                break;
            }
            case Events.ConnectToTV: {
                this.context.dispatch({ type: 'SET_CONNECTED_TO_TV', payload: payload.success });
                if (!payload.success) {
                    this.context.dispatch({
                        type: 'SET_ERROR',
                        payload: { message: payload.error, disappear: false }
                    });
                }
                break;
            }
        }
    }

    send(data) {
        if (data.type === Events.InstallPackage) {
            this.lastInstallUrl = data.payload?.url;
            const token = getGitHubToken();
            if (token && data.payload) data = { ...data, payload: { ...data.payload, githubToken: token } };
        }
        this.socket.send(JSON.stringify(data));
    }
}

export { Events };
export default Client;
