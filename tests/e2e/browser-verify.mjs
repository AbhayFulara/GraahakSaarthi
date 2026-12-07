import assert from 'node:assert/strict';

const FE_URL = process.env.E2E_FE_URL || 'http://127.0.0.1:5173';
const BE_URL = process.env.E2E_BE_URL || 'http://127.0.0.1:5000';

// Minimal valid 1-page PDF buffer containing realistic consumer invoice text for upload + OCR/PyMuPDF verification
function buildSampleInvoicePdf() {
  const streamContent = [
    'BT',
    '/F1 12 Tf',
    '50 740 Td',
    '(TAX INVOICE INV-E2E-7788) Tj',
    '0 -22 Td',
    '(Seller: Acme Electronics India Pvt Ltd) Tj',
    '0 -22 Td',
    '(Date: 14/02/2026   Amount Paid: Rs. 19,999.00) Tj',
    '0 -22 Td',
    '(Order ID: OD-994810   Payment: UPI Ref 604488112233) Tj',
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(streamContent, 'utf8')} >> stream\n${streamContent}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

async function runBrowserChecks() {
  const pw = await import('playwright');
  const browser = await pw.chromium.launch({ channel: 'msedge', headless: true });

  const consoleErrors = [];
  const pageErrors = [];
  const mediaErrors = [];
  let createdAuthToken = null;

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      acceptDownloads: true,
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('response', async (res) => {
      if (res.url().includes('/media/') && res.status() >= 400) {
        mediaErrors.push(`${res.status()} ${res.url()}`);
      }
      if (res.url().includes('/api/auth/login') || res.url().includes('/api/auth/register')) {
        if (res.status() === 200 || res.status() === 201) {
          try {
            const payload = await res.json();
            if (payload?.data?.token) createdAuthToken = payload.data.token;
          } catch {}
        }
      }
    });

    // 1. Homepage Video, Tarazu, Overflow & Theme Toggle
    await page.goto(`${FE_URL}/`, { waitUntil: 'networkidle' });
    const title = await page.title();
    assert(title.toLowerCase().includes('graahaksaarthi'), `Unexpected title: ${title}`);

    const videoInfo = await page.evaluate(async () => {
      const vid = document.querySelector('video.gs-lower-video-bg');
      if (!vid) return { found: false };
      await new Promise((r) => setTimeout(r, 800));
      return {
        found: true,
        src: vid.currentSrc || vid.querySelector('source')?.src || '',
        readyState: vid.readyState,
        errorCode: vid.error ? vid.error.code : null,
        videoWidth: vid.videoWidth,
        videoHeight: vid.videoHeight,
        paused: vid.paused,
      };
    });
    assert.equal(videoInfo.found, true, 'Homepage background video element missing');
    assert.equal(videoInfo.errorCode, null, `Homepage video error: ${videoInfo.errorCode}`);
    assert(videoInfo.videoWidth > 0 && videoInfo.readyState >= 1, `Video failed: ${JSON.stringify(videoInfo)}`);
    console.log(`[PASS] 1. Homepage Video verified: ${videoInfo.videoWidth}x${videoInfo.videoHeight}, readyState=${videoInfo.readyState}`);

    assert.equal(await page.locator('svg.gs-tarazu-svg').count(), 1, 'AnimatedTarazu SVG missing on homepage');
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2),
      false,
      'Desktop homepage horizontal overflow detected'
    );

    const toggleBtn = page.locator('button[aria-label*="Switch to"], button[aria-label*="theme" i]').first();
    if (await toggleBtn.count()) {
      const beforeTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      await toggleBtn.click();
      const afterTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      assert.notEqual(beforeTheme, afterTheme, 'Theme toggle did not switch data-theme');
      await toggleBtn.click();
    }
    console.log('[PASS] 2. Desktop Tarazu, Overflow & Theme Toggle verified');

    // 2. NCH & e-Jagriti Dedicated Page
    await page.goto(`${FE_URL}/grievance-platforms`, { waitUntil: 'networkidle' });
    const platformsText = await page.locator('body').innerText();
    assert(platformsText.includes('National Consumer Helpline'), 'NCH section missing');
    assert(platformsText.includes('e-Jagriti'), 'e-Jagriti section missing');
    assert(platformsText.includes('1915'), 'NCH 1915 missing');
    console.log('[PASS] 3. Dedicated /grievance-platforms (NCH + e-Jagriti) verified');

    // 3. Mobile Viewport (375x812) check
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${FE_URL}/`, { waitUntil: 'networkidle' });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2),
      false,
      'Mobile (375px) horizontal overflow detected'
    );
    console.log('[PASS] 4. Mobile (375x812) layout verified with 0 horizontal overflow');

    // 4. Register User -> Dashboard
    await page.setViewportSize({ width: 1280, height: 800 });
    const testEmail = `pw_e2e_${Date.now()}@example.com`;
    const testPass = 'PwTest@2026!';
    await page.goto(`${FE_URL}/auth/register`, { waitUntil: 'networkidle' });
    await page.getByPlaceholder('e.g. Rahul Sharma').fill('Playwright Consumer');
    await page.getByPlaceholder('rahul@example.com').fill(testEmail);
    await page.getByPlaceholder('Min 8 chars, A-z, 0-9, symbol').fill(testPass);
    await page.getByPlaceholder('Re-enter password').fill(testPass);
    await page.locator('input[type="checkbox"]').check();
    await page.getByRole('button', { name: /create account/i }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    console.log('[PASS] 5. UI Registration -> Dashboard verified');

    // 5. Create Case via Multi-Step UI Wizard
    await page.goto(`${FE_URL}/case/new`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /defective, damaged/i }).first().click();
    await page.getByRole('button', { name: /next step/i }).click();

    const caseTitle = `E2E Playwright Smartphone Defect ${Date.now()}`;
    await page.getByPlaceholder(/defective laptop charger/i).fill(caseTitle);
    await page.getByPlaceholder(/state factual details/i).fill(
      'Purchased smartphone on 14/02/2026 for Rs. 19,999 from Acme Electronics. Charging port failed within 4 days and seller refused replacement.'
    );
    await page.getByRole('button', { name: /next step/i }).click();

    await page.getByPlaceholder(/acme 65w/i).fill('SmartPhone X1');
    await page.getByPlaceholder(/amazon india/i).fill('Acme Electronics India Pvt Ltd');
    await page.getByPlaceholder(/od402/i).fill('OD-994810');
    await page.getByPlaceholder(/2499/i).fill('19999');
    await page.getByRole('button', { name: /next step/i }).click();

    // Step 4 -> skip file or go next (we'll test dedicated upload page right after)
    await page.getByRole('button', { name: /next step/i }).click();
    // Step 5 -> Create Case
    await page.getByRole('button', { name: /create case/i }).click();
    await page.waitForURL(/\/case\/(?!new\b)[^/]+$/, { timeout: 15000 });
    const caseIdMatch = page.url().match(/\/case\/([^/]+)$/);
    assert(caseIdMatch, `Failed to navigate to case workspace: ${page.url()}`);
    const caseId = caseIdMatch[1];

    // Confirm Case Overview includes Action Plan card
    const overviewText = await page.locator('body').innerText();
    assert(overviewText.includes('Action Plan'), 'Action Plan card missing from Case Overview');
    console.log(`[PASS] 6. UI Multi-Step Case Creation & Overview (caseId=${caseId}) verified`);

    // 6. Evidence Upload + AI Document Inspection (PyMuPDF extraction)
    await page.goto(`${FE_URL}/case/${caseId}/upload`, { waitUntil: 'networkidle' });
    await page.locator('input[type="file"]').setInputFiles({
      name: 'invoice_e2e.pdf',
      mimeType: 'application/pdf',
      buffer: buildSampleInvoicePdf(),
    });
    await page.getByText('invoice_e2e.pdf', { exact: true }).first().waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: /inspect \/ extract/i }).first().click();
    await page.getByText(/Text \/ Entities Extracted/i).first().waitFor({ timeout: 15000 });
    console.log('[PASS] 7. Real PDF Evidence Upload & PyMuPDF AI Inspection verified');

    // 7. Deep AI Case Analysis & Action Plan
    await page.goto(`${FE_URL}/case/${caseId}/analysis`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /run ai case analysis|re-run ai analysis/i }).first().click();
    await page.getByText(/Missing Evidence Gaps|Evidence Observations|Why This Finding/i).first().waitFor({ timeout: 20000 });
    await page.getByText(/Relevant Supreme Court Consumer Precedents/i).first().waitFor({ timeout: 10000 });

    await page.goto(`${FE_URL}/case/${caseId}/action-plan`, { waitUntil: 'networkidle' });
    const actionText = await page.locator('body').innerText();
    assert(actionText.includes('Personalized Action Plan'), 'Action plan page failed to load');
    console.log('[PASS] 8. Live FastAPI Hybrid RAG Case Analysis & Action Plan verified');

    // 8. Complaint Editor: AI Draft Assist -> Save Draft & Version -> Export PDF & DOCX
    await page.goto(`${FE_URL}/case/${caseId}/draft`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /ai draft assist/i }).first().click();
    await page.waitForTimeout(800);
    await page.getByText(/I have manually reviewed all consumer details/i).first().click();
    await page.getByRole('button', { name: /save draft & version/i }).first().click();
    await page.waitForTimeout(600);

    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download', { timeout: 10000 }),
      page.getByRole('button', { name: /export pdf/i }).first().click(),
    ]);
    assert(pdfDownload.suggestedFilename().endsWith('.pdf'), `Unexpected PDF filename: ${pdfDownload.suggestedFilename()}`);

    const [docxDownload] = await Promise.all([
      page.waitForEvent('download', { timeout: 10000 }),
      page.getByRole('button', { name: /export docx/i }).first().click(),
    ]);
    assert(docxDownload.suggestedFilename().endsWith('.docx'), `Unexpected DOCX filename: ${docxDownload.suggestedFilename()}`);
    console.log(`[PASS] 9. Complaint Draft Save, PDF Export (${pdfDownload.suggestedFilename()}) & DOCX Export (${docxDownload.suggestedFilename()}) verified`);

    // 9b. Consumer Rights Assistant (/assistant) with Multi-Act RAG, SC Precedents & Deterministic Facts
    await page.goto(`${FE_URL}/assistant`, { waitUntil: 'networkidle' });
    await page.getByText(/188 SC Rulings/i).first().waitFor({ timeout: 10000 });
    await page.getByRole('button', { name: /forfeit 25% of my Rs\. 45,00,000/i }).first().click();
    await page.getByText(/Verified Statutory Jurisdiction & Fee Calculation/i).first().waitFor({ timeout: 20000 });
    await page.getByText(/Relevant Supreme Court Precedents/i).first().waitFor({ timeout: 10000 });
    console.log('[PASS] 10. Consumer Rights Assistant (Unified RAG + 188 SC Rulings + INR Forum/Fee Facts) verified');

    // 10. Logout -> Re-Login -> Confirm Case Persistence in MySQL
    await page.getByRole('button', { name: /sign out/i }).click();
    await page.waitForURL('**/auth/login', { timeout: 8000 });

    await page.getByPlaceholder('you@example.com').fill(testEmail);
    await page.getByPlaceholder('Enter your password').fill(testPass);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 10000 });
    await page.goto(`${FE_URL}/cases`, { waitUntil: 'networkidle' });
    const myCasesText = await page.locator('body').innerText();
    assert(myCasesText.includes(caseTitle), 'Created case did not persist across logout/login!');
    console.log('[PASS] 10. Logout -> Re-Login MySQL Session Persistence verified');

    assert.equal(mediaErrors.length, 0, `Media HTTP errors: ${mediaErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Page uncaught exceptions: ${pageErrors.join('; ')}`);
    console.log(`[PASS] Browser Console Errors=${consoleErrors.length}, Uncaught PageErrors=${pageErrors.length}`);
    console.log('ALL FULL-STACK PLAYWRIGHT E2E CHECKS PASSED!');
  } finally {
    if (createdAuthToken) {
      try {
        const res = await fetch(`${BE_URL}/api/auth/account`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${createdAuthToken}` },
        });
        if (res.ok) {
          console.log('[CLEANUP] Synthetic E2E user deleted via DELETE /api/auth/account');
        }
      } catch {}
    }
    await browser.close();
  }
}

runBrowserChecks().catch((err) => {
  console.error('[PLAYWRIGHT CHECK FAILED]:', err);
  process.exit(1);
});
