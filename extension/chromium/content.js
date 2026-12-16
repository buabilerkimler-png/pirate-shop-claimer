/* Pirate Shop Claimer — Clean English UI + Up to 100-Tab Scanner & Claimer */
(() => {
  if (window.__PSC_V9_LOADED__) return;
  window.__PSC_V9_LOADED__ = true;

  const IS_FIREFOX = typeof browser !== "undefined" && typeof browser.runtime !== "undefined";
  const RUNTIME_API = IS_FIREFOX ? browser.runtime : chrome.runtime;
  const TOKEN_IMG_URL = RUNTIME_API.getURL("token.png");
  const BANNER_IMG_URL = RUNTIME_API.getURL("banner.jpg");

  // Supports both English and Turkish Fortnite shop pages under the hood
  function norm(str) {
    return String(str || "")
      .replace(/İ/g, "i")
      .replace(/I/g, "i")
      .toLowerCase()
      .replace(/ı/g, "i")
      .replace(/ü/g, "u")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c")
      .replace(/ş/g, "s")
      .replace(/ğ/g, "g")
      .replace(/\s+/g, " ")
      .trim();
  }

  function canonicalItemPath(url) {
    try {
      let p = new URL(url).pathname.replace(/\/+$/, "").toLowerCase();
      const idx = p.indexOf("/item-shop");
      if (idx !== -1) p = p.slice(idx);
      return p;
    } catch (_) {
      return "";
    }
  }

  const EXACT_OWNED_TOKENS = new Set([
    "var", "owned", "purchased", "acquired", "sahipsin", "alindi", "mevcut", "dolapta", "dolabinda"
  ]);

  const EXACT_FREE_TOKENS = new Set([
    "ucretsiz", "free", "bedava", "0"
  ]);

  const OWNED_PHRASE_RE = /\b(already\s*owned|in\s*your\s*locker|in\s*locker|you\s*own\s*this|owned\s*in\s*locker|item\s*owned|already\s*in\s*locker|all\s*items\s*owned|bundle\s*owned|sahip\s*olunan|sahip\s*olundu|sahip\s*oldugun|zaten\s*sahipsin|zaten\s*sahip|zaten\s*var|bu\s*esyaya\s*sahipsin|tum\s*esyalara\s*sahipsin|dolabinda|dolapta|dolabimda|satin\s*alindi|zaten\s*alindi)\b/i;

  const SUCCESS_MODAL_RE = /\b(thank\s*you|tesekkurler|satin\s*alma\s*basarili|islem\s*basarili|odeme\s*basarili|purchase\s*complete|purchase\s*successful|order\s*complete|added\s*to\s*your\s*locker|dolabina\s*eklendi|dolabina\s*gonderildi|return\s*to\s*shop|back\s*to\s*shop|magazaya\s*don|view\s*in\s*locker|dolapta\s*gor|you\s*now\s*own|artik\s*sahipsin|tebrikler|congratulations|item\s*claimed|esya\s*alindi|siparisin\s*alindi)\b/i;

  const ERROR_MODAL_RE = /\b(something\s*went\s*wrong|bir\s*hata\s*olustu|error\s*occurred|too\s*many\s*requests|rate\s*limit|try\s*again\s*later|daha\s*sonra\s*tekrar|islem\s*gerceklestirilemedi|satin\s*alinamadi|unable\s*to\s*complete)\b/i;

  const FREE_PHRASE_RE = /\b(ucretsiz|free|bedava|plunder|yagmala|0\s*v-?(?:bucks|papel)|pirate\s*token|korsan\s*jeton)\b/i;

  const REAL_MONEY_RE = /([$€£₺¥]\s*\d|\d[\d.,]*\s*([$€£₺¥]|try|usd|eur|gbp|tl)\b)/i;

  const FORBIDDEN_BTN_RE = /\b(gift|hediye|cancel|iptal|vazgec|hayir|reddet|decline|dismiss|wishlist|istek|buy\s*v-?bucks|get\s*v-?bucks|add\s*v-?bucks|v-?papel\s*satin|v-?bucks\s*satin|subscribe|abone|crew|tayfa|support[\s-]*a[\s-]*creator|icerik\s*uretici|back|geri|close|kapat|refund|iade|share|paylas|preview|onizle|inspect|incele|equip|kusan|play|oynat|mute|report|bildir)\b|^no$/i;

  const GIFT_BTN_RE = /\b(gift|buy\s*as\s*a?\s*gift|hediye\s*et|hediye\s*olarak)\b/i;

  const SIGNIN_RE = /\b(sign\s*in|log\s*in|giris\s*yap|oturum\s*ac)\b/i;

  const PURCHASE_BTN_RE = /\b(purchase|claim|plunder|get\s*now|get\s*item|buy\s*now|satin\s*al|ucretsiz\s*al|ucretsiz\s*edin|hemen\s*edin|yagmala|hemen\s*al|esyayi\s*al|simdi\s*al|edin|basili\s*tut)\b|^(al|get|free|ucretsiz|buy)$/i;

  const CONFIRM_BTN_RE = /\b(confirm|yes,?\s*purchase|complete\s*purchase|place\s*order|onayla|siparisi\s*ver|siparisi\s*tamamla|alisverisi\s*tamamla|islemi\s*tamamla|evet,?\s*satin\s*al|tamamla)\b/i;

  const CONTINUE_BTN_RE = /\b(continue|i\s*understand|acknowledge|accept|got\s*it|devam|anladim|kabul\s*ediyorum|tamam)\b/i;

  const SHOW_MORE_BTN_RE = /\b(show\s*more|load\s*more|view\s*more|see\s*more|daha\s*fazla\s*goster|daha\s*fazla\s*yukle|tumunu\s*goster|hepsini\s*goster)\b/i;

  const CATEGORY_ONLY_SLUGS = new Set([
    "item-shop", "view-all", "search", "vbucks", "v-bucks", "crew",
    "bundles", "outfits", "emotes", "jam-tracks", "cars", "instruments",
    "kicks", "lego-kits", "wraps", "pickaxes", "gliders", "back-blings",
    "tracks", "special-offers", "packs"
  ]);

  const SUBSCAN_ELIGIBLE_SLUGS = new Set([
    "jam-tracks", "view-all", "bundles", "outfits", "emotes",
    "cars", "instruments", "kicks", "lego-kits", "wraps", "tracks"
  ]);

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function sendRuntimeMessage(msg) {
    if (IS_FIREFOX) {
      return browser.runtime.sendMessage(msg).catch((err) => ({ ok: false, error: String(err) }));
    }
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage(msg, (resp) => {
          if (chrome.runtime && chrome.runtime.lastError) {
            resolve({ ok: false, error: chrome.runtime.lastError.message });
          } else {
            resolve(resp || null);
          }
        });
      } catch (e) {
        resolve({ ok: false, error: String(e) });
      }
    });
  }

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2;
  }

  function isStrikethrough(el) {
    let cur = el;
    for (let i = 0; i < 5 && cur && cur !== document.body; i++) {
      const tag = cur.tagName;
      if (tag === "S" || tag === "DEL" || tag === "STRIKE") return true;
      const st = window.getComputedStyle(cur);
      if (st.textDecorationLine && st.textDecorationLine.includes("line-through")) return true;
      const cls = typeof cur.className === "string" ? cur.className : "";
      if (/strike|line-through|original[-_]?price|old[-_]?price|crossed|regular[-_]?price/i.test(cls)) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  function isPrimaryTitle(el) {
    return Boolean(el && el.closest("h1"));
  }

  function isHeadingOrTitle(el) {
    if (!el) return false;
    if (el.closest("h1, h2, h3, h4, h5, h6")) return true;
    const cls = typeof el.className === "string" ? el.className : "";
    return /\b(title|heading|item[-_]?name|product[-_]?name)\b/i.test(cls);
  }

  function getRawText(el) {
    return ((el && (el.innerText || el.textContent)) || "").replace(/\s+/g, " ").trim();
  }

  function isInsideChromeNav(el) {
    return Boolean(el.closest("header, nav, footer"));
  }

  function getMainContainer() {
    return document.querySelector("main") || document.body;
  }

  function isShopListingUrl() {
    const parts = window.location.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
    const idx = parts.indexOf("item-shop");
    if (idx === -1) return false;
    if (parts.length === idx + 1) return true;
    if (parts.length === idx + 2 && CATEGORY_ONLY_SLUGS.has(parts[idx + 1].toLowerCase())) return true;
    return false;
  }

  function analyzeElementSignals(root, ignoreNestedItemLinks = false, allowHiddenInCarousel = false) {
    let hasOwned = false;
    let hasFree = false;
    let hasRealMoney = false;
    let paidVbucks = null;
    if (!root) return { hasOwned, hasFree, hasRealMoney, paidVbucks };

    const checkVis = (el) => (allowHiddenInCarousel ? Boolean(el && el.isConnected) : isVisible(el));

    const attrNodes = [root, ...Array.from(root.querySelectorAll("[aria-label], [title], img[alt]"))];
    for (const el of attrNodes) {
      if (!checkVis(el) || isStrikethrough(el)) continue;
      if (ignoreNestedItemLinks && el !== root && el.closest("a[href*='/item-shop/']")) continue;
      const meta = norm(
        (el.getAttribute("aria-label") || "") + " " +
        (el.getAttribute("title") || "") + " " +
        (el.getAttribute("alt") || "")
      );
      if (!meta) continue;
      if (REAL_MONEY_RE.test(meta)) hasRealMoney = true;
      if (OWNED_PHRASE_RE.test(meta) || EXACT_OWNED_TOKENS.has(meta)) hasOwned = true;
      if (FREE_PHRASE_RE.test(meta) || EXACT_FREE_TOKENS.has(meta)) hasFree = true;
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const raw = (node.nodeValue || "").trim();
      if (!raw) continue;
      const parent = node.parentElement;
      if (!parent || !checkVis(parent) || isStrikethrough(parent)) continue;
      if (ignoreNestedItemLinks && parent.closest("a[href*='/item-shop/']")) continue;

      const n = norm(raw);
      if (!n) continue;

      if (!isPrimaryTitle(parent)) {
        if (EXACT_OWNED_TOKENS.has(n) || OWNED_PHRASE_RE.test(n)) {
          hasOwned = true;
          continue;
        }
        if (EXACT_FREE_TOKENS.has(n) || (FREE_PHRASE_RE.test(n) && n.length <= 42)) {
          hasFree = true;
          continue;
        }
      }

      if (REAL_MONEY_RE.test(n)) {
        hasRealMoney = true;
        continue;
      }

      if (isHeadingOrTitle(parent)) continue;
      if (/^\d{1,2}:\d{2}/.test(raw)) continue;
      if (/\b\d+\s*(d|h|m|s|g|sa|dk|sn|days?|hours?|gun|saat)\b/i.test(n)) continue;

      const isPureNum = /^\d[\d.,]*$/.test(raw);
      const hasVbucksWord = /\bv-?(?:bucks|papel)\b/i.test(n);
      const inBtnOrPrice = Boolean(
        parent.closest("button, [role='button'], [class*='price' i], [data-testid*='price' i], [class*='cost' i], [class*='vbuck' i]")
      );

      if (isPureNum || hasVbucksWord || inBtnOrPrice) {
        const matches = raw.match(/\b\d[\d.,]*\b/g);
        if (!matches) continue;
        for (const m of matches) {
          const val = parseInt(m.replace(/[.,]/g, ""), 10);
          if (Number.isNaN(val)) continue;
          if (val === 0) {
            hasFree = true;
          } else if (val >= 50 && val <= 20000) {
            if (paidVbucks === null || val < paidVbucks) paidVbucks = val;
          }
        }
      }
    }

    return { hasOwned, hasFree, hasRealMoney, paidVbucks };
  }

  function dispatchClick(el) {
    if (!el) return;
    try { el.scrollIntoView({ block: "center", behavior: "instant" }); } catch (_) {}
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const opts = { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy, button: 0, buttons: 1 };
    try {
      el.focus();
      el.dispatchEvent(new PointerEvent("pointerover", opts));
      el.dispatchEvent(new MouseEvent("mouseover", opts));
      el.dispatchEvent(new PointerEvent("pointerdown", opts));
      el.dispatchEvent(new MouseEvent("mousedown", opts));
      el.dispatchEvent(new PointerEvent("pointerup", { ...opts, buttons: 0 }));
      el.dispatchEvent(new MouseEvent("mouseup", { ...opts, buttons: 0 }));
    } catch (_) {}
    el.click();
  }

  function triggerPressAndHoldNonBlocking(el, holdMs = 1900) {
    if (!el || !el.isConnected) return;
    try { el.scrollIntoView({ block: "center", behavior: "instant" }); } catch (_) {}
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const downOpts = { bubbles: true, cancelable: true, view: window, clientX: cx, clientY: cy, button: 0, buttons: 1, pointerId: 1, isPrimary: true };
    const upOpts = { ...downOpts, buttons: 0 };
    try {
      el.focus();
      el.dispatchEvent(new PointerEvent("pointerdown", downOpts));
      el.dispatchEvent(new MouseEvent("mousedown", downOpts));
      el.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Enter", code: "Enter" }));
    } catch (_) {}
    setTimeout(() => {
      try {
        if (el && el.isConnected) {
          el.dispatchEvent(new PointerEvent("pointerup", upOpts));
          el.dispatchEvent(new MouseEvent("mouseup", upOpts));
          el.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, cancelable: true, key: "Enter", code: "Enter" }));
          el.click();
        }
      } catch (_) {}
    }, holdMs);
  }

  function readVbucksBalance() {
    const roots = Array.from(
      document.querySelectorAll("header, nav, [class*='vbuck' i], [data-testid*='vbuck' i], [aria-label*='V-Buck' i], [aria-label*='V-Papel' i]")
    );
    for (const root of roots) {
      const aria = (root.getAttribute && root.getAttribute("aria-label")) || "";
      const txt = norm(aria + " " + getRawText(root));
      const m =
        txt.match(/(\d[\d.,]*)\s*v-?(?:bucks|papel)/i) ||
        txt.match(/v-?(?:bucks|papel)\s*[: ]*(\d[\d.,]*)/i);
      if (m) {
        const num = parseInt(m[1].replace(/[.,]/g, ""), 10);
        if (!Number.isNaN(num)) return num;
      }
    }
    return null;
  }

  // =========================================================================
  // PART 1: NON-BLOCKING ITEM PAGE STEPPER
  // =========================================================================
  const pageClaimTracker = {
    path: "",
    giftTicks: 0,
    clickedPurchaseAt: 0,
    heldPurchase: false,
    clickedConfirmAt: 0,
    heldConfirm: false
  };

  function resetPageTrackerIfNeeded() {
    const cur = canonicalItemPath(window.location.href);
    if (pageClaimTracker.path !== cur) {
      pageClaimTracker.path = cur;
      pageClaimTracker.giftTicks = 0;
      pageClaimTracker.clickedPurchaseAt = 0;
      pageClaimTracker.heldPurchase = false;
      pageClaimTracker.clickedConfirmAt = 0;
      pageClaimTracker.heldConfirm = false;
    }
  }

  function findActionButton(regex, root, allowZeroSvgButton = false) {
    const searchRoot = root || getMainContainer();
    const nodes = Array.from(searchRoot.querySelectorAll("button, [role='button'], a[role='button']"));
    for (const el of nodes) {
      if (!isVisible(el)) continue;
      if (!root && isInsideChromeNav(el)) continue;
      if (!root && el.closest("a[href*='/item-shop/']")) continue;
      if (el.disabled || el.getAttribute("aria-disabled") === "true") continue;
      const raw = getRawText(el);
      const aria = el.getAttribute("aria-label") || "";
      const nTxt = norm(raw);
      const nAria = norm(aria);
      const combined = (nTxt + " " + nAria).trim();
      if (!combined || combined.length > 90) continue;
      if (FORBIDDEN_BTN_RE.test(combined)) continue;
      if (SIGNIN_RE.test(combined)) continue;

      if (regex.test(nTxt) || regex.test(nAria)) return el;
      if (allowZeroSvgButton && el.querySelector("svg") && nTxt === "0") return el;
    }
    return null;
  }

  function hasVisibleGiftButton() {
    const root = getMainContainer();
    for (const el of root.querySelectorAll("button, [role='button']")) {
      if (!isVisible(el) || isInsideChromeNav(el)) continue;
      if (el.closest("a[href*='/item-shop/']")) continue;
      const combined = norm(getRawText(el) + " " + (el.getAttribute("aria-label") || ""));
      if (combined.length <= 50 && GIFT_BTN_RE.test(combined)) return true;
    }
    return false;
  }

  function pageShowsOwned() {
    const root = getMainContainer();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const raw = (node.nodeValue || "").trim();
      if (!raw || raw.length > 65) continue;
      const parent = node.parentElement;
      if (!parent || !isVisible(parent) || isInsideChromeNav(parent) || isPrimaryTitle(parent)) continue;
      if (parent.closest("a[href*='/item-shop/']")) continue;
      const n = norm(raw);
      if (EXACT_OWNED_TOKENS.has(n) || OWNED_PHRASE_RE.test(n)) return true;
    }
    return false;
  }

  function pageNeedsSignIn() {
    const root = getMainContainer();
    for (const el of root.querySelectorAll("button, a, [role='button']")) {
      if (!isVisible(el) || isInsideChromeNav(el)) continue;
      const nTxt = norm(getRawText(el));
      if (nTxt.length <= 35 && SIGNIN_RE.test(nTxt)) return true;
    }
    return false;
  }

  function getActiveDialog() {
    const dialogs = Array.from(
      document.querySelectorAll(
        "[role='dialog'], [aria-modal='true'], [class*='modal' i], [class*='dialog' i], [data-testid*='modal' i], [data-testid*='checkout' i]"
      )
    ).filter((d) => {
      if (!isVisible(d)) return false;
      if (d.id && d.id.startsWith("psc-")) return false;
      if (d.closest("#psc-panel")) return false;
      const r = d.getBoundingClientRect();
      return r.width >= 180 && r.height >= 90 && Boolean(d.querySelector("button, [role='button']"));
    });
    return dialogs.length ? dialogs[dialogs.length - 1] : null;
  }

  function evaluateFreeSafety(purchaseBtn, cardFreeHint) {
    const btnRaw = getRawText(purchaseBtn);
    const btnNorm = norm(btnRaw + " " + (purchaseBtn.getAttribute("aria-label") || ""));

    if (FORBIDDEN_BTN_RE.test(btnNorm)) return { kind: "failed", reason: "Blocked button: " + btnRaw };
    if (REAL_MONEY_RE.test(btnNorm)) return { kind: "paid", reason: "Real-money pack" };

    const btnSig = analyzeElementSignals(purchaseBtn, true, false);
    if (btnSig.hasRealMoney) return { kind: "paid", reason: "Real-money pack" };
    if (btnSig.hasFree) return { kind: "free", reason: "Free / 0 V-Bucks" };

    let sawPaid = btnSig.paidVbucks;
    let cur = purchaseBtn.parentElement;
    for (let depth = 0; depth < 6 && cur && cur !== document.body; depth++) {
      if (cur.tagName === "MAIN") break;
      if (cur.querySelectorAll("a[href*='/item-shop/']").length > 0) break;
      if (getRawText(cur).length > 1400) break;

      const sig = analyzeElementSignals(cur, true, false);
      if (sig.hasRealMoney) return { kind: "paid", reason: "Real-money pack" };
      if (sig.hasFree) return { kind: "free", reason: "Free / 0 V-Bucks" };
      if (sig.paidVbucks !== null && sawPaid === null) sawPaid = sig.paidVbucks;
      cur = cur.parentElement;
    }

    if (sawPaid !== null) return { kind: "paid", reason: `${sawPaid} V-Bucks` };
    if (cardFreeHint) return { kind: "free", reason: "Free (card verified)" };
    return { kind: "unknown", reason: "Price not verified" };
  }

  function handleInspectStep(msg) {
    resetPageTrackerIfNeeded();

    const purchaseBtn = findActionButton(PURCHASE_BTN_RE, null, true);
    if (purchaseBtn) {
      const safety = evaluateFreeSafety(purchaseBtn, msg.cardFreeHint);
      if (safety.kind === "free") {
        return { status: "unowned_free", reason: safety.reason, vbucks: readVbucksBalance() };
      }
      if (safety.kind === "paid") {
        return { status: "paid", reason: safety.reason, vbucks: readVbucksBalance() };
      }
      if (msg.step < 18) {
        return { status: "waiting", note: "Loading price", waitMs: 220 };
      }
      return { status: "failed", reason: safety.reason, vbucks: readVbucksBalance() };
    }

    if (pageShowsOwned()) {
      return { status: "owned", reason: "Owned", vbucks: readVbucksBalance() };
    }

    if (hasVisibleGiftButton()) {
      pageClaimTracker.giftTicks++;
      if (pageClaimTracker.giftTicks >= 4) {
        return { status: "owned", reason: "Owned", vbucks: readVbucksBalance() };
      }
      return { status: "waiting", note: "Checking ownership", waitMs: 180 };
    }

    if (msg.step >= 16 && pageNeedsSignIn()) {
      return { status: "auth_error", reason: "Signed out", vbucks: null };
    }

    return { status: "waiting", note: "Loading page", waitMs: 220 };
  }

  function handleClaimStep(msg) {
    resetPageTrackerIfNeeded();

    const now = Date.now();
    const dialog = getActiveDialog();
    const purchaseBtn = findActionButton(PURCHASE_BTN_RE, null, true);

    if (dialog) {
      const dlgTextNorm = norm(getRawText(dialog));
      if (pageClaimTracker.clickedPurchaseAt && SUCCESS_MODAL_RE.test(dlgTextNorm)) {
        return { status: "claimed", reason: "Claimed", vbucks: readVbucksBalance() };
      }
      if (ERROR_MODAL_RE.test(dlgTextNorm)) {
        return { status: "failed", reason: "Shop checkout error", vbucks: readVbucksBalance() };
      }
    }

    if (!dialog && !purchaseBtn) {
      const mainNorm = norm(getRawText(getMainContainer()).slice(0, 1500));
      if (pageClaimTracker.clickedPurchaseAt && SUCCESS_MODAL_RE.test(mainNorm)) {
        return { status: "claimed", reason: "Claimed", vbucks: readVbucksBalance() };
      }
      if (pageShowsOwned()) {
        return {
          status: pageClaimTracker.clickedPurchaseAt ? "claimed" : "owned",
          reason: pageClaimTracker.clickedPurchaseAt ? "Claimed" : "Owned",
          vbucks: readVbucksBalance()
        };
      }
      if (hasVisibleGiftButton()) {
        pageClaimTracker.giftTicks++;
        if (pageClaimTracker.giftTicks >= 4) {
          return {
            status: pageClaimTracker.clickedPurchaseAt ? "claimed" : "owned",
            reason: pageClaimTracker.clickedPurchaseAt ? "Claimed" : "Owned",
            vbucks: readVbucksBalance()
          };
        }
        return { status: "waiting", note: "Verifying claim", waitMs: 180 };
      }
    }

    if (dialog) {
      const dlgSig = analyzeElementSignals(dialog, false, false);
      if (dlgSig.hasRealMoney) {
        return { status: "paid", reason: "Real-money checkout blocked", vbucks: readVbucksBalance() };
      }
      if (dlgSig.paidVbucks !== null && !dlgSig.hasFree) {
        return { status: "paid", reason: `Paid checkout (${dlgSig.paidVbucks} V-Bucks)`, vbucks: readVbucksBalance() };
      }

      let tickedBox = false;
      for (const cb of dialog.querySelectorAll("input[type='checkbox']")) {
        if (!cb.checked) {
          dispatchClick(cb);
          tickedBox = true;
        }
      }
      if (tickedBox) {
        return { status: "working", note: "Accepted notice", waitMs: 220 };
      }

      const confirmBtn =
        findActionButton(CONFIRM_BTN_RE, dialog, false) ||
        findActionButton(PURCHASE_BTN_RE, dialog, true);

      if (confirmBtn) {
        if (!msg.allowClick && !pageClaimTracker.clickedConfirmAt) {
          return { status: "working", note: "Queued for confirm", waitMs: 140 };
        }
        if (!pageClaimTracker.clickedConfirmAt) {
          pageClaimTracker.clickedConfirmAt = now;
          dispatchClick(confirmBtn);
          return { status: "working", didClick: true, note: "Confirm clicked", waitMs: 420 };
        }
        if (!pageClaimTracker.heldConfirm && now - pageClaimTracker.clickedConfirmAt > 1200) {
          pageClaimTracker.heldConfirm = true;
          triggerPressAndHoldNonBlocking(confirmBtn, 1900);
          return { status: "working", didClick: true, note: "Holding confirm", waitMs: 2100 };
        }
        if (now - pageClaimTracker.clickedConfirmAt > 3800) {
          pageClaimTracker.clickedConfirmAt = now;
          dispatchClick(confirmBtn);
          return { status: "working", didClick: true, note: "Retrying confirm", waitMs: 500 };
        }
        return { status: "working", note: "Confirming", waitMs: 250 };
      }

      const contBtn = findActionButton(CONTINUE_BTN_RE, dialog, false);
      if (contBtn) {
        dispatchClick(contBtn);
        return { status: "working", note: "Continue clicked", waitMs: 320 };
      }

      return { status: "working", note: "Waiting on dialog", waitMs: 240 };
    }

    const inlineConfirm = findActionButton(CONFIRM_BTN_RE, null, false);
    if (inlineConfirm && pageClaimTracker.clickedPurchaseAt) {
      dispatchClick(inlineConfirm);
      return { status: "working", didClick: true, note: "Confirmed", waitMs: 420 };
    }

    if (purchaseBtn) {
      if (!pageClaimTracker.clickedPurchaseAt) {
        const safety = evaluateFreeSafety(purchaseBtn, msg.cardFreeHint);
        if (safety.kind === "paid") {
          return { status: "paid", reason: safety.reason, vbucks: readVbucksBalance() };
        }
        if (safety.kind !== "free") {
          if (msg.step < 16) return { status: "waiting", note: "Reading price", waitMs: 220 };
          return { status: "failed", reason: safety.reason, vbucks: readVbucksBalance() };
        }
        if (!msg.allowClick) {
          return { status: "working", note: "Queued for purchase", waitMs: 140 };
        }
        pageClaimTracker.clickedPurchaseAt = now;
        dispatchClick(purchaseBtn);
        return { status: "working", didClick: true, note: "Purchase clicked", waitMs: 420 };
      }

      if (!pageClaimTracker.heldPurchase && now - pageClaimTracker.clickedPurchaseAt > 1200) {
        pageClaimTracker.heldPurchase = true;
        triggerPressAndHoldNonBlocking(purchaseBtn, 1900);
        return { status: "working", didClick: true, note: "Holding purchase", waitMs: 2100 };
      }

      return { status: "working", note: "Processing", waitMs: 250 };
    }

    if (msg.step >= 18 && pageNeedsSignIn()) {
      return { status: "auth_error", reason: "Signed out", vbucks: null };
    }

    return { status: "waiting", note: "Loading page", waitMs: 220 };
  }

  // =========================================================================
  // PART 2: FULL SHOP + CAROUSEL + SUBPAGE SCANNER
  // =========================================================================
  function getSingleCardContainer(anchor, myKey) {
    let best = anchor;
    let cur = anchor.parentElement;
    for (let depth = 0; depth < 7 && cur && cur !== document.body; depth++) {
      const links = cur.querySelectorAll("a[href*='/item-shop/']");
      const uniqueKeys = new Set();
      for (const l of links) {
        const k = canonicalItemPath(l.href);
        if (k) uniqueKeys.add(k);
      }
      if (uniqueKeys.size !== 1 || !uniqueKeys.has(myKey)) break;
      if (getRawText(cur).length > 500) break;
      best = cur;
      cur = cur.parentElement;
    }
    return best;
  }

  function cleanCardName(cardEl, anchor, lastSeg) {
    const slugName = lastSeg.replace(/-[a-f0-9]{6,}$/i, "").replace(/-/g, " ");
    const hEl = cardEl.querySelector("h1, h2, h3, h4, h5, [class*='title' i], [class*='name' i]");
    let candidate = hEl ? getRawText(hEl) : "";
    if (!candidate) {
      const img = cardEl.querySelector("img[alt]");
      if (img && img.alt && img.alt.trim().length > 1) candidate = img.alt.trim();
    }
    if (!candidate) {
      candidate = getRawText(anchor)
        .replace(/\b(YENİ!|NEW!|VAR|OWNED|ÜCRETSİZ|FREE|BEDAVA)\b/gi, " ")
        .replace(/\d[\d.,]*\s*V-?(?:Bucks|Papel)/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
    return (candidate || slugName).slice(0, 54) || slugName;
  }

  function classifyShopCard(cardEl) {
    const sig = analyzeElementSignals(cardEl, false, true);
    if (sig.hasRealMoney) {
      return { status: "paid", reason: "Real-money pack", cardFreeHint: false };
    }
    if (sig.hasFree) {
      return { status: "unowned", reason: "Free", cardFreeHint: true };
    }
    if (sig.hasOwned) {
      return { status: "owned", reason: "Owned", cardFreeHint: false };
    }
    if (sig.paidVbucks !== null) {
      return { status: "paid", reason: `${sig.paidVbucks} V-Bucks`, cardFreeHint: false };
    }
    return { status: "unknown", reason: "Pending verification", cardFreeHint: false };
  }

  function collectCardsFromCurrentDOM(targetMap, discoveredSubpages) {
    const links = Array.from(document.querySelectorAll("a[href*='/item-shop']"));
    for (const a of links) {
      if (!a.href || isInsideChromeNav(a)) continue;
      try {
        const u = new URL(a.href);
        if (!u.hostname.includes("fortnite.com")) continue;
        const cleanPath = u.pathname.replace(/\/+$/, "");
        const parts = cleanPath.split("/").filter(Boolean);
        const idx = parts.indexOf("item-shop");
        if (idx === -1) continue;

        const lastSeg = parts[parts.length - 1].toLowerCase();
        const fullUrl = u.origin + cleanPath + (u.search || "");

        if (parts.length === idx + 2 && SUBSCAN_ELIGIBLE_SLUGS.has(lastSeg)) {
          if (discoveredSubpages) discoveredSubpages.add(fullUrl);
          continue;
        }
        if (parts.length <= idx + 1 || CATEGORY_ONLY_SLUGS.has(lastSeg)) continue;

        const key = canonicalItemPath(a.href);
        if (!key) continue;

        const existing = targetMap.get(key);
        const cardEl = getSingleCardContainer(a, key);
        const cls = classifyShopCard(cardEl);

        if (existing) {
          if (existing.status === "unknown" && cls.status !== "unknown") {
            existing.status = cls.status;
            existing.reason = cls.reason;
            existing.cardFreeHint = cls.cardFreeHint;
          } else if (existing.status !== "unowned" && cls.status === "unowned") {
            existing.status = "unowned";
            existing.reason = cls.reason;
            existing.cardFreeHint = true;
          }
          continue;
        }

        const nText = norm(getRawText(cardEl));
        const name = cleanCardName(cardEl, a, lastSeg);
        const catSeg = (parts[idx + 1] || "").toLowerCase();
        const isBundle = catSeg.includes("bundle") || /\bbundle\b|\bpaket\b/i.test(nText);

        targetMap.set(key, {
          key,
          url: fullUrl,
          name,
          isBundle,
          cardFreeHint: cls.cardFreeHint,
          status: cls.status,
          reason: cls.reason
        });
      } catch (_) {}
    }
  }

  function clickExpandButtonsOnce(clickedSet) {
    let clicked = 0;
    const root = getMainContainer();
    for (const btn of root.querySelectorAll("button, [role='button']")) {
      if (clickedSet.has(btn) || !isVisible(btn) || isInsideChromeNav(btn)) continue;
      if (btn.closest("#psc-panel")) continue;
      const nTxt = norm(getRawText(btn));
      if (nTxt.length > 0 && nTxt.length <= 36 && SHOW_MORE_BTN_RE.test(nTxt)) {
        clickedSet.add(btn);
        dispatchClick(btn);
        clicked++;
      }
    }
    return clicked;
  }

  async function sweepHorizontalCarousels(targetMap, discoveredSubpages) {
    const root = getMainContainer();
    const scrollers = Array.from(root.querySelectorAll("div, section, ul")).filter((el) => {
      if (!isVisible(el) || el.closest("#psc-panel")) return false;
      if (el.scrollWidth <= el.clientWidth + 60) return false;
      return Boolean(el.querySelector("a[href*='/item-shop/']"));
    });

    for (const sc of scrollers) {
      const origLeft = sc.scrollLeft;
      const maxLeft = sc.scrollWidth - sc.clientWidth;
      const step = Math.max(400, Math.floor(sc.clientWidth * 0.85));
      for (let x = step; x <= maxLeft + step; x += step) {
        sc.scrollLeft = Math.min(x, maxLeft);
        await sleep(55);
        collectCardsFromCurrentDOM(targetMap, discoveredSubpages);
        if (sc.scrollLeft >= maxLeft - 4) break;
      }
      sc.scrollLeft = origLeft;
    }
  }

  async function thoroughScanCurrentPage(targetMap, discoveredSubpages, onProgress) {
    const clickedExpand = new Set();
    const origY = window.scrollY;

    let lastH = 0;
    let sameCount = 0;
    for (let y = 0; y < 140000; y += 760) {
      window.scrollTo(0, y);
      await sleep(120);
      const expanded = clickExpandButtonsOnce(clickedExpand);
      if (expanded > 0) await sleep(240);
      collectCardsFromCurrentDOM(targetMap, discoveredSubpages);
      if (onProgress) onProgress(targetMap.size);

      const h = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      if (y + window.innerHeight >= h - 20) {
        if (h === lastH) {
          sameCount++;
          if (sameCount >= 4) break;
        } else {
          sameCount = 0;
          lastH = h;
          await sleep(200);
        }
      }
    }

    await sweepHorizontalCarousels(targetMap, discoveredSubpages);
    collectCardsFromCurrentDOM(targetMap, discoveredSubpages);
    if (onProgress) onProgress(targetMap.size);

    const topH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    for (let y = topH; y >= 0; y -= 1400) {
      window.scrollTo(0, y);
      await sleep(60);
      collectCardsFromCurrentDOM(targetMap, discoveredSubpages);
    }

    window.scrollTo(0, origY);
    await sleep(110);
    collectCardsFromCurrentDOM(targetMap, discoveredSubpages);
  }

  const subScanState = { status: "idle", items: [] };

  async function runSubpageScanAsync() {
    subScanState.status = "scanning";
    subScanState.items = [];
    const localMap = new Map();
    for (let i = 0; i < 20; i++) {
      if (document.querySelectorAll("a[href*='/item-shop/']").length > 0) break;
      await sleep(200);
    }
    await thoroughScanCurrentPage(localMap, null, null);
    subScanState.items = Array.from(localMap.values());
    subScanState.status = "done";
  }

  function handleIncomingMessage(msg) {
    if (!msg || !msg.type) return null;
    if (msg.type === "PSC_PING") {
      return { ok: true, ready: document.readyState, url: window.location.href };
    }
    if (msg.type === "PSC_SUBSCAN_START") {
      if (subScanState.status !== "scanning") {
        runSubpageScanAsync();
      }
      return { ok: true };
    }
    if (msg.type === "PSC_SUBSCAN_POLL") {
      return {
        status: subScanState.status,
        found: subScanState.items.length,
        items: subScanState.status === "done" ? subScanState.items : []
      };
    }
    if (msg.type === "PSC_STEP_INSPECT") {
      try { return handleInspectStep(msg); }
      catch (err) { return { status: "failed", reason: String(err) }; }
    }
    if (msg.type === "PSC_STEP_CLAIM") {
      try { return handleClaimStep(msg); }
      catch (err) { return { status: "failed", reason: String(err) }; }
    }
    if (window.__PSC_UI_HANDLER__) {
      window.__PSC_UI_HANDLER__(msg);
    }
    return null;
  }

  if (IS_FIREFOX) {
    browser.runtime.onMessage.addListener((msg) => {
      const res = handleIncomingMessage(msg);
      if (res !== null) return Promise.resolve(res);
    });
  } else {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      const res = handleIncomingMessage(msg);
      if (res !== null) sendResponse(res);
      return false;
    });
  }

  // =========================================================================
  // PART 3: CLEAN, FLAT, ZERO-SLOP ENGLISH UI
  // =========================================================================
  const itemMap = new Map();
  const phaseProcessed = new Set();
  const logHistory = [];

  const runState = {
    running: false,
    paused: false,
    scanning: false,
    phase: "idle",
    phaseTotal: 0,
    hasScanned: false,
    activeView: "log"
  };

  function computeExactCounts() {
    let unowned = 0, claimed = 0, owned = 0, paid = 0, unknown = 0, failed = 0;
    for (const item of itemMap.values()) {
      if (item.status === "unowned") unowned++;
      else if (item.status === "claimed") claimed++;
      else if (item.status === "owned") owned++;
      else if (item.status === "paid") paid++;
      else if (item.status === "unknown") unknown++;
      else if (item.status === "failed") failed++;
    }
    return { total: itemMap.size, unowned, claimed, owned, paid, unknown, failed };
  }

  function injectStyles() {
    if (document.getElementById("psc-styles")) return;
    const style = document.createElement("style");
    style.id = "psc-styles";
    style.textContent = `
      #psc-fab {
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 2147483640;
        width: 56px;
        height: 56px;
        padding: 0;
        border: none;
        background: transparent;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.5));
        transition: transform 0.12s ease;
      }
      #psc-fab:hover {
        transform: scale(1.06);
      }
      #psc-fab img {
        width: 56px;
        height: 56px;
        object-fit: contain;
        pointer-events: none;
        display: block;
      }
      #psc-fab-badge {
        position: absolute;
        top: -4px;
        right: -4px;
        background: #eab308;
        color: #111214;
        border: 1px solid #111214;
        border-radius: 4px;
        padding: 1px 5px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 10px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        line-height: 1.3;
        display: none;
      }
      #psc-panel {
        position: fixed;
        right: 20px;
        bottom: 86px;
        width: 400px;
        max-height: 82vh;
        z-index: 2147483641;
        background: #111214;
        color: #e5e7eb;
        border: 1px solid #2b2e36;
        border-radius: 6px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.6);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12.5px;
        display: none;
        flex-direction: column;
        overflow: hidden;
      }
      #psc-panel.open {
        display: flex;
      }
      .psc-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 12px;
        background-image: linear-gradient(90deg, rgba(17,18,20,0.88), rgba(17,18,20,0.68)), url("${BANNER_IMG_URL}");
        background-size: cover;
        background-position: center;
        border-bottom: 1px solid #2b2e36;
      }
      .psc-brand {
        display: flex;
        align-items: center;
        gap: 9px;
      }
      .psc-brand img {
        width: 26px;
        height: 26px;
        object-fit: contain;
        display: block;
      }
      .psc-title {
        font-weight: 700;
        font-size: 14px;
        color: #f9fafb;
        letter-spacing: -0.01em;
      }
      .psc-close {
        background: #1d2026;
        color: #9ca3af;
        border: 1px solid #2e323b;
        border-radius: 4px;
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
      }
      .psc-close:hover {
        background: #272b33;
        color: #f3f4f6;
      }
      .psc-body {
        padding: 10px 12px 12px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        overflow-y: auto;
      }
      .psc-meta-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11.5px;
        color: #9ca3af;
      }
      .psc-meta-bar strong {
        color: #f3f4f6;
        font-variant-numeric: tabular-nums;
      }
      .psc-conn-ok { color: #22c55e; font-weight: 600; }
      .psc-conn-err { color: #ef4444; font-weight: 600; }
      .psc-stats {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 1px;
        background: #2b2e36;
        border: 1px solid #2b2e36;
        border-radius: 4px;
        overflow: hidden;
      }
      .psc-stat {
        background: #16181d;
        padding: 7px 2px;
        text-align: center;
        cursor: pointer;
        user-select: none;
      }
      .psc-stat:hover {
        background: #1d2027;
      }
      .psc-stat.active {
        background: #232730;
        box-shadow: inset 0 -2px 0 #eab308;
      }
      .psc-stat b {
        display: block;
        font-size: 14px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        line-height: 1.25;
      }
      .psc-stat span {
        display: block;
        font-size: 10px;
        color: #8b919d;
        margin-top: 2px;
      }
      .psc-c-gold { color: #eab308; }
      .psc-c-green { color: #22c55e; }
      .psc-c-blue { color: #60a5fa; }
      .psc-c-muted { color: #9ca3af; }
      .psc-c-red { color: #ef4444; }
      .psc-confirm-box {
        display: none;
        flex-direction: column;
        gap: 8px;
        background: #181a1f;
        border: 1px solid #2b2e36;
        border-left: 3px solid #eab308;
        border-radius: 4px;
        padding: 9px 10px;
      }
      .psc-confirm-box.show {
        display: flex;
      }
      .psc-confirm-text {
        font-size: 12px;
        color: #d1d5db;
        line-height: 1.4;
      }
      .psc-confirm-text strong {
        color: #f9fafb;
      }
      .psc-confirm-actions {
        display: flex;
        gap: 6px;
      }
      .psc-prog-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 11px;
        color: #9ca3af;
        margin-bottom: 4px;
      }
      .psc-prog-row span:last-child {
        font-variant-numeric: tabular-nums;
      }
      .psc-bar-wrap {
        background: #20232a;
        height: 4px;
        border-radius: 2px;
        overflow: hidden;
      }
      .psc-bar {
        background: #eab308;
        height: 100%;
        width: 0%;
        transition: width 0.12s linear;
      }
      .psc-opts {
        display: flex;
        flex-direction: column;
        gap: 7px;
        background: #16181d;
        border: 1px solid #2b2e36;
        border-radius: 4px;
        padding: 8px 10px;
      }
      .psc-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .psc-row label {
        display: flex;
        align-items: center;
        gap: 7px;
        cursor: pointer;
        font-size: 12px;
        color: #d1d5db;
      }
      .psc-row input[type="checkbox"] {
        accent-color: #eab308;
        margin: 0;
        cursor: pointer;
      }
      .psc-select {
        background: #111214;
        color: #f3f4f6;
        border: 1px solid #353944;
        border-radius: 4px;
        padding: 3px 7px;
        font-size: 12px;
        font-family: inherit;
        cursor: pointer;
      }
      .psc-actions {
        display: flex;
        gap: 6px;
      }
      .psc-btn {
        flex: 1;
        border: 1px solid transparent;
        border-radius: 4px;
        padding: 8px 10px;
        font-family: inherit;
        font-weight: 600;
        font-size: 12px;
        cursor: pointer;
        transition: background 0.1s ease;
      }
      .psc-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .psc-btn-primary {
        background: #eab308;
        color: #111214;
      }
      .psc-btn-primary:hover:not(:disabled) {
        background: #facc15;
      }
      .psc-btn-secondary {
        background: #1e2128;
        color: #e5e7eb;
        border-color: #323640;
      }
      .psc-btn-secondary:hover:not(:disabled) {
        background: #272b34;
      }
      .psc-btn-danger {
        background: #dc2626;
        color: #ffffff;
      }
      .psc-btn-danger:hover:not(:disabled) {
        background: #ef4444;
      }
      .psc-log-hdr {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 11px;
        color: #8b919d;
      }
      .psc-mini-group {
        display: flex;
        gap: 4px;
      }
      .psc-mini-btn {
        background: #181a1f;
        color: #9ca3af;
        border: 1px solid #2b2e36;
        border-radius: 3px;
        padding: 2px 7px;
        font-family: inherit;
        font-size: 10.5px;
        font-weight: 600;
        cursor: pointer;
      }
      .psc-mini-btn:hover {
        color: #f3f4f6;
        border-color: #4b505d;
      }
      .psc-mini-btn.active {
        background: #2b2e36;
        color: #f9fafb;
        border-color: #4b505d;
      }
      .psc-log {
        background: #0b0c0e;
        border: 1px solid #23262e;
        border-radius: 4px;
        padding: 7px 8px;
        height: 148px;
        overflow-y: auto;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 11px;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .psc-log-item {
        color: #a1a7b3;
        line-height: 1.38;
        word-break: break-word;
      }
      .psc-log-ok { color: #4ade80; }
      .psc-log-warn { color: #facc15; }
      .psc-log-err { color: #f87171; }
      .psc-item-row {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        padding: 3px 2px;
        border-bottom: 1px solid #16181d;
      }
      .psc-item-row a {
        color: #d1d5db;
        text-decoration: none;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .psc-item-row a:hover {
        color: #eab308;
        text-decoration: underline;
      }
      .psc-item-tag {
        flex-shrink: 0;
        font-size: 10px;
        color: #7c828f;
        max-width: 150px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `;
    document.head.appendChild(style);
  }

  function buildUI() {
    if (document.getElementById("psc-fab")) return;
    injectStyles();

    const fab = document.createElement("button");
    fab.id = "psc-fab";
    fab.title = "Pirate Shop Claimer";
    fab.innerHTML = `<img src="${TOKEN_IMG_URL}" alt="Pirate Shop Claimer"><span id="psc-fab-badge"></span>`;

    const panel = document.createElement("div");
    panel.id = "psc-panel";
    panel.innerHTML = `
      <div class="psc-header">
        <div class="psc-brand">
          <img src="${TOKEN_IMG_URL}" alt="">
          <div class="psc-title">Pirate Shop Claimer</div>
        </div>
        <button class="psc-close" id="psc-close-btn" title="Close" aria-label="Close">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <path d="M2 2L10 10M10 2L2 10"/>
          </svg>
        </button>
      </div>
      <div class="psc-body">
        <div class="psc-meta-bar">
          <span>Total items: <strong id="psc-total-count">0</strong></span>
          <span id="psc-bg-status">Connecting...</span>
        </div>

        <div class="psc-stats" title="Click a counter to inspect items">
          <div class="psc-stat" data-filter="unowned"><b class="psc-c-gold" id="psc-st-unowned">0</b><span>Unclaimed</span></div>
          <div class="psc-stat" data-filter="claimed"><b class="psc-c-green" id="psc-st-claimed">0</b><span>Claimed</span></div>
          <div class="psc-stat" data-filter="owned"><b class="psc-c-blue" id="psc-st-owned">0</b><span>Owned</span></div>
          <div class="psc-stat" data-filter="paid"><b class="psc-c-muted" id="psc-st-paid">0</b><span>Paid</span></div>
          <div class="psc-stat" data-filter="failed"><b class="psc-c-red" id="psc-st-failed">0</b><span>Failed</span></div>
        </div>

        <div class="psc-confirm-box" id="psc-confirm-box">
          <div class="psc-confirm-text" id="psc-confirm-text"></div>
          <div class="psc-confirm-actions">
            <button class="psc-btn psc-btn-primary" id="psc-confirm-start-btn">Start Claiming</button>
            <button class="psc-btn psc-btn-secondary" id="psc-confirm-cancel-btn" style="flex:0.5;">Dismiss</button>
          </div>
        </div>

        <div>
          <div class="psc-prog-row">
            <span id="psc-progress-text">Idle</span>
            <span id="psc-progress-pct">0%</span>
          </div>
          <div class="psc-bar-wrap"><div class="psc-bar" id="psc-bar"></div></div>
        </div>

        <div class="psc-opts">
          <div class="psc-row">
            <label><input type="checkbox" id="psc-opt-subpages" checked> Include Jam Tracks &amp; subpages</label>
          </div>
          <div class="psc-row">
            <label><input type="checkbox" id="psc-opt-bundles" checked> Claim bundles first</label>
          </div>
          <div class="psc-row">
            <span style="color:#d1d5db;font-size:12px;">Parallel tabs</span>
            <select class="psc-select" id="psc-opt-tabs">
              <option value="100">100 tabs</option>
              <option value="50">50 tabs</option>
              <option value="25" selected>25 tabs</option>
              <option value="10">10 tabs</option>
              <option value="5">5 tabs</option>
              <option value="vis1">1 tab (visible)</option>
            </select>
          </div>
        </div>

        <div class="psc-actions">
          <button class="psc-btn psc-btn-primary" id="psc-inspect-btn">Scan Shop</button>
          <button class="psc-btn psc-btn-secondary" id="psc-pause-btn" style="display:none;">Pause</button>
          <button class="psc-btn psc-btn-danger" id="psc-stop-btn" style="display:none;">Stop</button>
        </div>

        <div class="psc-log-hdr">
          <span id="psc-view-title">Activity Log</span>
          <div class="psc-mini-group">
            <button class="psc-mini-btn active" id="psc-view-log">Log</button>
            <button class="psc-mini-btn" id="psc-copy-log">Copy</button>
          </div>
        </div>
        <div class="psc-log" id="psc-log"></div>
      </div>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(panel);

    fab.addEventListener("click", () => panel.classList.toggle("open"));
    document.getElementById("psc-close-btn").addEventListener("click", () => panel.classList.remove("open"));
    document.getElementById("psc-inspect-btn").addEventListener("click", inspectShopAndPrompt);
    document.getElementById("psc-confirm-start-btn").addEventListener("click", startClaimingQueue);
    document.getElementById("psc-confirm-cancel-btn").addEventListener("click", hideConfirmPrompt);
    document.getElementById("psc-stop-btn").addEventListener("click", stopWorkflow);
    document.getElementById("psc-pause-btn").addEventListener("click", togglePause);

    document.getElementById("psc-view-log").addEventListener("click", () => setActiveView("log"));
    document.getElementById("psc-copy-log").addEventListener("click", () => {
      navigator.clipboard
        .writeText(logHistory.map((e) => e.text).join("\n"))
        .then(() => addLog("[INFO] Log copied to clipboard.", "psc-log-ok"))
        .catch(() => {});
    });

    for (const box of panel.querySelectorAll(".psc-stat[data-filter]")) {
      box.addEventListener("click", () => {
        const f = box.getAttribute("data-filter");
        setActiveView(runState.activeView === f ? "log" : f);
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && runState.running) stopWorkflow();
    });

    sendRuntimeMessage({ type: "PSC_BG_PING" }).then((resp) => {
      const el = document.getElementById("psc-bg-status");
      if (resp && resp.ok) {
        if (el) { el.textContent = "Ready"; el.className = "psc-conn-ok"; }
        addLog("[INFO] Worker connected. Click Scan Shop to begin.", "psc-log-ok");
      } else {
        if (el) { el.textContent = "Disconnected"; el.className = "psc-conn-err"; }
        addLog("[ERR] Background worker not responding. Reload extension and refresh.", "psc-log-err");
      }
    });
  }

  function showConfirmPrompt(isRetryPrompt = false) {
    const box = document.getElementById("psc-confirm-box");
    const txt = document.getElementById("psc-confirm-text");
    const yesBtn = document.getElementById("psc-confirm-start-btn");
    if (!box || !txt || !yesBtn) return;

    const c = computeExactCounts();
    const { concurrency, visibleMode } = getTabSettings();
    const actionable = isRetryPrompt ? c.failed : c.unowned;
    const tabTxt = visibleMode ? "1 visible tab" : `${Math.min(concurrency, Math.max(1, actionable))} tabs`;

    if (isRetryPrompt && c.failed > 0) {
      txt.innerHTML = `<strong>${c.claimed} claimed.</strong> ${c.failed} items failed. Retry failed items now?`;
      yesBtn.textContent = `Retry Failed (${c.failed})`;
      yesBtn.style.display = "block";
    } else if (c.unowned > 0) {
      txt.innerHTML =
        `Found <strong>${c.unowned} unclaimed</strong> free items (${c.owned} owned, ${c.paid} paid). ` +
        `Start claiming on ${tabTxt}?`;
      yesBtn.textContent = `Start Claiming (${c.unowned})`;
      yesBtn.style.display = "block";
    } else {
      txt.innerHTML = `No unclaimed free items remaining (${c.owned} owned, ${c.paid} paid).`;
      yesBtn.style.display = "none";
    }
    box.classList.add("show");
  }

  function hideConfirmPrompt() {
    const box = document.getElementById("psc-confirm-box");
    if (box) box.classList.remove("show");
  }

  function setActiveView(viewName) {
    runState.activeView = viewName;
    const panel = document.getElementById("psc-panel");
    if (!panel) return;
    for (const box of panel.querySelectorAll(".psc-stat[data-filter]")) {
      box.classList.toggle("active", box.getAttribute("data-filter") === viewName);
    }
    const logBtn = document.getElementById("psc-view-log");
    if (logBtn) logBtn.classList.toggle("active", viewName === "log");

    const titleMap = {
      log: "Activity Log",
      unowned: "Unclaimed Items",
      claimed: "Claimed Items",
      owned: "Owned Items",
      paid: "Paid Items",
      failed: "Failed Items"
    };
    const vt = document.getElementById("psc-view-title");
    if (vt) vt.textContent = titleMap[viewName] || "Activity Log";

    renderLogOrList();
  }

  function addLog(text, cls = "") {
    logHistory.push({ text, cls });
    if (runState.activeView === "log") {
      const log = document.getElementById("psc-log");
      if (!log) return;
      const div = document.createElement("div");
      div.className = "psc-log-item " + cls;
      div.textContent = text;
      log.appendChild(div);
      log.scrollTop = log.scrollHeight;
    }
  }

  function renderLogOrList() {
    const box = document.getElementById("psc-log");
    if (!box) return;
    box.innerHTML = "";

    if (runState.activeView === "log") {
      for (const entry of logHistory.slice(-220)) {
        const div = document.createElement("div");
        div.className = "psc-log-item " + (entry.cls || "");
        div.textContent = entry.text;
        box.appendChild(div);
      }
      box.scrollTop = box.scrollHeight;
      return;
    }

    const filtered = Array.from(itemMap.values()).filter((it) => it.status === runState.activeView);
    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "psc-log-item";
      empty.textContent = "No items in this category.";
      box.appendChild(empty);
      return;
    }

    for (const it of filtered) {
      const row = document.createElement("div");
      row.className = "psc-item-row";
      const link = document.createElement("a");
      link.href = it.url;
      link.target = "_blank";
      link.textContent = (it.isBundle ? "[Bundle] " : "") + it.name;
      const tag = document.createElement("span");
      tag.className = "psc-item-tag";
      tag.title = it.reason || it.status;
      tag.textContent = it.reason || it.status;
      row.appendChild(link);
      row.appendChild(tag);
      box.appendChild(row);
    }
  }

  function renderStatsUI(statusText) {
    const c = computeExactCounts();
    const elTotal = document.getElementById("psc-total-count");
    if (!elTotal) return;

    elTotal.textContent = c.unknown > 0 ? `${c.total} (${c.unknown} pending)` : String(c.total);
    document.getElementById("psc-st-unowned").textContent = c.unowned;
    document.getElementById("psc-st-claimed").textContent = c.claimed;
    document.getElementById("psc-st-owned").textContent = c.owned;
    document.getElementById("psc-st-paid").textContent = c.paid;
    document.getElementById("psc-st-failed").textContent = c.failed;

    const doneCount = phaseProcessed.size;
    const pct = runState.phaseTotal > 0 ? Math.min(100, Math.round((doneCount / runState.phaseTotal) * 100)) : 0;
    document.getElementById("psc-bar").style.width = pct + "%";
    document.getElementById("psc-progress-pct").textContent = pct + "%";

    if (statusText) {
      document.getElementById("psc-progress-text").textContent = statusText;
    }

    const badge = document.getElementById("psc-fab-badge");
    if (badge) {
      if (runState.running && runState.phaseTotal > 0) {
        badge.style.display = "block";
        badge.textContent = `${doneCount}/${runState.phaseTotal}`;
      } else {
        badge.style.display = "none";
      }
    }

    if (runState.activeView !== "log") {
      renderLogOrList();
    }
  }

  function getTabSettings() {
    const val = document.getElementById("psc-opt-tabs").value;
    if (val === "vis1") return { concurrency: 1, visibleMode: true };
    return { concurrency: Math.min(100, Math.max(1, parseInt(val, 10) || 25)), visibleMode: false };
  }

  function mergeDiscoveredItems(items) {
    let added = 0;
    for (const it of items) {
      if (!it || !it.key) continue;
      const existing = itemMap.get(it.key);
      if (!existing) {
        itemMap.set(it.key, it);
        added++;
      } else if (existing.status === "unknown" && it.status !== "unknown") {
        existing.status = it.status;
        existing.reason = it.reason;
        existing.cardFreeHint = it.cardFreeHint;
      } else if (existing.status !== "unowned" && it.status === "unowned") {
        existing.status = "unowned";
        existing.reason = it.reason;
        existing.cardFreeHint = true;
      }
    }
    return added;
  }

  async function inspectShopAndPrompt() {
    if (runState.running || runState.scanning) return;
    runState.scanning = true;
    hideConfirmPrompt();

    const inspectBtn = document.getElementById("psc-inspect-btn");
    const includeSubpages = document.getElementById("psc-opt-subpages").checked;
    inspectBtn.disabled = true;
    inspectBtn.textContent = "Scanning...";

    itemMap.clear();
    phaseProcessed.clear();
    runState.phaseTotal = 0;
    runState.hasScanned = false;
    addLog("[SCAN] Scanning main shop and carousels...", "psc-log-warn");
    renderStatsUI("Scanning shop...");

    const discoveredSubpages = new Set();
    await thoroughScanCurrentPage(itemMap, discoveredSubpages, (n) => {
      renderStatsUI(`Scanning shop (${n} found)...`);
    });

    const curCanon = canonicalItemPath(window.location.href);
    const subUrlsToScan = [];
    if (includeSubpages) {
      if (curCanon === "/item-shop") {
        const jamUrl = `${window.location.origin}${window.location.pathname.replace(/\/+$/, "")}/jam-tracks${window.location.search || ""}`;
        discoveredSubpages.add(jamUrl);
      }
      const seenSubCanon = new Set([curCanon]);
      for (const u of discoveredSubpages) {
        const c = canonicalItemPath(u);
        if (c && !seenSubCanon.has(c)) {
          seenSubCanon.add(c);
          subUrlsToScan.push(u);
        }
      }
    }

    runState.scanning = false;
    runState.hasScanned = true;

    const ambiguous = Array.from(itemMap.values()).filter((it) => it.status === "unknown");
    const c = computeExactCounts();
    addLog(
      `[SCAN] Main page: ${c.total} items (${c.unowned} unclaimed, ${c.owned} owned, ${c.paid} paid` +
      (ambiguous.length > 0 ? `, ${ambiguous.length} pending)` : ")"),
      "psc-log-ok"
    );

    if (subUrlsToScan.length > 0 || ambiguous.length > 0) {
      const { concurrency, visibleMode } = getTabSettings();
      const pauseBtn = document.getElementById("psc-pause-btn");
      const stopBtn = document.getElementById("psc-stop-btn");
      runState.running = true;
      phaseProcessed.clear();
      runState.phaseTotal = subUrlsToScan.length > 0 ? subUrlsToScan.length : ambiguous.length;
      inspectBtn.style.display = "none";
      pauseBtn.style.display = "block";
      stopBtn.style.display = "block";

      if (subUrlsToScan.length > 0) {
        addLog(`[SCAN] Checking ${subUrlsToScan.length} subpages (Jam Tracks, categories)...`, "psc-log-warn");
      }

      const resp = await sendRuntimeMessage({
        type: "PSC_START_WORKFLOW",
        mode: subUrlsToScan.length > 0 ? "scan_subpages" : "inspect_ambiguous",
        subpageUrls: subUrlsToScan,
        items: ambiguous,
        concurrency,
        visibleMode,
        bundlesFirst: true
      });
      if (!resp || !resp.ok) {
        addLog("[ERR] Subpage scan failed: " + ((resp && resp.error) || "Unknown error"), "psc-log-err");
        resetButtons();
        showConfirmPrompt(false);
      }
      return;
    }

    inspectBtn.disabled = false;
    inspectBtn.textContent = "Rescan Shop";
    renderStatsUI(`Scan complete (${c.unowned} unclaimed, ${c.owned} owned)`);
    showConfirmPrompt(false);
  }

  async function startClaimingQueue() {
    if (runState.running || runState.scanning) return;
    hideConfirmPrompt();

    const bundlesFirst = document.getElementById("psc-opt-bundles").checked;
    const { concurrency, visibleMode } = getTabSettings();
    const queue = Array.from(itemMap.values()).filter((it) => it.status === "unowned" || it.status === "failed");

    if (queue.length === 0) {
      addLog("[INFO] No unclaimed items left.", "psc-log-ok");
      renderStatsUI("Done");
      return;
    }

    if (bundlesFirst) {
      queue.sort((a, b) => Number(b.isBundle) - Number(a.isBundle));
    }

    const inspectBtn = document.getElementById("psc-inspect-btn");
    const pauseBtn = document.getElementById("psc-pause-btn");
    const stopBtn = document.getElementById("psc-stop-btn");

    runState.running = true;
    runState.paused = false;
    phaseProcessed.clear();
    runState.phaseTotal = queue.length;

    inspectBtn.style.display = "none";
    pauseBtn.style.display = "block";
    pauseBtn.textContent = "Pause";
    stopBtn.style.display = "block";

    const tabLabel = visibleMode ? "1 visible tab" : `${Math.min(concurrency, queue.length)} parallel tabs`;
    addLog(`[INFO] Claiming ${queue.length} items across ${tabLabel}...`, "psc-log-ok");
    renderStatsUI(`Claiming (0/${queue.length})`);

    const resp = await sendRuntimeMessage({
      type: "PSC_START_WORKFLOW",
      mode: "claim",
      items: queue,
      concurrency,
      visibleMode,
      bundlesFirst
    });

    if (!resp || !resp.ok) {
      addLog("[ERR] Failed to start: " + ((resp && resp.error) || "Worker did not respond"), "psc-log-err");
      resetButtons();
    }
  }

  async function stopWorkflow() {
    await sendRuntimeMessage({ type: "PSC_STOP_RUN" });
    addLog("[INFO] Stopping and closing worker tabs...", "psc-log-warn");
  }

  async function togglePause() {
    const resp = await sendRuntimeMessage({ type: "PSC_TOGGLE_PAUSE" });
    if (resp && resp.ok) {
      runState.paused = resp.paused;
      document.getElementById("psc-pause-btn").textContent = runState.paused ? "Resume" : "Pause";
      addLog(runState.paused ? "[INFO] Paused." : "[INFO] Resumed.", "psc-log-warn");
    }
  }

  function resetButtons() {
    runState.running = false;
    runState.paused = false;
    runState.phase = "idle";
    const inspectBtn = document.getElementById("psc-inspect-btn");
    const pauseBtn = document.getElementById("psc-pause-btn");
    const stopBtn = document.getElementById("psc-stop-btn");
    if (inspectBtn) {
      inspectBtn.style.display = "block";
      inspectBtn.disabled = false;
      inspectBtn.textContent = runState.hasScanned ? "Rescan Shop" : "Scan Shop";
    }
    if (pauseBtn) pauseBtn.style.display = "none";
    if (stopBtn) stopBtn.style.display = "none";
    renderStatsUI();
  }

  function updateItemFromInspect(item, result) {
    const entry = itemMap.get(item.key);
    if (!entry) return;
    const st = (result && result.status) || "failed";
    if (st === "cancelled") return;

    phaseProcessed.add(item.key);
    entry.reason = (result && result.reason) || "";
    if (st === "unowned_free") { entry.status = "unowned"; entry.cardFreeHint = true; }
    else if (st === "owned") entry.status = "owned";
    else if (st === "paid") entry.status = "paid";
    else entry.status = "failed";
  }

  function updateItemFromClaim(item, result) {
    const entry = itemMap.get(item.key);
    if (!entry) return;
    const st = (result && result.status) || "failed";
    if (st === "cancelled") return;

    phaseProcessed.add(item.key);
    entry.reason = (result && result.reason) || "";
    if (st === "claimed") entry.status = "claimed";
    else if (st === "owned") entry.status = "owned";
    else if (st === "paid") entry.status = "paid";
    else entry.status = "failed";
  }

  window.__PSC_UI_HANDLER__ = (msg) => {
    if (msg.type === "PSC_PHASE_CHANGE") {
      runState.phase = msg.phase;
      phaseProcessed.clear();
      runState.phaseTotal = msg.total || 0;
      const lbl =
        msg.phase === "subscan"
          ? "Scanning subpages"
          : msg.phase === "inspect"
          ? "Verifying items"
          : "Claiming";
      renderStatsUI(`${lbl} (${msg.workers} tabs): 0/${msg.total}`);
    } else if (msg.type === "PSC_SUBSCAN_MERGE") {
      phaseProcessed.add(msg.url);
      const added = mergeDiscoveredItems(msg.items || []);
      const c = computeExactCounts();
      addLog(`[SCAN] ${canonicalItemPath(msg.url)}: +${added} items (${c.unowned} unclaimed total)`, "psc-log-ok");
      renderStatsUI(`Scanning subpages (${phaseProcessed.size}/${runState.phaseTotal})`);
    } else if (msg.type === "PSC_ITEM_START") {
      const lbl = msg.phase === "inspect" ? "Verifying" : "Claiming";
      renderStatsUI(`${lbl} (${phaseProcessed.size}/${runState.phaseTotal}): ${msg.item.name}`);
    } else if (msg.type === "PSC_INSPECT_RESULT") {
      const r = msg.result || {};
      updateItemFromInspect(msg.item, r);
      const pfx = msg.isRetry ? "[RETRY] " : "";
      if (r.status === "unowned_free") addLog(`[FREE] ${pfx}${msg.item.name}`, "psc-log-warn");
      else if (r.status === "owned") addLog(`[OWNED] ${pfx}${msg.item.name}`);
      else if (r.status === "paid") addLog(`[PAID] ${pfx}${msg.item.name} (${r.reason})`);
      else if (r.status !== "cancelled") addLog(`[ERR] ${pfx}${msg.item.name} - ${r.reason || "Error"}`, "psc-log-err");
      renderStatsUI(`Verifying (${phaseProcessed.size}/${runState.phaseTotal})`);
    } else if (msg.type === "PSC_CLAIM_RESULT") {
      const r = msg.result || {};
      updateItemFromClaim(msg.item, r);
      const pfx = msg.isRetry ? "[RETRY] " : "";
      if (r.status === "claimed") addLog(`[OK] ${pfx}${msg.item.name}`, "psc-log-ok");
      else if (r.status === "owned") addLog(`[OWNED] ${pfx}${msg.item.name}`);
      else if (r.status === "paid") addLog(`[PAID] ${pfx}${msg.item.name} (${r.reason})`, "psc-log-warn");
      else if (r.status !== "cancelled") addLog(`[ERR] ${pfx}${msg.item.name} - ${r.reason || "Error"}`, "psc-log-err");
      renderStatsUI(`Claiming (${phaseProcessed.size}/${runState.phaseTotal})`);
    } else if (msg.type === "PSC_LOG") {
      addLog(msg.text, "psc-log-warn");
    } else if (msg.type === "PSC_EMERGENCY_STOP") {
      addLog("[STOP] " + msg.reason, "psc-log-err");
      resetButtons();
      renderStatsUI("Emergency stop");
    } else if (msg.type === "PSC_RUN_DONE") {
      const c = computeExactCounts();
      resetButtons();
      if (msg.mode === "scan_subpages" || msg.mode === "inspect_ambiguous") {
        const msgTxt = msg.cancelled
          ? `Scan stopped (${c.unowned} unclaimed, ${c.owned} owned)`
          : `Scan complete: ${c.unowned} unclaimed, ${c.owned} owned, ${c.paid} paid`;
        addLog("[INFO] " + msgTxt, "psc-log-ok");
        renderStatsUI(msgTxt);
        if (!msg.cancelled) showConfirmPrompt(false);
      } else {
        const summary = msg.cancelled
          ? `Stopped: ${c.claimed} claimed, ${c.unowned} remaining`
          : `Done: ${c.claimed} claimed, ${c.owned} owned, ${c.paid} paid, ${c.failed} failed`;
        addLog("[INFO] " + summary, "psc-log-ok");
        renderStatsUI(summary);
        if (!msg.cancelled && c.failed > 0) {
          showConfirmPrompt(true);
        }
      }
    }
  };

  function ensureDashboardMounted() {
    if (isShopListingUrl()) {
      buildUI();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureDashboardMounted);
  } else {
    ensureDashboardMounted();
  }
  setInterval(ensureDashboardMounted, 1200);
})();
