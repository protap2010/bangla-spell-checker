/*
 * বাংলা বানান যাচাই — পাতার আচরণ (UI)
 * নিয়মের কাজ js/spellchecker.js-এ; এখানে শুধু দেখানো আর বোতামের কাজ।
 */
(function () {
  'use strict';

  const Spell = window.BanglaSpell;
  const PERSONAL_KEY = 'bangla-spell-personal';

  const input = document.getElementById('input');
  const output = document.getElementById('output');
  const stats = document.getElementById('stats');
  const issuesBox = document.getElementById('issues');
  const personalBox = document.getElementById('personal');
  const rulesBox = document.getElementById('rules');

  let personal = loadPersonal();
  let result = { text: '', words: 0, issues: [] };
  let timer = null;

  function loadPersonal() {
    try {
      return new Set(JSON.parse(localStorage.getItem(PERSONAL_KEY) || '[]'));
    } catch (e) {
      return new Set();
    }
  }

  function savePersonal() {
    try {
      localStorage.setItem(PERSONAL_KEY, JSON.stringify([...personal]));
    } catch (e) { /* localStorage বন্ধ থাকলে শুধু এই সেশনে থাকবে */ }
  }

  function esc(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function toBanglaDigits(num) {
    return String(num).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
  }

  function run() {
    result = Spell.checkText(input.value, personal);
    renderOutput();
    renderIssues();
    renderStats();
  }

  function renderOutput() {
    if (!result.text.trim()) {
      output.innerHTML = '<span class="empty">বাঁ দিকে লিখলে এখানে ফলাফল দেখাবে।</span>';
      return;
    }
    let html = '';
    let last = 0;
    result.issues.forEach((issue, i) => {
      html += esc(result.text.slice(last, issue.start));
      html += `<mark class="${issue.severity}" data-i="${i}" tabindex="0" title="${esc(issue.suggestion)}">${esc(issue.word)}</mark>`;
      last = issue.end;
    });
    html += esc(result.text.slice(last));
    output.innerHTML = html;
  }

  function renderStats() {
    const errors = result.issues.filter((i) => i.severity === 'error').length;
    const warnings = result.issues.length - errors;
    if (!result.words) { stats.textContent = ''; return; }
    if (!result.issues.length) {
      stats.innerHTML = `${toBanglaDigits(result.words)}টা শব্দ — <b class="ok">কোনো ভুল পাওয়া যায়নি</b>`;
      return;
    }
    stats.innerHTML = `${toBanglaDigits(result.words)}টা শব্দ — ` +
      `<b class="err">${toBanglaDigits(errors)}টা নিশ্চিত ভুল</b>, ` +
      `<b class="warn">${toBanglaDigits(warnings)}টা সম্ভাব্য ভুল</b>`;
  }

  function renderIssues() {
    if (!result.issues.length) {
      issuesBox.innerHTML = '<p class="muted">কোনো ভুল নেই।</p>';
      return;
    }
    issuesBox.innerHTML = result.issues.map((issue, i) => `
      <div class="issue ${issue.severity}" id="issue-${i}">
        <div class="head">
          <div class="words"><span class="wrong">${esc(issue.word)}</span> → <span class="right">${esc(issue.suggestion)}</span></div>
          <div class="actions">
            <button type="button" class="btn small primary" data-fix="${i}">ঠিক করুন</button>
            <button type="button" class="btn small" data-ignore="${i}">এটা ঠিক আছে</button>
          </div>
        </div>
        ${issue.rules.map((r) => `<p class="rule"><b>${esc(r.title)}</b><br><span>${esc(r.explanation)}</span></p>`).join('')}
      </div>`).join('');
  }

  function renderPersonal() {
    if (!personal.size) {
      personalBox.innerHTML = '<span class="muted">এখনো কোনো শব্দ নেই।</span>';
      return;
    }
    personalBox.innerHTML = [...personal].sort().map((w) =>
      `<span class="chip">${esc(w)}<button type="button" data-remove="${esc(w)}" aria-label="${esc(w)} সরান">×</button></span>`
    ).join('');
  }

  function renderRules() {
    rulesBox.innerHTML = Object.values(Spell.RULES).map((r) => `
      <div class="rule-card">
        <b>${esc(r.title)}</b>
        <span class="tag ${r.severity}">${r.severity === 'error' ? 'নিশ্চিত ভুল' : 'সম্ভাব্য ভুল'}</span>
        <div class="muted">${esc(r.explanation)}</div>
      </div>`).join('');
  }

  function fixOne(i) {
    const issue = result.issues[i];
    if (!issue) return;
    input.value = result.text.slice(0, issue.start) + issue.suggestion + result.text.slice(issue.end);
    run();
  }

  function ignoreOne(i) {
    const issue = result.issues[i];
    if (!issue) return;
    personal.add(issue.word);
    savePersonal();
    renderPersonal();
    run();
  }

  function focusIssue(i) {
    document.querySelectorAll('.issue.active, mark.active').forEach((el) => el.classList.remove('active'));
    const card = document.getElementById(`issue-${i}`);
    const mark = output.querySelector(`mark[data-i="${i}"]`);
    if (card) { card.classList.add('active'); card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    if (mark) mark.classList.add('active');
  }

  // ---- ঘটনা ----
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(run, 200);
  });

  output.addEventListener('click', (e) => {
    const mark = e.target.closest('mark');
    if (mark) focusIssue(Number(mark.dataset.i));
  });
  output.addEventListener('keydown', (e) => {
    const mark = e.target.closest('mark');
    if (mark && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); focusIssue(Number(mark.dataset.i)); }
  });

  issuesBox.addEventListener('click', (e) => {
    const fix = e.target.closest('[data-fix]');
    const ignore = e.target.closest('[data-ignore]');
    if (fix) fixOne(Number(fix.dataset.fix));
    if (ignore) ignoreOne(Number(ignore.dataset.ignore));
  });

  personalBox.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove]');
    if (!btn) return;
    personal.delete(btn.dataset.remove);
    savePersonal();
    renderPersonal();
    run();
  });

  // .txt ফাইল খোলা
  const fileInput = document.getElementById('file-input');
  document.getElementById('btn-open').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { input.value = String(reader.result); run(); };
    reader.readAsText(file, 'utf-8');
    fileInput.value = '';
  });

  // ঠিক করা লেখা কপি
  document.getElementById('btn-copy').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(input.value);
      btn.textContent = 'কপি হয়েছে ✓';
    } catch (err) {
      input.select();
      document.execCommand('copy');
      btn.textContent = 'কপি হয়েছে ✓';
    }
    setTimeout(() => { btn.textContent = 'লেখা কপি'; }, 1500);
  });

  // ভুলের তালিকা CSV ফাইলে (Excel-এ বাংলা ঠিক দেখাতে শুরুতে BOM)
  document.getElementById('btn-csv').addEventListener('click', () => {
    const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const rows = [['word', 'suggestion', 'severity', 'rules', 'position']].concat(
      result.issues.map((i) => [i.word, i.suggestion, i.severity, i.rules.map((r) => r.id).join('+'), i.start]));
    const csv = '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'banan-report.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  document.getElementById('btn-sample').addEventListener('click', () => { input.value = Spell.sample; run(); });
  document.getElementById('btn-clear').addEventListener('click', () => { input.value = ''; run(); input.focus(); });
  document.getElementById('btn-fix-all').addEventListener('click', () => {
    input.value = Spell.fixText(input.value, { personal });
    run();
  });

  // ---- শুরু ----
  renderRules();
  renderPersonal();
  if (!input.value) input.value = Spell.sample;
  run();
})();
