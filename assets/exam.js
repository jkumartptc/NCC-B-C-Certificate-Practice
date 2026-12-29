(() => {
const db = supabase.createClient('https://bjsrtiifkwteqoawsuxr.supabase.co', 'sb_publishable_DdnQ5Bl_AdM3hrC_5tro1g_mB9OKQCZ');
const app = document.getElementById('app'), $ = id => document.getElementById(id), L = ['A', 'B', 'C', 'D'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = d => new Date(d).toLocaleString('en-IN', {day:'2-digit', month:'short', year:'numeric', hour:'numeric', minute:'2-digit'});
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };
const pct = a => a.max_score ? Math.round(a.score / a.max_score * 1000) / 10 : 0;
const grade = p => p >= 70 ? 'A' : p >= 55 ? 'B' : p >= 33 ? 'C' : 'Fail';
// Change to true when the OTP email is ready. Until then, exam.html?login=1 shows the login for testing.
const LOGIN_OPEN = false;
const loginOn = LOGIN_OPEN || new URLSearchParams(location.search).get('login') === '1';
// B Certificate written paper: questions per subject (marks / 2), same as private.blueprint in the database
const GUEST = { code: 'B', title: 'B Certificate Full Mock Exam', minutes: 150, mark: 2, penalty: 0.5, questions: 175, plan: [['Weapon Training',10],['Obstacle Training',5],['Drone',7],['NCC Building Blocks',4],['National Integration',3],['Border & Coastal Areas',5],['Disaster Management',11],['Environmental Awareness & General Awareness',7],['Living with Nature',5],['SSCD',10],['Morale & Ethics',7],['Personality Development',13],['Cyber Science',11],['Career Counselling',4],['Physical & Mental Wellness',18],['Military History',10],['Armed Forces',6],['Field Craft & Battle Craft',10],['Military Communication',5],['Map Reading',17],['Military Weapons & Equipment',7]] };
let me = null, X = null, tick = null, tab = 'approve', college = null;

async function rpc(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(/fetch|network/i.test(error.message) ? 'No internet connection. Please try again.' : error.message);
  return data;
}
function view(html, wide) { clearInterval(tick); app.classList.toggle('wide', !!wide); app.innerHTML = html; window.scrollTo(0, 0); }
function say(t, good) { const m = $('msg'); if (m) { m.textContent = t; m.className = 'msg ' + (good ? 'ok-t' : 'bad-t'); m.scrollIntoView({block:'nearest'}); } }
// Runs an action from a button: blocks double taps and shows any error
async function run(btn, fn) { if (btn) btn.disabled = true; try { await fn(); } catch (e) { say(e.message); } finally { if (btn && btn.isConnected) btn.disabled = false; } }
// Asks for a second tap before anything that cannot be undone
function sure(btn, text) { if (btn.dataset.sure) return true; const old = btn.textContent; btn.dataset.sure = 1; btn.textContent = text; setTimeout(() => { delete btn.dataset.sure; btn.textContent = old; }, 4000); return false; }

/* ---------- Login ---------- */
function guestView() {
  $('logout').classList.add('hide');
  const old = store.get('ncc-guest');
  view(`${examCard(GUEST, true)}<p class="msg" id="msg" aria-live="polite"></p>${old && new Date(old.ends_at) > new Date() ? '<p>You have an unfinished exam. Press the button to continue it.</p>' : ''}<div class="card"><h2>Cadet, ANO and Admin login</h2><p class="mute">Login will open soon. It will let your ANO see your result and prepare the rank list.</p></div>`);
  app.onclick = ev => { const b = ev.target.closest('[data-start]'); if (b) run(b, startGuest); };
}
async function startGuest() {
  let a = store.get('ncc-guest');
  if (!a || new Date(a.ends_at) <= new Date()) {
    if (a) store.del('ncc-' + a.id);
    const cat = await getJson('data/subjects.json'), ids = [];
    for (const [name, n] of GUEST.plan) { const fs = await Promise.all(cat.subjects.find(x => x.name === name).chapters.map(c => getJson(c.file))); ids.push(...mix(fs.flatMap(f => f.questions.map(q => q.id))).slice(0, n)); }
    const t = Date.now(); a = { id: 'guest-' + t, guest: true, exam: GUEST.code, question_ids: ids, started_at: new Date(t), ends_at: new Date(t + GUEST.minutes * 6e4) };
    store.set('ncc-guest', a);
  }
  await openExam({ ...a, now: new Date() });
}
function markGuest(a, qs, picks) {
  const subjects = GUEST.plan.map(([subject, n]) => { const g = qs.filter(q => q.subject === subject), c = g.filter(q => picks[q.id] === q.answer).length, w = g.filter(q => picks[q.id] && picks[q.id] !== q.answer).length; return { subject, n, c, w, score: c * GUEST.mark - w * GUEST.penalty }; });
  const sum = k => subjects.reduce((t, s) => t + s[k], 0), c = sum('c'), w = sum('w');
  store.del('ncc-guest');
  return { ...a, picks, subjects, correct: c, wrong: w, skipped: qs.length - c - w, score: sum('score'), max_score: qs.length * GUEST.mark, late: false };
}
function loginView(email = '') {
  if (!loginOn) return guestView();
  $('logout').classList.add('hide');
  view(`<div class="card"><h2>Log in with your email</h2><p class="mute">Cadets, ANOs and Admin use the same login. A one-time code (OTP) will be sent to your email. No password is needed.</p>
  <form id="f"><label for="em">Email address</label><input id="em" type="email" autocomplete="email" required value="${esc(email)}"><div class="nav"><button class="btn" id="go">Send OTP</button></div></form><p class="msg" id="msg" aria-live="polite"></p></div>`);
  $('f').onsubmit = ev => { ev.preventDefault(); run($('go'), async () => {
    const e = $('em').value.trim().toLowerCase();
    const { error } = await db.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
    if (error) throw new Error(error.status === 429 ? 'Too many OTP requests now. Please wait a few minutes and try again.' : 'The OTP could not be sent: ' + error.message);
    codeView(e); }); };
}
function codeView(email) {
  view(`<div class="card"><h2>Enter the OTP</h2><p>We sent a code to <b>${esc(email)}</b>. Check the Spam folder too.</p>
  <form id="f"><label for="code">OTP</label><input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required><div class="nav"><button class="btn" id="go">Log in</button><button type="button" class="btn alt" id="other">Change email or resend</button></div></form><p class="msg" id="msg" aria-live="polite"></p></div>`);
  $('code').focus(); $('other').onclick = () => loginView(email);
  $('f').onsubmit = ev => { ev.preventDefault(); run($('go'), async () => {
    const { error } = await db.auth.verifyOtp({ email, token: $('code').value.replace(/\D/g, ''), type: 'email' });
    if (error) throw new Error('This OTP is wrong or has expired. Please check it or ask for a new one.');
    await home(); }); };
}
$('logout').onclick = async () => { await db.auth.signOut(); me = null; loginView(); };

async function home() {
  me = await rpc('me'); $('logout').classList.remove('hide');
  if (me.staff) { college ??= me.staff.college_id ?? me.colleges[0]?.id; return staffView(); }
  if (!me.cadet || me.cadet.status === 'rejected') return registerView();
  if (me.cadet.status === 'pending') return pendingView();
  return cadetView();
}

/* ---------- Cadet ---------- */
function registerView() {
  const c = me.cadet || {}, op = (v, t, s) => `<option value="${v}"${s ? ' selected' : ''}>${esc(t)}</option>`;
  view(`<div class="card"><h2>Cadet details</h2>${c.status === 'rejected' ? '<p class="bad-t"><b>Your ANO did not approve the earlier details. Please correct them and send again.</b></p>' : '<p class="mute">Fill this once. Your ANO will check it with the cadet list.</p>'}
  <form id="f"><label for="nm">Full name</label><input id="nm" autocomplete="name" maxlength="80" required value="${esc(c.name)}">
  <label for="rg">Regimental number</label><input id="rg" maxlength="30" autocapitalize="characters" required value="${esc(c.reg_no)}">
  <label for="cl">College</label><select id="cl" required>${me.colleges.length > 1 ? '<option value="">Choose…</option>' : ''}${me.colleges.map(k => op(k.id, k.name, k.id === c.college_id)).join('')}</select>
  <div class="two"><div><label for="yr">Year of training</label><select id="yr">${[1,2,3].map(y => op(y, 'Year ' + y, y === (c.year || 2))).join('')}</select></div><div><label for="wg">Division</label><select id="wg">${op('SD','SD (boys)',c.wing==='SD')}${op('SW','SW (girls)',c.wing==='SW')}</select></div></div>
  <h3>What we keep</h3><p class="small">Your name, email, regimental number, college, year, division and mock test results are kept to identify you and guide your training. Only your ANO and the portal Admin can see them. You can ask your ANO to delete them at any time.</p>
  <label class="ck"><input type="checkbox" id="ok1" required><span>I agree to this use of my details.</span></label>
  <label class="ck"><input type="checkbox" id="ok2" required><span>I am 18 or older, or my parent/guardian has agreed.</span></label>
  <div class="nav"><button class="btn" id="go">Send to ANO</button></div></form><p class="msg" id="msg" aria-live="polite"></p></div>`);
  $('f').onsubmit = ev => { ev.preventDefault(); run($('go'), async () => {
    me = await rpc('register_cadet', { p_name: $('nm').value, p_reg: $('rg').value, p_college: +$('cl').value, p_year: +$('yr').value, p_wing: $('wg').value, p_consent: $('ok1').checked && $('ok2').checked });
    pendingView(); }); };
}
function pendingView() {
  const c = me.cadet;
  view(`<div class="card"><h2>Waiting for ANO approval</h2><p>${esc(c.name)} · ${esc(c.reg_no)}<br>${esc(c.college)}</p><p class="mute">You can start the full mock exam after your ANO approves you. Until then, use the practice portal.</p><div class="nav"><button class="btn" id="chk">Check again</button><button class="btn alt" id="ed">Correct my details</button></div><p class="msg" id="msg"></p></div>`);
  $('chk').onclick = ev => run(ev.target, async () => { await home(); if (me.cadet?.status === 'pending') say('Not approved yet.'); }); $('ed').onclick = registerView;
}
const examCard = (x, guest) => `<div class="card"><h2>${esc(x.title)}</h2><div class="facts"><div><b>${x.questions}</b>questions</div><div><b>${x.minutes}</b>minutes</div><div><b>+${x.mark}</b>correct</div><div><b>−${x.penalty}</b>wrong</div></div><p class="small mute">No marks are cut for questions left blank. Your answers are saved on this device, so continue on the same phone if the page closes. The clock does not stop. ${guest ? 'No login is needed. Your name is not asked and the result is not sent to anyone, so take a screenshot if your ANO wants it.' : 'Your first attempt counts for the rank list.'}</p><div class="nav"><button class="btn red" data-start="${esc(x.code)}">Start or continue exam</button></div></div>`;
async function cadetView() {
  const rs = await rpc('my_results');
  view(`<div class="card"><h2>Welcome, ${esc(me.cadet.name)}</h2><p class="mute">${esc(me.cadet.reg_no)} · ${esc(me.cadet.college)}</p></div><p class="msg" id="msg" aria-live="polite"></p>${me.exams.map(examCard).join('')}
  <div class="card"><h2>My results</h2>${rs.length ? `<div class="tw"><table><tr><th>Exam</th><th>Date</th><th class="n">Marks</th><th class="n">%</th><th></th></tr>${rs.map((a, i) => `<tr><td>${a.exam} Cert, attempt ${a.attempt_no}</td><td>${date(a.started_at)}</td><td class="n">${a.score} / ${a.max_score}</td><td class="n">${pct(a)}</td><td><button class="btn alt sm" data-res="${i}">View</button></td></tr>`).join('')}</table></div>` : '<p class="mute">No exam taken yet.</p>'}</div>`);
  app.onclick = ev => { const s = ev.target.closest('[data-start]'), r = ev.target.closest('[data-res]'); if (s) run(s, () => startExam(s.dataset.start)); if (r) run(r, () => resultView(rs[+r.dataset.res])); };
}

/* ---------- Exam ---------- */
let chapters = null; const files = {};
async function getJson(f) { if (!files[f]) { const r = await fetch(f); if (!r.ok) throw new Error('Questions could not be loaded. Please try again.'); files[f] = await r.json(); } return files[f]; }
async function questions(ids) {
  chapters ??= Object.fromEntries((await getJson('data/subjects.json')).subjects.flatMap(s => s.chapters.map(c => [c.code, { file: c.file, subject: s.name }])));
  const codes = [...new Set(ids.map(i => i.slice(0, i.lastIndexOf('-'))))], map = {};
  await Promise.all(codes.map(async c => { for (const q of (await getJson(chapters[c].file)).questions) map[q.id] = { ...q, subject: chapters[c].subject }; }));
  return ids.map(i => map[i]);
}
const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function startExam(code) {
  await openExam(await rpc('start_exam', { p_exam: code }));
}
async function openExam(a) {
  const qs = await questions(a.question_ids);
  const saved = store.get('ncc-' + a.id) || { picks: {}, i: 0, order: {} };
  for (const q of qs) saved.order[q.id] ??= q.options.some(o => /^(both|all|none|neither)\b/i.test(o)) ? [0,1,2,3] : mix([0,1,2,3]);
  // The clock follows the server's time, not the phone's
  X = { a, qs, ...saved, end: Date.now() + (new Date(a.ends_at) - new Date(a.now)), busy: false }; keep();
  $('logout').classList.add('hide'); app.onclick = null;
  view(`<div class="card"><div class="bar"><b id="pos"></b><span class="timer" id="time" role="timer"></span></div><p class="mute small" id="sub"></p><p class="qtext" id="q"></p><div class="opts" id="opts"></div>
  <div class="nav"><button class="btn alt" id="prev">Previous</button><button class="btn" id="next">Next</button><button class="btn alt" id="clr">Clear answer</button></div><p class="msg" id="msg" aria-live="assertive"></p>
  <details><summary>All questions (<span id="done"></span> answered)</summary><div class="dots" id="dots"></div></details><div class="nav"><button class="btn red" id="sub2">Submit exam</button></div></div>`);
  $('prev').onclick = () => { if (X.i) { X.i--; draw(); } }; $('next').onclick = () => { if (X.i < X.qs.length - 1) { X.i++; draw(); } };
  $('clr').onclick = () => { delete X.picks[X.qs[X.i].id]; draw(); };
  $('opts').onclick = ev => { const b = ev.target.closest('[data-l]'); if (b) { X.picks[X.qs[X.i].id] = b.dataset.l; draw(); } };
  $('dots').onclick = ev => { const b = ev.target.closest('[data-j]'); if (b) { X.i = +b.dataset.j; draw(); } };
  $('sub2').onclick = ev => { const left = X.qs.length - Object.keys(X.picks).length; if (sure(ev.target, left ? `${left} unanswered. Tap again to submit` : 'Tap again to submit')) send(); };
  tick = setInterval(clock, 500); clock(); draw();
}
const keep = () => store.set('ncc-' + X.a.id, { picks: X.picks, i: X.i, order: X.order });
function clock() { const t = Math.max(0, X.end - Date.now()), h = Math.floor(t / 36e5), p = n => String(n).padStart(2, '0'); $('time').textContent = `${h}:${p(Math.floor(t / 6e4) % 60)}:${p(Math.floor(t / 1000) % 60)}`; if (!t && !X.busy) send(); }
function draw() {
  const q = X.qs[X.i]; keep();
  $('pos').textContent = `Question ${X.i + 1} of ${X.qs.length}`; $('sub').textContent = q.subject; $('q').textContent = q.q;
  $('opts').innerHTML = X.order[q.id].map((o, k) => `<button class="opt${X.picks[q.id] === L[o] ? ' sel' : ''}" data-l="${L[o]}" aria-pressed="${X.picks[q.id] === L[o]}"><b>${L[k]}</b><span>${esc(q.options[o])}</span></button>`).join('');
  $('prev').disabled = !X.i; $('next').disabled = X.i === X.qs.length - 1; $('clr').disabled = !X.picks[q.id];
  $('done').textContent = Object.keys(X.picks).length;
  $('dots').innerHTML = X.qs.map((z, k) => `<button data-j="${k}" class="${X.picks[z.id] ? 'done ' : ''}${k === X.i ? 'on' : ''}" aria-label="Question ${k + 1}${X.picks[z.id] ? ', answered' : ''}">${k + 1}</button>`).join('');
}
async function send() {
  X.busy = true; clearInterval(tick); $('sub2').disabled = true; $('opts').onclick = null;
  say('Submitting…', true);
  try { const a = X.a.guest ? markGuest(X.a, X.qs, X.picks) : await rpc('submit_exam', { p_id: X.a.id, p_picks: X.picks }); store.del('ncc-' + a.id); $('logout').classList.toggle('hide', !!a.guest); await resultView(a); }
  catch (e) { say(e.message + ' Your answers are safe on this device. Connect to the internet and press Submit again.'); const b = $('sub2'); b.disabled = false; b.onclick = send; b.textContent = 'Submit again'; }
}
async function resultView(a) {
  const p = pct(a); app.onclick = null;
  view(`<div class="card"><h2>${esc(a.exam)} Certificate mock exam: result</h2><div class="facts"><div><b>${a.score} / ${a.max_score}</b>written marks</div><div><b>${p}%</b>score</div><div><b>${grade(p)}</b>level</div></div>
  <div class="facts"><div><b class="ok-t">${a.correct}</b>correct</div><div><b class="bad-t">${a.wrong}</b>wrong</div><div><b>${a.skipped}</b>blank</div></div>
  <p class="small mute">The level uses written marks only. The real grade also adds 150 practical marks, and you must pass each paper.${a.late ? ' <b>This exam was submitted after the time ended.</b>' : ''}</p><div class="nav"><button class="btn" id="bk">Back</button></div></div>
  <div class="card"><h2>Subject-wise marks</h2><div class="tw"><table><tr><th>Subject</th><th class="n">Questions</th><th class="n">Correct</th><th class="n">Wrong</th><th class="n">Marks</th></tr>${(a.subjects || []).map(s => `<tr><td>${esc(s.subject)}${s.c / s.n < .5 ? ' <b class="bad-t">Revise</b>' : ''}</td><td class="n">${s.n}</td><td class="n">${s.c}</td><td class="n">${s.w}</td><td class="n">${s.score} / ${s.n * a.max_score / a.question_ids.length}</td></tr>`).join('')}</table></div></div>
  <div class="card"><h2>Review answers</h2><div id="rev">Loading…</div></div>`);
  $('bk').onclick = () => (a.guest ? Promise.resolve(loginView()) : home()).catch(e => alert(e.message));
  try { const qs = await questions(a.question_ids); if ($('rev')) $('rev').innerHTML = qs.map((q, i) => { const k = a.picks?.[q.id], good = k === q.answer; return `<div class="rev"><p>${i + 1}. ${esc(q.q)}</p><div>Your answer: ${k ? `<span class="${good ? 'ok-t' : 'bad-t'}">${esc(q.options[L.indexOf(k)])}</span>` : '<span class="mute">Left blank</span>'}</div>${good ? '' : `<div>Correct answer: <span class="ok-t">${esc(q.options[L.indexOf(q.answer)])}</span></div>`}</div>`; }).join(''); }
  catch (e) { if ($('rev')) $('rev').textContent = e.message; }
}

/* ---------- ANO and Admin ---------- */
let D = null;
const TABS = { approve: 'Approvals', list: 'Cadet list', results: 'Results', hard: 'Difficult questions', exam: 'Try the exam', admin: 'Colleges & ANOs' };
async function staffView(note) {
  const adm = me.staff.role === 'admin';
  D = tab === 'admin' && adm ? await rpc('admin_data') : await rpc('staff_data', { p_college: college });
  const wait = D.cadets?.filter(c => c.status === 'pending').length;
  view(`<div class="card"><h2>${adm ? 'Admin' : 'ANO'}: ${esc(me.staff.name || me.staff.email)}</h2>${adm ? `<label for="col">College</label><select id="col">${me.colleges.map(c => `<option value="${c.id}"${c.id === college ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>` : `<p class="mute">${esc(me.staff.college)}</p>`}</div>
  <div class="tabs">${Object.entries(TABS).filter(([k]) => k !== 'admin' || adm).map(([k, t]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${t}${k === 'approve' && wait ? ` (${wait})` : ''}</button>`).join('')}</div><p class="msg" id="msg" aria-live="polite"></p><div id="pane">${({ approve, list, results, hard, exam: () => me.exams.map(examCard).join(''), admin })[tab]()}</div>`, true);
  if (note) say(note, true);
  if ($('col')) $('col').onchange = ev => { college = +ev.target.value; run(null, () => staffView()); };
  app.onclick = act;
  if ($('rf')) $('rf').onsubmit = saveList; if ($('af')) $('af').onsubmit = saveAno; if ($('cf')) $('cf').onsubmit = saveCollege;
}
const ranked = () => { const by = {}; for (const a of D.attempts) if (a.submitted_at && !a.void) (by[a.user_id] ??= []).push(a);
  const rows = D.cadets.filter(c => by[c.user_id]).map(c => { const t = by[c.user_id]; return { c, first: t[0], best: Math.max(...t.map(a => +a.score)), n: t.length }; }).sort((a, b) => b.first.score - a.first.score);
  rows.forEach((r, i) => r.rank = i && +rows[i - 1].first.score === +r.first.score ? rows[i - 1].rank : i + 1); return rows; };
function approve() {
  const row = c => `<tr><td><b>${esc(c.name)}</b><br><span class="mute small">${esc(c.email)}</span></td><td>${esc(c.reg_no)}<br><span class="mute small">Year ${c.year} · ${c.wing}</span></td><td>${c.in_list ? `<span class="ok-t">In list</span><br><span class="small">${esc(c.list_name)}</span>` : '<span class="bad-t">Not in list</span>'}</td><td>${c.status === 'approved' ? '' : `<button class="btn sm" data-set="approved" data-u="${c.user_id}">Approve</button>`}${c.status === 'rejected' ? '' : `<button class="btn alt sm" data-set="rejected" data-u="${c.user_id}">${c.status === 'approved' ? 'Block' : 'Reject'}</button>`}<button class="btn alt sm" data-set="deleted" data-u="${c.user_id}">Delete</button></td></tr>`;
  return [['pending', 'Waiting for approval', 'No cadet is waiting.'], ['approved', 'Approved cadets', 'None yet.'], ['rejected', 'Rejected or blocked', '']].map(([s, t, none]) => { const r = D.cadets.filter(c => c.status === s); return !r.length && !none ? '' : `<div class="card"><h2>${t} (${r.length})</h2>${r.length ? `<div class="tw"><table><tr><th>Cadet</th><th>Reg. number</th><th>Your list</th><th></th></tr>${r.map(row).join('')}</table></div>` : `<p class="mute">${none}</p>`}</div>`; }).join('');
}
function list() {
  return `<div class="card"><h2>Add cadets</h2><p class="mute">Copy three columns from Excel and paste them here: regimental number, name, year. One cadet on each line.</p><form id="rf"><label for="rows">Cadet list</label><textarea id="rows" rows="6" placeholder="TN25SDA123456, Arun K, 2" required></textarea><div class="nav"><button class="btn">Save list</button></div></form></div>
  <div class="card"><h2>Cadet list (${D.roster.length})</h2>${D.roster.length ? `<div class="tw"><table><tr><th>Reg. number</th><th>Name</th><th>Year</th><th>Registered</th><th></th></tr>${D.roster.map(r => `<tr><td>${esc(r.reg_no)}</td><td>${esc(r.name)}</td><td>${r.year ?? ''}</td><td>${r.registered ? '<span class="ok-t">Yes</span>' : 'Not yet'}</td><td><button class="btn alt sm" data-rm="${esc(r.reg_no)}">Remove</button></td></tr>`).join('')}</table></div>` : '<p class="mute">Add your cadet list first, so that registrations can be checked against it.</p>'}</div>`;
}
function results() {
  const r = ranked(), sub = {}; r.forEach(x => (x.first.subjects || []).forEach(s => { const t = sub[s.subject] ??= { n: 0, c: 0 }; t.n += s.n; t.c += s.c; }));
  const weak = Object.entries(sub).map(([s, t]) => [s, Math.round(t.c / t.n * 100)]).sort((a, b) => a[1] - b[1]);
  const sat = r.length, all = D.cadets.filter(c => c.status === 'approved').length, name = u => D.cadets.find(c => c.user_id === u)?.name;
  return `<div class="card"><h2>Rank list</h2><p class="mute">${sat} of ${all} approved cadets have taken the exam. Rank uses the first attempt.</p>${sat ? `<div class="tw"><table><tr><th class="n">Rank</th><th>Name</th><th>Reg. number</th><th class="n">Marks</th><th class="n">%</th><th>Level</th><th class="n">Best</th><th class="n">Attempts</th></tr>${r.map(x => `<tr><td class="n">${x.rank}</td><td>${esc(x.c.name)}</td><td>${esc(x.c.reg_no)}</td><td class="n">${x.first.score}</td><td class="n">${pct(x.first)}</td><td>${grade(pct(x.first))}</td><td class="n">${x.best}</td><td class="n">${x.n}</td></tr>`).join('')}</table></div><div class="nav"><button class="btn" data-csv>Download for Excel (CSV)</button></div>` : ''}</div>
  ${weak.length ? `<div class="card"><h2>Weak subjects first</h2><div class="tw"><table><tr><th>Subject</th><th class="n">Correct answers</th></tr>${weak.map(([s, p]) => `<tr><td>${esc(s)}</td><td class="n">${p}%</td></tr>`).join('')}</table></div></div>` : ''}
  ${D.attempts.length ? `<div class="card"><h2>All attempts</h2><div class="tw"><table><tr><th>Name</th><th>Started</th><th class="n">Minutes</th><th class="n">Marks</th><th></th></tr>${D.attempts.slice().reverse().map(a => `<tr><td>${esc(name(a.user_id))}<br><span class="mute small">Attempt ${a.attempt_no}</span></td><td>${date(a.started_at)}</td><td class="n">${a.submitted_at ? Math.round((new Date(a.submitted_at) - new Date(a.started_at)) / 6e4) : ''}</td><td class="n">${a.submitted_at ? a.score : 'Writing'}${a.late ? '<br><span class="bad-t small">Late</span>' : ''}${a.void ? '<br><span class="bad-t small">Cancelled</span>' : ''}</td><td>${a.submitted_at ? `<button class="btn alt sm" data-void="${a.id}" data-to="${!a.void}">${a.void ? 'Restore' : 'Cancel'}</button>` : ''}</td></tr>`).join('')}</table></div></div>` : ''}`;
}
const hard = () => `<div class="card"><h2>Most missed questions</h2><p class="mute">Questions given at least 3 times. If nearly everyone misses one, check its answer key too.</p>${D.hard.length ? `<div class="tw"><table><tr><th>Question</th><th class="n">Missed</th></tr>${D.hard.map(h => `<tr><td>${esc(h.q)}<br><span class="mute small">${esc(h.subject)} · ${esc(h.id)}</span></td><td class="n">${h.pct}%<br><span class="mute small">${h.missed} of ${h.asked}</span></td></tr>`).join('')}</table></div>` : '<p>Not enough results yet.</p>'}</div>`;
function admin() {
  return `<div class="card"><h2>Colleges</h2><div class="tw"><table><tr><th>College</th><th class="n">Approved</th><th class="n">Waiting</th><th class="n">Exams</th><th class="n">Average %</th></tr>${D.colleges.map(c => `<tr><td>${esc(c.name)}<br><span class="mute small">${esc(c.unit)}</span></td><td class="n">${c.approved}</td><td class="n">${c.pending}</td><td class="n">${c.tests}</td><td class="n">${c.average ?? '–'}</td></tr>`).join('')}</table></div>
  <h3>Add a college</h3><form id="cf"><div class="two"><div><label for="cn">College name</label><input id="cn" required></div><div><label for="cu">NCC unit</label><input id="cu"></div></div><div class="nav"><button class="btn">Add college</button></div></form></div>
  <div class="card"><h2>Admin and ANOs</h2><div class="tw"><table><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr>${D.staff.map(s => `<tr><td>${esc(s.name)}</td><td>${esc(s.email)}</td><td>${s.role === 'admin' ? 'Admin' : 'ANO, ' + esc(s.college)}</td><td>${s.role === 'ano' ? `<button class="btn alt sm" data-ano="${esc(s.email)}">Remove</button>` : ''}</td></tr>`).join('')}</table></div>
  <h3>Add an ANO</h3><p class="mute small">The ANO then logs in with this email and an OTP.</p><form id="af"><div class="two"><div><label for="an">Name</label><input id="an" required></div><div><label for="ae">Email</label><input id="ae" type="email" required></div></div><label for="ac">College</label><select id="ac">${D.colleges.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select><div class="nav"><button class="btn">Add ANO</button></div></form></div>`;
}
function act(ev) {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tab) { tab = d.tab; run(b, () => staffView()); }
  else if (d.start) run(b, () => startExam(d.start));
  else if (d.set) { if (d.set === 'deleted' && !sure(b, 'Delete cadet and results?')) return; run(b, async () => { await rpc('set_cadet', { p_user: d.u, p_status: d.set }); await staffView('Saved.'); }); }
  else if (d.rm) { if (sure(b, 'Tap again')) run(b, async () => { await rpc('remove_roster', { p_college: college, p_reg: d.rm }); await staffView('Removed.'); }); }
  else if (d.void) run(b, async () => { await rpc('set_void', { p_id: d.void, p_void: d.to === 'true' }); await staffView('Saved.'); });
  else if (d.ano) { if (sure(b, 'Tap again')) run(b, async () => { await rpc('remove_ano', { p_email: d.ano }); await staffView('Removed.'); }); }
  else if ('csv' in d) csv();
}
function saveList(ev) { ev.preventDefault(); run(ev.submitter, async () => {
  const lines = $('rows').value.split(/\n/).map(l => l.trim()).filter(Boolean);
  const rows = lines.map(l => { const p = l.split(/\t|,/).map(x => x.trim()); return { reg_no: p[0], name: p[1] || '', year: p[2] || '' }; }).filter(r => /\d/.test(r.reg_no) && r.name);
  if (!rows.length) throw new Error('No cadets found. Use: regimental number, name, year.');
  const r = await rpc('save_roster', { p_college: college, p_rows: rows }), miss = lines.length - r.saved;
  await staffView(`${r.saved} cadets saved.${miss ? ` ${miss} lines were not saved (heading, repeated or incomplete line${r.other_college ? ', or in another college' : ''}).` : ''}`); }); }
function saveAno(ev) { ev.preventDefault(); run(ev.submitter, async () => { await rpc('save_ano', { p_email: $('ae').value, p_name: $('an').value, p_college: +$('ac').value }); await staffView('ANO added.'); }); }
function saveCollege(ev) { ev.preventDefault(); run(ev.submitter, async () => { await rpc('save_college', { p_id: null, p_name: $('cn').value, p_unit: $('cu').value, p_active: true }); me = await rpc('me'); await staffView('College added.'); }); }
function csv() {
  const cell = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v) && isNaN(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const rows = [['Rank','Name','Regimental number','Year','Division','Marks (first attempt)','Out of','%','Level','Best marks','Attempts','Date'], ...ranked().map(x => [x.rank, x.c.name, x.c.reg_no, x.c.year, x.c.wing, x.first.score, x.first.max_score, pct(x.first), grade(pct(x.first)), x.best, x.n, date(x.first.started_at)])];
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = 'NCC-mock-exam-results.csv'; a.click();
}

(async () => { const { data } = await db.auth.getSession(); if (!data.session) return loginView();
  try { await home(); } catch (e) { view(`<div class="card"><h2>Could not open</h2><p>${esc(e.message)}</p><div class="nav"><button class="btn" id="rt">Try again</button></div></div>`); $('rt').onclick = () => location.reload(); $('logout').classList.remove('hide'); } })();
})();
