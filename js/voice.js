/* KJRSEVA AI v4.0.0 — Natural Human Voice Engine (Hindi Default) + Voice Command Router */

// ===== v3.1 NATURAL HUMAN VOICE ENGINE (DEFAULT: HINDI hi-IN) + VOICE COMMAND ROUTER =====
const VOICE_PREFS_KEY = 'kjrseva_voice_prefs';
let activeSpeechToken = 0;
let cachedVoices = [];

function getVoicePrefs() {
    const defaults = { lang: 'hi-IN', voiceName: '', rate: 0.98, pitch: 1.0 };
    try {
        const raw = localStorage.getItem(VOICE_PREFS_KEY);
        return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch (e) {
        return defaults;
    }
}

function saveVoicePrefs(patch) {
    const next = { ...getVoicePrefs(), ...patch };
    try { localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify(next)); } catch (e) {}
    return next;
}

function scoreVoiceForLang(voice, targetLang) {
    const vLang = (voice.lang || '').toLowerCase();
    const vName = (voice.name || '').toLowerCase();
    const tLow = (targetLang || 'hi-IN').toLowerCase();
    const prefix = tLow.split('-')[0];
    let score = 0;

    if (vLang === tLow) score += 100;
    else if (vLang.startsWith(prefix)) score += 70;
    else if (prefix === 'or' && vLang.startsWith('hi')) score += 45; // graceful Hindi fallback for Odia
    else if (vLang.includes('en-in')) score += 20;
    else return -1;

    // Strongly prefer realistic neural / online / Google human voices over robotic desktop voices
    if (/natural|neural|online/i.test(vName)) score += 60;
    if (/swara|madhur|neerja|prabhat|ananya|kavya|aarav/i.test(vName)) score += 50; // Top Indian natural voices
    if (/google.*(हिन्दी|hindi|india)/i.test(vName)) score += 45;
    if (/google/i.test(vName)) score += 25;
    if (/kalpana|hemant|heera|ravi/i.test(vName)) score += 15;
    if (/espeak|festival|desktop/i.test(vName)) score -= 20;
    return score;
}

function pickBestHumanVoice(lang = 'hi-IN', preferredName = '') {
    const list = cachedVoices.length ? cachedVoices : (('speechSynthesis' in window && window.speechSynthesis.getVoices) ? window.speechSynthesis.getVoices() : []);
    if (!list || !list.length) return null;
    if (preferredName) {
        const exact = list.find(v => v.name === preferredName);
        if (exact) return exact;
    }
    let best = null;
    let bestScore = -999;
    for (const v of list) {
        const s = scoreVoiceForLang(v, lang);
        if (s > bestScore) {
            bestScore = s;
            best = v;
        }
    }
    return bestScore > 0 ? best : null;
}

function populateVoiceSelects() {
    if (!('speechSynthesis' in window) || !window.speechSynthesis.getVoices) return;
    cachedVoices = window.speechSynthesis.getVoices() || [];
    const prefs = getVoicePrefs();
    const langSelIds = ['callVoiceLangSelect', 'brainVoiceLangSelect'];
    langSelIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = prefs.lang || 'hi-IN';
    });
    const rateSlider = document.getElementById('voiceRateSlider');
    const rateLabel = document.getElementById('voiceRateLabel');
    if (rateSlider) rateSlider.value = prefs.rate || 0.98;
    if (rateLabel) rateLabel.textContent = `${Number(prefs.rate || 0.98).toFixed(2)}x`;

    // Sort candidate voices by naturalness score for current language
    const ranked = cachedVoices
        .map(v => ({ v, s: scoreVoiceForLang(v, prefs.lang) }))
        .filter(x => x.s >= 0)
        .sort((a, b) => b.s - a.s);
    const finalVoices = ranked.length ? ranked.map(x => x.v) : cachedVoices;

    ['callVoiceSelect', 'brainVoiceSelect'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.innerHTML = '';
        const autoOpt = document.createElement('option');
        autoOpt.value = '';
        const best = pickBestHumanVoice(prefs.lang, '');
        autoOpt.textContent = best ? `Auto Best: ${best.name.slice(0, 26)}` : 'Auto Best Human Voice';
        el.appendChild(autoOpt);
        finalVoices.slice(0, 20).forEach(v => {
            const opt = document.createElement('option');
            opt.value = v.name;
            opt.textContent = `${v.name.slice(0, 28)} (${v.lang})`;
            el.appendChild(opt);
        });
        el.value = prefs.voiceName || '';
    });
}

