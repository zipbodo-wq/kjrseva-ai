/* KJRSEVA AI v4.0.0 — Auto Sub-Agents Studio (Parallel/Sequential + Desktop Folder Bridge) */

// ===== ANTIGRAVITY-STYLE AUTO SUB-AGENT ENGINE (ONLINE + DESKTOP) =====
let subAgentRunning = false;
let subAgentAbortFlag = false;
let subAgentRunId = 0;
let linkedDirHandle = null;
let linkedFolderSnapshot = '';
let lastMissionReport = '';
let lastMissionArtifacts = [];

function openSubAgentModal() {
    closeSidebarOnMobile();
    document.getElementById('subAgentModal').style.display = 'flex';
}

function closeSubAgentModal() {
    document.getElementById('subAgentModal').style.display = 'none';
}

function useSubAgentTemplate(kind) {
    const box = document.getElementById('subAgentGoalInput');
    if (kind === 'webtool') {
        box.value = 'Create a clean mobile-friendly HTML receipt calculator tool with 18% GST and profit margin, and write a short usage guide.';
        document.getElementById('saCheckResearch').checked = false;
        document.getElementById('saCheckCode').checked = true;
        document.getElementById('saCheckFinance').checked = true;
        document.getElementById('saCheckWriter').checked = true;
    } else if (kind === 'research') {
        box.value = 'Research Aadhaar update requirements and CSC citizen services in India, then draft a polite bilingual Odia + English WhatsApp notice for customers.';
        document.getElementById('saCheckResearch').checked = true;
        document.getElementById('saCheckCode').checked = false;
        document.getElementById('saCheckFinance').checked = false;
        document.getElementById('saCheckWriter').checked = true;
    } else if (kind === 'gst') {
        box.value = 'Prepare a GST summary for paints (28%), CPVC pipes (18%), and sanitary taps (18%), include an example billing calculation and a CSV export snippet.';
        document.getElementById('saCheckResearch').checked = true;
        document.getElementById('saCheckCode').checked = true;
        document.getElementById('saCheckFinance').checked = true;
        document.getElementById('saCheckWriter').checked = false;
    } else if (kind === 'audit') {
        box.value = 'Inspect the files in my linked desktop folder, identify potential defects or improvements, and suggest safe upgrade code.';
        document.getElementById('saCheckResearch').checked = false;
        document.getElementById('saCheckCode').checked = true;
        document.getElementById('saCheckFinance').checked = false;
        document.getElementById('saCheckWriter').checked = true;
        if (!linkedDirHandle && typeof window.showDirectoryPicker === 'function') {
            showToast('Tip: Click "Link Folder" to let sub-agents read your local files.');
        }
    }
    box.focus();
}

let linkedDesktopPath = null;

async function linkDesktopFolder() {
    // Prefer native Electron desktop bridge if running inside Windows .exe app
    if (window.kjrDesktop && typeof window.kjrDesktop.pickFolder === 'function') {
        const picked = await window.kjrDesktop.pickFolder();
        if (!picked || picked.canceled) return;
        linkedDesktopPath = picked.path;
        linkedDirHandle = { name: picked.name, __isElectron: true };
        document.getElementById('linkedFolderStatus').textContent = `Linked: ${picked.name}`;
        document.getElementById('linkedFolderStatus').style.color = 'var(--accent-green)';
        document.getElementById('btnUnlinkFolder').style.display = 'inline-flex';
        await refreshLinkedFolderSnapshot();
        showToast(`Desktop folder linked: ${picked.name}`);
        return;
    }
    if (typeof window.showDirectoryPicker !== 'function') {
        showToast('Folder linking requires Desktop Chrome/Edge or the Windows App. Mobile downloads files automatically!');
        return;
    }
    try {
        linkedDirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
        linkedDesktopPath = null;
        document.getElementById('linkedFolderStatus').textContent = `Linked: ${linkedDirHandle.name}`;
        document.getElementById('linkedFolderStatus').style.color = 'var(--accent-green)';
        document.getElementById('btnUnlinkFolder').style.display = 'inline-flex';
        await refreshLinkedFolderSnapshot();
        showToast(`Folder linked: ${linkedDirHandle.name}`);
    } catch (e) {
        if (e && e.name !== 'AbortError') {
            showToast('Folder link cancelled or denied: ' + e.message);
        }
    }
}

