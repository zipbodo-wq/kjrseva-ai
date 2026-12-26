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

function getLiveVoices() {
    if ('speechSynthesis' in window && window.speechSynthesis.getVoices) {
        const fresh = window.speechSynthesis.getVoices();
        if (fresh && fresh.length) cachedVoices = fresh;
    }
    return cachedVoices || [];
}

function hasVoiceForLang(lang = 'hi-IN') {
    const prefix = String(lang || 'hi-IN').toLowerCase().split('-')[0];
    return getLiveVoices().some(v => (v.lang || '').toLowerCase().startsWith(prefix));
}

function pickFallbackEnglishVoice() {
    const list = getLiveVoices();
    if (!list.length) return null;
    return list.find(v => /en-in/i.test(v.lang || ''))
        || list.find(v => /en-us/i.test(v.lang || '') && /zira|david|mark|aria|jenny|natural|google/i.test(v.name || ''))
        || list.find(v => /^en/i.test(v.lang || ''))
        || list[0];
}

// Convert Devanagari (Hindi) script to readable Roman Hinglish so Windows English-only TTS (David/Zira/Mark) speaks aloud cleanly!
function devanagariToRoman(input) {
    const s = String(input || '');
    if (!/[\u0900-\u097F]/.test(s)) return s;
    const vowels = {
        'अ':'a','आ':'aa','इ':'i','ई':'ee','उ':'u','ऊ':'oo','ऋ':'ri','ए':'e','ऐ':'ai','ओ':'o','औ':'au',
        'ऑ':'o','ऍ':'e','अं':'an','अः':'ah'
    };
    const matras = {
        'ा':'aa','ि':'i','ी':'ee','ु':'u','ू':'oo','ृ':'ri','े':'e','ै':'ai','ो':'o','ौ':'au','ॉ':'o','ॅ':'e'
    };
    const cons = {
        'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'ng',
        'च':'ch','छ':'chh','ज':'j','झ':'jh','ञ':'ny',
        'ट':'t','ठ':'th','ड':'d','ढ':'dh','ण':'n',
        'त':'t','थ':'th','द':'d','ध':'dh','न':'n',
        'प':'p','फ':'ph','ब':'b','भ':'bh','म':'m',
        'य':'y','र':'r','ल':'l','ळ':'l','व':'v',
        'श':'sh','ष':'sh','स':'s','ह':'h',
        'क़':'q','ख़':'kh','ग़':'gh','ज़':'z','ड़':'r','ढ़':'rh','फ़':'f','य़':'y'
    };
    const digits = {'०':'0','१':'1','२':'2','३':'3','४':'4','५':'5','६':'6','७':'7','८':'8','९':'9'};
    const words = {
        'नमस्ते':'namaste','मैं':'main','हूँ':'hoon','हूं':'hoon','है':'hai','हैं':'hain',
        'क्या':'kya','आपकी':'aapki','आपका':'aapka','आपके':'aapke','आप':'aap',
        'आज':'aaj','मदद':'madad','कर':'kar','सकता':'sakta','सकती':'sakti','बताइए':'bataiye',
        'ठीक':'theek','कॉल':'call','बंद':'band','दिया':'diya','गया':'gaya','खोल':'khol',
        'दिए':'diye','रुपये':'rupaye','प्रतिशत':'pratishat','कोड':'code','स्क्रीन':'screen',
        'पर':'par','दिखाया':'dikhaya','सेवा':'seva','केजेआर':'KJR','एआई':'AI',
        'धन्यवाद':'dhanyabad','कृपया':'kripya','नया':'naya','चैट':'chat','शुरू':'shuru',
        'सब':'sab','चेक':'check','पूरा':'poora','हो':'ho','याद':'yaad','रख':'rakh','लिया':'liya',
        'अधिक':'adhik','नहीं':'nahi','सुन':'sun','रहा':'raha','बोलिए':'boliye','मेरा':'mera',
        'यह':'yeh','वह':'woh','और':'aur','से':'se','में':'mein','के':'ke','का':'ka','की':'ki'
    };
    return s.split(/(\s+)/).map(tok => {
        if (!tok || !/[\u0900-\u097F]/.test(tok)) return tok;
        const cleanTok = tok.replace(/[।॥,?!.:;]+$/g, '');
        const trail = tok.slice(cleanTok.length).replace(/[।॥]/g, '.');
        if (words[cleanTok]) return words[cleanTok] + trail;
        let out = '';
        for (let i = 0; i < cleanTok.length; i++) {
            const ch = cleanTok[i];
            const next = cleanTok[i + 1] || '';
            if (digits[ch]) { out += digits[ch]; continue; }
            if (vowels[ch]) { out += vowels[ch]; continue; }
            if (ch === 'ं' || ch === 'ँ') { out += 'n'; continue; }
            if (ch === 'ः') { out += 'h'; continue; }
            if (ch === '़') continue;
            if (ch === '।') { out += '.'; continue; }
            if (cons[ch]) {
                let cVal = cons[ch];
                if (next === '़') {
                    const combo = cons[ch + '़'];
                    if (combo) { cVal = combo; i++; }
                }
                const after = cleanTok[i + 1] || '';
                if (after === '्') {
                    out += cVal;
                    i++;
                } else if (matras[after]) {
                    out += cVal + matras[after];
                    i++;
                } else {
                    const isEnd = i === cleanTok.length - 1 || !/[\u0900-\u097F]/.test(after);
                    out += isEnd ? cVal : cVal + 'a';
                }
                continue;
            }
            if (matras[ch]) { out += matras[ch]; continue; }
            if (ch !== '्') out += ch;
        }
        return out + trail;
    }).join('');
}

