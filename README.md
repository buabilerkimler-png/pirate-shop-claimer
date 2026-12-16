# Pirate Shop Claimer

Browser extension that scans the Fortnite web Item Shop (`fortnite.com/item-shop`), separates already-owned, paid, and free (`0 V-Bucks`) items, and claims all unclaimed free items in parallel tabs when Pirate Shop Access is active.

Works on **Zen Browser / Firefox** (Manifest V2) and **Chrome / Edge / Brave** (Manifest V3).

## Features

- **Full shop scanner:** Scans the main shop page, horizontal carousels, "Show More" sections, and subpages such as Jam Tracks (`/item-shop/jam-tracks`).
- **Pre-claim breakdown:** Counts and lists `Unclaimed`, `Claimed`, `Owned`, `Paid`, and `Failed` items before starting any purchase. Click any counter in the panel to inspect the items in that category.
- **Bundles-first claiming:** Claims bundles before individual items so included items are not processed twice.
- **Parallel tab pool:** Configurable from `1` visible tab up to `25`, `50`, or `100` parallel background tabs with automatic retry for failed items and chunked tab cleanup.
- **0 V-Bucks safety guard:** Only clicks purchase/confirm buttons verified as `0 V-Bucks` / `Free`, skips real-money packs and Gift buttons, and stops immediately if your V-Bucks balance drops.
- **Bilingual shop detection:** English UI with automatic detection for both English and Turkish Fortnite web shop labels (`Owned` / `VAR`, `Free` / `ÜCRETSİZ`).

## Screenshots

Add screenshots of the extension panel in `docs/screenshots/` and update the links below:

<!--
![Panel Overview](docs/screenshots/panel.png)
![Scan Results](docs/screenshots/scan.png)
-->

## Installation

Download or clone this repository, then load the folder for your browser:

### Zen Browser / Firefox

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**
3. Select `extension/firefox/manifest.json`.

### Chrome / Edge / Brave

1. Open `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
2. Enable **Developer mode** in the top right.
3. Click **Load unpacked** and select the `extension/chromium` folder.

## Usage

1. Activate your Pirate Token in-game first.
2. Open `https://www.fortnite.com/item-shop` and sign in to your Epic Games account.
3. Click the Pirate Token icon in the bottom-right corner to open the panel.
4. Pick your preferred parallel tab count and click **Scan Shop**.
5. Review the counts, then click **Start Claiming**. Press `Esc` or **Stop** at any time to cancel and close all worker tabs.

## Performance Note (50 / 100 Tabs)

- **25 tabs** is the recommended default for most machines.
- **50 tabs** and **100 tabs** significantly speed up large shops, but require high RAM and may trigger temporary Epic Games rate-limiting (handled automatically by the retry pass). Use `10` or `25` tabs if your browser slows down.

## Project Structure

```text
pirate-shop-claimer/
├── extension/
│   ├── firefox/      # Manifest V2 (Zen Browser & Firefox)
│   └── chromium/     # Manifest V3 (Chrome, Edge, Brave)
├── docs/
│   └── screenshots/
├── LICENSE
└── README.md
```

## Disclaimer

This is an unofficial, open-source browser automation utility and is not affiliated with, endorsed by, or connected to Epic Games or Fortnite. It runs entirely locally in your browser without collecting credentials or sending data to external servers. Use at your own risk.

## License

MIT — see [LICENSE](LICENSE) for details.
