# EGM Mobile Audit — Lila Finanzas Móvil

**Auditor:** `goldfish-mobile` (Elephant-Goldfish Model, fresh-eyes read-only review)
**Target:** `lila-finanzas-mobile`
**Status:** **[✅ LGTM]** — All 4 audit checks PASSED with **0 open `[P0]` / `[P1]` blockers**. (`[P1]` UI/engine 4x1000 mismatch on `expense` caught in Check 1 and resolved by `@mobile-ui-a` before final APK/AAB/video builds.)

---

## Check 1 — Offline Accounting & Tests

### Test Execution
- Command: `node --test tests/offline-accounting.test.mjs`
- Result: **14 / 14 pass, 0 fail** (170 ms)

### Code Inspection (`src/engine/accounting.ts`, `src/storage/persistence.ts`, `src/utils/mobileExports.ts`, `src/context/MobileAppContext.tsx`, `src/pages/*`)
- **Centavo rounding & precision:** All balances and totals operate in integer cents (`*_cents`). `fromCents` formats to 2 decimals.
- **Double-counting protection:**
  - Debt payments (`debt_payment`) reduce bank balance and debt remaining without counting as `expense`.
  - Savings deposits/withdrawals (`savings_deposit` / `savings_withdrawal`) shift funds between `available_cents` and `savings_held_cents` while keeping `total_bank_cents` and net worth strictly neutral.
  - Transfers (`transfer`) sum to 0 across total liquidity; linked 4x1000 fee is stored as an atomic child `expense` (`is_system_linked: true`, `parent_movement_id`) edited/deleted atomically with the parent transfer.
  - Unconfirmed recurring incomes and fixed payments have **zero** balance impact until confirmed; undoing clears `movement_id` and reverts status before removing the movement.
  - Month-end reconciliation satisfies `opening_total + income - expense - debt_payments === ending_total`.
- **Backup/restore atomicity:** `validateAndRestoreBackup` constructs a fresh `LedgerState` with full schema, enum, date, non-negative, and orphan-FK validation before returning. `MobileAppContext.restoreBackupJson` only calls `commit(restored, true)` after validation succeeds — zero mutation on failure. Existing local `pin_hash` / `pin_salt` / `pin_length` are preserved on restore.
- **Persistence resilience:** Dual-layer IndexedDB (primary) + Capacitor Preferences / `localStorage` (mirror), picking freshest valid `updated_at` timestamp, flushing pending debounced saves on `visibilitychange` (hidden) and `pagehide`.
- **Offline exports:** `exportJsonBackupFile`, `exportExcelReportFile` (`xlsx`), and `exportPdfReportFile` (`jspdf` + `jspdf-autotable`) run 100% locally on-device with `Filesystem` + `Share` on native and Blob download on web.
- **PIN lock:** Per-user 16-byte random salt (`crypto.getRandomValues`), domain-separated SHA-256 (`lila-finanzas:v1:<salt>:<pin>`), constant-time hex comparison (`timingSafeEqualHex`).

### Findings
- **`[P1]` ~~UI/Engine 4x1000 mismatch on `expense` movements~~ — ✅ RESOLVED** (`src/pages/MovementsPage.tsx:259-262, 482-483` vs `src/engine/accounting.ts:1148-1165, 1230, 1322-1345, 1427`):
  - Initially, `MovementFormModal` rendered *"Aplicar impuesto 4x1000"* for both `expense` and `transfer` while `accounting.ts` only processes linked 4x1000 fees on `transfer`.
  - `@mobile-ui-a` restricted both the payload (`apply_4x1000`, `fee_amount`, `count_fee_as_expense`) and UI toggle to `type === 'transfer'` only and rebuilt `dist/` (`dist/assets/index-CRdiqJTC.js`). Verified directly in source and bundle. *(Check 3 will verify this fresh bundle is synced into the APK.)*
