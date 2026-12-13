# Product Requirements Document (PRD): Unified Document Opener & Document-Only Library

> **Working Title:** OneDoc *(working name — replaceable)*  
> **Status:** Draft v2.0 (Expanded Cross-OS + Workspace Suite)  
> **Target Platforms:** Windows · Mac · iPad · iOS · Android · Linux (PWA + Native Wrappers)  
> **Core Sectors:** Docs · Slides · Sheets · PDF · Notes · Scans · AirPage · AirSheet · Forms · DBSheet  

---

## 1. Vision & Problem Statement

### The Vision
Build **one calm, distraction-free home for every document you open**—a single app that opens all common document formats, saves them cleanly *right then and there* into a **document-only library**, and keeps them easy to find and use across your phone and laptop.

### The Real-World Friction Today
Users—especially students and everyday phone + laptop users—face four broken workflows:
1. **App Fragmentation:** Separate apps are needed for different formats (Google Docs, Sheets, Slides, PDF readers, third-party viewers), or files open in Chrome/temporary viewers and disappear.
2. **Scattered & Lost Files:** Documents received via WhatsApp, downloaded from Chrome, or opened from email scatter across `Downloads`, `WhatsApp Documents`, Chrome tabs, and cloud folders. Finding an important file weeks later feels like digging through junk.
3. **Photo & Media Pollution:** General cloud drives and galleries (Google Drive, Google Photos, file managers) mix important documents (IDs, tickets, notes, bank PDFs, spreadsheets) with screenshots, memes, and casual camera photos.
4. **Bloated & Paywalled Alternatives:** Existing "all-in-one" suites (such as WPS Office or similar mobile office suites) overwhelm users with cluttered UIs, upsell banners, and paywalls for basic utility features.

### Product Thesis
> **If an app opens every document cleanly, blocks non-document clutter at the door, and automatically saves & organizes files by where they came from, users will never have to "rush all over their phone or laptop" to find an important document again.**

---

## 2. Target Users & Core Jobs-To-Be-Done

### Primary Persona: Mobile-First Student / Young Professional
- Receives timetables, lecture notes, PDFs, `.docx` assignments, `.xlsx` sheets, `.pptx` decks, tickets, and forms on **WhatsApp**, **Chrome**, and **Email**.
- Switches constantly between **Android phone** (on the go) and **Windows/Mac laptop** (studying/working).
- Wants speed, clarity, zero visual clutter, and zero surprise paywalls.

### Core Jobs-To-Be-Done (JTBD)
| Job | Trigger | Desired Outcome |
|---|---|---|
| **Open Anything Immediately** | Tapping a PDF, DOC, XLS, PPT, or TXT in WhatsApp/Chrome | Opens smoothly in one fast, clean viewer without installing 4 separate apps |
| **Save "Then & There"** | Closing a file opened from the browser or chat | A copy is already organized inside the document library—never lost in temp tabs |
| **Find in Under 5 Seconds** | Needing an old admit card, bill, or sheet in a hurry | Search by name, text inside the file, or origin (`From WhatsApp`, `From Chrome`) |
| **Keep Documents Pure** | Photographing a physical ID or handwritten notes | Saved cleanly as a scanned PDF—while normal photos/memes never pollute the library |
| **Use Across Phone & Laptop** | Opening a phone-saved PDF while sitting at a laptop | Seamless access on desktop/browser without emailing files to yourself |

---

## 3. Non-Negotiable Product Principles

1. **Documents Only (The Strict Gatekeeper):** Photos, videos, APKs, audio, and memes stay out. Images only enter through an explicit **"Scan to Document (PDF)"** flow.
2. **Intake Over Everything:** Opening and capturing files effortlessly from external apps is just as important as viewing them.
3. **Calm, Uncluttered UI:** No noisy home feeds, no popups blocking a quick read, no feature bloat hiding the search bar.
4. **Never Trap User Files:** Local viewing, organizing, and searching must stay **free forever**—users will not trust a personal document vault if they fear losing access after a trial period.
5. **Privacy by Default:** Documents include sensitive IDs, certificates, and financial papers. File contents must never be scanned or used for ad targeting.

---

## 4. End-to-End User Flows

```mermaid
flowchart TD
    A["File Arrives (WhatsApp / Chrome / Email / Camera)"] --> B{"Is it a Document?"}
    B -- "PDF / DOCX / XLSX / PPTX / TXT" --> C["Open in Unified Viewer"]
    B -- "Photo of Paper / ID" --> D["Optional Scan-to-PDF Converter"]
    B -- "Regular Photo / Video / Meme" --> E["Rejected or Excluded by Default"]
    C --> F["Auto-Save & Index Locally in Library"]
    D --> F
    F --> G["Auto-Tag Type + Source (WhatsApp / Chrome / Scan)"]
    G --> H["Unified Home (Pinned / Recents / Search / Folders)"]
    H --> I{"Need Heavy Editing?"}
    I -- "Yes" --> J["Open in External Editor + Save Back"]
    H --> K{"Need on Laptop?"}
    K -- "Same Wi-Fi (V1)" --> L["Instant Browser Link"]
    K -- "Anywhere (V2+)" --> M["Desktop App & Encrypted Sync"]
```

