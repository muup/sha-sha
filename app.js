// SHA Claims Pre-Check — app.js
// Mode: n8n + Gemini AI only

// ─── Session State ──────────────────────────────────────────────────────────
let stats = { approved: 0, flagged: 0, total: 0, value: 0 };


// ─── n8n Config ─────────────────────────────────────────────────────────────
const N8N_WEBHOOK = 'http://localhost:5678/webhook/sha-precheck';
let n8nOnline = false;

async function checkN8nStatus() {
    const badge = document.getElementById('n8n-status-badge');
    const btn   = document.getElementById('run-check-btn');
    try {
        // Use n8n's built-in health endpoint — never touches the webhook
        const res = await fetch('http://localhost:5678/healthz', {
            method: 'GET',
            signal: AbortSignal.timeout(2500)
        });
        n8nOnline = res.ok; // returns 200 when n8n is up
    } catch {
        n8nOnline = false;
    }

    if (n8nOnline) {
        badge.textContent = '⬤ n8n Online';
        badge.className   = 'tstat online';
        if (btn) btn.disabled = false;
    } else {
        badge.textContent = '⬤ n8n Offline';
        badge.className   = 'tstat offline';
        if (btn) btn.disabled = true;
    }
}

checkN8nStatus();
setInterval(checkN8nStatus, 15000);

// ─── Preset Data ────────────────────────────────────────────────────────────
const presets = {
    'malaria-ok': {
        patientId: 'SHA-887712', age: 32, gender: 'Female',
        facilityLevel: 'Level 2', packageTier: 'Outpatient Services',
        diagnosis: 'B50.9|Plasmodium falciparum malaria, unspecified',
        procedure: 'Malaria Rapid Diagnostic Test (mRDT)',
        cost: 1100, preAuthCode: '', recentVisits: '0'
    },
    'referral-error': {
        patientId: 'SHA-443322', age: 45, gender: 'Male',
        facilityLevel: 'Level 4', packageTier: 'Outpatient Services',
        diagnosis: 'Z00.0|Encounter for general adult medical examination',
        procedure: 'Outpatient Consultation',
        cost: 1800, preAuthCode: '', recentVisits: '0'
    },
    'dialysis-limit': {
        patientId: 'SHA-992838', age: 61, gender: 'Male',
        facilityLevel: 'Level 4', packageTier: 'Renal Care',
        diagnosis: 'N18.5|Chronic kidney disease, stage 5 (End-stage)',
        procedure: 'Haemodialysis Session',
        cost: 9500, preAuthCode: '', recentVisits: '2'
    },
    'specialist-no-auth': {
        patientId: 'SHA-556677', age: 38, gender: 'Female',
        facilityLevel: 'Level 5', packageTier: 'Outpatient Services',
        diagnosis: 'I10|Essential (primary) hypertension',
        procedure: 'Specialist Consultation',
        cost: 4000, preAuthCode: '', recentVisits: '0'
    },
    'normal-delivery-ok': {
        patientId: 'SHA-112233', age: 27, gender: 'Female',
        facilityLevel: 'Level 3', packageTier: 'Maternity Services',
        diagnosis: 'O80|Normal full-term delivery',
        procedure: 'Normal Delivery Care Package',
        cost: 9000, preAuthCode: '', recentVisits: '0'
    }
};

// ─── Set default date ────────────────────────────────────────────────────────
document.getElementById('visit-date').valueAsDate = new Date();

// ─── Sidebar Navigation ──────────────────────────────────────────────────────
const breadcrumbLabels = {
    'dashboard': 'Dashboard',
    'new-claim': 'New Claim',
    'rules':     'SHA Ruleset',
    'log':       'Claims Log',
};

function switchView(key) {
    document.querySelectorAll('.nav-item[data-view]').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
    document.querySelector(`.nav-item[data-view="${key}"]`)?.classList.add('active');
    document.getElementById(`view-${key}`)?.classList.add('active');
    document.getElementById('breadcrumb').textContent = breadcrumbLabels[key] || key;
}

document.querySelectorAll('.nav-item[data-view]').forEach(el => {
    el.addEventListener('click', e => { e.preventDefault(); switchView(el.dataset.view); });
});

// ─── Rules Tabs ──────────────────────────────────────────────────────────────
document.querySelectorAll('.rtab').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.rtab').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.rtab-pane').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(`rtab-${btn.dataset.rtab}`)?.classList.add('active');
    });
});

// ─── Demo Preset Modal ────────────────────────────────────────────────────────
const presetModal    = document.getElementById('preset-modal');
const loadPresetsBtn = document.getElementById('load-presets-btn');
const closeModalBtn  = document.getElementById('close-modal-btn');

