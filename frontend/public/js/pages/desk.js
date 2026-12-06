var LL = (window.LL = window.LL || {});
LL.pages = LL.pages || {};

// ============================================================
// LegalDesk — LawAdvisor research workspace (chats, documents, history).
// ============================================================

const DK_SUGGESTIONS = [
  ['scale', 'Explain Article 21 in simple words'],
  ['file-search', 'Summarise a document I upload'],
  ['handshake', 'What does consideration mean in contract law?'],
  ['graduation-cap', 'Suggest courses to learn criminal law'],
];
const DK_DISCLAIMER = 'LegalDesk provides educational information only. It is not legal advice and does not create a lawyer-client relationship. Consult a qualified advocate for your situation.';
const DK_ACCEPT = '.pdf,.doc,.docx,.jpg,.jpeg,.png';

function dkStyles() {
  if (document.getElementById('dk-styles')) return;
  const s = document.createElement('style');
  s.id = 'dk-styles';
  s.textContent = `
  .dk-wrap{display:grid;grid-template-columns:260px minmax(0,1fr) 290px;gap:16px;height:calc(100vh - 150px);min-height:560px}
  .dk-col{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);display:flex;flex-direction:column;min-height:0;overflow:hidden}
  .dk-head{padding:14px 16px;border-bottom:1px solid var(--line-soft);display:flex;align-items:center;justify-content:space-between;gap:8px}
  .dk-scroll{overflow-y:auto;flex:1;min-height:0}
  .dk-chat{padding:10px 12px;margin:4px 8px;border-radius:10px;cursor:pointer;display:flex;align-items:center;gap:8px;transition:background-color .15s}
  .dk-chat:hover{background:rgba(255,255,255,0.04)} .dk-chat.active{background:var(--gold-soft)}
  .dk-chat .t{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px}
  .dk-chat .a{display:none;gap:2px} .dk-chat:hover .a,.dk-chat.active .a{display:flex}
  .dk-ib{background:none;border:0;color:var(--ink-soft);cursor:pointer;padding:4px;border-radius:6px;display:inline-flex;align-items:center;gap:4px;font-size:12px;transition:color .15s,background-color .15s}
  .dk-ib:hover{color:var(--gold-bright);background:rgba(255,255,255,0.05)} .dk-ib i,.dk-ib svg{width:14px;height:14px}
  .dk-msgs{padding:22px 26px;display:flex;flex-direction:column;gap:18px}
  .dk-row{display:flex;gap:12px;animation:dkIn .25s ease-out} .dk-row.user{justify-content:flex-end}
  .dk-av{width:32px;height:32px;border-radius:10px;flex-shrink:0;display:grid;place-items:center;background:rgba(139,92,246,.16);color:#B9A2FF}
  .dk-av svg{width:17px;height:17px}
  .dk-bub{max-width:78%;padding:13px 16px;border-radius:14px;line-height:1.6;font-size:14.5px;word-wrap:break-word}
  .dk-row.user .dk-bub{background:var(--gold-soft);border:1px solid var(--line);border-top-right-radius:4px;white-space:pre-wrap}
  .dk-row.bot .dk-bub{background:rgba(255,255,255,0.03);border:1px solid var(--line-soft);border-top-left-radius:4px}
  .dk-bub p{margin:0 0 8px} .dk-bub p:last-child{margin:0} .dk-bub ul,.dk-bub ol{margin:4px 0 10px;padding-left:20px} .dk-bub li{margin:3px 0} .dk-bub b{color:var(--gold-bright)}
  .dk-acts{display:flex;gap:4px;margin-top:6px;opacity:.75} .dk-row.user .dk-acts{justify-content:flex-end}
  .dk-err{border-color:rgba(209,67,67,.4)!important;background:rgba(209,67,67,.08)!important}
  .dk-dots span{display:inline-block;width:7px;height:7px;margin-right:4px;border-radius:50%;background:var(--gold);animation:dkB 1.2s infinite ease-in-out}
  .dk-dots span:nth-child(2){animation-delay:.15s} .dk-dots span:nth-child(3){animation-delay:.3s}
  @keyframes dkB{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-4px)}}
  @keyframes dkIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
  .dk-compose{border-top:1px solid var(--line-soft);padding:14px 18px 12px}
  .dk-box{display:flex;gap:10px;align-items:flex-end;background:rgba(255,255,255,0.03);border:1px solid var(--line);border-radius:14px;padding:8px 8px 8px 14px;transition:border-color .15s}
  .dk-box:focus-within{border-color:var(--gold)}
  .dk-box textarea{flex:1;background:none;border:0;outline:0;color:var(--ink);font:inherit;font-size:14.5px;resize:none;max-height:160px;padding:6px 0}
  .dk-disc{font-size:11.5px;color:var(--ink-faint);margin-top:8px;line-height:1.45}
  .dk-empty{flex:1;display:flex;flex-direction:column;justify-content:center;padding:40px 44px;animation:dkIn .4s ease-out}
  .dk-empty h1{font-family:var(--serif);font-size:44px;line-height:1.05;margin:14px 0 10px;font-weight:600}
  .dk-empty h1 em{color:var(--gold-bright);font-style:italic}
  .dk-sug{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:28px;max-width:640px}
  .dk-chip{display:flex;gap:12px;align-items:flex-start;text-align:left;padding:15px 16px;border-radius:14px;border:1px solid var(--line);background:rgba(255,255,255,0.02);color:var(--ink);cursor:pointer;font:inherit;font-size:14px;transition:border-color .15s,transform .15s,background-color .15s}
  .dk-chip:hover{border-color:var(--gold);background:var(--gold-soft);transform:translateY(-2px)}
  .dk-chip svg{width:18px;height:18px;color:var(--gold-bright);flex-shrink:0;margin-top:1px}
  .dk-doc{padding:11px 14px;border-bottom:1px solid var(--line-soft);display:flex;gap:10px;align-items:flex-start}
  .dk-doc .n{font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .dk-badge{font-size:10.5px;padding:2px 8px;border-radius:999px;font-weight:600;letter-spacing:.3px;text-transform:uppercase}
  .dk-badge.ready{background:rgba(23,165,116,.15);color:#3ED39B} .dk-badge.processing{background:var(--gold-soft);color:var(--gold-bright)} .dk-badge.failed{background:rgba(209,67,67,.15);color:#F07B7B}
  .dk-pill{font-size:12px;padding:4px 10px;border-radius:999px;border:1px solid var(--line);color:var(--ink-soft);white-space:nowrap}
  .dk-attached{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}
  .dk-attached span{font-size:12px;padding:3px 9px;border-radius:999px;background:rgba(139,92,246,.14);color:#C9B8FF;display:inline-flex;gap:5px;align-items:center}
  .dk-attached svg{width:12px;height:12px}
  .dk-lang{display:inline-flex;border:1px solid var(--line);border-radius:999px;padding:2px;gap:2px}
  .dk-lang button{background:none;border:0;color:var(--ink-soft);font:inherit;font-size:12px;padding:4px 10px;border-radius:999px;cursor:pointer;transition:background-color .15s,color .15s}
  .dk-lang button.on{background:var(--gold);color:#1a1205;font-weight:600}
  .dk-courses{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;margin-top:10px}
  .dk-course{display:flex;gap:10px;align-items:center;padding:10px;border:1px solid var(--line);border-radius:12px;background:rgba(23,165,116,.06);cursor:pointer;transition:border-color .15s,transform .15s}
  .dk-course:hover{border-color:var(--green-bright);transform:translateY(-2px)}
  .dk-course img{width:54px;height:54px;border-radius:8px;object-fit:cover;flex-shrink:0}
  .dk-exp{display:flex;gap:12px;align-items:center;width:100%;text-align:left;padding:14px;border:1px solid var(--line);border-radius:12px;background:rgba(255,255,255,0.02);color:var(--ink);font:inherit;cursor:pointer;transition:border-color .15s}
  .dk-exp:hover{border-color:var(--gold)} .dk-exp svg{width:20px;height:20px;color:var(--gold-bright)}
  @media (max-width:1100px){.dk-wrap{grid-template-columns:1fr;height:auto}.dk-col{min-height:200px}.dk-main{min-height:70vh;order:-1}.dk-sug{grid-template-columns:1fr}.dk-empty h1{font-size:34px}}
  `;
  document.head.appendChild(s);
}