### Key Workflows
1. **Catch & Open ("Open With" / "Share To"):**
   - User taps a document in WhatsApp, Chrome, or Gmail and selects the app.
   - Document opens instantly in the unified reader.
   - Behind the scenes, the app saves a deduplicated copy into its organized library, extracts text for search, and tags its source (e.g., `WhatsApp`, `Chrome`, `Email`, `Downloads`).
2. **Watched Folders Intake (User-Approved):**
   - On setup, the user optionally grants folder access (such as `Downloads`) so new documents landing there appear automatically in the library inbox without manual importing—while images/videos in that folder are ignored.
3. **Scan Paper into Document:**
   - Dedicated camera button crops, enhances contrast, and converts paper pages/IDs into a clean PDF directly inside the library.
4. **Light Edit & Safe Handoff:**
   - Quick actions inside the viewer (PDF highlight/note/sign, light text/CSV/cell tweaks, rename, tag).
   - For complex Word/Excel/PowerPoint formatting edits, a one-tap **"Open in External Editor"** hands off the file and tracks updates back into the library.

---

## 5. Phased Scope & Functional Requirements

To protect the vision from turning into an unshippable multi-year project, features are structured across three clear phases.

### Phase 1 (V1 — Core Unified Opener & Document Inbox, Android-First + Laptop Browser Bridge)
| Area | Requirement | Priority |
|---|---|---|
| **Formats Supported** | PDF, DOCX, XLSX, PPTX, TXT, CSV, plus Scan-to-PDF from camera/images | P0 |
| **Unified Viewer** | Fast, clean reader UI with smooth scroll/zoom, page indicator, night/dark mode, and zero clutter | P0 |
| **Rendering Strategy** | Native fast PDF engine (`PdfRenderer` / PDFium) + lightweight client-side Office viewers + automatic `"Open in..."` fallback for complex layouts | P0 |
| **Auto-Save on Open** | Every file opened via `"Open With"` or `"Share"` is automatically stored in the library (with SHA-256 deduplication so duplicates aren't saved twice) | P0 |
| **Document-Only Filter** | Strictly ignore non-document files when scanning user-approved folders | P0 |
| **Library Home** | 3-part clean layout: **Pinned (3–5 active docs)**, **Recents**, **Type & Source Filters** (`PDF`, `Docs`, `Sheets`, `Slides`, `From WhatsApp`, `From Chrome`) | P0 |
| **Instant Search** | Full-text search across **filenames AND text inside PDFs/Docs** powered by local SQLite FTS5 | P0 |
| **Laptop Access (Zero Cost)** | **"Open on Laptop"** mode: starts a local Wi-Fi web server on the phone so the user can view, download, or upload docs from any Windows/Mac browser with zero cloud cost | P1 |
| **Folders & Tags** | Lightweight custom folders (e.g., `College`, `IDs`, `Finance`) and multi-tags | P1 |

### Phase 2 (V2 — Native Cross-Device Desk: Windows, Mac & Web)
- **Native Desktop Apps (Windows & macOS)** and **Web Companion** sharing the exact same clean library UX.
- **Cross-Device Sync:**
  - *Option A (Zero/Low Server Cost):* Sync through a dedicated folder in the user's own Google Drive / OneDrive.
  - *Option B (Managed Pro Tier):* End-to-end encrypted cloud sync across phone, laptop, and web.
- **Offline OCR:** Extract searchable text from scanned documents, photographed notes, and image-only PDFs on-device.
- **Light Editing:** Basic rich-text edits, quick spreadsheet cell edits, and PDF annotations (highlight, draw, signature stamp).

### Phase 3 (V3 — Smart Vault & Sustainable Ecosystem)
- **Locked Vault:** PIN / Biometric-protected folder for sensitive IDs (Aadhaar, PAN, Passport, Marksheets, Bank Statements).
- **Smart Document Context:** Auto-suggest category tags (`Bill`, `Ticket`, `Notes`, `ID`) locally on-device, plus optional expiry/event reminders (e.g., travel tickets or exam admit cards).

---

## 6. UX & Information Architecture

Keep the interface radically simple—**4 primary views maximum**:

1. **Home (Inbox & Pinned Desk):**
   - Search bar pinned at the top (searches names + content immediately).
   - Horizontal **Pinned Docs** strip (3–5 items like current semester timetable, train ticket, or project brief).
   - Quick filter chips: `All` · `PDF` · `Docs` · `Sheets` · `Slides` · `Scans` · `WhatsApp` · `Chrome`.
   - Clean chronological **Recents** list showing: File Icon + Title + Source Badge + Date + File Size.
2. **Folders / Vault:**
   - User-created folders + Smart auto-buckets (by format and by source) + optional Biometric Locked Vault (V3).
3. **Unified Reader / Viewer:**
   - Full-screen content with auto-hiding minimal top/bottom bar: Filename, Pin toggle, Folder/Tag quick-assign, Search-in-doc, Share, `"Open in..."` handoff.
4. **Sync / Laptop Connect:**
   - One-tap QR code or local URL for Wi-Fi laptop viewing (V1) → Device sync status & storage overview (V2).

---

## 7. Technical Architecture & Platform Realities

### Key Technical Decisions & Constraints
- **Android Scoped Storage Reality (Android 11–15+):** Android restricts silent background scanning of other apps' folders (`Android/media/.../WhatsApp Documents`) and Google Play rejects broad `MANAGE_EXTERNAL_STORAGE` requests for viewer apps.
  - *Solution:* Make `"Open With"` / Android Share Intent the primary zero-friction intake, supplemented by an explicit **Storage Access Framework (SAF)** folder picker where users grant access to `Downloads` (or any accessible folder).
- **Office Rendering Without App Bloat:** Bundling headless LibreOffice on Android bloats the APK by hundreds of MB.
  - *Solution:* Use **PDFium / native `PdfRenderer`** for PDFs, lightweight client-side parsers/renderers for `.docx`/`.xlsx`/`.pptx`/`.txt`, and clean `"Open in..."` system handoff whenever a file has complex macros/layouts (on desktop V2, LibreOffice/OnlyOffice or native OS viewers can be leveraged much more easily).
- **Stack Recommendation:**
  - **Option 1 (Android-First Speed & Best File/Intent Integration):** Native **Kotlin + Jetpack Compose + SQLite (Room + FTS5) + PDFium + Embedded Ktor HTTP server** for instant Wi-Fi laptop bridge.
  - **Option 2 (Shared UI Across Android/Windows/Mac):** **Flutter** (with native Kotlin platform channels for Android Intents/SAF/PDFium).
- **Deduplication & Local Index:** Hash incoming files (SHA-256) so opening the same WhatsApp PDF twice updates `"Last Opened"` instead of storing duplicate copies.

---

## 8. Free-First Policy & Trust-Safe Monetization

### Core Commitment (Addressing "Free for a Year" & Ads)
- **What stays 100% Free Forever:** Opening all supported local formats, local document-only library, folders/tags, search, and local Wi-Fi transfer. Removing the "paywall after 1 year" cliff ensures users trust the app with long-term files.
- **Why Traditional Ads Must Be Handled Carefully:**
  - Utility document opens last ~10–30 seconds; interstitial/popup ads while opening an urgent ticket or PDF will cause immediate uninstalls and break the *"clean UI"* promise.
  - **Zero content-based ad targeting:** Document contents/metadata must *never* be read for ads.
  - **Recommended Approach:**
    - **Year 1 / Growth Phase:** **Zero ads** to win trust and word-of-mouth (*"100% Offline, Clean, No Spam"*).
    - **If Ads Are Added Later:** At most a single respectful, non-intrusive, **time-of-day / non-personalized** slot only on the Home library footer—never inside the document reader—plus an affordable one-time/low-cost "Remove Banner" option.
    - **Stronger Long-Term Revenue (Pro Tier):** Encrypted cross-device cloud sync + storage, offline AI/OCR search inside scanned PDFs, and biometric Vault backup.

---

## 9. Validation & Success Metrics

### Pre-Build Validation (Before Full Engineering)
- Test with **10 real users (e.g., classmates)**: Ask them to locate 3 documents they received over the past 30 days (an ID/form, a spreadsheet/timetable, a downloaded PDF). Measure how long it takes and where they fail.
- Ship V1 to those 10–20 users and track **Day-14 & Day-30 Retention**: do they keep coming back to find files instead of reverting to WhatsApp search, Drive, or WPS?

### Product Success Metrics
- **Time-to-Open / Time-to-Find:** < 3 seconds from app launch to reading a recent or pinned document.
- **Intake Adoption:** % of saved documents arriving via `"Open With" / Share / Watched Folder` vs. manual file upload.
- **Library Purity:** 0% unintended media clutter (photos/memes).
- **Crash-Free Viewing:** > 99% crash-free open rate across real-world PDFs and Office files (with graceful handoff fallback).

---

## 10. Open Decisions Needed From You

Before moving from PRD to UI wireframes and technical build, confirm these 4 founder choices:
1. **V1 Format Scope:** Should V1 launch with **PDF + Scans + TXT/CSV + lightweight DOCX/XLSX/PPTX** (accepting imperfect layout on complex Office files with `"Open in..."` fallback), OR **PDF + Scans + TXT only** for rock-solid quality in 3 weeks?
2. **V1 Cross-Device Strategy:** Do you want **Android + Local Wi-Fi Laptop Browser Bridge** first (faster, 1 codebase, zero server bill), or simultaneous **Android + Windows** native apps?
3. **Tech Stack Preference:** **Native Kotlin (Jetpack Compose)** for cleanest Android file/intent handling, or **Flutter** to prepare for Windows/Mac code sharing?
4. **Monetization Stance:** Commit to **100% ad-free Year 1** (monetize later via Sync/OCR/Vault), or keep a small time-aware home footer ad slot in the roadmap?
