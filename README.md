# hydracker-bulk-1fichier-downloader

A console snippet that walks every row of a series table, clicks the **1fichier** action, waits for the debrid modal's "Télécharger maintenant" link, and clicks it — one episode at a time, in ascending episode order.

The actual download is handled by Chrome silently, into your default Downloads folder.

## Prerequisite (one time)

Open `chrome://settings/downloads` and make sure **"Ask where to save each file before downloading"** is **OFF**. With this off, Chrome saves directly to the default location with no popup.

## Usage

1. Open the series page in Chrome and log in if needed.
2. Press **F12** → **Console** tab.
3. Paste the entire contents of [bulk_download.js](bulk_download.js) and press Enter.

The snippet logs the planned queue (e.g. `ep 1, 2, 3, …`), then processes them sequentially.

## Tuning

Edit the `CONFIG` block at the top of `bulk_download.js` before pasting:

| Key | Default | What it does |
|---|---|---|
| `perEpisodeDelayMs` | `90_000` | Pause between episodes. Increase if 1fichier rate-limits you or if downloads are very large. |
| `debridTimeoutMs` | `60_000` | Max time to wait for the modal's direct link to appear. |
| `pollIntervalMs` | `500` | How often to re-check the DOM while waiting. |
| `fromEpisode` | `null` | Skip episodes below this number. |
| `toEpisode` | `null` | Skip episodes above this number. |
| `dryRun` | `false` | Log the plan without clicking anything. |

## Controls (run these in the console at any time)

```js
__hydrackerBulk.status();   // current progress, succeeded[], failed[]
__hydrackerBulk.stop();     // halt after the current episode
```

## Recommended first run

1. Paste with `dryRun: true` — confirm the queue lists every episode in ascending order.
2. Re-paste with `dryRun: false` and `toEpisode: 1` (or whatever the lowest episode is) — verify exactly one file lands in Downloads.
3. Re-paste with no range and let it run.
