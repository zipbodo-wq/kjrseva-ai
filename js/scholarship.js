/* KJRSEVA AI v4.0.0 — Odisha Post-Matric Scholarship Studio (Part 1 & 2) + Photo/Sign Resizer */

// ===== ODISHA POST-MATRIC SCHOLARSHIP STUDIO (PART 1 — SEPARATE DRAFT KEY) =====
const SCH_DRAFT_KEY = 'kjrseva_scholarship_draft';
const SCH_FIELDS = [
    { key: 'fullName', label: 'Student Full Name (as in Aadhaar)' },
    { key: 'fatherName', label: "Father's Name" },
    { key: 'motherName', label: "Mother's Name" },
    { key: 'dob', label: 'Date of Birth (DD/MM/YYYY)' },
    { key: 'gender', label: 'Gender' },
    { key: 'category', label: 'Category (ST / SC / OBC / SEBC / Gen)' },
    { key: 'aadhaarLast4', label: 'Aadhaar Last 4 Digits (masked)' },
    { key: 'mobile', label: 'Mobile Number (OTP)' },
    { key: 'email', label: 'Email ID' },
    { key: 'casteCertNo', label: 'Caste Certificate No. (e-District)' },
    { key: 'incomeCertNo', label: 'Income Certificate No. (e-District)' },
    { key: 'annualIncome', label: 'Annual Family Income (₹)' },
    { key: 'residenceCertNo', label: 'Residence Certificate No.' },
    { key: 'instituteName', label: 'College / Institute Name' },
    { key: 'course', label: 'Course / Stream' },
    { key: 'yearOfStudy', label: 'Class / Year of Study' },
    { key: 'rollNo', label: 'Roll / Registration No.' },
    { key: 'marksPercent', label: 'Last Exam Marks / %' },
    { key: 'bankName', label: 'Bank Name & Branch' },
    { key: 'accountNo', label: 'Bank Account No. (verify DBT/NPCI)' },
    { key: 'ifsc', label: 'Bank IFSC Code' },
    { key: 'notes', label: 'Operator Notes / Remarks' }
];

let schUploadedFiles = [];
let schFormInitialized = false;
let schResizerSourceImg = null;
let schResizerOutputDataUrl = '';
let schResizerFileName = 'kjrseva_photo.jpg';

function openScholarshipModal() {
    closeSidebarOnMobile();
    if (!schFormInitialized) {
        buildScholarshipFieldsUI();
        loadScholarshipDraft();
        schFormInitialized = true;
    }
    updateSchChecklistCount();
    updateSchPart2ModeUI();
    document.getElementById('scholarshipModal').style.display = 'flex';
}

function closeScholarshipModal() {
    document.getElementById('scholarshipModal').style.display = 'none';
}

function switchScholarshipTab(tab) {
    ['docs', 'sheet', 'resize'].forEach(t => {
        const cap = t.charAt(0).toUpperCase() + t.slice(1);
        document.getElementById(`schTabBtn${cap}`)?.classList.toggle('active', t === tab);
        document.getElementById(`schPane${cap}`)?.classList.toggle('active', t === tab);
    });
}

function buildScholarshipFieldsUI() {
    const grid = document.getElementById('schFieldsGrid');
    if (!grid) return;
    grid.innerHTML = '';
    SCH_FIELDS.forEach(f => {
        const wrap = document.createElement('div');
        wrap.className = 'sch-field-item';
        const label = document.createElement('label');
        label.setAttribute('for', `sch_f_${f.key}`);
        label.textContent = f.label;
        const row = document.createElement('div');
        row.className = 'sch-copy-row';
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'form-input';
        input.id = `sch_f_${f.key}`;
        input.placeholder = f.label;
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'sch-copy-btn';
        copyBtn.title = `Copy ${f.label}`;
        copyBtn.innerHTML = '<i class="fa-regular fa-copy"></i>';
        copyBtn.onclick = () => {
            const val = input.value.trim();
            if (!val) return showToast('Field is empty.');
            copyTextSafely(val).then(() => {
                copyBtn.innerHTML = '<i class="fa-solid fa-check"></i>';
                setTimeout(() => copyBtn.innerHTML = '<i class="fa-regular fa-copy"></i>', 1400);
                showToast(`Copied ${f.label}`);
            });
        };
        row.appendChild(input);
        row.appendChild(copyBtn);
        wrap.appendChild(label);
        wrap.appendChild(row);
        grid.appendChild(wrap);
    });
}