LL.desk = LL.desk || { chats: [], docs: [], chatId: null, messages: [], attached: [], usage: null, busy: false, filter: '' };

// ---------- Safe rendering: escape FIRST, then only bold / bullets / numbered / line breaks ----------
function dkFormat(text) {
  const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let html = ''; let list = null;
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  LL.esc(text).split('\n').forEach((raw) => {
    const line = raw.trimEnd();
    const ul = /^\s*[-•*]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ul) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += `<li>${inline(ul[1])}</li>`; return; }
    if (ol) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += `<li>${inline(ol[1])}</li>`; return; }
    close();
    if (line.trim()) html += `<p>${inline(line)}</p>`;
  });
  close();
  return html;
}

function dkTime(iso) {
  const d = new Date(iso); const today = new Date();
  return d.toDateString() === today.toDateString() ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

// ---------- Router ----------
LL.pages.desk = async function (parts) {
  dkStyles();
  const D = LL.desk;
  D.chatId = parts[0] || null;
  D.messages = []; D.attached = []; D.pending = null;
  LL.shell('desk', `<div class="spinner"></div>`, `<h2 style="margin:0">LegalDesk</h2>`);
  try {
    const [c, d, u, pr] = await Promise.all([LL.get('/desk/chats'), LL.get('/desk/documents'), LL.get('/desk/usage'), LL.get('/desk/prefs')]);
    D.chats = c.chats; D.docs = d.documents; D.usage = u; D.lang = pr.language;
    if (D.chatId) {
      try { const r = await LL.get('/desk/chats/' + D.chatId); D.messages = r.messages; D.attached = r.documents.map((x) => x.id); }
      catch (e) { LL.toast('Chat not found', 'err'); return LL.go('#/desk'); }
    }
  } catch (e) { LL.toast(e.message || 'Could not load LegalDesk', 'err'); }
  dkRender();
  if (D.prefill && !D.chatId) { const q = D.prefill; D.prefill = null; LL.deskAct.send(q); }
};

// Open LegalDesk with a question from anywhere in LegalLens (lesson, book, dashboard…).
LL.askDesk = function (question) {
  LL.desk.prefill = String(question || '').slice(0, 2000);
  LL.desk.attached = [];
  if (location.hash === '#/desk') LL.pages.desk([]); else LL.go('#/desk');
};

// Dashboard widget: fill recent LegalDesk chats.
LL.deskDashRecent = async function () {
  const box = LL.$('#dash-desk-recent'); if (!box) return;
  try {
    const { chats } = await LL.get('/desk/chats');
    box.innerHTML = chats.length
      ? chats.slice(0, 3).map((c) => `<div class="side-link" data-testid="dash-desk-chat" style="padding:8px 10px" onclick="LL.go('#/desk/${c.id}')"><i data-lucide="message-square-text"></i><span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${LL.esc(c.title)}</span></div>`).join('')
      : '<div class="muted" style="font-size:13px">No chats yet. Your LawAdvisor conversations will appear here.</div>';
    LL.icons();
  } catch (e) { box.innerHTML = ''; }
};

function dkRender() {
  const D = LL.desk;
  const chat = D.chats.find((c) => c.id === D.chatId);
  LL.shell('desk', `<div class="dk-wrap" data-testid="desk-page">
    <section class="dk-col" data-testid="desk-history">
      <div class="dk-head"><b style="font-size:14px">Chat history</b>
        <button class="btn btn-gold btn-sm" data-testid="desk-new-chat" onclick="LL.deskAct.newChat()"><i data-lucide="plus"></i>New</button></div>
      <div style="padding:10px 12px 4px"><input class="input" id="dk-filter" data-testid="desk-chat-search" placeholder="Search chats…" value="${LL.esc(D.filter)}" oninput="LL.deskAct.filter(this.value)" style="font-size:13px;padding:8px 12px"></div>
      <div class="dk-scroll" id="dk-chatlist">${dkChatList()}</div>
    </section>
    <section class="dk-col dk-main" data-testid="desk-conversation">
      <div class="dk-head">
        <div style="display:flex;align-items:center;gap:10px;min-width:0"><div class="dk-av"><i data-lucide="scale"></i></div>
          <div style="min-width:0"><b data-testid="desk-chat-title" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${LL.esc(chat ? chat.title : 'LawAdvisor')}</b>
          <span style="font-size:12px;color:var(--ink-faint)">Legal research assistant · Indian law</span></div></div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;justify-content:flex-end">
          <div class="dk-lang" data-testid="desk-lang-switch" title="Answer language">${[['en', 'English'], ['hi', 'हिंदी'], ['hinglish', 'Hinglish']].map(([k, l]) => `<button class="${(D.lang || 'en') === k ? 'on' : ''}" data-testid="desk-lang-${k}" onclick="LL.deskAct.setLang('${k}')">${l}</button>`).join('')}</div>
          <span class="dk-pill" data-testid="desk-usage">${dkUsageText()}</span>
          ${D.messages.length ? `<button class="dk-ib" data-testid="desk-copy-chat" onclick="LL.deskAct.copyChat()" title="Copy whole conversation"><i data-lucide="clipboard-copy"></i>Copy chat</button><button class="dk-ib" data-testid="desk-export-chat" onclick="LL.deskAct.exportChat()" title="Download or save to Google Drive"><i data-lucide="download"></i>Export</button>` : ''}
        </div>
      </div>
      <div class="dk-scroll" id="dk-scroll" style="display:flex;flex-direction:column">${D.messages.length || D.pending ? `<div class="dk-msgs" id="dk-msgs">${dkMessages()}</div>` : dkEmpty()}</div>
      <div class="dk-compose">
        <div class="dk-attached" id="dk-attached">${dkAttachedChips()}</div>
        <div class="dk-box">
          <textarea id="dk-input" data-testid="desk-input" rows="1" maxlength="2000" placeholder="Ask LawAdvisor a legal question…" oninput="LL.deskAct.grow(this)" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();LL.deskAct.send()}"></textarea>
          <span id="dk-count" style="font-size:11px;color:var(--ink-faint);align-self:center">0/2000</span>
          <button class="btn btn-gold btn-sm" data-testid="desk-send" id="dk-send" onclick="LL.deskAct.send()" ${D.busy ? 'disabled' : ''}><i data-lucide="send"></i></button>
        </div>
        <div class="dk-disc" data-testid="desk-disclaimer">${DK_DISCLAIMER}</div>
      </div>
    </section>
    <section class="dk-col" data-testid="desk-documents">
      <div class="dk-head"><b style="font-size:14px">My Documents</b>
        <label class="btn btn-ghost btn-sm" style="cursor:pointer" data-testid="desk-upload-btn"><i data-lucide="upload"></i>Upload<input type="file" id="dk-file" accept="${DK_ACCEPT}" style="display:none" onchange="LL.deskAct.upload(this)"></label></div>
      <div style="padding:10px 14px;font-size:12px;color:var(--ink-faint);border-bottom:1px solid var(--line-soft)">PDF, DOC, DOCX, JPG or PNG · up to 10 MB. Tick a document to use it in ${D.chatId ? 'this chat' : 'your next chat'}.</div>
      <div class="dk-scroll" id="dk-docs">${dkDocs()}</div>
    </section>
  </div>`, `<h2 style="margin:0">LegalDesk</h2>`);
  dkScrollBottom();
  const inp = LL.$('#dk-input'); if (inp) inp.focus();
}

function dkUsageText() {
  const u = LL.desk.usage; if (!u) return '';
  return `${u.remaining}/${u.limit} questions left today`;
}

function dkChatList() {
  const D = LL.desk;
  const f = D.filter.trim().toLowerCase();
  const list = f ? D.chats.filter((c) => c.title.toLowerCase().includes(f)) : D.chats;
  if (!list.length) return `<div style="padding:18px 16px;font-size:13px;color:var(--ink-faint)">${f ? 'No chats match your search.' : 'No chats yet. Your conversations will appear here.'}</div>`;
  return list.map((c) => `<div class="dk-chat ${c.id === D.chatId ? 'active' : ''}" data-testid="desk-chat-item" onclick="LL.go('#/desk/${c.id}')">
    <i data-lucide="message-square-text" style="width:15px;height:15px;color:var(--ink-faint);flex-shrink:0"></i>
    <span class="t" title="${LL.esc(c.title)}">${LL.esc(c.title)}</span>
    <span style="font-size:11px;color:var(--ink-faint)">${dkTime(c.updated_at)}</span>
    <span class="a" onclick="event.stopPropagation()">
      <button class="dk-ib" data-testid="desk-chat-rename" title="Rename" onclick="LL.deskAct.rename('${c.id}')"><i data-lucide="pencil"></i></button>
      <button class="dk-ib" data-testid="desk-chat-delete" title="Delete" onclick="LL.deskAct.remove('${c.id}')"><i data-lucide="trash-2"></i></button>
    </span></div>`).join('');
}

function dkEmpty() {
  const name = ((LL.state.profile || {}).full_name || '').split(' ')[0];
  return `<div class="dk-empty" data-testid="desk-empty-state">
    <span class="dk-pill" style="align-self:flex-start;color:#C9B8FF;border-color:rgba(139,92,246,.35)"><i data-lucide="sparkles" style="width:12px;height:12px;vertical-align:-1px"></i> LawAdvisor · LegalDesk</span>
    <h1>${name ? `Good to see you, ${LL.esc(name)}.<br>` : ''}What would you like to <em>understand</em> today?</h1>
    <p style="color:var(--ink-soft);max-width:560px;margin:0;font-size:15px;line-height:1.6">Ask about the Constitution, contracts, criminal law or your rights. LawAdvisor draws on your LegalLearn courses, the LegalLens library and any document you attach, all under Indian law.</p>
    <div class="dk-sug">${DK_SUGGESTIONS.map(([icon, q], i) => `<button class="dk-chip" data-testid="desk-suggestion-${i}" onclick="LL.deskAct.suggest(${i})"><i data-lucide="${icon}"></i><span>${LL.esc(q)}</span></button>`).join('')}</div>
  </div>`;
}

function dkMessages() {
  const D = LL.desk;
  const lastBot = D.messages.map((m) => m.role).lastIndexOf('assistant');
  let html = D.messages.map((m, i) => m.role === 'user'
    ? `<div class="dk-row user" data-testid="desk-msg-user"><div style="max-width:78%;display:flex;flex-direction:column;align-items:flex-end"><div class="dk-bub" style="max-width:100%">${LL.esc(m.content)}</div>
        <div class="dk-acts"><button class="dk-ib" data-testid="desk-copy-msg" onclick="LL.deskAct.copy(${i})"><i data-lucide="copy"></i>Copy</button><button class="dk-ib" data-testid="desk-edit-msg" title="Put this question back in the box" onclick="LL.deskAct.reuse(${i})"><i data-lucide="corner-down-left"></i>Reuse</button></div></div></div>`
    : `<div class="dk-row bot" data-testid="desk-msg-assistant"><div class="dk-av"><i data-lucide="scale"></i></div><div style="max-width:78%;min-width:0"><div class="dk-bub" style="max-width:100%">${dkFormat(m.content)}</div>
        ${dkCourseCards(m)}
        <div class="dk-acts"><button class="dk-ib" data-testid="desk-copy-msg" onclick="LL.deskAct.copy(${i})"><i data-lucide="copy"></i>Copy</button><button class="dk-ib" data-testid="desk-export-msg" onclick="LL.deskAct.exportMsg(${i})"><i data-lucide="download"></i>Download</button>${i === lastBot && !D.busy ? `<button class="dk-ib" data-testid="desk-regenerate" onclick="LL.deskAct.regenerate()"><i data-lucide="refresh-cw"></i>Regenerate</button>` : ''}</div></div></div>`).join('');
  const p = D.pending;
  if (p && p.state === 'typing') html += `<div class="dk-row bot" data-testid="desk-typing"><div class="dk-av"><i data-lucide="scale"></i></div><div class="dk-bub"><span class="dk-dots"><span></span><span></span><span></span></span><span style="font-size:12px;color:var(--ink-faint);margin-left:6px">LawAdvisor is researching…</span></div></div>`;
  if (p && p.state === 'error') html += `<div class="dk-row bot" data-testid="desk-error"><div class="dk-av"><i data-lucide="alert-triangle"></i></div><div class="dk-bub dk-err">${LL.esc(p.message)}<div style="margin-top:10px"><button class="btn btn-ghost btn-sm" data-testid="desk-retry" onclick="LL.deskAct.retry()"><i data-lucide="rotate-ccw"></i>Retry</button></div></div></div>`;
  if (p && p.state === 'cap') html += `<div class="dk-row bot" data-testid="desk-cap"><div class="dk-av"><i data-lucide="hourglass"></i></div><div class="dk-bub dk-err"><b>Daily limit reached.</b><br>${LL.esc(p.message)}<div style="font-size:12px;margin-top:6px;color:var(--ink-soft)">Questions remaining today: ${LL.desk.usage ? LL.desk.usage.remaining : 0}</div></div></div>`;
  return html;
}

function dkCourseCards(m) {
  const list = (m.meta && m.meta.courses) || [];
  if (!list.length) return '';
  return `<div class="dk-courses" data-testid="desk-course-cards">${list.map((c) => `<div class="dk-course" data-testid="desk-course-card" onclick="LL.go('#/course/${c.id}')">
    <img src="${LL.esc(c.thumbnail_url || LL.ASSETS.hero)}" alt="" onerror="this.style.display='none'">
    <div style="min-width:0"><div style="font-size:10.5px;color:var(--green-bright);text-transform:uppercase;letter-spacing:.4px;font-weight:600">LegalLearn course</div>
      <b style="display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${LL.esc(c.title)}</b>
      <span style="font-size:11.5px;color:var(--ink-faint)">${c.enrolled ? 'Enrolled · Continue' : c.access_type === 'free_open' ? 'Free · View course' : 'Restricted · View course'}</span></div></div>`).join('')}</div>`;
}

// ---------- Export (PDF / Word) + Save to Google Drive (download, then open Drive) ----------
const dkPlain = (t) => String(t || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*[-*]\s+/gm, '• ');
const dkSlug = (t) => (String(t || 'legaldesk').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'legaldesk');

function dkPdf(name, title, items) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight(); const M = 48; let y = 60;
  const line = (text, size, bold, rgb) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    doc.splitTextToSize(text, W - 2 * M).forEach((l) => { if (y > H - 50) { doc.addPage(); y = 60; } doc.text(l, M, y); y += size * 1.45; });
  };
  line('LegalLens · LegalDesk', 10, true, [150, 120, 30]);
  line(title, 17, true, [20, 20, 20]); y += 6;
  items.forEach((m) => {
    line(m.role === 'user' ? 'You' : 'LawAdvisor', 11, true, [150, 120, 30]);
    dkPlain(m.content).split('\n').forEach((p) => { if (p.trim()) line(p, 10.5, false, [40, 40, 40]); else y += 5; });
    y += 10;
  });
  line(DK_DISCLAIMER, 8.5, false, [120, 120, 120]);
  doc.save(name + '.pdf');
}

