import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { evaluateAirFormula } from './components/viewers/AirSheetViewer';
import { clearAllVaultDocs } from './db/vaultDb';
import { evaluateDocumentIntake, readBlobAsArrayBuffer } from './utils/gatekeeper';
import { buildSheetBlob, parseSheetData } from './utils/parsers';
import { createStarterSampleDocs } from './utils/sampleDocs';
import { exportVaultToZipBlob, importVaultFromZipBlob } from './utils/vaultBackup';

describe('Gatekeeper & Sector Routing', () => {
  it('routes classic formats and OneDoc workspace modules to exact sectors', async () => {
    const pdf = new File(['%PDF-1.4 sample'], 'syllabus.pdf', {
      type: 'application/pdf',
    });
    const docx = new File(['PK\x03\x04'], 'report.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const xlsx = new File(['PK\x03\x04'], 'budget.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const pptx = new File(['PK\x03\x04'], 'deck.pptx', {
      type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    });
    const md = new File(['# Notes'], 'notes.md', { type: 'text/markdown' });
    const airpage = new File(['{}'], 'hub.airpage', { type: 'application/json' });
    const airsheet = new File(['{}'], 'calc.airsheet', { type: 'application/json' });
    const form = new File(['{}'], 'survey.odform', { type: 'application/json' });
    const dbsheet = new File(['{}'], 'tasks.dbsheet', { type: 'application/json' });

    expect(await evaluateDocumentIntake(pdf)).toMatchObject({
      status: 'allowed',
      sector: 'pdfs',
    });
    expect(await evaluateDocumentIntake(pdf, { isScan: true })).toMatchObject({
      status: 'allowed',
      sector: 'scans',
    });
    expect(await evaluateDocumentIntake(docx)).toMatchObject({
      status: 'allowed',
      sector: 'docs',
    });
    expect(await evaluateDocumentIntake(xlsx)).toMatchObject({
      status: 'allowed',
      sector: 'sheets',
    });
    expect(await evaluateDocumentIntake(pptx)).toMatchObject({
      status: 'allowed',
      sector: 'slides',
    });
    expect(await evaluateDocumentIntake(md)).toMatchObject({
      status: 'allowed',
      sector: 'text',
    });
    expect(await evaluateDocumentIntake(airpage)).toMatchObject({
      status: 'allowed',
      sector: 'airpage',
    });
    expect(await evaluateDocumentIntake(airsheet)).toMatchObject({
      status: 'allowed',
      sector: 'airsheet',
    });
    expect(await evaluateDocumentIntake(form)).toMatchObject({
      status: 'allowed',
      sector: 'forms',
    });
    expect(await evaluateDocumentIntake(dbsheet)).toMatchObject({
      status: 'allowed',
      sector: 'dbsheet',
    });
  });

  it('prompts Scan-to-PDF for photos and blocks videos/installers', async () => {
    const photo = new File(['imgbytes'], 'id_card.jpg', { type: 'image/jpeg' });
    const video = new File(['vidbytes'], 'clip.mp4', { type: 'video/mp4' });
    const installer = new File(['apkbytes'], 'app.apk', {
      type: 'application/vnd.android.package-archive',
    });

    expect((await evaluateDocumentIntake(photo)).status).toBe('needs_scan_confirm');
    expect((await evaluateDocumentIntake(video)).status).toBe('blocked');
    expect((await evaluateDocumentIntake(installer)).status).toBe('blocked');
  });

  it('evaluates AirSheet formulas (=SUM, =AVG, =B1*C1) accurately', () => {
    const rows = [
      ['Books', '3', '450', '=B1*C1'],
      ['Print', '5', '40', '=B2*C2'],
      ['Total', '', '', '=SUM(D1:D2)'],
      ['Avg', '', '', '=AVG(D1:D2)'],
    ];
    expect(evaluateAirFormula('=B1*C1', rows)).toBe('1350');
    expect(evaluateAirFormula('=SUM(D1:D2)', rows)).toBe('1550');
    expect(evaluateAirFormula('=AVG(D1:D2)', rows)).toBe('775');
  });

  it('round-trips edited spreadsheet rows cleanly via XLSX binary blob', async () => {
    const blob = buildSheetBlob(
      [
        {
          name: 'Fees',
          rows: [
            ['Term', 'Amount'],
            ['Sem 1', '12500'],
          ],
        },
      ],
      'xlsx',
    );
    const parsed = parseSheetData(await readBlobAsArrayBuffer(blob));
    expect(parsed.sheets[0].name).toBe('Fees');
    expect(parsed.sheets[0].rows[1]).toEqual(['Sem 1', '12500']);
  });

  it('exports and restores a Cross-OS ZIP vault backup preserving sectors', async () => {
    const starter = await createStarterSampleDocs();
    const zipBlob = await exportVaultToZipBlob(starter);
    const zipFile = new File([zipBlob], 'backup.zip', { type: 'application/zip' });
    const restored = await importVaultFromZipBlob(zipFile);

    expect(restored.length).toBe(10);
    expect(restored.map((d) => d.sector).sort()).toEqual([
      'airpage',
      'airsheet',
      'dbsheet',
      'docs',
      'forms',
      'pdfs',
      'scans',
      'sheets',
      'slides',
      'text',
    ]);
  });
});

describe('OneDoc App Integration', () => {
  beforeEach(async () => {
    await clearAllVaultDocs();
    localStorage.clear();
  });

  it('loads starter documents into all 10 sectors and filters by sector', async () => {
    const starter = await createStarterSampleDocs();
    expect(starter.map((d) => d.sector).sort()).toEqual([
      'airpage',
      'airsheet',
      'dbsheet',
      'docs',
      'forms',
      'pdfs',
      'scans',
      'sheets',
      'slides',
      'text',
    ]);

    render(<App />);

    await waitFor(
      () => {
        expect(
          screen.getAllByText('Semester_Admit_Card_2026.pdf').length,
        ).toBeGreaterThan(0);
      },
      { timeout: 4000 },
    );

    expect(screen.getByText('Semester_Study_Hub.airpage')).toBeInTheDocument();
    expect(screen.getByText('Quick_Cost_Calculator.airsheet')).toBeInTheDocument();
    expect(screen.getByText('Campus_Feedback_Form.odform')).toBeInTheDocument();
    expect(screen.getByText('Document_Workflow_DB.dbsheet')).toBeInTheDocument();

    // Filter to Forms Sector
    fireEvent.click(screen.getByRole('button', { name: 'Forms Sector' }));
    await waitFor(() => {
      expect(screen.getByText('Forms Sector Files (1)')).toBeInTheDocument();
    });
    expect(screen.getByText('Campus_Feedback_Form.odform')).toBeInTheDocument();
    expect(screen.queryByText('OneDoc_Pitch_Deck.pptx')).not.toBeInTheDocument();

    // Switch back to All Sectors and search text inside DOCX
    fireEvent.click(screen.getByRole('button', { name: 'All Sectors' }));
    const searchInput = screen.getByPlaceholderText(/Search filenames or text/i);
    fireEvent.change(searchInput, { target: { value: 'Internship' } });

    await waitFor(() => {
      expect(screen.getByText('Internship_Proposal_OneDoc.docx')).toBeInTheDocument();
      expect(
        screen.queryByText('Campus_Feedback_Form.odform'),
      ).not.toBeInTheDocument();
    });
  });
});
