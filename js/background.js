// ============================================================================
// GestureVid Pro Stealth v11.0 - True-Stealth Zero-Flash MV2 Background Engine
// Features:
// 1. Browser-level invisible User CSS (tabs.insertCSS cssOrigin: 'user')
// 2. In-flight 200 OK StreamFilter Surrogate Rewriting (zero data: URL leak)
// 3. In-flight HTML Inline Popunder & Anti-Adblock <script> Stripper (zero flash!)
// 4. 2-Pass $badfilter + $important + $redirect= + $denyallow= uBO Engine
// 5. YouTube StreamFilter JSON Pruner + Silent Popunder Tab Reaper
// ============================================================================
(function() {
    'use strict';

    const api = (typeof browser !== 'undefined') ? browser : chrome;
    const { StealthFilterEngine, SUBSCRIPTION_LISTS } = self.GVFilterEngine;
    const { getSurrogateForRequest, getPaddedText } = self.GVStealthSurrogates;

    const engine = new StealthFilterEngine();
    const DEFAULT_LIST_IDS = SUBSCRIPTION_LISTS.filter(l => l.enabledByDefault).map(l => l.id);

    const DEFAULT_SETTINGS = {
        adblockEnabled: true,
        stealthMode: 'stealth',
        streamSurrogates: true,     // In-flight 200 OK StreamFilter surrogate rewriting
        htmlStreamFilter: true,     // Strip inline popunder/anti-AB scripts from HTML before parse (zero flash!)
        userOriginCss: true,        // Invisible browser-level user CSS (zero DOM <style> trace)
        antiAdblockDefuser: true,
        videoAdSkipper: true,
        ytStreamPruner: true,
        stripTrackers: true,
        clickjackKiller: true,
        popupKiller: true,
        redirectModalKiller: true,
        scriptletsEnabled: true,
        cosmeticFiltering: true,
        showBadge: true,
        uiTheme: 'dark',
        adblockWhitelist: '',
        customFilterRules: '',
        enabledLists: DEFAULT_LIST_IDS,

        // GestureVid Pro Stealth
        gesturesEnabled: true,
        seekShort: 10,
        doubleClickSpeed: 280,
        longPressDelay: 460,
        longPressSpeed: 2.0,
        zoneSide: 0.30,
        swipeThreshold: 14,
        swipeVol: true,
        swipeBright: true,
        audioBoost: true,
        horizontalAction: 'scrub',
        longPress: true,
        haptics: true,
        mouseSwipes: false,
        pinchZoom: true,
        rotateSeek: false,
        miniDock: true,
        backgroundPlay: true,
        autoResume: true,
        keyboardShortcuts: true,
        siteMode: 'blacklist',
        domainList: ''
    };

    let settings = Object.assign({}, DEFAULT_SETTINGS);
    let whitelistedHosts = new Set();

    const tabHosts = new Map();
    const tabStats = new Map();
    const spawnedPopupTabs = new Map();
    const userCssInjectedTabs = new Map(); // tabId -> host (dedup per navigation)
    const rewrittenRequests = new Map(); // requestId -> { contentType } rewritten in-flight to 200 OK via StreamFilter
    let isUpdatingLists = false;

    const HAS_STREAM_FILTER = typeof api.webRequest.filterResponseData === 'function';

    let lifetimeStats = {
        totalBlocked: 0,
        totalSpoofed: 0,
        totalVideoAds: 0,
        totalPopups: 0,
        lastListUpdate: 0
    };

    function getOrCreateTabStat(tabId) {
        if (!tabStats.has(tabId)) {
            tabStats.set(tabId, { blocked: 0, spoofed: 0, videoAds: 0, popups: 0, logs: [] });
        }
        return tabStats.get(tabId);
    }

    function pushTabLog(tabId, host, type, mode, label) {
        if (tabId < 0) return;
        const stat = getOrCreateTabStat(tabId);
        stat.logs.unshift({ host, type, mode, label, time: Date.now() });
        if (stat.logs.length > 50) stat.logs.pop();
        updateBadge(tabId);
    }

    function rebuildWhitelistSet() {
        whitelistedHosts = new Set();
        const raw = (settings.adblockWhitelist || '').split(/\r?\n/);
        for (const item of raw) {
            const clean = item.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
            if (clean) whitelistedHosts.add(clean);
        }
    }

    // Built-in ecosystem exclusion: never run adblocker, CSS, scriptlets, HTML filter, or gestures on coinbelieve.com
    function isHardExcludedHost(host) {
        if (!host) return false;
        const h = String(host).toLowerCase();
        return h === 'coinbelieve.com' || h.endsWith('.coinbelieve.com');
    }

    function isHostWhitelisted(host) {
        if (!host) return false;
        const h = host.toLowerCase();
        if (isHardExcludedHost(h)) return true;
        if (whitelistedHosts.has(h)) return true;
        let dot = h.indexOf('.');
        while (dot !== -1) {
            if (whitelistedHosts.has(h.slice(dot + 1))) return true;
            dot = h.indexOf('.', dot + 1);
        }
        return false;
    }

    function updateBadge(tabId) {
        if (tabId < 0) return;
        const stat = tabStats.get(tabId);
        const host = tabHosts.get(tabId) || '';
        const siteOff = !settings.adblockEnabled || isHostWhitelisted(host);

        try {
            if (!settings.showBadge || siteOff) {
                api.browserAction.setBadgeText({ text: siteOff ? 'OFF' : '', tabId });
                api.browserAction.setBadgeBackgroundColor({ color: '#27272A', tabId });
                return;
            }
            const count = stat ? (stat.blocked + stat.videoAds + stat.popups) : 0;
            const text = count > 999 ? '999+' : (count > 0 ? String(count) : '');
            api.browserAction.setBadgeText({ text, tabId });
            api.browserAction.setBadgeBackgroundColor({
                color: settings.stealthMode === 'stealth' ? '#059669' : '#B91C1C',
                tabId
            });
            if (api.browserAction.setBadgeTextColor) {
                api.browserAction.setBadgeTextColor({ color: '#FFFFFF', tabId });
            }
        } catch (e) {}
    }

    // 2-Pass Compilation: Collect $badfilter first so uBO Unbreak disables broken rules cleanly!
    function compileAllFilters(cachedLists) {
        engine.reset();
        const listsObj = cachedLists || {};
        const activeIds = Array.isArray(settings.enabledLists) ? settings.enabledLists : DEFAULT_LIST_IDS;

        // Pass 1: Collect $badfilter cancellations
        for (const listId of activeIds) {
            if (listsObj[listId] && typeof listsObj[listId].content === 'string') {
                engine.collectBadfilters(listsObj[listId].content);
            }
        }
        if (settings.customFilterRules) {
            engine.collectBadfilters(settings.customFilterRules);
        }

        // Pass 2: Compile rules honoring $badfilter
        for (const listId of activeIds) {
            if (listsObj[listId] && typeof listsObj[listId].content === 'string') {
                engine.parseFilterText(listsObj[listId].content, 90000);
            }
        }
        if (settings.customFilterRules) {
            engine.parseFilterText(settings.customFilterRules, 20000);
        }
    }

    async function updateRemoteFilterLists(force = false) {
        if (isUpdatingLists) return { updated: 0, busy: true, ruleCount: engine.ruleCount };
        const now = Date.now();
        const HALF_DAY = 12 * 60 * 60 * 1000;
        if (!force && lifetimeStats.lastListUpdate && (now - lifetimeStats.lastListUpdate < HALF_DAY)) {
            return { updated: 0, skipped: true, ruleCount: engine.ruleCount };
        }

        isUpdatingLists = true;
        try {
            const stored = await storageGet({ cachedFilterLists: {} });
            const cached = stored.cachedFilterLists || {};
            const activeIds = Array.isArray(settings.enabledLists) ? settings.enabledLists : DEFAULT_LIST_IDS;
            let updatedCount = 0;

            await Promise.all(SUBSCRIPTION_LISTS.map(async (meta) => {
                if (!activeIds.includes(meta.id)) return;
                for (const url of meta.urls) {
                    try {
                        const resp = await fetch(url, { cache: 'no-cache' });
                        if (resp && resp.ok) {
                            const text = await resp.text();
                            if (text && text.length > 200) {
                                cached[meta.id] = { content: text, updatedAt: now, size: text.length };
                                updatedCount++;
                                break;
                            }
                        }
                    } catch (e) {}
                }
            }));

            lifetimeStats.lastListUpdate = now;
            await storageSet({ cachedFilterLists: cached, gvLifetimeStats: lifetimeStats });
            compileAllFilters(cached);
            return { updated: updatedCount, ruleCount: engine.ruleCount, timestamp: now };
        } finally {
            isUpdatingLists = false;
        }
    }

    function storageGet(keys) {
        return new Promise((resolve) => {
            try { api.storage.local.get(keys, (res) => resolve(res || {})); } catch (e) { resolve({}); }
        });
    }

    function storageSet(obj) {
        return new Promise((resolve) => {
            try { api.storage.local.set(obj, () => resolve()); } catch (e) { resolve(); }
        });
    }

    let statsPersistTimer = null;
    function scheduleStatsPersist() {
        if (statsPersistTimer) return;
        statsPersistTimer = setTimeout(() => {
            statsPersistTimer = null;
            storageSet({ gvLifetimeStats: lifetimeStats });
        }, 4000);
    }

    // =========================================================================
    // 1. INVISIBLE BROWSER-LEVEL USER CSS INJECTOR (Zero DOM <style> Trace!)
    // =========================================================================
    function injectUserOriginCss(tabId, frameId, host) {
        if (!settings.adblockEnabled || !settings.cosmeticFiltering || !settings.userOriginCss) return false;
        if (tabId < 0 || !host || isHostWhitelisted(host)) return false;
        if (!api.tabs || typeof api.tabs.insertCSS !== 'function') return false;

        const css = engine.buildUserCssForHost(host);
        if (!css) return false;

        try {
            const opts = {
                code: css,
                cssOrigin: 'user',
                runAt: 'document_start',
                allFrames: frameId === undefined
            };
            if (typeof frameId === 'number') opts.frameId = frameId;
            const maybePromise = api.tabs.insertCSS(tabId, opts);
            if (maybePromise && typeof maybePromise.catch === 'function') {
                maybePromise.catch(() => {});
            }
            userCssInjectedTabs.set(tabId + ':' + (frameId || 0), host);
            return true;
        } catch (e) {
            return false;
        }
    }

    if (api.webNavigation && api.webNavigation.onCommitted) {
        api.webNavigation.onCommitted.addListener((details) => {
            if (!details || details.tabId < 0 || !details.url || !details.url.startsWith('http')) return;
            const h = StealthFilterEngine.getHost(details.url);
            const topHost = tabHosts.get(details.tabId) || '';
            if (isHardExcludedHost(h) || isHardExcludedHost(topHost)) return;
            if (h) injectUserOriginCss(details.tabId, details.frameId, h);
        });
    }

    // =========================================================================
    // 2. IN-FLIGHT 200 OK STREAMFILTER SURROGATE REWRITER (Zero data: Leak!)
    // Keeps original https:// URL, HTTP 200 OK & CORS headers intact!
    // =========================================================================
    function attachSurrogateStreamRewriter(requestId, payload, contentType) {
        if (!HAS_STREAM_FILTER) return false;
        let encoded = null;
        if (payload instanceof Uint8Array) {
            encoded = payload;
        } else if (typeof payload === 'string') {
            encoded = new TextEncoder().encode(payload);
        } else {
            return false;
        }
        try {
            const filter = api.webRequest.filterResponseData(requestId);
            let sent = false;

            const deliver = () => {
                if (sent) return;
                sent = true;
                try {
                    if (encoded.byteLength > 0) filter.write(encoded);
                    filter.close();
                } catch (e) {}
            };

            // Discard upstream ad bytes cleanly as they arrive, emit 200 OK surrogate onstop
            // (Supports both padded text/JS shims AND binary 32x32 PNG image surrogates!)
            if (rewrittenRequests.size > 500) {
                const oldest = rewrittenRequests.keys().next().value;
                if (oldest) rewrittenRequests.delete(oldest);
            }
            rewrittenRequests.set(requestId, { contentType: contentType || null });
            filter.ondata = () => {};
            filter.onstop = () => { rewrittenRequests.delete(requestId); deliver(); };
            filter.onerror = () => { rewrittenRequests.delete(requestId); try { filter.close(); } catch (e) {} };
            return true;
        } catch (e) {
            return false;
        }
    }

    // =========================================================================
    // 3. IN-FLIGHT HTML STREAM FILTER (Strips Inline Popunder Scripts Before Parse!)
    // Eliminates screen flash because popunder scripts never execute in the first place!
    // =========================================================================
    const INLINE_POPUNDER_SIG_RE = /(?:_pop\s*\.\s*push|popads\.net|c1\.popads|popcash\.net|wpadmngr\.com|exoclick\.com|adsterra|effectivegatecpm|profitablegate|profitablecpmrate|propellerads|onclickalgo|onclickmax|monetag\.com|propu\.sh|tsyndicate|pemsrv\.com|hilltopads|clickadu|admaven|betteradsystem|popunderjs|fuckAdBlock|blockAdBlock|sniffAdBlock)/i;
    const INLINE_SCRIPT_TAG_RE = /<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;

    function attachHtmlStreamFilter(details, host) {
        if (!HAS_STREAM_FILTER) return;
        const domainRules = engine.getHtmlScriptFiltersForHost(host);
        // Only run HTML filter when domain has explicit uBO ##^ rules OR general inline popunder defense is on
        if (!settings.htmlStreamFilter && domainRules.length === 0) return;

        try {
            const filter = api.webRequest.filterResponseData(details.requestId);
            const chunks = [];
            let totalBytes = 0;
            const MAX_HTML_BYTES = 1800000; // 1.8MB cap (pass-through large downloads/apps immediately!)
            let bypassed = false;
            let checkedHtml = false;

            filter.ondata = (event) => {
                if (bypassed) { filter.write(event.data); return; }

                // Sniff first chunk to confirm it's actually HTML (never touch binary/JSON/PDF/video!)
                if (!checkedHtml) {
                    checkedHtml = true;
                    const headSample = new TextDecoder('utf-8', { fatal: false }).decode(event.data.slice(0, 256)).trimStart().toLowerCase();
                    if (!headSample.startsWith('<!doctype') && !headSample.startsWith('<html') && !headSample.startsWith('<head') && !headSample.startsWith('<!--')) {
                        bypassed = true;
                        filter.write(event.data);
                        filter.disconnect();
                        return;
                    }
                }

                totalBytes += event.data.byteLength;
                if (totalBytes > MAX_HTML_BYTES) {
                    bypassed = true;
                    for (const c of chunks) filter.write(c);
                    chunks.length = 0;
                    filter.write(event.data);
                    filter.disconnect();
                    return;
                }
                chunks.push(event.data);
            };

            filter.onstop = () => {
                if (bypassed) { try { filter.close(); } catch (e) {} return; }
                try {
                    const combined = new Uint8Array(totalBytes);
                    let offset = 0;
                    for (const c of chunks) {
                        combined.set(new Uint8Array(c), offset);
                        offset += c.byteLength;
                    }
                    const html = new TextDecoder('utf-8').decode(combined);
                    // Pre-parse passive discovery of rotating third-party AAB ad hosts (e.g. data-spot / /api/spots/ / /api/direct/)
                    try {
                        const aabTagRe = /<(?:script|iframe)\b[^>]*(?:data-spots?|data-aab|data-idzone|\/api\/(?:spots|direct)\/\d+)[^>]*>/gi;
                        let tagM;
                        while ((tagM = aabTagRe.exec(html)) !== null) {
                            const urlMatches = tagM[0].match(/(?:src|data-url|data-aab)\s*=\s*["']?(?:https?:)?\/\/([a-z0-9.-]+\.[a-z]{2,})/gi);
                            if (urlMatches) {
                                for (let u = 0; u < urlMatches.length; u++) {
                                    const hm = urlMatches[u].match(/\/\/([a-z0-9.-]+\.[a-z]{2,})/i);
                                    if (hm && hm[1]) engine.addRuntimeAdHost(hm[1], host);
                                }
                            }
                        }
                    } catch (e) {}
                    let strippedCount = 0;

                    const cleanedHtml = html.replace(INLINE_SCRIPT_TAG_RE, (fullMatch, body) => {
                        if (!body || body.length < 18 || body.length > 90000) return fullMatch;

                        // Check domain-specific uBO ##^script:has-text(...) rules first
                        for (let i = 0; i < domainRules.length; i++) {
                            if (domainRules[i].test(body)) {
                                strippedCount++;
                                return '<!-- -->';
                            }
                        }

                        // Check explicit known inline popunder / anti-adblock loader signatures
                        if (INLINE_POPUNDER_SIG_RE.test(body)) {
                            strippedCount++;
                            return '<!-- -->';
                        }
                        return fullMatch;
                    });

                    if (strippedCount > 0) {
                        filter.write(new TextEncoder().encode(cleanedHtml));
                        filter.close();
                        lifetimeStats.totalBlocked += strippedCount;
                        lifetimeStats.totalSpoofed += strippedCount;
                        scheduleStatsPersist();
                        if (details.tabId >= 0) {
                            const st = getOrCreateTabStat(details.tabId);
                            st.blocked += strippedCount;
                            st.spoofed += strippedCount;
                            pushTabLog(details.tabId, host, 'html', 'stealth', 'Inline Trap Stripped (' + strippedCount + ')');
                        }
                        return;
                    }

                    filter.write(combined);
                    filter.close();
                } catch (e) {
                    try { for (const c of chunks) filter.write(c); filter.close(); } catch (e2) {}
                }
            };
            filter.onerror = () => { try { filter.close(); } catch (e) {} };
        } catch (e) {}
    }

    // =========================================================================
    // 4. FIREFOX MV2 STREAMFILTER: IN-FLIGHT YOUTUBE AD JSON PRUNER
    // =========================================================================
    const YT_PLAYER_API_RE = /^https:\/\/(www|m|music)\.youtube\.com\/youtubei\/v1\/(player|next)(\?|$)/i;

    function attachYouTubeStreamPruner(details) {
        if (!HAS_STREAM_FILTER) return;
        try {
            const filter = api.webRequest.filterResponseData(details.requestId);
            const chunks = [];
            let totalBytes = 0;
            const MAX_BYTES = 6 * 1024 * 1024;
            let bypassed = false;

            filter.ondata = (event) => {
                if (bypassed) { filter.write(event.data); return; }
                totalBytes += event.data.byteLength;
                if (totalBytes > MAX_BYTES) {
                    bypassed = true;
                    for (const c of chunks) filter.write(c);
                    chunks.length = 0;
                    filter.write(event.data);
                    filter.disconnect();
                    return;
                }
                chunks.push(event.data);
            };

            filter.onstop = () => {
                if (bypassed) { try { filter.close(); } catch (e) {} return; }
                try {
                    const combined = new Uint8Array(totalBytes);
                    let offset = 0;
                    for (const c of chunks) {
                        combined.set(new Uint8Array(c), offset);
                        offset += c.byteLength;
                    }
                    const text = new TextDecoder('utf-8').decode(combined);
                    let pruned = false;

                    if (text.startsWith('{') && (text.includes('"adPlacements"') || text.includes('"playerAds"') || text.includes('"adSlots"') || text.includes('bkaEnforcementMessageViewModel'))) {
                        const obj = JSON.parse(text);
                        if (obj && typeof obj === 'object') {
                            if (Array.isArray(obj.adPlacements) && obj.adPlacements.length) { obj.adPlacements = []; pruned = true; }
                            if (Array.isArray(obj.playerAds) && obj.playerAds.length) { obj.playerAds = []; pruned = true; }
                            if (Array.isArray(obj.adSlots) && obj.adSlots.length) { obj.adSlots = []; pruned = true; }
                            if (obj.auxiliaryUi && obj.auxiliaryUi.messageRenderers && obj.auxiliaryUi.messageRenderers.bkaEnforcementMessageViewModel) {
                                delete obj.auxiliaryUi.messageRenderers.bkaEnforcementMessageViewModel;
                                pruned = true;
                            }
                            if (obj.playerResponse && typeof obj.playerResponse === 'object') {
                                if (Array.isArray(obj.playerResponse.adPlacements) && obj.playerResponse.adPlacements.length) { obj.playerResponse.adPlacements = []; pruned = true; }
                                if (Array.isArray(obj.playerResponse.playerAds) && obj.playerResponse.playerAds.length) { obj.playerResponse.playerAds = []; pruned = true; }
                                if (Array.isArray(obj.playerResponse.adSlots) && obj.playerResponse.adSlots.length) { obj.playerResponse.adSlots = []; pruned = true; }
                            }
                        }
                        if (pruned) {
                            filter.write(new TextEncoder().encode(JSON.stringify(obj)));
                            filter.close();
                            lifetimeStats.totalVideoAds++;
                            lifetimeStats.totalSpoofed++;
                            scheduleStatsPersist();
                            if (details.tabId >= 0) {
                                const st = getOrCreateTabStat(details.tabId);
                                st.videoAds++;
                                st.spoofed++;
                                pushTabLog(details.tabId, 'youtube.com', 'json', 'stealth', 'YT Stream Pruned');
                            }
                            return;
                        }
                    }
                    filter.write(combined);
                    filter.close();
                } catch (e) {
                    try { for (const c of chunks) filter.write(c); filter.close(); } catch (e2) {}
                }
            };
            filter.onerror = () => { try { filter.close(); } catch (e) {} };
        } catch (e) {}
    }

    // Silent popup tab close + instant source-tab focus restore (prevents flash!)
    function silentlyClosePopupTab(popupTabId, sourceTabId) {
        try {
            if (typeof sourceTabId === 'number' && sourceTabId >= 0) {
                api.tabs.update(sourceTabId, { active: true }, () => {
                    try { api.tabs.remove(popupTabId); } catch (e) {}
                });
            } else {
                api.tabs.remove(popupTabId);
            }
        } catch (e) {
            try { api.tabs.remove(popupTabId); } catch (e2) {}
        }
    }

    // =========================================================================
    // 5. MV2 SURGICAL NETWORK INTERCEPTOR (Zero Harm to Actual Site & Video!)
    // =========================================================================
    function handleBeforeRequest(details) {
        if (!settings.adblockEnabled) return;

        const { tabId, url, type, originUrl, documentUrl, initiator } = details;
        if (!url) return;

        // 1. Kill external app-hijack schemes immediately (zero Android modal!)
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            const curTabHost = tabId >= 0 ? (tabHosts.get(tabId) || '') : StealthFilterEngine.getHost(documentUrl || originUrl || initiator || '');
            if (isHardExcludedHost(curTabHost)) return;
            if (settings.redirectModalKiller && /^(intent|market|tg|whatsapp|fb-messenger|shopee|lazada|amzn|alipays|viber|line|snapchat|itms-apps|itms-appss):/i.test(url)) {
                lifetimeStats.totalPopups++;
                scheduleStatsPersist();
                if (tabId >= 0) {
                    const st = getOrCreateTabStat(tabId);
                    st.popups++;
                    pushTabLog(tabId, url.split(':')[0] + '://', 'intent', 'killed', 'App Modal Blocked');
                }
                return { cancel: true };
            }
            return;
        }

        // 2. MAIN_FRAME
        if (type === 'main_frame') {
            const destHost = StealthFilterEngine.getHost(url);
            if (isHardExcludedHost(destHost)) {
                if (tabId >= 0) {
                    spawnedPopupTabs.delete(tabId);
                    tabHosts.set(tabId, destHost);
                    tabStats.set(tabId, { blocked: 0, spoofed: 0, videoAds: 0, popups: 0, logs: [] });
                    updateBadge(tabId);
                }
                return;
            }
            const spawned = tabId >= 0 ? spawnedPopupTabs.get(tabId) : null;

            // A. Spawned popunder tab -> cancel BEFORE rendering & restore source tab silently
            if (settings.popupKiller && spawned && (Date.now() - spawned.createdAt < 6500)) {
                if (!isHostWhitelisted(spawned.sourceHost) && engine.isBlockedPopupOrRedirect(url, spawned.sourceHost, true)) {
                    spawnedPopupTabs.delete(tabId);
                    lifetimeStats.totalPopups++;
                    scheduleStatsPersist();
                    if (spawned.sourceTabId >= 0) {
                        const st = getOrCreateTabStat(spawned.sourceTabId);
                        st.popups++;
                        pushTabLog(spawned.sourceTabId, destHost || 'popunder', 'popup', 'killed', 'Popunder Killed');
                    }
                    silentlyClosePopupTab(tabId, spawned.sourceTabId);
                    return { cancel: true };
                }
            }

            // B. Same-tab forced redirect strictly to an explicit popunder/scam network
            const prevHost = tabId >= 0 ? (tabHosts.get(tabId) || '') : '';
            if (settings.redirectModalKiller && prevHost && !isHostWhitelisted(prevHost)) {
                if (engine.isBlockedPopupOrRedirect(url, prevHost, false)) {
                    lifetimeStats.totalPopups++;
                    scheduleStatsPersist();
                    if (tabId >= 0) {
                        const st = getOrCreateTabStat(tabId);
                        st.popups++;
                        pushTabLog(tabId, destHost, 'redirect', 'killed', 'Ad Redirect Blocked');
                    }
                    return { cancel: true };
                }
            }

            // Legitimate navigation
            if (tabId >= 0) {
                tabHosts.set(tabId, destHost);
                tabStats.set(tabId, { blocked: 0, spoofed: 0, videoAds: 0, popups: 0, logs: [] });
                updateBadge(tabId);
            }

            if (settings.stripTrackers && !isHostWhitelisted(destHost)) {
                const cleaned = StealthFilterEngine.stripTrackingParams(url);
                if (cleaned && cleaned !== url) {
                    return { redirectUrl: cleaned };
                }
            }

            // Attach in-flight HTML inline popunder/anti-AB script stripper (zero flash!)
            if (!isHostWhitelisted(destHost) && destHost !== 'youtube.com' && destHost !== 'www.youtube.com' && destHost !== 'm.youtube.com') {
                attachHtmlStreamFilter(details, destHost);
            }
            return;
        }

        // 3. SUBRESOURCES
        let pageHost = (tabId >= 0 && tabHosts.has(tabId)) ? tabHosts.get(tabId) : '';
        const docOriginHost = StealthFilterEngine.getHost(documentUrl || originUrl || initiator || '');
        if (!pageHost) {
            pageHost = docOriginHost;
        }
        if (isHardExcludedHost(pageHost) || isHardExcludedHost(docOriginHost) || isHardExcludedHost(StealthFilterEngine.getHost(url))) return;
        if (isHostWhitelisted(pageHost)) return;

        // YouTube in-flight StreamFilter JSON ad pruner
        if (settings.ytStreamPruner && (type === 'xmlhttprequest' || type === 'other') && YT_PLAYER_API_RE.test(url)) {
            attachYouTubeStreamPruner(details);
            return;
        }

        const decision = engine.evaluateRequest(url, type, pageHost);
        if (decision.action !== 'block') return;

        const reqHost = StealthFilterEngine.getHost(url);

        // STEALTH MODE (v11.0):
        // 1. HEAD probes return headers only (zero code/pixels) — allow cleanly so fetch({method:'HEAD'}) passes!
        // 2. In-Flight 200 OK StreamFilter Rewrite for scripts (with realistic byte padding), frames, XHR & binary 32x32 PNG images!
        // 3. Zero data: URI redirects on script/XHR/other/image when StreamFilter is active (passes CSP img-src & resource timing!)
        if (settings.stealthMode === 'stealth') {
            if (details.method === 'HEAD' && (type === 'xmlhttprequest' || type === 'other' || type === 'script' || type === 'image')) {
                lifetimeStats.totalBlocked++;
                lifetimeStats.totalSpoofed++;
                scheduleStatsPersist();
                if (tabId >= 0) {
                    const st = getOrCreateTabStat(tabId);
                    st.blocked++;
                    st.spoofed++;
                    pushTabLog(tabId, reqHost, type, 'stealth', 'Stealth HEAD Pass');
                }
                return;
            }

            const surrogate = getSurrogateForRequest(url, type, decision.redirectHint);
            if (surrogate) {
                if (settings.streamSurrogates && surrogate.preferStream && HAS_STREAM_FILTER) {
                    const payload = surrogate.binary ? surrogate.binary : (surrogate.text !== null ? getPaddedText(surrogate) : null);
                    if (payload !== null && attachSurrogateStreamRewriter(details.requestId, payload, surrogate.contentType)) {
                        lifetimeStats.totalBlocked++;
                        lifetimeStats.totalSpoofed++;
                        scheduleStatsPersist();
                        if (tabId >= 0) {
                            const st = getOrCreateTabStat(tabId);
                            st.blocked++;
                            st.spoofed++;
                            pushTabLog(tabId, reqHost, type, 'stealth', surrogate.label);
                        }
                        return; // Let real https:// 200 OK request proceed with rewritten body!
                    }
                }
                // Never redirect script/XHR/other (or images when StreamFilter is supported) to data: URI in Stealth mode
                if (surrogate.dataUri && type !== 'script' && type !== 'xmlhttprequest' && type !== 'other' && !(type === 'image' && HAS_STREAM_FILTER)) {
                    lifetimeStats.totalBlocked++;
                    lifetimeStats.totalSpoofed++;
                    scheduleStatsPersist();
                    if (tabId >= 0) {
                        const st = getOrCreateTabStat(tabId);
                        st.blocked++;
                        st.spoofed++;
                        pushTabLog(tabId, reqHost, type, 'stealth', surrogate.label);
                    }
                    return { redirectUrl: surrogate.dataUri };
                }
            }
        }

        // Clean instant cancel for pure trackers, bulk popunder scripts & ad beacons (0ms latency!)
        lifetimeStats.totalBlocked++;
        scheduleStatsPersist();
        if (tabId >= 0) {
            const st = getOrCreateTabStat(tabId);
            st.blocked++;
            pushTabLog(tabId, reqHost, type, 'block', decision.reason || 'Blocked');
        }
        return { cancel: true };
    }

    // 302 Ad Bounce Killer + StreamFilter 200 OK Header Hygiene
    function handleHeadersReceived(details) {
        if (!settings.adblockEnabled) return;
        const { requestId, tabId, type, statusCode, responseHeaders, url } = details;
        if (!responseHeaders) return;

        // Clean cache/length headers & normalize Content-Type on StreamFilter-rewritten 200 OK surrogates
        if (rewrittenRequests.has(requestId)) {
            const meta = rewrittenRequests.get(requestId);
            rewrittenRequests.delete(requestId);
            const cleaned = responseHeaders.filter((h) => {
                const n = (h.name || '').toLowerCase();
                if (n === 'content-length' || n === 'etag' || n === 'cache-control' || n === 'expires') return false;
                if (meta && meta.contentType && n === 'content-type') return false;
                return true;
            });
            if (meta && meta.contentType) {
                cleaned.push({ name: 'Content-Type', value: meta.contentType });
            }
            cleaned.push({ name: 'Cache-Control', value: 'no-store' });
            return { responseHeaders: cleaned };
        }

        if (!settings.redirectModalKiller) return;
        if (type !== 'main_frame' && type !== 'sub_frame') return;
        if (statusCode < 300 || statusCode >= 400) return;

        const pageHost = (tabId >= 0 && tabHosts.has(tabId)) ? tabHosts.get(tabId) : StealthFilterEngine.getHost(url);
        if (isHostWhitelisted(pageHost) || isHardExcludedHost(StealthFilterEngine.getHost(url))) return;

        const isSpawned = tabId >= 0 && spawnedPopupTabs.has(tabId);

        for (let i = 0; i < responseHeaders.length; i++) {
            const h = responseHeaders[i];
            if (h.name && h.name.toLowerCase() === 'location' && h.value) {
                const loc = h.value.trim();
                if (engine.isBlockedPopupOrRedirect(loc, pageHost, isSpawned)) {
                    lifetimeStats.totalPopups++;
                    scheduleStatsPersist();
                    if (tabId >= 0) {
                        const st = getOrCreateTabStat(tabId);
                        st.popups++;
                        pushTabLog(tabId, StealthFilterEngine.getHost(loc) || loc.slice(0, 28), '302', 'killed', '302 Ad Bounce Killed');
                    }
                    if (isSpawned && type === 'main_frame') {
                        const sp = spawnedPopupTabs.get(tabId);
                        spawnedPopupTabs.delete(tabId);
                        silentlyClosePopupTab(tabId, sp ? sp.sourceTabId : -1);
                    }
                    return { cancel: true };
                }
            }
        }
    }

    // Silent Zero-Flash Popup Tab Reaper
    if (api.webNavigation && api.webNavigation.onCreatedNavigationTarget) {
        api.webNavigation.onCreatedNavigationTarget.addListener((details) => {
            if (!settings.adblockEnabled || !settings.popupKiller) return;
            const sourceHost = tabHosts.get(details.sourceTabId) || '';
            const targetHost = details.url ? StealthFilterEngine.getHost(details.url) : '';
            if (isHostWhitelisted(sourceHost) || isHardExcludedHost(targetHost)) return;

            spawnedPopupTabs.set(details.tabId, {
                sourceTabId: details.sourceTabId,
                sourceHost,
                createdAt: Date.now()
            });

            if (details.url && engine.isBlockedPopupOrRedirect(details.url, sourceHost, true)) {
                spawnedPopupTabs.delete(details.tabId);
                silentlyClosePopupTab(details.tabId, details.sourceTabId);
                lifetimeStats.totalPopups++;
                scheduleStatsPersist();
                const st = getOrCreateTabStat(details.sourceTabId);
                st.popups++;
                pushTabLog(details.sourceTabId, StealthFilterEngine.getHost(details.url) || 'popunder', 'popup', 'killed', 'Popunder Killed');
            }
        });
    }

    api.tabs.onRemoved.addListener((tabId) => {
        tabHosts.delete(tabId);
        tabStats.delete(tabId);
        spawnedPopupTabs.delete(tabId);
    });

    api.tabs.onUpdated.addListener((tabId, changeInfo) => {
        if (changeInfo.url) {
            const updHost = StealthFilterEngine.getHost(changeInfo.url);
            if (isHardExcludedHost(updHost)) {
                spawnedPopupTabs.delete(tabId);
                tabHosts.set(tabId, updHost);
                updateBadge(tabId);
                return;
            }
            const spawned = spawnedPopupTabs.get(tabId);
            if (settings.adblockEnabled && settings.popupKiller && spawned && (Date.now() - spawned.createdAt < 6500)) {
                if (engine.isBlockedPopupOrRedirect(changeInfo.url, spawned.sourceHost, true)) {
                    spawnedPopupTabs.delete(tabId);
                    silentlyClosePopupTab(tabId, spawned.sourceTabId);
                    lifetimeStats.totalPopups++;
                    scheduleStatsPersist();
                    if (spawned.sourceTabId >= 0) {
                        const st = getOrCreateTabStat(spawned.sourceTabId);
                        st.popups++;
                        pushTabLog(spawned.sourceTabId, StealthFilterEngine.getHost(changeInfo.url) || 'popunder', 'popup', 'killed', 'Popunder Closed');
                    }
                    return;
                }
            }
            const host = StealthFilterEngine.getHost(changeInfo.url);
            if (host) tabHosts.set(tabId, host);
            updateBadge(tabId);
        }
    });

    api.webRequest.onBeforeRequest.addListener(
        handleBeforeRequest,
        { urls: ['<all_urls>'] },
        ['blocking']
    );

    api.webRequest.onHeadersReceived.addListener(
        handleHeadersReceived,
        { urls: ['http://*/*', 'https://*/*'], types: ['main_frame', 'sub_frame', 'script', 'xmlhttprequest', 'image', 'other'] },
        ['blocking', 'responseHeaders']
    );

    // Messaging API
    api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (!msg || !msg.type) return;

        if (msg.type === 'GV_GET_SHIELD_CONFIG') {
            const tabId = sender.tab ? sender.tab.id : -1;
            const frameId = typeof sender.frameId === 'number' ? sender.frameId : 0;
            const tabUrlHost = sender.tab ? StealthFilterEngine.getHost(sender.tab.url) : '';
            const host = msg.host || tabUrlHost;
            const hardExcluded = isHardExcludedHost(host) || isHardExcludedHost(tabUrlHost);
            const whitelisted = hardExcluded || isHostWhitelisted(host) || isHostWhitelisted(tabUrlHost);
            const active = settings.adblockEnabled && !whitelisted;

            // Inject invisible browser-level User CSS if not already injected for this frame
            let userCssApplied = false;
            if (active && settings.cosmeticFiltering && settings.userOriginCss && tabId >= 0) {
                const key = tabId + ':' + frameId;
                if (userCssInjectedTabs.get(key) === host) {
                    userCssApplied = true;
                } else {
                    userCssApplied = injectUserOriginCss(tabId, frameId, host);
                }
            }

            // Only send DOM fallback selectors if browser-level user CSS could NOT be applied
            const cosmetics = (active && settings.cosmeticFiltering && !userCssApplied)
                ? engine.getCosmeticsForHost(host)
                : { selectors: [], styleRules: [] };

            sendResponse({
                active,
                whitelisted,
                hardExcluded,
                stealthMode: settings.stealthMode,
                antiAdblockDefuser: settings.antiAdblockDefuser,
                videoAdSkipper: settings.videoAdSkipper,
                clickjackKiller: settings.clickjackKiller,
                popupKiller: settings.popupKiller,
                redirectModalKiller: settings.redirectModalKiller,
                cosmeticFiltering: settings.cosmeticFiltering && !userCssApplied,
                userCssApplied,
                baitSafeCss: (active && settings.cosmeticFiltering && !userCssApplied) ? engine.buildUserCssForHost(host) : '',
                selectors: cosmetics.selectors,
                styleRules: cosmetics.styleRules,
                scriptlets: (active && settings.scriptletsEnabled) ? engine.getScriptletsForHost(host) : []
            });
            return true;
        }

        if (msg.type === 'GV_REPORT_EVENT') {
            const tabId = sender.tab ? sender.tab.id : -1;
            const st = tabId >= 0 ? getOrCreateTabStat(tabId) : null;
            if (msg.kind === 'video_ad_skipped') {
                lifetimeStats.totalVideoAds++;
                if (st) st.videoAds++;
                pushTabLog(tabId, msg.detail || 'Video Ad', 'media', 'stealth', 'Video Ad Skipped');
            } else if (msg.kind === 'popup_blocked' || msg.kind === 'intent_blocked') {
                lifetimeStats.totalPopups++;
                if (st) st.popups++;
                pushTabLog(tabId, msg.detail || 'Redirect', 'popup', 'killed', msg.kind === 'intent_blocked' ? 'App Modal Blocked' : 'Popup Swallowed');
            } else if (msg.kind === 'clickjack_killed') {
                lifetimeStats.totalPopups++;
                if (st) st.popups++;
                pushTabLog(tabId, msg.detail || 'Ad Trap', 'dom', 'stealth', 'Ad Trap Removed');
            } else if (msg.kind === 'anti_ab_defused') {
                lifetimeStats.totalSpoofed++;
                if (st) st.spoofed++;
                pushTabLog(tabId, msg.detail || 'Anti-AB', 'script', 'stealth', 'Anti-AB Defused');
            }
            scheduleStatsPersist();
            sendResponse({ ok: true });
            return true;
        }

        if (msg.type === 'GV_ADD_CUSTOM_RULE') {
            const rule = (msg.rule || '').trim();
            if (rule) {
                const existing = (settings.customFilterRules || '').trim();
                const updated = existing ? (existing + '\n' + rule) : rule;
                settings.customFilterRules = updated;
                storageSet({ customFilterRules: updated }).then(async () => {
                    const stored = await storageGet({ cachedFilterLists: {} });
                    compileAllFilters(stored.cachedFilterLists);
                    sendResponse({ ok: true, ruleCount: engine.ruleCount });
                });
                return true;
            }
            sendResponse({ ok: false });
            return true;
        }

        if (msg.type === 'GV_GET_TAB_STATUS') {
            const tabId = msg.tabId;
            const host = msg.host || tabHosts.get(tabId) || '';
            const stat = tabStats.get(tabId) || { blocked: 0, spoofed: 0, videoAds: 0, popups: 0, logs: [] };
            sendResponse({
                host,
                whitelisted: isHostWhitelisted(host),
                hardExcluded: isHardExcludedHost(host),
                tabStat: stat,
                lifetimeStats,
                ruleCount: engine.ruleCount,
                isUpdatingLists,
                streamFilterSupported: HAS_STREAM_FILTER,
                subscriptions: SUBSCRIPTION_LISTS.map(s => ({
                    id: s.id,
                    title: s.title,
                    group: s.group,
                    enabled: (settings.enabledLists || DEFAULT_LIST_IDS).includes(s.id)
                }))
            });
            return true;
        }

        if (msg.type === 'GV_TOGGLE_SITE_WHITELIST') {
            const host = (msg.host || '').trim().toLowerCase();
            if (!host) { sendResponse({ ok: false }); return true; }
            if (isHardExcludedHost(host)) {
                sendResponse({ ok: true, whitelisted: true, hardExcluded: true });
                return true;
            }
            const lines = (settings.adblockWhitelist || '').split(/\r?\n/).map(s => s.trim().toLowerCase()).filter(Boolean);
            const idx = lines.indexOf(host);
            let nowWhitelisted = false;
            if (idx === -1) { lines.push(host); nowWhitelisted = true; }
            else { lines.splice(idx, 1); nowWhitelisted = false; }
            settings.adblockWhitelist = lines.join('\n');
            rebuildWhitelistSet();
            storageSet({ adblockWhitelist: settings.adblockWhitelist }).then(() => {
                if (typeof msg.tabId === 'number') updateBadge(msg.tabId);
                sendResponse({ ok: true, whitelisted: nowWhitelisted });
            });
            return true;
        }

        if (msg.type === 'GV_UPDATE_LISTS') {
            updateRemoteFilterLists(true).then((res) => sendResponse({ ok: true, ...res })).catch(() => sendResponse({ ok: false }));
            return true;
        }

        if (msg.type === 'GV_REGISTER_AD_HOST') {
            const pageHost = msg.pageHost || (sender.tab ? StealthFilterEngine.getHost(sender.tab.url) : '');
            if (Array.isArray(msg.hosts)) {
                for (let i = 0; i < msg.hosts.length; i++) {
                    engine.addRuntimeAdHost(msg.hosts[i], pageHost);
                }
            } else if (msg.adHost) {
                engine.addRuntimeAdHost(msg.adHost, pageHost);
            }
            sendResponse({ ok: true });
            return true;
        }

        if (msg.type === 'GV_RESET_STATS') {
            lifetimeStats = { totalBlocked: 0, totalSpoofed: 0, totalVideoAds: 0, totalPopups: 0, lastListUpdate: lifetimeStats.lastListUpdate };
            storageSet({ gvLifetimeStats: lifetimeStats }).then(() => sendResponse({ ok: true }));
            return true;
        }
    });

    api.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        let needRecompile = false;
        let needBadgeRefresh = false;

        for (const key of Object.keys(changes)) {
            if (key in DEFAULT_SETTINGS) {
                settings[key] = changes[key].newValue;
                if (key === 'adblockWhitelist') { rebuildWhitelistSet(); needBadgeRefresh = true; }
                if (key === 'adblockEnabled' || key === 'showBadge' || key === 'stealthMode') needBadgeRefresh = true;
                if (key === 'customFilterRules' || key === 'enabledLists') needRecompile = true;
            }
        }
        if (needRecompile) {
            storageGet({ cachedFilterLists: {} }).then((res) => compileAllFilters(res.cachedFilterLists));
        }
        if (needBadgeRefresh) {
            api.tabs.query({}, (tabs) => { if (Array.isArray(tabs)) tabs.forEach(t => updateBadge(t.id)); });
        }
    });

    if (api.alarms) {
        api.alarms.create('gv_filter_sync', { periodInMinutes: 720 });
        api.alarms.onAlarm.addListener((alarm) => {
            if (alarm.name === 'gv_filter_sync') updateRemoteFilterLists(false);
        });
    }

    async function init() {
        const stored = await storageGet(null);
        for (const k of Object.keys(DEFAULT_SETTINGS)) {
            if (stored[k] !== undefined) settings[k] = stored[k];
        }
        if (!stored.gvV110Migrated) {
            settings.enabledLists = DEFAULT_LIST_IDS;
            settings.streamSurrogates = true;
            settings.htmlStreamFilter = true;
            settings.userOriginCss = true;
            await storageSet({
                enabledLists: DEFAULT_LIST_IDS,
                streamSurrogates: true,
                htmlStreamFilter: true,
                userOriginCss: true,
                gvV110Migrated: true
            });
        }
        if (stored.gvLifetimeStats) {
            lifetimeStats = Object.assign(lifetimeStats, stored.gvLifetimeStats);
        }
        rebuildWhitelistSet();
        compileAllFilters(stored.cachedFilterLists);

        api.tabs.query({}, (tabs) => {
            if (Array.isArray(tabs)) {
                tabs.forEach(t => {
                    if (t.url) tabHosts.set(t.id, StealthFilterEngine.getHost(t.url));
                    updateBadge(t.id);
                });
            }
        });

        if (!lifetimeStats.lastListUpdate || !stored.gvV110Migrated) {
            setTimeout(() => updateRemoteFilterLists(true), 1200);
        }
    }

    api.runtime.onInstalled.addListener((details) => {
        if (details.reason === 'install') {
            api.tabs.create({ url: 'https://thisisme.bio/dorazombiiee' });
        }
    });

    init();
})();
