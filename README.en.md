# Hust:Launcher

![Hust:Launcher](build/icon.png)

**Hust:Launcher** is a dark Minecraft launcher for Windows and Linux with Vanilla, Fabric, Quilt, Forge and NeoForge support.

![Home screen](docs/screenshots/home.png)

![Settings](docs/screenshots/settings.png)

> The main UI is Russian-first. Russian documentation: [README.md](README.md).

## Features

- Launch Vanilla, Fabric, Quilt, Forge and NeoForge instances.
- Install Minecraft versions from the official version manifest, including modern 26.x versions.
- Offline, Ely.by and Microsoft accounts.
- Install and manage mods, resource packs, shaders and datapacks through Modrinth.
- 3D instance icons made from real Minecraft textures.
- Offline-account skins through a local authlib-injector/Yggdrasil server.
- Live launch output and a dedicated Logs page.
- Stop a running game from its instance card.
- System tray support: closing the window hides the launcher while Minecraft keeps running.
- OTA updates through GitHub Releases.
- Friend play through a relay without port forwarding.
- Windows Setup/Portable and Linux AppImage, `.deb`, `.rpm` and Arch `.pkg.tar.zst` packages.

## Download

Open the latest release page:

**<https://github.com/vxstream/HustLauncher/releases/latest>**

For version 1.0.10:

| Platform | File | Choose it when |
|---|---|---|
| Windows | `HustLauncher-Setup-1.0.10.exe` | you want a normal installation and shortcuts |
| Windows | `HustLauncher-Portable-1.0.10.exe` | you want to run without an installer |
| Linux | `HustLauncher-1.0.10-x86_64.AppImage` | you want the most universal option |
| Debian/Ubuntu | `HustLauncher-1.0.10-amd64.deb` | you use APT or a graphical package center |
| Fedora/RHEL | `HustLauncher-1.0.10-x86_64.rpm` | you use RPM/DNF |
| Arch/Manjaro | `HustLauncher-1.0.10-x64.pkg.tar.zst` | you use pacman |

## Installation

### Windows — Setup

1. Download `HustLauncher-Setup-*.exe` from Releases.
2. Run it. If SmartScreen shows a warning, verify that the file came from the official repository, then choose **More info → Run anyway**.
3. Select the installation directory.
4. Start Hust:Launcher from the Start menu or desktop shortcut.

### Windows — Portable

1. Download `HustLauncher-Portable-*.exe`.
2. Put it in a convenient directory.
3. Run it directly.

The portable executable does not need an installer. Minecraft data and settings are still stored in the current Windows user's profile.

### Linux — AppImage

```bash
chmod +x HustLauncher-*-x86_64.AppImage
./HustLauncher-*-x86_64.AppImage
```

You can move the AppImage to `~/Applications` or `/opt` and create a desktop shortcut if desired.

### Debian and Ubuntu — `.deb`

```bash
sudo apt install ./HustLauncher-*-amd64.deb
```

Then find **Hust Launcher** in the applications menu or run:

```bash
hust-launcher
```

### Fedora, RHEL and compatible systems — `.rpm`

```bash
sudo dnf install ./HustLauncher-*-x86_64.rpm
```

### Arch and Manjaro — `.pkg.tar.zst`

```bash
sudo pacman -U ./HustLauncher-*-x64.pkg.tar.zst
```

## One-command installation

If you do not want to download a file manually, use one of the commands below. They download the latest published release from GitHub and install it. They do not execute a remote shell script through `curl | sh`; only the published application package is downloaded.

### Arch and Manjaro

```bash
tmpdir="$(mktemp -d)" && trap 'rm -rf "$tmpdir"' EXIT && curl -fL --retry 3 -o "$tmpdir/hust-launcher.pkg.tar.zst" "https://github.com/vxstream/HustLauncher/releases/latest/download/HustLauncher-1.0.11-x64.pkg.tar.zst" && sudo pacman -U --noconfirm "$tmpdir/hust-launcher.pkg.tar.zst"
```

### Debian and Ubuntu

```bash
tmpdir="$(mktemp -d)" && trap 'rm -rf "$tmpdir"' EXIT && curl -fL --retry 3 -o "$tmpdir/hust-launcher.deb" "https://github.com/vxstream/HustLauncher/releases/latest/download/HustLauncher-1.0.11-amd64.deb" && sudo apt install -y "$tmpdir/hust-launcher.deb"
```

### Fedora and RHEL

```bash
tmpdir="$(mktemp -d)" && trap 'rm -rf "$tmpdir"' EXIT && curl -fL --retry 3 -o "$tmpdir/hust-launcher.rpm" "https://github.com/vxstream/HustLauncher/releases/latest/download/HustLauncher-1.0.11-x86_64.rpm" && sudo dnf install -y "$tmpdir/hust-launcher.rpm"
```

### AppImage without system installation

