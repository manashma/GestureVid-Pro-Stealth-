// ============================================================================
// GestureVid Pro Stealth v11.0 - Full uBlock-Grade Stealth Filter Engine
// Supports: 2-Pass $badfilter, $important, $redirect=, $denyallow=, $domain=,
// $3p/$1p, negated types (~script), ##^script:has-text() HTML filtering,
// domain-scoped ##+js() scriptlets, first-party bait & video stream protection!
// ============================================================================
(function(global) {
    'use strict';

    const SUBSCRIPTION_LISTS = [
        {
            id: 'ublock-filters',
            title: 'uBlock Core Filters (Ads & Streaming)',
            group: 'ads',
            enabledByDefault: true,
            urls: [
                'https://ublockorigin.github.io/uAssets/filters/filters.min.txt',
                'https://ublockorigin.github.io/uAssets/filters/filters.txt'
            ]
        },
        {
            id: 'ublock-quick-fixes',
            title: 'uBlock Quick Fixes (Anti-Adblock & Video)',
            group: 'stealth',
            enabledByDefault: true,
            urls: [
                'https://ublockorigin.github.io/uAssets/filters/quick-fixes.txt'
            ]
        },
        {
            id: 'ublock-unbreak',
            title: 'uBlock Unbreak Rules (Prevents Site Breakage)',
            group: 'stealth',
            enabledByDefault: true,
            urls: [
                'https://ublockorigin.github.io/uAssets/filters/unbreak.txt'
            ]
        },
        {
            id: 'easylist',
            title: 'EasyList (Web Ads)',
            group: 'ads',
            enabledByDefault: true,
            urls: [
                'https://ublockorigin.github.io/uAssets/thirdparties/easylist.txt',
                'https://easylist.to/easylist/easylist.txt'
            ]
        },
        {
            id: 'easyprivacy',
            title: 'EasyPrivacy (Trackers)',
            group: 'privacy',
            enabledByDefault: true,
            urls: [
                'https://ublockorigin.github.io/uAssets/thirdparties/easyprivacy.txt',
                'https://easylist.to/easylist/easyprivacy.txt'
            ]
        },
        {
            id: 'ublock-privacy',
            title: 'uBlock Privacy',
            group: 'privacy',
            enabledByDefault: true,
            urls: [
                'https://ublockorigin.github.io/uAssets/filters/privacy.min.txt',
                'https://ublockorigin.github.io/uAssets/filters/privacy.txt'
            ]
        },
        {
            id: 'ublock-badware',
            title: 'uBlock Badware & Scam Redirects',
            group: 'security',
            enabledByDefault: true,
            urls: [
                'https://ublockorigin.github.io/uAssets/filters/badware.txt'
            ]
        },
        {
            id: 'plowe-0',
            title: 'Peter Lowe Ad & Tracking Servers',
            group: 'ads',
            enabledByDefault: true,
            urls: [
                'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=hosts&showintro=0&mimetype=plaintext'
            ]
        },
        {
            id: 'adguard-mobile',
            title: 'AdGuard Mobile Ads',
            group: 'mobile',
            enabledByDefault: true,
            urls: [
                'https://filters.adtidy.org/extension/ublock/filters/11.txt'
            ]
        },
        {
            id: 'adguard-popup-overlays',
            title: 'AdGuard Annoyance Overlays (Optional)',
            group: 'mobile',
            enabledByDefault: false,
            urls: [
                'https://filters.adtidy.org/extension/ublock/filters/19.txt'
            ]
        }
    ];

    const TRACKING_PARAMS = new Set([
        'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
        'fbclid', 'gclid', 'gclsrc', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid',
        'mc_cid', 'mc_eid', '_hsenc', '_hsmi', 'igshid', 'mkt_tok', 'oly_anon_id',
        'oly_enc_id', 'vero_id', 'wickedid', 'twclid', 'ttclid', 's_cid'
    ]);

    const BUILTIN_BLOCK_DOMAINS = [
        'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'googletagservices.com',
        'adservice.google.com', 'pagead2.googlesyndication.com', 'tpc.googlesyndication.com',
        'fundingchoicesmessages.google.com', 'imasdk.googleapis.com', 'adclick.g.doubleclick.net',
        'amazon-adsystem.com', 'aax.amazon-adsystem.com', 'c.amazon-adsystem.com',
        'adnxs.com', 'ib.adnxs.com', 'rubiconproject.com', 'fastlane.rubiconproject.com',
        'pubmatic.com', 'ads.pubmatic.com', 'openx.net', 'rtb.openx.net', 'casalemedia.com',
        'indexww.com', 'criteo.com', 'criteo.net', 'static.criteo.net', 'bidder.criteo.com',
        'taboola.com', 'cdn.taboola.com', 'trc.taboola.com', 'outbrain.com', 'widgets.outbrain.com',
        'mgid.com', 'servicer.mgid.com', 'revcontent.com', 'zergnet.com', 'zemanta.com',
        'media.net', 'contextual.media.net', 'smartadserver.com', 'yieldmo.com', 'triplelift.com',
        'sharethrough.com', '33across.com', 'sovrn.com', 'lijit.com', 'gumgum.com', 'teads.tv',
        'a.teads.tv', 't.teads.tv', 'adsrvr.org', 'adform.net', 'serving-sys.com', 'flashtalking.com',
        'adroll.com', 'bidswitch.net', 'rlcdn.com', 'demdex.net', 'krxd.net', 'bluekai.com',
        'exelator.com', 'turn.com', 'mathtag.com', 'agkn.com', 'contextweb.com', 'sonobi.com',
        'spotxchange.com', 'spotx.tv', 'springserve.com', 'fwmrm.net', 'v.fwmrm.net', 'tremorhub.com',
        'innovid.com', 'connatix.com', 'aniview.com', 'brid.tv', 'primis.tech', 'vidazoo.com',
        'lkqd.net', 'vpaid.net', 'moatads.com', 'doubleverify.com', 'adsafeprotected.com',
        'quantserve.com', 'scorecardresearch.com', 'chartbeat.com', 'chartbeat.net',
        'hotjar.com', 'mouseflow.com', 'fullstory.com', 'mc.yandex.ru', 'mc.yandex.com', 'sentry.io', 'sentry-cdn.com', 'browser.sentry-cdn.com', 'js.sentry-cdn.com', 'notify.bugsnag.com', 'sessions.bugsnag.com', 'crazyegg.com', 'mixpanel.com',
        'segment.io', 'amplitude.com', 'omtrdc.net', '2o7.net', 'everesttech.net',
        'google-analytics.com', 'ssl.google-analytics.com', 'googletagmanager.com',
        'analytics.tiktok.com', 'ads.tiktok.com', 'ads-twitter.com', 'static.ads-twitter.com',
        'pixel.facebook.com', 'an.facebook.com', 'bat.bing.com',
        'ads.linkedin.com', 'px.ads.linkedin.com', 'ads.pinterest.com',
        'ads.yahoo.com', 'gemini.yahoo.com', 'advertising.com', 'adtech.de', 'adtechus.com',
        'adcolony.com', 'applovin.com', 'vungle.com', 'unityads.unity3d.com', 'inmobi.com',
        'chartboost.com', 'mopub.com', 'startappservice.com', 'ironsrc.com', 'supersonicads.com',
        'mediavine.com', 'adthrive.com', 'cafemedia.com', 'raptive.com', 'ezoic.net', 'ezodn.com',
        'freestar.com', 'nitropay.com', 's.nitropay.com', 'playwire.com', 'snigelweb.com',
        'buysellads.com', 'carbonads.com', 'srv.carbonads.net', 'ethicalads.io',
        'bidr.io', 'dotomi.com', 'rfihub.com', 'tapad.com', 'adsymptotic.com', 'liadm.com',
        'id5-sync.com', 'kargo.com', 'richaudience.com', 'seedtag.com', 'undertone.com',
        'rhythmone.com', 'emxdgt.com', '1rx.io', 'vlitag.com', 'adpushup.com', 'setupad.com',
        'optad360.io', 'proper.io',
        // Anti-Adblock Detector Networks
        'getadmiral.com', 'admiral.com', 'blockadblock.com', 'fuckadblock.com',
        'adrecover.com', 'detectadblock.com', 'pagefair.com', 'pagefair.net',
        'error-report.com', 'btloader.com', 'adshield.io', 'ad-shield.io',
        'antiblock.org', 'instiblock.com', 'blockthrough.com', 'ad-score.com', 'adscore.com',
        // Popunder, Streaming Ad & Redirect Networks
        'popads.net', 'c1.popads.net', 'c2.popads.net', 'popcash.net', 'cdn.popcash.net',
        'propellerads.com', 'propellerclick.com', 'onclickalgo.com', 'onclickmax.com',
        'onclickperformance.com', 'onclickbright.com', 'alwingulla.com', 'monetag.com',
        'thaudray.com', 'propu.sh', 'exoclick.com', 'syndication.exoclick.com', 'a.exoclick.com',
        'realsrv.com', 'exosrv.com', 'magsrv.com', 'tsyndicate.com', 'tsyndicate.net',
        'pemsrv.com', 'exdynsrv.com', 'trafficjunky.net', 'trafficjunky.com',
        'trafficfactory.biz', 'juicyads.com', 'adserver.juicyads.com', 'ero-advertising.com',
        'adsterra.com', 'adsterratools.com', 'topcreativeformat.com', 'highperformanceformat.com',
        'effectivegatecpm.com', 'profitablegate.com', 'profitabledisplaynetwork.com',
        'profitablecpmrate.com', 'plugrush.com', 'hilltopads.net', 'hilltopads.com',
        'clickadu.com', 'clickadilla.com', 'admaven.com', 'ad-maven.com',
        'pushground.com', 'richpush.co', 'evadav.com', 'galaksion.com', 'adspyglass.com', 'tapioni.com', 'o333o.com', 'so333o.com', 'labadena.com', 'buy-cat-services.com', 'traforama.com', 'whitetrafsa.com',
        'a-ads.com', 'coinzilla.com', 'bitmedia.io', 'cointraffic.io', 'adskeeper.co.uk',
        'adskeeper.com', 'bidvertiser.com', 'infolinks.com', 'chitika.net', 'viglink.com',
        'skimresources.com', 'adblade.com', 'adcash.com', 'acscdn.com', 'acint.net',
        'yllix.com', 'popmyads.com', 'popunder.net', 'popundertotal.com', 'popunderjs.com',
        'zeropark.com', 'directrev.com', 'adnetworkperformance.com', 'adreactor.com',
        'trafficstars.com', 'a.magsrv.com', 's.magsrv.com', 'p.magsrv.com',
        'go.onclasrv.com', 'oclasrv.com', 'deloplen.com', 'dolohen.com', 'pushame.com',
        'pushno.com', 'notifpush.com', 'adclixx.net', 'adnetasia.com', 'adtrackers.net',
        'bannertrack.net', 'bongacash.com', 'bet365affiliates.com', '1xbet-ads.com',
        'twinrdengine.com', 'reichelcormier.bid', 'histats.com', 'whos.amung.us',
        'bebi.com', 'dtscout.com', 'runative-syndicate.com', 'adtng.com', 'a-mo.net',
        'onmarshtompor.com', 'inpagepush.com', 'vidoomy.com', 'adnium.com', 'adxpansion.com',
        'crakrevenue.com', 'wpadmngr.com', 'js.wpadmngr.com', 'betteradsystem.com',
        'adsco.re', 'trafficforce.com', 'traffichunt.com', 'ero-ads.com', 'doublepimp.com',
        'mndsrv.com', 'bidgear.com', 'clksite.com', 'clkrev.com', 'pushub.net',
        'coinhive.com', 'coin-hive.com', 'cryptoloot.pro', 'authedmine.com', 'minero.cc'
    ];

    const POPUP_KILL_DOMAINS = [
        'popads.net', 'popcash.net', 'propellerads.com', 'propellerclick.com',
        'onclickalgo.com', 'onclickmax.com', 'onclickperformance.com', 'onclickbright.com',
        'monetag.com', 'propu.sh', 'thaudray.com', 'alwingulla.com',
        'adsterra.com', 'profitablegate.com', 'effectivegatecpm.com', 'profitablecpmrate.com',
        'highperformanceformat.com', 'topcreativeformat.com', 'exoclick.com', 'realsrv.com',
        'magsrv.com', 'tsyndicate.com', 'tsyndicate.net', 'pemsrv.com', 'exdynsrv.com',
        'hilltopads.net', 'hilltopads.com', 'clickadu.com', 'clickadilla.com',
        'admaven.com', 'ad-maven.com', 'juicyads.com', 'trafficjunky.net', 'trafficjunky.com',
        'trafficstars.com', 'adcash.com', 'acscdn.com', 'oclasrv.com', 'wpadmngr.com',
        'deloplen.com', 'dolohen.com', 'zeropark.com', 'popmyads.com', 'popunderjs.com',
        'galaksion.com', 'evadav.com', 'adspyglass.com', 'tapioni.com', 'o333o.com', 'so333o.com', 'labadena.com', 'buy-cat-services.com', 'traforama.com', 'whitetrafsa.com', 'adtng.com', 'adsco.re',
        'onmarshtompor.com', 'bongacash.com', 'crakrevenue.com', 'clksite.com', 'clkrev.com',
        'bet365affiliates.com', '1xbet-ads.com', 'doublepimp.com', 'mndsrv.com',
        'bidgear.com', 'pushub.net', 'inpagepush.com'
    ];

    // Protected infrastructure CDNs, auth providers & video player libraries (NEVER harmed!)
    const PROTECTED_INFRA_DOMAINS = new Set([
        'cloudflare.com', 'cdnjs.cloudflare.com', 'jsdelivr.net', 'cdn.jsdelivr.net',
        'unpkg.com', 'googleapis.com', 'ajax.googleapis.com', 'fonts.googleapis.com',
        'fonts.gstatic.com', 'gstatic.com', 'akamaihd.net', 'cloudfront.net', 'fastly.net',
        'jwpcdn.com', 'jwplatform.com', 'vimeocdn.com', 'ytimg.com', 'ggpht.com',
        'googlevideo.com', 'youtube.com', 'youtu.be', 'vimeo.com', 'dailymotion.com',
        'twitch.tv', 'ttvnw.net', 'github.com', 'githubusercontent.com', 'recaptcha.net',
        'hcaptcha.com', 'challenges.cloudflare.com', 'stripe.com', 'paypal.com',
        'accounts.google.com', 'appleid.apple.com', 'login.microsoftonline.com',
        'jquery.com', 'bootstrapcdn.com', 'plyr.io', 'videojs.com', 'coinbelieve.com'
    ]);

    // First-party harmless decoy/bait script filenames: never hard-cancel (avoids bait traps!)
    const FIRST_PARTY_BAIT_SCRIPT_RE = /\/(ads|prebid-ads|showads|adframe|advert|advertisement|adsense|ad_status|banner_ads)\.js(\?|$)/i;

    const VIDEO_STREAM_EXT_RE = /\.(m3u8|mpd|ts|m4s|mp4|webm|mkv|vtt|srt)(\?|$)/i;
    const VIDEO_AD_PARAM_RE = /[?&](oad|ctier=L|adformat|ad_type|vast|vmap)=/i;

    const POPUP_URL_HEURISTIC_RE = /(\/api\/direct\/\d+|\/api\/click\/[a-z0-9_-]+|\/(afu\.php|popunder|popads|clk\.php|click\.php|out\.php|go\.php|redirect\.php|trackclick|adclick|exitpopup|interstitial)|[?&](click_id|clickid|zoneid|zone_id|pubid|subid|aff_id|offer_id|campaign_id|ad_id|popunder|var_id)=)/i;
    const SUSPICIOUS_AD_TLD_RE = /\.(cfd|sbs|icu|buzz|loan|gq|ml|tk|ga|cf|bid|click|top|cam|monster|rest|surf|hair|autos|boats|homes|skin|quest)$/i;

    const BUILTIN_URL_PATTERNS = [
        { re: /\/(pagead|ptracking|api\/stats\/ads|get_midroll_info|youtubei\/v1\/log_event)/i, types: null, thirdPartyOnly: false },
        { re: /youtube\.com\/(pagead|get_video_info.*adformat|api\/stats\/atr)/i, types: null, thirdPartyOnly: false },
        { re: /googlevideo\.com\/videoplayback.*[&?](oad|ctier=L|adformat)=/i, types: null, thirdPartyOnly: false },
        { re: /\/(vast|vmap|vpaid)[0-9_-]*(\.xml|\.js|\?)/i, types: ['xmlhttprequest', 'script', 'other'], thirdPartyOnly: false },
        { re: /\/(prebid|fuckadblock|blockadblock|adblock[-_]?detect|anti[-_]?adblock|admiral)[^/]*\.js/i, types: ['script', 'xmlhttprequest'], thirdPartyOnly: true },
        { re: /\/(ads|adserver|adsystem|admanager|adtag|adunit|adbanner|popunder|interstitial|preroll|midroll|afu\.php)\/[^?]*\.(js|html|php)/i, types: ['script', 'sub_frame', 'xmlhttprequest'], thirdPartyOnly: true },
        { re: /\/(pop|popunder|exoclick|juicy|adsterra|monetag|propeller|hilltop|clickadu)[^/]*\.js(\?|$)/i, types: ['script'], thirdPartyOnly: true },
        { re: /\/api\/spots\/\d+/i, types: ['script', 'xmlhttprequest', 'sub_frame', 'other'], thirdPartyOnly: false },
        { re: /\/api\/direct\/\d+/i, types: ['script', 'sub_frame', 'xmlhttprequest', 'other'], thirdPartyOnly: true },
        { re: /\/widgets\/wrapper\?.*targetDomain=/i, types: ['sub_frame'], thirdPartyOnly: true },
        { re: /d2wy8f7a9ursnm\.cloudfront\.net\/.*bugsnag/i, types: ['script', 'xmlhttprequest'], thirdPartyOnly: true }
    ];

    const BUILTIN_COSMETIC_SELECTORS = [
        'ins.adsbygoogle',
        'iframe[src*="doubleclick.net"]',
        'iframe[src*="googlesyndication.com"]',
        'iframe[src*="exoclick.com"]',
        'iframe[src*="juicyads.com"]',
        'iframe[src*="adsterra"]',
        'iframe[src*="popads"]',
        'iframe[src*="magsrv.com"]',
        'iframe[src*="tsyndicate"]',
        'iframe[src*="adcash"]',
        'iframe[src*="wpadmngr"]',
        'iframe[src*="pemsrv"]',
        'iframe[id^="google_ads_iframe"]',
        'div[id^="google_ads_iframe"]',
        'div[id^="div-gpt-ad"]',
        '.taboola-widget', '#taboola-below-article-thumbnails',
        '.OUTBRAIN', '[data-widget-id^="OUTBRAIN"]',
        '.mgbox', '[id*="ScriptRoot"]',
        '.ytd-ad-slot-renderer', 'ytd-ad-slot-renderer',
        'ytd-promoted-sparkles-web-renderer', 'ytd-display-ad-renderer',
        'ytd-in-feed-ad-layout-renderer', 'ytd-banner-promo-renderer',
        'ytd-enforcement-message-view-model',
        'ytm-promoted-sparkles-web-renderer', 'ad-slot-renderer',
        '#player-ads', '#masthead-ad', '.ytp-ad-overlay-container',
        '.ytp-ad-text-overlay', '.ytp-ad-image-overlay',
        '.fc-ab-root', '.fc-dialog-overlay', '.fc-dialog-container',
        '[class*="adblock-modal"]', '[id*="adblock-modal"]',
        '[class*="adblock-overlay"]', '[id*="adblock-overlay"]',
        '[class*="anti-adblock"]', '[id*="anti-adblock"]',
        '.exo-ipp', '.exo-native-widget', 'iframe.simpleToast[id^="asg-push-frame"]', 'iframe[id^="asg-push-frame"]'
    ];

    const UNSAFE_GENERIC_COSMETIC = new Set([
        '.adsbox', '.ad-banner', '.pub_300x250', '.pub_300x250m', '.pub_728x90',
        '.text-ad', '.textad', '.text_ad', '.text_ads', '.text-ads', '.text-ad-links',
        '.ad-placement', '.ad-placeholder', '.adbadge', '.bannerad', '.advertisment',
        '.advertisement', '.ads_div', '.doubleclick', '.sponsor-ad', '.sponsored-ad',
        '.ad-slot', '.ad-container', '.ad-wrapper', '.ad-box', '.adbox', '#ad_banner',
        '#ads', '.ad', '.ads', '.ad-unit', '#ad-banner', '.banner-ad', '.advert',
        'iframe', 'video', 'div', 'section', '.modal', '.overlay', '.popup', '#modal', '#overlay', '#popup'
    ]);

    // Burned honeypot globals inspected via Object.getOwnPropertyDescriptor by anti-adblockers:
    // never let stale community filter lists pin these via ##+js(set, ...)
    const BURNED_HONEYPOT_GLOBALS = new Set([
        '__sxnoads'
    ]);

    const STOP_TOKENS = new Set(['http', 'https', 'www', 'com', 'net', 'org', 'html', 'php', 'jpg', 'png', 'gif', 'css', 'json', 'static', 'cdn', 'assets', 'images', 'content', 'index']);

    const TYPE_MAP = {
        script: 1,
        image: 2,
        stylesheet: 4,
        sub_frame: 8,
        xmlhttprequest: 16,
        media: 32,
        font: 64,
        websocket: 128,
        ping: 256,
        other: 512,
        main_frame: 1024
    };

    const TYPE_OPT_ALIASES = {
        script: TYPE_MAP.script,
        image: TYPE_MAP.image,
        stylesheet: TYPE_MAP.stylesheet,
        css: TYPE_MAP.stylesheet,
        subdocument: TYPE_MAP.sub_frame,
        frame: TYPE_MAP.sub_frame,
        xmlhttprequest: TYPE_MAP.xmlhttprequest,
        xhr: TYPE_MAP.xmlhttprequest,
        media: TYPE_MAP.media,
        font: TYPE_MAP.font,
        websocket: TYPE_MAP.websocket,
        ping: TYPE_MAP.ping,
        beacon: TYPE_MAP.ping,
        other: TYPE_MAP.other,
        object: TYPE_MAP.other
    };

    function escapeRegex(s) {
        return s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    }

    function compilePatternRegex(pat) {
        let anchoredStart = false;
        let domainAnchor = false;
        let anchoredEnd = false;
        let p = pat;

        if (p.startsWith('||')) { domainAnchor = true; p = p.slice(2); }
        else if (p.startsWith('|')) { anchoredStart = true; p = p.slice(1); }
        if (p.endsWith('|')) { anchoredEnd = true; p = p.slice(0, -1); }

        let rx = escapeRegex(p)
            .replace(/\\\*/g, '.*')
            .replace(/\\\^/g, '(?:[^a-zA-Z0-9_.%-]|$)');

        if (domainAnchor) rx = '^https?:\\/\\/(?:[^/?#]*\\.)?' + rx;
        else if (anchoredStart) rx = '^' + rx;
        if (anchoredEnd) rx = rx + '$';
        try { return new RegExp(rx, 'i'); } catch (e) { return null; }
    }

    function pickBestToken(pat) {
        const cleaned = pat.toLowerCase().replace(/^\|\|/, '').replace(/\^/g, ' ');
        const matches = cleaned.match(/[a-z0-9]{4,}/g);
        if (!matches || !matches.length) return '*';
        let best = '';
        for (let i = 0; i < matches.length; i++) {
            const tok = matches[i];
            if (STOP_TOKENS.has(tok)) continue;
            if (tok.length > best.length) best = tok;
        }
        return best || matches[0] || '*';
    }

    function tokenizeUrl(lowerUrl) {
        const matches = lowerUrl.match(/[a-z0-9]{4,}/g);
        if (!matches) return ['*'];
        const unique = new Set(matches);
        unique.add('*');
        return Array.from(unique);
    }

    function normalizeRuleSignature(rawLine) {
        // Normalize a network rule line (stripping $badfilter) so pass 2 can cancel it cleanly
        const cleaned = rawLine.trim();
        const dIdx = cleaned.lastIndexOf('$');
        if (dIdx === -1) return cleaned.toLowerCase();
        const body = cleaned.slice(0, dIdx).toLowerCase();
        const opts = cleaned.slice(dIdx + 1).toLowerCase().split(',')
            .map(s => s.trim())
            .filter(s => s && s !== 'badfilter')
            .sort();
        return opts.length ? (body + '$' + opts.join(',')) : body;
    }

    class StealthFilterEngine {
        constructor() {
            this.reset();
        }

        reset() {
            this.badfilters = new Set();
            this.blockedDomains = new Set();
            this.runtimeAdHosts = new Set();
            this.allowedDomains = new Set();
            this.popupDomains = new Set(POPUP_KILL_DOMAINS);

            this.blockIndex = new Map();
            this.importantBlockIndex = new Map();
            this.allowIndex = new Map();
            this.popupRules = [];

            this.genericCosmetic = new Set(BUILTIN_COSMETIC_SELECTORS);
            this.domainCosmetic = new Map();
            this.domainCosmeticEx = new Map();
            this.domainStyleRules = new Map();
            this.genericHideDomains = new Set();
            this.elemHideDomains = new Set();
            this.specificHideDomains = new Set();
            this.redirectRuleByDomain = new Map();

            // Domain-scoped uBO Scriptlets (##+js)
            this.scriptlets = new Map();
            this.scriptletExceptions = new Map();

            // Domain-scoped uBO HTML Script Filters (##^script:has-text(...))
            this.htmlScriptFilters = new Map(); // domain -> Array({ re })

            this.ruleCount = 0;
            for (const d of BUILTIN_BLOCK_DOMAINS) {
                this.blockedDomains.add(d.toLowerCase());
            }
            this.ruleCount = this.blockedDomains.size + this.popupDomains.size + BUILTIN_URL_PATTERNS.length + this.genericCosmetic.size;
        }

        static getHost(url) {
            if (!url || typeof url !== 'string') return '';
            try { return new URL(url).hostname.toLowerCase(); } catch (e) {
                const m = url.match(/^https?:\/\/([^/:?#]+)/i);
                return m ? m[1].toLowerCase() : '';
            }
        }

        static getBaseDomain(host) {
            if (!host) return '';
            const parts = host.split('.');
            if (parts.length <= 2) return host;
            const last2 = parts.slice(-2).join('.');
            const multiTlds = ['co.uk', 'org.uk', 'ac.uk', 'com.au', 'co.jp', 'co.in', 'com.br', 'com.mx', 'co.nz', 'com.sg', 'co.za', 'com.tr'];
            if (multiTlds.includes(last2) && parts.length >= 3) return parts.slice(-3).join('.');
            return last2;
        }

        static matchDomainSet(host, set) {
            if (!host || set.size === 0) return false;
            if (set.has(host)) return true;
            let dot = host.indexOf('.');
            while (dot !== -1) {
                const sub = host.slice(dot + 1);
                if (set.has(sub)) return true;
                dot = host.indexOf('.', dot + 1);
            }
            return false;
        }

        static matchDomainList(host, list) {
            if (!host || !list || !list.length) return false;
            for (let i = 0; i < list.length; i++) {
                const d = list[i];
                if (host === d || host.endsWith('.' + d)) return true;
            }
            return false;
        }

        static stripTrackingParams(urlStr) {
            if (!urlStr || !urlStr.includes('?')) return null;
            try {
                const u = new URL(urlStr);
                let changed = false;
                for (const key of Array.from(u.searchParams.keys())) {
                    if (TRACKING_PARAMS.has(key.toLowerCase())) {
                        u.searchParams.delete(key);
                        changed = true;
                    }
                }
                return changed ? u.toString() : null;
            } catch (e) {
                return null;
            }
        }

        _addToIndex(indexMap, token, rule, cap) {
            let bucket = indexMap.get(token);
            if (!bucket) {
                bucket = [];
                indexMap.set(token, bucket);
            }
            if (!cap || bucket.length < cap) {
                bucket.push(rule);
            }
        }

        // Pass 1: Collect all $badfilter entries across all lists (so uBO Unbreak cancels broken rules!)
        collectBadfilters(text) {
            if (!text || typeof text !== 'string') return;
            const lines = text.split(/\r?\n/);
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line || line.startsWith('!') || !line.includes('badfilter')) continue;
                const dIdx = line.lastIndexOf('$');
                if (dIdx !== -1 && line.slice(dIdx + 1).toLowerCase().split(',').map(s => s.trim()).includes('badfilter')) {
                    this.badfilters.add(normalizeRuleSignature(line));
                }
            }
        }

        // Pass 2: Compile full uBO / EasyList / Hosts ruleset cleanly
        parseFilterText(text, maxRules = 90000) {
            if (!text || typeof text !== 'string') return 0;
            const lines = text.split(/\r?\n/);
            let added = 0;

            for (let i = 0; i < lines.length && added < maxRules; i++) {
                const line = lines[i].trim();
                if (!line || line.startsWith('!') || line.startsWith('[') || line.startsWith('# ') || line === '#') {
                    continue;
                }

                // 0. Hosts-file line (e.g., Peter Lowe)
                if (line.startsWith('127.0.0.1 ') || line.startsWith('0.0.0.0 ')) {
                    const parts = line.split(/\s+/);
                    const host = (parts[1] || '').toLowerCase();
                    if (host && host !== 'localhost' && host.includes('.') && !host.startsWith('#') &&
                        !StealthFilterEngine.matchDomainSet(host, PROTECTED_INFRA_DOMAINS)) {
                        this.blockedDomains.add(host);
                        added++;
                    }
                    continue;
                }

                // 1. HTML Script Filter (Firefox StreamFilter): domain##^script:has-text(...)
                const htmlIdx = line.indexOf('##^script:has-text(');
                if (htmlIdx !== -1 && line.endsWith(')')) {
                    const domains = line.slice(0, htmlIdx).trim();
                    const rawNeedle = line.slice(htmlIdx + 19, -1).trim();
                    if (domains && rawNeedle && rawNeedle.length >= 4) {
                        let re = null;
                        if (rawNeedle.startsWith('/') && rawNeedle.endsWith('/') && rawNeedle.length > 5) {
                            try { re = new RegExp(rawNeedle.slice(1, -1), 'i'); } catch (e) {}
                        } else {
                            try { re = new RegExp(escapeRegex(rawNeedle), 'i'); } catch (e) {}
                        }
                        if (re) {
                            for (const d of domains.split(',')) {
                                const clean = d.trim().toLowerCase();
                                if (!clean || clean.startsWith('~') || clean.includes('*') || !clean.includes('.')) continue;
                                if (!this.htmlScriptFilters.has(clean)) this.htmlScriptFilters.set(clean, []);
                                const arr = this.htmlScriptFilters.get(clean);
                                if (arr.length < 15) {
                                    arr.push(re);
                                    added++;
                                }
                            }
                        }
                    }
                    continue;
                }

                // 2. Scriptlet Exception: domain#@#+js(...)
                const scExIdx = line.indexOf('#@#+js(');
                if (scExIdx !== -1 && line.endsWith(')')) {
                    const domains = line.slice(0, scExIdx).trim();
                    const args = line.slice(scExIdx + 7, -1).trim();
                    if (domains && args) {
                        for (const d of domains.split(',')) {
                            const clean = d.trim().toLowerCase();
                            if (!clean || clean.startsWith('~')) continue;
                            if (!this.scriptletExceptions.has(clean)) this.scriptletExceptions.set(clean, new Set());
                            this.scriptletExceptions.get(clean).add(args);
                            added++;
                        }
                    }
                    continue;
                }

                // 3. Domain-Scoped uBO Scriptlet: domain##+js(...)
                const scIdx = line.indexOf('##+js(');
                if (scIdx !== -1 && line.endsWith(')')) {
                    const domains = line.slice(0, scIdx).trim();
                    const args = line.slice(scIdx + 6, -1).trim();
                    if (domains && args) {
                        const rawDoms = domains.split(',').map(d => d.trim().toLowerCase()).filter(Boolean);
                        const positiveDoms = rawDoms.filter(d => !d.startsWith('~') && !d.includes('*') && d.includes('.'));
                        const scParts = args.split(',').map(s => s.trim());
                        const scName = (scParts[0] || '').replace(/\.js$/, '').toLowerCase();
                        const scTarget = (scParts[1] || '').toLowerCase();
                        if ((scName === 'set' || scName === 'set-constant') && BURNED_HONEYPOT_GLOBALS.has(scTarget)) {
                            continue;
                        }
                        if (positiveDoms.length > 0 && positiveDoms.length === rawDoms.length) {
                            for (const clean of positiveDoms) {
                                if (!this.scriptlets.has(clean)) this.scriptlets.set(clean, []);
                                const arr = this.scriptlets.get(clean);
                                if (arr.length < 25 && !arr.includes(args)) {
                                    arr.push(args);
                                    added++;
                                }
                            }
                        }
                    }
                    continue;
                }

                // 4. Cosmetic Exception: domain#@#selector
                const cosExIdx = line.indexOf('#@#');
                if (cosExIdx !== -1) {
                    const domains = line.slice(0, cosExIdx).trim();
                    const selector = line.slice(cosExIdx + 3).trim();
                    if (selector && domains) {
                        for (const d of domains.split(',')) {
                            const clean = d.trim().toLowerCase();
                            if (!clean || clean.startsWith('~')) continue;
                            if (!this.domainCosmeticEx.has(clean)) this.domainCosmeticEx.set(clean, new Set());
                            this.domainCosmeticEx.get(clean).add(selector);
                            added++;
                        }
                    }
                    continue;
                }

                // 5. Cosmetic Rules: [domains]##selector
                const cosIdx = line.indexOf('##');
                if (cosIdx !== -1 && !line.includes('#?#') && !line.includes('#$#') && !line.includes('##^')) {
                    const domains = line.slice(0, cosIdx).trim();
                    const selector = line.slice(cosIdx + 2).trim();
                    if (!selector || selector.length > 240) continue;

                    const styleMatch = selector.match(/^(.+?):style\((.+)\)$/);
                    if (styleMatch && domains) {
                        const baseSel = styleMatch[1].trim();
                        const cssBody = styleMatch[2].trim();
                        if (baseSel && cssBody && !baseSel.includes(':has-text') && !baseSel.includes(':xpath') && !baseSel.includes(':upward')) {
                            for (const d of domains.split(',')) {
                                const clean = d.trim().toLowerCase();
                                if (!clean || clean.startsWith('~') || clean.includes('*')) continue;
                                if (!this.domainStyleRules.has(clean)) this.domainStyleRules.set(clean, []);
                                const arr = this.domainStyleRules.get(clean);
                                if (arr.length < 30) {
                                    arr.push({ sel: baseSel, css: cssBody });
                                    added++;
                                }
                            }
                        }
                        continue;
                    }

                    if (selector.includes(':has-text(') || selector.includes(':upward(') || selector.includes(':xpath(') || selector.includes(':matches-css(') || selector.includes(':remove()') || selector.includes(':watch-attr(') || selector.includes(':min-text-length(')) {
                        continue;
                    }

                    if (!domains) {
                        const lowSel = selector.toLowerCase();
                        if (UNSAFE_GENERIC_COSMETIC.has(lowSel)) continue;
                        if (lowSel.includes('video') || lowSel.includes('player') || lowSel.includes('modal') || lowSel.includes('dialog')) continue;
                        if (lowSel.startsWith('iframe') && !lowSel.includes('ad') && !lowSel.includes('doubleclick') && !lowSel.includes('exoclick') && !lowSel.includes('syndication')) continue;
                        if (this.genericCosmetic.size < 2800) {
                            this.genericCosmetic.add(selector);
                            added++;
                        }
                    } else {
                        for (const d of domains.split(',')) {
                            const clean = d.trim().toLowerCase();
                            if (!clean || clean.startsWith('~') || clean.includes('*')) continue;
                            if (!this.domainCosmetic.has(clean)) this.domainCosmetic.set(clean, new Set());
                            const set = this.domainCosmetic.get(clean);
                            if (set.size < 120) {
                                set.add(selector);
                                added++;
                            }
                        }
                    }
                    continue;
                }

                if (line.includes('##^') || line.includes('#?#') || line.includes('#$#') || line.includes('#@?#')) {
                    continue;
                }

                // 6. Network Rules: Check $badfilter cancellation FIRST!
                if (this.badfilters.size > 0 && this.badfilters.has(normalizeRuleSignature(line))) {
                    continue;
                }

                let isException = false;
                let body = line;
                if (body.startsWith('@@')) {
                    isException = true;
                    body = body.slice(2);
                }

                let optsStr = '';
                const dollarIdx = body.lastIndexOf('$');
                if (dollarIdx !== -1 && !body.endsWith('/')) {
                    optsStr = body.slice(dollarIdx + 1);
                    body = body.slice(0, dollarIdx);
                }

                const opts = optsStr ? optsStr.toLowerCase().split(',').map(s => s.trim()).filter(Boolean) : [];
                const hasEmptyWildcard = (!body || body === '*');
                if (hasEmptyWildcard && !opts.length) continue;
                if (!hasEmptyWildcard && body.length < 4) continue;

                let unsupported = false;
                let isPopup = false;
                let isDocument = false;
                let isImportant = false;
                let is3p = false;
                let is1p = false;
                let isGenericHide = false;
                let isElemHide = false;
                let isSpecificHide = false;
                let isRedirectRuleOnly = false;
                let typeMask = 0;
                let negTypeMask = 0;
                let includeDomains = null;
                let excludeDomains = null;
                let denyAllowDomains = null;
                let redirectHint = null;

                for (let k = 0; k < opts.length; k++) {
                    const o = opts[k];
                    if (o === 'badfilter') { unsupported = true; break; }
                    if (o === 'third-party' || o === '3p') { is3p = true; continue; }
                    if (o === '~third-party' || o === '1p' || o === 'first-party' || o === '~3p') { is1p = true; continue; }
                    if (o === 'popup') { isPopup = true; continue; }
                    if (o === 'document' || o === 'doc') { isDocument = true; continue; }
                    if (o === 'all') { isDocument = true; isPopup = true; continue; }
                    if (o === 'important') { isImportant = true; continue; }
                    if (o === 'match-case') { continue; }
                    if (o === 'ghide' || o === 'generichide') { isGenericHide = true; continue; }
                    if (o === 'ehide' || o === 'elemhide') { isElemHide = true; continue; }
                    if (o === 'shide' || o === 'specifichide') { isSpecificHide = true; continue; }
                    if (o.startsWith('redirect=') || o.startsWith('redirect-rule=')) {
                        if (o.startsWith('redirect-rule=')) isRedirectRuleOnly = true;
                        redirectHint = o.split('=')[1] || 'noopjs';
                        continue;
                    }
                    if (o.startsWith('denyallow=')) {
                        denyAllowDomains = o.slice(10).split('|').map(s => s.trim()).filter(Boolean);
                        continue;
                    }
                    if (o.startsWith('domain=')) {
                        const rawDoms = o.slice(7).split('|');
                        for (const rd of rawDoms) {
                            const clean = rd.trim();
                            if (!clean) continue;
                            if (clean.startsWith('~')) {
                                if (!excludeDomains) excludeDomains = [];
                                excludeDomains.push(clean.slice(1));
                            } else {
                                if (!includeDomains) includeDomains = [];
                                includeDomains.push(clean);
                            }
                        }
                        continue;
                    }
                    if (o.startsWith('~')) {
                        const baseOpt = o.slice(1);
                        if (baseOpt in TYPE_OPT_ALIASES) {
                            negTypeMask |= TYPE_OPT_ALIASES[baseOpt];
                            continue;
                        }
                        unsupported = true;
                        break;
                    }
                    if (o in TYPE_OPT_ALIASES) {
                        typeMask |= TYPE_OPT_ALIASES[o];
                        continue;
                    }
                    unsupported = true;
                    break;
                }

                if (unsupported) continue;

                // Handle cosmetic-exception options: @@||domain^$ghide / $ehide / $shide (or @@$ghide,domain=...)
                if (isGenericHide || isElemHide || isSpecificHide) {
                    if (isException) {
                        const targetDoms = [];
                        const dm = body.match(/^\|\|([a-z0-9.-]+\.[a-z]{2,})\^?$/i);
                        if (dm) targetDoms.push(dm[1].toLowerCase());
                        if (includeDomains) {
                            for (const d of includeDomains) targetDoms.push(d.toLowerCase());
                        }
                        for (const d of targetDoms) {
                            if (isGenericHide) this.genericHideDomains.add(d);
                            if (isElemHide) this.elemHideDomains.add(d);
                            if (isSpecificHide) this.specificHideDomains.add(d);
                            added++;
                        }
                    }
                    continue;
                }

                // Handle empty-body / wildcard domain-scoped $redirect-rule= (e.g., $redirect-rule=noopjs,domain=site.com)
                if (hasEmptyWildcard) {
                    if (!isException && redirectHint && includeDomains && includeDomains.length) {
                        for (const d of includeDomains) {
                            const clean = d.toLowerCase();
                            if (!this.redirectRuleByDomain.has(clean)) this.redirectRuleByDomain.set(clean, []);
                            const arr = this.redirectRuleByDomain.get(clean);
                            if (arr.length < 12) {
                                arr.push({ redirectHint, typeMask, negTypeMask, is3p, is1p });
                                added++;
                            }
                        }
                    }
                    continue;
                }

                // Pure domain rule without scoping, type filters, redirect, denyallow, or 1p -> O(1) Set
                const domainMatch = body.match(/^\|\|([a-z0-9.-]+\.[a-z]{2,})\^?$/i);
                if (domainMatch && !is1p && !isImportant && !redirectHint && !includeDomains && !excludeDomains && !denyAllowDomains && typeMask === 0 && negTypeMask === 0) {
                    const dom = domainMatch[1].toLowerCase();
                    if (isException) {
                        this.allowedDomains.add(dom);
                        added++;
                        continue;
                    }
                    if (StealthFilterEngine.matchDomainSet(dom, PROTECTED_INFRA_DOMAINS)) continue;
                    if (isPopup) {
                        this.popupDomains.add(dom);
                        if (isDocument) this.blockedDomains.add(dom);
                    } else if (isDocument) {
                        this.popupDomains.add(dom);
                        this.blockedDomains.add(dom);
                    } else {
                        this.blockedDomains.add(dom);
                    }
                    added++;
                    continue;
                }

                // Scoped / path / wildcard / regex rule
                let rx = null;
                let needle = null;
                if (body.startsWith('/') && body.endsWith('/') && body.length > 5) {
                    try { rx = new RegExp(body.slice(1, -1), 'i'); } catch (e) { continue; }
                } else {
                    const hasSpecial = body.includes('*') || body.includes('^') || body.startsWith('||') || body.startsWith('|') || body.endsWith('|');
                    if (hasSpecial) {
                        rx = compilePatternRegex(body);
                        if (!rx) continue;
                    } else {
                        if (body.length < 7 && !includeDomains) continue;
                        needle = body.toLowerCase();
                    }
                }

                const ruleObj = {
                    rx,
                    needle,
                    is3p,
                    is1p,
                    isImportant,
                    typeMask,
                    negTypeMask,
                    includeDomains,
                    excludeDomains,
                    denyAllowDomains,
                    redirectHint,
                    isPopup,
                    raw: body.slice(0, 32)
                };

                if (isPopup && !isException) {
                    if (this.popupRules.length < 2000) {
                        this.popupRules.push(ruleObj);
                        added++;
                    }
                    continue;
                }

                const token = rx ? pickBestToken(body) : pickBestToken(needle);
                if (isException) {
                    this._addToIndex(this.allowIndex, token, ruleObj, 0);
                } else {
                    if (token === '*' && !includeDomains) continue;
                    const targetIdx = isImportant ? this.importantBlockIndex : this.blockIndex;
                    this._addToIndex(targetIdx, token, ruleObj, 300);
                }
                added++;
            }

            this.ruleCount = this.blockedDomains.size + this.popupDomains.size +
                this._countIndex(this.blockIndex) + this._countIndex(this.importantBlockIndex) +
                this.popupRules.length + this.genericCosmetic.size +
                this.scriptlets.size + this.htmlScriptFilters.size;
            return added;
        }

        _countIndex(map) {
            let n = 0;
            for (const arr of map.values()) n += arr.length;
            return n;
        }

        _matchRule(r, url, lowerUrl, reqHost, typeBit, isThirdParty, pageHost) {
            if (r.is3p && !isThirdParty) return false;
            if (r.is1p && isThirdParty) return false;
            if (r.typeMask && !(r.typeMask & typeBit)) return false;
            if (r.negTypeMask && (r.negTypeMask & typeBit)) return false;
            if (r.includeDomains && !StealthFilterEngine.matchDomainList(pageHost, r.includeDomains)) return false;
            if (r.excludeDomains && StealthFilterEngine.matchDomainList(pageHost, r.excludeDomains)) return false;
            if (r.denyAllowDomains && StealthFilterEngine.matchDomainList(reqHost, r.denyAllowDomains)) return false;
            if (r.needle) return lowerUrl.includes(r.needle);
            if (r.rx) return r.rx.test(url);
            return false;
        }

        // Register a dynamically discovered third-party rotating AAB ad host (never first-party, never protected infra!)
        addRuntimeAdHost(rawHost, pageHost) {
            const h = String(rawHost || '').trim().toLowerCase().replace(/^www\./, '');
            if (!h || !h.includes('.') || h.length > 120) return false;
            if (StealthFilterEngine.matchDomainSet(h, PROTECTED_INFRA_DOMAINS)) return false;
            if (StealthFilterEngine.matchDomainSet(h, this.allowedDomains)) return false;
            const dstBase = StealthFilterEngine.getBaseDomain(h);
            const pgBase = StealthFilterEngine.getBaseDomain(pageHost || '');
            if (!dstBase || (pgBase && dstBase === pgBase)) return false;
            if (this.runtimeAdHosts.has(h)) return false;
            if (this.runtimeAdHosts.size >= 200) {
                const oldest = this.runtimeAdHosts.values().next().value;
                if (oldest) this.runtimeAdHosts.delete(oldest);
            }
            this.runtimeAdHosts.add(h);
            return true;
        }

        // Evaluate subresource request with FIRST-PARTY, BAIT & VIDEO-STREAM PROTECTION
        evaluateRequest(url, type, pageHost) {
            if (!url || !url.startsWith('http')) return { action: 'allow' };
            if (type === 'main_frame') return { action: 'allow' };

            const reqHost = StealthFilterEngine.getHost(url);
            if (!reqHost) return { action: 'allow' };

            const reqBase = StealthFilterEngine.getBaseDomain(reqHost);
            const pageBase = StealthFilterEngine.getBaseDomain(pageHost || '');
            const isThirdParty = Boolean(pageBase && reqBase && reqBase !== pageBase);
            const lowerUrl = url.toLowerCase();
            const typeBit = TYPE_MAP[type] || TYPE_MAP.other;

            // 1. Protect actual video & subtitle streams unless explicit ad parameter or ad domain
            if ((type === 'media' || VIDEO_STREAM_EXT_RE.test(lowerUrl)) && !VIDEO_AD_PARAM_RE.test(lowerUrl)) {
                if (!StealthFilterEngine.matchDomainSet(reqHost, this.blockedDomains)) {
                    return { action: 'allow', reason: 'video-stream-protected' };
                }
            }

            // 2. Smart First-Party Bait Script Protection:
            // Pure first-party decoy scripts (e.g., site.com/ads.js) are allowed to set their flag
            // instead of being hard-cancelled and triggering anti-adblock walls!
            if (!isThirdParty && type === 'script' && FIRST_PARTY_BAIT_SCRIPT_RE.test(lowerUrl)) {
                return { action: 'allow', reason: 'first-party-bait-pass' };
            }

            const tokens = tokenizeUrl(lowerUrl);

            // 3. $important rules (override normal @@ exceptions, just like uBlock Origin)
            for (let t = 0; t < tokens.length; t++) {
                const impBucket = this.importantBlockIndex.get(tokens[t]);
                if (!impBucket) continue;
                for (let i = 0; i < impBucket.length; i++) {
                    const r = impBucket[i];
                    if (this._matchRule(r, url, lowerUrl, reqHost, typeBit, isThirdParty, pageHost)) {
                        return { action: 'block', reason: 'imp:' + r.raw, redirectHint: r.redirectHint };
                    }
                }
            }

            // 4. Unlimited @@ Exception Rules (uBlock Unbreak always wins over regular blocks)
            if (StealthFilterEngine.matchDomainSet(reqHost, this.allowedDomains)) {
                return { action: 'allow', reason: 'exception-domain' };
            }
            for (let t = 0; t < tokens.length; t++) {
                const allowBucket = this.allowIndex.get(tokens[t]);
                if (!allowBucket) continue;
                for (let i = 0; i < allowBucket.length; i++) {
                    if (this._matchRule(allowBucket[i], url, lowerUrl, reqHost, typeBit, isThirdParty, pageHost)) {
                        return { action: 'allow', reason: 'exception-rule' };
                    }
                }
            }

            const resolveRedirectRule = () => {
                if (!pageHost || this.redirectRuleByDomain.size === 0) return null;
                const parts = pageHost.toLowerCase().split('.');
                for (let i = 0; i < parts.length - 1; i++) {
                    const arr = this.redirectRuleByDomain.get(parts.slice(i).join('.'));
                    if (!arr) continue;
                    for (let j = 0; j < arr.length; j++) {
                        const rr = arr[j];
                        if (rr.is3p && !isThirdParty) continue;
                        if (rr.is1p && isThirdParty) continue;
                        if (rr.typeMask && !(rr.typeMask & typeBit)) continue;
                        if (rr.negTypeMask && (rr.negTypeMask & typeBit)) continue;
                        return rr.redirectHint;
                    }
                }
                return null;
            };

            // 5. O(1) Pure Ad/Tracker Domain Set + Dynamic Rotating AAB Hosts (THIRD-PARTY ONLY — never harms visited site!)
            if (isThirdParty && (StealthFilterEngine.matchDomainSet(reqHost, this.blockedDomains) || StealthFilterEngine.matchDomainSet(reqHost, this.runtimeAdHosts))) {
                return { action: 'block', reason: 'ad-domain:' + reqHost, redirectHint: resolveRedirectRule() };
            }

            // 6. Built-in high-precision video-ad & anti-adblock patterns
            for (let i = 0; i < BUILTIN_URL_PATTERNS.length; i++) {
                const p = BUILTIN_URL_PATTERNS[i];
                if (p.thirdPartyOnly && !isThirdParty) continue;
                if (p.types && !p.types.includes(type)) continue;
                if (p.re.test(url)) {
                    return { action: 'block', reason: 'ad-pattern', redirectHint: resolveRedirectRule() };
                }
            }

            // 7. Token-Indexed Full Rule Engine
            const blockFirstPartySensitive = !isThirdParty && (type === 'sub_frame' || type === 'stylesheet' || type === 'font' || type === 'media');
            if (blockFirstPartySensitive) return { action: 'allow' };

            for (let t = 0; t < tokens.length; t++) {
                const blockBucket = this.blockIndex.get(tokens[t]);
                if (!blockBucket) continue;
                for (let i = 0; i < blockBucket.length; i++) {
                    const r = blockBucket[i];
                    if (!isThirdParty && !r.includeDomains && !r.is1p) continue;
                    if (this._matchRule(r, url, lowerUrl, reqHost, typeBit, isThirdParty, pageHost)) {
                        return { action: 'block', reason: 'rule:' + r.raw, redirectHint: r.redirectHint || resolveRedirectRule() };
                    }
                }
            }

            return { action: 'allow' };
        }

        // Evaluate popups, 302 bounces, and external app-hijack intents
        isBlockedPopupOrRedirect(url, sourceHost, isSpawnedPopupTab) {
            if (!url) return false;
            const lower = url.toLowerCase();

            if (/^(intent|market|tg|whatsapp|fb-messenger|shopee|lazada|amzn|alipays|viber|line|snapchat|itms-apps|itms-appss):/i.test(lower)) {
                return true;
            }
            if (!lower.startsWith('http')) return false;

            const destHost = StealthFilterEngine.getHost(url);
            if (!destHost) return false;

            if (StealthFilterEngine.matchDomainSet(destHost, PROTECTED_INFRA_DOMAINS)) return false;
            const srcBase = StealthFilterEngine.getBaseDomain(sourceHost || '');
            const dstBase = StealthFilterEngine.getBaseDomain(destHost);
            const isThirdParty = Boolean(srcBase && dstBase && srcBase !== dstBase);
            if (sourceHost && !isThirdParty) return false;

            if (StealthFilterEngine.matchDomainSet(destHost, this.popupDomains)) return true;
            if (isSpawnedPopupTab && StealthFilterEngine.matchDomainSet(destHost, this.blockedDomains)) return true;

            for (let i = 0; i < this.popupRules.length; i++) {
                if (this._matchRule(this.popupRules[i], url, lower, destHost, TYPE_MAP.main_frame, isThirdParty, sourceHost || '')) {
                    return true;
                }
            }

            if (isThirdParty) {
                if (POPUP_URL_HEURISTIC_RE.test(url)) return true;
                if (isSpawnedPopupTab && SUSPICIOUS_AD_TLD_RE.test(destHost) && (url.includes('?') || url.length > 52)) return true;
            }

            return false;
        }

        getHtmlScriptFiltersForHost(host) {
            if (!host || this.htmlScriptFilters.size === 0) return [];
            const out = [];
            const parts = host.toLowerCase().split('.');
            for (let i = 0; i < parts.length - 1; i++) {
                const arr = this.htmlScriptFilters.get(parts.slice(i).join('.'));
                if (arr) {
                    for (let j = 0; j < arr.length; j++) out.push(arr[j]);
                }
            }
            return out;
        }

        getScriptletsForHost(host) {
            if (!host) return [];
            const out = [];
            const exSet = new Set();
            const parts = host.toLowerCase().split('.');
            for (let i = 0; i < parts.length - 1; i++) {
                const sub = parts.slice(i).join('.');
                const arr = this.scriptlets.get(sub);
                if (arr) {
                    for (const s of arr) out.push(s);
                }
                const ex = this.scriptletExceptions.get(sub);
                if (ex) {
                    for (const e of ex) exSet.add(e);
                }
            }
            return out.filter(s => !exSet.has(s));
        }

        getCosmeticsForHost(host) {
            if (host && StealthFilterEngine.matchDomainSet(host.toLowerCase(), this.elemHideDomains)) {
                return { selectors: [], styleRules: [] };
            }
            const skipGeneric = Boolean(host && StealthFilterEngine.matchDomainSet(host.toLowerCase(), this.genericHideDomains));
            const skipSpecific = Boolean(host && StealthFilterEngine.matchDomainSet(host.toLowerCase(), this.specificHideDomains));

            const selectors = skipGeneric ? new Set() : new Set(this.genericCosmetic);
            const exceptions = new Set();
            const styleRules = [];

            if (host && !skipSpecific) {
                const parts = host.toLowerCase().split('.');
                for (let i = 0; i < parts.length - 1; i++) {
                    const sub = parts.slice(i).join('.');
                    const domSet = this.domainCosmetic.get(sub);
                    if (domSet) {
                        for (const s of domSet) selectors.add(s);
                    }
                    const exSet = this.domainCosmeticEx.get(sub);
                    if (exSet) {
                        for (const s of exSet) exceptions.add(s);
                    }
                    const stArr = this.domainStyleRules.get(sub);
                    if (stArr) {
                        for (const r of stArr) styleRules.push(r);
                    }
                }
            }

            for (const ex of exceptions) selectors.delete(ex);
            return {
                selectors: Array.from(selectors),
                styleRules
            };
        }

        static _guardBaitSelector(rawSel) {
            // Universal Bait-Immune Cosmetic Guard (v11.0):
            // Protects aria-hidden, off-screen (left:- / top:-), z-index:-1, and pointer-events:none bait probes
            // across BOTH generic AND domain-specific rules!
            const BAIT_GUARD = ':not([aria-hidden="true"]):not([aria-hidden="true"] *):not([style*="z-index:-1"]):not([style*="z-index: -1"]):not([style*="left:-"]):not([style*="left: -"]):not([style*="top:-"]):not([style*="top: -"]):not([style*="pointer-events:none"]):not([style*="pointer-events: none"])';
            const parts = rawSel.split(',');
            const guarded = [];
            for (let i = 0; i < parts.length; i++) {
                const p = parts[i].trim();
                if (!p || p.includes('{') || p.includes('}') || p.includes('\\') || /[>+~]$/.test(p)) continue;
                if ((p.split('[').length !== p.split(']').length) || (p.split('(').length !== p.split(')').length)) continue;
                if (p.includes('::') || /:before$|:after$/i.test(p)) {
                    guarded.push(p);
                } else {
                    guarded.push(p + BAIT_GUARD);
                }
            }
            return guarded.join(', ');
        }

        static _isStealthCollapseSelector(sel) {
            const low = sel.trim().toLowerCase();
            // Any iframe, frame class/attr, or ad-slot wrapper gets 0x0 zero-footprint collapse
            // WITHOUT display:none, visibility:hidden, or opacity:0 (defeats getComputedStyle probes!)
            if (/^iframe(?=[.#\[:\s]|$)/.test(low) || /[\s>+~]iframe(?=[.#\[:\s]|$)/.test(low)) return true;
            if (/(?:^|[\s>+~])\.(?:na|ad-code|ad-top)(?=[.#\[:\s]|$)/.test(low)) return true;
            if (low.includes('data-asg-ins') || low.includes('data-spots') || low.includes('data-spot') || low.includes('/api/spots/') || low.includes('iframe')) return true;
            return false;
        }

        buildUserCssForHost(host) {
            const { selectors, styleRules } = this.getCosmeticsForHost(host);
            const normalSels = [];
            const stealthSels = [];

            for (let i = 0; i < selectors.length; i++) {
                const s = selectors[i];
                if (!s || s.includes('{') || s.includes('}')) continue;
                const safeSel = StealthFilterEngine._guardBaitSelector(s);
                if (!safeSel) continue;
                if (StealthFilterEngine._isStealthCollapseSelector(s)) {
                    stealthSels.push(safeSel);
                } else {
                    normalSels.push(safeSel);
                }
            }

            const chunks = [];
            const CHUNK_SIZE = 35;

            // Standard ad containers: NEVER emit visibility:hidden (which inherits down to nested iframes!)
            for (let i = 0; i < normalSels.length; i += CHUNK_SIZE) {
                const slice = normalSels.slice(i, i + CHUNK_SIZE);
                if (slice.length) {
                    chunks.push(slice.join(',\n') + ' { display: none !important; height: 0 !important; min-height: 0 !important; max-height: 0 !important; overflow: hidden !important; pointer-events: none !important; }');
                }
            }

            // Ad iframes & ad slots: 0x0 zero-footprint collapse WITHOUT display:none / visibility:hidden / opacity:0!
            for (let i = 0; i < stealthSels.length; i += CHUNK_SIZE) {
                const slice = stealthSels.slice(i, i + CHUNK_SIZE);
                if (slice.length) {
                    chunks.push(slice.join(',\n') + ' { width: 0 !important; height: 0 !important; min-width: 0 !important; min-height: 0 !important; max-width: 0 !important; max-height: 0 !important; border: 0 !important; padding: 0 !important; margin: 0 !important; overflow: hidden !important; pointer-events: none !important; }');
                }
            }

            for (let i = 0; i < styleRules.length; i++) {
                const r = styleRules[i];
                if (!r.sel || !r.css || r.sel.includes('{') || r.sel.includes('}') || r.css.includes('{') || r.css.includes('}')) continue;
                const safeStyleSel = StealthFilterEngine._guardBaitSelector(r.sel);
                if (!safeStyleSel) continue;
                let safeCss = r.css;
                // Prevent :style() rules from leaking visibility:hidden or hiding probed iframes via display/opacity
                if (StealthFilterEngine._isStealthCollapseSelector(r.sel)) {
                    if (/(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\b|;))/i.test(safeCss)) {
                        safeCss = 'width: 0 !important; height: 0 !important; min-width: 0 !important; min-height: 0 !important; max-width: 0 !important; max-height: 0 !important; border: 0 !important; padding: 0 !important; margin: 0 !important; overflow: hidden !important; pointer-events: none !important;';
                    }
                } else {
                    safeCss = safeCss.replace(/visibility\s*:\s*hidden(?:\s*!important)?\s*;?/gi, '');
                }
                if (safeCss.trim()) {
                    chunks.push(safeStyleSel + ' { ' + safeCss + ' }');
                }
            }
            return chunks.join('\n');
        }
    }

    global.GVFilterEngine = {
        StealthFilterEngine,
        SUBSCRIPTION_LISTS
    };
})(self);
