/* KJRSEVA AI v4.0.0 — Live Auto-Update Notifier, Backup/Restore, PWA & Electron Bridge */

// ===== v3.0 LIVE AUTO-UPDATE NOTIFIER & NEW-PC BACKUP/RESTORE =====
const APP_VERSION = '4.2.1';
const UPDATE_CHECK_URL = 'https://zipbodo-wq.github.io/kjrseva-ai/version.json';
const RELEASES_URL = 'https://github.com/zipbodo-wq/kjrseva-ai/releases';
let latestAvailableUpdate = null;

function compareVersions(vA, vB) {
    const a = String(vA || '0.0.0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
    const b = String(vB || '0.0.0').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
    const len = Math.max(a.length, b.length, 3);
    for (let i = 0; i < len; i++) {
        const da = a[i] || 0;
        const db = b[i] || 0;
        if (da > db) return 1;
        if (da < db) return -1;
    }
    return 0;
}

async function checkForAppUpdates(manual = false) {
    const tag = document.getElementById('sidebarVersionTag');
    if (manual && tag) tag.textContent = 'Checking...';
    try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4500);
        let res;
        try {
            res = await fetch(`${UPDATE_CHECK_URL}?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
        } finally {
            clearTimeout(timer);
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const remoteVer = String(data.version || '').trim();
        if (!remoteVer) throw new Error('Missing version field');

        if (compareVersions(remoteVer, APP_VERSION) > 0) {
            latestAvailableUpdate = data;
            const msgEl = document.getElementById('updateBannerMsg');
            const banner = document.getElementById('updateBanner');
            if (msgEl) {
                msgEl.innerHTML = `<strong>New Version v${escapeHtml(remoteVer)} Available!</strong> <span style="color:#cbd5e1;">(You have v${escapeHtml(APP_VERSION)}) ${escapeHtml((data.notes || '').slice(0, 95))}</span>`;
            }
            if (banner) banner.classList.add('show');
            if (tag) tag.textContent = `v${remoteVer} NEW!`;
            if (manual) showToast(`New version v${remoteVer} available! Click "Update Now".`, 4000);
        } else {
            latestAvailableUpdate = null;
            if (tag) tag.textContent = `v${APP_VERSION}`;
            if (manual) showToast(`✅ You are on the latest version (v${APP_VERSION})!`);
        }
    } catch (e) {
        if (tag) tag.textContent = `v${APP_VERSION}`;
        if (manual) showToast('Update check unavailable right now (offline or version.json not yet uploaded).', 3800);
    }
}

function dismissUpdateBanner() {
    const banner = document.getElementById('updateBanner');
    if (banner) banner.classList.remove('show');
}

async function applyAppUpdate() {
    // Inside Electron Desktop .exe -> open GitHub Releases to download latest installer
    if (window.kjrDesktop && window.kjrDesktop.isElectron) {
        const targetUrl = (latestAvailableUpdate && latestAvailableUpdate.releasesUrl) || RELEASES_URL;
        window.open(targetUrl, '_blank', 'noopener');
        showToast('Opened Releases page — download the latest KJRSEVA AI .exe installer!', 4500);
        return;
    }
    // On Web / PWA -> clear old SW caches, update SW, and reload fresh!
    showToast('Updating to latest version...');
    try {
        if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map(r => r.update()));
        }
    } catch (e) {}
    const target = new URL(window.location.href);
    target.searchParams.set('v', (latestAvailableUpdate && latestAvailableUpdate.version) || Date.now());
    window.location.replace(target.toString());
}

// Export full app data backup (safe for moving to a new PC; API keys excluded by default!)
function exportAppBackup() {
    const includeKeys = !!document.getElementById('chkIncludeKeysInBackup')?.checked;
    const payload = {
        app: 'KJRSEVA AI',
        version: APP_VERSION,
        exportedAt: new Date().toISOString(),
        data: {
            kjrseva_ai_sessions: chatSessions,
            kjrseva_long_term_memory: getMemories(),
            kjrseva_brain_settings: getBrainSettings(),
            kjrseva_selected_model: localStorage.getItem('kjrseva_selected_model') || 'gemini:gemini-helium'
        }
    };
    if (includeKeys) {
        payload.keys = {
            jarvis_gemini_key: localStorage.getItem('jarvis_gemini_key') || '',
            jarvis_openrouter_key: localStorage.getItem('jarvis_openrouter_key') || '',
            jarvis_groq_key: localStorage.getItem('jarvis_groq_key') || ''
        };
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kjrseva_ai_backup_v${APP_VERSION}_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(includeKeys ? 'Backup exported (WITH API keys — keep private!).' : 'Backup exported safely (without API keys).', 3800);
}

// Restore backup safely (MERGES chats & memory — never deletes existing data!)
function importAppBackup(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
        try {
            const parsed = JSON.parse(evt.target.result);
            if (!parsed || parsed.app !== 'KJRSEVA AI' || !parsed.data) {
                throw new Error('Invalid KJRSEVA AI backup file.');
            }
            let mergedChats = 0;
            if (parsed.data.kjrseva_ai_sessions && typeof parsed.data.kjrseva_ai_sessions === 'object') {
                Object.keys(parsed.data.kjrseva_ai_sessions).forEach(id => {
                    if (!chatSessions[id]) {
                        chatSessions[id] = parsed.data.kjrseva_ai_sessions[id];
                        mergedChats++;
                    }
                });
                saveChatHistory();
            }
            let mergedMem = 0;
            if (Array.isArray(parsed.data.kjrseva_long_term_memory)) {
                const existing = getMemories();
                parsed.data.kjrseva_long_term_memory.forEach(m => {
                    if (m && !existing.includes(m)) {
                        existing.push(m);
                        mergedMem++;
                    }
                });
                setMemories(existing);
            }
            if (parsed.data.kjrseva_brain_settings) {
                localStorage.setItem(BRAIN_SETTINGS_KEY, JSON.stringify(parsed.data.kjrseva_brain_settings));
                loadBrainSettings();
            }
            if (parsed.data.kjrseva_selected_model) {
                localStorage.setItem('kjrseva_selected_model', parsed.data.kjrseva_selected_model);
                restoreSelectedModel();
            }
            if (parsed.keys && typeof parsed.keys === 'object') {
                if (parsed.keys.jarvis_gemini_key) localStorage.setItem('jarvis_gemini_key', parsed.keys.jarvis_gemini_key);
                if (parsed.keys.jarvis_openrouter_key) localStorage.setItem('jarvis_openrouter_key', parsed.keys.jarvis_openrouter_key);
                if (parsed.keys.jarvis_groq_key) localStorage.setItem('jarvis_groq_key', parsed.keys.jarvis_groq_key);
                loadSavedKeys();
            }
            renderCurrentChat();
            renderHistoryList();
            showToast(`Restored safely: +${mergedChats} chat(s), +${mergedMem} memory fact(s). Existing data preserved!`, 4500);
        } catch (err) {
            showToast('Restore failed: ' + err.message, 4200);
        }
    };
    reader.readAsText(file);
    e.target.value = '';
}

// ===== PWA INSTALL ENGINE (PC + ANDROID + iOS) & ELECTRON BRIDGE =====
let deferredInstallPrompt = null;

function initPwaAndDesktop() {
    const installBtn = document.getElementById('btnInstallPwa');
    const badge = document.getElementById('appModeBadge');

    // Detect Electron Windows Desktop App
    if (window.kjrDesktop && window.kjrDesktop.isElectron) {
        if (badge) badge.textContent = `Desktop v${APP_VERSION}`;
        if (installBtn) installBtn.style.display = 'none';
        return;
    }

    // Hide install button if already running as installed standalone PWA
    const isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    if (isStandalone && installBtn) {
        installBtn.style.display = 'none';
    }

    // Register Service Worker only on https:// or localhost (skip file://)
    const isSecureOrigin = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if ('serviceWorker' in navigator && isSecureOrigin) {
        navigator.serviceWorker.register('./sw.js').catch((err) => {
            console.warn('Service worker registration skipped:', err);
        });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        if (installBtn && !isStandalone) installBtn.style.display = 'flex';
    });

    window.addEventListener('appinstalled', () => {
        deferredInstallPrompt = null;
        if (installBtn) installBtn.style.display = 'none';
        showToast('🎉 KJRSEVA AI installed successfully!');
    });
}

async function triggerPwaInstall() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        if (choice && choice.outcome === 'accepted') {
            showToast('Installing KJRSEVA AI...');
        }
        return;
    }
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (location.protocol === 'file:') {
        showToast('Open via your GitHub Pages HTTPS link to install as an app.', 4200);
    } else if (isIOS) {
        showToast('On iPhone/iPad: tap Share (⬆️) → "Add to Home Screen".', 4800);
    } else {
        showToast('Use your browser menu (⋮) → "Install KJRSEVA AI" or "Add to Home Screen".', 4500);
    }
}

    
