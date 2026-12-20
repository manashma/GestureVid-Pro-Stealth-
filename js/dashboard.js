// GestureVid Pro Stealth v11.0 - CoinBelieve Institutional Dashboard Controller
(function() {
    'use strict';

    const api = (typeof browser !== 'undefined') ? browser : chrome;
    let currentTheme = 'dark';

    const DEFAULTS = {
        uiTheme: 'dark',
        gesturesEnabled: true,
        seekShort: 10,
        swipeVol: true,
        audioBoost: true,
        swipeBright: true,
        horizontalAction: 'scrub',
        longPress: true,
        longPressSpeed: 2,
        pinchZoom: true,
        rotateSeek: false,
        miniDock: true,
        backgroundPlay: true,
        autoResume: true,
        haptics: true,
        mouseSwipes: false,
        siteMode: 'blacklist',
        domainList: '',
        adblockEnabled: true,
        stealthMode: 'stealth',
        redirectModalKiller: true,
        streamSurrogates: true,
        htmlStreamFilter: true,
        userOriginCss: true,
        ytStreamPruner: true,
        antiAdblockDefuser: true,
        scriptletsEnabled: true,
        clickjackKiller: true,
        videoAdSkipper: true,
        popupKiller: true,
        stripTrackers: true,
        cosmeticFiltering: true,
        showBadge: true,
        adblockWhitelist: '',
        customFilterRules: ''
    };

    const CHECKBOX_IDS = [
        'gesturesEnabled', 'swipeVol', 'audioBoost', 'swipeBright', 'longPress',
        'pinchZoom', 'rotateSeek', 'miniDock', 'backgroundPlay', 'autoResume',
        'haptics', 'mouseSwipes', 'adblockEnabled', 'redirectModalKiller', 'streamSurrogates', 'htmlStreamFilter', 'userOriginCss',
        'ytStreamPruner', 'antiAdblockDefuser', 'scriptletsEnabled', 'clickjackKiller', 'videoAdSkipper', 'popupKiller', 'stripTrackers',
        'cosmeticFiltering', 'showBadge'
    ];
    const VALUE_IDS = [
        'seekShort', 'horizontalAction', 'longPressSpeed', 'siteMode',
        'domainList', 'stealthMode', 'adblockWhitelist', 'customFilterRules'
    ];

    function applyTheme(theme) {
        currentTheme = theme === 'light' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', currentTheme);
    }

    function showToast(msg) {
        const el = document.getElementById('dashToast');
        if (!el) return;
        el.textContent = msg;
        el.classList.add('show');
        clearTimeout(el._t);
        el._t = setTimeout(() => el.classList.remove('show'), 2400);
    }

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            const p = document.getElementById(btn.dataset.tab);
            if (p) p.classList.add('active');
        });
    });

    function renderSubscriptions(listMeta) {
        const box = document.getElementById('subscriptionContainer');
        if (!box) return;
        while (box.firstChild) box.removeChild(box.firstChild);

        (listMeta || []).forEach(item => {
            const row = document.createElement('div');
            row.className = 'row';
            const text = document.createElement('div');
            text.className = 'row-text';
            const t = document.createElement('div');
            t.className = 'row-title';
            t.textContent = item.title;
            const d = document.createElement('div');
            d.className = 'row-desc';
            d.textContent = 'Group: ' + item.group;
            text.appendChild(t);
            text.appendChild(d);

            const sw = document.createElement('label');
            sw.className = 'switch';
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = Boolean(item.enabled);
            cb.dataset.listId = item.id;
            const sl = document.createElement('span');
            sl.className = 'slider';
            sw.appendChild(cb);
            sw.appendChild(sl);

            row.appendChild(text);
            row.appendChild(sw);
            box.appendChild(row);
        });
    }

    function collectSettings() {
        const out = { uiTheme: currentTheme };
        CHECKBOX_IDS.forEach(id => {
            const el = document.getElementById(id);
            if (el) out[id] = el.checked;
        });
        VALUE_IDS.forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            out[id] = (id === 'seekShort' || id === 'longPressSpeed') ? Number(el.value) : el.value.trim();
        });
        const enabledLists = [];
        document.querySelectorAll('#subscriptionContainer input[data-list-id]').forEach(cb => {
            if (cb.checked) enabledLists.push(cb.dataset.listId);
        });
        if (enabledLists.length) out.enabledLists = enabledLists;
        return out;
    }

    function restoreAll() {
        api.storage.local.get(DEFAULTS, (s) => {
            const data = s || DEFAULTS;
            applyTheme(data.uiTheme);
            CHECKBOX_IDS.forEach(id => {
                const el = document.getElementById(id);
                if (el && data[id] !== undefined) el.checked = Boolean(data[id]);
            });
            VALUE_IDS.forEach(id => {
                const el = document.getElementById(id);
                if (el && data[id] !== undefined) el.value = data[id];
            });
            const seekEl = document.getElementById('seekShort');
            if (seekEl) document.getElementById('seekVal').textContent = seekEl.value + 's';
        });

        api.runtime.sendMessage({ type: 'GV_GET_TAB_STATUS', tabId: -1, host: '' }, (res) => {
            if (res && res.subscriptions) renderSubscriptions(res.subscriptions);
        });
    }

    function wireEcosystemModal() {
        const modal = document.getElementById('ecoModal');
        const openBtn = document.getElementById('openEcoModalBtn');
        const closeBtn = document.getElementById('closeEcoModalBtn');
        if (!modal || !openBtn || !closeBtn) return;

        openBtn.addEventListener('click', () => modal.classList.add('open'));
        closeBtn.addEventListener('click', () => modal.classList.remove('open'));
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove('open');
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') modal.classList.remove('open');
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        restoreAll();
        wireEcosystemModal();

        const themeBtn = document.getElementById('themeToggleBtn');
        if (themeBtn) {
            themeBtn.addEventListener('click', () => {
                const next = currentTheme === 'dark' ? 'light' : 'dark';
                applyTheme(next);
                api.storage.local.set({ uiTheme: next }, () => {
                    showToast(next === 'light' ? 'Crisp White Theme' : 'Matte Black Theme');
                });
            });
        }

        const seekEl = document.getElementById('seekShort');
        if (seekEl) {
            seekEl.addEventListener('input', () => {
                document.getElementById('seekVal').textContent = seekEl.value + 's';
            });
        }

        document.getElementById('saveAllBtn').addEventListener('click', () => {
            api.storage.local.set(collectSettings(), () => showToast('All Settings Saved'));
        });

        document.getElementById('updateAllListsBtn').addEventListener('click', () => {
            showToast('Downloading filter lists...');
            api.storage.local.set(collectSettings(), () => {
                api.runtime.sendMessage({ type: 'GV_UPDATE_LISTS' }, (res) => {
                    showToast(res && res.ok
                        ? ('Updated ' + res.updated + ' lists (' + Number(res.ruleCount || 0).toLocaleString() + ' active rules)')
                        : 'Update failed — check connection');
                });
            });
        });

        document.getElementById('exportBtn').addEventListener('click', () => {
            api.storage.local.get(null, (all) => {
                const copy = Object.assign({}, all);
                delete copy.cachedFilterLists;
                const blob = new Blob([JSON.stringify(copy, null, 2)], { type: 'application/json' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = 'gesturevid-pro-stealth-v11.0-backup.json';
                a.click();
                showToast('Backup Exported');
            });
        });

        const fileInput = document.getElementById('importFile');
        document.getElementById('importBtn').addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const parsed = JSON.parse(String(reader.result));
                    api.storage.local.set(parsed, () => {
                        restoreAll();
                        showToast('Backup Imported');
                    });
                } catch (err) {
                    showToast('Invalid JSON file');
                }
            };
            reader.readAsText(file);
        });

        document.getElementById('resetStatsBtn').addEventListener('click', () => {
            api.runtime.sendMessage({ type: 'GV_RESET_STATS' }, () => showToast('Counters Reset'));
        });
    });
})();
