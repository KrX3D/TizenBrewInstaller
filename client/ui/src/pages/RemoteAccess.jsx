import { useContext, useEffect } from 'preact/hooks';
import { GlobalStateContext } from '../components/ClientContext.jsx';
import { useFocusable, setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useTranslation } from 'react-i18next';
import qrcode from 'qrcode-generator';
import { Events } from '../components/WebSocketClient.js';

function QrCode({ text }) {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const svg = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    return <div className="bg-white rounded-lg p-2 w-[24vh] h-[24vh]" dangerouslySetInnerHTML={{ __html: svg }} />;
}

// Shows the address and PIN of the browser page (http://<tv>:8091/remote),
// where a PC or phone can install a file, manage sources and add a token.
export default function RemoteAccess() {
    const { state } = useContext(GlobalStateContext);
    const { t } = useTranslation();
    const { urls, pin } = state.sharedData.remoteAccess || { urls: [], pin: '' };
    // Something focusable keeps the remote's Back/arrow keys working here.
    const { ref, focused } = useFocusable({ focusKey: 'remote-access-card' });

    useEffect(() => {
        if (state.client && state.client.socket && state.client.socket.readyState === WebSocket.OPEN) {
            state.client.send({ type: Events.GitHubTokenAddress });
        }
    }, [state.client]);

    useEffect(() => {
        [60, 200].forEach(delay => setTimeout(() => setFocus('remote-access-card'), delay));
    }, []);

    return (
        <div className="flex flex-col items-center px-4 pt-4 overflow-y-auto" style={{ maxHeight: 'calc(92vh - 8vh)' }}>
            <h1 className="text-2xl font-bold text-violet-400 mb-2 text-center">{t('remoteAccess.title')}</h1>
            <p className="text-slate-400 text-sm mb-4 text-center max-w-3xl">{t('remoteAccess.explain')}</p>

            <div ref={ref} className={`flex flex-wrap justify-center items-center gap-8 bg-gray-900 rounded-3xl p-6 max-w-4xl ${focused ? 'ring-4 ring-violet-400' : ''}`}>
                {urls.length > 0 ? (
                    <>
                        <div className="flex flex-col items-center">
                            <QrCode text={`${urls[0]}?pin=${pin}`} />
                            <p className="mt-2 text-xs text-slate-400 text-center">{t('remoteAccess.scanHint')}</p>
                        </div>
                        <div className="flex flex-col max-w-md">
                            <p className="text-sm text-slate-400">{t('remoteAccess.addressLabel')}</p>
                            {urls.map(url => (
                                <p key={url} className="text-xl text-slate-100 font-mono break-all">{url}</p>
                            ))}
                            <p className="mt-4 text-sm text-slate-400">{t('remoteAccess.pinLabel')}</p>
                            <p className="text-4xl text-emerald-400 font-mono tracking-widest">{pin}</p>
                            <p className="mt-4 text-xs text-slate-500">{t('remoteAccess.pinHint')}</p>
                        </div>
                    </>
                ) : (
                    <p className="text-sm text-slate-500">{t('remoteAccess.noAddress')}</p>
                )}
            </div>
        </div>
    );
}
