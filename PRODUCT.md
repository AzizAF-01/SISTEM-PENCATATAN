# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary User (Confirmed):** 1 Admin / Pengelola Jadwal Akademik Cabang Gombong operating on a single personal Windows 11 laptop ("Sistem hanya dipakai hanya user itu saja saat ini").
- **External Recipients (Non-App Users):** Tutors (Kontrak & Freelance), Students / Class Representatives, and Head-Branch Admin in Kebumen. They do not log into the desktop app; they interact via WhatsApp messages, Google Form/CSV exports, or Excel/CSV spreadsheets.

## Product Purpose

An offline-first single-laptop academic scheduling and operations workbench that replaces fragmented spreadsheets so the branch admin can:
- Eliminate Day-H tutor scheduling conflicts with Cabang Kebumen (induk).
- Enforce class weekly frequency compliance (default `3x/minggu`) and balanced monthly subject quotas (e.g., UTBK `PK 4x`, `PM 4x`).
- Prioritize `Kontrak` tutors over `Freelance` tutors in workload distribution.
- Generate and send personalized daily WhatsApp Desktop schedules to tutors and class representatives in under 10 minutes per day.
- Track student subject/reschedule requests with rule-impact previews and manage headquarters event preparation checklists (Try Out, Semester 2 launch).

## Positioning

A domain-specific offline-first branch scheduling ledger built around cross-branch tutor travel-buffer enforcement (Gombong vs Kebumen, minimum 30 minutes) and personalized 1-click WhatsApp Desktop slip delivery—unlike generic calendar or school timetable tools.

## Operating Context

- **Device & Viewport:** Single Windows 11 desktop laptop (Wails v2 + WebView2, default window `1366x820`, minimum `1120x700`), also responsive down to narrow/mobile widths.
- **Storage & Connectivity:** 100% offline-first local single-file SQLite (`%LocalAppData%\SistemPencatatanAkademik\pencatatan.db`) with manual/auto backup & restore; no login, no RBAC, and no cloud sync in MVP.
- **Daily Rituals (Inferred from `PRD.md` KPIs, as A2/A3 were left blank):** Rapidly resolving Day-H Kebumen/tutor-leave conflicts, sending daily personalized WhatsApp schedules via `whatsapp://` or clipboard, and reviewing monthly `Draft -> Published` schedules, Excel `.xlsx` reports, and CSV request imports.

## Capabilities and Constraints

- **Single-User MVP:** No authentication, multi-user permissions, or real-time multi-PC cloud sync.
- **Feature Preservation (Confirmed Constraint / Design Guardrail):** UX simplification ("tidak terlalu rame") must preserve all existing operational capabilities—never delete workflows, only distill and progressively disclose them.
- **Language & Terminology:** Indonesian operational branch terminology (`Tentor Kontrak`, `Freelance`, `Cabang Kebumen`, `Jadwal Bulanan`, `Jadwal Harian`, `Share WA`, `Request Siswa`, `Event Pusat`) must remain clear and consistent.
- **Visual System:** Bound to `design.md` ("Dose" light/grotesk-sans/chromatic-green palette on warm paper tokens in `frontend/src/tokens.css`).

## Evidence on Hand

- Product specification: `PRD.md` (v1.2, 17 Desember 2026).
- Visual tokens & design contract: `design.md`, `frontend/src/tokens.css`.
- Built-in realistic demo dataset in `internal/db/seed.go` and browser mock mirror in `frontend/src/api/devMock.ts` (`2026-12` academic cycle).

## Product Principles

1. **Zero Silent Conflicts:** Cross-branch Kebumen buffer violations and tutor leaves must surface clearly at Day-H and before WhatsApp sharing.
2. **Calm Scannability Over Density:** Keep normal/healthy states quiet as plain text; reserve colored badges and alerts strictly for exceptions needing action.
3. **Progressive Disclosure for Secondary Actions:** Keep one clear primary action per screen and tuck secondary forms, bulk tools, and message previews into modals, tabs, or overflow menus.
4. **Offline Reliability & Safe Recovery:** Every destructive action requires confirmation, and local SQLite backup/restore must remain straightforward.

## Accessibility & Inclusion

- Keyboard-navigable desktop workflow (`Tab`, visible focus rings, `Esc` to close modals and menus).
- WCAG AA contrast (`>= 4.5:1` for body text, `>= 3:1` for large text) and semantic live status/error announcements.
