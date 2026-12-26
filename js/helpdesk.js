/* KJRSEVA AI v4.2.0 — Jarvis CX-Style Omnichannel Support & Helpdesk AI Agent
 * Includes: Unified Inbox, Sentiment Badge, SLA & Analytics, Quick Macros,
 * Verified Price List, CSV/TXT Knowledge Importer, Customer History Lookup,
 * Website Chat Widget Generator & Honest Channels Status.
 * Zero existing localStorage keys touched — uses strictly kjrseva_helpdesk_* keys.
 */

const HELPDESK_TICKETS_KEY = 'kjrseva_helpdesk_tickets';
const HELPDESK_FAQS_KEY = 'kjrseva_helpdesk_faqs';
const HELPDESK_SETTINGS_KEY = 'kjrseva_helpdesk_settings';
const HELPDESK_PRICES_KEY = 'kjrseva_helpdesk_prices';
const HELPDESK_MACROS_KEY = 'kjrseva_helpdesk_macros';

const HD_SLA_LIMIT_MIN = 30;

let hdActiveTicketId = null;
let hdFilterChannel = 'all';
let hdSearchQuery = '';

const HD_CHANNEL_META = {
    whatsapp:  { label: 'WhatsApp',   icon: 'fa-brands fa-whatsapp',  color: '#22c55e' },
    website:   { label: 'Website',    icon: 'fa-solid fa-globe',      color: '#38bdf8' },
    facebook:  { label: 'Facebook',   icon: 'fa-brands fa-facebook',  color: '#3b82f6' },
    instagram: { label: 'Instagram',  icon: 'fa-brands fa-instagram', color: '#ec4899' },
    email:     { label: 'Email',      icon: 'fa-solid fa-envelope',   color: '#f59e0b' },
    phone:     { label: 'Phone/Walk', icon: 'fa-solid fa-phone',      color: '#a78bfa' }
};

const HD_SENTIMENT_META = {
    angry:    { label: 'Angry',    color: '#fda4af', bg: 'rgba(244,63,94,0.18)' },
    urgent:   { label: 'Urgent',   color: '#fde68a', bg: 'rgba(245,158,11,0.18)' },
    positive: { label: 'Happy',    color: '#6ee7b7', bg: 'rgba(16,185,129,0.18)' },
    neutral:  { label: 'Neutral',  color: '#94a3b8', bg: 'rgba(148,163,184,0.14)' }
};