function dkWord(name, title, items) {
  const body = items.map((m) => `<p style="color:#96781e"><b>${m.role === 'user' ? 'You' : 'LawAdvisor'}</b></p>${m.role === 'user' ? `<p>${LL.esc(m.content)}</p>` : dkFormat(m.content)}`).join('<br>');
  const html = `<html><head><meta charset="utf-8"><title>${LL.esc(title)}</title></head><body style="font-family:Calibri,Arial,sans-serif;font-size:11pt"><p style="color:#96781e"><b>LegalLens · LegalDesk</b></p><h2>${LL.esc(title)}</h2>${body}<p style="color:#888;font-size:9pt">${DK_DISCLAIMER}</p></body></html>`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff', html], { type: 'application/msword' }));
  a.download = name + '.doc'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function dkAttachedChips() {
  const D = LL.desk;
  const docs = D.docs.filter((d) => D.attached.includes(d.id));
  return docs.map((d) => `<span data-testid="desk-attached-chip"><i data-lucide="paperclip"></i>${LL.esc(d.filename)}</span>`).join('');
}

function dkDocs() {
  const D = LL.desk;
  let html = D.uploading ? `<div class="dk-doc" data-testid="desk-doc-uploading"><i data-lucide="loader" style="width:16px;height:16px;color:var(--gold)"></i><div style="flex:1;min-width:0"><div class="n">${LL.esc(D.uploading)}</div><span class="dk-badge processing">Processing</span></div></div>` : '';
  if (!D.docs.length && !D.uploading) return `<div style="padding:22px 16px;font-size:13px;color:var(--ink-faint);line-height:1.6"><i data-lucide="file-text" style="width:28px;height:28px;display:block;margin-bottom:8px;color:var(--ink-faint)"></i>Upload an agreement, notice or judgment and ask LawAdvisor to summarise or explain it.</div>`;
  html += D.docs.map((d) => `<div class="dk-doc" data-testid="desk-doc-item">
    <input type="checkbox" data-testid="desk-doc-attach" style="margin-top:3px;accent-color:var(--gold)" ${D.attached.includes(d.id) ? 'checked' : ''} ${d.status !== 'ready' ? 'disabled' : ''} title="${d.status === 'ready' ? 'Use in this chat' : 'Not ready'}" onchange="LL.deskAct.attach('${d.id}', this.checked)">
    <div style="flex:1;min-width:0"><div class="n" title="${LL.esc(d.filename)}">${LL.esc(d.filename)}</div>
      <div style="display:flex;gap:8px;align-items:center;margin-top:4px"><span class="dk-badge ${d.status}" data-testid="desk-doc-status">${d.status}</span><span style="font-size:11px;color:var(--ink-faint)">${d.size_bytes ? Math.max(1, Math.round(d.size_bytes / 1024)) + ' KB' : ''}</span></div>
      ${d.status === 'failed' && d.error ? `<div style="font-size:11.5px;color:#F07B7B;margin-top:4px">${LL.esc(d.error)}</div>` : ''}</div>
    <button class="dk-ib" data-testid="desk-doc-delete" title="Delete document" onclick="LL.deskAct.deleteDoc('${d.id}')"><i data-lucide="trash-2"></i></button>
  </div>`).join('');
  return html;
}

function dkRefresh(parts) {
  const D = LL.desk;
  if (parts.includes('msgs')) {
    const sc = LL.$('#dk-scroll');
    if (sc) sc.innerHTML = D.messages.length || D.pending ? `<div class="dk-msgs" id="dk-msgs">${dkMessages()}</div>` : dkEmpty();
    dkScrollBottom();
  }
  if (parts.includes('chats')) { const el = LL.$('#dk-chatlist'); if (el) el.innerHTML = dkChatList(); }
  if (parts.includes('docs')) { const el = LL.$('#dk-docs'); if (el) el.innerHTML = dkDocs(); const a = LL.$('#dk-attached'); if (a) a.innerHTML = dkAttachedChips(); }
  if (parts.includes('usage')) { const el = LL.$('[data-testid="desk-usage"]'); if (el) el.textContent = dkUsageText(); }
  const btn = LL.$('#dk-send'); if (btn) btn.disabled = !!D.busy;
  LL.icons();
}

function dkScrollBottom() { const sc = LL.$('#dk-scroll'); if (sc) sc.scrollTop = sc.scrollHeight; }

async function dkCopyText(text) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
  LL.toast('Copied to clipboard');
}