loadPresetsBtn?.addEventListener('click', () => presetModal.classList.remove('hidden'));
closeModalBtn?.addEventListener('click',  () => presetModal.classList.add('hidden'));
presetModal?.addEventListener('click', e => { if (e.target === presetModal) presetModal.classList.add('hidden'); });

document.querySelectorAll('.preset-row[data-preset]').forEach(row => {
    row.addEventListener('click', () => {
        const data = presets[row.dataset.preset];
        if (!data) return;

        document.getElementById('patient-id').value     = data.patientId;
        document.getElementById('patient-age').value    = data.age;
        document.getElementById('patient-gender').value = data.gender;
        document.getElementById('facility-level').value = data.facilityLevel;
        document.getElementById('package-tier').value   = data.packageTier;

        const diagSelect = document.getElementById('diagnosis');
        const prefix = data.diagnosis.split('|')[0];
        for (const opt of diagSelect.options) {
            if (opt.value.startsWith(prefix)) { diagSelect.value = opt.value; break; }
        }

        document.getElementById('procedure').value      = data.procedure;
        document.getElementById('cost').value           = data.cost;
        document.getElementById('pre-auth-code').value  = data.preAuthCode;
        document.getElementById('recent-visits').value  = data.recentVisits;

        presetModal.classList.add('hidden');
        showToast(`Loaded: ${row.querySelector('.preset-name').textContent}`);
    });
});

// ─── Log Actions ─────────────────────────────────────────────────────────────
document.getElementById('clear-log-btn')?.addEventListener('click', () => {
    document.getElementById('claims-table-body').innerHTML = '';
    showToast('Log cleared');
});

document.getElementById('export-csv-btn')?.addEventListener('click', () => {
    const body = document.getElementById('claims-table-body');
    let csv = 'Timestamp,Patient ID,Facility,Diagnosis,Procedure,Cost,Status,Reason/Fix\n';
    body.querySelectorAll('tr').forEach(row => {
        const cols = row.querySelectorAll('td');
        if (cols.length > 0) {
            csv += Array.from(cols).map(c => `"${c.innerText.replace(/"/g,'""')}"`).join(',') + '\n';
        }
    });
    const a = Object.assign(document.createElement('a'), {
        href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
        download: `sha_claims_${Date.now()}.csv`
    });
    a.click();
    showToast('CSV exported');
});

// ─── n8n Webhook Call ────────────────────────────────────────────────────────
async function callN8nWebhook(claim) {
    let res;
    try {
        res = await fetch(N8N_WEBHOOK, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(claim)
        });
    } catch (networkErr) {
        // CORS or network failure
        throw new Error(
            'Cannot reach n8n. This is usually a CORS issue.\n' +
            'Fix: restart n8n with this command:\n' +
            'set N8N_CORS_ORIGIN=* && npx n8n start'
        );
    }

    if (res.status === 404) {
        throw new Error('Workflow not active. Go to n8n → open the workflow → flip the Active toggle ON.');
    }

    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`n8n error (HTTP ${res.status}): ${text.slice(0, 200)}`);
    }

    const data = await res.json();
    const item = Array.isArray(data) ? data[0] : data;

    // Gemini failed inside n8n (workflow ran but no valid result)
    if (!item || (!('status' in item) && !('likely_approved' in item))) {
        throw new Error('n8n returned an unexpected response. Check the Gemini API key in your n8n workflow.');
    }

    const approved = item.status === 'Approved' || item.likely_approved === true;
    return {
        approved,
        reason: approved
            ? 'Claim complies with all SHA Benefits package requirements.'
            : (item.rejection_reason || item.reason || 'Flagged by Gemini AI.'),
        fix: approved
            ? 'Claim is ready for SHA Portal submission.'
            : (item.remedy || item.suggested_fix || 'Review claim details.')
    };
}

// ─── Form Submit ──────────────────────────────────────────────────────────────
const claimForm   = document.getElementById('claim-form');
const runCheckBtn = document.getElementById('run-check-btn');

