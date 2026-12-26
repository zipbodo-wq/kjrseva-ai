/* KJRSEVA AI v4.0.0 — Gemini Helium/Hydrogen Brain, Memory, ReAct Tools, Preview & Self-Check */

// ===== KJRSEVA BRAIN ENGINE (HYDROGEN THINKING + REACT TOOLS + MEMORY) =====
const BRAIN_SETTINGS_KEY = 'kjrseva_brain_settings';
const BRAIN_MEMORY_KEY = 'kjrseva_long_term_memory';

function getBrainSettings() {
    const defaults = { thinkingLevel: 'HIGH', reactLoop: true, autoFallback: true };
    try {
        const raw = localStorage.getItem(BRAIN_SETTINGS_KEY);
        return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch (e) {
        return defaults;
    }
}

function saveBrainSettings() {
    const cfg = {
        thinkingLevel: document.getElementById('thinkingLevelSelect')?.value || 'HIGH',
        reactLoop: !!document.getElementById('chkReactLoop')?.checked,
        autoFallback: !!document.getElementById('chkAutoFallback')?.checked
    };
    try { localStorage.setItem(BRAIN_SETTINGS_KEY, JSON.stringify(cfg)); } catch (e) {}
    const btn = document.getElementById('btnBrainSettings');
    if (btn) btn.classList.toggle('brain-badge-on', cfg.reactLoop);
}

function loadBrainSettings() {
    const cfg = getBrainSettings();
    const sel = document.getElementById('thinkingLevelSelect');
    const reactChk = document.getElementById('chkReactLoop');
    const fbChk = document.getElementById('chkAutoFallback');
    const btn = document.getElementById('btnBrainSettings');
    if (sel) sel.value = cfg.thinkingLevel;
    if (reactChk) reactChk.checked = cfg.reactLoop;
    if (fbChk) fbChk.checked = cfg.autoFallback;
    if (btn) btn.classList.toggle('brain-badge-on', cfg.reactLoop);
    renderMemoryList();
}

function openBrainModal() {
    closeSidebarOnMobile();
    loadBrainSettings();
    document.getElementById('brainModal').style.display = 'flex';
}

function closeBrainModal() {
    document.getElementById('brainModal').style.display = 'none';
}

function getMemories() {
    try {
        const raw = localStorage.getItem(BRAIN_MEMORY_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function setMemories(list) {
    try { localStorage.setItem(BRAIN_MEMORY_KEY, JSON.stringify(list.slice(0, 40))); } catch (e) {}
    renderMemoryList();
}

function addMemoryFact(fact) {
    const clean = String(fact || '').trim();
    if (!clean) return false;
    const list = getMemories();
    if (!list.includes(clean)) {
        list.unshift(clean);
        setMemories(list);
    }
    return true;
}

function addMemoryFromInput() {
    const input = document.getElementById('newMemoryInput');
    if (!input) return;
    if (addMemoryFact(input.value)) {
        input.value = '';
        showToast('Saved to KJRSEVA long-term memory.');
    }
}

function deleteMemoryFact(idx) {
    const list = getMemories();
    list.splice(idx, 1);
    setMemories(list);
}

function renderMemoryList() {
    const container = document.getElementById('memoryList');
    const label = document.getElementById('memoryCountLabel');
    const list = getMemories();
    if (label) label.textContent = `${list.length} saved`;
    if (!container) return;
    container.innerHTML = '';
    if (list.length === 0) {
        container.innerHTML = '<div style="font-size:0.76rem;color:#64748b;padding:6px 2px;">No saved facts yet. You can also tell the chat: "Remember my shop GSTIN is ..."</div>';
        return;
    }
    list.forEach((fact, idx) => {
        const row = document.createElement('div');
        row.className = 'memory-item';
        const span = document.createElement('span');
        span.textContent = fact;
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'tool-btn';
        del.style.cssText = 'width:24px;height:24px;color:var(--accent-rose);flex-shrink:0;';
        del.innerHTML = '<i class="fa-solid fa-trash-can"></i>';
        del.onclick = () => deleteMemoryFact(idx);
        row.appendChild(span);
        row.appendChild(del);
        container.appendChild(row);
    });
}

function buildSystemPrompt(agentId) {
    const base = (AGENTS[agentId] || AGENTS.kjr_copilot).systemPrompt;
    const domainPack = (agentId === 'kjr_copilot' || agentId === 'business_writer' || agentId === 'translator')
        ? `\n\n[DOMAIN CONTEXT]\nUser operates KJR Seva Kendra (CSC / Digital Seva, Kendujhar, Odisha) and Rajashree Market Place (Paints HSN 3208, Putty 3214, CPVC/PVC Pipes 3917, Taps/Valves 8481, Sanitaryware 6910; Odisha GST state code 21). Prefer practical, accurate Indian/Odisha guidance; include Odia (ଓଡ଼ିଆ) script cleanly when bilingual output is requested. Never fabricate official fees—mark rates as "verify current portal/CA rate" if uncertain.`
        : '';
    const mems = getMemories();
    const voicePrefs = getVoicePrefs();
    const voiceStyleBlock = inCallMode
        ? `\n\n[LIVE HUMAN VOICE MODE]\nThe user is speaking with you live on a voice call. Reply naturally like a warm, helpful human assistant in ${voicePrefs.lang === 'hi-IN' ? (typeof hasVoiceForLang === 'function' && !hasVoiceForLang('hi-IN') ? 'simple Hinglish written in ENGLISH letters (Roman script, e.g. "Namaste, Aadhaar update fee 50 rupaye hai.") because this device has only English TTS voice installed' : 'natural conversational Hindi (हिन्दी or simple Hinglish if they mix English)') : voicePrefs.lang === 'or-IN' ? 'natural Odia (ଓଡ଼ିଆ)' : 'natural Indian English'}. Keep answers concise (2–4 short spoken sentences), avoid markdown symbols, tables, asterisks, and code blocks unless explicitly asked.`
        : '';
    const memBlock = mems.length
        ? `\n\n[LONG-TERM USER MEMORY]\n${mems.map(m => `- ${m}`).join('\n')}`
        : '';
    return base + domainPack + voiceStyleBlock + memBlock;
}

// Safe arithmetic evaluator (no eval of arbitrary JS!)
function safeEvalMath(expr) {
    const cleaned = String(expr || '').replace(/₹|,/g, '').trim();
    if (!cleaned || !/^[0-9+\-*/().%\s]+$/.test(cleaned)) {
        throw new Error('Only numbers and +, -, *, /, (, ), % operators are allowed.');
    }
    // Convert trailing percentage like "100 + 18%" safely only when simple; else compute standard JS arithmetic
    const fn = new Function(`"use strict"; return (${cleaned});`);
    const result = fn();
    if (typeof result !== 'number' || !Number.isFinite(result)) {
        throw new Error('Expression did not evaluate to a finite number.');
    }
    return Number(result.toFixed(6));
}

function computeGstTool(args) {
    const base = Number(args?.base) || 0;
    const rate = Number(args?.rate ?? 18);
    const qty = Number(args?.qty ?? 1) || 1;
    const sell = args?.sell !== undefined ? Number(args.sell) : null;
    const taxable = base * qty;
    const gst = (taxable * rate) / 100;
    const gross = taxable + gst;
    const out = {
        qty,
        baseUnit: base,
        taxableValue: Number(taxable.toFixed(2)),
        gstRate: rate,
        cgst: Number((gst / 2).toFixed(2)),
        sgst: Number((gst / 2).toFixed(2)),
        totalGst: Number(gst.toFixed(2)),
        grossTotal: Number(gross.toFixed(2))
    };
    if (sell !== null && !Number.isNaN(sell)) {
        const totalSell = sell * qty;
        const profit = totalSell - gross;
        out.sellingTotal = Number(totalSell.toFixed(2));
        out.netProfit = Number(profit.toFixed(2));
        out.markupPercent = gross > 0 ? Number(((profit / gross) * 100).toFixed(2)) : 0;
        out.marginPercent = totalSell > 0 ? Number(((profit / totalSell) * 100).toFixed(2)) : 0;
    }
    return JSON.stringify(out);
}

async function executeBrainTool(toolName, args) {
    if (toolName === 'web_search') {
        return await runOnlineWebLookup(String(args?.query || ''));
    }
    if (toolName === 'eval_math') {
        return String(safeEvalMath(args?.expression));
    }
    if (toolName === 'gst_calc') {
        return computeGstTool(args);
    }
    if (toolName === 'save_memory') {
        const ok = addMemoryFact(args?.fact);
        return ok ? `Saved memory: "${args?.fact}"` : 'Nothing saved (empty fact).';
    }
    if (toolName === 'read_memory') {
        const mems = getMemories();
        return mems.length ? mems.map(m => `- ${m}`).join('\n') : 'Memory is currently empty.';
    }
    if (toolName === 'list_folder_files') {
        if (!linkedDirHandle) return 'No desktop folder is linked. User can link one in Auto Sub-Agents Studio.';
        return await refreshLinkedFolderSnapshot();
    }
    if (toolName === 'write_file') {
        if (!linkedDirHandle) return 'No desktop folder is linked. Present code in markdown so user can download it.';
        const name = String(args?.filename || 'output.txt');
        const content = String(args?.content || '');
        await saveArtifactToLinkedFolder({ name, content });
        return `Successfully wrote "${name}" (${content.length} chars) into "${linkedDirHandle.name}".`;
    }
    return `Unknown tool "${toolName}".`;
}

async function callProviderOnce(provider, modelName, messages, agentId, systemPromptOverride = null) {
    if (provider === 'openrouter') return await callOpenRouter(modelName, messages, agentId, systemPromptOverride);
    if (provider === 'groq') return await callGroq(modelName, messages, agentId, systemPromptOverride);
    if (provider === 'gemini') return await callGemini(modelName, messages, agentId, systemPromptOverride);
    throw new Error(`Unsupported provider: ${provider}`);
}

async function callProviderWithFallback(provider, modelName, messages, agentId, systemPromptOverride = null) {
    try {
        const text = await callProviderOnce(provider, modelName, messages, agentId, systemPromptOverride);
        return { text, modelLabel: modelName };
    } catch (primaryErr) {
        const cfg = getBrainSettings();
        if (!cfg.autoFallback) throw primaryErr;

        const candidates = [];
        if (localStorage.getItem('jarvis_gemini_key')) {
            candidates.push({ provider: 'gemini', modelName: 'gemini-helium' });
            candidates.push({ provider: 'gemini', modelName: 'gemini-4-hydrogen' });
            candidates.push({ provider: 'gemini', modelName: 'gemini-3.8-flash' });
        }
        if (localStorage.getItem('jarvis_openrouter_key')) {
            candidates.push({ provider: 'openrouter', modelName: 'openrouter/free' });
        }
        if (localStorage.getItem('jarvis_groq_key')) {
            candidates.push({ provider: 'groq', modelName: 'llama-3.3-70b-versatile' });
        }

        for (const c of candidates) {
            if (c.provider === provider && c.modelName === modelName) continue;
            try {
                const text = await callProviderOnce(c.provider, c.modelName, messages, agentId, systemPromptOverride);
                return { text, modelLabel: `${c.modelName} (Auto-Fallback)` };
            } catch (e) {}
        }
        throw primaryErr;
    }
}

function parseToolCallFromText(text) {
    const match = String(text || '').match(/<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/i);
    if (!match) return null;
    try {
        const obj = JSON.parse(match[1]);
        if (obj && typeof obj.tool === 'string') {
            return { tool: obj.tool.trim(), args: obj.args || {} };
        }
    } catch (e) {}
    return null;
}

async function runReActAgentLoop(provider, modelName, sessionMessages, agentId, userText, onStatus) {
    const trace = [];
    const lower = String(userText || '').toLowerCase();

    // Offline Smart Tool Execution (demonstrates real local/online tools even without API keys!)
    if (provider === 'mock') {
        // Check "remember ..."
        const memMatch = userText.match(/remember(?:\s+that)?\s+(.+)/i);
        if (memMatch) {
            onStatus?.('Running tool: save_memory...');
            const res = await executeBrainTool('save_memory', { fact: memMatch[1].trim() });
            trace.push(`Tool save_memory -> ${res}`);
            return {
                text: `<think>${trace.join('\n')}</think>\nGot it! I saved this to your **Long-Term Memory** so all agents will remember it across future chats:\n\n> ${memMatch[1].trim()}`,
                modelLabel: 'KJRSEVA Brain (Tool: save_memory)'
            };
        }

        // Check GST query
        if (lower.includes('gst')) {
            const nums = (userText.match(/\d+(?:\.\d+)?/g) || []).map(Number);
            if (nums.length >= 1) {
                const base = nums[0];
                const rate = nums.find(n => [0, 5, 12, 18, 28].includes(n) && n !== base) ?? 18;
                onStatus?.('Running tool: gst_calc...');
                const raw = await executeBrainTool('gst_calc', { base, rate, qty: 1 });
                const g = JSON.parse(raw);
                trace.push(`Tool gst_calc(${base}, ${rate}%) -> ${raw}`);
                return {
                    text: `<think>${trace.join('\n')}</think>\n### Exact GST Calculation (Verified by JS Tool)\n- **Taxable Base:** ₹${g.taxableValue.toLocaleString('en-IN')}\n- **GST (${g.gstRate}%):** ₹${g.totalGst.toLocaleString('en-IN')} (CGST ₹${g.cgst} + SGST ₹${g.sgst})\n- **Gross Total:** **₹${g.grossTotal.toLocaleString('en-IN')}**`,
                    modelLabel: 'KJRSEVA Brain (Tool: gst_calc)'
                };
            }
        }

        // Check arithmetic expression query
        const mathMatch = userText.match(/(?:calc(?:ulate)?|what\s+is|solve)?\s*([0-9][0-9+\-*/().\s]*[+\-*/][0-9+\-*/().\s]*)/i);
        if (mathMatch) {
            try {
                onStatus?.('Running tool: eval_math...');
                const val = await executeBrainTool('eval_math', { expression: mathMatch[1] });
                trace.push(`Tool eval_math("${mathMatch[1].trim()}") -> ${val}`);
                return {
                    text: `<think>${trace.join('\n')}</think>\n**Exact Answer:** \`${mathMatch[1].trim()}\` = **${val}**`,
                    modelLabel: 'KJRSEVA Brain (Tool: eval_math)'
                };
            } catch (e) {}
        }

        // Check live search query
        if (/\b(search|lookup|look up|latest|who is|what is|wiki)\b/i.test(lower) && userText.split(/\s+/).length >= 3) {
            onStatus?.('Running tool: web_search...');
            const info = await executeBrainTool('web_search', { query: userText });
            trace.push(`Tool web_search -> fetched public online snippets`);
            return {
                text: `<think>${trace.join('\n')}</think>\n${info}`,
                modelLabel: 'KJRSEVA Brain (Tool: web_search)'
            };
        }

        await new Promise(r => setTimeout(r, 450));
        return {
            text: generateKjrSevaMockResponse(userText, agentId),
            modelLabel: 'KJRSEVA Local Simulator'
        };
    }

    // Live AI ReAct Tool-Calling Loop (up to 5 autonomous iterations)
    const toolInstruction = `\n\n[AUTONOMOUS TOOLS AVAILABLE]
You can invoke real tools by outputting ONLY one tag like:
<tool_call>{"tool":"TOOL_NAME","args":{...}}</tool_call>
Available tools:
- web_search: {"query":"..."} — live DuckDuckGo & Wikipedia lookup
- gst_calc: {"base":1000,"rate":18,"qty":1,"sell":1300} — exact India GST/CGST/SGST/profit math
- eval_math: {"expression":"(450*8)*1.18"} — exact arithmetic
- save_memory: {"fact":"..."} — save a persistent user fact across chats
- read_memory: {} — read all saved user memory facts
- list_folder_files: {} — list files in the user's linked desktop folder
- write_file: {"filename":"tool.html","content":"..."} — save a file into the linked desktop folder
After receiving <tool_result>...</tool_result>, call another tool if needed or reply with the clear final answer (no <tool_call> tag).`;

    const loopMessages = sessionMessages.map(m => ({ ...m }));
    let activeLabel = modelName;
    const reactSystemPrompt = buildSystemPrompt(agentId) + toolInstruction;

    try {
        for (let step = 1; step <= 5; step++) {
            onStatus?.(step === 1 ? `Thinking (${modelName})...` : `Brain Step ${step}/5 — verifying tool result...`);
            const res = await callProviderWithFallback(provider, modelName, loopMessages, agentId, reactSystemPrompt);
            activeLabel = res.modelLabel;
            const toolCall = parseToolCallFromText(res.text);
            if (!toolCall) {
                const finalReply = trace.length
                    ? `<think>${trace.join('\n\n')}</think>\n${res.text}`
                    : res.text;
                return { text: finalReply, modelLabel: trace.length ? `${activeLabel} · ${trace.length} tool(s)` : activeLabel };
            }
            onStatus?.(`Step ${step}: Running tool "${toolCall.tool}"...`);
            let toolResult = '';
            try {
                toolResult = await executeBrainTool(toolCall.tool, toolCall.args);
            } catch (err) {
                toolResult = `Tool error: ${err.message}`;
            }
            trace.push(`Step ${step} — Called ${toolCall.tool}(${JSON.stringify(toolCall.args)})\nResult: ${String(toolResult).slice(0, 600)}`);
            loopMessages.push({ role: 'assistant', content: res.text });
            loopMessages.push({ role: 'user', content: `<tool_result tool="${toolCall.tool}">\n${String(toolResult).slice(0, 4000)}\n</tool_result>\nContinue solving the original user request.` });
        }
        return {
            text: `<think>${trace.join('\n\n')}</think>\nReached the 5-step tool limit. Here are the verified tool results gathered above.`,
            modelLabel: `${activeLabel} · Max Steps`
        };
    } finally {
        // No shared global mutation to clean up
    }
}


// ===== 1-CLICK APP SELF-CHECK & AUTO-HEAL DIAGNOSTICS =====
function runSelfCheck() {
    const results = [];
    let healed = 0;

    // 1. Critical DOM Elements
    const requiredIds = ['sidebar', 'messagesScroll', 'chatInput', 'sendBtn', 'modelSelector', 'voiceCallModal', 'voiceOrbCanvas', 'subAgentModal', 'brainModal', 'gstModal', 'keyModal', 'cameraVisionModal', 'previewModal'];
    const missingDom = requiredIds.filter(id => !document.getElementById(id));
    results.push(missingDom.length === 0
        ? '✅ UI Elements: All 13 core panels/modals healthy.'
        : `❌ UI Elements missing: ${missingDom.join(', ')}`);

    // 2. Active Model Validity
    const sel = document.getElementById('modelSelector');
    const parsed = parseModelValue(sel ? sel.value : '');
    results.push(parsed.provider && parsed.modelName
        ? `✅ Active Model: ${parsed.provider} → ${parsed.modelName}`
        : '❌ Active Model: Invalid model selection');

    // 3. API Keys Configured
    const keys = [
        localStorage.getItem('jarvis_gemini_key') ? 'Gemini' : null,
        localStorage.getItem('jarvis_openrouter_key') ? 'OpenRouter' : null,
        localStorage.getItem('jarvis_groq_key') ? 'Groq' : null
    ].filter(Boolean);
    results.push(keys.length > 0
        ? `✅ Live API Keys: ${keys.join(', ')} configured.`
        : '⚠️ Live API Keys: None saved (running in Offline Simulator mode).');

    // 4. LocalStorage Size & Health
    try {
        let bytes = 0;
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            bytes += (k?.length || 0) + (localStorage.getItem(k)?.length || 0);
        }
        const kb = (bytes / 1024).toFixed(1);
        results.push(bytes < 3500000
            ? `✅ Storage Health: ${kb} KB used (safe).`
            : `⚠️ Storage High: ${kb} KB used (consider deleting old image chats).`);
    } catch (e) {
        results.push('❌ Storage Error: ' + e.message);
    }

    // 5. Chat Sessions Integrity + Auto-Heal
    try {
        Object.keys(chatSessions).forEach(id => {
            const s = chatSessions[id];
            if (!s || typeof s !== 'object') {
                delete chatSessions[id];
                healed++;
                return;
            }
            if (!Array.isArray(s.messages)) { s.messages = []; healed++; }
            if (!s.title) { s.title = 'Recovered Chat'; healed++; }
            if (!s.timestamp) { s.timestamp = Date.now(); healed++; }
            if (!s.agent || !AGENTS[s.agent]) { s.agent = 'kjr_copilot'; healed++; }
        });
        if (healed > 0) saveChatHistory();
        results.push(`✅ Chat History: ${Object.keys(chatSessions).length} session(s) checked${healed ? ` (${healed} issue(s) auto-repaired!)` : ' — clean.'}`);
    } catch (e) {
        results.push('❌ Chat History check failed: ' + e.message);
    }

    // 6. Math & GST Tool Engine Self-Test
    try {
        const mVal = safeEvalMath('(450*8)*1.18');
        const gObj = JSON.parse(computeGstTool({ base: 1000, rate: 18, qty: 2, sell: 1300 }));
        if (Math.abs(mVal - 4248) < 0.001 && gObj.grossTotal === 2360 && gObj.cgst === 180 && gObj.netProfit === 240) {
            results.push('✅ Tool Engines: eval_math & gst_calc 100% accurate.');
        } else {
            results.push('❌ Tool Engines: Unexpected calculation mismatch.');
        }
    } catch (e) {
        results.push('❌ Tool Engines failed: ' + e.message);
    }

    // 7. Injection Guard Check
    let guardOk = false;
    try { safeEvalMath('alert(1)'); } catch (e) { guardOk = true; }
    results.push(guardOk ? '✅ Security Guard: eval_math blocks code injection.' : '❌ Security Guard failed!');

    // 8. Long-Term Memory & Domain KB
    results.push(`✅ Intelligence: ${KJRSEVA_KB.length} built-in domain packs + ${getMemories().length} saved memory fact(s).`);

    // 9. Browser Voice, Camera, Desktop & PWA Capabilities
    const hasSpeechRec = ('SpeechRecognition' in window) || ('webkitSpeechRecognition' in window);
    const hasSpeechOut = 'speechSynthesis' in window;
    const hasCam = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    const hasDesktop = !!(window.kjrDesktop && window.kjrDesktop.isElectron);
    const hasDirPick = typeof window.showDirectoryPicker === 'function';
    results.push(`ℹ️ Voice: Mic=${hasSpeechRec ? 'YES' : 'NO'}, Speaker=${hasSpeechOut ? 'YES' : 'NO'} · Camera=${hasCam ? 'YES' : 'HTTPS/Chrome needed'}`);
    results.push(`ℹ️ Mode: ${hasDesktop ? 'Electron Windows Desktop App' : (location.protocol === 'https:' ? 'HTTPS Web/PWA Ready' : location.protocol + ' Local Mode')} · FolderLink=${hasDesktop || hasDirPick ? 'YES' : 'Download fallback'}`);

    const out = document.getElementById('selfCheckResults');
    if (out) {
        out.innerHTML = results.map(line => `<div>${escapeHtml(line)}</div>`).join('');
    }
    showToast(healed > 0 ? `Self-Check done · auto-repaired ${healed} issue(s)!` : 'Self-Check complete!');
    return { results, healed };
}

// Sandboxed Live HTML/JS Artifact Preview
function openLivePreview(code) {
    const iframe = document.getElementById('livePreviewIframe');
    const modal = document.getElementById('previewModal');
    if (!iframe || !modal) return;
    iframe.srcdoc = /<!doctype html|<html/i.test(code)
        ? code
        : `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="font-family:system-ui,sans-serif;padding:16px;">${code}</body></html>`;
    setPreviewViewport('desktop');
    modal.style.display = 'flex';
}

function closeLivePreview() {
    const iframe = document.getElementById('livePreviewIframe');
    const modal = document.getElementById('previewModal');
    if (iframe) iframe.srcdoc = '';
    if (modal) modal.style.display = 'none';
}

function setPreviewViewport(mode) {
    const wrap = document.getElementById('previewFrameWrap');
    if (!wrap) return;
    wrap.classList.toggle('mobile-view', mode === 'mobile');
}
