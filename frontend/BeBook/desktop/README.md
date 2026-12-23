# BeBook Desktop 1.1.0

BeBook Desktop packages the existing Vite site in an Electron window. The renderer is built into `dist`, so the app does not require a browser or an internet connection to load its interface. Backend calls still use the API URL configured for the web build.

Install dependencies with pnpm, then create a Linux AppImage with `pnpm desktop:linux` or a Windows installer with `pnpm desktop:windows`. The artifacts are written to `release/`.

The native window icon is derived from the BeBook SVG favicon. The packaged app starts with a short BeBook loading screen and then opens the local site.