// ============================================================
// Actions
// ============================================================
LL.deskAct = {
  grow(el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 160) + 'px'; const c = LL.$('#dk-count'); if (c) c.textContent = `${el.value.length}/2000`; },
  filter(v) { LL.desk.filter = v; dkRefresh(['chats']); },

  async ensureChat() {
    const D = LL.desk;
    if (D.chatId) return D.chatId;
    const r = await LL.post('/desk/chats', {});
    D.chats.unshift(r.chat); D.chatId = r.chat.id;
    history.replaceState(null, '', '#/desk/' + r.chat.id);
    if (D.attached.length) await LL.post(`/desk/chats/${D.chatId}/documents`, { document_ids: D.attached });
    return D.chatId;
  },

  async newChat() { LL.desk.attached = []; if (location.hash === '#/desk') LL.pages.desk([]); else LL.go('#/desk'); },

  async send(textOverride) {
    const D = LL.desk;
    if (D.busy) return;
    const inp = LL.$('#dk-input');
    const text = (textOverride != null ? textOverride : (inp ? inp.value : '')).trim();
    if (!text) return;
    if (text.length > 2000) return LL.toast('Questions can be at most 2000 characters', 'err');
    D.busy = true;
    if (inp && textOverride == null) { inp.value = ''; LL.deskAct.grow(inp); }
    D.messages.push({ role: 'user', content: text, _local: true });
    D.pending = { state: 'typing', text };
    const firstRender = !LL.$('#dk-msgs');
    if (firstRender) dkRender(); else dkRefresh(['msgs']);
    try {
      const id = await LL.deskAct.ensureChat();
      const r = await LL.post(`/desk/chats/${id}/messages`, { message: text });
      D.messages.pop(); D.messages.push(r.user_message, r.assistant_message);
      D.pending = null; D.usage = r.usage;
      const c = D.chats.find((x) => x.id === id);
      if (c) { c.title = r.title; c.updated_at = new Date().toISOString(); D.chats = [c, ...D.chats.filter((x) => x.id !== id)]; }
      const t = LL.$('[data-testid="desk-chat-title"]'); if (t) t.textContent = r.title;
    } catch (e) {
      D.messages.pop();
      if (e.status === 429) { D.pending = { state: 'cap', message: e.message, text }; D.usage = Object.assign({}, D.usage, { remaining: 0 }); }
      else D.pending = { state: 'error', message: e.message || "LegalDesk couldn't answer right now. Please try again.", text };
      if (inp && !inp.value) inp.value = text;
    }
    D.busy = false;
    if (firstRender || !LL.$('[data-testid="desk-copy-chat"]')) dkRender(); else dkRefresh(['msgs', 'chats', 'usage']);
  },

  retry() { const p = LL.desk.pending; if (!p) return; LL.desk.pending = null; const inp = LL.$('#dk-input'); if (inp) inp.value = ''; if (p.regen) return LL.deskAct.regenerate(); LL.deskAct.send(p.text); },

  async regenerate() {
    const D = LL.desk;
    if (D.busy || !D.chatId) return;
    const idx = D.messages.map((m) => m.role).lastIndexOf('assistant');
    if (idx < 0) return;
    D.busy = true;
    const old = D.messages[idx];
    D.messages.splice(idx, 1); D.pending = { state: 'typing' };
    dkRefresh(['msgs']);
    try {
      const r = await LL.post(`/desk/chats/${D.chatId}/regenerate`);
      D.messages.splice(idx, 0, r.assistant_message); D.pending = null; D.usage = r.usage;
    } catch (e) {
      D.messages.splice(idx, 0, old);
      D.pending = e.status === 429 ? { state: 'cap', message: e.message } : { state: 'error', message: e.message || "LegalDesk couldn't answer right now. Please try again.", regen: true };
      if (e.status === 429) D.usage = Object.assign({}, D.usage, { remaining: 0 });
    }
    D.busy = false;
    dkRefresh(['msgs', 'usage']);
  },

  async setLang(lang) {
    const D = LL.desk; if (D.lang === lang) return;
    try {
      await LL.put('/desk/prefs', { language: lang }); D.lang = lang;
      document.querySelectorAll('[data-testid^="desk-lang-"]').forEach((b) => b.classList.toggle('on', b.dataset.testid === 'desk-lang-' + lang));
      LL.toast({ en: 'LawAdvisor will answer in English', hi: 'LawAdvisor अब हिंदी में जवाब देगा', hinglish: 'LawAdvisor ab Hinglish mein jawab dega' }[lang]);
    } catch (e) { LL.toast(e.message, 'err'); }
  },

  exportMsg(i) {
    const D = LL.desk; const m = D.messages[i]; if (!m) return;
    const q = D.messages.slice(0, i).reverse().find((x) => x.role === 'user');
    D._exp = { title: q ? q.content.slice(0, 80) : 'LawAdvisor answer', items: q ? [q, m] : [m] };
    LL.deskAct._exportModal('Download this answer');
  },
  exportChat() {
    const D = LL.desk; const chat = D.chats.find((c) => c.id === D.chatId);
    D._exp = { title: chat ? chat.title : 'LegalDesk chat', items: D.messages.slice() };
    LL.deskAct._exportModal('Export this conversation');
  },
  _exportModal(title) {
    LL.modal(title, `<div style="display:flex;flex-direction:column;gap:10px">
      <button class="dk-exp" data-testid="desk-export-pdf" onclick="LL.deskAct.doExport('pdf')"><i data-lucide="file-text"></i><div><b>PDF</b><div style="font-size:12px;color:var(--ink-faint)">Best for sharing and printing</div></div></button>
      <button class="dk-exp" data-testid="desk-export-word" onclick="LL.deskAct.doExport('word')"><i data-lucide="file-type"></i><div><b>Word document</b><div style="font-size:12px;color:var(--ink-faint)">Editable; best for Hindi text</div></div></button>
      <button class="dk-exp" data-testid="desk-export-drive" onclick="LL.deskAct.doExport('drive')"><i data-lucide="hard-drive-upload"></i><div><b>Save to Google Drive</b><div style="font-size:12px;color:var(--ink-faint)">Downloads the file and opens your Drive so you can upload it</div></div></button>
    </div>`, () => LL.icons());
  },
  doExport(kind) {
    const exp = LL.desk._exp; if (!exp) return;
    const name = 'LegalDesk-' + dkSlug(exp.title);
    const hindi = exp.items.some((m) => /[\u0900-\u097F]/.test(m.content));
    const asWord = kind === 'word' || hindi;
    try { if (asWord) dkWord(name, exp.title, exp.items); else dkPdf(name, exp.title, exp.items); }
    catch (e) { return LL.toast('Could not create the file', 'err'); }
    if (hindi && kind !== 'word') LL.toast('Saved as a Word file so Hindi text displays correctly');
    if (kind === 'drive') {
      window.open('https://drive.google.com/drive/my-drive', '_blank', 'noopener');
      LL.toast('File downloaded. In Google Drive, click New → File upload and choose it.');
    } else if (!hindi || kind === 'word') LL.toast('Downloaded');
    LL.closeModal();
  },

  copy(i) { const m = LL.desk.messages[i]; if (m) dkCopyText(m.content); },
  reuse(i) { const m = LL.desk.messages[i]; const inp = LL.$('#dk-input'); if (m && inp) { inp.value = m.content; LL.deskAct.grow(inp); inp.focus(); } },
  copyChat() {
    const chat = LL.desk.chats.find((c) => c.id === LL.desk.chatId);
    const body = LL.desk.messages.map((m) => `${m.role === 'user' ? 'You' : 'LawAdvisor'}:\n${m.content}`).join('\n\n');
    dkCopyText(`${chat ? chat.title : 'LegalDesk chat'}\n\n${body}\n\n— ${DK_DISCLAIMER}`);
  },

  suggest(i) {
    const q = DK_SUGGESTIONS[i][1];
    if (i === 1) {
      const ready = LL.desk.docs.filter((d) => d.status === 'ready');
      if (!ready.length) { LL.toast('Upload a document first, then tick it to attach'); const f = LL.$('#dk-file'); if (f) f.click(); return; }
      if (!LL.desk.attached.length) LL.desk.attached = [ready[0].id];
      return LL.deskAct.send('Summarise the attached document');
    }
    LL.deskAct.send(q);
  },

  async rename(id) {
    const c = LL.desk.chats.find((x) => x.id === id); if (!c) return;
    LL.modal('Rename chat', `<div style="display:flex;flex-direction:column;gap:12px">
      <input class="input" id="dk-rename" data-testid="desk-rename-input" maxlength="80" value="${LL.esc(c.title)}">
      <div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn btn-ghost" onclick="LL.closeModal()">Cancel</button><button class="btn btn-gold" data-testid="desk-rename-save" onclick="LL.deskAct.saveRename('${id}')">Save</button></div></div>`,
      () => { const i = LL.$('#dk-rename'); if (i) { i.focus(); i.select(); i.onkeydown = (e) => { if (e.key === 'Enter') LL.deskAct.saveRename(id); }; } });
  },
  async saveRename(id) {
    const title = ((LL.$('#dk-rename') || {}).value || '').trim();
    if (!title) return LL.toast('Title is required', 'err');
    try { await LL.put('/desk/chats/' + id, { title }); const c = LL.desk.chats.find((x) => x.id === id); if (c) c.title = title; LL.closeModal(); dkRefresh(['chats']); if (id === LL.desk.chatId) { const t = LL.$('[data-testid="desk-chat-title"]'); if (t) t.textContent = title; } LL.toast('Chat renamed'); }
    catch (e) { LL.toast(e.message, 'err'); }
  },
  async remove(id) {
    if (!confirm('Delete this chat permanently? This cannot be undone.')) return;
    try { await LL.del('/desk/chats/' + id); LL.desk.chats = LL.desk.chats.filter((x) => x.id !== id); LL.toast('Chat deleted'); if (id === LL.desk.chatId) LL.go('#/desk'); else dkRefresh(['chats']); }
    catch (e) { LL.toast(e.message, 'err'); }
  },

  async upload(input) {
    const f = input.files && input.files[0]; input.value = '';
    if (!f) return;
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (!['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'].includes(ext)) return LL.toast('Only PDF, DOC, DOCX, JPG, JPEG or PNG files are allowed', 'err');
    if (f.size > 10 * 1024 * 1024) return LL.toast('File must be 10 MB or smaller', 'err');
    const D = LL.desk;
    D.uploading = f.name; dkRefresh(['docs']);
    const fd = new FormData(); fd.append('file', f);
    try {
      const r = await LL.post('/desk/documents', fd, true);
      D.docs.unshift(r.document);
      if (r.document.status === 'ready') {
        D.attached = [...new Set([...D.attached, r.document.id])];
        if (D.chatId) await LL.post(`/desk/chats/${D.chatId}/documents`, { document_ids: D.attached });
        LL.toast('Document ready and attached');
      } else LL.toast(r.document.error || 'Document could not be processed', 'err');
    } catch (e) { LL.toast(e.message, 'err'); }
    D.uploading = null; dkRefresh(['docs']);
  },
  async attach(id, on) {
    const D = LL.desk;
    const next = on ? [...new Set([...D.attached, id])] : D.attached.filter((x) => x !== id);
    try { if (D.chatId) await LL.post(`/desk/chats/${D.chatId}/documents`, { document_ids: next }); D.attached = next; }
    catch (e) { LL.toast(e.message, 'err'); }
    dkRefresh(['docs']);
  },
  async deleteDoc(id) {
    if (!confirm('Delete this document? It will be removed from all chats.')) return;
    try { await LL.del('/desk/documents/' + id); LL.desk.docs = LL.desk.docs.filter((d) => d.id !== id); LL.desk.attached = LL.desk.attached.filter((x) => x !== id); LL.toast('Document deleted'); dkRefresh(['docs']); }
    catch (e) { LL.toast(e.message, 'err'); }
  },
};
