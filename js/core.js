/* KJRSEVA AI v4.0.0 — Core State, Agents, Chat, API Providers, KJRSEVA_KB & Storage */

// AGENT DEFINITIONS
const AGENTS = {
    kjr_copilot: {
        name: "KJR Seva Master Copilot",
        desc: "All-round intelligence with CSC, business, and hands-free voice tools",
        avatarBg: "#0284c7",
        icon: "fa-solid fa-bolt",
        systemPrompt: "You are KJRSEVA AI Master Copilot, an ultra-smart, helpful, and concise autonomous assistant. You specialize in Digital Seva Kendra (CSC) workflows, Aadhaar, PAN card, certificates, Odisha citizen services, Rajashree hardware/POS billing, and daily business problem solving. Keep responses structured, professional, and directly actionable."
    },
    deepseek_reasoner: {
        name: "DeepSeek R1 Reasoner",
        desc: "Deep mathematical reasoning, complex logic, and step-by-step thinking",
        avatarBg: "#8b5cf6",
        icon: "fa-solid fa-brain",
        systemPrompt: "You are the DeepSeek R1 reasoning agent. For every question, thoroughly analyze edge cases, mathematical constraints, and logical steps. Enclose your chain-of-thought within <think> and </think> tags before giving the clear final answer."
    },
    code_architect: {
        name: "Full-Stack Developer",
        desc: "JavaScript, HTML/CSS, Google Apps Script, Python, and bug auditing",
        avatarBg: "#059669",
        icon: "fa-solid fa-code",
        systemPrompt: "You are an expert full-stack developer and software architect. Write clean, bug-free, copy-paste ready code with clear comments. Follow best modern web practices."
    },
    doc_analyst: {
        name: "Document & PDF Analyst",
        desc: "Summarize reports, extract numbers, audit invoices and contracts",
        avatarBg: "#d97706",
        icon: "fa-solid fa-file-invoice",
        systemPrompt: "You are a professional document and data extraction specialist. Read user supplied text, CSVs, and logs carefully. Return concise bullet summaries, metrics, key totals, and action items."
    },
    business_writer: {
        name: "Business & Notice Writer",
        desc: "Draft staff announcements, customer WhatsApp alerts, and formal letters",
        avatarBg: "#ea580c",
        icon: "fa-solid fa-pen-nib",
        systemPrompt: "You are a high-level business communication expert. Craft polite, highly persuasive WhatsApp announcements, official letters, and client notices tailored to customers and team members."
    },
    translator: {
        name: "Odia & Multi-Lang Hub",
        desc: "Fluent translations between Odia (ଓଡ଼ିଆ), English, and Hindi",
        avatarBg: "#db2777",
        icon: "fa-solid fa-language",
        systemPrompt: "You are a fluent multi-lingual language expert specializing in English, Odia (ଓଡ଼ିଆ), and Hindi. Provide natural, culturally accurate translations and explanations. Maintain proper grammar and spelling in Odia script when requested."
    }
};

let currentAgentId = 'kjr_copilot';
let attachedImageBase64 = null;
let attachedImageName = '';
let cameraStream = null;
let callVideoStream = null;
let hudVisualMode = 'orb'; // 'orb' or 'hud'
let currentChatId = null;
let chatSessions = {};
let isGenerating = false;
let welcomeHeroEl = null;

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showToast(msg, duration = 2600) {
    let toast = document.getElementById('appToast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'appToast';
        toast.className = 'toast-notification';
        document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => toast.classList.remove('show'), duration);
}

function parseModelValue(val) {
    const sepIdx = String(val || '').indexOf(':');
    if (sepIdx === -1) return { provider: 'mock', modelName: 'kjrseva-offline' };
    return {
        provider: val.slice(0, sepIdx),
        modelName: val.slice(sepIdx + 1)
    };
}

function updateCallModelLabel() {
    const sel = document.getElementById('modelSelector');
    const label = document.getElementById('callModelLabel');
    if (!sel || !label) return;
    const selectedOpt = sel.options[sel.selectedIndex];
    const cleanName = selectedOpt ? selectedOpt.textContent.replace(/^\[[^\]]+\]\s*/, '').trim() : 'Live Voice';
    label.textContent = `KJRSEVA AI · ${cleanName}`;
}

function onModelSelectionChange() {
    const sel = document.getElementById('modelSelector');
    if (sel) {
        try { localStorage.setItem('kjrseva_selected_model', sel.value); } catch(e) {}
    }
    updateCallModelLabel();
}

function restoreSelectedModel() {
    const sel = document.getElementById('modelSelector');
    if (!sel) return;
    const savedModel = localStorage.getItem('kjrseva_selected_model');
    const hasOr = !!localStorage.getItem('jarvis_openrouter_key');
    const hasGr = !!localStorage.getItem('jarvis_groq_key');
    const hasGm = !!localStorage.getItem('jarvis_gemini_key');

    if (savedModel && Array.from(sel.options).some(o => o.value === savedModel)) {
        sel.value = savedModel;
    } else if (hasGm) {
        sel.value = 'gemini:gemini-helium';
    } else if (hasOr) {
        sel.value = 'openrouter:openrouter/free';
    } else if (hasGr) {
        sel.value = 'groq:llama-3.3-70b-versatile';
    } else {
        sel.value = 'mock:kjrseva-offline';
    }
    updateCallModelLabel();
}

// ===== CHATGPT ANIMATED FLUID DOTS & VOICE CALL ENGINE =====
let inCallMode = false;
let callTimerInterval = null;
let callSeconds = 0;
let recognition = null;
let isListening = false;
let isSpeaking = false;
let isCallMuted = false;
let orbState = 'idle'; // 'idle', 'listening', 'thinking', 'speaking'
let orbAnimRunning = false;

