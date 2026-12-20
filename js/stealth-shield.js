// ============================================================================
// GestureVid Pro Stealth v11.0 - Zero-Fingerprint Stealth Shield
// - NO global Function.prototype.toString tampering (defeats cross-realm checks)
// - Normal writable data properties (NO suspicious getter descriptors)
// - Browser-level User CSS (NO DOM <style> tag unless fallback needed)
// - Native window.open arity (open.length === 0) + OAuth/Login allowlist
// - Silent zero-flash popunder & Android app-modal neutralization
// ============================================================================
(function() {
    'use strict';

    const api = (typeof browser !== 'undefined') ? browser : chrome;
    const host = (location.hostname || '').toLowerCase();
    if (!host || host === 'coinbelieve.com' || host.endsWith('.coinbelieve.com')) return;
    try {
        const topHost = (window.top && window.top.location && window.top.location.hostname || '').toLowerCase();
        if (topHost === 'coinbelieve.com' || topHost.endsWith('.coinbelieve.com')) return;
    } catch (e) {}

    const WHITELIST_CACHE_KEY = '__gv_wl_v110';
    const SCRIPTLET_CACHE_KEY = '__gv_sc_v110';
    let cachedWhitelisted = false;
    let cachedScriptlets = [];
    try {
        cachedWhitelisted = sessionStorage.getItem(WHITELIST_CACHE_KEY) === '1';
        const rawSc = sessionStorage.getItem(SCRIPTLET_CACHE_KEY);
        if (rawSc) {
            const parsed = JSON.parse(rawSc);
            if (Array.isArray(parsed)) cachedScriptlets = parsed;
        }
    } catch (e) {}

    const randId = () => '_v' + Math.random().toString(36).slice(2, 11);
    const EVT_TO_CONTENT = randId();
    const EVT_TO_MAIN = randId();

    let shieldState = {
        active: !cachedWhitelisted,
        stealthMode: 'stealth',
        antiAdblockDefuser: true,
        videoAdSkipper: true,
        clickjackKiller: true,
        popupKiller: true,
        redirectModalKiller: true,
        cosmeticFiltering: false,
        userCssApplied: true,
        selectors: [],
        styleRules: [],
        scriptlets: []
    };

    let zapperActive = false;

    // -------------------------------------------------------------------------
    // 1. ZERO-FINGERPRINT SYNCHRONOUS MAIN-WORLD GUARD
    // -------------------------------------------------------------------------
    function injectCoreMainWorldSync() {
        if (cachedWhitelisted) return;

        const code = `(function(){
            'use strict';
            const CH_OUT = ${JSON.stringify(EVT_TO_CONTENT)};
            const CH_IN = ${JSON.stringify(EVT_TO_MAIN)};
            const INIT_SCRIPTLETS = ${JSON.stringify(cachedScriptlets)};

            const S = {
                active: true,
                antiAB: true,
                popupKill: true,
                modalKill: true,
                stealth: true
            };

            function report(kind, detail) {
                try { window.dispatchEvent(new CustomEvent(CH_OUT, { detail: { kind, detail } })); } catch(e) {}
            }

            // Realistic fake WindowProxy (silently absorbs popunders -> ZERO screen flash!)
            function makeFakeWin(url) {
                const win = {
                    closed: false,
                    opener: window,
                    location: { href: url || 'about:blank', assign: function(){}, replace: function(){}, reload: function(){} },
                    document: { write: function(){}, writeln: function(){}, close: function(){}, open: function(){ return this; } },
                    focus: function(){},
                    blur: function(){},
                    close: function(){ this.closed = true; },
                    postMessage: function(){},
                    addEventListener: function(){},
                    removeEventListener: function(){}
                };
                return win;
            }

            // Trusted OAuth / Login / Payment popup hosts (NEVER block legitimate popups!)
            const TRUSTED_POPUP_HOSTS_RE = /(?:^|\\.)(google\\.com|accounts\\.google\\.com|apple\\.com|microsoftonline\\.com|live\\.com|github\\.com|paypal\\.com|stripe\\.com|razorpay\\.com|discord\\.com|facebook\\.com|twitter\\.com|x\\.com|cloudflare\\.com|hcaptcha\\.com|recaptcha\\.net|coinbelieve\\.com)$/i;

            // External app-open schemes & ad/popunder classifiers
            const EXTERNAL_SCHEME_RE = /^(intent|market|tg|whatsapp|fb-messenger|shopee|lazada|amzn|alipays|viber|line|snapchat|itms-apps|itms-appss):/i;
            const KNOWN_BAD_POP_RE = /(popads\\.net|popcash\\.net|propellerads|propellerclick|monetag\\.com|propu\\.sh|adsterra|effectivegatecpm|profitablegate|profitablecpmrate|highperformanceformat|topcreativeformat|exoclick\\.com|realsrv\\.com|magsrv\\.com|tsyndicate|pemsrv\\.com|exdynsrv\\.com|juicyads\\.com|hilltopads|clickadu|clickadilla|admaven|ad-maven|trafficjunky|trafficstars|adcash\\.com|acscdn\\.com|oclasrv\\.com|wpadmngr\\.com|galaksion|evadav|adspyglass|adtng\\.com|adsco\\.re|bongacash|crakrevenue|1xbet-ads|bet365affiliates|clksite\\.com|clkrev\\.com|onclickalgo|onclickmax|onclickbright|popunderjs)/i;
            const SUSPICIOUS_AD_PATH_RE = /(\\/(afu\\.php|popunder|popads|clk\\.php|trackclick|adclick|exitpopup)\\b|[?&](click_id|clickid|zoneid|zone_id|pubid|popunder|var_id)=)/i;
            const BURNER_AD_TLD_RE = /\\.(cfd|sbs|icu|buzz|loan|gq|ml|tk|ga|cf|bid|click|top|cam|monster|rest|surf|hair|autos|boats|homes|skin|quest)$/i;

            function getHost(u) {
                try { return new URL(u, location.href).hostname.toLowerCase(); } catch(e) { return ''; }
            }
            function getBase(h) {
                const p = h.split('.');
                return p.length <= 2 ? h : p.slice(-2).join('.');
            }
            function isCrossOrigin(u) {
                if (!u || u === 'about:blank' || u.startsWith('#') || u.startsWith('javascript:')) return false;
                const h = getHost(u);
                if (!h) return false;
                return getBase(h) !== getBase(location.hostname.toLowerCase());
            }

            // Track direct taps on <video> elements (never flags buttons/links!)
            let lastVideoTapAt = 0;
            ['pointerdown', 'touchstart', 'mousedown'].forEach(evtName => {
                window.addEventListener(evtName, (e) => {
                    if (!S.active || !e.isTrusted || !e.target || e.target.nodeType !== 1) return;
                    const t = e.target;
                    const isRealControl = t.closest && t.closest('button, a[href], input, select, [role="button"], [role="link"]');
                    if (!isRealControl && (t.tagName === 'VIDEO' || (t.closest && t.closest('video')))) {
                        lastVideoTapAt = Date.now();
                    }
                }, true);
            });

            function isAdOrModalUrl(rawUrl, allowVideoTapGuard) {
                if (!S.active) return false;
                const url = String(rawUrl || '').trim();

                // 1. Always kill external app-open schemes (stops Android "Allow site to open this link" modal!)
                if (S.modalKill && EXTERNAL_SCHEME_RE.test(url)) {
                    report('intent_blocked', url.split(':')[0] + '://');
                    return true;
                }

                if (!S.popupKill) return false;

                // 2. Same-origin or trusted OAuth/payment host -> NEVER block!
                if (url && url !== 'about:blank') {
                    if (!isCrossOrigin(url)) return false;
                    const dh = getHost(url);
                    if (dh && TRUSTED_POPUP_HOSTS_RE.test(dh)) return false;
                }

                // 3. Explicit known ad/popunder network
                if (url && KNOWN_BAD_POP_RE.test(url)) {
                    report('popup_blocked', getHost(url) || 'ad-popup');
                    return true;
                }

                // 4. Cross-origin ad-tracker path or burner ad TLD
                if (url && isCrossOrigin(url)) {
                    const destHost = getHost(url);
                    if (SUSPICIOUS_AD_PATH_RE.test(url) || (BURNER_AD_TLD_RE.test(destHost) && (url.includes('?') || url.length > 52))) {
                        report('popup_blocked', destHost || 'ad-redirect');
                        return true;
                    }
                }

                // 5. Video-tap guard: ONLY if user tapped directly on <video> in last 900ms
                if (allowVideoTapGuard && (Date.now() - lastVideoTapAt < 900)) {
                    if (!url || url === 'about:blank' || isCrossOrigin(url)) {
                        report('popup_blocked', getHost(url) || 'video-popunder');
                        return true;
                    }
                }

                return false;
            }

            // 1. window.open guard — PRESERVES NATIVE ARITY (open.length === 0!)
            const origOpen = window.open;
            if (typeof origOpen === 'function') {
                window.open = function open() {
                    const url = arguments[0];
                    const sUrl = String(url || '').trim();
                    if (S.active && S.popupKill && (!sUrl || sUrl === 'about:blank') && (Date.now() - lastVideoTapAt < 1200)) {
                        report('popup_blocked', 'blank-popunder');
                        return makeFakeWin(sUrl);
                    }
                    const features = String(arguments[2] || '').toLowerCase();
                    if (isAdOrModalUrl(sUrl, true)) {
                        return makeFakeWin(sUrl);
                    }
                    // Universal cross-origin popup=yes ad-window hijack guard (never blocks same-origin or trusted OAuth/payment!)
                    if (S.active && S.popupKill && sUrl && features.includes('popup=yes') && isCrossOrigin(sUrl)) {
                        const dh = getHost(sUrl);
                        if (dh && !TRUSTED_POPUP_HOSTS_RE.test(dh)) {
                            report('popup_blocked', dh);
                            return makeFakeWin(sUrl);
                        }
                    }
                    return origOpen.apply(this, arguments);
                };
            }

            // 2. Programmatic HTMLAnchorElement.prototype.click guard (catches silent off-DOM popunders & intent://!)
            if (window.HTMLAnchorElement && HTMLAnchorElement.prototype.click) {
                const origAnchorClick = HTMLAnchorElement.prototype.click;
                HTMLAnchorElement.prototype.click = function click() {
                    try {
                        const href = (this.getAttribute('href') || this.href || '').trim();
                        const target = (this.getAttribute('target') || '').toLowerCase();
                        const isDetachedOrBlank = !this.isConnected || target === '_blank';
                        if (href && isDetachedOrBlank && isAdOrModalUrl(href, true)) {
                            return;
                        }
                        if (S.active && S.modalKill && EXTERNAL_SCHEME_RE.test(href)) {
                            report('intent_blocked', href.split(':')[0] + '://');
                            return;
                        }
                    } catch(e) {}
                    return origAnchorClick.apply(this, arguments);
                };
            }

            // 3. Hidden form popunder / intent guard
            if (window.HTMLFormElement && HTMLFormElement.prototype.submit) {
                const origFormSubmit = HTMLFormElement.prototype.submit;
                HTMLFormElement.prototype.submit = function submit() {
                    try {
                        const action = (this.getAttribute('action') || this.action || '').trim();
                        const target = (this.getAttribute('target') || '').toLowerCase();
                        if (action && ((target === '_blank' && isAdOrModalUrl(action, false)) || (S.active && S.modalKill && EXTERNAL_SCHEME_RE.test(action)))) {
                            return;
                        }
                    } catch(e) {}
                    return origFormSubmit.apply(this, arguments);
                };
            }

            // 4. Location.assign / replace guard (ONLY blocks intent:// or explicit known ad networks)
            try {
                if (window.Location && Location.prototype) {
                    const origAssign = Location.prototype.assign;
                    const origReplace = Location.prototype.replace;
                    if (typeof origAssign === 'function') {
                        Location.prototype.assign = function assign() {
                            if (isAdOrModalUrl(arguments[0], false)) return;
                            return origAssign.apply(this, arguments);
                        };
                    }
                    if (typeof origReplace === 'function') {
                        Location.prototype.replace = function replace() {
                            if (isAdOrModalUrl(arguments[0], false)) return;
                            return origReplace.apply(this, arguments);
                        };
                    }
                }
            } catch(e) {}

            // 5. Capture-phase click killer: STRICTLY external intent:// or explicit cross-origin ad links
            window.addEventListener('click', (e) => {
                if (!S.active || !e.target || e.target.nodeType !== 1) return;
                const a = e.target.closest ? e.target.closest('a[href]') : null;
                if (!a) return;

                const rawHref = (a.getAttribute('href') || '').trim();
                const fullHref = a.href || rawHref;

                if (S.modalKill && (EXTERNAL_SCHEME_RE.test(rawHref) || EXTERNAL_SCHEME_RE.test(fullHref))) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    report('intent_blocked', rawHref.split(':')[0] + '://');
                    return;
                }

                if (S.popupKill && isCrossOrigin(fullHref) && (KNOWN_BAD_POP_RE.test(fullHref) || SUSPICIOUS_AD_PATH_RE.test(fullHref))) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    report('popup_blocked', getHost(fullHref) || 'ad-link');
                }
            }, true);

            // 6. NATURAL WRITABLE BAIT FLAGS (NO suspicious Object.defineProperty getters!)
            try {
                if (typeof window.canRunAds === 'undefined') window.canRunAds = true;
                if (typeof window.isAdBlockActive === 'undefined') window.isAdBlockActive = false;
                if (typeof window.adblockDetected === 'undefined') window.adblockDetected = false;
                if (typeof window.adBlockDetected === 'undefined') window.adBlockDetected = false;
                if (typeof window.adBlockEnabled === 'undefined') window.adBlockEnabled = false;
                if (typeof window.noAdblock === 'undefined') window.noAdblock = true;
                if (typeof window.google_ad_status === 'undefined') window.google_ad_status = 1;
            } catch(e) {}

            // 6B. UNIVERSAL AD-PROBE & RESOURCE-TIMING STEALTH RESILIENCE (v10.8)
            // Defeats ETP / Private Browsing / DNS-Blocked Ad Probes & PerformanceResourceTiming checks!
            // Strictly scoped to ad/bait URLs & ad-tagged scripts — ZERO impact on real site scripts or APIs!
            const AD_PROBE_URL_RE = /(googlesyndication\\.com|doubleclick\\.net|googleadservices\\.com|googletagservices\\.com|adsbygoogle|show_ads\\.js|ad_status\\.js|pagead2?\\.|getadmiral\\.com|blockadblock|fuckadblock|adrecover|adspyglass|tapioni\\.com|o333o\\.com|labadena\\.com|magsrv\\.com|realsrv\\.com|tsyndicate|pemsrv\\.com|juicyads\\.com|exoclick\\.com|adsterra|popads\\.net|propellerads|monetag\\.com|hilltopads|clickadu|admaven|adcash\\.com|wpadmngr\\.com|whitetrafsa\\.com|mc\\.yandex\\.|sentry-cdn\\.com|sentry\\.io|bugsnag|hotjar\\.com|\\/api\\/spots\\/\\d+|\\/api\\/direct\\/\\d+|[?&\\/](?:ads?|adsbygoogle|pagead)[.\\/?])/i;

            const STEALTH_PNG32_URI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAGklEQVRYw+3BAQEAAACCIP+vbkhAAQAAAO8GECAAAZf3V9cAAAAASUVORK5CYII=';
            const rescuedResourceUrls = new Map();
            function markRescuedResource(rawUrl, kind) {
                try {
                    if (!rawUrl) return;
                    const abs = new URL(rawUrl, location.href).href;
                    if (!rescuedResourceUrls.has(abs) && rescuedResourceUrls.size < 64) {
                        const nowTs = (window.performance && typeof performance.now === 'function') ? performance.now() : 12;
                        rescuedResourceUrls.set(abs, { ts: Math.max(1, nowTs), kind: kind || 'script' });
                    }
                } catch(e) {}
            }

            function buildRescuedTimingEntry(url, info) {
                const startTs = (info && info.ts) ? info.ts : 12;
                const kind = (info && info.kind) ? info.kind : 'script';
                const isImg = kind === 'img';
                const dur = isImg ? 14.2 : 24.6;
                const bodySize = isImg ? 216 : 34816;
                return Object.freeze({
                    name: url,
                    entryType: 'resource',
                    startTime: startTs,
                    duration: dur,
                    initiatorType: kind,
                    nextHopProtocol: 'h2',
                    workerStart: 0,
                    redirectStart: 0,
                    redirectEnd: 0,
                    fetchStart: startTs,
                    domainLookupStart: startTs,
                    domainLookupEnd: startTs,
                    connectStart: startTs,
                    connectEnd: startTs,
                    secureConnectionStart: startTs,
                    requestStart: startTs + 1.8,
                    responseStart: startTs + 9.4,
                    responseEnd: startTs + dur,
                    transferSize: bodySize + 384,
                    encodedBodySize: bodySize,
                    decodedBodySize: bodySize,
                    responseStatus: 200,
                    toJSON: function() { return this; }
                });
            }

            // Detached Image probe rescue (defeats ETP / Private Browsing / DNS drops on new Image() ad probes!)
            // Strictly scoped to cross-origin AD_PROBE_URL_RE — zero impact on normal website images!
            try {
                if (window.HTMLImageElement && HTMLImageElement.prototype) {
                    const imgSrcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
                    if (imgSrcDesc && typeof imgSrcDesc.set === 'function' && typeof imgSrcDesc.get === 'function') {
                        Object.defineProperty(HTMLImageElement.prototype, 'src', {
                            configurable: true,
                            enumerable: true,
                            get: imgSrcDesc.get,
                            set: function(val) {
                                const sVal = String(val || '');
                                if (S.active && S.antiAB && S.stealth && sVal && !sVal.startsWith('data:') && isCrossOrigin(sVal) && AD_PROBE_URL_RE.test(sVal)) {
                                    const imgEl = this;
                                    const origUrl = sVal;
                                    imgEl.addEventListener('error', function onProbeImgErr(ev) {
                                        if (imgEl.__gvImgRescued) return;
                                        imgEl.__gvImgRescued = 1;
                                        ev.stopImmediatePropagation();
                                        ev.preventDefault();
                                        markRescuedResource(origUrl, 'img');
                                        report('anti_ab_defused', getHost(origUrl) || 'image probe');
                                        try { imgSrcDesc.set.call(imgEl, STEALTH_PNG32_URI); } catch(err) {}
                                    }, { capture: true, once: true });
                                }
                                return imgSrcDesc.set.call(this, val);
                            }
                        });
                    }
                }
            } catch(e) {}

            function matchesPageAdTagSrc(rawUrl) {
                try {
                    const clean = String(rawUrl || '').split('?')[0].split('#')[0];
                    if (!clean) return false;
                    const tags = document.querySelectorAll('script[data-spot], script[data-spots], script[data-ad], script[data-aab], script[data-idzone]');
                    for (let i = 0; i < tags.length; i++) {
                        const s = (tags[i].src || '').split('?')[0].split('#')[0];
                        if (s && s === clean) return true;
                    }
                } catch(e) {}
                return false;
            }

            // A. Capture-phase <script> error suppressor + synthetic load + resource-timing rescue
            window.addEventListener('error', (e) => {
                if (!S.active || !S.antiAB || !S.stealth) return;
                const el = e && e.target;
                if (!el || el.nodeType !== 1 || el.tagName !== 'SCRIPT') return;
                const src = el.src || '';
                const hasAdAttr = el.hasAttribute('data-spot') || el.hasAttribute('data-spots') || el.hasAttribute('data-ad') || el.hasAttribute('data-aab') || el.hasAttribute('data-idzone');
                if (hasAdAttr || (src && isCrossOrigin(src) && AD_PROBE_URL_RE.test(src))) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                    if (src) markRescuedResource(src, 'script');
                    try { el.dispatchEvent(new Event('load', { bubbles: false })); } catch(err) {}
                }
            }, true);

            // B. Stealth PerformanceResourceTiming safety net:
            // Completely pass-through when StreamFilter delivered real 200 OK (rescuedResourceUrls is empty);
            // seamlessly fills missing entries ONLY if an ad-tagged script was externally dropped (ETP/DNS/cancel)!
            try {
                if (window.Performance && Performance.prototype) {
                    const origGetByType = Performance.prototype.getEntriesByType;
                    if (typeof origGetByType === 'function') {
                        Performance.prototype.getEntriesByType = function getEntriesByType(type) {
                            const res = origGetByType.apply(this, arguments);
                            if (type !== 'resource' || !S.active || !S.antiAB || !S.stealth || rescuedResourceUrls.size === 0 || !Array.isArray(res)) {
                                return res;
                            }
                            const existing = new Set();
                            for (let i = 0; i < res.length; i++) {
                                if (res[i] && res[i].name) existing.add(res[i].name);
                            }
                            let patched = null;
                            rescuedResourceUrls.forEach((info, u) => {
                                if (!existing.has(u)) {
                                    if (!patched) patched = res.slice();
                                    patched.push(buildRescuedTimingEntry(u, info));
                                }
                            });
                            return patched || res;
                        };
                    }
                    const origGetByName = Performance.prototype.getEntriesByName;
                    if (typeof origGetByName === 'function') {
                        Performance.prototype.getEntriesByName = function getEntriesByName(name) {
                            const res = origGetByName.apply(this, arguments);
                            if (!S.active || !S.antiAB || !S.stealth || rescuedResourceUrls.size === 0 || !Array.isArray(res) || res.length > 0) {
                                return res;
                            }
                            const typeFilter = arguments[1];
                            if (typeFilter && typeFilter !== 'resource') return res;
                            const key = String(name || '');
                            if (rescuedResourceUrls.has(key)) {
                                return [buildRescuedTimingEntry(key, rescuedResourceUrls.get(key))];
                            }
                            return res;
                        };
                    }
                }
            } catch(e) {}

            // C. Surgical no-cors fetch() fallback: ONLY resolves rejected no-cors ad probes!
            // Real site APIs, logins, JSON calls, Turnstile, and video streams pass through 100% untouched!
            if (typeof window.fetch === 'function') {
                const origFetch = window.fetch;
                window.fetch = function fetch(input) {
                    const init = arguments[1];
                    const isNoCors = init && String(init.mode || '').toLowerCase() === 'no-cors';
                    const p = origFetch.apply(this, arguments);
                    if (!isNoCors || !S.active || !S.antiAB || !S.stealth) return p;
                    const reqUrl = typeof input === 'string' ? input : (input && input.url ? String(input.url) : '');
                    if (!reqUrl) return p;
                    const isAdTag = matchesPageAdTagSrc(reqUrl);
                    const isProbe = (isCrossOrigin(reqUrl) && AD_PROBE_URL_RE.test(reqUrl)) || isAdTag;
                    if (!isProbe) return p;
                    return p.catch(() => {
                        if (isAdTag) markRescuedResource(reqUrl.split('?')[0], 'script');
                        report('anti_ab_defused', getHost(reqUrl) || 'no-cors probe');
                        return {
                            ok: false,
                            status: 0,
                            statusText: '',
                            type: 'opaque',
                            url: '',
                            redirected: false,
                            body: null,
                            bodyUsed: false,
                            headers: new Headers(),
                            clone: function() { return this; },
                            text: function() { return Promise.resolve(''); },
                            json: function() { return Promise.resolve({}); },
                            blob: function() { return Promise.resolve(new Blob()); },
                            arrayBuffer: function() { return Promise.resolve(new ArrayBuffer(0)); }
                        };
                    });
                };
            }

            // 7. DOMAIN-SCOPED uBO SCRIPTLET RUNNER (Only runs rules explicitly matched to this domain!)
            const noop = function(){};
            const scriptletTimeoutMatchers = [];
            const scriptletIntervalMatchers = [];
            let timerHooked = false;

            function ensureTimerHook() {
                if (timerHooked) return;
                timerHooked = true;
                const origST = window.setTimeout;
                const origSI = window.setInterval;
                window.setTimeout = function setTimeout() {
                    if (S.active && scriptletTimeoutMatchers.length) {
                        try {
                            const fn = arguments[0], delay = arguments[1];
                            const src = typeof fn === 'function' ? Function.prototype.toString.call(fn) : String(fn || '');
                            for (let i = 0; i < scriptletTimeoutMatchers.length; i++) {
                                const m = scriptletTimeoutMatchers[i];
                                if ((!m.delay || String(delay) === m.delay) && m.re.test(src)) return 0;
                            }
                        } catch(e) {}
                    }
                    return origST.apply(this, arguments);
                };
                window.setInterval = function setInterval() {
                    if (S.active && scriptletIntervalMatchers.length) {
                        try {
                            const fn = arguments[0], delay = arguments[1];
                            const src = typeof fn === 'function' ? Function.prototype.toString.call(fn) : String(fn || '');
                            for (let i = 0; i < scriptletIntervalMatchers.length; i++) {
                                const m = scriptletIntervalMatchers[i];
                                if ((!m.delay || String(delay) === m.delay) && m.re.test(src)) return 0;
                            }
                        } catch(e) {}
                    }
                    return origSI.apply(this, arguments);
                };
            }

            function toSafeRegExp(pat) {
                if (!pat || pat.length < 3) return null;
                if (pat.startsWith('/') && pat.endsWith('/') && pat.length > 4) {
                    try { return new RegExp(pat.slice(1, -1)); } catch(e) { return null; }
                }
                try { return new RegExp(pat.replace(/[.*+?^$\{\}()|[\\]\\\\]/g, '\\\\$&')); } catch(e) { return null; }
            }

            function parseConstant(val) {
                if (val === 'true') return true;
                if (val === 'false') return false;
                if (val === 'null') return null;
                if (val === 'undefined') return undefined;
                if (val === 'noopFunc') return noop;
                if (val === 'trueFunc') return function(){ return true; };
                if (val === 'falseFunc') return function(){ return false; };
                if (val === 'emptyObj') return {};
                if (val === 'emptyArr') return [];
                if (val === '""' || val === "''") return '';
                if (/^-?\\d+$/.test(val)) return Number(val);
                return val;
            }

            function runSafeScriptlet(rawRule) {
                const args = rawRule.split(',').map(s => s.trim());
                const name = (args[0] || '').replace(/\\.js$/, '').toLowerCase();
                if (!name) return;

                try {
                    if (name === 'set' || name === 'set-constant') {
                        const propChain = args[1] || '';
                        if (!propChain || propChain.toLowerCase() === '__sxnoads') return;
                        const chain = propChain.split('.');
                        const val = parseConstant(args[2] || 'undefined');
                        let obj = window;
                        for (let i = 0; i < chain.length - 1; i++) {
                            if (!obj[chain[i]] || typeof obj[chain[i]] !== 'object') obj[chain[i]] = {};
                            obj = obj[chain[i]];
                        }
                        const prop = chain[chain.length - 1];
                        if (prop) {
                            // Lock domain-scoped set-constant so inline <head> resets cannot overwrite it
                            Object.defineProperty(obj, prop, { get: () => val, set: noop, configurable: true });
                        }
                    } else if (name === 'nostif' || name === 'no-settimeout-if' || name === 'prevent-settimeout') {
                        const re = toSafeRegExp(args[1] || '');
                        if (re) { ensureTimerHook(); scriptletTimeoutMatchers.push({ re, delay: args[2] || '' }); }
                    } else if (name === 'nosiif' || name === 'no-setinterval-if' || name === 'prevent-setinterval') {
                        const re = toSafeRegExp(args[1] || '');
                        if (re) { ensureTimerHook(); scriptletIntervalMatchers.push({ re, delay: args[2] || '' }); }
                    } else if (name === 'nowoif' || name === 'no-window-open-if') {
                        const re = toSafeRegExp(args[1] || '');
                        if (re) {
                            const prevOpen = window.open;
                            window.open = function open() {
                                const u = arguments[0];
                                if (re.test(String(u || ''))) {
                                    report('popup_blocked', 'uBO nowoif');
                                    return makeFakeWin(u);
                                }
                                return prevOpen.apply(this, arguments);
                            };
                        }
                    } else if (name === 'window.name-defuser') {
                        window.name = '';
                    } else if (name === 'aopr' || name === 'abort-on-property-read') {
                        const prop = args[1];
                        if (prop && !prop.includes('.') && prop.length >= 3) {
                            const magic = 'gv_' + Math.random().toString(36).slice(2, 9);
                            Object.defineProperty(window, prop, { get: () => { throw new ReferenceError(magic); }, set: noop, configurable: true });
                        }
                    } else if (name === 'ra' || name === 'remove-attr') {
                        const attrs = (args[1] || '').split('|').filter(Boolean);
                        const sel = args[2] || '';
                        if (attrs.length && sel) {
                            const runRa = () => { try { document.querySelectorAll(sel).forEach(el => attrs.forEach(a => el.removeAttribute(a))); } catch(e) {} };
                            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', runRa, { once: true });
                            else runRa();
                        }
                    } else if (name === 'rc' || name === 'remove-class') {
                        const classes = (args[1] || '').split('|').filter(Boolean);
                        const sel = args[2] || '';
                        if (classes.length && sel) {
                            const runRc = () => { try { document.querySelectorAll(sel).forEach(el => classes.forEach(c => el.classList.remove(c))); } catch(e) {} };
                            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', runRc, { once: true });
                            else runRc();
                        }
                    }
                } catch(e) {}
            }

            const executedScriptlets = new Set();
            function applyScriptletList(list) {
                if (!Array.isArray(list)) return;
                for (let i = 0; i < list.length; i++) {
                    const rule = list[i];
                    if (executedScriptlets.has(rule)) continue;
                    executedScriptlets.add(rule);
                    runSafeScriptlet(rule);
                }
            }
            // Run cached domain scriptlets SYNCHRONOUSLY before <head> scripts execute!
            if (INIT_SCRIPTLETS.length) {
                applyScriptletList(INIT_SCRIPTLETS);
            }

            window.addEventListener(CH_IN, (e) => {
                const d = e && e.detail;
                if (!d) return;
                S.active = !!d.active;
                S.antiAB = !!d.antiAB;
                S.popupKill = !!d.popupKill;
                S.modalKill = !!d.modalKill;
                S.stealth = !!d.stealth;
                if (S.active && Array.isArray(d.scriptlets)) {
                    applyScriptletList(d.scriptlets);
                }
            });
        })();`;

        window.addEventListener(EVT_TO_CONTENT, (e) => {
            if (e && e.detail && e.detail.kind) {
                try {
                    api.runtime.sendMessage({ type: 'GV_REPORT_EVENT', kind: e.detail.kind, detail: e.detail.detail });
                } catch (err) {}
            }
        });

        try {
            const script = document.createElement('script');
            const nonceEl = document.querySelector('script[nonce]');
            if (nonceEl && nonceEl.nonce) script.nonce = nonceEl.nonce;
            script.textContent = code;
            (document.head || document.documentElement).appendChild(script);
            script.remove();
        } catch (e) {}
    }

    injectCoreMainWorldSync();

    // -------------------------------------------------------------------------
    // 2. FALLBACK DOM COSMETIC INJECTOR (Only runs if browser User CSS wasn't applied!)
    // -------------------------------------------------------------------------
    let cosmeticStyleEl = null;

    function applyFallbackCosmetics(selectors, styleRules) {
        if (cosmeticStyleEl && cosmeticStyleEl.parentNode) cosmeticStyleEl.remove();
        const chunks = [];

        if (selectors && selectors.length) {
            const CHUNK_SIZE = 40;
            for (let i = 0; i < selectors.length; i += CHUNK_SIZE) {
                const valid = [];
                for (let j = i; j < Math.min(i + CHUNK_SIZE, selectors.length); j++) {
                    const s = selectors[j];
                    if (!s || s.includes('{') || s.includes('}')) continue;
                    valid.push(s);
                }
                if (valid.length) {
                    chunks.push(valid.join(',\n') + ' { display: none !important; height: 0 !important; min-height: 0 !important; max-height: 0 !important; overflow: hidden !important; pointer-events: none !important; }');
                }
            }
        }

        if (styleRules && styleRules.length) {
            for (let i = 0; i < styleRules.length; i++) {
                const r = styleRules[i];
                if (r.sel && r.css && !r.sel.includes('{') && !r.css.includes('}')) {
                    chunks.push(r.sel + ' { ' + r.css + ' }');
                }
            }
        }

        if (!chunks.length) return;
        const style = document.createElement('style');
        style.textContent = chunks.join('\n');
        (document.head || document.documentElement).appendChild(style);
        cosmeticStyleEl = style;
    }

    // -------------------------------------------------------------------------
    // 3. META-REFRESH & CROSS-ORIGIN AD ANCHOR TRAP CLEANER
    // -------------------------------------------------------------------------
    const AD_ANCHOR_RE = /(popads|popcash|propeller|monetag|adsterra|exoclick|realsrv|magsrv|tsyndicate|juicyads|hilltopads|clickadu|admaven|trafficjunky|trafficstars|adcash|acscdn|wpadmngr|pemsrv|afu\.php|zoneid=|^(intent|market):)/i;

    function killMetaRefreshes() {
        if (!shieldState.active || !shieldState.redirectModalKiller) return;
        document.querySelectorAll('meta[http-equiv="refresh" i]').forEach((m) => {
            const c = m.getAttribute('content') || '';
            const urlMatch = c.match(/url\s*=\s*['"]?([^'";\s]+)/i);
            if (urlMatch && urlMatch[1] && AD_ANCHOR_RE.test(urlMatch[1])) {
                m.remove();
                try { api.runtime.sendMessage({ type: 'GV_REPORT_EVENT', kind: 'popup_blocked', detail: 'Ad meta-refresh killed' }); } catch (e) {}
            }
        });
    }

    let lastTrapReport = 0;
    function neutralizeAdAnchorTraps() {
        if (!shieldState.active || !shieldState.clickjackKiller || !document.body) return;
        const anchors = document.querySelectorAll('a[href]');
        for (let i = 0; i < anchors.length; i++) {
            const a = anchors[i];
            if (a.dataset.gvTrapKilled) continue;
            const href = a.getAttribute('href') || '';
            if (!href) continue;

            if (AD_ANCHOR_RE.test(href) || AD_ANCHOR_RE.test(a.href || '')) {
                const r = a.getBoundingClientRect();
                const isExternalIntent = /^(intent|market):/i.test(href);
                const isOverlay = (a.textContent || '').trim() === '' && r.width > 120 && r.height > 80;
                if (isExternalIntent || isOverlay) {
                    a.style.setProperty('pointer-events', 'none', 'important');
                    a.style.setProperty('display', 'none', 'important');
                    a.dataset.gvTrapKilled = '1';
                    const now = Date.now();
                    if (now - lastTrapReport > 2500) {
                        lastTrapReport = now;
                        try { api.runtime.sendMessage({ type: 'GV_REPORT_EVENT', kind: 'clickjack_killed', detail: a.hostname || 'Ad trap link' }); } catch (e) {}
                    }
                }
            }
        }
    }

    // -------------------------------------------------------------------------
    // 4. ANTI-ADBLOCK NAG WALL BUSTER (Never touches videos/iframes/real modals)
    // -------------------------------------------------------------------------
    const NAG_TEXT_RE = /(disable\s+(your\s+)?ad\s*block|turn\s+(the\s+|your\s+)?ad\s*block(er)?\s+off|turn\s+off\s+(your\s+)?ad\s*block|ad\s*block(er)?\s+detected|we\s+noticed\s+you('re|\s+are)\s+using\s+an?\s+ad\s*block|with\s+an\s+ad\s*blocker\s+on|whitelist\s+(us|this\s+site)|pause\s+adblock|allow\s+ads\s+to\s+continue|ad\s*blockers\s+violate\s+youtube)/i;

    function bustAntiAdblockWalls() {
        if (!shieldState.active || !shieldState.antiAdblockDefuser || !document.body) return;
        let busted = false;
        const candidates = document.querySelectorAll('div, section, aside, dialog, tp-yt-paper-dialog, ytd-enforcement-message-view-model');
        const vw = window.innerWidth;
        const vh = window.innerHeight;

        for (let i = 0; i < candidates.length; i++) {
            const el = candidates[i];
            if (el.dataset && el.dataset.gvCleared) continue;
            if (el.querySelector('video, iframe') || el.hasAttribute('data-gv-ui')) continue;

            const isYtNag = el.tagName === 'YTD-ENFORCEMENT-MESSAGE-VIEW-MODEL' || el.tagName === 'TP-YT-PAPER-DIALOG';
            if (!isYtNag) {
                const st = window.getComputedStyle(el);
                if (st.position !== 'fixed' && st.position !== 'sticky') continue;
                const z = parseInt(st.zIndex, 10);
                if (isNaN(z) || z < 500) continue;
                const rect = el.getBoundingClientRect();
                if (rect.width < vw * 0.40 || rect.height < vh * 0.28) continue;
            }

            const text = (el.innerText || '').slice(0, 700);
            if (NAG_TEXT_RE.test(text)) {
                el.style.setProperty('display', 'none', 'important');
                el.dataset.gvCleared = '1';
                busted = true;
            }
        }

        if (busted) {
            const bodySt = window.getComputedStyle(document.body);
            const htmlSt = window.getComputedStyle(document.documentElement);
            if (bodySt.overflow === 'hidden' || bodySt.overflowY === 'hidden') {
                document.body.style.setProperty('overflow', 'auto', 'important');
            }
            if (htmlSt.overflow === 'hidden' || htmlSt.overflowY === 'hidden') {
                document.documentElement.style.setProperty('overflow', 'auto', 'important');
            }
            try { api.runtime.sendMessage({ type: 'GV_REPORT_EVENT', kind: 'anti_ab_defused', detail: host + ' nag wall' }); } catch (e) {}
        }
    }

    // -------------------------------------------------------------------------
    // 5. IN-PLAYER VIDEO AD TURBO-SKIPPER
    // -------------------------------------------------------------------------
    let lastVideoSkipAt = 0;
    const SKIP_BUTTON_SELECTORS = [
        '.ytp-skip-ad-button', '.ytp-ad-skip-button', '.ytp-ad-skip-button-modern',
        '.ytp-ad-skip-button-slot button', '.videoAdUiSkipButton',
        '[class*="skip-ad" i] button', 'button[class*="skip-ad" i]',
        'button[aria-label*="Skip ad" i]', 'button[aria-label*="Skip Ad" i]',
        '.vjs-skip-button', '.jw-skip', '.vast-skip-button'
    ];

    function runVideoAdSkipper() {
        if (!shieldState.active || !shieldState.videoAdSkipper) return;

        for (let i = 0; i < SKIP_BUTTON_SELECTORS.length; i++) {
            const btn = document.querySelector(SKIP_BUTTON_SELECTORS[i]);
            if (btn && btn.offsetParent !== null) {
                try { btn.click(); reportVideoSkip('Skip button'); } catch (e) {}
            }
        }

        const ytPlayer = document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting');
        if (ytPlayer) {
            const vid = ytPlayer.querySelector('video');
            if (vid) {
                if (!vid.muted) vid.muted = true;
                if (isFinite(vid.duration) && vid.duration > 0.5 && vid.currentTime < vid.duration - 0.15) {
                    try { vid.currentTime = Math.max(0, vid.duration - 0.05); } catch (e) {}
                }
                try { if (vid.playbackRate < 16) vid.playbackRate = 16; } catch (e) {}
                reportVideoSkip('In-stream ad');
            }
        }

        const genericAdContainers = document.querySelectorAll('.jw-flag-ads video, .vjs-ad-playing video, .ima-ad-container video');
        genericAdContainers.forEach((vid) => {
            try {
                vid.muted = true;
                if (isFinite(vid.duration) && vid.duration > 0 && vid.currentTime < vid.duration - 0.1) {
                    vid.currentTime = vid.duration - 0.05;
                    reportVideoSkip('Player ad');
                }
            } catch (e) {}
        });
    }

    function reportVideoSkip(detail) {
        const now = Date.now();
        if (now - lastVideoSkipAt < 2500) return;
        lastVideoSkipAt = now;
        try { api.runtime.sendMessage({ type: 'GV_REPORT_EVENT', kind: 'video_ad_skipped', detail }); } catch (e) {}
    }

    // -------------------------------------------------------------------------
    // 6. INTERACTIVE ELEMENT ZAPPER
    // -------------------------------------------------------------------------
    function buildSelectorForElement(el) {
        if (!el || el === document.body || el === document.documentElement) return '';
        if (el.id && /^[a-zA-Z][\w-]{1,50}$/.test(el.id)) return '#' + CSS.escape(el.id);
        const tag = el.tagName.toLowerCase();
        const classes = Array.from(el.classList || []).filter(c => c.length > 1 && c.length < 40 && !/^\d/.test(c)).slice(0, 2);
        return classes.length ? (tag + '.' + classes.map(c => CSS.escape(c)).join('.')) : tag;
    }

    function startElementZapper() {
        if (zapperActive || !document.body) return;
        zapperActive = true;

        const highlight = document.createElement('div');
        highlight.setAttribute('data-gv-ui', '1');
        highlight.style.cssText = 'position:fixed!important;z-index:2147483646!important;pointer-events:none!important;border:2px solid #F43F5E!important;background:rgba(244,63,94,0.18)!important;border-radius:6px!important;transition:all 0.08s ease!important;display:none!important;';

        const bar = document.createElement('div');
        bar.setAttribute('data-gv-ui', '1');
        bar.style.cssText = 'position:fixed!important;bottom:16px!important;left:50%!important;transform:translateX(-50%)!important;z-index:2147483647!important;background:rgba(15,23,42,0.95)!important;color:#F8FAFC!important;padding:10px 14px!important;border-radius:14px!important;display:flex!important;align-items:center!important;gap:10px!important;font:600 13px/1.2 -apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif!important;box-shadow:0 12px 32px rgba(0,0,0,0.45)!important;border:1px solid rgba(255,255,255,0.12)!important;max-width:92vw!important;';

        const msgSpan = document.createElement('span');
        msgSpan.textContent = 'Element Zapper: Tap any ad/overlay to hide';

        const exitBtn = document.createElement('button');
        exitBtn.textContent = 'Done';
        exitBtn.style.cssText = 'background:#4F46E5;color:#fff;border:none;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer;font-size:12px;';

        bar.appendChild(msgSpan);
        bar.appendChild(exitBtn);
        document.body.appendChild(highlight);
        document.body.appendChild(bar);

        let hoveredEl = null;
        function onMove(e) {
            const x = e.touches ? e.touches[0].clientX : e.clientX;
            const y = e.touches ? e.touches[0].clientY : e.clientY;
            const target = document.elementFromPoint(x, y);
            if (!target || target === highlight || target === bar || bar.contains(target)) return;
            hoveredEl = target;
            const r = target.getBoundingClientRect();
            highlight.style.display = 'block';
            highlight.style.left = r.left + 'px';
            highlight.style.top = r.top + 'px';
            highlight.style.width = r.width + 'px';
            highlight.style.height = r.height + 'px';
        }

        function onTap(e) {
            if (e.target === bar || bar.contains(e.target)) return;
            e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
            const target = hoveredEl || e.target;
            if (!target || target === document.body || target === document.documentElement) return;
            const sel = buildSelectorForElement(target);
            target.style.setProperty('display', 'none', 'important');
            highlight.style.display = 'none';
            if (sel) {
                api.runtime.sendMessage({ type: 'GV_ADD_CUSTOM_RULE', rule: host + '##' + sel });
                msgSpan.textContent = 'Zapped & saved: ' + sel.slice(0, 28);
            }
        }

        function cleanup() {
            zapperActive = false;
            window.removeEventListener('mousemove', onMove, true);
            window.removeEventListener('touchmove', onMove, true);
            window.removeEventListener('click', onTap, true);
            window.removeEventListener('keydown', onKey, true);
            highlight.remove();
            bar.remove();
        }
        function onKey(e) { if (e.key === 'Escape') cleanup(); }

        exitBtn.addEventListener('click', cleanup);
        window.addEventListener('mousemove', onMove, true);
        window.addEventListener('touchmove', onMove, true);
        window.addEventListener('click', onTap, true);
        window.addEventListener('keydown', onKey, true);
    }

    api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        if (msg && msg.type === 'GV_START_ZAPPER') {
            startElementZapper();
            sendResponse({ ok: true });
        }
    });

    // Sync config, domain scriptlets & fallback cosmetics (if user CSS wasn't applied)
    try {
        api.runtime.sendMessage({ type: 'GV_GET_SHIELD_CONFIG', host }, (res) => {
            if (api.runtime.lastError || !res) return;
            shieldState = res;

            try {
                if (res.whitelisted || !res.active) {
                    sessionStorage.setItem(WHITELIST_CACHE_KEY, '1');
                    sessionStorage.removeItem(SCRIPTLET_CACHE_KEY);
                } else {
                    sessionStorage.removeItem(WHITELIST_CACHE_KEY);
                    if (Array.isArray(res.scriptlets) && res.scriptlets.length) {
                        sessionStorage.setItem(SCRIPTLET_CACHE_KEY, JSON.stringify(res.scriptlets));
                    } else {
                        sessionStorage.removeItem(SCRIPTLET_CACHE_KEY);
                    }
                }
            } catch (e) {}

            window.dispatchEvent(new CustomEvent(EVT_TO_MAIN, {
                detail: {
                    active: !!res.active,
                    antiAB: !!res.antiAdblockDefuser,
                    popupKill: !!res.popupKiller,
                    modalKill: !!res.redirectModalKiller,
                    stealth: res.stealthMode === 'stealth',
                    scriptlets: res.scriptlets || []
                }
            }));

            if (!res.active) return;

            // Only inject a DOM <style> if browser-level invisible user CSS didn't run
            if (res.cosmeticFiltering && !res.userCssApplied) {
                if (res.baitSafeCss) {
                    if (cosmeticStyleEl && cosmeticStyleEl.parentNode) cosmeticStyleEl.remove();
                    const style = document.createElement('style');
                    style.textContent = res.baitSafeCss;
                    (document.head || document.documentElement).appendChild(style);
                    cosmeticStyleEl = style;
                } else {
                    applyFallbackCosmetics(res.selectors || [], res.styleRules || []);
                }
            }

            function reportDiscoveredAdHosts() {
                try {
                    const found = new Set();
                    document.querySelectorAll('script[data-spot], script[data-spots], script[data-aab], script[data-idzone], script[data-ad][data-url], iframe[src*="/api/spots/"]').forEach((el) => {
                        const raw = el.getAttribute('src') || el.getAttribute('data-url') || '';
                        if (raw) {
                            try {
                                const h = new URL(raw, location.href).hostname.toLowerCase();
                                if (h && h !== host) found.add(h);
                            } catch (e) {}
                        }
                        const aab = (el.getAttribute('data-aab') || '').trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
                        if (aab && aab.includes('.') && aab !== host) found.add(aab);
                    });
                    if (found.size > 0) {
                        api.runtime.sendMessage({ type: 'GV_REGISTER_AD_HOST', hosts: Array.from(found), pageHost: host });
                    }
                } catch (e) {}
            }

            const runSweep = () => {
                reportDiscoveredAdHosts();
                killMetaRefreshes();
                runVideoAdSkipper();
                neutralizeAdAnchorTraps();
                bustAntiAdblockWalls();
            };

            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', runSweep, { once: true });
            } else {
                runSweep();
            }

            setInterval(() => {
                if (document.visibilityState === 'visible') {
                    runVideoAdSkipper();
                    neutralizeAdAnchorTraps();
                }
            }, 700);

            setTimeout(bustAntiAdblockWalls, 1600);
            setTimeout(bustAntiAdblockWalls, 4200);
        });
    } catch (e) {}
})();