claimForm?.addEventListener('submit', async e => {
    e.preventDefault();

    if (!n8nOnline) {
        showToast('n8n is offline. Please start n8n first.');
        return;
    }

    runCheckBtn.disabled = true;
    runCheckBtn.innerHTML = 'Sending to n8n…';

    const patientId     = document.getElementById('patient-id').value.trim();
    const visitDate     = document.getElementById('visit-date').value;
    const age           = parseInt(document.getElementById('patient-age').value);
    const gender        = document.getElementById('patient-gender').value;
    const facilityLevel = document.getElementById('facility-level').value;
    const packageTier   = document.getElementById('package-tier').value;
    const [diagnosisCode, diagnosisText] = document.getElementById('diagnosis').value.split('|');
    const procedure     = document.getElementById('procedure').value;
    const cost          = parseInt(document.getElementById('cost').value);
    const preAuthCode   = document.getElementById('pre-auth-code').value.trim();
    const recentVisits  = parseInt(document.getElementById('recent-visits').value);
    const apiKey        = document.getElementById('gemini-api-key').value.trim();

    if (!apiKey) throw new Error('Please enter your Gemini API key in the "AI Auditor Configuration" section.');

    try {
        if (!patientId.startsWith('SHA-')) throw new Error('Patient ID must start with "SHA-"');
        if (isNaN(cost) || cost <= 0)       throw new Error('Claim cost must be a positive number');

        const claim  = { patientId, visitDate, age, gender, facilityLevel, packageTier, diagnosisCode, diagnosisText, procedure, cost, preAuthCode, recentVisits, apiKey };
        const result = await callN8nWebhook(claim);

        // Update stats
        stats.total++;
        stats.value += cost;
        if (result.approved) stats.approved++; else stats.flagged++;
        updateStats();

        showResult(result, patientId, facilityLevel, diagnosisCode, cost, visitDate);
        addTableRow(patientId, facilityLevel, diagnosisCode, procedure, cost, result.approved, result.reason, result.fix);
        if (!result.approved) triggerSMS(patientId, result.reason, result.fix);

        switchView('dashboard');
        showToast(result.approved ? '✓ Approved — via n8n + Gemini' : '⚠ Flagged — via n8n + Gemini');

    } catch (err) {
        showToast(`Error: ${err.message}`);
    } finally {
        runCheckBtn.disabled = !n8nOnline;
        runCheckBtn.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M8 5v14l11-7z"/></svg> Run Pre-Check`;
    }
});

// ─── UI Helpers ───────────────────────────────────────────────────────────────
function updateStats() {
    document.getElementById('kpi-approved').textContent  = stats.approved;
    document.getElementById('kpi-flagged').textContent   = stats.flagged;
    document.getElementById('kpi-total').textContent     = stats.total;
    document.getElementById('stat-approved').textContent = stats.approved;
    document.getElementById('stat-flagged').textContent  = stats.flagged;
    document.getElementById('stat-total').textContent    = stats.total;
    document.getElementById('stat-value').textContent    = `KES ${stats.value.toLocaleString()}`;
}

function showResult(result, patientId, facility, diagCode, cost, visitDate) {
    document.getElementById('result-empty').classList.add('hidden');
    document.getElementById('result-content').classList.remove('hidden');

    const verdict = document.getElementById('result-verdict');
    const badge   = document.getElementById('result-badge');

    if (result.approved) {
        verdict.className = 'result-verdict verdict-approved';
        verdict.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg> Approved`;
        badge.textContent = 'Approved';
        badge.style.cssText = 'background:var(--green-bg);color:var(--green);';
    } else {
        verdict.className = 'result-verdict verdict-flagged';
        verdict.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg> Flagged for Rejection`;
        badge.textContent = 'Flagged';
        badge.style.cssText = 'background:var(--amber-bg);color:var(--amber);';
    }

    document.getElementById('result-reason').textContent = result.reason;
    document.getElementById('result-fix').textContent    = result.fix;
    document.getElementById('result-meta').textContent   = `${patientId} · ${facility} · ${diagCode} · KES ${cost.toLocaleString()} · ${visitDate}`;
}

function addTableRow(patientId, facility, diagCode, procedure, cost, approved, reason, fix) {
    const now  = new Date();
    const ts   = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const body = document.getElementById('claims-table-body');
    const row  = document.createElement('tr');
    row.innerHTML = `
        <td class="mono">${ts}</td>
        <td class="mono">${patientId}</td>
        <td>${facility}</td>
        <td class="mono">${diagCode}</td>
        <td>${procedure}</td>
        <td class="mono">KES ${cost.toLocaleString()}</td>
        <td><span class="pill ${approved ? 'green' : 'amber'}">${approved ? 'Approved' : 'Flagged'}</span></td>
        <td>${reason}</td>
    `;
    body.insertBefore(row, body.firstChild);
}

function triggerSMS(patientId, reason, fix) {
    const container = document.getElementById('sms-message-container');
    const bubble    = document.createElement('div');
    bubble.className = 'sms-bubble sms-flagged';
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    bubble.innerHTML = `<strong>SHA ALERT</strong> — Claim for <strong>${patientId}</strong> was flagged.<br><br><strong>Reason:</strong> ${reason}<br><strong>Fix:</strong> ${fix}<span class="sms-time">${time}</span>`;
    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
}

function showToast(msg, ms = 4000) {
    const t = document.getElementById('toast');
    document.getElementById('toast-text').textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.add('hidden'), ms);
}

function pad(n) { return String(n).padStart(2, '0'); }