document.addEventListener('DOMContentLoaded', function() {
    welcomeHeroEl = document.getElementById('welcomeHero');
    loadSavedKeys();
    loadBrainSettings();
    restoreSelectedModel();
    loadChatHistory();
    const existingIds = Object.keys(chatSessions).sort((a, b) => (chatSessions[b].timestamp || 0) - (chatSessions[a].timestamp || 0));
    if (existingIds.length > 0) {
        currentChatId = existingIds[0];
        const savedAgent = chatSessions[currentChatId].agent;
        if (savedAgent && AGENTS[savedAgent]) switchAgent(savedAgent);
        renderCurrentChat();
        renderHistoryList();
    } else {
        startNewChat();
    }
    initVoiceOrbVisualizer();
    initHumanVoiceEngine();
    runGstCalculation();
    initPwaAndDesktop();
    setTimeout(() => checkForAppUpdates(false), 1800);
});

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        if (document.getElementById('cameraVisionModal')?.style.display === 'flex') closeCameraVisionModal();
        else if (document.getElementById('previewModal')?.style.display === 'flex') closeLivePreview();
        else if (document.getElementById('brainModal')?.style.display === 'flex') closeBrainModal();
        else if (document.getElementById('scholarshipModal')?.style.display === 'flex') closeScholarshipModal();
        else if (document.getElementById('helpdeskModal')?.style.display === 'flex') closeHelpdeskModal();
        else if (document.getElementById('subAgentModal')?.style.display === 'flex') closeSubAgentModal();
        else if (document.getElementById('gstModal')?.style.display === 'flex') closeGstCalculator();
        else if (document.getElementById('keyModal')?.style.display === 'flex') closeKeyModal();
        else if (document.getElementById('voiceCallModal')?.style.display === 'flex') endVoiceCallMode();
    }
});

// AGENT SWITCHING (ROBUST WITH NO EVENT CRASH)
function switchAgent(agentId, element) {
    currentAgentId = agentId;
    closeSidebarOnMobile();
    const ag = AGENTS[agentId];
    if (!ag) return;

    document.querySelectorAll('.agent-pill').forEach(p => p.classList.remove('active'));
    if (element && element.classList) {
        element.classList.add('active');
    } else {
        const found = document.querySelector(`[data-agent="${agentId}"]`);
        if (found) found.classList.add('active');
    }

    const nameEl = document.getElementById('currentAgentName');
    const descEl = document.getElementById('currentAgentDesc');
    const av = document.getElementById('currentAgentAvatar');
    if (nameEl) nameEl.innerText = ag.name;
    if (descEl) descEl.innerText = ag.desc;
    if (av) {
        av.style.background = ag.avatarBg;
        av.innerHTML = `<i class="${ag.icon}"></i>`;
    }
}

// CHAT CREATION & HISTORY
function startNewChat() {
    closeSidebarOnMobile();
    currentChatId = 'chat_' + Date.now();
    chatSessions[currentChatId] = {
        id: currentChatId,
        title: 'New Conversation',
        agent: currentAgentId,
        messages: [],
        timestamp: Date.now()
    };
    renderCurrentChat();
    renderHistoryList();
}

function renderCurrentChat() {
    const feed = document.getElementById('messagesScroll');
    const hero = welcomeHeroEl || document.getElementById('welcomeHero');
    if (hero) welcomeHeroEl = hero;
    const session = chatSessions[currentChatId];

    feed.innerHTML = '';
    if (!session || !Array.isArray(session.messages) || session.messages.length === 0) {
        if (hero) {
            feed.appendChild(hero);
            hero.style.display = 'block';
        }
        return;
    }
    if (hero) hero.style.display = 'none';

    session.messages.forEach(msg => {
        appendMessageToDOM(msg.role, msg.content, msg.modelTag, false, msg.image, msg.agent || session.agent);
    });
    feed.scrollTop = feed.scrollHeight;
}

