# MINI CRM — START REAL GUI A–Z TESTING NOW

Read and follow these files in this exact precedence:

1. `.rules/MiniCRM_Antigravity_Rules_V5.md` — approved functional/security specification.
2. `Prompt/MiniCRM_Antigravity_God_Prompt_V5.md` — feature and UI requirements.
3. `Prompt/MiniCRM_Antigravity_Real_GUI_A_to_Z_Testing_God_Prompt_V7.md` — primary QA execution specification; it overrides V6 where testing methods conflict.
4. `docs/ui-references/` — Kanban, Activity History, Comments visuals.

**Start practical tests, not just test planning.** All phases are reportedly complete, but treat every implementation as unverified until observed.

- Safely identify and start the actual backend and disposable PostgreSQL test database.
- Build and **open the actual Electron application**; create/install and open the Windows `.exe` on a Windows test runner for native release checks. Use the browser as an additional real UI test surface if helpful, never as a replacement for the `.exe`.
- Show proof of the open Login UI (screenshot/trace), then sign in with authorized synthetic Company A/B users.
- Click, type, select, drag, scroll and navigate through **every sidebar menu, page, modal, button and data flow**, one by one.
- For every test, verify visible results AND API/database persistence and permissions. Run A-to-Z positive, negative, edge-case, cross-tenant, concurrency, reconnection, privacy and accessibility cases.
- Run live multi-session tests for SignalR; signed synthetic webhook tests for WhatsApp; real UI Kanban drags, comments, history, dashboard and Excel file Save As/reopen.
- Reproduce each defect; find root cause; fix safe in-scope defects; reopen UI; retest the same steps; run impacted and full GUI regression. Repeat until release criteria are met or blockers are documented.
- Keep `docs/qa/GUI_CONTROL_INVENTORY.md`, `GUI_E2E_RESULTS.md`, bug register, screenshots, logs and release readiness current. Never mark a UI test PASS because `dotnet test`, `ng test` or compilation passes.
- If GUI automation, a Windows test machine, Meta credentials or another required resource is unavailable, clearly mark the affected tests BLOCKED and give concrete requirements; do not fabricate results.
- Use test accounts/staging only. Do not touch real customer data, production environments or external services without explicit approval. Propose major new features separately.

Begin by **opening the running application** and interacting with the login screen. Do not send only a plan. Do not stop after the first successful screen.
