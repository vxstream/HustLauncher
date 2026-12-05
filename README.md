# Hust:Launcher

Minecraft launcher: Electron, React, TypeScript.

## Run and build
```
npm install
npm run dev          # development
npm run dist:linux   # release/*.AppImage
npm run dist:win     # release/*.exe (build on Windows or via .github/workflows/build.yml)
```

## Friends without port forwarding
The relay is deployed at `https://hust-signal.omnidsaf.workers.dev` and is the default; no setup needed. Redeploy with `cd worker && npx wrangler deploy`.
1. Host: start a world, Esc -> Open to LAN, then Friends -> Share. Send the code to a friend.
2. Friend: Friends -> Join, enter the code, then "Play with auto-connect".

## Microsoft accounts
Needs an Azure app client ID (public client, device code flow enabled). Set `HUST_MS_CLIENT_ID` before starting the launcher or building.

## Skins for offline accounts
Accounts -> skin icon -> choose a 64x64 PNG. The launcher serves it from a local Yggdrasil server through authlib-injector.