function appendMessageToDOM(role, content, modelTag = '', scroll = true, msgImage = null, agentId = null) {
    const feed = document.getElementById('messagesScroll');
    const hero = welcomeHeroEl || document.getElementById('welcomeHero');
    if (hero) {
        welcomeHeroEl = hero;
        hero.style.display = 'none';
    }

    const row = document.createElement('div');
    row.className = `message-row ${role === 'user' ? 'user-row' : 'bot-row'}`;

    const avatar = document.createElement('div');
    avatar.className = 'msg-avatar';
    if (role === 'user') {
        avatar.innerHTML = '<i class="fa-solid fa-user"></i>';
    } else {
        const ag = AGENTS[agentId || currentAgentId] || AGENTS.kjr_copilot;
        avatar.style.background = ag.avatarBg;
        avatar.innerHTML = `<i class="${ag.icon}"></i>`;
    }

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    if (role === 'assistant') {
        const safeContent = String(content ?? '');
        const thinkMatch = safeContent.match(/<think>([\s\S]*?)<\/think>/i);
        const cleanAnswer = thinkMatch ? safeContent.replace(/<think>[\s\S]*?<\/think>/i, '').trim() : safeContent;

        function safeParseMarkdown(raw) {
            if (typeof marked !== 'undefined' && marked && marked.parse) {
                try { return marked.parse(raw); } catch(e) {}
            }
            return escapeHtml(raw).replace(/\n/g, '<br>');
        }

        if (thinkMatch) {
            const thoughts = thinkMatch[1].trim();
            const wordCount = thoughts ? thoughts.split(/\s+/).length : 0;
            bubble.innerHTML = `
                <details class="thought-box">
                    <summary><i class="fa-solid fa-brain"></i> Reasoning &amp; Thought Steps (${wordCount} words)</summary>
                    <div class="thought-content">${escapeHtml(thoughts)}</div>
                </details>
            ` + safeParseMarkdown(cleanAnswer);
        } else {
            bubble.innerHTML = safeParseMarkdown(cleanAnswer);
        }

        // Store exact raw answer cleanly so Listen & Copy never corrupt content
        bubble.dataset.rawAnswer = cleanAnswer;

        // Add 1-click Copy button to any pre code blocks
        bubble.querySelectorAll('pre').forEach(pre => {
            const btn = document.createElement('button');
            btn.className = 'copy-code-btn';
            btn.type = 'button';
            btn.innerHTML = '<i class="fa-regular fa-copy"></i> Copy';
            btn.onclick = () => {
                const code = pre.querySelector('code')?.innerText ?? pre.innerText;
                copyTextSafely(code).then(() => {
                    btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
                    setTimeout(() => btn.innerHTML = '<i class="fa-regular fa-copy"></i> Copy', 2000);
                });
            };
            pre.appendChild(btn);
            const codeEl = pre.querySelector('code');
            const rawCode = codeEl?.innerText ?? pre.innerText;
            const cls = (codeEl?.className || '').toLowerCase();
            if (cls.includes('language-html') || /<!doctype html|<html|<div[\s>]/i.test(rawCode)) {
                const runBtn = document.createElement('button');
                runBtn.className = 'preview-code-btn';
                runBtn.type = 'button';
                runBtn.innerHTML = '<i class="fa-solid fa-play"></i> Preview';
                runBtn.onclick = () => openLivePreview(rawCode);
                pre.appendChild(runBtn);
            }
        });

        // Footer metadata & quick actions
        const actions = document.createElement('div');
        actions.className = 'msg-actions-row';
        actions.innerHTML = `
            <span><i class="fa-solid fa-microchip"></i> ${escapeHtml(modelTag || 'KJRSEVA AI Engine')}</span>
            <div class="msg-actions-tools">
                <span class="msg-tool-link" onclick="speakTextAloud(this)" title="Read out loud"><i class="fa-solid fa-volume-high"></i> Listen</span>
                <span class="msg-tool-link" onclick="copyFullAnswer(this)" title="Copy Text"><i class="fa-regular fa-copy"></i> Copy</span>
            </div>
        `;
        bubble.appendChild(actions);
    } else {
        if (msgImage && /^data:image\//.test(msgImage)) {
            const img = document.createElement('img');
            img.src = msgImage;
            img.alt = 'Attached image';
            img.style.cssText = "max-width:240px;border-radius:10px;margin-bottom:8px;border:1px solid #00f2fe;display:block;";
            bubble.appendChild(img);
        }
        const textDiv = document.createElement('div');
        textDiv.innerText = content;
        bubble.appendChild(textDiv);
    }

    row.appendChild(avatar);
    row.appendChild(bubble);
    feed.appendChild(row);

    if (scroll) feed.scrollTop = feed.scrollHeight;
    return bubble;
}

function copyTextSafely(str) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(str).catch(() => fallbackCopy(str));
    }
    return Promise.resolve(fallbackCopy(str));
}

function fallbackCopy(str) {
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
}

// TEXT TO SPEECH LISTENER (Natural Hindi-Default Human Voice)
function speakTextAloud(btn) {
    if (!('speechSynthesis' in window)) {
        showToast("Text-to-speech is not supported in this browser.");
        return;
    }
    const bubble = btn.closest('.msg-bubble');
    const raw = (bubble?.dataset?.rawAnswer || '').trim();
    if (!raw) return;
    if (window.speechSynthesis.speaking && btn.dataset.speaking === '1') {
        cancelHumanSpeech();
        btn.dataset.speaking = '0';
        btn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Listen';
        return;
    }
    btn.dataset.speaking = '1';
    btn.innerHTML = '<i class="fa-solid fa-stop"></i> Stop';
    speakHumanText(raw, {
        onEnd: () => {
            btn.dataset.speaking = '0';
            btn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Listen';
        }
    });
}

function copyFullAnswer(btn) {
    const bubble = btn.closest('.msg-bubble');
    const text = bubble?.dataset?.rawAnswer ?? '';
    copyTextSafely(text).then(() => {
        btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
        setTimeout(() => btn.innerHTML = '<i class="fa-regular fa-copy"></i> Copy', 2000);
    });
}

