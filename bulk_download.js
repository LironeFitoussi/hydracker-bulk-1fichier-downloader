(() => {
  if (window.__hydrackerBulk && window.__hydrackerBulk.running) {
    console.warn('[hydracker-bulk] already running. Call __hydrackerBulk.stop() first.');
    return;
  }

  const CONFIG = {
    perEpisodeDelayMs: 90_000,
    debridTimeoutMs:   60_000,
    pollIntervalMs:    500,
    fromEpisode: null,
    toEpisode:   null,
    dryRun:      false,
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const waitFor = async (predicate, timeoutMs, intervalMs = CONFIG.pollIntervalMs) => {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const v = predicate();
      if (v) return v;
      await sleep(intervalMs);
    }
    throw new Error('waitFor timed out');
  };

  const buildQueue = () => {
    const rows = Array.from(document.querySelectorAll('table[role="grid"] tbody tr[role="row"][aria-rowindex]'));
    const items = [];
    for (const row of rows) {
      const epCell = row.querySelector('td[aria-colindex="1"]');
      if (!epCell) continue;
      const epText = epCell.textContent.trim();
      const epNum = parseInt(epText, 10);
      if (!Number.isFinite(epNum)) continue;
      const btn = row.querySelector('button[aria-label="Download on :host"] img[alt="1fichier.com"]')?.closest('button')
        ?? row.querySelector('td[aria-colindex="9"] button:has(img[alt="1fichier.com"])');
      if (!btn) continue;
      items.push({ episode: epNum, row, button: btn });
    }
    items.sort((a, b) => a.episode - b.episode);
    return items.filter((it) =>
      (CONFIG.fromEpisode == null || it.episode >= CONFIG.fromEpisode) &&
      (CONFIG.toEpisode   == null || it.episode <= CONFIG.toEpisode)
    );
  };

  const findOpenDialog = () =>
    Array.from(document.querySelectorAll('div[role="dialog"][aria-modal="true"]'))
      .find((d) => /Télécharger/.test(d.querySelector('h3')?.textContent ?? ''));

  const findDebridLink = (dialog) =>
    Array.from(dialog.querySelectorAll('a[target="_blank"][href]'))
      .find((a) => /Télécharger maintenant/i.test(a.textContent)
        && /^https:\/\/[a-z0-9-]+\.1fichier\.com\//i.test(a.href));

  const closeDialog = (dialog) => {
    const dismiss = dialog.querySelector('button[aria-label="Dismiss"]');
    if (dismiss) { dismiss.click(); return; }
    const fermer = Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent.trim() === 'Fermer');
    if (fermer) { fermer.click(); return; }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  };

  const state = {
    running: true,
    stopped: false,
    succeeded: [],
    failed: [],
    queue: [],
    currentIndex: 0,
  };

  window.__hydrackerBulk = {
    get running() { return state.running; },
    stop() {
      state.stopped = true;
      console.log('[hydracker-bulk] stop requested — finishing current episode then halting.');
    },
    status() {
      return {
        running: state.running,
        currentIndex: state.currentIndex,
        total: state.queue.length,
        succeeded: state.succeeded.slice(),
        failed: state.failed.slice(),
      };
    },
    config: CONFIG,
  };

  (async () => {
    try {
      state.queue = buildQueue();
      console.log(`[hydracker-bulk] queue: ${state.queue.length} episode(s) — ${state.queue.map((q) => q.episode).join(', ')}`);
      if (CONFIG.dryRun) console.log('[hydracker-bulk] DRY RUN — no clicks will be issued.');

      for (let i = 0; i < state.queue.length; i++) {
        if (state.stopped) { console.log('[hydracker-bulk] stopped by user.'); break; }
        state.currentIndex = i;
        const item = state.queue[i];
        const tag = `ep ${item.episode} (${i + 1}/${state.queue.length})`;
        console.log(`[hydracker-bulk] ${tag} — clicking 1fichier button…`);

        if (CONFIG.dryRun) {
          console.log(`[hydracker-bulk] ${tag} — dry run, would click and wait for debrid link.`);
          state.succeeded.push(item.episode);
          continue;
        }

        try {
          item.button.scrollIntoView({ block: 'center' });
          item.button.click();

          const dialog = await waitFor(findOpenDialog, 10_000);
          console.log(`[hydracker-bulk] ${tag} — dialog opened, waiting for direct link…`);

          const link = await waitFor(() => findDebridLink(dialog), CONFIG.debridTimeoutMs);
          console.log(`[hydracker-bulk] ${tag} — got direct link: ${link.href}`);
          link.click();

          await sleep(800);
          closeDialog(dialog);

          state.succeeded.push(item.episode);
        } catch (err) {
          console.error(`[hydracker-bulk] ${tag} — failed:`, err.message);
          state.failed.push({ episode: item.episode, error: err.message });
          const dlg = findOpenDialog();
          if (dlg) closeDialog(dlg);
        }

        if (i < state.queue.length - 1 && !state.stopped) {
          console.log(`[hydracker-bulk] sleeping ${CONFIG.perEpisodeDelayMs / 1000}s before next episode…`);
          await sleep(CONFIG.perEpisodeDelayMs);
        }
      }
    } finally {
      state.running = false;
      console.log('[hydracker-bulk] done.', {
        succeeded: state.succeeded,
        failed: state.failed,
      });
    }
  })();
})();
