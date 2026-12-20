// GestureVid Pro Stealth v11.0 - CoinBelieve Institutional Popup Controller
(function() {
    'use strict';

    const api = (typeof browser !== 'undefined') ? browser : chrome;
    let activeTabId = -1;
    let activeHost = '';
    let activeHardExcluded = false;
    let currentTheme = 'dark';

    const FIELDS = [
        'stealthMode', 'redirectModalKiller', 'antiAdblockDefuser', 'ytStreamPruner', 'clickjackKiller',
        'gesturesEnabled', 'seekShort', 'horizontalAction', 'audioBoost',
        'miniDock', 'backgroundPlay', 'pinchZoom'
    ];

    function applyTheme(theme) {
        currentTheme = theme === 'light' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', currentTheme);
    }

    function showToast(msg) {
        const t = document.getElementById('toastMsg');
        if (!t) return;
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(t._timer);
        t._timer = setTimeout(() => t.classList.remove('show'), 2200);
    }

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            const panel = document.getElementById(btn.dataset.tab);
            if (panel) panel.classList.add('active');
        });
    });

    function saveField(key, val) {
        const patch = {};
        patch[key] = val;
        api.storage.local.set(patch, () => showToast('Settings Updated'));
    }

    function bindInputs() {
        FIELDS.forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('change', () => {
                const val = el.type === 'checkbox' ? el.checked : (el.type === 'range' ? Number(el.value) : el.value);
                saveField(id, val);
            });
            if (id === 'seekShort') {
                el.addEventListener('input', () => {
                    document.getElementById('seekVal').textContent = el.value + 's';
                });
            }
        });
    }

    function renderTabStatus(status) {
        if (!status) return;
        const hero = document.getElementById('shieldHero');
        const btn = document.getElementById('sitePowerBtn');
        const title = document.getElementById('shieldStatusTitle');
        const sub = document.getElementById('shieldStatusSub');

        activeHardExcluded = Boolean(status.hardExcluded);
        if (status.hardExcluded) {
            hero.classList.add('paused');
            btn.classList.add('off');
            title.textContent = 'Disabled on CoinBelieve';
            sub.textContent = 'All adblock & gesture tools disabled on coinbelieve.com';
        } else if (status.whitelisted) {
            hero.classList.add('paused');
            btn.classList.add('off');
            title.textContent = 'Paused on This Site';
            sub.textContent = activeHost || 'Current site is whitelisted';
        } else {
            hero.classList.remove('paused');
            btn.classList.remove('off');
            title.textContent = 'Stealth Shield Active';
            sub.textContent = status.isUpdatingLists
                ? 'Syncing filter lists in background...'
                : 'Institutional 200 OK Stealth + Bait-Safe Guard';
        }

        const tabStat = status.tabStat || { blocked: 0, spoofed: 0, videoAds: 0, popups: 0, logs: [] };
        document.getElementById('statTabBlocked').textContent = String(tabStat.blocked + tabStat.videoAds + tabStat.popups);
        document.getElementById('statTabSpoofed').textContent = String(tabStat.spoofed);
        const life = status.lifetimeStats || { totalBlocked: 0, totalVideoAds: 0, totalPopups: 0 };
        document.getElementById('statLifetime').textContent = String(life.totalBlocked + life.totalVideoAds + life.totalPopups);
        document.getElementById('ruleCountBadge').textContent = Number(status.ruleCount || 0).toLocaleString();

        const logBox = document.getElementById('recentLogs');
        while (logBox.firstChild) logBox.removeChild(logBox.firstChild);

        const logs = tabStat.logs || [];
        if (!logs.length) {
            const empty = document.createElement('div');
            empty.className = 'row-desc';
            empty.textContent = 'No intercepted requests on this tab yet.';
            logBox.appendChild(empty);
        } else {
            logs.slice(0, 15).forEach(entry => {
                const row = document.createElement('div');
                row.className = 'log-item';
                const left = document.createElement('span');
                left.textContent = entry.host || entry.label;
                left.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                const pill = document.createElement('span');
                pill.className = 'pill ' + (entry.mode === 'stealth' ? 'pill-stealth' : 'pill-block');
                pill.textContent = entry.label || entry.mode;
                row.appendChild(left);
                row.appendChild(pill);
                logBox.appendChild(row);
            });
        }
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

    function init() {
        bindInputs();
        wireEcosystemModal();

        const DEFAULTS = {
            uiTheme: 'dark',
            stealthMode: 'stealth',
            redirectModalKiller: true,
            antiAdblockDefuser: true,
            ytStreamPruner: true,
            clickjackKiller: true,
            gesturesEnabled: true,
            seekShort: 10,
            horizontalAction: 'scrub',
            audioBoost: true,
            miniDock: true,
            backgroundPlay: true,
            pinchZoom: true
        };

        api.storage.local.get(DEFAULTS, (stored) => {
            const s = stored || DEFAULTS;
            applyTheme(s.uiTheme);
            FIELDS.forEach(id => {
                const el = document.getElementById(id);
                if (!el || s[id] === undefined) return;
                if (el.type === 'checkbox') el.checked = Boolean(s[id]);
                else el.value = s[id];
            });
            const seekEl = document.getElementById('seekShort');
            if (seekEl) document.getElementById('seekVal').textContent = seekEl.value + 's';
        });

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

        api.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            const tab = Array.isArray(tabs) && tabs[0];
            if (!tab) return;
            activeTabId = tab.id;
            try { activeHost = new URL(tab.url || '').hostname.toLowerCase(); } catch (e) { activeHost = ''; }
            document.getElementById('currentHost').textContent = activeHost || 'Browser Internal Page';
            api.runtime.sendMessage({ type: 'GV_GET_TAB_STATUS', tabId: activeTabId, host: activeHost }, renderTabStatus);
        });

        document.getElementById('sitePowerBtn').addEventListener('click', () => {
            if (!activeHost) return;
            if (activeHardExcluded) {
                showToast('Always disabled on coinbelieve.com');
                return;
            }
            api.runtime.sendMessage({ type: 'GV_TOGGLE_SITE_WHITELIST', host: activeHost, tabId: activeTabId }, (res) => {
                if (res && res.ok) {
                    showToast(res.hardExcluded ? 'Always disabled on coinbelieve.com' : (res.whitelisted ? 'Whitelisted ' + activeHost : 'Shield Enabled'));
                    api.runtime.sendMessage({ type: 'GV_GET_TAB_STATUS', tabId: activeTabId, host: activeHost }, renderTabStatus);
                }
            });
        });

        document.getElementById('zapperBtn').addEventListener('click', () => {
            if (activeTabId < 0) return;
            if (activeHardExcluded) {
                showToast('Disabled on coinbelieve.com');
                return;
            }
            api.tabs.sendMessage(activeTabId, { type: 'GV_START_ZAPPER' }, () => window.close());
        });

        document.getElementById('syncListsBtn').addEventListener('click', () => {
            showToast('Syncing filter lists...');
            api.runtime.sendMessage({ type: 'GV_UPDATE_LISTS' }, (res) => {
                if (res && res.ok) {
                    showToast('Synced ' + (res.updated || 0) + ' lists (' + Number(res.ruleCount || 0).toLocaleString() + ' rules)');
                    api.runtime.sendMessage({ type: 'GV_GET_TAB_STATUS', tabId: activeTabId, host: activeHost }, renderTabStatus);
                } else {
                    showToast('Offline or sync failed');
                }
            });
        });

        document.getElementById('openDashboardBtn').addEventListener('click', () => api.runtime.openOptionsPage());
    }

    document.addEventListener('DOMContentLoaded', init);
})();