- **Check 1 Result:** ✅ **PASS** (after `[P1]` fix)
- **`[P2]` Minor hardening / consistency notes (non-blocking):**
  - `src/engine/accounting.ts:380`: Single-pass salted SHA-256 is fast against offline brute-force for short 4-digit PINs; consider PBKDF2/scrypt iterations in a future release.
  - `src/engine/accounting.ts:162`: `toCents(1.005)` rounds to `100` instead of `101` because `Number.EPSILON` is smaller than float drift at `100.49999999999999` (negligible for whole-peso COP amounts).
  - `src/engine/accounting.ts:177`: `calc4x1000Cents` rounds to whole pesos (`Math.round(...) * 100`), matching COP conventions.
  - `src/engine/accounting.ts:1955` & `src/pages/SavingsPage.tsx:246`: Depositing/withdrawing a savings goal with an `account_id` different from `goal.account_id` records `savings_held` on the movement's account while `initial_saved` stays on the goal's account (net worth remains neutral).
  - `src/engine/accounting.ts:3961-4335`: `validateAndRestoreBackup` checks duplicate IDs for core entities (`accounts`, `categories`, `debts`, `savings_goals`, `movements`, `recurring_incomes`, `fixed_payments`) but not for `budgets`, `recurring_income_occurrences`, `fixed_payment_occurrences`, `month_closures`, or `account_reconciliations`.
  - `src/engine/accounting.ts:1741`: `updateDebt` does not guard `initial_paid_cents > original_amount_cents` (unlike `createDebt`).
  - `src/storage/persistence.ts:29`: If `openIndexedDB()` resolves `null` once due to a transient error, `dbPromise` stays cached as `null` for the session (mirror still persists cleanly).
  - `src/engine/accounting.ts:2844` vs `3015`: `getDashboardData` excludes archived accounts from liquidity while `computeCycleTotalsCents` (Month-End Close) includes them.
  - `index.html:11-14`: Loads `Plus Jakarta Sans` from `fonts.googleapis.com` with clean system-ui fallback offline; consider self-hosting `.woff2` if strict zero-external-request policy is desired.

---

## Check 2 — Strict ZERO Demo Data Audit

- Forbidden tokens scanned across `src/`, `shared/`, `index.html`, `capacitor.config.ts`, and `dist/`:
  - `demo@lilafinanzas.co`: **0 hits**
  - `Camila Gómez` / `Camila Gomez`: **0 hits**
  - `Demo1234!`: **0 hits**
  - `Probar con cuenta demo` / `cuenta demo` / `datos de ejemplo`: **0 hits**
- Broad scan (`demo|camila|mock|fake|fixture|seed`):
  - Only match in `src/` and `dist/` is the onboarding name placeholder `"Ej: Valeria, Camila, Sofía..."` (`src/pages/OnboardingPage.tsx:241`).
  - Quick-fill chips in onboarding (`Bancolombia`, `Nequi`, `Nu`, `Efectivo`) only populate form inputs when tapped; never auto-create accounts.
  - No hardcoded balances or fake amounts (`initial_balance` / `amount` literals) found in `src/pages/`, `src/context/`, or `src/components/`.
