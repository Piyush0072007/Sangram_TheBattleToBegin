SANGRAM — THE BATTLE TO BECOME
Social campaign-inspired event landing page.

FILES
- index.html
- style.css
- script.js
- motion.css
- motion.js
- sangram-logo.webp
- lok-sabha-emblem.webp / lok-sabha-emblem-480.webp
- chhattisgarh-vidhan-sabha.webp / chhattisgarh-vidhan-sabha-480.webp
- national-press-emblem.webp / national-press-emblem-480.webp
- CNAME (existing custom domain; unchanged)

PREVIEW
1. Extract the ZIP.
2. Open the site folder in VS Code. For an existing repo, copy the contents of site into the folder that holds index.html; do not remove older assets.
3. Open index.html with Live Server, or run python -m http.server 8080 and visit http://localhost:8080/ (recommended for the particle-logo canvas).

PUBLISH
Push these files to your GitHub repository and deploy with GitHub Pages or Vercel.
No backend or build process is required.

LINKS
- Delegate registration: https://nexus.funology.club/c/sangram-the-battle-to-become
- Organising Committee Form: https://forms.gle/DKsEYQ6pahNcpHiz8
- Live Matrix: Google Sheets
- Instagram: @thebattletobecome

The visual theme follows the supplied social-media reference: warm ivory paper, black editorial serif typography, burnt-orange highlights, fine rules, and minimal poster-like layouts.

Committee door interaction: hover/focus to open on desktop; tap to toggle on touch screens. Supplied committee emblems are included locally.

BATCH 1
- Review the included BATCH1_CHANGELOG.md and BATCH1_QA.md before publishing.
- Keep the legacy asset files in your existing repository; this version points to the supplied responsive WebP files.
- The original script.js and CNAME are exactly unchanged. No Nexus code is included or modified.

UPGRADE 02 — DEVELOPMENT SAFETY NET
The website is still static; these dependencies are only for local/CI tests.
No JavaScript bundle, framework, or runtime package was added. Keep the
existing hosting configuration and CNAME unchanged.

REQUIREMENTS: Node.js 20+ (CI uses Node 24), npm, and Chromium from Playwright.
Run in the repository root on Windows PowerShell:
  npm.cmd ci --ignore-scripts --no-audit --no-fund
  npm.cmd exec -- playwright install chromium
  npm.cmd run check
  npm.cmd audit --audit-level=high

Individual commands:
  npm.cmd run check:syntax     JavaScript syntax validation (not type checking).
  npm.cmd test                Unit tests for original timer + protected assets.
  npm.cmd run test:smoke       Local browser checks, fixed dates, responsive samples.
  npm.cmd run test:intro       Existing Upgrade 01 deterministic intro regression.
For a visible browser run use $env:HEADED="1"; npm.cmd run test:smoke;
then Remove-Item Env:HEADED. For a local Chromium executable only, optionally
set PLAYWRIGHT_EXECUTABLE_PATH; official Playwright Chromium is preferred.
The harness owns a temporary localhost server; no separate server is needed.
External network requests (including fonts and registration) are blocked.
These tests inspect exact external destinations without opening them.
For visual review, use npx.cmd serve . -l 8080 and http://localhost:8080.

PROTECTED BASELINE:
qa/site-contract.json is captured from the exact merged Upgrade 01 source
(commit 4223236e398b91966116a7ddc2bb73cbe795449b). It preserves existing
section text/order, masthead/footer, link instances, artwork references and
SHA-256 artwork hashes (including legacy assets). The no-JS snapshot excludes
head metadata to permit the separate SEO upgrade. Only update this fixture
after reviewing and approving a deliberate change; never blindly regenerate
it to silence a failing test. The timer unit tests execute script.js as-is.

KNOWN BASELINE ISSUE:
The desktop door keyboard state handler can add door-open while the visual
handler leaves b2-door-dismissed on the card. The keyboard-visible-opening
assertion is explicitly marked TODO/nonblocking until the separate approved
door upgrade fixes it. The other tests gate their actual assertions. A TODO
is not a passing behaviour. Remove the TODO when the defect is fixed.

GITHUB ACTIONS:
.github/workflows/quality-check.yml runs on pushes, pull requests, and manual
dispatch, with read-only repository permissions and pinned action commits.
It installs the lockfile, checks syntax, runs unit/Chromium tests and audits
npm dependencies. It has no deployment steps. Existing Pages publishing
configuration remains unchanged. Check the Actions tab after pushing a
feature branch; this does not configure branch protection automatically.
Generated node_modules and reports are ignored. Do not commit .env secrets.
Cross-browser, real devices, full Axe, Lighthouse, network-throttled tests,
SEO and secret scanning are separate work; this is a functional safety net.

ROLLBACK:
Review each upgrade on its own branch. Revert the actual upgrade commit
with git revert <commit-sha> and push the appropriate branch. If the
upgrade has already been merged, reverting on main may trigger the existing
host workflow. Never force-push or overwrite newer organiser edits.
