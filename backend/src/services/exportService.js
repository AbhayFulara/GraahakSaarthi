const PDFDocument = require('pdfkit');
const { Document, Packer, Paragraph, HeadingLevel, TextRun } = require('docx');

/**
 * Generates real downloadable PDF & DOCX complaint documents from latest user-edited draft.
 */
class ExportService {
  static buildSections({ draft = {}, caseItem = {} }) {
    return [
      { heading: 'COMPLAINT TITLE', body: draft.title || caseItem.title || 'Consumer Complaint' },
      { heading: 'CASE REFERENCE', body: caseItem.referenceNumber || `GS-${caseItem.id || 'CASE'}` },
      { heading: '1. COMPLAINANT / CONSUMER DETAILS', body: draft.consumerDetails || '[Consumer details to be confirmed]' },
      { heading: '2. OPPOSITE PARTY / SELLER DETAILS', body: draft.sellerDetails || caseItem.merchant_name || '[Opposite party details]' },
      { heading: '3. FACTUAL DESCRIPTION OF ISSUE', body: draft.description || caseItem.user_narrative || '—' },
      { heading: '4. CHRONOLOGY OF EVENTS', body: draft.chronology || '—' },
      { heading: '5. DOCUMENTED FINANCIAL IMPACT', body: draft.financialImpact || '—' },
      { heading: '6. REQUESTED RELIEF / REMEDY', body: draft.requestedRemedy || '—' },
      { heading: '7. ANNEXURES & SUPPORTING EVIDENCE', body: draft.supportingEvidenceList || '—' },
      {
        heading: 'DECLARATION & ASSISTIVE NOTICE',
        body: 'Prepared using GraahakSaarthi. Consumer must verify all names, dates, amounts, and annexures prior to filing on e-Jagriti (e-jagriti.gov.in) or NCH (consumerhelpline.gov.in).',
      },
    ];
  }

  static generatePdfBuffer({ draft, caseItem }) {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        doc.fontSize(16).font('Helvetica-Bold').text('CONSUMER GRIEVANCE / COMPLAINT DRAFT', { align: 'center' });
        doc.moveDown(0.3);
        doc.fontSize(9).font('Helvetica').fillColor('#555555').text('Prepared with GraahakSaarthi — Verified by Consumer Before Submission', { align: 'center' });
        doc.moveDown(1.2);
        doc.fillColor('#000000');

        const sections = this.buildSections({ draft, caseItem });
        for (const sec of sections) {
          doc.fontSize(11).font('Helvetica-Bold').text(sec.heading);
          doc.moveDown(0.2);
          doc.fontSize(10).font('Helvetica').text(String(sec.body || '—'), { lineGap: 3 });
          doc.moveDown(0.8);
        }

        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }

  static async generateDocxBuffer({ draft, caseItem }) {
    const sections = this.buildSections({ draft, caseItem });
    const children = [
      new Paragraph({
        text: 'CONSUMER GRIEVANCE / COMPLAINT DRAFT',
        heading: HeadingLevel.HEADING_1,
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: 'Prepared with GraahakSaarthi — Review and verify all facts before official submission.',
            italics: true,
            size: 18,
          }),
        ],
      }),
      new Paragraph({ text: '' }),
    ];

    for (const sec of sections) {
      children.push(
        new Paragraph({
          text: sec.heading,
          heading: HeadingLevel.HEADING_2,
        })
      );
      const lines = String(sec.body || '—').split('\n');
      for (const line of lines) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: line, size: 22 })],
          })
        );
      }
      children.push(new Paragraph({ text: '' }));
    }

    const docx = new Document({
      sections: [{ properties: {}, children }],
    });
    return Packer.toBuffer(docx);
  }
}

module.exports = ExportService;
