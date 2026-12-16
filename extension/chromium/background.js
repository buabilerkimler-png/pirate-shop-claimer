/* Pirate Shop Claimer — Up to 100-Tab Parallel Scan & Claim Engine */
const IS_FIREFOX = typeof browser !== "undefined" && typeof browser.runtime !== "undefined";

let state = {
  running: false,
  paused: false,
  cancelled: false,
  phase: "idle",
  shopTabId: null,
  workerTabIds: [],
  initialVbucks: null,
  emergencyStopped: false,
  nextClickAllowedAt: 0
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function canonicalItemPath(url) {
  try {
    let p = new URL(url).pathname.replace(/\/+$/, "").toLowerCase();
    const idx = p.indexOf("/item-shop");
    if (idx !== -1) p = p.slice(idx);
    return p;
  } catch (_) {
    return String(url || "").split("?")[0].split("#")[0].replace(/\/+$/, "").toLowerCase();
  }
}

function isDetailPath(path) {
  const parts = String(path || "").split("/").filter(Boolean);
  const idx = parts.indexOf("item-shop");
  if (idx === -1 || parts.length <= idx + 1) return false;
  const last = parts[parts.length - 1];
  const catOnly = new Set([
    "item-shop", "view-all", "search", "vbucks", "v-bucks", "crew",
    "bundles", "outfits", "emotes", "jam-tracks", "cars", "instruments",
    "kicks", "lego-kits", "wraps", "pickaxes", "gliders", "back-blings",
    "tracks", "special-offers", "packs"
  ]);
  return !catOnly.has(last);
}

function sendToTab(tabId, message) {
  if (IS_FIREFOX) {
    return browser.tabs.sendMessage(tabId, message).catch((err) => ({
      __transportError: err && err.message ? err.message : String(err)
    }));
  }
  return new Promise((resolve) => {
    try {
      chrome.tabs.sendMessage(tabId, message, (resp) => {
        if (chrome.runtime && chrome.runtime.lastError) {
          resolve({ __transportError: chrome.runtime.lastError.message });
        } else {
          resolve(resp || null);
        }
      });
    } catch (err) {
      resolve({ __transportError: String(err) });
    }
  });
}

function getTab(tabId) {
  if (IS_FIREFOX) {
    return browser.tabs.get(tabId).catch(() => null);
  }
  return new Promise((resolve) => {
    try {
      chrome.tabs.get(tabId, (tab) => {
        if (chrome.runtime && chrome.runtime.lastError) resolve(null);
        else resolve(tab || null);
      });
    } catch (_) {
      resolve(null);
    }
  });
}

function createTab(opts) {
  if (IS_FIREFOX) {
    return browser.tabs.create(opts);
  }
  return new Promise((resolve, reject) => {
    chrome.tabs.create(opts, (tab) => {
      if (chrome.runtime && chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(tab);
      }
    });
  });
}

function updateTab(tabId, opts) {
  if (IS_FIREFOX) {
    return browser.tabs.update(tabId, opts);
  }
  return new Promise((resolve, reject) => {
    chrome.tabs.update(tabId, opts, (tab) => {
      if (chrome.runtime && chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(tab);
      }
    });
  });
}

function removeTabsBatch(tabIds) {
  if (!tabIds.length) return Promise.resolve();
  if (IS_FIREFOX) {
    return browser.tabs.remove(tabIds).catch(() =>
      Promise.all(tabIds.map((id) => browser.tabs.remove(id).catch(() => {})))
    );
  }
  return new Promise((resolve) => {
    try {
      chrome.tabs.remove(tabIds, () => resolve());
    } catch (_) {
      resolve();
    }
  });
}

// Chunked tab teardown so closing 50-100 tabs never stalls the browser UI
async function cleanupWorkers(pool) {
  const ids = new Set(state.workerTabIds);
  if (Array.isArray(pool)) {
    for (const w of pool) {
      if (w && w.tabId != null) ids.add(w.tabId);
    }
  }
  state.workerTabIds = [];
  const list = Array.from(ids);
  for (let i = 0; i < list.length; i += 20) {
    await removeTabsBatch(list.slice(i, i + 20));
    if (i + 20 < list.length) await sleep(60);
  }
}

async function navigateWorker(workerObj, url, visibleMode) {
  const makeActive = Boolean(visibleMode);
  let prevPath = "";
  if (workerObj.tabId != null) {
    const existing = await getTab(workerObj.tabId);
    if (existing) {
      prevPath = canonicalItemPath(existing.url || "");
      try {
        await updateTab(workerObj.tabId, { url, active: makeActive });
        return { tabId: workerObj.tabId, prevPath };
      } catch (_) {
        const deadId = workerObj.tabId;
        state.workerTabIds = state.workerTabIds.filter((id) => id !== deadId);
        workerObj.tabId = null;
      }
    } else {
      workerObj.tabId = null;
    }
  }
  const tab = await createTab({ url, active: makeActive });
  workerObj.tabId = tab.id;
  state.workerTabIds.push(tab.id);
  return { tabId: tab.id, prevPath: "" };
}

async function waitUntilTabReadyForItem(tabId, prevPath, expectedPath, loadTimeoutMs) {
  const deadline = Date.now() + loadTimeoutMs;
  let sawLoading = false;

  while (Date.now() < deadline && !state.cancelled) {
    const tab = await getTab(tabId);
    if (!tab) return { ready: false, reason: "Tab closed" };

    const curPath = canonicalItemPath(tab.url || "");
    if (tab.status === "loading") sawLoading = true;

    const navigatedAway = !prevPath || curPath !== prevPath || sawLoading;
    const onShopDomain = (tab.url || "").includes("fortnite.com");

    if (onShopDomain && navigatedAway && (curPath === expectedPath || (tab.status === "complete" && isDetailPath(curPath)))) {
      const ping = await sendToTab(tabId, { type: "PSC_PING" });
      if (ping && ping.ok) {
        return { ready: true, activePath: canonicalItemPath(ping.url || tab.url) };
      }
    }
    await sleep(170);
  }
  return { ready: false, reason: "Page load timeout" };
}

async function processItemOnWorker(workerObj, item, inspectOnly, visibleMode, concurrency) {
  let nav;
  try {
    nav = await navigateWorker(workerObj, item.url, visibleMode);
  } catch (e) {
    return { status: "failed", reason: "Failed to open tab: " + String(e) };
  }

  const tabId = nav.tabId;
  const expectedPath = canonicalItemPath(item.url);
  const loadTimeout = concurrency >= 50 ? 45000 : concurrency >= 15 ? 26000 : 15000;

  await sleep(180);
  const navState = await waitUntilTabReadyForItem(tabId, nav.prevPath, expectedPath, loadTimeout);
  if (state.cancelled) {
    return { status: "cancelled", reason: "Stopped" };
  }
  if (!navState.ready) {
    return { status: "failed", reason: navState.reason };
  }

  const workTimeout = inspectOnly
    ? (concurrency >= 50 ? 25000 : concurrency >= 15 ? 15000 : 10000)
    : (concurrency >= 50 ? 40000 : concurrency >= 15 ? 26000 : 18000);
  const deadline = Date.now() + workTimeout;

  let stepCounter = 0;
  let lastStateNote = "";
  let everClickedPurchase = false;
  const clickSpacingMs = concurrency >= 50 ? 150 : concurrency >= 15 ? 210 : 170;

  while (Date.now() < deadline && !state.cancelled) {
    while (state.paused && !state.cancelled) {
      await sleep(180);
    }
    if (state.cancelled) {
      return { status: "cancelled", reason: "Stopped" };
    }

    const now = Date.now();
    const allowClick = inspectOnly ? false : now >= state.nextClickAllowedAt;

    const resp = await sendToTab(tabId, {
      type: inspectOnly ? "PSC_STEP_INSPECT" : "PSC_STEP_CLAIM",
      cardFreeHint: Boolean(item.cardFreeHint),
      allowClick,
      step: stepCounter
    });

    if (state.cancelled) {
      return { status: "cancelled", reason: "Stopped" };
    }

    if (!resp || resp.__transportError) {
      const tab = await getTab(tabId);
      if (tab && everClickedPurchase) {
        const curP = canonicalItemPath(tab.url || "");
        if (curP === "/item-shop" || curP === "/item-shop/jam-tracks") {
          return { status: "claimed", reason: "Claimed" };
        }
      }
      await sleep(220);
      continue;
    }

    stepCounter++;

    if (resp.didClick) {
      everClickedPurchase = true;
      state.nextClickAllowedAt = Math.max(state.nextClickAllowedAt, Date.now()) + clickSpacingMs;
    }

    if (resp.status === "waiting" || resp.status === "working") {
      if (resp.note) lastStateNote = resp.note;
      await sleep(resp.waitMs || 200);
      continue;
    }

    return resp;
  }

  if (state.cancelled) {
    return { status: "cancelled", reason: "Stopped" };
  }
  return {
    status: "failed",
    reason: lastStateNote ? `Timeout (${lastStateNote})` : "Operation timed out"
  };
}

async function scanSubpageOnWorker(workerObj, subUrl) {
  let tabId;
  try {
    const nav = await navigateWorker(workerObj, subUrl, false);
    tabId = nav.tabId;
  } catch (_) {
    return [];
  }

  const deadline = Date.now() + 28000;
  let started = false;

  await sleep(300);
  while (Date.now() < deadline && !state.cancelled) {
    const tab = await getTab(tabId);
    if (!tab) return [];

    if (!started) {
      if (tab.status === "complete" || (tab.url || "").includes("fortnite.com")) {
        const startResp = await sendToTab(tabId, { type: "PSC_SUBSCAN_START" });
        if (startResp && startResp.ok) {
          started = true;
        }
      }
      await sleep(240);
      continue;
    }

    const poll = await sendToTab(tabId, { type: "PSC_SUBSCAN_POLL" });
    if (poll && poll.status === "done") {
      return Array.isArray(poll.items) ? poll.items : [];
    }
    await sleep(300);
  }
  return [];
}

async function runBatchWithPool(pool, batchItems, shopTabId, inspectOnly, visibleMode, onResult) {
  if (!batchItems.length || state.cancelled) return;
  const activeCount = Math.min(pool.length, batchItems.length);
  const staggerMs = activeCount >= 75 ? 55 : activeCount >= 40 ? 75 : 110;
  let nextIdx = 0;

  async function workerTask(workerObj, slotIndex) {
    if (slotIndex > 0 && workerObj.tabId == null) {
      await sleep(slotIndex * staggerMs);
    }
    while (!state.cancelled) {
      while (state.paused && !state.cancelled) {
        await sleep(180);
      }
      if (state.cancelled) break;

      const idx = nextIdx++;
      if (idx >= batchItems.length) break;

      const item = batchItems[idx];
      await sendToTab(shopTabId, {
        type: "PSC_ITEM_START",
        phase: state.phase,
        item
      });

      const res = await processItemOnWorker(workerObj, item, inspectOnly, visibleMode, activeCount);

      if (res.status === "auth_error" && !state.emergencyStopped) {
        state.emergencyStopped = true;
        state.cancelled = true;
        await sendToTab(shopTabId, {
          type: "PSC_EMERGENCY_STOP",
          reason: "Not signed in to Epic Games. Sign in on fortnite.com first."
        });
        break;
      }

      if (!inspectOnly && typeof res.vbucks === "number") {
        if (state.initialVbucks === null) {
          state.initialVbucks = res.vbucks;
        } else if (res.vbucks < state.initialVbucks && !state.emergencyStopped) {
          state.emergencyStopped = true;
          state.cancelled = true;
          await sendToTab(shopTabId, {
            type: "PSC_EMERGENCY_STOP",
            reason: `V-Bucks dropped (${state.initialVbucks} -> ${res.vbucks}). Emergency stop triggered.`
          });
          break;
        }
      }

      await onResult(item, res);

      if (!state.cancelled) {
        await sleep(inspectOnly ? 40 : 70);
      }
    }
  }

  const promises = [];
  for (let i = 0; i < activeCount; i++) {
    promises.push(workerTask(pool[i], i));
  }
  await Promise.all(promises);
}

async function runWorkflow(opts, shopTabId) {
  const mode = opts.mode || "claim";
  const items = Array.isArray(opts.items) ? opts.items : [];
  const subpageUrls = Array.isArray(opts.subpageUrls) ? opts.subpageUrls : [];
  const visibleMode = Boolean(opts.visibleMode);
  const bundlesFirst = opts.bundlesFirst !== false;
  const requestedWorkers = Math.min(Math.max(1, Number(opts.concurrency) || 25), 100);

  const workLen = mode === "scan_subpages" ? Math.max(subpageUrls.length, items.length) : items.length;
  const maxWorkers = visibleMode ? 1 : Math.min(requestedWorkers, Math.max(1, workLen));

  state.running = true;
  state.paused = false;
  state.cancelled = false;
  state.shopTabId = shopTabId;
  state.workerTabIds = [];
  state.initialVbucks = null;
  state.emergencyStopped = false;
  state.nextClickAllowedAt = 0;

  const pool = [];
  for (let i = 0; i < maxWorkers; i++) {
    pool.push({ id: i, tabId: null });
  }

  try {
    if (mode === "scan_subpages") {
      state.phase = "subscan";
      const subPoolSize = Math.min(5, pool.length, subpageUrls.length);
      let sIdx = 0;
      const discovered = [];

      await sendToTab(shopTabId, {
        type: "PSC_PHASE_CHANGE",
        phase: "subscan",
        total: subpageUrls.length,
        workers: subPoolSize
      });

      const subTasks = [];
      for (let w = 0; w < subPoolSize; w++) {
        subTasks.push(
          (async () => {
            if (w > 0) await sleep(w * 180);
            while (!state.cancelled) {
              const i = sIdx++;
              if (i >= subpageUrls.length) break;
              const url = subpageUrls[i];
              await sendToTab(shopTabId, {
                type: "PSC_LOG",
                text: `[SCAN] Checking ${canonicalItemPath(url)}`
              });
              const found = await scanSubpageOnWorker(pool[w], url);
              if (found.length > 0) {
                discovered.push(...found);
                await sendToTab(shopTabId, {
                  type: "PSC_SUBSCAN_MERGE",
                  url,
                  items: found
                });
              }
            }
          })()
        );
      }
      await Promise.all(subTasks);

      const ambigMap = new Map();
      for (const it of items) {
        if (it && it.key && it.status === "unknown") ambigMap.set(it.key, it);
      }
      for (const it of discovered) {
        if (it && it.key && it.status === "unknown") ambigMap.set(it.key, it);
      }
      const ambiguous = Array.from(ambigMap.values());

      if (!state.cancelled && ambiguous.length > 0) {
        state.phase = "inspect";
        await sendToTab(shopTabId, {
          type: "PSC_PHASE_CHANGE",
          phase: "inspect",
          total: ambiguous.length,
          workers: Math.min(pool.length, ambiguous.length)
        });
        const failed = [];
        await runBatchWithPool(pool, ambiguous, shopTabId, true, visibleMode, async (item, res) => {
          if (res.status === "failed") failed.push(item);
          await sendToTab(shopTabId, { type: "PSC_INSPECT_RESULT", item, result: res });
        });
        if (!state.cancelled && failed.length > 0) {
          await runBatchWithPool(pool.slice(0, Math.min(6, pool.length)), failed, shopTabId, true, visibleMode, async (item, res) => {
            await sendToTab(shopTabId, { type: "PSC_INSPECT_RESULT", item, result: res, isRetry: true });
          });
        }
      }
    } else if (mode === "inspect_ambiguous") {
      state.phase = "inspect";
      await sendToTab(shopTabId, {
        type: "PSC_PHASE_CHANGE",
        phase: "inspect",
        total: items.length,
        workers: maxWorkers
      });

      const failed = [];
      await runBatchWithPool(pool, items, shopTabId, true, visibleMode, async (item, res) => {
        if (res.status === "failed") failed.push(item);
        await sendToTab(shopTabId, { type: "PSC_INSPECT_RESULT", item, result: res });
      });

      if (!state.cancelled && failed.length > 0) {
        const retryN = Math.min(6, pool.length);
        await sendToTab(shopTabId, {
          type: "PSC_LOG",
          text: `[RETRY] Re-checking ${failed.length} unresolved items on ${retryN} tabs`
        });
        await runBatchWithPool(pool.slice(0, retryN), failed, shopTabId, true, visibleMode, async (item, res) => {
          await sendToTab(shopTabId, { type: "PSC_INSPECT_RESULT", item, result: res, isRetry: true });
        });
      }
    } else if (mode === "claim") {
      state.phase = "claim";
      const bundles = bundlesFirst ? items.filter((i) => i.isBundle) : [];
      const singles = bundlesFirst ? items.filter((i) => !i.isBundle) : items.slice();

      await sendToTab(shopTabId, {
        type: "PSC_PHASE_CHANGE",
        phase: "claim",
        total: items.length,
        workers: maxWorkers
      });

      const failed = [];
      const onClaim = async (item, res) => {
        if (res.status === "failed") failed.push(item);
        await sendToTab(shopTabId, { type: "PSC_CLAIM_RESULT", item, result: res });
      };

      if (bundles.length > 0 && !state.cancelled) {
        await sendToTab(shopTabId, {
          type: "PSC_LOG",
          text: `[INFO] Claiming ${bundles.length} bundles first`
        });
        await runBatchWithPool(pool, bundles, shopTabId, false, visibleMode, onClaim);
      }

      if (singles.length > 0 && !state.cancelled) {
        await runBatchWithPool(pool, singles, shopTabId, false, visibleMode, onClaim);
      }

      if (!state.cancelled && failed.length > 0) {
        const retryN = Math.min(8, pool.length);
        await sendToTab(shopTabId, {
          type: "PSC_LOG",
          text: `[RETRY] Retrying ${failed.length} failed items on ${retryN} tabs`
        });
        await runBatchWithPool(pool.slice(0, retryN), failed, shopTabId, false, visibleMode, async (item, res) => {
          await sendToTab(shopTabId, { type: "PSC_CLAIM_RESULT", item, result: res, isRetry: true });
        });
      }
    }
  } finally {
    await cleanupWorkers(pool);
    if (visibleMode && shopTabId != null) {
      try {
        await updateTab(shopTabId, { active: true });
      } catch (_) {}
    }
    const wasCancelled = state.cancelled;
    state.running = false;
    state.paused = false;
    state.phase = "idle";

    await sendToTab(shopTabId, {
      type: "PSC_RUN_DONE",
      mode,
      cancelled: wasCancelled
    });
  }
}

function handleBackgroundMessage(msg, sender) {
  if (!msg || !msg.type) return null;

  if (msg.type === "PSC_BG_PING") {
    return { ok: true, version: "9.0.0", maxTabs: 100 };
  }

  if (msg.type === "PSC_START_WORKFLOW") {
    if (state.running) {
      return { ok: false, error: "A job is already running." };
    }
    const shopTabId = sender && sender.tab ? sender.tab.id : null;
    if (shopTabId == null) {
      return { ok: false, error: "Shop tab not found." };
    }
    runWorkflow(msg, shopTabId);
    return { ok: true };
  }

  if (msg.type === "PSC_STOP_RUN") {
    state.cancelled = true;
    state.paused = false;
    cleanupWorkers();
    return { ok: true };
  }

  if (msg.type === "PSC_TOGGLE_PAUSE") {
    state.paused = !state.paused;
    return { ok: true, paused: state.paused };
  }

  return null;
}

if (IS_FIREFOX) {
  browser.runtime.onMessage.addListener((msg, sender) => {
    const res = handleBackgroundMessage(msg, sender);
    if (res !== null) return Promise.resolve(res);
  });
} else {
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    const res = handleBackgroundMessage(msg, sender);
    if (res !== null) {
      sendResponse(res);
    }
    return false;
  });
}
