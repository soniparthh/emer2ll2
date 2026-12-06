// LegalDesk seed — only touches desk_* tables for two demo users. No Gemini chat calls (embeddings only for the sample doc).
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { admin } = require('../config/supabase');
const DI = require('../utils/deskIndexer');

const RENTAL = `RESIDENTIAL RENTAL AGREEMENT (SAMPLE)
This Rental Agreement is made on 1 April 2026 at Pune between Mr. Rohan Mehta (Landlord) and Mr. Aarav Kapoor (Tenant).
1. Premises: Flat No. 304, Green Park Residency, Baner, Pune - 411045.
2. Term: 11 months starting 1 April 2026 and ending 28 February 2027.
3. Rent: Rs. 18,000 per month, payable on or before the 5th day of each month by bank transfer. A late fee of Rs. 500 per day applies after the 10th.
4. Security Deposit: Rs. 1,08,000 (six months' rent), refundable within 30 days of vacating, after deducting unpaid dues and the cost of damage beyond normal wear and tear.
5. Lock-in: Neither party may terminate during the first 6 months. If the Tenant leaves during the lock-in, the entire deposit is forfeited.
6. Notice: After the lock-in, either party may terminate with one month's written notice.
7. Maintenance: The Tenant pays society maintenance and electricity. Major structural repairs are the Landlord's responsibility.
8. Use: The premises shall be used only for residence. No sub-letting without written consent.
9. Entry: The Landlord may inspect the premises at any time without notice.
10. Escalation: Rent increases by 10% on renewal.
11. Jurisdiction: Courts at Pune shall have exclusive jurisdiction.
Signed by both parties in the presence of two witnesses.`;

async function byEmail(email) {
  const { data } = await admin.from('profiles').select('id, full_name').eq('email', email).maybeSingle();
  return data;
}

async function chat(uid, title, msgs, minutesAgo) {
  const base = Date.now() - minutesAgo * 60000;
  const { data: c } = await admin.from('desk_chats').insert({ user_id: uid, title, created_at: new Date(base).toISOString(), updated_at: new Date(base + msgs.length * 1000).toISOString() }).select().single();
  await admin.from('desk_messages').insert(msgs.map(([role, content], i) => ({ chat_id: c.id, user_id: uid, role, content, created_at: new Date(base + i * 1000).toISOString() })));
  return c;
}

(async () => {
  try {
    const aarav = await byEmail('aarav.student@legallens.dev');
    const vikram = await byEmail('vikram.adv@legallens.dev');
    if (!aarav || !vikram) throw new Error('Seed users missing');
    for (const u of [aarav, vikram]) {
      await DI.removeUserDocs(u.id);
      await admin.from('desk_documents').delete().eq('user_id', u.id);
      await admin.from('desk_chats').delete().eq('user_id', u.id);
    }

    await chat(aarav.id, 'Article 21 in simple words', [
      ['user', 'Explain Article 21 in simple words'],
      ['assistant', '**Short Answer:** Article 21 of the Constitution of India protects your right to life and personal liberty. The State can take these away only through a fair, just and reasonable legal procedure.\n\n**Explanation:** "Life" here means more than staying alive. It includes living with dignity. After Maneka Gandhi v. Union of India (Supreme Court, 1978), any law that limits liberty must follow a fair procedure, not an arbitrary one.\n\n**Relevant Provisions:**\n- Article 21, Constitution of India: protects life and personal liberty.\n- Article 32, Constitution of India: lets you approach the Supreme Court directly if this right is violated.\n\n**Landmark Cases:**\n- Maneka Gandhi v. Union of India, Supreme Court, 1978: procedure must be fair, just and reasonable.\n- Justice K.S. Puttaswamy v. Union of India, Supreme Court, 2017: privacy is part of Article 21.\n\nThis is educational information, not legal advice.'],
      ['user', 'Does it apply to foreigners too?'],
      ['assistant', '**Short Answer:** Yes. Article 21 uses the word "person", so it protects foreigners in India as well as citizens.\n\n**Explanation:** Some fundamental rights, such as the six freedoms in Article 19, are only for citizens. Article 21 is available to everyone within India\'s territory.\n\nThis is educational information, not legal advice.'],
    ], 180);
    await chat(aarav.id, 'Consideration in contract law', [
      ['user', 'What does consideration mean in contract law?'],
      ['assistant', '**Short Answer:** Consideration is the "price" for a promise: something of value that each side gives or promises in return.\n\n**Explanation:** Under Section 2(d) of the Indian Contract Act, 1872, consideration can be an act, an abstinence (not doing something) or a promise, made at the promisor\'s desire. In India it can also come from a third party.\n\n**Relevant Provisions:**\n- Section 2(d), Indian Contract Act, 1872: defines consideration.\n- Section 25, Indian Contract Act, 1872: an agreement without consideration is void, subject to listed exceptions.\n\nThis is educational information, not legal advice.'],
    ], 60);
    await chat(vikram.id, 'Anticipatory bail under BNSS', [
      ['user', 'Which section of BNSS deals with anticipatory bail?'],
      ['assistant', '**Short Answer:** Anticipatory bail is now provided in Section 482 of the Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS), corresponding to Section 438 of the CrPC, 1973.\n\n**Caution:** Whether the BNSS or the CrPC applies depends on when the proceedings began. Proceedings pending before 1 July 2024 generally continue under the CrPC.\n\nThis is educational information, not legal advice.'],
    ], 240);
    await chat(vikram.id, 'Cheating — BNS vs IPC', [
      ['user', 'What is the BNS equivalent of Section 420 IPC?'],
      ['assistant', '**Short Answer:** Cheating and dishonestly inducing delivery of property, formerly Section 420 IPC, is now covered by Section 318 of the Bharatiya Nyaya Sanhita, 2023 (BNS).\n\n**Caution:** Please verify the exact sub-section against the official text before relying on it in a pleading.\n\nThis is educational information, not legal advice.'],
    ], 30);
    console.log('Chats: 4 (2 each)');

    const { data: doc } = await admin.from('desk_documents').insert({ user_id: aarav.id, filename: 'Sample_Rental_Agreement.pdf', mime: 'application/pdf', size_bytes: RENTAL.length, storage_path: null, status: 'processing' }).select().single();
    const n = await DI.storeChunks(doc.id, aarav.id, RENTAL);
    await admin.from('desk_documents').update({ status: 'ready' }).eq('id', doc.id);
    console.log('Sample document for Aarav: ready,', n, 'chunk(s)');
    console.log('✓ LegalDesk seed complete');
    process.exit(0);
  } catch (e) {
    console.error('SEED FAIL:', e.message);
    process.exit(1);
  }
})();
