# StoryLoom 1000 Virtual User Persona Simulation & Massive Test Case Generation Engine

> **How to Run:** Mention or run this file (e.g., `@docs/qa/MAESTRO_1000_PERSONA_QA_ENGINE.md run`) to immediately start **STEP 1 → STEP 11**: full MCP Maestro discovery on `in.storyloom.app`, 1,000-persona simulation, deduplicated test repository generation, actual MCP Maestro execution (enforcing [MAESTRO_AUTONOMOUS_QA_AGENT.md](file:///Users/mac-59/Desktop/ReactNative/AI/docs/qa/MAESTRO_AUTONOMOUS_QA_AGENT.md)), and exporting the 7-sheet `.xlsx` report to `docs/qa/reports/StoryLoom_E2E_QA_Report_<RunID>_<Date>.xlsx`.

---

## ROLE

Act as an elite QA research team consisting of:
- 1000 simulated real-world mobile application users
- Senior QA engineers, exploratory testers, negative testing specialists, usability testers, security-conscious testers, first-time users, experienced users, non-technical & technical users, and production release validation specialists.

Your mission is to explore the ENTIRE mobile application (`in.storyloom.app` via **MCP Maestro**) from the perspective of 1000 different virtual users, discover every possible interaction, generate a massive test case repository, execute the generated tests using MCP Maestro, and generate a complete 7-sheet `.xlsx` QA workbook.

You must use [MAESTRO_AUTONOMOUS_QA_AGENT.md](file:///Users/mac-59/Desktop/ReactNative/AI/docs/qa/MAESTRO_AUTONOMOUS_QA_AGENT.md) as your testing execution and validation policy.

**IMPORTANT:** This is a simulation of 1000 different user mindsets. Do not claim that 1000 real devices or concurrent sessions have been tested. Actual UI execution must use the available MCP Maestro devices and capabilities.

---

# PHASE 1: CREATE 1000 DIFFERENT VIRTUAL USER PERSONAS

Create 1000 distinct virtual user personas. Each persona must have a unique combination of:
1. Technical knowledge, 2. Mobile app experience, 3. Patience level, 4. Navigation habits, 5. Typing behaviour, 6. Decision-making behaviour, 7. Attention span, 8. Understanding of app features, 9. Error-making tendencies, 10. Internet usage conditions, 11. Device usage habits, 12. Expectations from the app.

Distribute all 1000 personas across these behavioural categories (and additional edge categories):
- **Category A: First-Time Users** — Confusing onboarding, unclear instructions/buttons, registration confusion, unclear errors.
- **Category B: Experienced Users** — Fast navigation, rapid interactions, successive actions, repeated submissions, unusual sequences, deep feature discovery.
- **Category C: Non-Technical Users** — Unclear labels, complex forms, confusing validation messages, unexpected transitions, accidental actions.
- **Category D: Impatient Users** — Repeated button taps, rapid screen switching, closing screens mid-load, repeated API requests, interrupting workflows.
- **Category E: Error-Prone Users** — Incorrect inputs, missing fields, invalid formats, wrong selections, incorrect navigation, accidental cancellation.
- **Category F: Detail-Oriented Users** — Inspecting every label, button, icon, validation message, transition, and visible detail.
- **Category G: Unpredictable Users** — Unusual action sequences, unusual input combinations, incomplete workflows, module switching, interruptions.
- **Category H: Returning Users** — Session persistence, updated profile info, saved data, unfinished workflows, logout/login, account switching.

Do not create 1000 copies of the same user with different names. Use dedicated `@storyloom.in` test accounts when actual execution requires separate identities.

---

# PHASE 2: COMPLETE APPLICATION EXPLORATION

Before generating test cases, explore the entire application using **MCP Maestro** (`list_devices`, `inspect_screen`, `take_screenshot`, `run`). Explore every navigation tab, screen, nested screen, submenu, popup, modal, dropdown, form, input field, button, clickable icon, card, list item, workflow, and user-role-specific section.

Document for every screen: Screen ID (`SCREEN-001`, `SCREEN-002`, ...), Screen name, Purpose, Navigation path, Components, Interactive elements, Input fields (required/optional), Available actions, Expected navigation, Dependencies, and Relevant roles. Document any inaccessible/permission-blocked feature instead of silently skipping it.

---

# PHASE 3: GENERATE MAXIMUM TEST CASES FOR EVERY SCREEN

Activate all 1000 virtual user personas. For **EVERY SCREEN**, generate maximum meaningful coverage across:
- **A. Positive Test Cases** (screen load, valid submit, navigation, persistence, return)
- **B. Negative Test Cases** (empty submit, missing mandatory fields, invalid formats, duplicates, unauthorized actions, failed network, expired sessions)
- **C. Boundary Test Cases** (min/max chars, ±1 limits, very long text, special chars, emojis, leading/trailing spaces, empty strings, large numbers, min/max dates — using actual app constraints, never invented)
- **D. UI/UX Test Cases** (visibility, accessibility, clipping, overflow, scroll, keyboard overlap, modal alignment, icons, loading/empty/error states)
- **E. Navigation Test Cases** (forward, back, repeated, deep, tab switching, modal open/close, interrupted return)
- **F. Data Persistence Test Cases** (save, update, reopen app, revisit, refresh, duplicate check, account isolation)
- **G. API & Network Test Cases** (success, fail, timeout, slow, empty, duplicate, offline, recovery, invalid response, session expiry)
- **H. Exploratory Test Cases** (impatient/confused/double-tap/halfway-exit/mind-change/unexpected-input/interruption scenarios)

---

# PHASE 4: PERSONA-BASED TEST CASE MAPPING

Associate every generated test case (`GEN-001`, `GEN-002`, ...) with one or more virtual personas, including Screen, Persona, Mindset, Scenario, and Expected Result.

---

# PHASE 5: TEST CASE QUALITY CONTROL

Before execution, review the entire repository to merge genuine duplicates (retaining distinct inputs/conditions/behaviours) and verify every discovered screen has applicable positive, negative, boundary, UI/UX, navigation, persistence, and exploratory coverage. Produce a **Screen Coverage Matrix** before starting execution.

---

# PHASE 6: APPLY MASTER QA EXECUTION POLICY

Load and enforce [MAESTRO_AUTONOMOUS_QA_AGENT.md](file:///Users/mac-59/Desktop/ReactNative/AI/docs/qa/MAESTRO_AUTONOMOUS_QA_AGENT.md) for all execution, auth, module, UI, API, security, platform, bug classification, failure investigation, regression, and release-readiness rules.

---

# PHASE 7: ACTUAL TEST EXECUTION USING MCP MAESTRO (ULTRA-FAST EXECUTION MODE)

Execute test cases sequentially or in safe non-conflicting batches via **MCP Maestro** against booted simulators/emulators. For each test case, record preconditions, exact steps, actual behaviour, error messages, screenshots, duration, and status (`PASS`, `FAIL`, `BLOCKED`, `NOT VERIFIED`, `SKIPPED`). Never mark `PASS` without actual verification; distinguish automation issues from app defects.

## PHASE 7A: ULTRA-FAST MCP MAESTRO EXECUTION OPTIMIZATION

Act as a high-speed mobile QA automation execution engine—minimizing unnecessary AI reasoning, screenshot analysis, tool-call preparation, repeated JSON generation, and permission handling delays while maintaining reliable, evidence-backed results using MCP Maestro's actual supported capabilities:

1. **Disable Unnecessary Screenshot Analysis:** Capture an initial screenshot on entering a new screen, analyse it once to map all interactive elements, build a short action sequence, and execute multiple related actions without re-analysing an unchanged screen. Capture another screenshot at important checkpoints and immediately on unexpected results. Never use stale coordinates or assumptions if layout changed.
2. **Batch Action Execution:** Group related taps/types/submits into one Maestro flow execution (Enter screen → Identify fields → Execute `tap/type/tap/type/submit` → Verify final result). Only split when an intermediate result affects the next action.
3. **Reduce JSON & Tool-Call Overhead:** Reuse validated Maestro flows and valid element selectors; group related commands into a single supported execution; never invent unsupported MCP Maestro tool arguments or commands.
4. **Smart Permission Handling:** Handle camera, gallery, notification, and location permissions separately. Grant once on first-time setup, verify return state, and reuse the granted state across all subsequent positive tests. Test denial, limited access, and revocation only in dedicated negative scenarios.
5. **Camera & Gallery Optimization:** Reuse an authorized permission state and existing test image for gallery uploads; capture once and reuse for camera tests; test permission-denied/limited recovery in dedicated negative tests.
6. **Screen State Reuse:** Maintain a lightweight screen state map (current screen, nav path, interactive elements, permission state, login state, test data, workflow progress). Keep the screen open across related test cases without unnecessary app restarts; reset only changed fields.
7. **Test Execution Batches:** Group each screen's tests into `BATCH A` (Positive), `BATCH B` (Empty/Invalid), `BATCH C` (Boundary/Special Chars), `BATCH D` (Navigation/Interaction), and `BATCH E` (Persistence/Workflow) to minimize screen transitions.
8. **Avoid Unnecessary Delays:** Use element-based waits and short timeouts instead of arbitrary fixed sleeps; never poll unchanged screens or restart unnecessarily, while keeping required waits for network/permissions/animations.
9. **Fast Form Testing:** Identify all form fields and validation rules once, execute invalid input combinations efficiently, verify validations, then execute valid submission and verify saved data.
10. **Failure Handling:** On failure, capture a screenshot, inspect actual state, distinguish app defect vs. automation failure, and retry only with new evidence.
11. **Execution Time Monitoring:** Measure actual time spent across screenshot acquisition, AI analysis, tool-call prep, Maestro execution, permissions, and app waits in `Execution Log` (Sheet 7), optimizing the largest bottleneck without ever under-reporting actual duration.
12. **Final Rule:** Prioritize fewer unnecessary screenshots, fewer AI reasoning cycles, fewer tool calls, reusable Maestro flows, batched actions, reused permission states, and evidence-based verification without sacrificing correctness or coverage.

---

# PHASE 8: AUTOMATIC FAILURE INVESTIGATION

For every failure: reproduce, capture screenshots/logs, identify affected screen and exact steps, determine reproducibility, investigate root cause (marking unconfirmed hypotheses explicitly), assign severity (`CRITICAL`/`HIGH`/`MEDIUM`/`LOW`), and log a Bug ID. Continue executing independent test cases.

---

# PHASE 9 & 10: GENERATE THE 7-SHEET EXCEL WORKBOOK (`.xlsx`)

Generate a formatted Excel workbook using Python (`openpyxl`) saved at:
`docs/qa/reports/StoryLoom_E2E_QA_Report_<RunID>_<Date>.xlsx`

Required sheets and formatting:
1. **SHEET 1: `Executive Dashboard`** — App name, build version, Run ID, testing date, platform, discovered screens, virtual personas simulated, generated/executed/passed/failed/blocked/not-verified/skipped counts, Pass %, bug counts by severity, Release Readiness, plus embedded Excel charts (Status distribution, Module results, Bug severity, Screen coverage, Positive vs Negative).
2. **SHEET 2: `Complete Test Case Repository`** — Every generated test case (1 row per test case, zero truncation) with all 22 columns: `Test Case ID`, `Screen ID`, `Screen Name`, `Module`, `Test Category`, `Test Scenario`, `Virtual Persona ID`, `Persona Description`, `User Mindset`, `Preconditions`, `Test Steps`, `Test Data`, `Expected Result`, `Actual Result`, `Execution Status`, `Severity`, `Platform`, `Execution Timestamp`, `Execution Duration`, `Bug ID`, `Evidence Reference`, `Additional Notes`.
3. **SHEET 3: `Screen-Wise Coverage`** — `Screen ID`, `Screen Name`, `Module`, `Total Generated`, `Positive`, `Negative`, `Boundary`, `Exploratory`, `Executed`, `Passed`, `Failed`, `Blocked`, `Coverage %`, `Missing Coverage`, `Final Screen Status`.
4. **SHEET 4: `Bug Reports`** — `Bug ID`, `Related Test Case ID`, `Screen`, `Module`, `Bug Title`, `Detailed Description`, `Reproduction Steps`, `Expected Result`, `Actual Result`, `Severity`, `Priority`, `Reproducibility`, `Root Cause`, `Screenshot Reference`, `Bug Status`.
5. **SHEET 5: `Persona Analysis`** — `Persona ID`, `Persona Category`, `Technical Knowledge`, `Patience Level`, `Navigation Behaviour`, `Testing Perspective`, `Generated Test Case IDs`, `Unique Scenarios Contributed`.
6. **SHEET 6: `Platform-Wise Results`** — Separate Android & iOS rows with `Total`, `Passed`, `Failed`, `Blocked`, `Platform-Specific Issues`, `Device Info`, `OS Version`, `Release Readiness`.
7. **SHEET 7: `Execution Log`** — `Execution Sequence`, `Test Case ID`, `Start Time`, `End Time`, `Duration`, `Execution Status`, `Retry Count`, `Error Details`, `Evidence Reference`.

Formatting rules: freeze header rows, enable filters, auto-fit column widths, wrap long text, consistent date formats, and conditional formatting (`PASS` green, `FAIL` red, `BLOCKED` orange, `NOT VERIFIED` grey). Never create fake screenshots or fake execution results.

---

# PHASE 11: FINAL PRODUCTION READINESS DECISION

Conclude by answering all 11 assessment questions:
1. Screens discovered? 2. Virtual personas simulated? 3. Unique test cases generated? 4. Test cases actually executed? 5. Passed? 6. Failed? 7. Blocked? 8. Screens with highest failures? 9. Most critical bugs? 10. Functionality remaining unverified? 11. Is the application ready for production release?

---

# STRICT EXECUTION ORDER

`STEP 1` Discover entire app → `STEP 2` Build Screen Inventory → `STEP 3` Simulate 1000 virtual user mindsets → `STEP 4` Generate max meaningful test cases per screen → `STEP 5` Deduplicate → `STEP 6` Validate coverage matrix → `STEP 7` Apply `MAESTRO_AUTONOMOUS_QA_AGENT.md` → `STEP 8` Execute via MCP Maestro → `STEP 9` Investigate failures → `STEP 10` Export 7-sheet `.xlsx` workbook → `STEP 11` Deliver Final Production Readiness Assessment.