function updateSchChecklistCount() {
    const boxes = document.querySelectorAll('#schChecklistGrid input[type="checkbox"]');
    let done = 0;
    boxes.forEach(b => { if (b.checked) done++; });
    const el = document.getElementById('schCheckCount');
    if (el) el.textContent = `${done} / ${boxes.length} ready`;
}

function handleScholarshipFiles(e) {
    const files = Array.from(e.target.files || []);
    for (const file of files) {
        if (schUploadedFiles.length >= 6) {
            showToast('Maximum 6 files allowed per extraction batch.');
            break;
        }
        if (file.size > 6 * 1024 * 1024) {
            showToast(`Skipped ${file.name} (> 6 MB limit).`);
            continue;
        }
        const reader = new FileReader();
        reader.onload = (evt) => {
            const dataUrl = evt.target.result;
            const mime = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
            const base64 = String(dataUrl || '').split(',')[1] || '';
            schUploadedFiles.push({ name: file.name, mime, size: file.size, base64 });
            renderScholarshipFileList();
        };
        reader.readAsDataURL(file);
    }
    e.target.value = '';
}

function renderScholarshipFileList() {
    const list = document.getElementById('schFileList');
    if (!list) return;
    list.innerHTML = '';
    schUploadedFiles.forEach((f, idx) => {
        const row = document.createElement('div');
        row.className = 'sch-file-row';
        const left = document.createElement('span');
        const iconCls = f.mime === 'application/pdf' ? 'fa-regular fa-file-pdf' : 'fa-regular fa-image';
        left.innerHTML = `<i class="${iconCls}" style="color:var(--accent-cyan);margin-right:6px;"></i>`;
        left.appendChild(document.createTextNode(`${f.name} (${(f.size / 1024).toFixed(1)} KB)`));
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'mini-btn danger';
        del.style.padding = '3px 7px';
        del.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        del.onclick = () => { schUploadedFiles.splice(idx, 1); renderScholarshipFileList(); };
        row.appendChild(left);
        row.appendChild(del);
        list.appendChild(row);
    });
}

function parseJsonBlock(text) {
    const s = String(text || '');
    const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1].trim() : s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1);
    return JSON.parse(candidate);
}

function renderScholarshipWarnings(warnings) {
    const list = Array.isArray(warnings) ? warnings.filter(Boolean) : [];
    ['schExtractWarnings', 'schSheetWarnings'].forEach(id => {
        const box = document.getElementById(id);
        if (!box) return;
        if (list.length === 0) {
            box.style.display = 'none';
            box.innerHTML = '';
        } else {
            box.style.display = 'block';
            box.innerHTML = `<strong><i class="fa-solid fa-triangle-exclamation"></i> Check Before Filling Portal:</strong><br>` + list.map(w => `• ${escapeHtml(w)}`).join('<br>');
        }
    });
}

function applyExtractedScholarshipData(data) {
    if (!data || typeof data !== 'object') return;
    SCH_FIELDS.forEach(f => {
        const el = document.getElementById(`sch_f_${f.key}`);
        if (!el || data[f.key] === undefined || data[f.key] === null) return;
        let val = String(data[f.key]).trim();
        // Safety: always mask Aadhaar down to last 4 digits even if model returned more
        if (f.key === 'aadhaarLast4') {
            const digits = val.replace(/\D/g, '');
            val = digits.length >= 4 ? digits.slice(-4) : val;
        }
        if (val) el.value = val;
    });
    if (Array.isArray(data.detectedDocs)) {
        data.detectedDocs.forEach(docKey => {
            const cb = document.querySelector(`#schChecklistGrid input[data-sch-doc="${docKey}"]`);
            if (cb) cb.checked = true;
        });
        updateSchChecklistCount();
    }
    const missingWarnings = [];
    document.querySelectorAll('#schChecklistGrid input[type="checkbox"]').forEach(cb => {
        if (!cb.checked) missingWarnings.push(`Missing document checked off: ${cb.parentElement?.innerText.trim() || cb.dataset.schDoc}`);
    });
    const allWarnings = [...(Array.isArray(data.mismatchWarnings) ? data.mismatchWarnings : []), ...missingWarnings];
    renderScholarshipWarnings(allWarnings);
}