function unlinkDesktopFolder() {
    linkedDirHandle = null;
    linkedDesktopPath = null;
    linkedFolderSnapshot = '';
    document.getElementById('linkedFolderStatus').textContent = 'Not linked';
    document.getElementById('linkedFolderStatus').style.color = 'var(--text-muted)';
    document.getElementById('btnUnlinkFolder').style.display = 'none';
    document.getElementById('linkedFolderFilesInfo').textContent = 'Works on Desktop Chrome/Edge. Mobile downloads files automatically.';
}

async function refreshLinkedFolderSnapshot() {
    if (!linkedDirHandle) return '';
    if (linkedDirHandle.__isElectron && window.kjrDesktop && linkedDesktopPath) {
        try {
            const info = await window.kjrDesktop.readFolderSummary(linkedDesktopPath);
            if (info && info.ok) {
                linkedFolderSnapshot = info.snapshot;
                document.getElementById('linkedFolderFilesInfo').textContent = `${info.entryCount} items detected · ${info.snippetCount} text files indexed via Desktop App.`;
            } else {
                linkedFolderSnapshot = '';
                document.getElementById('linkedFolderFilesInfo').textContent = 'Could not read folder: ' + (info?.error || 'unknown');
            }
        } catch (e) {
            linkedFolderSnapshot = '';
        }
        return linkedFolderSnapshot;
    }
    const names = [];
    const snippets = [];
    const textExt = /\.(html|htm|js|css|json|md|txt|py|csv|gs|xml)$/i;
    try {
        for await (const [name, handle] of linkedDirHandle.entries()) {
            names.push(handle.kind === 'directory' ? `${name}/` : name);
            if (handle.kind === 'file' && textExt.test(name) && snippets.length < 5) {
                const file = await handle.getFile();
                if (file.size <= 150000) {
                    const content = await file.text();
                    snippets.push(`--- FILE: ${name} (${file.size} bytes) ---\n${content.slice(0, 2200)}`);
                }
            }
            if (names.length >= 40) break;
        }
        linkedFolderSnapshot = `Linked folder "${linkedDirHandle.name}" entries (${names.length}): ${names.join(', ')}\n\n${snippets.join('\n\n')}`;
        document.getElementById('linkedFolderFilesInfo').textContent = `${names.length} items detected · ${snippets.length} text files indexed for context.`;
    } catch (e) {
        linkedFolderSnapshot = '';
        document.getElementById('linkedFolderFilesInfo').textContent = 'Could not read folder entries: ' + e.message;
    }
    return linkedFolderSnapshot;
}

function createStepCard(id, role, iconClass, color) {
    const card = document.createElement('div');
    card.className = 'subagent-step-card';
    card.id = id;
    card.innerHTML = `
        <div class="subagent-step-head">
            <div class="subagent-step-left">
                <span style="width:24px;height:24px;border-radius:7px;background:${color};color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:0.75rem;"><i class="${iconClass}"></i></span>
                <span>${escapeHtml(role)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
                <span class="subagent-time" style="font-size:0.7rem;color:#64748b;font-family:monospace;"></span>
                <span class="subagent-status-badge">Pending</span>
            </div>
        </div>
        <div class="subagent-step-body" style="display:none;"></div>
    `;
    const head = card.querySelector('.subagent-step-head');
    const body = card.querySelector('.subagent-step-body');
    head.onclick = () => {
        if (body.textContent.trim()) {
            body.style.display = body.style.display === 'none' ? 'block' : 'none';
        }
    };
    return card;
}