function initHumanVoiceEngine() {
    populateVoiceSelects();
    if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = populateVoiceSelects;
    }
}

function onVoiceLangChange(lang) {
    saveVoicePrefs({ lang: lang || 'hi-IN', voiceName: '' });
    populateVoiceSelects();
    if (inCallMode && recognition) {
        stopCallSpeechRecognition();
        if (!isSpeaking && !isCallMuted) startCallSpeechRecognition();
    }
    const label = lang === 'hi-IN' ? 'Hindi (Default)' : lang === 'or-IN' ? 'Odia' : 'Indian English';
    showToast(`Voice set to ${label}`);
}

function onVoiceSelectChange(voiceName) {
    saveVoicePrefs({ voiceName: voiceName || '' });
    ['callVoiceSelect', 'brainVoiceSelect'].forEach(id => {
        const el = document.getElementById(id);
        if (el && el.value !== (voiceName || '')) el.value = voiceName || '';
    });
}

function onVoiceRateChange(val) {
    const rate = Math.max(0.8, Math.min(1.25, parseFloat(val) || 0.98));
    saveVoicePrefs({ rate });
    const lbl = document.getElementById('voiceRateLabel');
    if (lbl) lbl.textContent = `${rate.toFixed(2)}x`;
}

function cleanTextForHumanSpeech(raw) {
    const prefs = getVoicePrefs();
    const isHindi = (prefs.lang || 'hi-IN').startsWith('hi');
    return String(raw || '')
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/```[\s\S]*?```/g, isHindi ? 'कोड स्क्रीन पर दिखाया गया है।' : 'Code is shown on screen.')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/\|[-:\s]+\|/g, ' ')
        .replace(/[#*`_~>|[\]()]/g, ' ')
        .replace(/₹\s*/g, isHindi ? 'रुपये ' : 'rupees ')
        .replace(/%/g, isHindi ? ' प्रतिशत' : ' percent')
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function splitIntoNaturalChunks(text, maxLen = 190) {
    const sentences = String(text || '').split(/(?<=[।.!?])\s+/).filter(Boolean);
    const chunks = [];
    let buf = '';
    for (const s of sentences) {
        if ((buf + ' ' + s).trim().length <= maxLen) {
            buf = (buf + ' ' + s).trim();
        } else {
            if (buf) chunks.push(buf);
            if (s.length <= maxLen) {
                buf = s;
            } else {
                for (let i = 0; i < s.length; i += maxLen) {
                    chunks.push(s.slice(i, i + maxLen));
                }
                buf = '';
            }
        }
    }
    if (buf) chunks.push(buf);
    return chunks;
}

function cancelHumanSpeech() {
    activeSpeechToken++;
    if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
    }
}

function unlockHumanSpeech() {
    if (!('speechSynthesis' in window)) return;
    try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        if (typeof SpeechSynthesisUtterance !== 'undefined') {
            const warm = new SpeechSynthesisUtterance('');
            warm.volume = 0;
            warm.lang = getVoicePrefs().lang || 'hi-IN';
            window.speechSynthesis.speak(warm);
        }
    } catch (e) {}
}