- Initial engine state (`createInitialState()` in `src/engine/accounting.ts:305-355`, verified by test #1):
  - `0` accounts, `0` movements, `0` debts, `0` savings goals, `0` budgets, `0` recurring incomes/occurrences, `0` fixed payments/occurrences, `0` month closures, `0` reconciliations.
  - Exactly **`18`** editable Spanish expense categories (`DEFAULT_EXPENSE_CATEGORIES_META`, `src/types/finance.ts:59-78`), all `is_default: true`, `is_archived: false`.
  - `onboarding_completed: false`, `name: ''`, `pin_hash: null`.
- **Result:** ✅ **PASS**

---

## Check 3 — Android APK & Play Store AAB Audit

- **Artifacts verified:**
  - `releases/LilaFinanzas-personal.apk` — `4.8M`
  - `releases/LilaFinanzas-playstore.aab` — `4.7M`
  - `store-assets/icon-512.png` — `118K` (`512×512` 8-bit RGB PNG, opaque, crisp sparkle mark)
  - `store-assets/feature-graphic-1024x500.png` — `133K` (`1024×500` 8-bit RGB PNG, crisp Spanish copy & pills)
  - `docs/GUIA_PLAY_STORE_Y_APK.md` — `12K` (Spanish APK install, Play Console checklist, keystore backup, privacy template)
- **Signing verification:**
  - `apksigner verify --verbose --print-certs releases/LilaFinanzas-personal.apk`: **Verifies** (v1: `true`, v2: `true`, 1 signer, RSA 2048, `CN=Lila Finanzas, OU=Mobile, O=Lila Finanzas, L=Bogota, ST=Cundinamarca, C=CO`, SHA-256 `1314c5986d0459552fd033eaf686aad2a834968dfdefde606217b422266b60cd`).
  - `jarsigner -verify releases/LilaFinanzas-playstore.aab`: **`jar verified.`** (self-signed upload/release key; Play App Signing recommended on upload).
- **Manifest & SDK (`aapt2 dump badging` / `permissions` / `xmltree`):**
  - `package`: `com.lilafinanzas.app` · `application-label`: `Lila Finanzas`
  - `versionCode`: `1` · `versionName`: `1.0.0`
  - `minSdkVersion`: `23` · `targetSdkVersion`: `35` · `compileSdkVersion`: `35`
  - Permissions (100% offline): only `android.permission.VIBRATE` and `com.lilafinanzas.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` (**NO `INTERNET` permission**).
  - Security flags: `allowBackup=false`, `fullBackupContent=false`, `usesCleartextTraffic=false`.
- **Bundle & demo-data scan (extracted `assets/public/` from APK + listing `base/assets/public/` in AAB):**
  - `index.html` and latest rebuilt `index-CwbHtRar.js` confirmed present in **both** APK and AAB.
  - **0 forbidden demo strings** found inside APK `assets/public/` (only onboarding placeholder `"Ej: Valeria, Camila, Sofía..."`).
  - `[P1]` 4x1000 fix confirmed inside APK bundle (`apply_4x1000` gated on `type === "transfer"`).
- **Keystore hygiene:** Both `.gitignore` and `android/.gitignore` ignore `keystore/`, `keystore.properties`, `local.properties`, `*.jks`, and `*.keystore`. Permissions verified: `android/keystore` (`700`), `lila-release.jks` (`600`), `keystore.properties` (`600`).
- **Result:** ✅ **PASS**

## Check 4 — Demo Video Audit

- **Deliverable:** `releases/LilaFinanzas-demo-uso.mp4` (`8.1M` / `8,484,900` bytes; byte-identical copy in brain artifact dir)
- **`ffprobe` verification:**
  - `codec_name=h264` (`profile=High`)
  - `pix_fmt=yuv420p`
  - `width=1080`, `height=1920`, `r_frame_rate=30/1`, `nb_frames=2707`
  - `duration=90.233333` s (`01:30.23`), `bit_rate=749329` bps
- **Visual frame verification (2 frames extracted to `/tmp/egm-vid-check/`, inspected with `read_file`, then deleted):**
  - `00:00:05` (*1. Bienvenida sin datos de prueba*): Crisp pastel framed phone UI showing onboarding step 2 (*Agrega tu primera cuenta*, `Bancolombia`, `$ 2.500.000 COP`), sharp typography, zero clipping, zero black/blank regions.
  - `00:01:05` (*9. Inicio · Resumen en vivo*): Crisp dashboard with live user-entered COP math independently reconciled to the exact peso:
    - Total accounts: `$ 3.100.000` initial `+ $ 3.200.000` salary `- $ 180.000` Alimentación `- $ 1.200` 4x1000 `- $ 150.000` debt `- $ 95.000` Internet hogar `=` **`$ 5.873.800`** ✅
    - Available: `$ 5.873.800 - $ 400.000` savings `=` **`$ 5.473.800`** ✅
    - Month expenses: `$ 180.000 + $ 1.200 + $ 95.000` `=` **`$ 276.200`** ✅
    - Net worth: `$ 5.873.800 - $ 450.000` remaining debt `=` **`$ 5.423.800`** ✅
    - Live budget alert: `Alimentación · 90%` (`$ 180.000 / $ 200.000`) ✅
- **`[P2]` Cosmetic note:** At 390px, the top header subtitle truncates slightly (`"Lila Fina..."`) next to the month/year picker, and the floating `+` button overlaps the corner of the 4th KPI card prior to scrolling.
- **Cleanup:** `/tmp/egm-vid-check/` deleted after inspection.
- **Result:** ✅ **PASS**

---

## Final Verdict

**[✅ LGTM]** — All 4 EGM audit gates verified independently with **0 open `[P0]`/`[P1]` blockers**. Ready for final delivery!