function setStepCardState(card, state, text, elapsedMs) {
    card.className = `subagent-step-card ${state}`;
    const badge = card.querySelector('.subagent-status-badge');
    const body = card.querySelector('.subagent-step-body');
    const timeEl = card.querySelector('.subagent-time');
    badge.className = `subagent-status-badge ${state}`;
    badge.textContent = state === 'running' ? 'Working...' : state === 'done' ? 'Done' : state === 'error' ? 'Error' : 'Pending';
    if (typeof elapsedMs === 'number') {
        timeEl.textContent = `${(elapsedMs / 1000).toFixed(1)}s`;
    }
    if (typeof text === 'string') {
        body.textContent = text;
        body.style.display = text ? 'block' : 'none';
    }
}

async function fetchWithTimeout(url, ms = 4500) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        return res;
    } finally {
        clearTimeout(t);
    }
}

async function runOnlineWebLookup(goal) {
    const cleaned = goal.replace(/[^\p{L}\p{M}\p{N}\s-]/gu, ' ').trim();
    const words = cleaned.split(/\s+/).filter(w => w.length >= 2).slice(0, 5);
    const query = words.join(' ') || goal.slice(0, 40);
    const notes = [];

    // 1. DuckDuckGo Instant Answer API (CORS-friendly, free, no key)
    try {
        const ddgRes = await fetchWithTimeout(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_redirect=1&no_html=1`, 4000);
        if (ddgRes.ok) {
            const ddg = await ddgRes.json();
            if (ddg.AbstractText) notes.push(`• [DuckDuckGo] ${ddg.AbstractText} (${ddg.AbstractURL || ''})`);
            if (Array.isArray(ddg.RelatedTopics)) {
                ddg.RelatedTopics.slice(0, 3).forEach(t => {
                    if (t && t.Text) notes.push(`• [DDG Topic] ${t.Text}`);
                });
            }
        }
    } catch (e) {}

    // 2. Wikipedia Search + Summary API (CORS-friendly, free, no key)
    try {
        const wikiRes = await fetchWithTimeout(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&utf8=&format=json&origin=*&srlimit=2`, 4000);
        if (wikiRes.ok) {
            const wd = await wikiRes.json();
            const hits = wd?.query?.search || [];
            hits.forEach(h => {
                const snippet = String(h.snippet || '').replace(/<[^>]+>/g, '');
                notes.push(`• [Wikipedia: ${h.title}] ${snippet}`);
            });
        }
    } catch (e) {}

    if (notes.length === 0) {
        return `Online lookup attempted for "${query}" — no public instant snippets returned (offline or blocked). Sub-agents will continue with built-in reasoning/model knowledge.`;
    }
    return `Live Online Snippets for "${query}":\n${notes.join('\n')}`;
}

async function callSubAgentLLM(systemPrompt, userPrompt, fallbackText) {
    const modelVal = document.getElementById('modelSelector').value;
    const { provider, modelName } = parseModelValue(modelVal);
    if (provider === 'mock') {
        await new Promise(r => setTimeout(r, 350));
        return fallbackText;
    }
    const messages = [{ role: 'user', content: userPrompt }];
    const fullPrompt = `${systemPrompt}

${buildSystemPrompt('kjr_copilot').split('[LONG-TERM USER MEMORY]')[1] ? '[LONG-TERM USER MEMORY]' + buildSystemPrompt('kjr_copilot').split('[LONG-TERM USER MEMORY]')[1] : ''}`;
    const res = await callProviderWithFallback(provider, modelName, messages, 'kjr_copilot', fullPrompt.trim());
    return res.text;
}