function speakHumanText(rawText, callbacks = {}) {
    if (!('speechSynthesis' in window)) {
        callbacks.onEnd?.();
        return;
    }
    cancelHumanSpeech();
    const token = activeSpeechToken;
    const prefs = getVoicePrefs();
    const cleaned = cleanTextForHumanSpeech(rawText);
    if (!cleaned) {
        callbacks.onEnd?.();
        return;
    }
    const chunks = splitIntoNaturalChunks(cleaned, 190);
    const preferredVoice = pickBestHumanVoice(prefs.lang, prefs.voiceName);
    let idx = 0;
    let startedOnce = false;
    let chunkTimer = null;
    let watchdogTimer = null;

    const clearChunkTimers = () => {
        if (chunkTimer) { clearTimeout(chunkTimer); chunkTimer = null; }
        if (watchdogTimer) { clearTimeout(watchdogTimer); watchdogTimer = null; }
    };

    const fireStart = () => {
        if (!startedOnce && token === activeSpeechToken) {
            startedOnce = true;
            callbacks.onStart?.();
        }
    };

    const finishAll = () => {
        clearChunkTimers();
        if (token === activeSpeechToken) callbacks.onEnd?.();
    };

    const speakChunk = (chunkText, voiceToUse, isRetry) => {
        if (token !== activeSpeechToken) return;
        clearChunkTimers();
        let settled = false;
        let nativeStarted = false;
        const doneChunk = () => {
            if (settled || token !== activeSpeechToken) return;
            settled = true;
            clearChunkTimers();
            idx++;
            if (idx >= chunks.length) finishAll();
            else setTimeout(() => speakChunk(chunks[idx], preferredVoice, false), 90);
        };

        try {
            if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        } catch (e) {}

        const utter = new SpeechSynthesisUtterance(chunkText);
        utter.lang = voiceToUse?.lang || prefs.lang || 'hi-IN';
        if (voiceToUse) utter.voice = voiceToUse;
        utter.rate = prefs.rate || 0.98;
        utter.pitch = prefs.pitch || 1.0;

        utter.onstart = () => {
            if (token !== activeSpeechToken) return;
            nativeStarted = true;
            if (chunkTimer) { clearTimeout(chunkTimer); chunkTimer = null; }
            fireStart();
        };
        utter.onend = doneChunk;
        utter.onerror = () => {
            if (settled || token !== activeSpeechToken) return;
            // If a selected online/Google voice fails, auto-retry once with device default voice!
            if (voiceToUse && !isRetry) {
                settled = true;
                clearChunkTimers();
                try { window.speechSynthesis.cancel(); } catch (e) {}
                setTimeout(() => speakChunk(chunkText, null, true), 120);
                return;
            }
            doneChunk();
        };

        // Fallback if Google/Online voice silently hangs without firing onstart
        if (voiceToUse && !isRetry) {
            chunkTimer = setTimeout(() => {
                if (!settled && !nativeStarted && token === activeSpeechToken) {
                    settled = true;
                    clearChunkTimers();
                    try { window.speechSynthesis.cancel(); } catch (e) {}
                    speakChunk(chunkText, null, true);
                }
            }, 1500);
        }

        // Safety watchdog: never let missing onend deadlock the microphone forever
        watchdogTimer = setTimeout(doneChunk, Math.max(6000, chunkText.length * 145));

        try {
            window.speechSynthesis.speak(utter);
            if (!startedOnce) fireStart();
        } catch (e) {
            if (voiceToUse && !isRetry) speakChunk(chunkText, null, true);
            else doneChunk();
        }
    };

    speakChunk(chunks[0], preferredVoice, false);
}

function testHumanVoice() {
    const prefs = getVoicePrefs();
    const sample = prefs.lang === 'hi-IN'
        ? 'नमस्ते! मैं केजेआर सेवा एआई हूँ। बताइए, आज मैं आपकी क्या मदद कर सकता हूँ?'
        : prefs.lang === 'or-IN'
            ? 'ନମସ୍କାର! ମୁଁ KJR ସେବା AI। କୁହନ୍ତୁ, ଆଜି ମୁଁ ଆପଣଙ୍କୁ କିପରି ସାହାଯ୍ୟ କରିବି?'
            : 'Hello! I am KJR Seva AI. Tell me what I can do for you today!';
    speakHumanText(sample);
}