// SEND MESSAGE & MODEL DISPATCH
async function sendMessage(customPrompt = '') {
    const input = document.getElementById('chatInput');
    let text = (customPrompt || input.value || '').trim();
    if (!text && attachedImageBase64) {
        text = "Please visually analyze and explain this attached image.";
    }
    if (!text || isGenerating) return;

    if (!customPrompt) {
        input.value = '';
        input.style.height = '44px';
    }

    if (!currentChatId || !chatSessions[currentChatId]) {
        startNewChat();
    }
    const targetChatId = currentChatId;
    const targetSession = chatSessions[targetChatId];
    const targetAgentId = currentAgentId;

    if (targetSession.messages.length === 0) {
        targetSession.title = text.slice(0, 32) + (text.length > 32 ? '...' : '');
    }
    targetSession.agent = targetAgentId;
    targetSession.timestamp = Date.now();

    const currentAttachedImage = attachedImageBase64;
    const currentAttachedImageName = attachedImageName;
    targetSession.messages.push({ role: 'user', content: text, image: currentAttachedImage });
    appendMessageToDOM('user', text, '', true, currentAttachedImage);
    removeAttachedImage();
    saveChatHistory();

    const modelVal = document.getElementById('modelSelector').value;
    const { provider, modelName } = parseModelValue(modelVal);

    isGenerating = true;
    document.getElementById('sendBtn').disabled = true;

    const feed = document.getElementById('messagesScroll');
    const typingRow = document.createElement('div');
    typingRow.className = 'message-row bot-row';
    typingRow.id = 'typingIndicator';
    typingRow.innerHTML = `
        <div class="msg-avatar" style="background:${AGENTS[targetAgentId].avatarBg};color:#fff"><i class="${AGENTS[targetAgentId].icon}"></i></div>
        <div class="msg-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div>
    `;
    feed.appendChild(typingRow);
    feed.scrollTop = feed.scrollHeight;

    try {
        let responseText = "";
        let modelLabel = modelName;

        const brainCfg = getBrainSettings();
        const statusCb = (stepMsg) => {
            const bubble = typingRow.querySelector('.msg-bubble');
            if (bubble) {
                bubble.innerHTML = `<div style="font-size:0.78rem;color:#c4b5fd;display:flex;align-items:center;gap:8px;"><i class="fa-solid fa-brain fa-pulse"></i> <span>${escapeHtml(stepMsg)}</span></div>`;
            }
        };
        if (brainCfg.reactLoop && !currentAttachedImage) {
            const reactResult = await runReActAgentLoop(provider, modelName, targetSession.messages, targetAgentId, text, statusCb);
            responseText = reactResult.text;
            modelLabel = reactResult.modelLabel;
        } else if (provider === 'mock') {
            await new Promise(r => setTimeout(r, 600));
            if (currentAttachedImage) {
                responseText = `### 👁️ Jarvis Optical Vision Analysis\n\nI have visually scanned and inspected the provided image (**${currentAttachedImageName || 'Visual Capture'}**):\n\n* **Visual Target:** Image detected and processed successfully.\n* **Visual Recognition:** Verified document / hardware / citizen record frame.\n* **Analysis:** Clarity is good. Ready for OCR and layout inspection.\n\n> 💡 *To activate live cloud vision analysis (OCR & object detection), select **Gemini Helium** or **Gemini 4 Hydrogen** with your free API key!*`;
                modelLabel = "Jarvis Vision Simulator";
            } else {
                responseText = generateKjrSevaMockResponse(text, targetAgentId);
                modelLabel = "KJRSEVA Local Simulator";
            }
        } else {
            const liveRes = await callProviderWithFallback(provider, modelName, targetSession.messages, targetAgentId);
            responseText = liveRes.text;
            modelLabel = liveRes.modelLabel;
        }

        typingRow.remove();

        targetSession.messages.push({ role: 'assistant', content: responseText, modelTag: modelLabel, agent: targetAgentId });
        targetSession.timestamp = Date.now();
        if (currentChatId === targetChatId) {
            appendMessageToDOM('assistant', responseText, modelLabel, true, null, targetAgentId);
        }
        saveChatHistory();

        if (inCallMode) {
            speakCallResponse(responseText);
        }
    } catch (err) {
        typingRow.remove();
        const errMsg = `⚠️ **Error connecting to AI Provider:** ${err.message}\n\n*Solution:* Switch to **[OFFLINE] Built-in Simulator** in the top dropdown or click **Free API Keys** to add your free key!`;
        targetSession.messages.push({ role: 'assistant', content: errMsg, modelTag: 'Error Notice', agent: targetAgentId });
        if (currentChatId === targetChatId) {
            appendMessageToDOM('assistant', errMsg, 'Error Notice', true, null, targetAgentId);
        }
        saveChatHistory();
        if (inCallMode) {
            speakCallResponse("I encountered a connection notice. Please verify your free API key or use the offline simulator.");
        }
    } finally {
        isGenerating = false;
        document.getElementById('sendBtn').disabled = false;
    }
}

// PROVIDER CALL: OPENROUTER
async function callOpenRouter(model, messages, agentId = currentAgentId, systemPromptOverride = null) {
    const key = localStorage.getItem('jarvis_openrouter_key');
    if (!key) throw new Error("Missing OpenRouter Key. Add free key via 'Free API Keys' menu.");

    const formatted = [
        { role: "system", content: systemPromptOverride || buildSystemPrompt(agentId) },
        ...messages.map(m => {
            if (m.image && m.role === 'user') {
                return {
                    role: m.role,
                    content: [
                        { type: "text", text: m.content },
                        { type: "image_url", image_url: { url: m.image } }
                    ]
                };
            }
            return { role: m.role, content: m.content };
        })
    ];

    const referer = (window.location.origin && window.location.origin !== 'null') ? window.location.origin : 'https://kjrseva.local';
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${key.trim()}`,
            "Content-Type": "application/json",
            "HTTP-Referer": referer,
            "X-Title": "KJRSEVA AI"
        },
        body: JSON.stringify({ model: model, messages: formatted, temperature: 0.7 })
    });

    if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP ${res.status}`);
    }
    const data = await res.json();
    const reply = data.choices?.[0]?.message?.content;
    if (!reply) throw new Error("Empty response from OpenRouter model.");
    return reply;
}