function extractArtifactsFromOutputs(outputs) {
    const artifacts = [];
    const extMap = { html: 'html', htm: 'html', javascript: 'js', js: 'js', css: 'css', python: 'py', py: 'py', json: 'json', csv: 'csv', markdown: 'md', md: 'md', xml: 'xml', txt: 'txt' };
    outputs.forEach(({ role, text }) => {
        const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
        let match;
        let idx = 1;
        while ((match = regex.exec(text || '')) !== null) {
            const lang = (match[1] || 'txt').toLowerCase();
            const code = match[2].trim();
            if (code.length < 15) continue;
            const ext = extMap[lang] || 'txt';
            const safeRole = role.toLowerCase().replace(/[^a-z0-9]+/g, '_');
            artifacts.push({
                name: `${safeRole}_${idx}.${ext}`,
                content: code,
                mime: ext === 'html' ? 'text/html' : ext === 'csv' ? 'text/csv' : 'text/plain'
            });
            idx++;
        }
    });
    // Always include full markdown mission report
    if (lastMissionReport) {
        artifacts.push({
            name: `kjrseva_mission_report_${new Date().toISOString().slice(0, 10)}.md`,
            content: lastMissionReport,
            mime: 'text/markdown'
        });
    }
    return artifacts;
}

function downloadArtifact(idx) {
    const art = lastMissionArtifacts[idx];
    if (!art) return;
    const blob = new Blob([art.content], { type: `${art.mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = art.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadAllArtifacts() {
    lastMissionArtifacts.forEach((_, idx) => {
        setTimeout(() => downloadArtifact(idx), idx * 250);
    });
    showToast(`Downloading ${lastMissionArtifacts.length} artifact(s)...`);
}

async function saveArtifactToLinkedFolder(art) {
    if (!linkedDirHandle) return false;
    if (linkedDirHandle.__isElectron && window.kjrDesktop && linkedDesktopPath) {
        const res = await window.kjrDesktop.writeFile(linkedDesktopPath, art.name, art.content);
        if (!res || !res.ok) throw new Error(res?.error || 'Desktop write failed');
        return true;
    }
    const fileHandle = await linkedDirHandle.getFileHandle(art.name, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(art.content);
    await writable.close();
    return true;
}

function renderArtifactsUI(artifacts) {
    const box = document.getElementById('subAgentArtifactsBox');
    const list = document.getElementById('subAgentArtifactsList');
    list.innerHTML = '';
    if (!artifacts.length) {
        box.style.display = 'none';
        return;
    }
    box.style.display = 'block';
    artifacts.forEach((art, idx) => {
        const row = document.createElement('div');
        row.className = 'artifact-item';
        const left = document.createElement('div');
        left.innerHTML = `<i class="fa-regular fa-file-code" style="color:var(--accent-green);margin-right:6px;"></i> <strong>${escapeHtml(art.name)}</strong> <span style="color:#64748b;font-size:0.72rem;">(${art.content.length} chars)</span>`;
        const right = document.createElement('div');
        right.style.cssText = 'display:flex;gap:6px;';
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'mini-btn';
        dlBtn.innerHTML = '<i class="fa-solid fa-download"></i> Save';
        dlBtn.onclick = () => downloadArtifact(idx);
        right.appendChild(dlBtn);
        if (linkedDirHandle) {
            const fsBtn = document.createElement('button');
            fsBtn.type = 'button';
            fsBtn.className = 'mini-btn';
            fsBtn.innerHTML = '<i class="fa-solid fa-folder"></i> Write to Folder';
            fsBtn.onclick = async () => {
                try {
                    await saveArtifactToLinkedFolder(art);
                    showToast(`Saved ${art.name} to ${linkedDirHandle.name}`);
                } catch (e) {
                    showToast('Save failed: ' + e.message);
                }
            };
            right.appendChild(fsBtn);
        }
        row.appendChild(left);
        row.appendChild(right);
        list.appendChild(row);
    });
}

function stopSubAgentMission() {
    subAgentAbortFlag = true;
    subAgentRunning = false;
    document.getElementById('btnRunSubAgent').disabled = false;
    document.getElementById('btnStopSubAgent').disabled = true;
    document.getElementById('subAgentStatusLabel').textContent = 'Stopped by user';
    document.getElementById('subAgentStatusLabel').style.color = '#fda4af';
}

function clearSubAgentTimeline() {
    if (subAgentRunning) stopSubAgentMission();
    lastMissionReport = '';
    lastMissionArtifacts = [];
    document.getElementById('subAgentProgressFill').style.width = '0%';
    document.getElementById('subAgentStatusLabel').textContent = 'Idle · Ready';
    document.getElementById('subAgentStatusLabel').style.color = 'var(--text-muted)';
    document.getElementById('btnSendMissionToChat').disabled = true;
    document.getElementById('subAgentArtifactsBox').style.display = 'none';
    document.getElementById('subAgentTimeline').innerHTML = `
        <div style="text-align:center;color:#64748b;font-size:0.82rem;padding:24px 12px;">
            <i class="fa-solid fa-robot" style="font-size:1.5rem;margin-bottom:8px;display:block;color:#475569;"></i>
            Enter a goal above (or click a template chip) and press <strong>Run Auto Mission</strong>.
        </div>
    `;
}

async function runSubAgentMission() {
    const goal = document.getElementById('subAgentGoalInput').value.trim();
    if (!goal) {
        showToast('Please enter a mission goal first.');
        document.getElementById('subAgentGoalInput').focus();
        return;
    }
    if (subAgentRunning) return;

    const useResearch = document.getElementById('saCheckResearch').checked;
    const useCode = document.getElementById('saCheckCode').checked;
    const useFinance = document.getElementById('saCheckFinance').checked;
    const useWriter = document.getElementById('saCheckWriter').checked;
    if (!useResearch && !useCode && !useFinance && !useWriter) {
        showToast('Select at least one sub-agent worker.');
        return;
    }

    const execMode = document.getElementById('subAgentExecMode').value;
    const autoSave = document.getElementById('saAutoSaveFolder').checked;
    const thisRun = ++subAgentRunId;
    subAgentRunning = true;
    subAgentAbortFlag = false;
    lastMissionReport = '';
    lastMissionArtifacts = [];

    document.getElementById('btnRunSubAgent').disabled = true;
    document.getElementById('btnStopSubAgent').disabled = false;
    document.getElementById('btnSendMissionToChat').disabled = true;
    document.getElementById('subAgentArtifactsBox').style.display = 'none';
    const statusEl = document.getElementById('subAgentStatusLabel');
    const progressEl = document.getElementById('subAgentProgressFill');
    const timeline = document.getElementById('subAgentTimeline');
    timeline.innerHTML = '';

    // Refresh linked folder context if present
    if (linkedDirHandle) {
        await refreshLinkedFolderSnapshot();
    }
    const folderCtx = linkedFolderSnapshot ? `\n\n[LINKED DESKTOP FOLDER CONTEXT]\n${linkedFolderSnapshot}` : '';

    // Build roster
    const workers = [];
    if (useResearch) workers.push({ id: 'sa_research', role: 'Web Researcher', icon: 'fa-solid fa-globe', color: '#0284c7' });
    if (useCode) workers.push({ id: 'sa_code', role: 'Code Builder', icon: 'fa-solid fa-code', color: '#059669' });
    if (useFinance) workers.push({ id: 'sa_finance', role: 'GST / Finance Analyst', icon: 'fa-solid fa-calculator', color: '#d97706' });
    if (useWriter) workers.push({ id: 'sa_writer', role: 'Odia & Business Writer', icon: 'fa-solid fa-language', color: '#db2777' });

    const plannerCard = createStepCard('sa_planner', '1. Planner Sub-Agent', 'fa-solid fa-sitemap', '#6366f1');
    timeline.appendChild(plannerCard);
    const workerCards = workers.map(w => {
        const c = createStepCard(w.id, w.role, w.icon, w.color);
        timeline.appendChild(c);
        return { ...w, card: c };
    });
    const qaCard = createStepCard('sa_qa', 'Final QA Reviewer & Synthesizer', 'fa-solid fa-check-double', '#10b981');
    timeline.appendChild(qaCard);

    const totalSteps = workerCards.length + 2;
    let doneSteps = 0;
    const updateProgress = () => {
        progressEl.style.width = `${Math.round((doneSteps / totalSteps) * 100)}%`;
    };
    updateProgress();

    const collectedOutputs = [];

    // Stage 1: Planner
    statusEl.style.color = 'var(--accent-cyan)';
    statusEl.textContent = 'Planning sub-agent tasks...';
    const t0 = performance.now();
    setStepCardState(plannerCard, 'running', 'Breaking goal into concrete parallel/sequential subtasks...');
    let planText = '';
    try {
        const offlinePlan = `Mission Plan (${execMode}):\n1. Goal: ${goal}\n2. Assigned sub-agents: ${workers.map(w => w.role).join(', ')}\n3. Context: ${linkedDirHandle ? `Desktop folder "${linkedDirHandle.name}" linked` : 'Online/browser mode (no folder linked)'}\n4. Final QA step will merge results and extract downloadable artifacts.`;
        planText = await callSubAgentLLM(
            'You are an autonomous Planner sub-agent. Output a concise 4-6 bullet execution plan naming exact subtasks for the enabled specialist agents. No filler.',
            `Goal: ${goal}\nEnabled workers: ${workers.map(w => w.role).join(', ')}${folderCtx}`,
            offlinePlan
        );
        if (subAgentAbortFlag || thisRun !== subAgentRunId) return;
        setStepCardState(plannerCard, 'done', planText, performance.now() - t0);
    } catch (e) {
        setStepCardState(plannerCard, 'error', 'Planner error: ' + e.message, performance.now() - t0);
        planText = `Proceeding with direct execution for: ${goal}`;
    }
    doneSteps++;
    updateProgress();

    // Helper for running one worker
    const runWorker = async (w, priorContext = '') => {
        if (subAgentAbortFlag || thisRun !== subAgentRunId) return;
        const wt0 = performance.now();
        setStepCardState(w.card, 'running', w.id === 'sa_research' ? 'Searching online public sources (DuckDuckGo + Wikipedia)...' : 'Executing task...');
        try {
            let output = '';
            if (w.id === 'sa_research') {
                const webSnippets = await runOnlineWebLookup(goal);
                if (subAgentAbortFlag || thisRun !== subAgentRunId) return;
                output = await callSubAgentLLM(
                    'You are a Web Researcher sub-agent. Synthesize the live online snippets cleanly with key facts, requirements, and caveats. Do not invent citations.',
                    `Goal: ${goal}\nPlan:\n${planText}\n\n${webSnippets}${folderCtx}`,
                    webSnippets
                );
            } else if (w.id === 'sa_code') {
                const offlineCode = `Offline Code Builder Output:\n\`\`\`html\n<!-- KJRSEVA Auto-Generated Tool Snippet -->\n<div style="font-family:sans-serif;padding:16px;">\n  <h3>KJRSEVA Quick GST Calculator</h3>\n  <input id="amt" type="number" placeholder="Base Amount" value="1000" />\n  <select id="rate"><option value="18">18% GST</option><option value="28">28% GST</option><option value="12">12% GST</option><option value="5">5% GST</option></select>\n  <button onclick="const a=+amt.value,r=+rate.value,g=a*r/100;out.innerText='GST: ₹'+g.toFixed(2)+' | Total: ₹'+(a+g).toFixed(2)">Calculate</button>\n  <p id="out"></p>\n</div>\n\`\`\`\n(Connect a free OpenRouter/Groq/Gemini API key for custom full-app code tailored to your exact goal.)`;
                output = await callSubAgentLLM(
                    'You are a Code Builder sub-agent. Produce clean, complete, copy-paste-ready code inside fenced markdown blocks (```html, ```js, ```css, ```py, or ```csv) that directly solves the user goal. Keep explanations brief.',
                    `Goal: ${goal}\nPlan:\n${planText}\n${priorContext}${folderCtx}`,
                    offlineCode
                );
            } else if (w.id === 'sa_finance') {
                const goalNums = (goal.match(/\d+(?:\.\d+)?/g) || []).map(Number);
                const sampleBase = goalNums.find(n => n >= 50) || 1000;
                const sampleRate = goalNums.find(n => [5, 12, 18, 28].includes(n)) || 18;
                const gRes = JSON.parse(computeGstTool({ base: sampleBase, rate: sampleRate, qty: 1, sell: Math.round(sampleBase * (1 + sampleRate / 100) * 1.1) }));
                const offlineFin = `GST & Margin Verification (Verified by JS Tool):\n• Paints & Emulsions (HSN 3208): 28% (CGST 14% + SGST 14%)\n• Wall Putty (HSN 3214): 18% / 28% (verify invoice HSN)\n• CPVC/PVC Pipes (HSN 3917): 18% (CGST 9% + SGST 9%)\n• Taps & Cocks (HSN 8481) / Sanitaryware (HSN 6910): 18%\n• Computed Example: Base ₹${gRes.taxableValue} + ${gRes.gstRate}% GST (CGST ₹${gRes.cgst} + SGST ₹${gRes.sgst}) = ₹${gRes.grossTotal} landed cost. At ₹${gRes.sellingTotal} sell → ₹${gRes.netProfit} profit (${gRes.markupPercent}% markup / ${gRes.marginPercent}% margin).`;
                output = await callSubAgentLLM(
                    'You are a GST & Business Finance sub-agent for India (Odisha). Verify tax rates, CGST/SGST splits, totals, and profit margin vs markup accurately.',
                    `Goal: ${goal}\nPlan:\n${planText}\n${priorContext}`,
                    offlineFin
                );
            } else if (w.id === 'sa_writer') {
                const offlineWriter = `Bilingual Customer Notice (English + Odia):\n\nEnglish:\nDear Customer, thank you for choosing KJR Seva Kendra. Please bring your original Aadhaar/supporting documents for smooth processing. Reply to confirm your visit.\n\nଓଡ଼ିଆ:\nପ୍ରିୟ ଗ୍ରାହକ, KJR ସେବା କେନ୍ଦ୍ରକୁ ବାଛିଥିବାରୁ ଧନ୍ୟବାଦ। ସହଜ ସେବା ପାଇଁ ଦୟାକରି ଆପଣଙ୍କର ମୂଳ ଆଧାର/ଆବଶ୍ୟକୀୟ କାଗଜପତ୍ର ସହିତ ଆସନ୍ତୁ।`;
                output = await callSubAgentLLM(
                    'You are a bilingual English & Odia (ଓଡ଼ିଆ) Business Writer sub-agent. Write clear, polite, practical notices, documentation, or customer replies directly useful for the goal.',
                    `Goal: ${goal}\nPlan:\n${planText}\n${priorContext}`,
                    offlineWriter
                );
            }
            if (subAgentAbortFlag || thisRun !== subAgentRunId) return;
            setStepCardState(w.card, 'done', output, performance.now() - wt0);
            collectedOutputs.push({ role: w.role, text: output });
        } catch (e) {
            setStepCardState(w.card, 'error', `${w.role} error: ${e.message}`, performance.now() - wt0);
            collectedOutputs.push({ role: w.role, text: `Error: ${e.message}` });
        } finally {
            doneSteps++;
            updateProgress();
        }
    };

    // Stage 2: Execute workers (Parallel or Sequential)
    statusEl.textContent = execMode === 'parallel' ? `Running ${workerCards.length} sub-agents in parallel...` : 'Running sub-agent pipeline...';
    if (execMode === 'parallel') {
        await Promise.allSettled(workerCards.map(w => runWorker(w)));
    } else {
        for (const w of workerCards) {
            if (subAgentAbortFlag || thisRun !== subAgentRunId) return;
            const prior = collectedOutputs.map(o => `\n[${o.role} Output]\n${o.text}`).join('\n');
            await runWorker(w, prior);
        }
    }
    if (subAgentAbortFlag || thisRun !== subAgentRunId) return;

    // Stage 3: QA Reviewer & Synthesizer
    statusEl.textContent = 'QA reviewing & packaging artifacts...';
    const qt0 = performance.now();
    setStepCardState(qaCard, 'running', 'Verifying sub-agent outputs and extracting downloadable artifacts...');
    const combinedText = collectedOutputs.map(o => `### ${o.role}\n${o.text}`).join('\n\n');
    let finalSummary = '';
    try {
        const offlineQa = `Mission Completed ✅\nGoal: ${goal}\n• Sub-agents run: ${collectedOutputs.length}/${workers.length}\n• Mode: ${execMode} (${parseModelValue(document.getElementById('modelSelector').value).provider === 'mock' ? 'Offline Simulator' : 'Live AI'})\n• Next action: Review artifacts below, click "Send to Chat", or write directly to your linked desktop folder.`;
        finalSummary = await callSubAgentLLM(
            'You are a QA Reviewer sub-agent. Briefly verify all worker outputs against the goal, call out any missing pieces or cautions, and give a crisp final summary.',
            `Goal: ${goal}\n\nWorker Outputs:\n${combinedText.slice(0, 12000)}`,
            offlineQa
        );
        if (subAgentAbortFlag || thisRun !== subAgentRunId) return;
        setStepCardState(qaCard, 'done', finalSummary, performance.now() - qt0);
    } catch (e) {
        finalSummary = `QA review fallback: ${e.message}`;
        setStepCardState(qaCard, 'error', finalSummary, performance.now() - qt0);
    }
    doneSteps++;
    updateProgress();

    lastMissionReport = `# Auto Sub-Agent Mission Report\n\n**Goal:** ${goal}\n\n## Planner\n${planText}\n\n${combinedText}\n\n## QA Reviewer Summary\n${finalSummary}`;
    lastMissionArtifacts = extractArtifactsFromOutputs(collectedOutputs);
    renderArtifactsUI(lastMissionArtifacts);

    if (autoSave && linkedDirHandle && lastMissionArtifacts.length > 0) {
        let savedCount = 0;
        for (const art of lastMissionArtifacts) {
            try {
                await saveArtifactToLinkedFolder(art);
                savedCount++;
            } catch (e) {}
        }
        if (savedCount > 0) showToast(`Auto-saved ${savedCount} artifact(s) to ${linkedDirHandle.name}`);
    }

    subAgentRunning = false;
    document.getElementById('btnRunSubAgent').disabled = false;
    document.getElementById('btnStopSubAgent').disabled = true;
    document.getElementById('btnSendMissionToChat').disabled = false;
    statusEl.style.color = 'var(--accent-green)';
    statusEl.textContent = `Mission Done · ${lastMissionArtifacts.length} artifact(s) ready`;
}

function sendMissionReportToChat() {
    if (!lastMissionReport) return;
    if (!currentChatId || !chatSessions[currentChatId]) startNewChat();
    const session = chatSessions[currentChatId];
    const goal = document.getElementById('subAgentGoalInput').value.trim() || 'Auto Sub-Agent Mission';
    if (session.messages.length === 0) {
        session.title = ('Mission: ' + goal).slice(0, 32) + (goal.length > 23 ? '...' : '');
    }
    session.messages.push({ role: 'user', content: `[Auto Sub-Agent Mission] ${goal}` });
    session.messages.push({ role: 'assistant', content: lastMissionReport, modelTag: 'Auto Sub-Agent Studio', agent: currentAgentId });
    session.timestamp = Date.now();
    saveChatHistory();
    renderCurrentChat();
    closeSubAgentModal();
    showToast('Mission report sent to active chat.');
}