```bash
mkdir -p "$HOME/Applications" && curl -fL --retry 3 -o "$HOME/Applications/HustLauncher.AppImage" "https://github.com/vxstream/HustLauncher/releases/latest/download/HustLauncher-1.0.11-x86_64.AppImage" && chmod +x "$HOME/Applications/HustLauncher.AppImage" && "$HOME/Applications/HustLauncher.AppImage"
```

> The URLs above use the current version, `1.0.11`. GitHub asset names include the version number, so the command must be updated when a newer release is published. Once installed, in-app OTA updates work automatically.

On Windows, open PowerShell and run:

```powershell
$url = "https://github.com/vxstream/HustLauncher/releases/latest/download/HustLauncher-Setup-1.0.11.exe"; $file = Join-Path $env:TEMP "HustLauncher-Setup.exe"; Invoke-WebRequest $url -OutFile $file; Start-Process $file -Wait
```

## First launch

1. Open **Accounts → Add account**.
2. Select an account type:
   - **Offline** — choose a nickname without Microsoft authentication;
   - **Ely.by** — use your Ely.by credentials;
   - **Microsoft** — sign in with a device code.
3. Go to **Instances → Create instance**.
4. Choose a name, Minecraft version, loader and loader version.
5. Select an instance icon.
6. Press **Play**.

The first launch downloads the version JSON, libraries, assets and a suitable Java runtime. This can take a few minutes.

## Using instances

### Launching and stopping

- **Play** starts the selected instance.
- The **Launching Minecraft** dialog shows preparation stages and a live log.
- After Minecraft is confirmed to be running, the preparation dialog closes and the instance card changes to **Stop**.
- Stopping terminates Minecraft but does not close the launcher.
- Closing the launcher window hides it in the system tray. Minecraft continues running independently.
- Restore the launcher by clicking its tray icon or choosing **Show Hust:Launcher**.

### Mods and content

Open an instance and choose one of these tabs:

- **Mods** — Fabric/Forge/NeoForge/Quilt mods;
- **Resource packs**;
- **Shaders**;
- **Datapacks**.

Search uses Modrinth. Check compatibility with both the Minecraft version and the instance loader before installing. Installed files can be enabled, disabled, removed and updated.

### Skins

1. Open **Accounts**.
2. Click the skin button for an account.
3. Choose a 64×64 or 64×32 PNG.
4. Select the `default` or `slim` model.

For offline accounts, the skin is served by a local Yggdrasil/authlib-injector server. This does not modify an official Mojang/Microsoft account.

### Playing with friends without port forwarding

1. The host starts a Minecraft world.
2. Open **Esc → Open to LAN** in Minecraft.
3. In the launcher, open **Friends → Share**.
4. Send the room code to the friend.
5. The friend opens **Friends → Join**, enters the code and presses **Play with auto-connect**.

This uses a relay server and does not require router configuration. Both players should use compatible Minecraft and mod versions.

## OTA updates

When a new version is available, the launcher shows an update dialog. Press **Update now** and wait for the download and restart.

If automatic checks are disabled, enable **Settings → Check for updates**. Releases are published at <https://github.com/vxstream/HustLauncher/releases>.

## Logs and troubleshooting

- Recent startup lines appear in the **Launching Minecraft** dialog.
- Full accumulated output is available on the **Logs** page.
- The log for an instance is stored at `logs/launcher-last.log` inside its instance directory.

If the game does not start:

1. Open **Logs** and find the first error, not just the final line.
2. Check the Java setting. The launcher normally selects Java automatically.
3. Check free disk space and network access.
4. Make sure mods match the loader and Minecraft version.
5. Temporarily disable recently installed mods.
6. When reporting the issue, attach `launcher-last.log`, launcher version, OS, Minecraft version and loader type.

## Data locations

### Linux

```text
~/.config/HustLauncher/
```

### Windows

```text
%APPDATA%/HustLauncher/
```

This directory contains accounts, versions, libraries, assets, settings, instances and logs. Close the launcher through the tray menu before manually moving or deleting data.

## Building from source

Node.js 22+ and npm are required.

```bash
git clone https://github.com/vxstream/HustLauncher.git
cd HustLauncher
npm ci
npm run typecheck
npm run build
```

Development mode:

```bash
npm run dev
```

Local packaging:

```bash
npm run dist:linux
npm run dist:win
```

Windows artifacts are normally built by GitHub Actions. Microsoft sign-in requires `HUST_MS_CLIENT_ID` at build time: use a public Azure client with Device Code Flow enabled.

## Contributing

1. Create a fork and a feature branch.
2. Make your change.
3. Run `npm run typecheck` and `npm run build`.
4. Open a pull request describing the problem and how you tested it.

## How this project was created

Hust:Launcher was created using a **vibe coding** workflow with **Claude Sonnet 5.5** and **GPT-6 Luna**. Changes are reviewed, built and tested in the repository before releases are published.

## License

This project is distributed under the MIT License.