// PROVIDER CALL: GROQ
async function callGroq(model, messages, agentId = currentAgentId, systemPromptOverride = null) {
    const key = localStorage.getItem('jarvis_groq_key');
    if (!key) throw new Error("Missing Groq Key. Add free key via 'Free API Keys' menu.");

    const formatted = [
        { role: "system", content: systemPromptOverride || buildSystemPrompt(agentId) },
        ...messages.map(m => ({ role: m.role, content: m.content }))
    ];

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": `Bearer ${key.trim()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: model, messages: formatted, temperature: 0.7 })
    });

    if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP ${res.status}`);
    }
    const data = await res.json();
    const reply = data.choices?.[0]?.message?.content;
    if (!reply) throw new Error("Empty response from Groq model.");
    return reply;
}

// PROVIDER CALL: GEMINI
async function callGemini(model, messages, agentId = currentAgentId, systemPromptOverride = null) {
    const key = localStorage.getItem('jarvis_gemini_key');
    if (!key) throw new Error("Missing Gemini Key. Add free key via 'Free API Keys' menu.");

    const contents = messages.map(m => {
        const parts = [{ text: m.content }];
        if (m.image && m.role === 'user' && m.image.includes(',')) {
            const base64Data = m.image.split(',')[1];
            const mime = m.image.substring(m.image.indexOf(':') + 1, m.image.indexOf(';'));
            parts.unshift({ inlineData: { mimeType: mime, data: base64Data } });
        }
        return { role: m.role === 'user' ? 'user' : 'model', parts: parts };
    });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key.trim()}`;
    const basePayload = {
        contents: contents,
        systemInstruction: { parts: [{ text: systemPromptOverride || buildSystemPrompt(agentId) }] }
    };
    const supportsThinking = /hydrogen|helium|thinking|3\.\d|2\.5/i.test(model);
    // Auto-use fast MINIMAL thinking during Live Voice Calls so replies feel instant
    let chosenThinking = getBrainSettings().thinkingLevel;
    if (inCallMode) {
        chosenThinking = /helium/i.test(model) ? 'MINIMAL' : 'LOW';
    } else if (chosenThinking === 'MINIMAL' && /hydrogen/i.test(model)) {
        chosenThinking = 'LOW';
    }
    const payloadWithThinking = supportsThinking
        ? { ...basePayload, generationConfig: { thinkingConfig: { thinkingLevel: chosenThinking } } }
        : basePayload;

    let res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadWithThinking)
    });

    // Auto-retry cleanly without thinkingConfig if the selected endpoint rejects it
    if (!res.ok && supportsThinking && res.status === 400) {
        res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(basePayload)
        });
    }

    if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP ${res.status}`);
    }
    const data = await res.json();
    const parts = data.candidates?.[0]?.content?.parts || [];
    // Extract thought summary if returned alongside visible text
    const thoughtText = parts.filter(p => p.thought && p.text).map(p => p.text).join('\n');
    const answerText = parts.filter(p => !p.thought && p.text).map(p => p.text).join('\n') || parts.map(p => p.text || '').join('\n');
    if (!answerText.trim()) throw new Error("Empty or safety-blocked response from Gemini model.");
    return thoughtText ? `<think>${thoughtText}</think>\n${answerText}` : answerText;
}

// BUILT-IN KJRSEVA DOMAIN KNOWLEDGE BASE (CSC ODISHA + HARDWARE/GST + BILINGUAL TEMPLATES)
const KJRSEVA_KB = [
    {
        keywords: ['aadhaar', 'aadhar', 'uidai', 'mobile update', 'biometric', 'baal'],
        title: 'Aadhaar Update Checklist (Odisha CSC)',
        answer: `### 🪪 Aadhaar Services Guide (KJR Seva Kendra)\n\n- **Mobile / Email Update:** Original Aadhaar + active mobile number. Biometric auth at center. Standard fee: **₹50**.\n- **Address Update:** Aadhaar + valid POA (Ration Card, Voter ID, Bank Passbook with photo, Electricity bill < 3 months, or Domicile certificate).\n- **Mandatory Biometric Update (Age 5 & 15):** Free of cost (birth certificate + Aadhaar).\n- **Name / DOB / Gender Correction:** Supporting Gazette / Matriculation / Passport / Birth certificate required (limited lifetime updates).\n- **Processing Time:** Acknowledgement slip issued instantly; update normally completes in 2–7 days (check status on myaadhaar.uidai.gov.in).`
    },
    {
        keywords: ['pan', '49a', 'csf', 'nsdl', 'uti', 'pan link', 'e-pan'],
        title: 'PAN Card New / Correction / Link',
        answer: `### 💳 PAN Card Guide (NSDL / UTIITSL)\n\n- **New PAN (Form 49A):** Aadhaar (matching Name/DOB), mobile number, 2 passport photos (for physical signature mode).\n- **Correction / Reprint (CSF):** Existing PAN number + Aadhaar + proof for corrected field.\n- **Instant e-PAN:** Paperless via Aadhaar OTP (verify mobile is linked to Aadhaar).\n- **Aadhaar-PAN Link Check:** Verify on incometax.gov.in e-Filing portal before filing returns.`
    },
    {
        keywords: ['voter', 'epic', 'form 6', 'form 7', 'form 8', 'election'],
        title: 'Voter ID (NVSP / Voters Portal)',
        answer: `### 🗳️ Voter ID Services\n\n- **Form 6:** New voter registration (age 18+, photo, age proof, address proof).\n- **Form 7:** Deletion / objection entry.\n- **Form 8:** Correction of Name/DOB/Photo, Address shift, or Replacement EPIC.\n- **Portal:** voters.eci.gov.in — keep Reference ID for live tracking.`
    },
    {
        keywords: ['caste', 'residence', 'income', 'legal heir', 'edistrict', 'e-district', 'certificate', 'domicile', 'odisha'],
        title: 'Odisha e-District Certificates',
        answer: `### 📜 Odisha e-District Certificate Checklist\n\n- **Residence / Domicile Certificate:** Aadhaar, Voter ID/Ration Card, Land RoR (Patta) or Electricity Bill, passport photo, self-declaration.\n- **Caste Certificate (SC/ST/SEBC):** Aadhaar, father/ancestor RoR or old caste certificate, affidavit, photo.\n- **Income Certificate:** Aadhaar, family income proof / salary slip / Patta, Ration Card, photo.\n- **Legal Heir Certificate:** Death certificate, Aadhaar of legal heirs, RoR / family details, affidavit.\n- **Portal:** edistrict.odisha.gov.in (verify current Tahasil fee & SLA on receipt).`
    },
    {
        keywords: ['pm-kisan', 'pm kisan', 'ekyc', 'ayushman', 'ration', 'eshram', 'pension'],
        title: 'PM-KISAN / Ayushman / Citizen Schemes',
        answer: `### 🏛️ Welfare Schemes Quick Checklist\n\n- **PM-KISAN eKYC:** Aadhaar + linked mobile OTP (or biometric at CSC) + DBT-seeded bank account.\n- **Ayushman Bharat / Gopabandhu Jan Arogya:** Ration card / eligibility list + Aadhaar eKYC.\n- **e-Shram Card:** Aadhaar + linked mobile + Bank account number + IFSC (age 16–59).\n- **Ration Card Update:** Family head Aadhaar, birth/death certificate or marriage proof, existing card.`
    },
    {
        keywords: ['hsn', 'gstr', 'gstr-1', 'gstr-3b', 'paint', 'pipe', 'cpvc', 'pvc', 'sanitary', 'tap', 'putty', 'rajashree'],
        title: 'Rajashree Market Place HSN & GST Reference',
        answer: `### 🎨🚰 Hardware, Paints & Sanitary HSN / GST Guide\n\n- **HSN 3208 (Paints / Emulsions / Enamels):** Commonly **28% GST** (CGST 14% + SGST 14%)\n- **HSN 3214 (Wall Putty / Sealants):** Check supplier invoice (commonly **18% or 28% GST**)\n- **HSN 3917 (CPVC / PVC Pipes & Fittings):** **18% GST** (CGST 9% + SGST 9%)\n- **HSN 8481 (Taps, Cocks, Ball Valves):** **18% GST** (CGST 9% + SGST 9%)\n- **HSN 6910 (Wash Basins, EWCs, Ceramic Sanitaryware):** **18% GST**\n- **GSTR-1 Filing:** Table 4 = B2B (with customer GSTIN), Table 7 = B2C retail, Table 12 = HSN summary.\n- **GSTR-3B:** Monthly/quarterly tax liability summary (verify final rates with your CA).`
    },
    {
        keywords: ['whatsapp', 'notice', 'odia', 'staff', 'salary', 'attendance', 'reminder', 'khata', 'udhar'],
        title: 'Bilingual WhatsApp Notice Templates (EN + Odia)',
        answer: `### 📲 Ready-to-Send Bilingual Templates\n\n**1. PAN / Certificate Ready Notice:**\n- *EN:* Dear Customer, your document at **KJR Seva Kendra** is ready for pickup. Please bring your acknowledgement slip.\n- *ଓଡ଼ିଆ:* ପ୍ରିୟ ଗ୍ରାହକ, **KJR ସେବା କେନ୍ଦ୍ରରେ** ଆପଣଙ୍କର କାଗଜପତ୍ର ପ୍ରସ୍ତୁତ ଅଛି। ଦୟାକରି ରସିଦ ସହିତ ଆସନ୍ତୁ।\n\n**2. Staff Attendance / Salary Notice:**\n- *EN:* Reminder: Please mark daily check-in/out on the portal for accurate salary calculation.\n- *ଓଡ଼ିଆ:* ସୂଚନା: ସଠିକ୍ ଦରମା ହିସାବ ପାଇଁ ଦୟାକରି ପ୍ରତିଦିନ ପୋର୍ଟାଲରେ ଚେକ୍-ଇନ୍/ଚେକ୍-ଆଉଟ୍ କରନ୍ତୁ।`
    },
    {
        keywords: ['code', 'javascript', 'csv', 'excel', 'export', 'html', 'function'],
        title: 'CSV Export Code Utility',
        answer: `\`\`\`javascript\n// Export any HTML table to Excel CSV\nfunction exportTableToCSV(tableId, filename = 'kjrseva_report.csv') {\n    const rows = document.querySelectorAll(\`#\${tableId} tr\`);\n    const csv = Array.from(rows).map(row =>\n        Array.from(row.querySelectorAll('th, td'))\n            .map(cell => \`"\${cell.innerText.replace(/"/g, '""')}"\`)\n            .join(',')\n    ).join('\\n');\n    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });\n    const link = document.createElement('a');\n    link.href = URL.createObjectURL(blob);\n    link.download = filename;\n    link.click();\n}\n\`\`\``
    }
];