function pickBestHumanVoice(lang = 'hi-IN', preferredName = '') {
    const list = getLiveVoices();
    if (!list.length) return null;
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

function updateVoiceDiagBanner() {
    const el = document.getElementById('voiceDiagStatus');
    if (!el) return;
    if (!('speechSynthesis' in window)) {
        el.innerHTML = '<span style="color:#fda4af;">⚠️ Speech audio is not supported in this browser.</span>';
        return;
    }
    const prefs = getVoicePrefs();
    const list = getLiveVoices();
    const native = pickBestHumanVoice(prefs.lang, prefs.voiceName);
    const prefix = (prefs.lang || 'hi-IN').split('-')[0];
    const isExactLang = native && (native.lang || '').toLowerCase().startsWith(prefix);
    if (isExactLang) {
        el.innerHTML = `<span style="color:#6ee7b7;">✅ Active voice: <strong>${escapeHtml(native.name)}</strong> (${escapeHtml(native.lang)})</span>`;
    } else if (list.length > 0) {
        const fb = pickFallbackEnglishVoice();
        el.innerHTML = `<span style="color:#fde68a;">⚠️ No ${escapeHtml(prefs.lang)} voice installed on this PC (${list.length} English voice(s) found). Speaking via <strong>${escapeHtml(fb?.name || 'Default')}</strong> in Roman Hinglish. <em>Tip: Microsoft Edge includes free Hindi neural voice (Swara)!</em></span>`;
    } else {
        el.innerHTML = '<span style="color:#fda4af;">⚠️ Browser reported 0 voices yet. Click <strong>Test Voice</strong> or check Windows Sound/Output device.</span>';
    }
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
        const best = pickBestHumanVoice(prefs.lang, '') || pickFallbackEnglishVoice();
        autoOpt.textContent = best ? `Auto: ${best.name.slice(0, 26)}` : 'Auto Best Voice';
        el.appendChild(autoOpt);
        finalVoices.slice(0, 20).forEach(v => {
            const opt = document.createElement('option');
            opt.value = v.name;
            opt.textContent = `${v.name.slice(0, 28)} (${v.lang})`;
            el.appendChild(opt);
        });
        el.value = prefs.voiceName || '';
    });
    updateVoiceDiagBanner();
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
    const targetPrefix = (prefs.lang || 'hi-IN').toLowerCase().split('-')[0];
    const matchedVoice = pickBestHumanVoice(prefs.lang, prefs.voiceName);
    const isMatchedNativeLang = matchedVoice && (matchedVoice.lang || '').toLowerCase().startsWith(targetPrefix);
    // If PC has NO Hindi/Odia voice installed (common on Windows Chrome with David/Zira only!),
    // pick the best English voice and auto-transliterate Devanagari -> Hinglish so it ACTUALLY SPEAKS!
    const fallbackVoice = pickFallbackEnglishVoice();
    const primaryVoice = isMatchedNativeLang ? matchedVoice : (targetPrefix === 'en' ? (matchedVoice || fallbackVoice) : null);
    const initialVoice = primaryVoice || fallbackVoice;
    const chunks = splitIntoNaturalChunks(cleaned, 190);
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
            else setTimeout(() => speakChunk(chunks[idx], initialVoice, false), 90);
        };

        try {
            if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        } catch (e) {}

        const spokenBody = (!isRetry && voiceToUse && (voiceToUse.lang || '').toLowerCase().startsWith('hi'))
            ? chunkText
            : ((voiceToUse && !/^(hi|or|bn)/i.test(voiceToUse.lang || '')) || (!voiceToUse && !hasVoiceForLang(prefs.lang)))
                ? devanagariToRoman(chunkText)
                : chunkText;

        const utter = new SpeechSynthesisUtterance(spokenBody);
        utter.lang = voiceToUse?.lang || fallbackVoice?.lang || 'en-US';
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
            // Retry once with English fallback / device default voice + Hinglish text!
            if (!isRetry) {
                settled = true;
                clearChunkTimers();
                try { window.speechSynthesis.cancel(); } catch (e) {}
                const retryVoice = (voiceToUse && voiceToUse !== fallbackVoice) ? fallbackVoice : null;
                setTimeout(() => speakChunk(chunkText, retryVoice, true), 120);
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
                    const retryVoice = (voiceToUse !== fallbackVoice) ? fallbackVoice : null;
                    speakChunk(chunkText, retryVoice, true);
                }
            }, 1500);
        }

        // Safety watchdog: never let missing onend deadlock the microphone forever
        watchdogTimer = setTimeout(doneChunk, Math.max(6000, spokenBody.length * 145));

        try {
            window.speechSynthesis.speak(utter);
            if (!startedOnce) fireStart();
        } catch (e) {
            if (!isRetry) speakChunk(chunkText, null, true);
            else doneChunk();
        }
    };

    speakChunk(chunks[0], initialVoice, false);
}

