
// ====== CONFIG ======
const CONFIG = {
  BASE_URL: 'https://script.google.com/macros/s/AKfycbxYPwmEpejONS8jw4pDzgNDMCXuIioMudiiIeZYQKpqsCPbsDqlJucfuYA3PYaLQDrs/exec',
  TIMEOUT: 20000
};

async function api(path, payload=null, method='POST'){
  const url = CONFIG.BASE_URL + '?path=' + encodeURIComponent(path);
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), CONFIG.TIMEOUT);
  try{
    const res = await fetch(url, {
      method,
      headers: {'Content-Type':'application/json'},
      body: payload ? JSON.stringify(payload) : null,
      signal: controller.signal
    });
    clearTimeout(id);
    if(!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  }catch(e){
    console.error('API error', e);
    alert('Network/API error: ' + e.message + '\nCheck your Web App URL in script.js');
    throw e;
  }
}

// Simple router for static pages
function go(href){ window.location.href = href; }

// Utilities
function el(id){ return document.getElementById(id); }
function setHTML(id, html){ el(id).innerHTML = html; }
function fmt(p){ return (p==null || p==='') ? '-' : p; }
function badge(text){ return '<span class="badge">'+text+'</span>'; }

// -------- Mentor page helpers ----------
async function loadMentorDashboard(){
  const selBatch = el('mentorBatch');
  try{
    const data = await api('/getMentorOverview', {});
    // data: { mentor:{name,batch,division}, counts:{students,sessionsCompleted}, sessions:[...] }
    el('mentorName').textContent = data.mentor?.name || 'Mentor';
    el('mentorBatchText').textContent = (data.mentor?.division || '-') + ' / ' + (data.mentor?.batch || '-');
    el('kpiStudents').textContent = data.counts?.students ?? '-';
    el('kpiSessions').textContent = data.counts?.sessionsCompleted ?? '0';

    // Fill batch selector
    (data.batches || []).forEach(b => {
      const opt = document.createElement('option');
      opt.value = b.batch_id;
      opt.textContent = b.label;
      selBatch.appendChild(opt);
    });

    // Render session list
    const rows = (data.sessions||[]).map(s => `
      <tr>
        <td>${s.session_no}</td>
        <td>${fmt(s.window)}</td>
        <td>${fmt(s.completed ? 'Yes' : 'No')}</td>
        <td><button class="btn" onclick="openSession(${s.session_no})">Open</button></td>
      </tr>`).join('');
    setHTML('sessionsTableBody', rows || '<tr><td colspan="4">No sessions configured</td></tr>');
  }catch(_){}
}

function openSession(n){
  // Navigate to session subpage with query param
  window.location.href = 'mentor.html?session=' + n;
}

function getQueryParam(key){
  const p = new URLSearchParams(window.location.search);
  return p.get(key);
}

async function loadSessionPage(){
  const n = Number(getQueryParam('session') || 1);
  el('sessionTitle').textContent = 'Session ' + n;
  try{
    const payload = { session: n };
    const data = await api('/getBatchStudentsForSession', payload);
    // data: { students:[{roll,name,attendance,academics,remarks,advice}], session:n }
    const body = (data.students||[]).map(st => `
      <tr>
        <td>${st.roll}</td>
        <td>${st.name}</td>
        <td><input class="input" type="number" min="0" max="100" value="${st.attendance ?? ''}" data-field="attendance" data-roll="${st.roll}"></td>
        <td><input class="input" type="number" min="0" max="100" value="${st.academics ?? ''}" data-field="academics" data-roll="${st.roll}"></td>
        <td><input class="input" type="text" value="${st.remarks ?? ''}" data-field="remarks" data-roll="${st.roll}"></td>
        <td><input class="input" type="text" value="${st.advice ?? ''}" data-field="advice" data-roll="${st.roll}"></td>
      </tr>
    `).join('');
    setHTML('sessionTableBody', body || '<tr><td colspan="6">No students in batch</td></tr>');
  }catch(_){}
}

async function saveSession(){
  const inputs = document.querySelectorAll('[data-roll]');
  const records = {};
  inputs.forEach(inp => {
    const roll = inp.dataset.roll;
    const field = inp.dataset.field;
    records[roll] = records[roll] || {roll};
    records[roll][field] = inp.value;
  });
  const session = Number(getQueryParam('session') || 1);
  try{
    const res = await api('/saveSessionData', { session, records: Object.values(records) });
    alert('Saved ' + (res.updated || 0) + ' records.');
  }catch(_){}
}

// -------- Reports ----------
async function loadReportsPage(){
  try{
    const filters = {
      roll: el('filterRoll').value.trim(),
      batch: el('filterBatch').value.trim(),
      division: el('filterDivision').value.trim(),
      mentor: el('filterMentor').value.trim()
    };
    const data = await api('/getReports', filters);
    // data: { rows:[{roll,name,batch,attendance,academics,mentor,sessionCompleted}] }
    const body = (data.rows||[]).map(r => `
      <tr>
        <td>${r.roll}</td>
        <td>${r.name}</td>
        <td>${r.batch}</td>
        <td>${r.attendance}</td>
        <td>${r.academics}</td>
        <td>${r.mentor}</td>
        <td>${r.sessionsCompleted}</td>
        <td><button class="btn ghost" onclick="printStudent('${r.roll}')">Print</button></td>
      </tr>
    `).join('');
    setHTML('reportsTableBody', body || '<tr><td colspan="8">No data</td></tr>');
  }catch(_){}
}

async function printStudent(roll){
  try{
    const data = await api('/getStudentReport', { roll });
    // very simple print — server returns html
    const w = window.open('', '_blank');
    w.document.write(data.html || '<p>No report</p>');
    w.document.close();
    w.focus();
    w.print();
  }catch(_){}
}