// REAL HANDS-FREE VOICE COMMAND ACTION ROUTER (English + Hindi + Hinglish!)
function tryHandleVoiceCommand(spokenText) {
    const s = String(spokenText || '').trim();
    const low = s.toLowerCase();
    if (!low) return { handled: false };

    // End call / stop listening
    if (/(end call|hang up|close call|call band|band karo call|bye jarvis|stop call)/i.test(low)) {
        if (inCallMode) endVoiceCallMode();
        return { handled: true, reply: 'ठीक है, कॉल बंद कर दिया।' };
    }
    // Mute mic
    if (/(mute mic|mute karo|chup raho|mic band)/i.test(low) && inCallMode && !isCallMuted) {
        toggleCallMute();
        return { handled: true, reply: '' };
    }
    // Open Customer Support Helpdesk Inbox
    if (/(helpdesk|support|inbox|ticket|ग्राहक सेवा|सपोर्ट)/i.test(s) && /(open|kholo|show|start|chalu|खोलो|खोल)/i.test(s)) {
        if (inCallMode) endVoiceCallMode();
        openHelpdeskModal();
        return { handled: true, reply: 'कस्टमर सपोर्ट इनबॉक्स खोल दिया।' };
    }
    // Open Odisha Scholarship Studio
    if (/(scholarship|छात्रवृत्ति|skolarship)/i.test(s) && /(open|kholo|show|start|chalu|खोलो|खोल)/i.test(s)) {
        if (inCallMode) endVoiceCallMode();
        openScholarshipModal();
        return { handled: true, reply: 'ओडिशा स्कॉलरशिप स्टूडियो खोल दिया।' };
    }
    // Open MKSY / Odisha Portal
    if (/(mksy|kalakar)/i.test(low)) {
        window.open('https://mksy.in/', '_blank', 'noopener');
        return { handled: true, reply: 'मुख्यमंत्री कलाकार सहायता योजना पोर्टल खोल दिया।' };
    }
    // Open GST Calculator
    if (/(gst calculator|calculator|कैलकुलेटर|calc open)/i.test(s) && /(open|kholo|show|chalu|खोलो|खोल)/i.test(s)) {
        if (inCallMode) endVoiceCallMode();
        openGstCalculator();
        return { handled: true, reply: 'जीएसटी कैलकुलेटर खोल दिया।' };
    }
    // Open Auto Sub-Agents Studio
    if (/(sub[\s-]*agent|auto[\s-]*agent|mission control|सब एजेंट)/i.test(s) && /(open|kholo|show|start|run|chalao|खोलो|चलाओ)/i.test(s)) {
        if (inCallMode) endVoiceCallMode();
        openSubAgentModal();
        return { handled: true, reply: 'ऑटो सब-एजेंट स्टूडियो खोल दिया।' };
    }
    // Open Camera Vision Scanner
    if (/(camera|photo khicho|scan karo|कैमरा|फोटो खींचो)/i.test(s) && /(open|kholo|start|khicho|karo|खोलो|खींचो)/i.test(s)) {
        if (inCallMode) endVoiceCallMode();
        openCameraVisionModal();
        return { handled: true, reply: 'कैमरा स्कैनर खोल दिया।' };
    }
    // Self-Check & Auto-Heal
    if (/(self\s*check|diagnostic|check defect|check app|चेक करो)/i.test(s)) {
        if (inCallMode) endVoiceCallMode();
        openBrainModal();
        const sc = runSelfCheck();
        return { handled: true, reply: `सेल्फ चेक पूरा हो गया। ${sc.healed > 0 ? sc.healed + ' समस्या ठीक की गई।' : 'सब ठीक है।'}` };
    }
    // Check for Updates
    if (/(check.*update|update check|new version|अपडेट चेक)/i.test(s)) {
        checkForAppUpdates(true);
        return { handled: true, reply: 'नया अपडेट चेक कर रहा हूँ।' };
    }
    // New Chat
    if (/(new chat|naya chat|नया चैट|start fresh)/i.test(s)) {
        startNewChat();
        return { handled: true, reply: 'नया चैट शुरू कर दिया।' };
    }
    // Switch AI Model by voice
    if (/(switch|change|use|set).*(helium|hydrogen|offline|groq|openrouter)/i.test(low)) {
        const sel = document.getElementById('modelSelector');
        if (sel) {
            if (low.includes('helium')) sel.value = 'gemini:gemini-helium';
            else if (low.includes('hydrogen')) sel.value = 'gemini:gemini-4-hydrogen';
            else if (low.includes('offline')) sel.value = 'mock:kjrseva-offline';
            else if (low.includes('groq')) sel.value = 'groq:llama-3.3-70b-versatile';
            else if (low.includes('openrouter')) sel.value = 'openrouter:openrouter/free';
            onModelSelectionChange();
            return { handled: true, reply: `मॉडल बदल दिया गया है।` };
        }
    }
    // Remember / Yaad rakho
    const memMatch = s.match(/(?:yaad rakho|remember(?:\s+that)?|याद रखो)\s+(.+)/i);
    if (memMatch && memMatch[1].trim()) {
        addMemoryFact(memMatch[1].trim());
        return { handled: true, reply: 'मैंने इसे हमेशा के लिए याद रख लिया है।' };
    }
    return { handled: false };
}
