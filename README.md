# MyDoc — OneDoc Unified Document Opener & Workspace Suite

Everything for the **OneDoc** project lives in this standalone folder (completely separate from `care+`).

## Supported Platforms (6 Operating Systems)
- **Windows:** Edge / Chrome PWA Install + Tauri Desktop target
- **Mac:** Safari *Add to Dock* / Chrome PWA + `Open_OneDoc.command`
- **iPad:** Safari *Add to Home Screen* (Split View responsive)
- **iOS:** Safari Share Sheet + Home Screen PWA
- **Android:** Chrome *Install App* + Offline IndexedDB Vault
- **Linux:** Chrome / Chromium PWA + Tauri AppImage target

## Included Sectors & Modules (All in OneDoc)
1. **Classic Documents:** `PDFs` (`.pdf`), `Docs` (`.docx/.doc/.rtf`), `Sheets` (`.xlsx/.csv`), `Slides` (`.pptx`), `Text & Notes` (`.txt/.md`), `Scans` (Image → PDF)
2. **Built-in Workspace Modules:**
   - **AirPage (`.airpage`):** Interactive block pages with headings, checklists, callouts, and code snippets
   - **AirSheet (`.airsheet`):** Smart spreadsheet with live `=SUM(...)`, `=AVG(...)`, `=COUNT(...)`, and arithmetic formulas
   - **Forms (`.odform`):** Form builder, fillable runner, response log table, and CSV export
   - **DBSheet (`.dbsheet`):** Typed database table (`text`, `number`, `select`, `date`, `checkbox`) + Kanban Board view

## Quick Start
```bash
cd /Users/virajbashishtha/Documents/MyDoc/onedoc
npm install
npm run dev
```
Open `http://127.0.0.1:5173/` or double-click `Open_OneDoc.command`.