function generateKjrSevaMockResponse(prompt, agentId) {
    const p = String(prompt || '').toLowerCase();
    let best = null;
    let bestScore = 0;
    for (const entry of KJRSEVA_KB) {
        let score = 0;
        for (const kw of entry.keywords) {
            if (p.includes(kw)) score += kw.length >= 5 ? 2 : 1;
        }
        if (score > bestScore) {
            bestScore = score;
            best = entry;
        }
    }
    if (best && bestScore >= 1) {
        return best.answer + `\n\n> 💡 *Offline Knowledge Pack (${best.title}). Add a free **Gemini Helium** API key in **Free API Keys** for live custom answers!*`;
    }
    return `Hello! I am your **${(AGENTS[agentId] || AGENTS.kjr_copilot).name}** operating in offline mode.\n\nI received: **"${prompt.slice(0, 70)}${prompt.length > 70 ? '...' : ''}"**\n\n**Offline trained topics you can ask right now:**\n- Aadhaar / PAN / Voter ID / Odisha e-District certificates\n- PM-KISAN / Ayushman / Ration card checklists\n- Paints, Pipes & Sanitary HSN / GST / GSTR-1 & GSTR-3B\n- Exact math (` + "`calc 450*8*1.18`" + `), GST (` + "`gst 1000 18%`" + `), & memory (` + "`remember ...`" + `)\n- Bilingual English + Odia WhatsApp notice templates\n\n> 💡 Add a free **Gemini Helium** key in **Free API Keys** for full live intelligence!`;
}