function getHdSettings() {
    const defaults = {
        shopName: 'KJR Seva Kendra',
        whatsappNumber: '919090338805',
        replyLang: 'hi',
        greeting: 'Namaste! Welcome to KJR Seva Kendra Support. Ask anything about Aadhaar, PAN, Certificates, Scholarship, or Paints/Pipes/Sanitary.'
    };
    try {
        const raw = localStorage.getItem(HELPDESK_SETTINGS_KEY);
        return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch (e) {
        return defaults;
    }
}

function saveHdSettings() {
    const next = {
        shopName: (document.getElementById('hdShopNameInput')?.value || 'KJR Seva Kendra').trim(),
        whatsappNumber: (document.getElementById('hdWaNumberInput')?.value || '').replace(/\D/g, ''),
        replyLang: document.getElementById('hdReplyLangSelect')?.value || 'hi',
        greeting: (document.getElementById('hdGreetingInput')?.value || '').trim()
    };
    try { localStorage.setItem(HELPDESK_SETTINGS_KEY, JSON.stringify(next)); } catch (e) {}
    showToast('Support bot settings saved!');
    refreshWidgetEmbedCode();
}

function getHdTickets() {
    try {
        const raw = localStorage.getItem(HELPDESK_TICKETS_KEY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
    } catch (e) {
        return [];
    }
}

function setHdTickets(list) {
    try { localStorage.setItem(HELPDESK_TICKETS_KEY, JSON.stringify(list.slice(0, 200))); } catch (e) {}
}

function getHdFaqs() {
    try {
        const raw = localStorage.getItem(HELPDESK_FAQS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (e) {}
    return [
        { q: 'Shop timing / kab khulta hai?', a: 'KJR Seva Kendra is open 9:00 AM to 8:00 PM (Mon–Sat). Please call/WhatsApp before visiting on Sundays.' },
        { q: 'Aadhaar mobile update fee & documents?', a: 'Original Aadhaar card + active mobile number required. Standard UIDAI fee is ₹50.' },
        { q: 'Odisha Post-Matric Scholarship documents?', a: 'Bring Aadhaar, Caste, Income, Residence certificates, Bank Passbook (DBT/NPCI), Last Marksheet, Admission receipt, Photo & Signature.' },
        { q: 'Paints / CPVC pipes GST rate?', a: 'Paints (HSN 3208): commonly 28% GST. CPVC/PVC Pipes (HSN 3917) & Taps (HSN 8481): 18% GST.' }
    ];
}

function setHdFaqs(list) {
    try { localStorage.setItem(HELPDESK_FAQS_KEY, JSON.stringify(list.slice(0, 150))); } catch (e) {}
}

function getHdPrices() {
    try {
        const raw = localStorage.getItem(HELPDESK_PRICES_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (e) {}
    return [
        { item: 'Aadhaar Mobile / Address Update', unit: 'service', price: '₹50', gst: '0% (UIDAI fee)' },
        { item: 'PAN Card New / Correction (NSDL/UTI)', unit: 'service', price: '₹107', gst: 'Incl.' },
        { item: 'PVC / CPVC Pipe (Standard)', unit: 'length', price: 'Ask size/brand', gst: '18%' },
        { item: 'Interior / Exterior Paint', unit: 'liter', price: 'Ask shade/brand', gst: '28%' }
    ];
}

function setHdPrices(list) {
    try { localStorage.setItem(HELPDESK_PRICES_KEY, JSON.stringify(list.slice(0, 200))); } catch (e) {}
}

function getHdMacros() {
    try {
        const raw = localStorage.getItem(HELPDESK_MACROS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
        }
    } catch (e) {}
    return [
        { title: 'Shop Timing', text: 'Namaste {name} ji, {shop} is open 9:00 AM – 8:00 PM (Mon–Sat). Please message before visiting on Sunday. Thank you!' },
        { title: 'Send Docs', text: 'Namaste {name} ji, please share clear photos of your documents here on WhatsApp so we can verify and process your request quickly. — {shop}' },
        { title: 'Scholarship List', text: 'Namaste {name} ji, Odisha Post-Matric Scholarship ke liye Aadhaar, Caste, Income, Residence, Bank Passbook (DBT), Last Marksheet, Admission Receipt, Photo & Signature le aayein. — {shop}' },
        { title: 'Price Quote', text: 'Namaste {name} ji, please send the exact brand, size, and quantity so we can give you the best GST-ready quote right away! — {shop}' }
    ];
}

function setHdMacros(list) {
    try { localStorage.setItem(HELPDESK_MACROS_KEY, JSON.stringify(list.slice(0, 60))); } catch (e) {}
}

function detectSentiment(text) {
    const t = String(text || '').toLowerCase();
    if (/(fraud|cheat|scam|bakwas|worst|useless|angry|gussa|dhokha|police|consumer|refund now|bahut kharab|galat|wrong bill|nahi hua)/.test(t)) return 'angry';
    if (/(urgent|emergency|asap|today|jaldi|abhi|last date|deadline|fail|error|stuck|delay|late|nahi mila|band|problem|complaint)/.test(t)) return 'urgent';
    if (/(thank|thanks|dhanyabad|shukriya|good|great|awesome|bahut accha|nice|happy|perfect|solved)/.test(t)) return 'positive';
    return 'neutral';
}

function classifySupportTicket(text) {
    const t = String(text || '').toLowerCase();
    let intent = 'General Inquiry';
    if (/(aadhaar|aadhar|pan|voter|caste|income|residence|certificate)/.test(t)) intent = 'CSC / Document';
    else if (/(scholarship|post.?matric|mksy|scheme|pm.?kisan)/.test(t)) intent = 'Scholarship / Scheme';
    else if (/(paint|pipe|cpvc|pvc|tap|sanitary|putty|bill|gst|price|rate|quote)/.test(t)) intent = 'Hardware / GST';
    else if (/(refund|wrong|delay|urgent|problem|complaint|fail|error|nahi mila|fraud)/.test(t)) intent = 'Complaint / Issue';

    const sentiment = detectSentiment(t);
    let priority = 'normal';
    if (sentiment === 'angry' || /(urgent|emergency|today|asap|complaint|wrong|fraud|nahi mila|band|error)/.test(t)) priority = 'urgent';
    else if (/(price|rate|quote|bulk|order|scholarship|last date|deadline)/.test(t)) priority = 'high';

    return { intent, priority, sentiment };
}

function computeHdAnalytics(tickets, nowMs = Date.now()) {
    const startOfDay = new Date(nowMs);
    startOfDay.setHours(0, 0, 0, 0);
    const dayStartMs = startOfDay.getTime();

    let openCount = 0;
    let urgentOpen = 0;
    let angryOpen = 0;
    let slaOverdue = 0;
    let resolvedToday = 0;
    let replyTimeSum = 0;
    let replyTimeCount = 0;

    for (const t of (tickets || [])) {
        const created = t.createdAt || t.messages?.[0]?.at || t.updatedAt || nowMs;
        const sent = t.sentiment || detectSentiment(t.messages?.[0]?.text || '');
        const isClosed = t.status === 'resolved';
        if (!isClosed) {
            openCount++;
            if (t.priority === 'urgent' || sent === 'angry') urgentOpen++;
            if (sent === 'angry') angryOpen++;
            if ((nowMs - created) > HD_SLA_LIMIT_MIN * 60000 && t.status === 'open') slaOverdue++;
        } else {
            const resAt = t.resolvedAt || t.updatedAt || created;
            if (resAt >= dayStartMs) resolvedToday++;
        }
        if (t.firstReplyAt && t.firstReplyAt >= created) {
            replyTimeSum += (t.firstReplyAt - created) / 60000;
            replyTimeCount++;
        }
    }

    return {
        total: (tickets || []).length,
        openCount,
        urgentOpen,
        angryOpen,
        slaOverdue,
        resolvedToday,
        avgReplyMin: replyTimeCount ? Math.round(replyTimeSum / replyTimeCount) : null
    };
}

function formatSlaTag(ticket, nowMs = Date.now()) {
    if (ticket.status === 'resolved') return { text: 'Resolved', overdue: false };
    const created = ticket.createdAt || ticket.messages?.[0]?.at || ticket.updatedAt || nowMs;
    const mins = Math.max(0, Math.floor((nowMs - created) / 60000));
    const overdue = ticket.status === 'open' && mins >= HD_SLA_LIMIT_MIN;
    const label = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
    return { text: overdue ? `SLA ${label}` : label, overdue };
}

function openHelpdeskModal() {
    closeSidebarOnMobile();
    const s = getHdSettings();
    const sn = document.getElementById('hdShopNameInput');
    const wa = document.getElementById('hdWaNumberInput');
    const rl = document.getElementById('hdReplyLangSelect');
    const gr = document.getElementById('hdGreetingInput');
    if (sn) sn.value = s.shopName;
    if (wa) wa.value = s.whatsappNumber;
    if (rl) rl.value = s.replyLang;
    if (gr) gr.value = s.greeting;
    renderHdInbox();
    renderHdActiveTicket();
    renderHdFaqs();
    renderHdPrices();
    renderHdMacros();
    refreshWidgetEmbedCode();
    document.getElementById('helpdeskModal').style.display = 'flex';
}

function closeHelpdeskModal() {
    document.getElementById('helpdeskModal').style.display = 'none';
}

function switchHelpdeskTab(tab) {
    ['inbox', 'faqs', 'prices', 'widget', 'channels'].forEach(t => {
        const cap = t.charAt(0).toUpperCase() + t.slice(1);
        document.getElementById(`hdTabBtn${cap}`)?.classList.toggle('active', t === tab);
        document.getElementById(`hdPane${cap}`)?.classList.toggle('active', t === tab);
    });
    if (tab === 'widget') refreshWidgetEmbedCode();
    if (tab === 'prices') renderHdPrices();
    if (tab === 'faqs') { renderHdFaqs(); renderHdMacros(); }
}

function createHdTicket() {
    const name = (document.getElementById('hdNewCustName')?.value || '').trim() || 'Customer';
    const phone = (document.getElementById('hdNewCustPhone')?.value || '').replace(/[^\d+]/g, '');
    const channel = document.getElementById('hdNewChannel')?.value || 'whatsapp';
    const msg = (document.getElementById('hdNewMessage')?.value || '').trim();
    if (!msg) {
        showToast('Paste or type the customer message first.');
        return null;
    }
    const { intent, priority, sentiment } = classifySupportTicket(msg);
    const now = Date.now();
    const ticket = {
        id: 'hd_' + now,
        customerName: name,
        phone,
        channel,
        intent,
        priority,
        sentiment,
        status: 'open', // open | ai_replied | escalated | resolved
        messages: [{ role: 'customer', text: msg, at: now }],
        draftReply: '',
        internalNote: '',
        createdAt: now,
        firstReplyAt: null,
        resolvedAt: null,
        updatedAt: now
    };
    const list = getHdTickets();
    list.unshift(ticket);
    setHdTickets(list);
    hdActiveTicketId = ticket.id;
    document.getElementById('hdNewCustName').value = '';
    document.getElementById('hdNewCustPhone').value = '';
    document.getElementById('hdNewMessage').value = '';
    renderHdInbox();
    renderHdActiveTicket();
    showToast(`Ticket logged · ${intent} · ${sentiment.toUpperCase()}`);
    return ticket;
}

function filterHdChannel(ch) {
    hdFilterChannel = ch || 'all';
    renderHdInbox();
}

function searchHdTickets(query) {
    hdSearchQuery = String(query || '').trim().toLowerCase();
    renderHdInbox();
}

function getCustomerPastTickets(ticket, allTickets) {
    if (!ticket) return [];
    const normPhone = (ticket.phone || '').replace(/\D/g, '').slice(-10);
    const normName = (ticket.customerName || '').trim().toLowerCase();
    return (allTickets || []).filter(t => {
        if (t.id === ticket.id) return false;
        const tp = (t.phone || '').replace(/\D/g, '').slice(-10);
        if (normPhone && normPhone.length >= 6 && tp === normPhone) return true;
        if (!normPhone && normName && normName !== 'customer' && (t.customerName || '').trim().toLowerCase() === normName) return true;
        return false;
    });
}

function renderHdInbox() {
    const listEl = document.getElementById('hdTicketList');
    const statsEl = document.getElementById('hdStatsBar');
    if (!listEl) return;
    const all = getHdTickets();
    const a = computeHdAnalytics(all);

    if (statsEl) {
        statsEl.innerHTML = `
            <div class="hd-kpi-row">
                <div class="hd-kpi"><span>Open</span><strong>${a.openCount}</strong></div>
                <div class="hd-kpi ${a.urgentOpen ? 'warn' : ''}"><span>Urgent / Angry</span><strong>${a.urgentOpen}</strong></div>
                <div class="hd-kpi ${a.slaOverdue ? 'danger' : ''}"><span>SLA &gt;30m</span><strong>${a.slaOverdue}</strong></div>
                <div class="hd-kpi ok"><span>Solved Today</span><strong>${a.resolvedToday}</strong></div>
                <div class="hd-kpi"><span>Avg Reply</span><strong>${a.avgReplyMin === null ? '—' : a.avgReplyMin + 'm'}</strong></div>
            </div>
        `;
    }

    let filtered = hdFilterChannel === 'all' ? all : all.filter(t => t.channel === hdFilterChannel);
    if (hdSearchQuery) {
        filtered = filtered.filter(t => {
            const hay = `${t.customerName} ${t.phone} ${t.intent} ${t.internalNote || ''} ${(t.messages || []).map(m => m.text).join(' ')}`.toLowerCase();
            return hay.includes(hdSearchQuery);
        });
    }

    listEl.innerHTML = '';
    if (!filtered.length) {
        listEl.innerHTML = '<div style="text-align:center;color:#64748b;font-size:0.78rem;padding:18px 8px;">No matching tickets. Log a customer message above or clear search.</div>';
        return;
    }

    filtered.forEach(t => {
        const cm = HD_CHANNEL_META[t.channel] || HD_CHANNEL_META.whatsapp;
        const sentKey = t.sentiment || detectSentiment(t.messages?.[0]?.text || '');
        const sm = HD_SENTIMENT_META[sentKey] || HD_SENTIMENT_META.neutral;
        const sla = formatSlaTag(t);
        const row = document.createElement('div');
        row.className = `hd-ticket-item ${t.id === hdActiveTicketId ? 'active' : ''}`;
        row.onclick = () => { hdActiveTicketId = t.id; renderHdInbox(); renderHdActiveTicket(); };
        const lastMsg = t.messages?.[t.messages.length - 1]?.text || '';
        row.innerHTML = `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <strong style="font-size:0.82rem;color:#f1f5f9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    <i class="${cm.icon}" style="color:${cm.color};margin-right:4px;"></i>${escapeHtml(t.customerName)}
                </strong>
                <span class="hd-badge" style="color:${sm.color};background:${sm.bg};">${escapeHtml(sm.label)}</span>
            </div>
            <div style="font-size:0.73rem;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:3px;">${escapeHtml(lastMsg)}</div>
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.66rem;color:#64748b;margin-top:4px;">
                <span>${escapeHtml(t.intent)}</span>
                <span style="${sla.overdue ? 'color:#fda4af;font-weight:700;' : ''}">${escapeHtml(sla.text)}</span>
            </div>
        `;
        listEl.appendChild(row);
    });
}

function renderHdActiveTicket() {
    const pane = document.getElementById('hdTicketDetail');
    if (!pane) return;
    const all = getHdTickets();
    const ticket = all.find(t => t.id === hdActiveTicketId);
    if (!ticket) {
        pane.innerHTML = '<div style="text-align:center;color:#64748b;font-size:0.82rem;padding:28px 12px;">Select a ticket on the left (or add one above) to draft an AI reply, use macros, or send via WhatsApp.</div>';
        return;
    }
    const cm = HD_CHANNEL_META[ticket.channel] || HD_CHANNEL_META.whatsapp;
    const sentKey = ticket.sentiment || detectSentiment(ticket.messages?.[0]?.text || '');
    const sm = HD_SENTIMENT_META[sentKey] || HD_SENTIMENT_META.neutral;
    const sla = formatSlaTag(ticket);
    const past = getCustomerPastTickets(ticket, all);

    const threadHtml = (ticket.messages || []).map(m =>
        `<div style="padding:7px 10px;border-radius:8px;margin-bottom:6px;font-size:0.8rem;background:${m.role === 'customer' ? '#141720' : 'rgba(16,185,129,0.12)'};border:1px solid ${m.role === 'customer' ? 'var(--border-color)' : 'rgba(16,185,129,0.3)'};">
            <strong style="font-size:0.67rem;text-transform:uppercase;color:${m.role === 'customer' ? '#38bdf8' : '#34d399'};">${m.role === 'customer' ? escapeHtml(ticket.customerName) : 'Support Agent'}</strong>
            <div style="margin-top:2px;white-space:pre-wrap;">${escapeHtml(m.text)}</div>
        </div>`
    ).join('');

    const macroChips = getHdMacros().map((m, idx) =>
        `<button type="button" class="subagent-chip" onclick="applyHdMacro(${idx},'${escapeHtml(ticket.id)}')">${escapeHtml(m.title)}</button>`
    ).join('');

    const pastHtml = past.length ? `
        <details class="hd-past-box">
            <summary><i class="fa-solid fa-clock-rotate-left"></i> Past Customer History (${past.length})</summary>
            ${past.map(p => `<div class="hd-past-row">
                <strong>${escapeHtml(p.intent)} · ${escapeHtml(p.status.replace('_', ' '))}</strong>
                <div>${escapeHtml((p.messages?.[0]?.text || '').slice(0, 90))}</div>
                ${p.internalNote ? `<div style="color:#fcd34d;font-size:0.7rem;">Note: ${escapeHtml(p.internalNote)}</div>` : ''}
            </div>`).join('')}
        </details>
    ` : '';

    pane.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
            <div>
                <strong style="font-size:0.9rem;"><i class="${cm.icon}" style="color:${cm.color};margin-right:6px;"></i>${escapeHtml(ticket.customerName)}</strong>
                <span class="hd-badge" style="color:${sm.color};background:${sm.bg};margin-left:6px;">${escapeHtml(sm.label)}</span>
                <span class="hd-badge" style="margin-left:4px;${sla.overdue ? 'color:#fda4af;background:rgba(244,63,94,0.18);' : 'color:#94a3b8;background:rgba(148,163,184,0.14);'}">${escapeHtml(sla.text)}</span>
                <div style="font-size:0.71rem;color:#94a3b8;margin-top:2px;">${escapeHtml(ticket.phone || 'No phone')} · ${escapeHtml(ticket.intent)}</div>
            </div>
            <div style="display:flex;gap:4px;">
                <button type="button" class="mini-btn" onclick="updateHdTicketStatus('${escapeHtml(ticket.id)}','escalated')" title="Escalate to human"><i class="fa-solid fa-user-shield"></i> Escalate</button>
                <button type="button" class="mini-btn" onclick="updateHdTicketStatus('${escapeHtml(ticket.id)}','resolved')" title="Mark resolved"><i class="fa-solid fa-check"></i> Resolve</button>
                <button type="button" class="mini-btn danger" onclick="deleteHdTicket('${escapeHtml(ticket.id)}')" title="Delete ticket"><i class="fa-regular fa-trash-can"></i></button>
            </div>
        </div>
        ${pastHtml}
        <div style="max-height:115px;overflow-y:auto;margin-bottom:8px;">${threadHtml}</div>
        <div class="hd-macro-strip">${macroChips}</div>
        <label style="font-size:0.72rem;font-weight:600;color:var(--text-muted);display:block;margin:6px 0 4px;">AI Support Reply Draft</label>
        <textarea class="form-input" id="hdDraftReplyBox" rows="3" style="font-size:0.82rem;margin-bottom:6px;" placeholder="Pick a macro chip above, click 'Generate AI Reply', or type...">${escapeHtml(ticket.draftReply || '')}</textarea>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
            <button type="button" class="mini-btn primary" id="btnHdGenReply" onclick="generateHdAiReply('${escapeHtml(ticket.id)}')"><i class="fa-solid fa-wand-magic-sparkles"></i> Generate AI Reply</button>
            <button type="button" class="mini-btn" onclick="sendHdReplyViaWhatsApp('${escapeHtml(ticket.id)}')"><i class="fa-brands fa-whatsapp" style="color:#22c55e;"></i> Send WhatsApp</button>
            <button type="button" class="mini-btn" onclick="copyHdDraftReply()"><i class="fa-regular fa-copy"></i> Copy</button>
        </div>
        <div style="display:flex;gap:6px;">
            <input type="text" class="form-input" id="hdInternalNoteBox" value="${escapeHtml(ticket.internalNote || '')}" placeholder="Internal staff note (private)..." style="padding:6px 8px;font-size:0.76rem;">
            <button type="button" class="mini-btn" onclick="saveHdInternalNote('${escapeHtml(ticket.id)}')">Save Note</button>
        </div>
    `;
}

function applyHdMacro(idx, ticketId) {
    const macro = getHdMacros()[idx];
    const all = getHdTickets();
    const ticket = all.find(t => t.id === ticketId);
    if (!macro || !ticket) return;
    const settings = getHdSettings();
    const filled = macro.text
        .replace(/\{name\}/g, ticket.customerName || 'Customer')
        .replace(/\{shop\}/g, settings.shopName || 'KJR Seva Kendra');
    const box = document.getElementById('hdDraftReplyBox');
    if (box) box.value = filled;
    ticket.draftReply = filled;
    ticket.updatedAt = Date.now();
    setHdTickets(all);
    showToast(`Applied macro: ${macro.title}`);
}

function matchBestFaq(query) {
    const q = String(query || '').toLowerCase();
    const faqs = getHdFaqs();
    let best = null;
    let bestScore = 0;
    const words = q.replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length >= 3);
    for (const f of faqs) {
        const hay = `${f.q} ${f.a}`.toLowerCase();
        let score = 0;
        for (const w of words) {
            if (hay.includes(w)) score++;
        }
        if (score > bestScore) {
            bestScore = score;
            best = f;
        }
    }
    return bestScore >= 1 ? best : null;
}

function matchBestPrice(query) {
    const q = String(query || '').toLowerCase();
    const prices = getHdPrices();
    let best = null;
    let bestScore = 0;
    const words = q.replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length >= 3);
    for (const p of prices) {
        const hay = `${p.item} ${p.unit} ${p.price}`.toLowerCase();
        let score = 0;
        for (const w of words) {
            if (hay.includes(w)) score++;
        }
        if (score > bestScore) {
            bestScore = score;
            best = p;
        }
    }
    return bestScore >= 1 ? best : null;
}

async function generateHdAiReply(ticketId) {
    const all = getHdTickets();
    const ticket = all.find(t => t.id === ticketId);
    if (!ticket) return;
    const btn = document.getElementById('btnHdGenReply');
    const box = document.getElementById('hdDraftReplyBox');
    if (btn) btn.disabled = true;
    if (box) box.value = 'Drafting AI support reply...';

    const settings = getHdSettings();
    const lastCustomerMsg = [...ticket.messages].reverse().find(m => m.role === 'customer')?.text || '';
    const matchedFaq = matchBestFaq(lastCustomerMsg);
    const matchedPrice = matchBestPrice(lastCustomerMsg);
    const faqCtx = getHdFaqs().map(f => `Q: ${f.q}\nA: ${f.a}`).join('\n\n');
    const priceCtx = getHdPrices().map(p => `- ${p.item}: ${p.price} / ${p.unit} (GST: ${p.gst})`).join('\n');
    const langName = settings.replyLang === 'hi' ? 'polite conversational Hindi (हिन्दी)' : settings.replyLang === 'or' ? 'polite Odia (ଓଡ଼ିଆ)' : 'polite clear English';
    const sent = ticket.sentiment || detectSentiment(lastCustomerMsg);

    let fallbackBody = matchedFaq ? matchedFaq.a : '';
    if (matchedPrice) {
        const priceLine = `${matchedPrice.item}: ${matchedPrice.price} per ${matchedPrice.unit} (GST: ${matchedPrice.gst})`;
        fallbackBody = fallbackBody ? `${fallbackBody}\nRate: ${priceLine}` : `Verified rate — ${priceLine}.`;
    }
    const offlineReply = fallbackBody
        ? `Namaste ${ticket.customerName} ji,\n\n${fallbackBody}\n\n— ${settings.shopName}`
        : `Namaste ${ticket.customerName} ji,\n\nThank you for contacting ${settings.shopName}! We received your message regarding "${lastCustomerMsg.slice(0, 60)}". Our team will assist you right away. Please share any document/reference details if needed.\n\n— ${settings.shopName}`;

    try {
        const modelVal = document.getElementById('modelSelector')?.value || 'mock:kjrseva-offline';
        const { provider, modelName } = parseModelValue(modelVal);
        let reply = offlineReply;
        if (provider !== 'mock') {
            const toneNote = sent === 'angry' ? 'The customer sounds upset — start with a calm, sincere apology and offer immediate human help.' : '';
            const sysPrompt = `You are the Jarvis-style omnichannel customer support AI agent for "${settings.shopName}".
Reply warmly, accurately, and concisely (3–5 short lines max, ready for WhatsApp/DM) in ${langName}. ${toneNote}
Use ONLY verified facts from the FAQ & Price List below (do NOT invent prices or promises):

=== FAQS ===
${faqCtx}

=== VERIFIED PRICE LIST ===
${priceCtx}

If unsure or complaint is urgent, politely offer handoff to a human staff member.`;
            const res = await callProviderWithFallback(provider, modelName, [{ role: 'user', content: `Channel: ${ticket.channel}\nCustomer: ${ticket.customerName}\nSentiment: ${sent}\nMessage: ${lastCustomerMsg}` }], 'business_writer', sysPrompt);
            reply = res.text;
        }
        ticket.draftReply = reply;
        ticket.status = 'ai_replied';
        if (!ticket.firstReplyAt) ticket.firstReplyAt = Date.now();
        ticket.updatedAt = Date.now();
        setHdTickets(all);
        if (box) box.value = reply;
        renderHdInbox();
        showToast('AI reply drafted! Review before sending.');
    } catch (e) {
        ticket.draftReply = offlineReply;
        if (!ticket.firstReplyAt) ticket.firstReplyAt = Date.now();
        setHdTickets(all);
        if (box) box.value = offlineReply;
        showToast('Used FAQ/Price fallback reply: ' + e.message, 3800);
    } finally {
        if (btn) btn.disabled = false;
    }
}

function sendHdReplyViaWhatsApp(ticketId) {
    const all = getHdTickets();
    const ticket = all.find(t => t.id === ticketId);
    if (!ticket) return;
    const reply = (document.getElementById('hdDraftReplyBox')?.value || ticket.draftReply || '').trim();
    if (!reply) return showToast('Generate or type a reply first.');
    const now = Date.now();
    ticket.draftReply = reply;
    ticket.messages.push({ role: 'agent', text: reply, at: now });
    ticket.status = 'resolved';
    if (!ticket.firstReplyAt) ticket.firstReplyAt = now;
    ticket.resolvedAt = now;
    ticket.updatedAt = now;
    setHdTickets(all);
    const digits = (ticket.phone || '').replace(/\D/g, '');
    const waPhone = digits.length === 10 ? '91' + digits : digits;
    const url = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(reply)}`
        : `https://wa.me/?text=${encodeURIComponent(reply)}`;
    window.open(url, '_blank', 'noopener');
    renderHdInbox();
    renderHdActiveTicket();
    showToast('Opened WhatsApp with pre-filled reply!');
}

function copyHdDraftReply() {
    const txt = (document.getElementById('hdDraftReplyBox')?.value || '').trim();
    if (!txt) return showToast('Nothing to copy.');
    copyTextSafely(txt).then(() => showToast('Support reply copied!'));
}

function updateHdTicketStatus(ticketId, status) {
    const all = getHdTickets();
    const ticket = all.find(t => t.id === ticketId);
    if (!ticket) return;
    ticket.status = status;
    if (status === 'resolved') ticket.resolvedAt = Date.now();
    ticket.updatedAt = Date.now();
    setHdTickets(all);
    renderHdInbox();
    renderHdActiveTicket();
    showToast(`Ticket marked: ${status.replace('_', ' ')}`);
}

function saveHdInternalNote(ticketId) {
    const all = getHdTickets();
    const ticket = all.find(t => t.id === ticketId);
    if (!ticket) return;
    ticket.internalNote = (document.getElementById('hdInternalNoteBox')?.value || '').trim();
    ticket.updatedAt = Date.now();
    setHdTickets(all);
    renderHdInbox();
    showToast('Internal staff note saved.');
}

function deleteHdTicket(ticketId) {
    setHdTickets(getHdTickets().filter(t => t.id !== ticketId));
    if (hdActiveTicketId === ticketId) hdActiveTicketId = null;
    renderHdInbox();
    renderHdActiveTicket();
}

/* ===== FAQS & MACROS ===== */
function renderHdFaqs() {
    const el = document.getElementById('hdFaqList');
    if (!el) return;
    const faqs = getHdFaqs();
    el.innerHTML = '';
    faqs.forEach((f, idx) => {
        const card = document.createElement('div');
        card.className = 'hd-faq-card';
        const info = document.createElement('div');
        info.innerHTML = `<strong style="font-size:0.82rem;color:#38bdf8;">Q: ${escapeHtml(f.q)}</strong><div style="font-size:0.78rem;color:#cbd5e1;margin-top:2px;">A: ${escapeHtml(f.a)}</div>`;
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'mini-btn danger';
        del.style.padding = '4px 8px';
        del.innerHTML = '<i class="fa-regular fa-trash-can"></i>';
        del.onclick = () => {
            const list = getHdFaqs();
            list.splice(idx, 1);
            setHdFaqs(list);
            renderHdFaqs();
            refreshWidgetEmbedCode();
        };
        card.appendChild(info);
        card.appendChild(del);
        el.appendChild(card);
    });
}

function addHdFaq() {
    const q = (document.getElementById('hdNewFaqQ')?.value || '').trim();
    const a = (document.getElementById('hdNewFaqA')?.value || '').trim();
    if (!q || !a) return showToast('Enter both Question and Answer.');
    const list = getHdFaqs();
    list.unshift({ q, a });
    setHdFaqs(list);
    document.getElementById('hdNewFaqQ').value = '';
    document.getElementById('hdNewFaqA').value = '';
    renderHdFaqs();
    refreshWidgetEmbedCode();
    showToast('FAQ added to Support Bot Knowledge Base!');
}

function renderHdMacros() {
    const el = document.getElementById('hdMacroList');
    if (!el) return;
    const macros = getHdMacros();
    el.innerHTML = '';
    macros.forEach((m, idx) => {
        const card = document.createElement('div');
        card.className = 'hd-faq-card';
        const info = document.createElement('div');
        info.innerHTML = `<strong style="font-size:0.8rem;color:#e2e8f0;">${escapeHtml(m.title)}</strong><div style="font-size:0.75rem;color:#94a3b8;margin-top:2px;">${escapeHtml(m.text)}</div>`;
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'mini-btn danger';
        del.style.padding = '4px 8px';
        del.innerHTML = '<i class="fa-regular fa-trash-can"></i>';
        del.onclick = () => {
            const list = getHdMacros();
            list.splice(idx, 1);
            setHdMacros(list);
            renderHdMacros();
            renderHdActiveTicket();
        };
        card.appendChild(info);
        card.appendChild(del);
        el.appendChild(card);
    });
}

function addHdMacro() {
    const title = (document.getElementById('hdNewMacroTitle')?.value || '').trim();
    const text = (document.getElementById('hdNewMacroText')?.value || '').trim();
    if (!title || !text) return showToast('Enter both Macro Title and Reply Text.');
    const list = getHdMacros();
    list.unshift({ title, text });
    setHdMacros(list);
    document.getElementById('hdNewMacroTitle').value = '';
    document.getElementById('hdNewMacroText').value = '';
    renderHdMacros();
    renderHdActiveTicket();
    showToast('Quick Reply Macro saved!');
}

/* ===== VERIFIED PRICE LIST ===== */
function renderHdPrices() {
    const el = document.getElementById('hdPriceList');
    if (!el) return;
    const prices = getHdPrices();
    el.innerHTML = '';
    if (!prices.length) {
        el.innerHTML = '<div style="text-align:center;color:#64748b;font-size:0.78rem;padding:12px;">No items yet. Add products/services or import a CSV file.</div>';
        return;
    }
    prices.forEach((p, idx) => {
        const row = document.createElement('div');
        row.className = 'hd-price-row';
        const info = document.createElement('div');
        info.innerHTML = `<strong style="font-size:0.82rem;color:#f1f5f9;">${escapeHtml(p.item)}</strong>
            <div style="font-size:0.74rem;color:#94a3b8;">${escapeHtml(p.price)} / ${escapeHtml(p.unit)} · GST: ${escapeHtml(p.gst)}</div>`;
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'mini-btn danger';
        del.style.padding = '4px 8px';
        del.innerHTML = '<i class="fa-regular fa-trash-can"></i>';
        del.onclick = () => {
            const list = getHdPrices();
            list.splice(idx, 1);
            setHdPrices(list);
            renderHdPrices();
            refreshWidgetEmbedCode();
        };
        row.appendChild(info);
        row.appendChild(del);
        el.appendChild(row);
    });
}

function addHdPrice() {
    const item = (document.getElementById('hdNewPriceItem')?.value || '').trim();
    const unit = (document.getElementById('hdNewPriceUnit')?.value || 'unit').trim();
    const price = (document.getElementById('hdNewPriceVal')?.value || '').trim();
    const gst = (document.getElementById('hdNewPriceGst')?.value || '18%').trim();
    if (!item || !price) return showToast('Enter Item Name and Price.');
    const list = getHdPrices();
    list.unshift({ item, unit, price, gst });
    setHdPrices(list);
    document.getElementById('hdNewPriceItem').value = '';
    document.getElementById('hdNewPriceVal').value = '';
    renderHdPrices();
    refreshWidgetEmbedCode();
    showToast('Price added to verified rate list!');
}

/* ===== CSV / TXT KNOWLEDGE IMPORTER ===== */
function parseCsvLine(line) {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
            else inQuotes = !inQuotes;
        } else if (ch === ',' && !inQuotes) {
            out.push(cur.trim());
            cur = '';
        } else {
            cur += ch;
        }
    }
    out.push(cur.trim());
    return out;
}

function parseHdKnowledgeText(text, target = 'auto') {
    const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const addedFaqs = [];
    const addedPrices = [];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        // Support "Q: ... | A: ..." format
        if (/^q\s*[:\-]/i.test(line) && /\|\s*a\s*[:\-]/i.test(line)) {
            const parts = line.split('|');
            const q = parts[0].replace(/^q\s*[:\-]\s*/i, '').trim();
            const a = parts.slice(1).join('|').replace(/^a\s*[:\-]\s*/i, '').trim();
            if (q && a) addedFaqs.push({ q, a });
            continue;
        }
        const cols = parseCsvLine(line);
        if (i === 0 && /^(question|q|item|product|service)$/i.test(cols[0])) continue; // skip header
        if (target === 'prices' || (target === 'auto' && cols.length >= 3)) {
            if (cols[0] && cols[2]) {
                addedPrices.push({ item: cols[0], unit: cols[1] || 'unit', price: cols[2], gst: cols[3] || 'Incl.' });
            } else if (cols[0] && cols[1]) {
                addedPrices.push({ item: cols[0], unit: 'unit', price: cols[1], gst: 'Incl.' });
            }
        } else if (cols.length >= 2 && cols[0] && cols[1]) {
            addedFaqs.push({ q: cols[0], a: cols.slice(1).join(', ') });
        }
    }
    return { addedFaqs, addedPrices };
}

function importHdKnowledgeFile(event, target = 'auto') {
    const file = event?.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        const { addedFaqs, addedPrices } = parseHdKnowledgeText(String(reader.result || ''), target);
        if (addedFaqs.length) setHdFaqs([...addedFaqs, ...getHdFaqs()]);
        if (addedPrices.length) setHdPrices([...addedPrices, ...getHdPrices()]);
        renderHdFaqs();
        renderHdPrices();
        refreshWidgetEmbedCode();
        event.target.value = '';
        showToast(`Imported ${addedFaqs.length} FAQs & ${addedPrices.length} prices!`, 3400);
    };
    reader.readAsText(file, 'utf-8');
}

/* ===== EMBEDDABLE WEBSITE CHAT WIDGET ===== */
function buildWebsiteWidgetHtml() {
    const s = getHdSettings();
    const faqCombined = [
        ...getHdFaqs(),
        ...getHdPrices().map(p => ({ q: p.item, a: `${p.item}: ${p.price} per ${p.unit} (GST: ${p.gst})` }))
    ];
    const safeFaqs = JSON.stringify(faqCombined).replace(/</g, '\\u003c');
    const safeName = JSON.stringify(s.shopName).replace(/</g, '\\u003c');
    const safeGreeting = JSON.stringify(s.greeting).replace(/</g, '\\u003c');
    const safeWa = JSON.stringify(s.whatsappNumber || '');
    return `<!-- KJRSEVA AI Support Chat Widget (Jarvis CX-Style) -->
<div id="kjr-widget-root"></div>
<script>
(function(){
  var NAME=${safeName}, GREET=${safeGreeting}, WA=${safeWa}, FAQS=${safeFaqs};
  var btn=document.createElement('button');
  btn.textContent='💬 Help';
  btn.style.cssText='position:fixed;right:18px;bottom:18px;z-index:99999;background:#38bdf8;color:#0f1117;border:none;border-radius:999px;padding:12px 18px;font-weight:700;font-size:14px;cursor:pointer;box-shadow:0 8px 25px rgba(0,0,0,.35);';
  var box=document.createElement('div');
  box.style.cssText='display:none;position:fixed;right:18px;bottom:74px;width:320px;max-width:92vw;height:420px;background:#141720;color:#f1f5f9;border:1px solid #262c3b;border-radius:16px;z-index:99999;flex-direction:column;overflow:hidden;box-shadow:0 16px 40px rgba(0,0,0,.55);font-family:system-ui,sans-serif;';
  box.innerHTML='<div style="padding:12px 14px;background:#1a1e29;font-weight:700;display:flex;justify-content:space-between;align-items:center;"><span>'+NAME+'</span><span id="kjr-w-close" style="cursor:pointer;">&times;</span></div><div id="kjr-w-log" style="flex:1;overflow-y:auto;padding:10px;font-size:13px;"></div><div style="display:flex;gap:6px;padding:8px;border-top:1px solid #262c3b;"><input id="kjr-w-in" placeholder="Ask a question or rate..." style="flex:1;background:#1a1e29;border:1px solid #262c3b;color:#fff;padding:8px;border-radius:8px;font-size:13px;"><button id="kjr-w-send" style="background:#38bdf8;color:#0f1117;border:none;border-radius:8px;padding:0 12px;font-weight:700;cursor:pointer;">Send</button></div>';
  document.body.appendChild(btn); document.body.appendChild(box);
  var log=box.querySelector('#kjr-w-log'), inp=box.querySelector('#kjr-w-in');
  function add(who,txt){var d=document.createElement('div');d.style.cssText='margin:6px 0;padding:8px 10px;border-radius:10px;background:'+(who==='bot'?'#1a1e29':'#1e293b')+';';d.textContent=txt;log.appendChild(d);log.scrollTop=log.scrollHeight;}
  add('bot',GREET);
  function reply(q){var ql=q.toLowerCase(),best=null,bs=0;FAQS.forEach(function(f){var s=0;ql.split(/\\s+/).forEach(function(w){if(w.length>2&&(f.q+' '+f.a).toLowerCase().indexOf(w)>=0)s++;});if(s>bs){bs=s;best=f;}});if(best)add('bot',best.a);else{add('bot','Thanks! Tap WhatsApp to chat directly with our team.');if(WA){var a=document.createElement('a');a.href='https://wa.me/'+WA+'?text='+encodeURIComponent(q);a.target='_blank';a.textContent='📲 Chat on WhatsApp';a.style.cssText='display:inline-block;margin:4px 0;color:#22c55e;font-weight:700;text-decoration:none;';log.appendChild(a);}}}
  function send(){var v=inp.value.trim();if(!v)return;add('me',v);inp.value='';setTimeout(function(){reply(v);},250);}
  btn.onclick=function(){box.style.display=box.style.display==='flex'?'none':'flex';};
  box.querySelector('#kjr-w-close').onclick=function(){box.style.display='none';};
  box.querySelector('#kjr-w-send').onclick=send;
  inp.onkeydown=function(e){if(e.key==='Enter')send();};
})();
<\/script>`;
}

function refreshWidgetEmbedCode() {
    const out = document.getElementById('hdWidgetCodeBox');
    if (out) out.value = buildWebsiteWidgetHtml();
}

function copyWidgetEmbedCode() {
    const code = buildWebsiteWidgetHtml();
    copyTextSafely(code).then(() => showToast('Website chat widget code copied! Paste into Blogger/WordPress/HTML.'));
}

function previewWebsiteWidget() {
    const demo = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;padding:24px;"><h2>Demo Website Page</h2><p>Click the <strong>💬 Help</strong> button at the bottom-right to test your FAQ + Price List support widget!</p>${buildWebsiteWidgetHtml()}</body></html>`;
    openLivePreview(demo);
}
