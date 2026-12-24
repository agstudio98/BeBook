# BeBook Desktop 1.1.1

BeBook Desktop opens the deployed BeBook site in a dedicated Electron window. It uses the same live frontend and API as the website, so an internet connection is required.

Install dependencies with pnpm, then create a Linux AppImage with `pnpm desktop:linux` or a Windows installer with `pnpm desktop:windows`. The artifacts are written to `release/`.

The native window icon is derived from the BeBook SVG favicon. The packaged app opens the deployed site and shows a retry option if the server cannot be reached. Links to other websites open in the system browser.