// TEXTAREA & ENTER
function autoResizeTextarea(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 160) + 'px';
}

function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
}

function useQuickPrompt(text) {
    document.getElementById('chatInput').value = text;
    sendMessage();
}

function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
        const text = evt.target.result;
        const input = document.getElementById('chatInput');
        input.value = `[Uploaded File: ${file.name}]\n` + text.slice(0, 15000) + "\n\nPlease analyze and summarize the file content above.";
        input.focus();
        autoResizeTextarea(input);
    };
    reader.readAsText(file);
    e.target.value = '';
}

// INPUT MIC TOGGLE
let inputSpeechRec = null;
function toggleInputSpeech() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        showToast("Speech recognition needs Chrome or Edge.", 3800);
        return;
    }
    const micIcon = document.getElementById('inputMicIcon');
    if (inputSpeechRec) {
        inputSpeechRec.stop();
        inputSpeechRec = null;
        micIcon.style.color = '';
        return;
    }

    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new Rec();
    inputSpeechRec = rec;
    rec.lang = getVoicePrefs().lang || 'hi-IN';
    rec.interimResults = false;
    rec.onstart = () => { micIcon.style.color = 'var(--accent-rose)'; showToast('Sun raha hoon... boliye', 1800); };
    rec.onresult = (evt) => {
        const spoken = (evt.results?.[0]?.[0]?.transcript || '').trim();
        if (!spoken) return;
        const cmdResult = tryHandleVoiceCommand(spoken);
        if (cmdResult.handled) {
            if (cmdResult.reply) showToast(cmdResult.reply, 3600);
            return;
        }
        document.getElementById('chatInput').value += (document.getElementById('chatInput').value ? ' ' : '') + spoken;
        autoResizeTextarea(document.getElementById('chatInput'));
    };
    rec.onerror = (evt) => {
        const err = evt?.error || 'unknown';
        if (err === 'not-allowed' || err === 'service-not-allowed') {
            showToast('Microphone blocked — allow mic permission in browser bar.', 4200);
        } else if (err === 'no-speech') {
            showToast('Koi awaaz nahi sunayi di — phir se mic dabaiye.', 2800);
        } else if (err === 'audio-capture') {
            showToast('Microphone not found or busy.', 3200);
        } else if (err === 'network') {
            showToast('Voice network issue — internet check karein.', 3200);
        }
    };
    rec.onend = () => {
        if (inputSpeechRec === rec) {
            micIcon.style.color = '';
            inputSpeechRec = null;
        }
    };
    try {
        rec.start();
    } catch (e) {
        micIcon.style.color = '';
        inputSpeechRec = null;
        showToast('Could not start microphone: ' + e.message, 3200);
    }
}

// GST & PROFIT CALCULATOR
function openGstCalculator() {
    document.getElementById('gstModal').style.display = 'flex';
}

function closeGstCalculator() {
    document.getElementById('gstModal').style.display = 'none';
}

function runGstCalculation() {
    const base = parseFloat(document.getElementById('calcBasePrice').value) || 0;
    const rate = parseFloat(document.getElementById('calcGstRate').value) || 0;
    const sell = parseFloat(document.getElementById('calcSellPrice').value) || 0;
    const qty = parseFloat(document.getElementById('calcQty').value) || 1;

    const totalBase = base * qty;
    const gstAmount = (totalBase * rate) / 100;
    const gross = totalBase + gstAmount;
    const totalSell = sell * qty;
    const profit = totalSell - gross;
    const margin = gross > 0 ? ((profit / gross) * 100).toFixed(2) : 0;

    const halfGst = gstAmount / 2;
    const sellMargin = totalSell > 0 ? ((profit / totalSell) * 100).toFixed(2) : '0.00';
    document.getElementById('resTaxable').innerText = `₹${totalBase.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}`;
    document.getElementById('resGstLabel').innerText = `Total GST (${rate}% = CGST ${rate/2}% + SGST ${rate/2}%):`;
    document.getElementById('resGst').innerText = `₹${gstAmount.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})} (₹${halfGst.toFixed(2)} + ₹${halfGst.toFixed(2)})`;
    document.getElementById('resGross').innerText = `₹${gross.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})}`;
    document.getElementById('resProfit').innerText = `₹${profit.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2})} (${margin}% markup / ${sellMargin}% margin)`;
}

function insertGstResultToChat() {
    const base = document.getElementById('calcBasePrice').value;
    const rate = document.getElementById('calcGstRate').value;
    const sell = document.getElementById('calcSellPrice').value;
    const qty = document.getElementById('calcQty').value;
    const taxable = document.getElementById('resTaxable').innerText;
    const gst = document.getElementById('resGst').innerText;
    const gross = document.getElementById('resGross').innerText;
    const profit = document.getElementById('resProfit').innerText;

    const text = `Calculation Record:\n• Base Price: ₹${base} x ${qty} = ${taxable}\n• GST Rate: ${rate}% (${gst})\n• Landed Cost: ${gross}\n• Selling Price: ₹${sell} x ${qty}\n• Net Profit: ${profit}`;
    document.getElementById('chatInput').value = text;
    closeGstCalculator();
    sendMessage();
}

// JARVIS FLOATING COPILOT MODE
function toggleCopilotMode() {
    document.body.classList.toggle('copilot-mode');
    const isCopilot = document.body.classList.contains('copilot-mode');
    document.getElementById('copilotModeLabel').innerHTML = isCopilot 
        ? '<i class="fa-solid fa-expand" style="color:var(--accent-purple);margin-right:8px;"></i> Full Workspace' 
        : '<i class="fa-solid fa-columns" style="color:var(--accent-purple);margin-right:8px;"></i> Jarvis Copilot Dock';
}

