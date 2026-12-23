# BeBook Desktop 1.1.0

BeBook Desktop opens the deployed BeBook site in a dedicated Electron window. It uses the same live frontend and API as the website, so an internet connection is required.

Install dependencies with pnpm, then create a Linux AppImage with `pnpm desktop:linux` or a Windows installer with `pnpm desktop:windows`. The artifacts are written to `release/`.

The native window icon is derived from the BeBook SVG favicon. The packaged app starts with a short BeBook loading screen and then opens the site. Links to other websites open in the system browser.
