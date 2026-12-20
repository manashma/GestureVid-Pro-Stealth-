// ============================================================================
// GestureVid Pro Stealth v11.0 - Fluid Shadow-DOM Video Gesture Engine
// Fixes: Zero-Pause Double-Tap Seek, Video-Anchored Collapsible Dock, 60fps Anim
// ============================================================================
(function() {
    'use strict';

    const __gvHost = (window.location.hostname || '').toLowerCase();
    if (__gvHost === 'coinbelieve.com' || __gvHost.endsWith('.coinbelieve.com')) return;
    try {
        const __gvTopHost = (window.top && window.top.location && window.top.location.hostname || '').toLowerCase();
        if (__gvTopHost === 'coinbelieve.com' || __gvTopHost.endsWith('.coinbelieve.com')) return;
    } catch (e) {}

    const api = (typeof browser !== 'undefined') ? browser : chrome;
    const Icons = window.GVIcons;

    const DEFAULT_CFG = {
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
        horizontalAction: 'scrub', // 'scrub' | 'speed' | 'off'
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

    let config = Object.assign({}, DEFAULT_CFG);
    let siteAllowed = true;

    function computeSiteAllowed() {
        if (!config.gesturesEnabled) return false;
        try {
            const host = (window.location.hostname || '').toLowerCase();
            if (!host) return true;
            if (host === 'coinbelieve.com' || host.endsWith('.coinbelieve.com')) return false;
            const list = String(config.domainList || '')
                .split(/\r?\n/)
                .map(d => d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''))
                .filter(Boolean);
            const matched = list.some(d => host === d || host.endsWith('.' + d));
            return config.siteMode === 'whitelist' ? matched : !matched;
        } catch (e) {
            return true;
        }
    }

    function loadConfig() {
        try {
            api.storage.local.get(DEFAULT_CFG, (res) => {
                if (api.runtime.lastError || !res) return;
                for (const k of Object.keys(DEFAULT_CFG)) {
                    if (res[k] !== undefined) {
                        config[k] = typeof DEFAULT_CFG[k] === 'number' ? Number(res[k]) : res[k];
                    }
                }
                siteAllowed = computeSiteAllowed();
                if (!siteAllowed || !config.miniDock) hideMiniDock();
            });
        } catch (e) {}
    }

    loadConfig();
    if (api.storage && api.storage.onChanged) {
        api.storage.onChanged.addListener(loadConfig);
    }

    // -------------------------------------------------------------------------
    // BACKGROUND PLAY SHIELD
    // -------------------------------------------------------------------------
    function installBackgroundPlayShield() {
        const stopVis = (e) => {
            if (!siteAllowed || !config.backgroundPlay) return;
            if (videoCache.some(v => !v.paused && !v.ended)) {
                e.stopImmediatePropagation();
            }
        };
        document.addEventListener('visibilitychange', stopVis, true);
        window.addEventListener('visibilitychange', stopVis, true);
        window.addEventListener('webkitvisibilitychange', stopVis, true);
        window.addEventListener('blur', (e) => {
            if (!siteAllowed || !config.backgroundPlay) return;
            if (videoCache.some(v => !v.paused && !v.ended)) {
                e.stopImmediatePropagation();
            }
        }, true);
    }
    installBackgroundPlayShield();

    // -------------------------------------------------------------------------
    // CLOSED SHADOW-DOM UI LAYER (Zero CSS conflicts + 60fps GPU animations)
    // -------------------------------------------------------------------------
    const SHADOW_CSS = `
        :host {
            all: initial;
            position: fixed;
            inset: 0;
            pointer-events: none;
            z-index: 2147483647;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, sans-serif;
        }
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }

        /* 1. VIDEO-CENTERED GLASSMORPHIC HUD */
        .gv-hud {
            position: fixed;
            transform: translate(-50%, -50%) scale(0.86);
            min-width: 140px;
            max-width: 260px;
            padding: 14px 18px;
            border-radius: 10px;
            background: rgba(9, 9, 11, 0.94);
            backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px);
            border: 1px solid rgba(255, 255, 255, 0.14);
            box-shadow: 0 14px 40px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.10);
            color: #F8FAFC;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 8px;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.18s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
            will-change: transform, opacity;
        }
        .gv-hud.visible {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1);
        }
        .gv-hud-label {
            font-size: 14px;
            font-weight: 700;
            letter-spacing: 0.25px;
            white-space: nowrap;
            text-shadow: 0 1px 4px rgba(0,0,0,0.4);
        }
        .gv-hud-sub {
            font-size: 11px;
            font-weight: 600;
            color: #94A3B8;
            margin-top: -4px;
        }
        .gv-bar-track {
            width: 100%;
            min-width: 110px;
            height: 6px;
            border-radius: 99px;
            background: rgba(255, 255, 255, 0.16);
            overflow: hidden;
        }
        .gv-bar-fill {
            height: 100%;
            border-radius: 99px;
            transition: width 0.06s linear;
            box-shadow: 0 0 10px rgba(56, 189, 248, 0.55);
        }

        /* 2. VIDEO-CLIPPED DOUBLE-TAP SEEK ARC + CASCADING CHEVRONS */
        .gv-seek-clip {
            position: fixed;
            overflow: hidden;
            pointer-events: none;
            z-index: 2147483645;
        }
        .gv-seek-arc {
            position: absolute;
            top: -12%;
            bottom: -12%;
            width: 48%;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 6px;
            color: #FFFFFF;
            overflow: hidden;
            animation: gvArcFade 0.68s cubic-bezier(0.22, 1, 0.36, 1) forwards;
            will-change: transform, opacity;
        }
        .gv-seek-arc.left {
            left: -4%;
            border-radius: 0 55% 55% 0 / 0 50% 50% 0;
            background: radial-gradient(circle at 25% 50%, rgba(16, 185, 129, 0.24), rgba(15, 23, 42, 0.52) 68%, transparent 100%);
        }
        .gv-seek-arc.right {
            right: -4%;
            border-radius: 55% 0 0 55% / 50% 0 0 50%;
            background: radial-gradient(circle at 75% 50%, rgba(16, 185, 129, 0.24), rgba(15, 23, 42, 0.52) 68%, transparent 100%);
        }
        .gv-touch-wave {
            position: absolute;
            width: 90px;
            height: 90px;
            margin-left: -45px;
            margin-top: -45px;
            border-radius: 50%;
            background: radial-gradient(circle, rgba(255, 255, 255, 0.36), rgba(96, 165, 250, 0.14) 60%, transparent 72%);
            animation: gvWaveExpand 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            pointer-events: none;
        }
        .gv-chevrons {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 0px;
            z-index: 2;
        }
        .gv-chev {
            opacity: 0.2;
            animation: gvChevPulse 0.52s ease-in-out infinite;
        }
        .gv-seek-arc.right .gv-chev:nth-child(1) { animation-delay: 0ms; }
        .gv-seek-arc.right .gv-chev:nth-child(2) { animation-delay: 95ms; }
        .gv-seek-arc.right .gv-chev:nth-child(3) { animation-delay: 190ms; }
        .gv-seek-arc.left .gv-chev:nth-child(3) { animation-delay: 0ms; }
        .gv-seek-arc.left .gv-chev:nth-child(2) { animation-delay: 95ms; }
        .gv-seek-arc.left .gv-chev:nth-child(1) { animation-delay: 190ms; }

        .gv-seek-num {
            z-index: 2;
            font-size: 16px;
            font-weight: 800;
            letter-spacing: 0.3px;
            padding: 3px 10px;
            border-radius: 99px;
            background: rgba(15, 23, 42, 0.62);
            border: 1px solid rgba(255, 255, 255, 0.16);
            text-shadow: 0 2px 8px rgba(0, 0, 0, 0.65);
            animation: gvPop 0.24s cubic-bezier(0.34, 1.56, 0.64, 1);
        }

        /* 3. LONG-PRESS TURBO PILL (TOP-CENTER INSIDE VIDEO) */
        .gv-turbo-pill {
            position: fixed;
            transform: translateX(-50%) scale(0.85);
            padding: 7px 14px;
            border-radius: 99px;
            background: rgba(9, 9, 11, 0.94);
            backdrop-filter: blur(12px);
            -webkit-backdrop-filter: blur(12px);
            border: 1px solid rgba(16, 185, 129, 0.45);
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
            color: #F8FAFC;
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 13px;
            font-weight: 800;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.16s ease, transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .gv-turbo-pill.visible {
            opacity: 1;
            transform: translateX(-50%) scale(1);
        }

        /* 4. VIDEO-ANCHORED COLLAPSIBLE MINI-DOCK (STRICTLY INSIDE VIDEO RECT!) */
        .gv-dock {
            position: fixed;
            display: none;
            align-items: center;
            gap: 3px;
            padding: 4px;
            border-radius: 99px;
            background: rgba(9, 9, 11, 0.92);
            backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px);
            border: 1px solid rgba(255, 255, 255, 0.22);
            box-shadow: 0 6px 20px rgba(0, 0, 0, 0.36);
            pointer-events: auto;
            transition: opacity 0.25s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
            z-index: 2147483646;
            max-width: calc(100vw - 16px);
        }
        .gv-dock.idle {
            opacity: 0.35;
        }
        .gv-dock.hidden-fade {
            opacity: 0;
            pointer-events: none;
        }
        .gv-dock-tools {
            display: flex;
            align-items: center;
            gap: 2px;
            max-width: 0;
            opacity: 0;
            overflow: hidden;
            transition: max-width 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease, margin 0.2s ease;
        }
        .gv-dock.expanded .gv-dock-tools {
            max-width: 260px;
            opacity: 1;
            margin-right: 2px;
        }
        .gv-dock-btn svg { display: block; pointer-events: none; }
        .gv-dock-btn {
            width: 32px;
            height: 32px;
            border-radius: 99px;
            border: none;
            background: transparent;
            color: #F1F5F9;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 0;
            cursor: pointer;
            transition: background 0.15s ease, transform 0.12s ease, color 0.15s ease;
            flex-shrink: 0;
        }
        .gv-dock-btn:hover {
            background: rgba(255, 255, 255, 0.14);
        }
        .gv-dock-btn:active {
            transform: scale(0.88);
        }
        .gv-dock-btn.active-state {
            background: rgba(16, 185, 129, 0.22);
            color: #10B981;
        }

        /* 5. TOUCH LOCK OVERLAY (SCOPED TO VIDEO OR FULLSCREEN) */
        .gv-lock-shield {
            position: fixed;
            inset: 0;
            background: transparent;
            pointer-events: auto;
            touch-action: none;
            z-index: 2147483647;
        }
        .gv-unlock-pill {
            position: fixed;
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 8px 14px;
            border-radius: 99px;
            border: 1px solid rgba(251, 191, 36, 0.45);
            background: rgba(11, 17, 32, 0.90);
            color: #F8FAFC;
            font-size: 12px;
            font-weight: 700;
            cursor: pointer;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
            pointer-events: auto;
        }

        @keyframes gvArcFade {
            0% { opacity: 0; transform: scale(0.94); }
            18% { opacity: 1; transform: scale(1); }
            72% { opacity: 1; transform: scale(1); }
            100% { opacity: 0; transform: scale(1.03); }
        }
        @keyframes gvWaveExpand {
            0% { transform: scale(0.25); opacity: 0.9; }
            100% { transform: scale(2.8); opacity: 0; }
        }
        @keyframes gvChevPulse {
            0%, 100% { opacity: 0.25; transform: scale(0.9); }
            45% { opacity: 1; transform: scale(1.12); }
        }
        @keyframes gvPop {
            0% { transform: scale(0.75); }
            65% { transform: scale(1.12); }
            100% { transform: scale(1); }
        }
    `;

    let shadowHost = null;
    let shadowRoot = null;
    let hudEl = null;
    let turboEl = null;
    let dockEl = null;
    let dockToolsEl = null;
    let dockToggleBtn = null;
    let dockButtons = {};
    let lockShieldEl = null;

    function getOverlayMountRoot(video) {
        const doc = (video && video.ownerDocument) || document;
        return doc.fullscreenElement || doc.webkitFullscreenElement || doc.body || doc.documentElement;
    }

    function ensureShadowUI(video) {
        const mount = getOverlayMountRoot(video);
        if (!mount) return null;
        const doc = mount.ownerDocument || document;

        if (!shadowHost || shadowHost.ownerDocument !== doc) {
            shadowHost = doc.createElement('div');
            shadowHost.setAttribute('data-gv-ui', '1');
            shadowHost.style.cssText = 'position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;border:0!important;margin:0!important;padding:0!important;';
            shadowRoot = shadowHost.attachShadow({ mode: 'closed' });

            const style = doc.createElement('style');
            style.textContent = SHADOW_CSS;
            shadowRoot.appendChild(style);

            hudEl = doc.createElement('div');
            hudEl.className = 'gv-hud';
            shadowRoot.appendChild(hudEl);

            turboEl = doc.createElement('div');
            turboEl.className = 'gv-turbo-pill';
            shadowRoot.appendChild(turboEl);

            buildDockElements(doc);
            mount.appendChild(shadowHost);
        } else if (shadowHost.parentNode !== mount) {
            mount.appendChild(shadowHost);
        }
        return shadowRoot;
    }

    // -------------------------------------------------------------------------
    // STATE & PER-VIDEO METADATA
    // -------------------------------------------------------------------------
    const videoMeta = new WeakMap();
    const audioContexts = new WeakMap();

    const state = {
        isDown: false,
        startX: 0,
        startY: 0,
        startTarget: null,
        startZone: null,
        isDragging: false,
        dragType: null,
        initialVal: 0,
        scrubTargetTime: 0,
        longPressTimer: null,
        isLongPressing: false,
        playbackRateBefore: 1.0,
        activeVideo: null,
        dockVideo: null,
        dockExpanded: false,

        // Triple-Layer Zero-Pause Double-Tap State
        lastTapTime: 0,
        lastTapZone: null,
        tapChainCount: 0,
        tapChainTimer: null,
        pendingSingleTapTimer: null,
        tapSessionPaused: false,
        tapSessionVideo: null,
        suppressClickUntil: 0,
        syntheticBypass: false,

        // Multi-touch
        isMultiTouch: false,
        initialDistance: 0,
        initialZoom: 1,
        initialRotationAngle: 0,

        // Lock
        screenLocked: false
    };

    function getMeta(video) {
        if (!videoMeta.has(video)) {
            videoMeta.set(video, {
                brightness: 100,
                zoom: 1,
                rotation: 0,
                boost: 1,
                loopA: null,
                loopB: null,
                resumed: false,
                baseFilter: '',
                guardUntil: 0,
                guardWantPlay: false
            });
        }
        return videoMeta.get(video);
    }

    // -------------------------------------------------------------------------
    // PLAYBACK GUARD: Prevents site players from pausing video on double-tap!
    // -------------------------------------------------------------------------
    function activatePlaybackGuard(video, shouldBePlaying, durationMs) {
        if (!video) return;
        const meta = getMeta(video);
        meta.guardWantPlay = shouldBePlaying;
        meta.guardUntil = Date.now() + (durationMs || 600);

        if (shouldBePlaying && video.paused && !video.ended) {
            try { video.play().catch(() => {}); } catch (e) {}
        } else if (!shouldBePlaying && !video.paused) {
            try { video.pause(); } catch (e) {}
        }
    }

    // -------------------------------------------------------------------------
    // SMART INTERACTIVE EXCLUSION
    // -------------------------------------------------------------------------
    function isInteractive(el) {
        if (!el || el.nodeType !== 1) return false;
        if (el === shadowHost || el.closest('[data-gv-ui="1"]')) return true;
        const tag = el.tagName;
        if (['BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT', 'LABEL', 'OPTION'].includes(tag)) return true;
        const role = el.getAttribute('role');
        if (['button', 'link', 'menuitem', 'tab', 'switch', 'slider', 'checkbox', 'progressbar'].includes(role)) return true;
        if (el.closest('button, a, [role="button"], [role="slider"], input, select, .ytp-chrome-bottom, .ytp-chrome-top, .ytp-popup, .vjs-control-bar, .jw-controlbar, .plyr__controls')) {
            return true;
        }
        return false;
    }

    // -------------------------------------------------------------------------
    // VIDEO DETECTION & PREPARATION
    // -------------------------------------------------------------------------
    let videoCache = [];
    let lastScanTime = 0;

    function isVideoRelevant(v) {
        try {
            const r = v.getBoundingClientRect();
            return r.width >= 140 && r.height >= 90 && r.bottom > 10 && r.top < window.innerHeight - 10;
        } catch (e) {
            return false;
        }
    }

    function applyVideoTransforms(video) {
        const m = getMeta(video);
        const parts = [];
        if (m.zoom !== 1) parts.push('scale(' + m.zoom.toFixed(2) + ')');
        if (m.rotation !== 0) parts.push('rotate(' + m.rotation + 'deg)');
        video.style.transform = parts.length ? parts.join(' ') : '';
        video.style.transformOrigin = 'center center';
        video.style.transition = state.isMultiTouch ? 'none' : 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)';
    }

    function applyVideoFilter(video) {
        const m = getMeta(video);
        if (m.brightness === 100) {
            video.style.filter = m.baseFilter || '';
        } else {
            video.style.filter = (m.baseFilter ? m.baseFilter + ' ' : '') + 'brightness(' + Math.round(m.brightness) + '%)';
        }
    }

    function getResumeKey(video) {
        const src = (video.currentSrc || '').split('?')[0];
        return 'gv_pos_' + location.hostname + location.pathname + '_' + src.slice(-40);
    }

    function prepareVideo(video) {
        if (video.dataset.gvReady) return;
        video.dataset.gvReady = '1';
        const m = getMeta(video);
        let curFilter = ''; try { curFilter = window.getComputedStyle(video).filter || ''; } catch(e) {}
        if (curFilter && curFilter !== 'none') {
            m.baseFilter = curFilter.replace(/brightness\([^)]*\)\s*/g, '').trim();
        }
        video.style.touchAction = 'pan-y pinch-zoom';

        // Playback Guard listeners: immediately cancel accidental pause during double-tap seek!
        video.addEventListener('pause', () => {
            const meta = getMeta(video);
            if (Date.now() < meta.guardUntil && meta.guardWantPlay && !video.ended) {
                setTimeout(() => {
                    if (Date.now() < meta.guardUntil && video.paused && !video.ended) {
                        try { video.play().catch(() => {}); } catch (e) {}
                    }
                }, 0);
            }
        }, true);

        video.addEventListener('seeked', () => {
            const meta = getMeta(video);
            if (Date.now() < meta.guardUntil && meta.guardWantPlay && video.paused && !video.ended) {
                try { video.play().catch(() => {}); } catch (e) {}
            }
        }, true);

        let lastSaveSec = 0;
        video.addEventListener('timeupdate', () => {
            if (!siteAllowed) return;
            const meta = getMeta(video);
            if (meta.loopA !== null && meta.loopB !== null && meta.loopB > meta.loopA) {
                if (video.currentTime >= meta.loopB || video.currentTime < meta.loopA - 0.5) {
                    video.currentTime = meta.loopA;
                }
            }
            if (config.autoResume && isFinite(video.duration) && video.duration > 90) {
                const sec = Math.floor(video.currentTime);
                if (Math.abs(sec - lastSaveSec) >= 10 && sec > 10 && sec < video.duration - 15) {
                    lastSaveSec = sec;
                    try { sessionStorage.setItem(getResumeKey(video), String(sec)); } catch (e) {}
                }
            }
        });

        video.addEventListener('play', () => {
            if (!siteAllowed) return;
            const meta = getMeta(video);
            if (config.autoResume && !meta.resumed && isFinite(video.duration) && video.duration > 90) {
                meta.resumed = true;
                try {
                    const saved = parseFloat(sessionStorage.getItem(getResumeKey(video)) || '0');
                    if (saved > 10 && saved < video.duration - 15 && video.currentTime < 5) {
                        video.currentTime = saved;
                        showHud(video, 'resume', 'Resumed ' + formatTime(saved));
                    }
                } catch (e) {}
            }
            if (config.miniDock) bindMiniDockToVideo(video);
        });
    }

    function findVideosRecursive(root, out) {
        if (!root) return;
        const vids = root.querySelectorAll('video');
        for (let i = 0; i < vids.length; i++) {
            const v = vids[i];
            if (!out.includes(v)) {
                prepareVideo(v);
                if (isVideoRelevant(v)) out.push(v);
            }
        }
        try {
            const all = root.querySelectorAll('*');
            for (let i = 0; i < all.length; i++) {
                if (all[i].shadowRoot) findVideosRecursive(all[i].shadowRoot, out);
            }
        } catch (e) {}
    }

    function scanAllVideos(force) {
        const now = Date.now();
        if (!force && now - lastScanTime < 800) return videoCache;
        const found = [];
        findVideosRecursive(document, found);
        try {
            document.querySelectorAll('iframe').forEach(fr => {
                try { if (fr.contentDocument) findVideosRecursive(fr.contentDocument, found); } catch (e) {}
            });
        } catch (e) {}
        videoCache = found;
        lastScanTime = now;
        return videoCache;
    }

    function getVideoUnderPoint(x, y, targetEl) {
        if (targetEl && isInteractive(targetEl)) return null;
        let cur = targetEl || document.elementFromPoint(x, y);
        let depth = 0;
        while (cur && depth < 8) {
            if (cur.tagName === 'VIDEO' && isVideoRelevant(cur)) return cur;
            cur = cur.parentElement || (cur.getRootNode && cur.getRootNode().host);
            depth++;
        }
        const vids = scanAllVideos(false);
        let best = null;
        let bestArea = 0;
        for (let i = 0; i < vids.length; i++) {
            const v = vids[i];
            const r = v.getBoundingClientRect();
            if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
                const area = r.width * r.height;
                if (area > bestArea) {
                    bestArea = area;
                    best = v;
                }
            }
        }
        return best;
    }

    function getZone(video, clientX) {
        const r = video.getBoundingClientRect();
        const rel = (clientX - r.left) / (r.width || 1);
        if (rel < config.zoneSide) return 'left';
        if (rel > 1 - config.zoneSide) return 'right';
        return 'center';
    }

    // -------------------------------------------------------------------------
    // WEB AUDIO 300% VOLUME BOOSTER
    // -------------------------------------------------------------------------
    function setVolumeWithBoost(video, percent) {
        const maxPct = config.audioBoost ? 300 : 100;
        const clamped = Math.min(Math.max(percent, 0), maxPct);
        const meta = getMeta(video);

        if (clamped <= 100) {
            video.volume = clamped / 100;
            video.muted = clamped === 0;
            meta.boost = 1;
            const ctxInfo = audioContexts.get(video);
            if (ctxInfo && ctxInfo.gain) ctxInfo.gain.gain.value = 1;
            const icon = clamped === 0 ? 'volume-mute' : (clamped < 45 ? 'volume-low' : 'volume-high');
            showHud(video, icon, Math.round(clamped) + '%', clamped / 100, '#10B981', '#10B981');
            return;
        }

        video.volume = 1;
        video.muted = false;
        let ctxInfo = audioContexts.get(video);
        if (!ctxInfo) {
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                const ctx = new AudioCtx();
                const src = ctx.createMediaElementSource(video);
                const gain = ctx.createGain();
                src.connect(gain);
                gain.connect(ctx.destination);
                ctxInfo = { ctx, gain, ok: true };
                audioContexts.set(video, ctxInfo);
            } catch (e) {
                ctxInfo = { ok: false };
                audioContexts.set(video, ctxInfo);
            }
        }
        if (ctxInfo.ok) {
            if (ctxInfo.ctx.state === 'suspended') ctxInfo.ctx.resume().catch(() => {});
            const factor = clamped / 100;
            ctxInfo.gain.gain.value = factor;
            meta.boost = factor;
            showHud(video, 'volume-boost', 'Boost ' + Math.round(clamped) + '%', clamped / 300, '#F59E0B', '#F59E0B');
        } else {
            showHud(video, 'volume-high', '100% (Max)', 1, '#10B981');
        }
    }

    // -------------------------------------------------------------------------
    // VIDEO-CENTERED HUD, VIDEO-CLIPPED SEEK ARC & TURBO PILL
    // -------------------------------------------------------------------------
    let hudTimer = null;
    function showHud(video, iconName, text, progressRatio, accentColor, barBg, subText) {
        const sr = ensureShadowUI(video);
        if (!sr || !hudEl) return;
        const doc = shadowHost.ownerDocument || document;
        const r = video.getBoundingClientRect();

        // Center HUD directly over the active video (clamped safely inside viewport)
        const cx = Math.min(Math.max(r.left + r.width / 2, 90), window.innerWidth - 90);
        const cy = Math.min(Math.max(r.top + r.height / 2, 70), window.innerHeight - 70);
        hudEl.style.left = cx + 'px';
        hudEl.style.top = cy + 'px';

        while (hudEl.firstChild) hudEl.removeChild(hudEl.firstChild);
        hudEl.appendChild(Icons.createSvgElement(iconName, 28, accentColor || '#10B981', doc));

        const lbl = doc.createElement('div');
        lbl.className = 'gv-hud-label';
        lbl.textContent = text;
        hudEl.appendChild(lbl);

        if (subText) {
            const sub = doc.createElement('div');
            sub.className = 'gv-hud-sub';
            sub.textContent = subText;
            hudEl.appendChild(sub);
        }

        if (typeof progressRatio === 'number' && isFinite(progressRatio)) {
            const track = doc.createElement('div');
            track.className = 'gv-bar-track';
            const fill = doc.createElement('div');
            fill.className = 'gv-bar-fill';
            fill.style.width = Math.min(100, Math.max(0, progressRatio * 100)) + '%';
            fill.style.background = barBg || (accentColor || '#10B981');
            track.appendChild(fill);
            hudEl.appendChild(track);
        }

        hudEl.classList.add('visible');
        clearTimeout(hudTimer);
        hudTimer = setTimeout(() => {
            if (hudEl) hudEl.classList.remove('visible');
        }, 850);
    }

    let seekClipEl = null;
    let seekCleanupTimer = null;
    function showSeekRipple(video, side, totalSec, tapClientX, tapClientY) {
        const sr = ensureShadowUI(video);
        if (!sr) return;
        const doc = shadowHost.ownerDocument || document;
        const r = video.getBoundingClientRect();

        if (seekClipEl && seekClipEl.parentNode) seekClipEl.remove();

        const clip = doc.createElement('div');
        clip.className = 'gv-seek-clip';
        clip.style.left = Math.max(0, r.left) + 'px';
        clip.style.top = Math.max(0, r.top) + 'px';
        clip.style.width = Math.min(r.width, window.innerWidth - Math.max(0, r.left)) + 'px';
        clip.style.height = Math.min(r.height, window.innerHeight - Math.max(0, r.top)) + 'px';
        let vidRadius = ''; try { vidRadius = window.getComputedStyle(video).borderRadius || ''; } catch(e) {}
        if (vidRadius && vidRadius !== '0px') clip.style.borderRadius = vidRadius;

        const arc = doc.createElement('div');
        arc.className = 'gv-seek-arc ' + side;

        // Touch-origin expanding radial ripple
        const wave = doc.createElement('div');
        wave.className = 'gv-touch-wave';
        const relX = (typeof tapClientX === 'number') ? (tapClientX - r.left) : (side === 'left' ? r.width * 0.18 : r.width * 0.82);
        const relY = (typeof tapClientY === 'number') ? (tapClientY - r.top) : (r.height * 0.5);
        wave.style.left = (side === 'left' ? relX : (relX - r.width * 0.52)) + 'px';
        wave.style.top = (relY + r.height * 0.12) + 'px';
        arc.appendChild(wave);

        // 3 staggered cascading SVG chevrons
        const chevWrap = doc.createElement('div');
        chevWrap.className = 'gv-chevrons';
        const chevName = side === 'left' ? 'chevron-left' : 'chevron-right';
        for (let i = 0; i < 3; i++) {
            const c = Icons.createSvgElement(chevName, 22, '#FFFFFF', doc);
            c.className = 'gv-chev';
            chevWrap.appendChild(c);
        }
        arc.appendChild(chevWrap);

        const num = doc.createElement('div');
        num.className = 'gv-seek-num';
        num.textContent = (side === 'left' ? '-' : '+') + totalSec + 's';
        arc.appendChild(num);

        clip.appendChild(arc);
        sr.appendChild(clip);
        seekClipEl = clip;

        clearTimeout(seekCleanupTimer);
        seekCleanupTimer = setTimeout(() => {
            if (seekClipEl && seekClipEl.parentNode) seekClipEl.remove();
            seekClipEl = null;
        }, 680);
    }

    function showTurboPill(video, speedVal) {
        const sr = ensureShadowUI(video);
        if (!sr || !turboEl) return;
        const doc = shadowHost.ownerDocument || document;
        const r = video.getBoundingClientRect();

        turboEl.style.left = (r.left + r.width / 2) + 'px';
        turboEl.style.top = Math.max(10, r.top + 14) + 'px';

        while (turboEl.firstChild) turboEl.removeChild(turboEl.firstChild);
        const span = doc.createElement('span');
        span.textContent = speedVal + 'x';
        turboEl.appendChild(span);

        const chevWrap = doc.createElement('div');
        chevWrap.className = 'gv-chevrons';
        for (let i = 0; i < 2; i++) {
            const c = Icons.createSvgElement('chevron-right', 15, '#10B981', doc);
            c.className = 'gv-chev';
            chevWrap.appendChild(c);
        }
        turboEl.appendChild(chevWrap);
        turboEl.classList.add('visible');
    }

    function hideTurboPill() {
        if (turboEl) turboEl.classList.remove('visible');
    }

    // -------------------------------------------------------------------------
    // VIDEO-ANCHORED COLLAPSIBLE MINI-DOCK (STRICTLY INSIDE VIDEO BOUNDS!)
    // Never floats at screen corners or blocks website navbars/buttons!
    // -------------------------------------------------------------------------
    let dockIdleTimer = null;
    let dockFadeTimer = null;
    let dockResizeObs = null;

    function buildDockElements(doc) {
        dockEl = doc.createElement('div');
        dockEl.className = 'gv-dock';

        dockToolsEl = doc.createElement('div');
        dockToolsEl.className = 'gv-dock-tools';

        const speeds = [0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0];
        const toolDefs = [
            {
                id: 'speed', icon: 'speed', title: 'Cycle Speed',
                fn: (v) => {
                    const idx = speeds.findIndex(s => Math.abs(s - v.playbackRate) < 0.05);
                    const next = speeds[(idx + 1) % speeds.length];
                    v.playbackRate = next;
                    showHud(v, 'speed', next + 'x Speed', next / 3.0, '#A78BFA');
                }
            },
            {
                id: 'rotate', icon: 'rotate', title: 'Rotate 90 deg',
                fn: (v) => {
                    const m = getMeta(v);
                    m.rotation = (m.rotation + 90) % 360;
                    applyVideoTransforms(v);
                    dockButtons.rotate.classList.toggle('active-state', m.rotation !== 0);
                    showHud(v, 'rotate', m.rotation + ' deg', null, '#10B981');
                }
            },
            {
                id: 'loop', icon: 'loop', title: 'A-B Loop',
                fn: (v) => toggleABLoop(v)
            },
            {
                id: 'pip', icon: 'pip', title: 'Picture-in-Picture',
                fn: async (v) => {
                    try {
                        if (doc.pictureInPictureElement) await doc.exitPictureInPicture();
                        else if (v.requestPictureInPicture) await v.requestPictureInPicture();
                    } catch (e) {
                        showHud(v, 'pip', 'PiP Unavailable', null, '#F87171');
                    }
                }
            },
            {
                id: 'camera', icon: 'camera', title: 'Screenshot Frame',
                fn: (v) => takeFrameScreenshot(v)
            },
            {
                id: 'lock', icon: 'lock', title: 'Touch Screen Lock',
                fn: (v) => enableTouchLock(v)
            }
        ];

        dockButtons = {};
        toolDefs.forEach(def => {
            const btn = doc.createElement('button');
            btn.type = 'button';
            btn.className = 'gv-dock-btn';
            btn.title = def.title;
            btn.appendChild(Icons.createSvgElement(def.icon, 16, '#F8FAFC', doc));
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!state.dockVideo) return;
                vibrate(18);
                def.fn(state.dockVideo);
                pingMiniDock();
            });
            dockToolsEl.appendChild(btn);
            dockButtons[def.id] = btn;
        });

        dockToggleBtn = doc.createElement('button');
        dockToggleBtn.type = 'button';
        dockToggleBtn.className = 'gv-dock-btn';
        dockToggleBtn.title = 'Video Pro Tools';
        dockToggleBtn.appendChild(Icons.createSvgElement('sliders', 16, '#10B981', doc));
        dockToggleBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            state.dockExpanded = !state.dockExpanded;
            dockEl.classList.toggle('expanded', state.dockExpanded);
            while (dockToggleBtn.firstChild) dockToggleBtn.removeChild(dockToggleBtn.firstChild);
            dockToggleBtn.appendChild(Icons.createSvgElement(state.dockExpanded ? 'close' : 'sliders', 16, '#10B981', doc));
            vibrate(15);
            positionMiniDock();
            pingMiniDock();
        });

        dockEl.appendChild(dockToolsEl);
        dockEl.appendChild(dockToggleBtn);
        shadowRoot.appendChild(dockEl);
    }

    function positionMiniDock() {
        if (!dockEl || !state.dockVideo || !config.miniDock || !siteAllowed || state.screenLocked) {
            if (dockEl) dockEl.style.display = 'none';
            return;
        }
        if (!state.dockVideo.isConnected) {
            hideMiniDock();
            return;
        }

        const r = state.dockVideo.getBoundingClientRect();
        // Hide immediately if video is tiny, collapsed, or scrolled out of viewport
        const visibleHeight = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
        const visibleWidth = Math.min(r.right, window.innerWidth) - Math.max(r.left, 0);
        if (r.width < 220 || r.height < 120 || visibleHeight < 80 || visibleWidth < 160) {
            dockEl.style.display = 'none';
            return;
        }

        dockEl.style.display = 'flex';
        // Anchor strictly INSIDE the top-right corner of the video's own visible rectangle!
        const inset = 10;
        const dockTop = Math.max(r.top + inset, 8);
        const dockRight = Math.max(window.innerWidth - r.right + inset, 8);

        // Clamp max-width so expanded dock NEVER spills past the left edge of the video!
        const maxAllowedWidth = Math.max(40, visibleWidth - inset * 2);
        dockEl.style.top = Math.min(dockTop, r.bottom - 44) + 'px';
        dockEl.style.right = dockRight + 'px';
        dockEl.style.maxWidth = maxAllowedWidth + 'px';
    }

    function bindMiniDockToVideo(video) {
        if (!config.miniDock || !siteAllowed || state.screenLocked) return;
        ensureShadowUI(video);
        state.dockVideo = video;

        if (dockResizeObs) dockResizeObs.disconnect();
        if (typeof ResizeObserver === 'function') {
            dockResizeObs = new ResizeObserver(() => positionMiniDock());
            try { dockResizeObs.observe(video); } catch (e) {}
        }

        positionMiniDock();
        pingMiniDock();
    }

    function pingMiniDock() {
        if (!dockEl || !state.dockVideo) return;
        positionMiniDock();
        dockEl.classList.remove('idle', 'hidden-fade');
        clearTimeout(dockIdleTimer);
        clearTimeout(dockFadeTimer);
        dockIdleTimer = setTimeout(() => {
            if (dockEl && !state.dockExpanded) dockEl.classList.add('idle');
        }, 2800);
        dockFadeTimer = setTimeout(() => {
            if (dockEl && !state.dockExpanded) dockEl.classList.add('hidden-fade');
        }, 6500);
    }

    function hideMiniDock() {
        state.dockExpanded = false;
        if (dockEl) {
            dockEl.classList.remove('expanded');
            dockEl.style.display = 'none';
        }
        state.dockVideo = null;
    }

    function takeFrameScreenshot(video) {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth || 1280;
            canvas.height = video.videoHeight || 720;
            canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
            const a = document.createElement('a');
            a.href = canvas.toDataURL('image/png');
            a.download = 'frame-' + formatTime(video.currentTime).replace(/:/g, '-') + '.png';
            a.click();
            showHud(video, 'camera', 'Frame Saved', null, '#34D399');
        } catch (e) {
            showHud(video, 'camera', 'Protected Stream', null, '#F87171');
        }
    }

    function toggleABLoop(video) {
        const m = getMeta(video);
        if (m.loopA === null) {
            m.loopA = video.currentTime;
            if (dockButtons.loop) dockButtons.loop.classList.add('active-state');
            showHud(video, 'loop', 'Loop A: ' + formatTime(m.loopA), null, '#A78BFA');
        } else if (m.loopB === null) {
            if (video.currentTime > m.loopA + 0.5) {
                m.loopB = video.currentTime;
                video.currentTime = m.loopA;
                if (dockButtons.loop) dockButtons.loop.classList.add('active-state');
                showHud(video, 'loop', 'Loop A-B Active', null, '#34D399');
            } else {
                showHud(video, 'loop', 'Set B after A', null, '#FBBF24');
            }
        } else {
            m.loopA = null;
            m.loopB = null;
            if (dockButtons.loop) dockButtons.loop.classList.remove('active-state');
            showHud(video, 'loop', 'Loop Cleared');
        }
    }

    function enableTouchLock(video) {
        const sr = ensureShadowUI(video);
        if (!sr) return;
        const doc = shadowHost.ownerDocument || document;
        state.screenLocked = true;
        if (dockEl) dockEl.style.display = 'none';
        if (lockShieldEl) lockShieldEl.remove();

        lockShieldEl = doc.createElement('div');
        lockShieldEl.className = 'gv-lock-shield';

        const r = video.getBoundingClientRect();
        const pill = doc.createElement('button');
        pill.type = 'button';
        pill.className = 'gv-unlock-pill';
        pill.style.top = Math.max(12, r.top + 12) + 'px';
        pill.style.right = Math.max(12, window.innerWidth - r.right + 12) + 'px';
        pill.appendChild(Icons.createSvgElement('lock', 15, '#FBBF24', doc));
        const txt = doc.createElement('span');
        txt.textContent = 'Hold 1s to Unlock';
        pill.appendChild(txt);

        let holdTimer = null;
        const startHold = (e) => {
            e.stopPropagation();
            txt.textContent = 'Unlocking...';
            holdTimer = setTimeout(() => {
                state.screenLocked = false;
                if (lockShieldEl) lockShieldEl.remove();
                lockShieldEl = null;
                vibrate(35);
                showHud(video, 'unlock', 'Screen Unlocked', null, '#34D399');
                if (config.miniDock) bindMiniDockToVideo(video);
            }, 900);
        };
        const cancelHold = () => {
            clearTimeout(holdTimer);
            txt.textContent = 'Hold 1s to Unlock';
        };
        pill.addEventListener('pointerdown', startHold);
        pill.addEventListener('pointerup', cancelHold);
        pill.addEventListener('pointerleave', cancelHold);
        pill.addEventListener('pointercancel', cancelHold);

        lockShieldEl.addEventListener('click', (e) => {
            if (e.target === lockShieldEl) {
                e.preventDefault();
                e.stopPropagation();
                showHud(video, 'lock', 'Touch Locked', null, '#FBBF24');
            }
        }, true);

        lockShieldEl.appendChild(pill);
        sr.appendChild(lockShieldEl);
        showHud(video, 'lock', 'Touch Locked', null, '#FBBF24');
    }

    // -------------------------------------------------------------------------
    // GESTURE EVENT ENGINE (Zero-Pause Double-Tap + Swipe + Long Press)
    // -------------------------------------------------------------------------
    function handlePointerDown(e) {
        if (!siteAllowed || state.screenLocked || !e.isPrimary) return;
        if (isInteractive(e.target)) return;

        // Collapse expanded dock if user taps outside it
        if (state.dockExpanded && dockEl) {
            state.dockExpanded = false;
            dockEl.classList.remove('expanded');
            if (dockToggleBtn) {
                const doc = shadowHost.ownerDocument || document;
                while (dockToggleBtn.firstChild) dockToggleBtn.removeChild(dockToggleBtn.firstChild);
                dockToggleBtn.appendChild(Icons.createSvgElement('sliders', 16, '#10B981', doc));
            }
        }

        const video = getVideoUnderPoint(e.clientX, e.clientY, e.target);
        if (!video) return;

        if (config.miniDock) bindMiniDockToVideo(video);
        const zone = getZone(video, e.clientX);
        const now = Date.now();

        state.activeVideo = video;
        state.isDown = true;
        state.startX = e.clientX;
        state.startY = e.clientY;
        state.startTarget = e.target;
        state.startZone = zone;
        state.isDragging = false;
        state.dragType = null;
        state.isLongPressing = false;

        // Snapshot playback state BEFORE Tap #1 so double-tap NEVER leaves video paused!
        if (zone !== 'center') {
            const isFollowUpTap = (state.lastTapZone === zone) && (now - state.lastTapTime < Math.max(config.doubleClickSpeed, 650));
            if (!isFollowUpTap) {
                state.tapSessionPaused = video.paused;
                state.tapSessionVideo = video;
            } else {
                // We ALREADY know this is Tap #2+ -> cancel any pending single-tap & block clicks early!
                clearTimeout(state.pendingSingleTapTimer);
                state.suppressClickUntil = now + 480;
            }
        }

        // Long-Press 2x Turbo Speed on side zones
        if (config.longPress && zone !== 'center') {
            clearTimeout(state.longPressTimer);
            state.longPressTimer = setTimeout(() => {
                if (state.isDown && !state.isDragging && !state.isMultiTouch && state.activeVideo) {
                    clearTimeout(state.pendingSingleTapTimer);
                    state.isLongPressing = true;
                    state.playbackRateBefore = state.activeVideo.playbackRate;
                    const spd = config.longPressSpeed || 2.0;
                    state.activeVideo.playbackRate = spd;
                    vibrate(45);
                    showTurboPill(state.activeVideo, spd);
                }
            }, config.longPressDelay);
        }
    }

    function handlePointerMove(e) {
        if (!siteAllowed || !state.isDown || !state.activeVideo || state.isMultiTouch) return;
        if (state.isLongPressing) {
            if (e.cancelable) e.preventDefault();
            return;
        }

        const deltaX = e.clientX - state.startX;
        const deltaY = state.startY - e.clientY;
        const dist = Math.hypot(deltaX, deltaY);

        if (!state.isDragging && dist > config.swipeThreshold) {
            clearTimeout(state.longPressTimer);
            clearTimeout(state.pendingSingleTapTimer);
            if (e.pointerType === 'mouse' && !config.mouseSwipes) return;

            const zone = state.startZone;
            if (Math.abs(deltaY) > Math.abs(deltaX)) {
                if (zone === 'left' && config.swipeBright) {
                    state.isDragging = true;
                    state.dragType = 'brightness';
                    state.initialVal = getMeta(state.activeVideo).brightness;
                } else if (zone === 'right' && config.swipeVol) {
                    state.isDragging = true;
                    state.dragType = 'volume';
                    const meta = getMeta(state.activeVideo);
                    state.initialVal = meta.boost > 1 ? (meta.boost * 100) : (state.activeVideo.volume * 100);
                }
            } else if (config.horizontalAction !== 'off' && Math.abs(deltaX) > config.swipeThreshold * 1.4) {
                state.isDragging = true;
                state.dragType = config.horizontalAction;
                state.initialVal = state.dragType === 'scrub'
                    ? state.activeVideo.currentTime
                    : state.activeVideo.playbackRate;
                state.scrubTargetTime = state.initialVal;
            }
        }

        if (state.isDragging && state.dragType) {
            if (e.cancelable) e.preventDefault();
            const v = state.activeVideo;

            if (state.dragType === 'volume') {
                const maxPct = config.audioBoost ? 300 : 100;
                setVolumeWithBoost(v, Math.min(Math.max(state.initialVal + deltaY * 0.65, 0), maxPct));
            } else if (state.dragType === 'brightness') {
                const meta = getMeta(v);
                meta.brightness = Math.min(Math.max(state.initialVal + deltaY * 0.6, 15), 250);
                applyVideoFilter(v);
                showHud(v, 'brightness', Math.round(meta.brightness) + '%', meta.brightness / 250, '#FBBF24', 'linear-gradient(90deg,#F59E0B,#FDE047)');
            } else if (state.dragType === 'scrub') {
                const dur = isFinite(v.duration) ? v.duration : 0;
                const target = Math.max(0, Math.min(dur || Infinity, state.initialVal + deltaX * 0.28));
                state.scrubTargetTime = target;
                const diff = Math.round(target - state.initialVal);
                showHud(
                    v,
                    'scrub',
                    formatTime(target) + (dur > 0 ? (' / ' + formatTime(dur)) : ''),
                    dur > 0 ? (target / dur) : null,
                    '#10B981',
                    '#10B981',
                    (diff >= 0 ? '+' : '') + diff + 's'
                );
            } else if (state.dragType === 'speed') {
                const nextSpd = Math.min(Math.max(state.initialVal + deltaX * 0.004, 0.25), 4.0);
                v.playbackRate = Math.round(nextSpd * 20) / 20;
                showHud(v, 'speed', v.playbackRate.toFixed(2) + 'x', v.playbackRate / 4.0, '#A78BFA', 'linear-gradient(90deg,#6366F1,#A855F7)');
            }
        }
    }

    function handlePointerUp(e) {
        if (!state.isDown) return;
        const v = state.activeVideo;
        const target = state.startTarget;
        clearTimeout(state.longPressTimer);

        if (state.isLongPressing && v) {
            v.playbackRate = state.playbackRateBefore;
            hideTurboPill();
            showHud(v, 'play', state.playbackRateBefore.toFixed(2).replace(/\.00$/, '') + 'x Normal');
            state.suppressClickUntil = Date.now() + 340;
            resetPointerState();
            return;
        }

        if (state.isDragging && v) {
            if (state.dragType === 'scrub') {
                v.currentTime = state.scrubTargetTime;
                vibrate(22);
            }
            state.suppressClickUntil = Date.now() + 320;
            resetPointerState();
            return;
        }

        if (v && !state.isMultiTouch) {
            const dist = Math.hypot(e.clientX - state.startX, e.clientY - state.startY);
            if (dist < 16) {
                handleTap(e, v, target);
            }
        }
        resetPointerState();
    }

    function resetPointerState() {
        state.isDown = false;
        state.isDragging = false;
        state.dragType = null;
        state.isLongPressing = false;
        state.activeVideo = null;
        state.startTarget = null;
    }

    function handleTap(e, video, origTarget) {
        const zone = getZone(video, e.clientX);
        if (zone === 'center') {
            // Center 40% is 100% instant native click/controls
            state.lastTapTime = 0;
            state.lastTapZone = null;
            state.tapChainCount = 0;
            return;
        }

        const now = Date.now();
        const isChain = state.tapChainCount > 0 && state.lastTapZone === zone && (now - state.lastTapTime < 680);
        const isDouble = state.lastTapZone === zone && (now - state.lastTapTime < config.doubleClickSpeed);

        if (isDouble || isChain) {
            // DOUBLE-TAP OR RAPID CHAIN SEEK!
            clearTimeout(state.pendingSingleTapTimer);
            state.suppressClickUntil = now + 480;
            state.tapChainCount = isChain ? (state.tapChainCount + 1) : 1;

            const dir = zone === 'left' ? -1 : 1;
            const step = config.seekShort || 10;
            const wantPlaying = (state.tapSessionVideo === video) ? !state.tapSessionPaused : !video.paused;

            // Lock playback state so player CANNOT pause the video!
            activatePlaybackGuard(video, wantPlaying, 600);

            // Perform smooth seek
            const targetTime = Math.max(0, Math.min(video.duration || Infinity, video.currentTime + dir * step));
            video.currentTime = targetTime;

            // Re-assert playback state immediately after setting currentTime
            if (wantPlaying && video.paused && !video.ended) {
                try { video.play().catch(() => {}); } catch (err) {}
            }

            vibrate(28);
            showSeekRipple(video, zone, state.tapChainCount * step, e.clientX, e.clientY);

            state.lastTapTime = now;
            state.lastTapZone = zone;
            clearTimeout(state.tapChainTimer);
            state.tapChainTimer = setTimeout(() => {
                state.tapChainCount = 0;
                state.lastTapZone = null;
            }, 720);
        } else {
            // FIRST TAP on side zone:
            // Suppress immediate native click (prevents Tap #1 from pausing video!)
            // If no Tap #2 arrives within doubleClickSpeed, cleanly forward the single tap!
            state.suppressClickUntil = now + config.doubleClickSpeed + 80;
            state.lastTapTime = now;
            state.lastTapZone = zone;
            state.tapChainCount = 0;

            clearTimeout(state.pendingSingleTapTimer);
            const cx = e.clientX, cy = e.clientY;
            state.pendingSingleTapTimer = setTimeout(() => {
                if (state.tapChainCount === 0 && video.isConnected) {
                    forwardSingleTap(video, origTarget, cx, cy);
                }
            }, config.doubleClickSpeed);
        }
    }

    function forwardSingleTap(video, target, cx, cy) {
        state.syntheticBypass = true;
        try {
            const el = (target && target.isConnected) ? target : video;
            el.dispatchEvent(new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                composed: true,
                clientX: cx,
                clientY: cy,
                view: window
            }));
        } catch (e) {} finally {
            setTimeout(() => { state.syntheticBypass = false; }, 30);
        }
    }

    function filterClicks(e) {
        if (!siteAllowed || state.syntheticBypass) return;
        if (isInteractive(e.target)) return;
        if (Date.now() < state.suppressClickUntil) {
            const v = getVideoUnderPoint(e.clientX, e.clientY, e.target);
            if (v && getZone(v, e.clientX) !== 'center') {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
            }
        }
    }

    function filterDoubleClick(e) {
        if (!siteAllowed || isInteractive(e.target)) return;
        const v = getVideoUnderPoint(e.clientX, e.clientY, e.target);
        if (!v) return;
        if (getZone(v, e.clientX) !== 'center') {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
        }
    }

    // -------------------------------------------------------------------------
    // MULTI-TOUCH: PINCH-TO-ZOOM & ROTATE SEEK
    // -------------------------------------------------------------------------
    function handleTouchStart(e) {
        if (!siteAllowed || state.screenLocked || isInteractive(e.target)) return;
        if (e.touches.length === 2) {
            const v = getVideoUnderPoint(e.touches[0].clientX, e.touches[0].clientY, e.target);
            if (!v) return;
            state.isMultiTouch = true;
            state.activeVideo = v;
            clearTimeout(state.longPressTimer);
            clearTimeout(state.pendingSingleTapTimer);
            const t1 = e.touches[0], t2 = e.touches[1];
            state.initialDistance = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
            state.initialZoom = getMeta(v).zoom;
            state.initialRotationAngle = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * 180 / Math.PI;
            if (e.cancelable) e.preventDefault();
        }
    }

    function handleTouchMove(e) {
        if (!state.isMultiTouch || e.touches.length < 2 || !state.activeVideo) return;
        if (e.cancelable) e.preventDefault();
        const t1 = e.touches[0], t2 = e.touches[1];
        const v = state.activeVideo;

        if (config.pinchZoom && state.initialDistance > 10) {
            const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
            const scale = Math.min(Math.max(state.initialZoom * (dist / state.initialDistance), 1.0), 3.0);
            const meta = getMeta(v);
            meta.zoom = Math.abs(scale - 1.0) < 0.06 ? 1.0 : scale;
            applyVideoTransforms(v);
            showHud(v, 'zoom', meta.zoom === 1 ? '1.0x Fit' : meta.zoom.toFixed(2) + 'x Zoom', (meta.zoom - 1) / 2, '#34D399', 'linear-gradient(90deg,#10B981,#34D399)');
        }

        if (config.rotateSeek) {
            const angle = Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * 180 / Math.PI;
            const delta = angle - state.initialRotationAngle;
            if (Math.abs(delta) > 22) {
                const shift = Math.sign(delta) * 5;
                v.currentTime = Math.max(0, Math.min(v.duration || Infinity, v.currentTime + shift));
                showHud(v, shift > 0 ? 'forward' : 'rewind', (shift > 0 ? '+' : '') + shift + 's');
                state.initialRotationAngle = angle;
            }
        }
    }

    function handleTouchEnd(e) {
        if (e.touches.length < 2) {
            state.isMultiTouch = false;
            state.initialDistance = 0;
            if (state.activeVideo) applyVideoTransforms(state.activeVideo);
        }
    }

    // -------------------------------------------------------------------------
    // DESKTOP KEYBOARD SHORTCUTS
    // -------------------------------------------------------------------------
    function handleKeyDown(e) {
        if (!siteAllowed || !config.keyboardShortcuts) return;
        const tag = (e.target && e.target.tagName) || '';
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || (e.target && e.target.isContentEditable)) return;

        const vids = scanAllVideos(false);
        const v = state.dockVideo || vids.find(x => !x.paused) || vids[0];
        if (!v) return;

        if (e.key === ']') {
            v.playbackRate = Math.min(4.0, Math.round((v.playbackRate + 0.25) * 100) / 100);
            showHud(v, 'speed', v.playbackRate + 'x', v.playbackRate / 4.0, '#A78BFA');
        } else if (e.key === '[') {
            v.playbackRate = Math.max(0.25, Math.round((v.playbackRate - 0.25) * 100) / 100);
            showHud(v, 'speed', v.playbackRate + 'x', v.playbackRate / 4.0, '#A78BFA');
        } else if (e.altKey && e.key.toLowerCase() === 'r') {
            const m = getMeta(v);
            m.rotation = (m.rotation + 90) % 360;
            applyVideoTransforms(v);
            showHud(v, 'rotate', m.rotation + ' deg', null, '#10B981');
        } else if (e.altKey && e.key.toLowerCase() === 's') {
            takeFrameScreenshot(v);
        } else if (e.altKey && e.key.toLowerCase() === 'l') {
            toggleABLoop(v);
        }
    }

    function formatTime(sec) {
        if (!isFinite(sec) || sec < 0) return '0:00';
        const s = Math.floor(sec);
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const rem = s % 60;
        const pad = (n) => (n < 10 ? '0' + n : String(n));
        return h > 0 ? (h + ':' + pad(m) + ':' + pad(rem)) : (m + ':' + pad(rem));
    }

    function vibrate(ms) {
        if (config.haptics && navigator.vibrate) {
            try { navigator.vibrate(ms); } catch (e) {}
        }
    }

    // Event Wiring
    window.addEventListener('dblclick', filterDoubleClick, true);
    window.addEventListener('click', filterClicks, true);
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('pointermove', handlePointerMove, true);
    window.addEventListener('pointerup', handlePointerUp, true);
    window.addEventListener('pointercancel', handlePointerUp, true);
    window.addEventListener('touchstart', handleTouchStart, { capture: true, passive: false });
    window.addEventListener('touchmove', handleTouchMove, { capture: true, passive: false });
    window.addEventListener('touchend', handleTouchEnd, { capture: true, passive: false });
    window.addEventListener('keydown', handleKeyDown, false);
    window.addEventListener('contextmenu', (e) => {
        if (state.isLongPressing || state.isMultiTouch) e.preventDefault();
    }, true);

    // Keep video-anchored dock locked strictly to the video box on scroll/resize/fullscreen
    let posRaf = null;
    const scheduleDockPosition = () => {
        if (posRaf) return;
        posRaf = requestAnimationFrame(() => {
            posRaf = null;
            positionMiniDock();
        });
    };
    window.addEventListener('scroll', scheduleDockPosition, { passive: true, capture: true });
    window.addEventListener('resize', scheduleDockPosition, { passive: true });
    document.addEventListener('fullscreenchange', () => {
        if (state.dockVideo && config.miniDock) {
            ensureShadowUI(state.dockVideo);
            setTimeout(() => positionMiniDock(), 60);
        }
    });

    // Throttled MutationObserver for dynamic SPA video players
    let scanQueued = false;
    const mo = new MutationObserver(() => {
        if (scanQueued) return;
        scanQueued = true;
        setTimeout(() => {
            scanQueued = false;
            scanAllVideos(true);
        }, 700);
    });
    if (document.documentElement) {
        mo.observe(document.documentElement, { childList: true, subtree: true });
    }
    setTimeout(() => scanAllVideos(true), 400);
})();