async function extractScholarshipDocs() {
    const status = document.getElementById('schExtractStatus');
    const btn = document.getElementById('btnSchExtract');
    if (schUploadedFiles.length === 0) {
        showToast('Upload at least one student PDF or photo first.');
        return;
    }
    const key = localStorage.getItem('jarvis_gemini_key');
    if (!key) {
        showToast('Add a free Gemini API key in "Free API Keys" to auto-read PDFs & photos!', 4500);
        openKeyModal();
        return;
    }
    btn.disabled = true;
    status.textContent = 'Reading PDFs & photos with Gemini Helium...';

    const extractPrompt = `You are a careful Odisha Post-Matric Scholarship document verifier.
Inspect ALL attached student PDFs and photos and return ONLY valid JSON with these exact keys (use "" if not visible):
{
  "fullName": "",
  "fatherName": "",
  "motherName": "",
  "dob": "",
  "gender": "",
  "category": "",
  "aadhaarLast4": "",
  "mobile": "",
  "email": "",
  "casteCertNo": "",
  "incomeCertNo": "",
  "annualIncome": "",
  "residenceCertNo": "",
  "instituteName": "",
  "course": "",
  "yearOfStudy": "",
  "rollNo": "",
  "marksPercent": "",
  "bankName": "",
  "accountNo": "",
  "ifsc": "",
  "notes": "",
  "detectedDocs": ["aadhaar","caste","income","residence","bank","marksheet","admission","photo","signature"],
  "mismatchWarnings": []
}
IMPORTANT RULES:
- For aadhaarLast4, return ONLY the LAST 4 digits (privacy rule). Never output the full 12-digit Aadhaar number.
- Include in detectedDocs ONLY documents actually present in the attachments.
- In mismatchWarnings, list any name, DOB, father's name, or category mismatch across documents, blurry scans, or expired certificate dates.`;

    const parts = [{ text: extractPrompt }];
    schUploadedFiles.forEach(f => {
        if (f.base64) parts.push({ inlineData: { mimeType: f.mime, data: f.base64 } });
    });

    const modelsToTry = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.8-flash'];
    let lastErr = null;
    try {
        for (const m of modelsToTry) {
            try {
                status.textContent = `Extracting with ${m}...`;
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${key.trim()}`;
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ contents: [{ role: 'user', parts }] })
                });
                if (!res.ok) {
                    const ed = await res.json().catch(() => ({}));
                    throw new Error(ed.error?.message || `HTTP ${res.status}`);
                }
                const data = await res.json();
                const rawParts = data.candidates?.[0]?.content?.parts || [];
                const textOut = rawParts.filter(p => !p.thought && p.text).map(p => p.text).join('\n') || rawParts.map(p => p.text || '').join('\n');
                const parsed = parseJsonBlock(textOut);
                applyExtractedScholarshipData(parsed);
                saveScholarshipDraft();
                status.textContent = `Done via ${m}! Switched to Form Copy Sheet.`;
                showToast('Documents extracted! Please verify every digit before applying.');
                switchScholarshipTab('sheet');
                return;
            } catch (err) {
                lastErr = err;
            }
        }
        throw lastErr || new Error('Extraction failed.');
    } catch (e) {
        status.textContent = 'Error: ' + e.message;
        showToast('Extraction failed: ' + e.message, 4500);
    } finally {
        btn.disabled = false;
    }
}

function saveScholarshipDraft() {
    const fields = {};
    SCH_FIELDS.forEach(f => {
        const el = document.getElementById(`sch_f_${f.key}`);
        if (el) fields[f.key] = el.value.trim();
    });
    const checks = {};
    document.querySelectorAll('#schChecklistGrid input[type="checkbox"]').forEach(cb => {
        checks[cb.dataset.schDoc] = cb.checked;
    });
    try {
        localStorage.setItem(SCH_DRAFT_KEY, JSON.stringify({ fields, checks, updatedAt: Date.now() }));
        showToast('Scholarship draft saved separately (chats & memory untouched).');
    } catch (e) {
        showToast('Could not save draft: ' + e.message);
    }
}

function loadScholarshipDraft() {
    try {
        const raw = localStorage.getItem(SCH_DRAFT_KEY);
        if (!raw) return;
        const draft = JSON.parse(raw);
        if (draft.fields) {
            SCH_FIELDS.forEach(f => {
                const el = document.getElementById(`sch_f_${f.key}`);
                if (el && typeof draft.fields[f.key] === 'string') el.value = draft.fields[f.key];
            });
        }
        if (draft.checks) {
            document.querySelectorAll('#schChecklistGrid input[type="checkbox"]').forEach(cb => {
                cb.checked = !!draft.checks[cb.dataset.schDoc];
            });
        }
    } catch (e) {}
}

function clearScholarshipDraft() {
    localStorage.removeItem(SCH_DRAFT_KEY);
    SCH_FIELDS.forEach(f => {
        const el = document.getElementById(`sch_f_${f.key}`);
        if (el) el.value = '';
    });
    document.querySelectorAll('#schChecklistGrid input[type="checkbox"]').forEach(cb => { cb.checked = false; });
    schUploadedFiles = [];
    renderScholarshipFileList();
    renderScholarshipWarnings([]);
    updateSchChecklistCount();
    document.getElementById('schExtractStatus').textContent = '';
    showToast('Student draft cleared (all chats, memory & keys untouched).');
}

function sendScholarshipSummaryToChat() {
    const getV = k => (document.getElementById(`sch_f_${k}`)?.value || '').trim();
    const acct = getV('accountNo');
    const maskedAcct = acct.length > 4 ? `XXXX${acct.slice(-4)}` : acct;
    const summary = [
        '### 🎓 Odisha Post-Matric Scholarship Prep Summary (Masked)',
        `- **Student:** ${getV('fullName') || '-'} | **Category:** ${getV('category') || '-'} | **DOB:** ${getV('dob') || '-'}`,
        `- **Aadhaar:** XXXX-XXXX-${getV('aadhaarLast4') || 'XXXX'}`,
        `- **Caste Cert:** ${getV('casteCertNo') || '-'} | **Income Cert:** ${getV('incomeCertNo') || '-'} (₹${getV('annualIncome') || '-'})`,
        `- **Institute:** ${getV('instituteName') || '-'} | **Course:** ${getV('course') || '-'} | **Marks:** ${getV('marksPercent') || '-'}`,
        `- **Bank:** ${getV('bankName') || '-'} | **A/C:** ${maskedAcct || '-'} | **IFSC:** ${getV('ifsc') || '-'}`,
        `- **Checklist:** ${document.getElementById('schCheckCount')?.textContent || '-'}`,
        '\n*Verify all details manually on scholarship.odisha.gov.in before OTP & Final Submit.*'
    ].join('\n');
    if (!currentChatId || !chatSessions[currentChatId]) startNewChat();
    const sess = chatSessions[currentChatId];
    if (sess.messages.length === 0) sess.title = ('Scholarship: ' + (getV('fullName') || 'Student')).slice(0, 32);
    sess.messages.push({ role: 'assistant', content: summary, modelTag: 'Scholarship Prep Studio', agent: currentAgentId });
    sess.timestamp = Date.now();
    saveChatHistory();
    renderCurrentChat();
    closeScholarshipModal();
    showToast('Masked summary sent to active chat.');
}

// Offline Photo & Signature Resizer (Canvas JPEG target-KB compressor)
function applyResizerPreset(kind) {
    if (kind === 'photo') {
        document.getElementById('resizerWidth').value = 200;
        document.getElementById('resizerHeight').value = 230;
        document.getElementById('resizerMaxKb').value = 50;
        schResizerFileName = 'student_photo_resized.jpg';
    } else if (kind === 'sign') {
        document.getElementById('resizerWidth').value = 140;
        document.getElementById('resizerHeight').value = 60;
        document.getElementById('resizerMaxKb').value = 30;
        schResizerFileName = 'student_signature_resized.jpg';
    } else {
        document.getElementById('resizerWidth').value = 1000;
        document.getElementById('resizerHeight').value = 1400;
        document.getElementById('resizerMaxKb').value = 150;
        schResizerFileName = 'student_doc_resized.jpg';
    }
    if (schResizerSourceImg) compressResizerImage();
}

function loadResizerImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const origKb = (file.size / 1024).toFixed(1);
    const reader = new FileReader();
    reader.onload = (evt) => {
        const img = new Image();
        img.onload = () => {
            schResizerSourceImg = { img, origKb, name: file.name };
            document.getElementById('resizerStats').textContent = `Loaded: ${file.name} (${img.width}×${img.height}, ${origKb} KB)`;
            compressResizerImage();
        };
        img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
}

function dataUrlByteSize(dataUrl) {
    const b64 = String(dataUrl || '').split(',')[1] || '';
    return Math.floor((b64.length * 3) / 4);
}

function compressResizerImage() {
    if (!schResizerSourceImg) {
        showToast('Select an image file first.');
        return;
    }
    const targetW = Math.max(40, Math.min(2000, parseInt(document.getElementById('resizerWidth').value, 10) || 200));
    const targetH = Math.max(40, Math.min(2000, parseInt(document.getElementById('resizerHeight').value, 10) || 230));
    const maxBytes = (Math.max(5, Math.min(1024, parseInt(document.getElementById('resizerMaxKb').value, 10) || 50))) * 1024;

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);

    // Preserve aspect ratio cleanly (contain inside target box with white background)
    const { img } = schResizerSourceImg;
    const scale = Math.min(targetW / img.width, targetH / img.height);
    const drawW = Math.round(img.width * scale);
    const drawH = Math.round(img.height * scale);
    const dx = Math.round((targetW - drawW) / 2);
    const dy = Math.round((targetH - drawH) / 2);
    ctx.drawImage(img, dx, dy, drawW, drawH);

    let quality = 0.92;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrlByteSize(dataUrl) > maxBytes && quality > 0.2) {
        quality = Number((quality - 0.08).toFixed(2));
        dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    schResizerOutputDataUrl = dataUrl;
    const finalKb = (dataUrlByteSize(dataUrl) / 1024).toFixed(1);
    const preview = document.getElementById('resizerPreviewImg');
    preview.src = dataUrl;
    preview.style.display = 'block';
    document.getElementById('btnDownloadResized').style.display = 'inline-flex';
    const okTag = dataUrlByteSize(dataUrl) <= maxBytes ? '✅ Under target' : '⚠️ Closest possible';
    document.getElementById('resizerStats').textContent = `${okTag}: ${targetW}×${targetH} px · ${finalKb} KB (was ${schResizerSourceImg.origKb} KB, quality ${Math.round(quality * 100)}%)`;
}

function downloadResizedImage() {
    if (!schResizerOutputDataUrl) return;
    const a = document.createElement('a');
    a.href = schResizerOutputDataUrl;
    a.download = schResizerFileName || 'resized.jpg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast(`Downloaded ${a.download}`);
}


// ===== PART 2: VISIBLE BROWSER FILL-HELPER (ELECTRON IPC + SAFE FALLBACK) =====
function getScholarshipFieldsObject() {
    const fields = {};
    SCH_FIELDS.forEach(f => {
        const el = document.getElementById(`sch_f_${f.key}`);
        if (el) fields[f.key] = el.value.trim();
    });
    return fields;
}

function updateSchPart2ModeUI() {
    const tag = document.getElementById('schPart2ModeTag');
    const fillBtn = document.getElementById('btnSchHelperFill');
    const closeBtn = document.getElementById('btnSchHelperClose');
    const hasElectronHelper = !!(window.kjrDesktop && window.kjrDesktop.scholarship);
    if (tag) {
        tag.textContent = hasElectronHelper ? 'Desktop Helper Ready' : 'Browser/Mobile Mode';
        tag.style.color = hasElectronHelper ? 'var(--accent-green)' : '#fbbf24';
    }
    if (fillBtn) fillBtn.disabled = !hasElectronHelper;
    if (closeBtn) closeBtn.style.display = hasElectronHelper ? 'inline-flex' : 'none';
}

async function schHelperOpenPortal() {
    const status = document.getElementById('schHelperStatus');
    if (window.kjrDesktop && window.kjrDesktop.scholarship) {
        status.textContent = 'Opening scholarship.odisha.gov.in in visible Chrome/Edge window...';
        const res = await window.kjrDesktop.scholarship.openPortal();
        if (res && res.ok) {
            status.textContent = res.message || 'Portal open. Complete Login / OTP / CAPTCHA / eKYC manually, open the Post-Matric form, then click Step 2.';
            showToast('Portal opened! Enter OTP/CAPTCHA manually.');
        } else {
            status.textContent = res?.message || ('Notice: ' + (res?.error || 'Could not open helper browser.'));
            showToast(status.textContent, 4500);
        }
        return;
    }
    window.open('https://scholarship.odisha.gov.in/', '_blank', 'noopener');
    status.textContent = 'Opened portal in a new tab. Use 1-click Copy buttons (or "Copy All Fields"). For automated visible form filling, run KJRSEVA AI Windows Desktop App (.exe).';
}

async function schHelperFillForm() {
    const status = document.getElementById('schHelperStatus');
    if (!(window.kjrDesktop && window.kjrDesktop.scholarship)) {
        showToast('Automated fill-helper runs inside the KJRSEVA AI Windows Desktop App (.exe).', 4200);
        return;
    }
    const fields = getScholarshipFieldsObject();
    status.textContent = 'Scanning visible form fields (skipping OTP, CAPTCHA, Aadhaar, Password & Submit)...';
    const res = await window.kjrDesktop.scholarship.fillVisibleForm(fields);
    if (res && res.ok) {
        const lines = [res.message];
        if (res.filled && res.filled.length) {
            lines.push('', 'Filled:', ...res.filled.map(x => `  • ${x}`));
        }
        if (res.skippedSensitiveCount > 0) {
            lines.push('', `Safety skipped ${res.skippedSensitiveCount} sensitive field(s) (OTP/CAPTCHA/Aadhaar/Password/Submit) for manual entry.`);
        }
        status.textContent = lines.join('\n');
        showToast(`Filled ${res.filledCount} field(s) — review before Final Submit!`);
    } else {
        status.textContent = 'Notice: ' + (res?.error || 'Fill helper failed.');
        showToast(status.textContent, 4200);
    }
}

async function schHelperCloseBrowser() {
    if (window.kjrDesktop && window.kjrDesktop.scholarship) {
        await window.kjrDesktop.scholarship.closeBrowser();
        document.getElementById('schHelperStatus').textContent = 'Helper browser closed.';
        showToast('Helper browser closed.');
    }
}

function copyAllScholarshipFields() {
    const fields = getScholarshipFieldsObject();
    const lines = SCH_FIELDS
        .filter(f => fields[f.key])
        .map(f => `${f.label}: ${fields[f.key]}`);
    if (!lines.length) {
        showToast('No filled fields to copy yet.');
        return;
    }
    copyTextSafely(lines.join('\n')).then(() => {
        showToast(`Copied ${lines.length} verified field(s)!`);
    });
}
