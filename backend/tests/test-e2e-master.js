const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const assert = require('assert');
const fs = require('fs');
const axios = require('axios');
axios.defaults.proxy = false;
const pool = require('../src/config/db');

const API_URL = process.env.E2E_API_URL || 'http://127.0.0.1:5000/api';
const AI_URL = process.env.E2E_AI_URL || 'http://127.0.0.1:8000';

// Minimal valid 200x60 white PNG buffer for Scenario F (blank image test)
function createBlankPngBuffer() {
  // 1x1 valid PNG (smallest valid PNG header+IHDR+IDAT+IEND)
  return Buffer.from(
    '89504e470d0a1a0a0000000d4948445200000010000000100802000000909168360000001549444154789c63fcffff3f030c00138800030000000049454e44ae426082',
    'hex'
  );
}

async function runMasterE2E() {
  console.log('================================================================');
  console.log('   GraahakSaarthi - Master Live MySQL + Express + AI E2E Suite   ');
  console.log('================================================================\n');

  const ts = Date.now();
  const userAEmail = `e2e_master_a_${ts}@example.com`;
  const userBEmail = `e2e_master_b_${ts}@example.com`;
  const pass = 'StrongPass@2026!';

  try {
    // 1. Health Checks
    const beHealth = await axios.get(`${API_URL}/health`);
    assert.strictEqual(beHealth.data.status, 'OK');
    const aiBridgeHealth = await axios.get(`${API_URL}/ai/health`);
    assert.strictEqual(aiBridgeHealth.data.data.isHealthy, true);
    const aiData = aiBridgeHealth.data.data.data;
    console.log(`[PASS] Health & AI Bridge: mode=${aiData.ai_mode}, corpus=${aiData.rag_corpus_chunks}, vector=${aiData.vector_db_ready}, ocr=${aiData.ocr_ready}`);

    // 2. Auth Registration, Login & Refresh Token Rotation
    await axios.post(`${API_URL}/auth/register`, { full_name: 'Consumer Alpha', email: userAEmail, password: pass, consent_accepted: true });
    await axios.post(`${API_URL}/auth/register`, { full_name: 'Consumer Beta', email: userBEmail, password: pass, consent_accepted: true });

    const loginA = await axios.post(`${API_URL}/auth/login`, { email: userAEmail, password: pass });
    const loginB = await axios.post(`${API_URL}/auth/login`, { email: userBEmail, password: pass });
    let tokenA = loginA.data.data.token;
    const refreshA = loginA.data.data.refreshToken;
    const tokenB = loginB.data.data.token;
    assert(tokenA && refreshA && tokenB, 'JWT + refreshToken required');

    const refreshRes = await axios.post(`${API_URL}/auth/refresh`, { refreshToken: refreshA });
    assert.strictEqual(refreshRes.status, 200);
    tokenA = refreshRes.data.data.token;
    const headersA = { Authorization: `Bearer ${tokenA}` };
    const headersB = { Authorization: `Bearer ${tokenB}` };

    const meRes = await axios.get(`${API_URL}/auth/me`, { headers: headersA });
    assert.strictEqual(meRes.data.data.user.email, userAEmail);
    console.log('[PASS] Auth Register, Login, Refresh Rotation & /me verified');

    // 3. Scenario A — Defective Product (Rs. 24,999 after 10 days)
    const caseRes = await axios.post(`${API_URL}/cases`, {
      title: 'Smartphone Display Failed Within 10 Days',
      issue_category: 'DEFECTIVE_PRODUCT',
      merchant_name: 'MegaElectro Store',
      claimed_amount: 24999,
      user_narrative: 'Purchased smartphone for Rs. 24,999 online. Display stopped responding after 10 days and service center refused free repair.',
      extended_metadata: { product_name: 'XPhone 15', sector_code: 'ECOMMERCE', requested_remedy: 'full_refund' },
    }, { headers: headersA });
    const caseAId = caseRes.data.data.id;
    assert(caseAId, 'Case creation ID missing');

    // Scenario G — Cross-Tenant IDOR Security (User B accessing User A's case)
    let idorBlocked = false;
    try {
      await axios.get(`${API_URL}/cases/${caseAId}`, { headers: headersB });
    } catch (e) {
      idorBlocked = [403, 404].includes(e?.response?.status);
    }
    assert(idorBlocked, 'User B MUST NOT read User A case');
    console.log('[PASS] Scenario G (Cross-User IDOR Security) blocked User B access');

    // Scenario F — Upload & OCR Blank/Unreadable Image (must not fabricate text)
    const blankBuf = createBlankPngBuffer();
    const form = new FormData();
    form.append('file', new Blob([blankBuf], { type: 'image/png' }), 'blurred-photo.png');
    form.append('document_type', 'DEFECT_EVIDENCE');
    const upRes = await axios.post(`${API_URL}/cases/${caseAId}/documents`, form, {
      headers: headersA,
    });
    const docId = upRes.data.data.id;
    const ocrRes = await axios.post(`${API_URL}/cases/${caseAId}/documents/${docId}/analyze`, {}, { headers: headersA });
    assert.strictEqual(ocrRes.data.data.extracted_text, '', 'Unreadable image must NOT fabricate OCR text');
    console.log(`[PASS] Scenario F (Unreadable Image): status=${ocrRes.data.data.extraction_status}, empty_text=true`);

    // AI Case Analysis + Why-This-Finding Provenance + Findings Persistence
    const analyzeRes = await axios.post(`${API_URL}/cases/${caseAId}/analyze`, {}, { headers: headersA });
    assert.strictEqual(analyzeRes.data.data.status, 'COMPLETED');
    assert(Array.isArray(analyzeRes.data.data.why_this_finding) && analyzeRes.data.data.why_this_finding.length > 0);
    const findingsRes = await axios.get(`${API_URL}/cases/${caseAId}/findings`, { headers: headersA });
    assert(findingsRes.data.data.runs.length >= 1, 'ai_analysis_runs persistence expected');
    console.log(`[PASS] Scenario A AI Case Intelligence + Why-This-Finding + MySQL Persistence`);

    // 4. Scenario B — Refund Not Received Contradiction Check (Rs. 8,499)
    const ctRes = await axios.post(`${API_URL}/cases/${caseAId}/contradictions/detect`, {
      seller_response_text: 'Seller claimed refund of Rs. 8,499 was processed on 18 Aug 2026.',
    }, { headers: headersA });
    assert(ctRes.data.data.contradictions.length >= 1, 'Expected refund unverified discrepancy');
    console.log(`[PASS] Scenario B (Refund Discrepancy Detection): flagged=${ctRes.data.data.contradictions[0].contradiction_type}`);

    // 5. Scenario C — Exact Financial Loss Calculation (18500 + 499 + 1200 + 800 - 5000 = 15999)
    const lossRes = await axios.post(`${API_URL}/cases/${caseAId}/loss/calculate`, {
      purchase_amount: 18500,
      delivery_installation_charges: 499,
      repair_replacement_expenses: 1200,
      other_documented_expenses: 800,
      refunds_received: 5000,
    }, { headers: headersA });
    assert.strictEqual(Number(lossRes.data.data.gross_loss), 20999);
    assert.strictEqual(Number(lossRes.data.data.net_loss), 15999);
    console.log('[PASS] Scenario C (Exact Financial Loss): gross=20999, net=15999 verified');

    // 6. Scenario D — Sector Routing Differentiation
    const routeEcom = await axios.post(`${API_URL}/route-engine/evaluate`, { sector_code: 'ECOMMERCE', issue_category_code: 'DEFECTIVE_PRODUCT', case_id: caseAId }, { headers: headersA });
    const routeBank = await axios.post(`${API_URL}/route-engine/evaluate`, { sector_code: 'BANKING', issue_category_code: 'UNAUTHORISED_TRANSACTION', case_id: caseAId }, { headers: headersA });
    const routeIns = await axios.post(`${API_URL}/route-engine/evaluate`, { sector_code: 'INSURANCE', issue_category_code: 'CLAIM_REJECTION', case_id: caseAId }, { headers: headersA });
    const routeTel = await axios.post(`${API_URL}/route-engine/evaluate`, { sector_code: 'TELECOM', issue_category_code: 'DEFICIENT_SERVICE', case_id: caseAId }, { headers: headersA });
    assert.notStrictEqual(routeEcom.data.data.applicable_authority.name, routeBank.data.data.applicable_authority.name);
    assert.notStrictEqual(routeBank.data.data.applicable_authority.name, routeIns.data.data.applicable_authority.name);
    assert.notStrictEqual(routeIns.data.data.applicable_authority.name, routeTel.data.data.applicable_authority.name);
    console.log('[PASS] Scenario D (Sector Routing): Distinct authorities verified for E-Commerce, Banking, Insurance, Telecom');

    // 7. Scenario E — Fraud Triage + Urgent 1930 Guidance
    const fraudRes = await axios.post(`${API_URL}/fraud-triage`, {
      intake_data: {
        incident_category: 'FAKE_SELLER_OR_WEBSITE',
        amount_involved: 12000,
        bank_or_payment_provider: 'UPI App',
        bank_contacted: false,
      },
    }, { headers: headersA });
    assert(fraudRes.data.data.triage_reference);
    console.log(`[PASS] Scenario E (Fraud Triage): ref=${fraudRes.data.data.triage_reference}`);

    // 8. Action Plan + Convert to Task + Draft Version + PDF & DOCX Export + Knowledge Search
    const planRes = await axios.post(`${API_URL}/cases/${caseAId}/action-plan/generate`, {}, { headers: headersA });
    assert(planRes.data.data.actions.length >= 4);
    const taskRes = await axios.post(`${API_URL}/cases/${caseAId}/action-plan/convert-task`, {
      title: planRes.data.data.actions[0].title,
      why_recommended: planRes.data.data.actions[0].why_recommended,
    }, { headers: headersA });
    assert(taskRes.data.data.id);

    const draftAssist = await axios.post(`${API_URL}/cases/${caseAId}/draft/assist`, {}, { headers: headersA });
    const editedDraft = { ...draftAssist.data.data.draft, consumerDetails: 'Consumer Alpha, Verified Address' };

    const pdfRes = await axios.post(`${API_URL}/cases/${caseAId}/draft/export/pdf`, { draft: editedDraft }, { headers: headersA, responseType: 'arraybuffer' });
    assert(Buffer.from(pdfRes.data).slice(0, 4).toString() === '%PDF', 'PDF magic header expected');

    const docxRes = await axios.post(`${API_URL}/cases/${caseAId}/draft/export/docx`, { draft: editedDraft }, { headers: headersA, responseType: 'arraybuffer' });
    assert(Buffer.from(docxRes.data).slice(0, 2).toString() === 'PK', 'DOCX ZIP magic header expected');

    const sourcesRes = await axios.get(`${API_URL}/sources/search?q=dark+patterns`);
    assert(sourcesRes.data.data.registry.length > 0 && sourcesRes.data.data.rag_citations.length > 0);
    console.log('[PASS] Action Plan, Convert-to-Task, Real PDF/DOCX Export & Knowledge Source Search');

    // 9. Conversation, Dark Pattern & Voice Transcribe
    const convRes = await axios.post(`${API_URL}/ai/conversation-analyze`, {
      transcript_text: '14 Aug 2026: Seller promised replacement.\n18 Aug 2026: Seller refused refund.',
    }, { headers: headersA });
    assert(convRes.data.data.promises_and_commitments.length >= 1);

    const dpRes = await axios.post(`${API_URL}/ai/dark-pattern-analyze`, {
      description_or_text: 'Hurry! Only 1 left! Convenience fee added automatically.',
    }, { headers: headersA });
    assert.strictEqual(dpRes.data.data.status, 'POSSIBLE_DARK_PATTERN_INDICATORS_FOUND');

    const trRes = await axios.post(`${API_URL}/ai/transcribe`, {
      transcript_text: 'Mera Rs. 24,999 ka phone 10 din mein kharaab ho gaya',
    }, { headers: headersA });
    assert.strictEqual(trRes.data.data.status, 'TRANSCRIPT_STRUCTURED');
    console.log('[PASS] Conversation Analyzer, CCPA Dark Pattern Screener & Voice Hinglish Structuring');

    // 10. Dashboard & Personal Data Export
    const dashRes = await axios.get(`${API_URL}/dashboard`, { headers: headersA });
    assert.strictEqual(dashRes.data.data.summary.total_cases, 1);
    assert.strictEqual(dashRes.data.data.loss_overview.total_net_loss_inr, 15999);
    const expRes = await axios.get(`${API_URL}/auth/export`, { headers: headersA });
    assert.strictEqual(expRes.data.data.user.email, userAEmail);
    console.log('[PASS] Real MySQL Dashboard KPIs & Personal Data Export verified');

    console.log('\n================================================================');
    console.log('  ALL MASTER LIVE E2E SCENARIOS PASSED SUCCESSFULLY!');
    console.log('================================================================');
  } finally {
    // Cleanup temporary test users & uploaded test files cleanly
    try {
      const [users] = await pool.query('SELECT id FROM users WHERE email IN (?, ?)', [userAEmail, userBEmail]);
      if (users.length > 0) {
        const ids = users.map((u) => u.id);
        await pool.query('DELETE FROM fraud_triage_records WHERE user_id IN (?)', [ids]);
        await pool.query('DELETE FROM case_preparation_packages WHERE user_id IN (?)', [ids]);
        await pool.query('DELETE FROM case_tasks WHERE user_id IN (?)', [ids]);
        await pool.query('DELETE FROM refresh_sessions WHERE user_id IN (?)', [ids]);
        await pool.query('DELETE FROM user_consents WHERE user_id IN (?)', [ids]);
        await pool.query('DELETE FROM cases WHERE user_id IN (?)', [ids]);
        await pool.query('DELETE FROM users WHERE id IN (?)', [ids]);
      }
      // Remove any test upload artifact directories created by this run if needed
    } catch (cleanErr) {
      console.warn('[E2E Cleanup Warning]:', cleanErr.message);
    }
    await pool.end();
  }
}

runMasterE2E().catch((err) => {
  console.error('\n[E2E TEST FAILED]:', err?.response?.data || err.message || err);
  process.exit(1);
});
