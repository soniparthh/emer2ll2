var LL = (window.LL = window.LL || {});
window.LL = window.LL || {};
LL.pages = LL.pages || {};

LL.pages.verification = async function () {
  await LL.loadMe();
  const p = LL.state.profile;
  if (!['lawyer', 'organization'].includes(p.identity)) { LL.shell('verification', `<div class="empty"><i data-lucide="info"></i><p>Professional verification is for Lawyers and Organizations only.</p></div>`, `<h1>Verification</h1>`); return; }

  let d = { current: null, history: [] };
  try { d = await LL.get('/verification/me'); } catch (e) {}
  const cur = d.current;
  const status = cur ? cur.status : 'none';
  const canSubmit = ['none', 'draft', 'rejected', 'resubmission_required'].includes(status);

  const stateBadge = {
    none: '<span class="badge badge-gray">Not submitted</span>',
    draft: '<span class="badge badge-gray">Draft</span>',
    pending: '<span class="badge badge-pending">Pending</span>',
    under_review: '<span class="badge badge-pending">Under review</span>',
    approved: '<span class="badge badge-verified">Approved</span>',
    rejected: '<span class="badge badge-red">Rejected</span>',
    resubmission_required: '<span class="badge badge-red">Resubmission required</span>',
    revoked: '<span class="badge badge-red">Revoked</span>',
  }[status];

  const flow = ['Draft', 'Pending', 'Under Review', 'Approved'];
  const curIdx = { none: -1, draft: 0, pending: 1, under_review: 2, approved: 3 }[status] ?? 1;

  LL.shell('verification', `
    <div class="card card-pad" style="margin-bottom:22px">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div><h3 style="font-size:20px">Current status ${stateBadge}</h3>
        <p class="muted" style="font-size:14px;margin-top:4px">You retain full platform access regardless of verification. This only controls your Verified badge.</p></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:20px;flex-wrap:wrap">
        ${flow.map((f, i) => `<div style="flex:1;min-width:120px;text-align:center">
          <div style="height:6px;border-radius:99px;background:${i <= curIdx ? 'linear-gradient(90deg,var(--green-bright),var(--gold))' : 'rgba(255,255,255,.07)'}"></div>
          <span style="font-size:12px;color:${i <= curIdx ? 'var(--gold-bright)' : 'var(--ink-faint)'};margin-top:6px;display:block">${f}</span></div>`).join('')}
      </div>
      ${cur && cur.review_note ? `<div class="card card-pad" style="margin-top:16px;background:rgba(209,67,67,.08)"><b>Reviewer note:</b> <span class="muted">${LL.esc(cur.review_note)}</span></div>` : ''}
    </div>

    ${canSubmit ? `<div class="card card-pad" style="margin-bottom:22px">
      <h3 style="font-size:19px;margin-bottom:6px">${status === 'none' ? 'Submit for verification' : 'Resubmit for verification'}</h3>
      <p class="muted" style="font-size:14px;margin-bottom:16px">Provide a supporting document (Bar ID card, certificate of practice, or registration certificate) and a short note.</p>
      <div class="field"><label>Supporting note</label><textarea class="input" id="v-note" placeholder="Any context for the reviewer"></textarea></div>
      <div class="field"><label>Document <span class="faint">(PDF, DOC, DOCX, JPG, PNG)</span></label><input class="input" type="file" id="v-doc" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"></div>
      <div style="display:flex;gap:10px">
        <button class="btn btn-ghost" id="v-draft">Save draft</button>
        <button class="btn btn-gold" id="v-submit">Submit for review</button>
      </div>
    </div>` : ''}

    <h3 style="font-size:19px;margin-bottom:12px">History</h3>
    ${d.history.length ? d.history.map((h) => `<div class="card card-pad" style="margin-bottom:10px;display:flex;justify-content:space-between">
      <div><b>${LL.esc((h.from_status || 'submission').replace('_', ' '))} → ${LL.esc(h.to_status.replace('_', ' '))}</b>${h.note ? `<div class="muted" style="font-size:13px">${LL.esc(h.note)}</div>` : ''}</div>
      <span class="faint" style="font-size:12px">${new Date(h.created_at).toLocaleString()}</span></div>`).join('')
      : `<div class="muted">No history yet.</div>`}
  `, `<h1>Professional Verification ${LL.badgeVerify()}</h1>`);

  async function submit(action) {
    const fd = new FormData();
    fd.append('action', action);
    fd.append('submitted_data', JSON.stringify({ note: LL.$('#v-note').value || '' }));
    const doc = LL.$('#v-doc').files[0];
    if (doc) fd.append('document', doc);
    try { await LL.post('/verification/submit', fd, true); LL.toast(action === 'save_draft' ? 'Draft saved' : 'Submitted for review'); LL.pages.verification(); }
    catch (err) { LL.toast(err.message, 'err'); }
  }
  if (canSubmit) {
    LL.$('#v-draft').addEventListener('click', () => submit('save_draft'));
    LL.$('#v-submit').addEventListener('click', () => submit('submit'));
  }
};