function testHumanVoice() {
    unlockHumanSpeech();
    populateVoiceSelects();
    const prefs = getVoicePrefs();
    const hasNative = hasVoiceForLang(prefs.lang);
    const sample = prefs.lang === 'hi-IN'
        ? (hasNative
            ? 'नमस्ते! मैं केजेआर सेवा एआई हूँ। बताइए, आज मैं आपकी क्या मदद कर सकता हूँ?'
            : 'Namaste! Main KJR Seva AI hoon. Bataiye, aaj main aapki kya madad kar sakta hoon?')
        : prefs.lang === 'or-IN'
            ? (hasNative
                ? 'ନମସ୍କାର! ମୁଁ KJR ସେବା AI। କୁହନ୍ତୁ, ଆଜି ମୁଁ ଆପଣଙ୍କୁ କିପରି ସାହାଯ୍ୟ କରିବି?'
                : 'Namaskar! Mu KJR Seva AI. Kuhantu, aji mu apananku kipari sahajya karibi?')
            : 'Hello! I am KJR Seva AI. Tell me what I can do for you today!';
    const chosen = hasNative ? pickBestHumanVoice(prefs.lang, prefs.voiceName) : pickFallbackEnglishVoice();
    showToast(chosen ? `Speaking via: ${chosen.name} (${chosen.lang})${hasNative ? '' : ' [Hinglish]'}` : 'No system voice found — check Windows Sound settings!', 4200);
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
    // Part 2 Scholarship Desktop Helper: Close helper browser
    if (/(portal|helper|browser).*(band|close|बंद)/i.test(s)) {
        if (window.kjrDesktop && window.kjrDesktop.scholarship) {
            schHelperCloseBrowser();
            return { handled: true, reply: 'Scholarship helper browser band kar diya.' };
        }
        return { handled: true, reply: 'Browser helper sirf Windows Desktop EXE mein chalta hai.' };
    }
    // Part 2 Scholarship Desktop Helper: Fill verified visible fields
    if (/(form\s*fill|fill\s*(?:the\s*)?form|form\s*bharo|fill\s*scholarship|auto\s*fill|फॉर्म\s*भरो|फॉर्म\s*फिल)/i.test(s)) {
        if (inCallMode) endVoiceCallMode();
        openScholarshipModal();
        switchScholarshipTab('sheet');
        if (window.kjrDesktop && window.kjrDesktop.scholarship) {
            schHelperFillForm();
            return { handled: true, reply: 'Verified fields fill kar raha hoon. OTP, CAPTCHA aur Final Submit aap khud check karke karein.' };
        }
        return { handled: true, reply: 'Browser security ki wajah se website version auto-fill nahi kar sakta. Copy Sheet khol diya hai. Auto-fill ke liye KJRSEVA AI Windows EXE app use karein.' };
    }
    // Part 2 Scholarship Desktop Helper: Open visible portal (user handles Login/OTP/CAPTCHA)
    if (/(scholarship\s*portal|portal\s*kholo|open\s*portal|पोर्टल\s*खोलो|पोर्टल\s*खोल)/i.test(s)) {
        if (inCallMode) endVoiceCallMode();
        openScholarshipModal();
        switchScholarshipTab('sheet');
        schHelperOpenPortal();
        if (window.kjrDesktop && window.kjrDesktop.scholarship) {
            return { handled: true, reply: 'Scholarship portal khol raha hoon. Login, OTP aur CAPTCHA aap khud enter karein, phir bolein Form fill karo.' };
        }
        return { handled: true, reply: 'Scholarship portal naye tab mein khol diya hai. Auto-fill ke liye KJRSEVA AI Windows EXE app use karein.' };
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