function toggleSidebar() {
    const sb = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (window.innerWidth <= 768) {
        sb.classList.toggle('open');
        if (backdrop) backdrop.classList.toggle('active', sb.classList.contains('open'));
    } else {
        if (document.body.classList.contains('copilot-mode')) {
            toggleCopilotMode();
            sb.classList.remove('collapsed');
        } else {
            sb.classList.toggle('collapsed');
        }
    }
}

function closeSidebarOnMobile() {
    if (window.innerWidth <= 768) {
        const sb = document.getElementById('sidebar');
        const backdrop = document.getElementById('sidebarBackdrop');
        if (sb) sb.classList.remove('open');
        if (backdrop) backdrop.classList.remove('active');
    }
}

// API KEYS STORAGE
function openKeyModal() { document.getElementById('keyModal').style.display = 'flex'; }
function closeKeyModal() { document.getElementById('keyModal').style.display = 'none'; }

function saveApiKeys() {
    const orKey = document.getElementById('openrouterKeyInput').value.trim();
    const grKey = document.getElementById('groqKeyInput').value.trim();
    const gmKey = document.getElementById('geminiKeyInput').value.trim();

    if (orKey) localStorage.setItem('jarvis_openrouter_key', orKey);
    else localStorage.removeItem('jarvis_openrouter_key');

    if (grKey) localStorage.setItem('jarvis_groq_key', grKey);
    else localStorage.removeItem('jarvis_groq_key');

    if (gmKey) localStorage.setItem('jarvis_gemini_key', gmKey);
    else localStorage.removeItem('jarvis_gemini_key');

    // Auto-switch model if user added their first key or cleared the currently active provider's key
    const sel = document.getElementById('modelSelector');
    if (sel) {
        const { provider } = parseModelValue(sel.value);
        const keyMissing = (provider === 'gemini' && !gmKey) || (provider === 'openrouter' && !orKey) || (provider === 'groq' && !grKey);
        if (provider === 'mock' || keyMissing) {
            localStorage.removeItem('kjrseva_selected_model');
            restoreSelectedModel();
        }
    }

    closeKeyModal();
    showToast("✅ API keys updated & active model refreshed.");
}

function loadSavedKeys() {
    if (localStorage.getItem('jarvis_openrouter_key')) {
        document.getElementById('openrouterKeyInput').value = localStorage.getItem('jarvis_openrouter_key');
    }
    if (localStorage.getItem('jarvis_groq_key')) {
        document.getElementById('groqKeyInput').value = localStorage.getItem('jarvis_groq_key');
    }
    if (localStorage.getItem('jarvis_gemini_key')) {
        document.getElementById('geminiKeyInput').value = localStorage.getItem('jarvis_gemini_key');
    }
}

// CHAT STORAGE (Quota-safe for images)
function saveChatHistory() {
    try {
        localStorage.setItem('kjrseva_ai_sessions', JSON.stringify(chatSessions));
    } catch (e) {
        // Strip base64 images from persisted copy so QuotaExceededError never crashes chat
        const slimSessions = {};
        Object.keys(chatSessions).forEach(id => {
            const s = chatSessions[id];
            slimSessions[id] = {
                ...s,
                messages: (s.messages || []).map(m => m.image ? { ...m, image: null } : m)
            };
        });
        try {
            localStorage.setItem('kjrseva_ai_sessions', JSON.stringify(slimSessions));
            showToast("Storage full — images kept for this session only.");
        } catch (e2) {
            console.warn("Could not persist chat history:", e2);
        }
    }
    renderHistoryList();
}

function loadChatHistory() {
    const saved = localStorage.getItem('kjrseva_ai_sessions');
    if (saved) {
        try { chatSessions = JSON.parse(saved); } catch(e) { chatSessions = {}; }
    }
}

function renderHistoryList() {
    const list = document.getElementById('historyList');
    list.innerHTML = '';
    const ids = Object.keys(chatSessions).sort((a, b) => (chatSessions[b].timestamp || 0) - (chatSessions[a].timestamp || 0));

    ids.forEach(id => {
        const sess = chatSessions[id];
        const item = document.createElement('div');
        item.className = `history-item ${id === currentChatId ? 'active' : ''}`;
        item.onclick = () => loadSession(id);

        const titleDiv = document.createElement('div');
        titleDiv.className = 'history-title';
        const icon = document.createElement('i');
        icon.className = 'fa-regular fa-message';
        icon.style.cssText = 'margin-right:6px;font-size:0.75rem;';
        titleDiv.appendChild(icon);
        titleDiv.appendChild(document.createTextNode(' ' + (sess.title || 'New Conversation')));

        const delBtn = document.createElement('i');
        delBtn.className = 'fa-solid fa-trash-can history-delete';
        delBtn.title = 'Delete chat';
        delBtn.onclick = (event) => deleteSession(id, event);

        item.appendChild(titleDiv);
        item.appendChild(delBtn);
        list.appendChild(item);
    });
}

function loadSession(id) {
    if (!chatSessions[id]) return;
    currentChatId = id;
    const sessAgent = chatSessions[id].agent;
    if (sessAgent && AGENTS[sessAgent]) {
        switchAgent(sessAgent);
    }
    renderCurrentChat();
    closeSidebarOnMobile();
    renderHistoryList();
}

function deleteSession(id, e) {
    e.stopPropagation();
    delete chatSessions[id];
    saveChatHistory();
    if (currentChatId === id) startNewChat();
}
