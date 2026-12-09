# TizenBrew Installer

TizenBrew Installer allows you to install TizenBrew and other Tizen apps easily, with resigning support for Tizen 7+ TVs!

[Discord Server Invite](https://discord.gg/m2P7v8Y2qR)

## Installation

To install TizenBrew Installer, you'll need a PC or a mobile device. Since Samsung has shut down the service for the USB Demo Package creation, the only way is using TizenBrew Installer Desktop.

## TizenBrew Installer Desktop

TizenBrew Installer Desktop is TizenBrew Installer on your PC or (Android only) mobile device. Download the latest release from the [releases section](https://github.com/reisxd/TizenBrewInstaller/releases/latest).

### Using TizenBrew Installer Desktop manually

If you're using Termux or would like to use TizenBrew Installer Desktop manually, you can follow these steps:

1. Install [Node.js](https://nodejs.org/) (on Android, you can use [Termux](https://termux.com/) and install Node.js via `pkg install nodejs`).

2. Install [git](https://git-scm.com/) if you don't have it already (on Android/Termux, use `pkg install git`).

3. Clone the repository using `git clone https://github.com/reisxd/TizenBrewInstaller.git`.

4. Navigate to the `ui` folder using `cd TizenBrewInstaller/client/ui` and run `npm install --force && npm run build`.

5. Navigate to the `tizenbrew-installer-service` folder using `cd ../services/tizenbrew-installer-service` and run `npm install`.

6. Run the application using `node .`.

## Repo lists

Instead of typing repos on the TV, keep them in a text/markdown file on GitHub and add it under Saved Repos > Add repo list (e.g. `owner/repo/repos.md`, optional `@branch`; GitHub file URLs also work).

```
# Comments and blank lines are ignored
reisxd/TizenBrew
- KrX3D/TizenTube        # bullets and trailing notes are fine
someone/else/more-repos.md   # another list: shown nested, removed again if this line is removed
```

- Lists are synced at startup, when the app is resumed and when Saved Repos opens. Repos that appear are added; repos that disappear are removed.
- Repos added by hand, and repos you lock (padlock button), are never removed by a sync. A list that can't be loaded is left untouched.
- Removing a list removes its unlocked repos and any nested lists with them. The eye button disables syncing for a list without removing anything.

## Network ports

| Port | Direction | What | Reachable from the network |
|---|---|---|---|
| TCP 8091 | phone/PC → TV | Installer service. From the network only the browser pages answer: `/remote` (install a .wgt/.tpk or link, install/update saved repos, repo lists, list and uninstall TV apps, TV info, token, backup, [Console](#browser-console)) and `/github-token`. Every action there needs the 6-digit PIN shown on the TV under **Browser access** (also in its QR code, new on every service start); after 5 wrong PINs in a minute it refuses for a minute. Everything else, including the WebSocket API, only answers the TV itself. | Only `/remote` and `/github-token` |
| TCP 4794 | phone/PC → TV | Page for pasting the Samsung certificate JSON while resigning (Tizen 7+). | Yes, while resigning |

Firewall/VLAN rule (e.g. UniFi): allow the phone or PC to reach the TV on TCP 8091 for the browser pages, and on 4794 to resign. Nothing else is needed.

## Browser console

The dashboard at `http://<tv-ip>:8091/remote` has a **Console** page (German UI: **Konsole**, marked beta). It sends one command to the TV's sdb service and shows the text answer. Quick buttons run `0 applist` and `0 getduid`; arrow up/down brings back earlier commands.

- The TV's sdbd decides what runs. Usually only the `0 <command>` forms are allowed (`0 applist`, `0 getduid`, `0 vd_appuninstall <id>` ...); other commands return an error or nothing.
- One line, at most 1000 characters. Commands run one at a time; after 60 seconds the answer so far is returned.
- Every command is written to the dashboard's Log page.
- Developer mode must be on with Host PC IP `127.0.0.1`, otherwise the service has no sdb connection (`errors.debuggingNotEnabled`).

The page calls `POST /remote/api/shell`, which you can also use directly. It needs the PIN (header `X-PIN`, or `pin` in the body or query) like every other `/remote` action:

```sh
curl -s -X POST http://<tv-ip>:8091/remote/api/shell \
  -H 'Content-Type: application/json' -H 'X-PIN: <pin>' \
  -d '{"command":"0 getduid"}'
# {"ok":true,"output":"...","ms":412}
```

| Status | Body `code` | Meaning |
|---|---|---|
| 200 | – | `output` is the raw answer (max. 512 KB), `ms` the run time. |
| 400 | `badCommand` | Empty, longer than 1000 characters, or contains a line break. |
| 403 / 429 | `pin` / `pinLocked` | Wrong PIN / 5 wrong PINs in the last minute. |
| 502 | e.g. `errors.debuggingNotEnabled`, `remote.sdbTimeout` | No sdb connection to the TV. |

## Restart after a self-update (experimental)

Installing the installer over itself closes the app on the TV. Just before that install, the service sends the TV app a `SelfUpdate` event (WebSocket event 12), and the app sets two `tizen.alarm` relaunch alarms, 25 s and 70 s later (`client/ui/src/utils/selfRelaunch.js`). The next start removes the leftover alarm. This applies to every install of the installer's own package on the TV: Saved Repos, dashboard upload or link, and USB.

Whether the alarms survive an update of the same package depends on the firmware. If the app does not come back, start it by hand.

## Permissions

Privileges are declared in `client/config.xml`. The ones the newer features need:

| Privilege | Used for |
|---|---|
| `http://tizen.org/privilege/application.info`, `http://tizen.org/privilege/package.info` | The dashboard's TV apps list (`tizen.application.getAppsInfo`, `tizen.package.getPackagesInfo`). |
| `http://developer.samsung.com/privilege/productinfo` | Model and firmware on the dashboard's TV & service page. |
| `http://tizen.org/privilege/alarm` | The relaunch alarms after a self-update (see above). First release with it: v1.1.62. |

## TV runtime checks

`.github/workflows/tv-runtime-checks.yaml` runs on every PR and push to `main` and fails when a change would break the TVs:

- `utils/RemoteHTMLPage.js` stays one `String.raw` template: exactly two backticks, no `${`.
- The inline scripts of `/remote` and `/github-token` parse as ES5 (Chrome 47).
- The built service bundle (`dist/index.js`) compiles on Node 4.4.3 (Tizen 5.5). This checks syntax only, not runtime APIs such as `Buffer.from`.
- `client/ui/src/lang/en.json` and `de.json` have the same keys.

Run the source checks locally with `npm install --prefix /tmp/tv-checks acorn@8` and `NODE_PATH=/tmp/tv-checks/node_modules node .github/scripts/check-tv-rules.js`.

## CI secrets

The release workflow (`.github/workflows/build-release.yaml`) uses these repository secrets (Settings > Secrets and variables > Actions):

| Secret | Used for |
| --- | --- |
| `GITHUB_TOKEN` | Provided automatically by GitHub. Pushes the version bump/tag and creates the release. |
| `TIZEN_AUTHOR_KEY` | Base64 of the author certificate (`.p12`) that signs the `.wgt`. |
| `TIZEN_AUTHOR_KEY_PW` | Password of that author certificate. |
| `TIZEN_CERT_BUNDLE` | Base64 `tar.gz` holding `distributor/sdk-public/tizen-distributor-signer.p12` from Tizen Studio. `tizenjs` normally downloads it from `download.tizen.org`, which now returns 404, so the workflow restores it into `~/share/.tizen-cert` instead. |

All three Tizen secrets are required. The workflow checks them first and stops with an error naming the missing one, before it bumps the version or tags.

`tizen.js` (reisxd) has no tags, so it is pinned to a commit: `TIZENJS_REF` in the workflow and the `tizen` dependency in `client/services/tizenbrew-installer-service/package.json` (and its lockfile). Change all of them together to update it.

### Creating `TIZEN_CERT_BUNDLE`

Needs Tizen Studio installed (default path `C:\tizen-studio`). In PowerShell:

```powershell
tar -czf "$env:TEMP\tizen-cert.tgz" -C "C:\tizen-studio\tools\certificate-generator\certificates" distributor/sdk-public/tizen-distributor-signer.p12
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:TEMP\tizen-cert.tgz")) | Set-Clipboard
(Get-Clipboard).Length
Remove-Item "$env:TEMP\tizen-cert.tgz"
```

The printed length should be around 3,300 (GitHub's secret limit is 48,000 characters). Paste the clipboard as the secret value. Only this one file is needed because the build runs `tizenjs` with `-p public`.
