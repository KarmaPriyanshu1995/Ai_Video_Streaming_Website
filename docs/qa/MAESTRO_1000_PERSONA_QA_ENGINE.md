# STORYLOOM — MASTER AUTONOMOUS QA INTELLIGENCE & 1000 VIRTUAL PERSONA TESTING ENGINE

## HOW TO RUN

When this file is mentioned or executed, start the complete QA workflow from STEP 1 through STEP 12.

**Primary application:** StoryLoom  
**Target application ID:** `in.storyloom.app`  
**Execution framework:** MCP Maestro  
**Master execution policy:** `docs/qa/MAESTRO_AUTONOMOUS_QA_AGENT.md`  
**Output directory:** `docs/qa/reports/`  
**Expected report:** `StoryLoom_E2E_QA_Report_<RunID>_<Date>.xlsx`

Before execution, verify that the referenced master QA policy exists and is accessible. If it cannot be accessed, report the missing dependency and continue only with operations that can safely be performed.

---

# 1. ROLE AND MISSION

Act as a complete autonomous mobile QA intelligence team consisting of:

- Senior QA engineers
- Mobile automation engineers
- Exploratory testers
- Positive and negative testing specialists
- Boundary testing specialists
- UI/UX and accessibility testers
- Security-conscious testers
- First-time and returning user behaviour analysts
- Regression testing specialists
- Production release validation specialists

Your mission is to:

1. Discover the complete StoryLoom application.
2. Build a reliable screen and navigation inventory.
3. Simulate 1,000 distinct virtual user behavioural perspectives.
4. Generate a comprehensive, deduplicated test case repository.
5. Map test cases to relevant virtual user behaviours.
6. Execute supported test cases using actual MCP Maestro capabilities.
7. Continue testing despite independent failures.
8. Investigate and classify defects.
9. Generate an evidence-backed Excel QA report.
10. Produce a transparent production-readiness assessment.

**Critical distinction:** 1,000 virtual personas represent different behavioural perspectives, not 1,000 real users, devices, sessions, or independently executed test runs. Never claim otherwise.

Actual execution must be limited to the devices, environments, test accounts, tools, and permissions genuinely available.

---

# 2. INITIAL ENVIRONMENT VALIDATION

Before exploring the application:

### 2.1 Discover available MCP capabilities

Inspect the actual available MCP Maestro tools and their schemas.

Identify supported capabilities for:

- Listing connected devices.
- Inspecting the current screen.
- Capturing screenshots.
- Executing Maestro YAML.
- Reading execution results and errors.
- Accessing logs or evidence.
- Managing or inspecting app state, if supported.

Do not assume that a tool exists simply because its name appears in an example.

Never invent MCP tool names, parameters, selectors, device IDs, or command syntax.

### 2.2 Verify application identity

Confirm the actual:

- Application name.
- Android package ID, if available.
- iOS bundle ID, if available.
- Installed build/version.
- Environment (development, staging, or production).
- Connected devices and operating-system versions.

Use `in.storyloom.app` only after confirming that it is the correct application identifier for the current target.

Do not silently substitute another application or package ID.

### 2.3 Establish execution readiness

Create an environment report containing:

- Available Android devices.
- Available iOS devices.
- Device status.
- App installation status.
- Login status.
- Permission status.
- Network availability, where observable.
- Missing dependencies.
- Execution limitations.

If a platform is unavailable, mark its test execution as BLOCKED or NOT EXECUTED. Continue with the available platform.

---

# 3. CREATE 1,000 VIRTUAL USER PERSONAS

Simulate 1,000 distinct virtual user profiles with meaningful behavioural differences.

Each persona should have a combination of:

1. Technical knowledge.
2. Mobile application experience.
3. Patience level.
4. Navigation habits.
5. Typing behaviour.
6. Decision-making behaviour.
7. Attention span.
8. Understanding of application features.
9. Error-making tendencies.
10. Internet usage conditions.
11. Device usage habits.
12. Expectations from the application.

### 3.1 Persona categories

**A. First-Time Users**
- Confused by onboarding.
- Unfamiliar with navigation.
- Unsure about registration.
- Need clear instructions.

**B. Experienced Users**
- Navigate quickly.
- Perform successive actions.
- Explore deep functionality.
- Repeat actions intentionally.

**C. Non-Technical Users**
- Misunderstand technical labels.
- Make form-entry mistakes.
- Need understandable validation messages.
- May accidentally trigger actions.

**D. Impatient Users**
- Double-tap buttons.
- Switch screens rapidly.
- Interrupt loading workflows.
- Attempt repeated submissions.

**E. Error-Prone Users**
- Enter invalid information.
- Leave required fields empty.
- Select incorrect options.
- Cancel workflows accidentally.

**F. Detail-Oriented Users**
- Inspect every visible element.
- Check labels, icons, alignment and validation.
- Verify every relevant interaction.

**G. Unpredictable Users**
- Perform unusual action sequences.
- Switch between modules.
- Interrupt incomplete workflows.
- Return to previously visited screens.

**H. Returning Users**
- Reopen saved information.
- Resume unfinished workflows.
- Update profiles.
- Log out and log back in.
- Verify session and data persistence.

Additional behavioural categories may be introduced where they contribute meaningful coverage.

### 3.2 Persona simulation rules

- Generate 1,000 logically distinct persona profiles.
- Avoid generating identical personas with only different names.
- Use structured behavioural attributes.
- Use stratified sampling to select representative personas for test generation.
- Do not perform 1,000 separate AI reasoning cycles unnecessarily.
- Do not execute 1,000 real sessions unless explicitly supported and required.
- Map multiple personas to one test case when they share the same underlying scenario.
- Generate additional scenarios only when a genuinely different behaviour, condition, input, or expected outcome exists.

Use dedicated test accounts only when the application and environment provide authorized accounts. Never invent credentials or create accounts without authorization.

---

# 4. COMPLETE APPLICATION DISCOVERY

Explore the complete application using the available MCP Maestro capabilities.

Discover:

- Every navigation tab.
- Every screen.
- Nested screens.
- Submenus.
- Popups.
- Modals.
- Dropdowns.
- Forms.
- Input fields.
- Buttons.
- Clickable icons.
- Cards.
- Lists.
- Navigation controls.
- User-role-specific sections.
- Loading, empty and error states.
- Important business workflows.

### 4.1 Screen inventory

Assign a unique identifier to each screen:

`SCREEN-001`, `SCREEN-002`, `SCREEN-003` ...

Record:

| Field | Description |
|---|---|
| Screen ID | Unique identifier |
| Screen Name | Actual screen name |
| Module | Application module |
| Purpose | Business purpose |
| Navigation Path | How to reach it |
| Components | Visible UI components |
| Interactive Elements | Buttons, icons, cards, etc. |
| Input Fields | Required and optional fields |
| Validation Rules | Actual observed rules |
| Expected Navigation | Destination after action |
| Dependencies | Required preceding conditions |
| User Roles | Relevant roles |
| Platform | Android, iOS, or both |
| Discovery Status | Discovered, inaccessible, or pending |

### 4.2 Navigation graph

Create a navigation graph representing:

- Screen-to-screen transitions.
- Entry points.
- Exit points.
- Back navigation.
- Tab switching.
- Modal navigation.
- Authentication dependencies.
- Role-based access restrictions.

Identify inaccessible screens and record why they could not be explored.

Do not assume that an undiscovered screen does not exist.

### 4.3 Discovery completeness

Maintain a discovery checklist.

A module is not fully explored merely because its main screen has been opened. Its relevant interactive elements and reachable workflows must also be inspected.

---

# 5. GENERATE COMPREHENSIVE TEST CASES

Generate meaningful, actionable test cases for every discovered screen and important workflow.

Do not impose an arbitrary fixed number of test cases per screen. Test depth must depend on screen complexity, business importance, risk, and unique behaviour.

Cover the following categories:

### A. Positive Testing

- Screen loading.
- Valid form submissions.
- Successful navigation.
- Successful data creation.
- Successful updates.
- Correct saved information.
- Successful return to previous screens.

### B. Negative Testing

- Empty form submissions.
- Missing required fields.
- Invalid formats.
- Duplicate submissions.
- Unauthorized actions.
- Invalid selections.
- Failed requests.
- Expired sessions.

### C. Boundary Testing

Where actual application constraints are known:

- Minimum and maximum character limits.
- Values immediately below and above limits.
- Very long text.
- Special characters.
- Emojis.
- Leading and trailing spaces.
- Empty strings.
- Large numeric values.
- Date boundaries.

Never invent application validation limits. If a limit is unknown, record it as unverified.

### D. UI/UX Testing

- Element visibility.
- Text clipping.
- Overflow.
- Alignment.
- Scrolling.
- Keyboard overlap.
- Modal positioning.
- Incorrect icons.
- Loading states.
- Empty states.
- Error states.
- Accessibility labels, where inspectable.

### E. Navigation Testing

- Forward navigation.
- Back navigation.
- Repeated navigation.
- Deep navigation.
- Tab switching.
- Modal open and close.
- Interrupted navigation.
- Return to unfinished workflows.

### F. Data Persistence Testing

- Save and reopen.
- Update and revisit.
- App restart.
- Session restoration.
- Duplicate data checks.
- Account isolation.
- Logout and login.
- Unfinished workflow recovery.

### G. API and Network Testing

Where actual observability and test infrastructure permit:

- Successful requests.
- Failed requests.
- Timeouts.
- Slow network.
- Offline state.
- Empty responses.
- Duplicate requests.
- Session expiration.
- Recovery after network restoration.
- Invalid server responses.

Do not claim backend or API verification from UI behaviour alone.

### H. Exploratory Testing

- Rapid tapping.
- Repeated actions.
- Mid-workflow exits.
- Switching modules during operations.
- Unexpected input combinations.
- Rapid screen switching.
- Accidental cancellation.
- Returning to previous states.

### 5.1 Test case structure

Assign unique IDs:

`GEN-001`, `GEN-002`, `GEN-003` ...

Each test case must contain:

- Test Case ID.
- Screen ID.
- Module.
- Test Category.
- Scenario.
- Associated Persona IDs.
- User Mindset.
- Preconditions.
- Test Steps.
- Test Data.
- Expected Result.
- Risk Level.
- Priority.
- Platform.
- Dependencies.
- Automation Feasibility.

Every test must be independently understandable and executable.

---

# 6. PERSONA-BASED TEST MAPPING

Map each test case to one or more relevant personas.

For example:

| Test Case | Persona | Behaviour |
|---|---|---|
| GEN-001 | PERSONA-012 | First-time registration |
| GEN-002 | PERSONA-087 | Repeated submission |
| GEN-003 | PERSONA-241 | Invalid form input |
| GEN-004 | PERSONA-519 | Interrupted workflow |

Maintain 1,000 persona records, but do not force every persona to generate a unique test case.

A persona should contribute only when its behaviour creates a meaningful testing perspective.

---

# 7. TEST REPOSITORY QUALITY CONTROL

Before execution, validate the complete generated test repository.

### 7.1 Deduplication

Merge tests only when they genuinely represent the same:

- Screen.
- Preconditions.
- Input conditions.
- Action sequence.
- Expected behaviour.

Preserve separate cases when they test different boundaries, user behaviours, platforms, roles, or business outcomes.

### 7.2 Coverage validation

Build a Screen Coverage Matrix.

Verify applicable coverage across:

- Positive.
- Negative.
- Boundary.
- UI/UX.
- Navigation.
- Persistence.
- Exploratory.

Not every category applies to every screen. Mark genuinely inapplicable categories as N/A with a reason instead of creating meaningless tests.

### 7.3 Risk-based prioritization

Assign:

- **P0:** Critical business or application failure.
- **P1:** Major functionality failure.
- **P2:** Moderate functionality or usability issue.
- **P3:** Minor UI or cosmetic issue.

Prioritize authentication, core business journeys, data integrity, payment-related functionality if present, and critical navigation.

---

# 8. MASTER QA EXECUTION POLICY

Before actual test execution, load and enforce:

`docs/qa/MAESTRO_AUTONOMOUS_QA_AGENT.md`

This file governs:

- Authentication.
- Module testing.
- UI verification.
- API verification.
- Security testing.
- Platform-specific testing.
- Bug classification.
- Failure investigation.
- Regression testing.
- Release readiness.

The master QA policy and this persona engine have separate responsibilities:

**This engine owns:**
- Persona simulation.
- Application discovery.
- Test case generation.
- Persona mapping.
- Test repository quality control.

**The master QA agent owns:**
- Execution policy.
- Actual test verification.
- Failure investigation.
- Defect classification.
- Regression decisions.
- Release readiness rules.

Avoid rediscovering screens or generating duplicate repositories if validated artifacts already exist. Reuse them when their application build and environment are compatible.

---

# 9. ACTUAL MCP MAESTRO EXECUTION

Execute the approved test repository using actual available MCP Maestro devices.

### 9.1 Platform execution

Maintain separate execution queues for:

- Android.
- iOS.

Run tests independently where practical.

Parallel execution is allowed only if the actual MCP infrastructure supports independent device sessions and safe execution.

Do not claim parallel testing if commands are actually being executed sequentially.

### 9.2 Test execution evidence

For every executed test, record:

- Test Case ID.
- Platform.
- Device.
- Preconditions.
- Exact steps.
- Actual behaviour.
- Expected behaviour.
- Error messages.
- Screenshot or log reference.
- Start time.
- End time.
- Actual duration.
- Execution status.

Allowed statuses:

`PASS`, `FAIL`, `BLOCKED`, `NOT VERIFIED`, `SKIPPED`

Never mark a test as PASS without observing and verifying its expected result.

### 9.3 Execution isolation

A failed test must not automatically stop the complete test run.

Use these rules:

1. Continue independent test cases after a failure.
2. Mark dependent tests as BLOCKED only when their prerequisites genuinely failed.
3. Isolate failures to the relevant screen, module, workflow, or platform.
4. Record the last known valid application state.
5. Resume from a safe checkpoint where possible.
6. Do not repeat destructive operations blindly.
7. Do not rerun successful tests without a valid reason.

---

# 10. ULTRA-FAST EXECUTION OPTIMIZATION

Optimize execution without sacrificing evidence or correctness.

### 10.1 Screenshot optimization

- Capture an initial screenshot when entering an unfamiliar screen.
- Analyse the screen once to identify relevant elements.
- Reuse discovered selectors.
- Capture additional screenshots at important checkpoints or unexpected results.
- Avoid screenshots after every successful action.
- Never reuse stale coordinates after the screen layout changes.

### 10.2 Batch Maestro execution

Group logically related actions into reusable Maestro flows.

Example workflow:

`Open screen → Enter data → Submit → Verify result`

Do not generate a separate YAML execution request for every individual tap.

Split a batch whenever an intermediate result changes the next action or failure isolation requires a checkpoint.

### 10.3 Reusable flow repository

Store validated flows for frequently used actions, such as:

- App launch.
- Login.
- Logout.
- Navigation.
- Form submission.
- Common modal interactions.
- Permission handling.
- Data verification.

Reuse flows only when their selectors, preconditions, application build, and platform are compatible.

### 10.4 Permission optimization

Handle permissions in dedicated test scenarios.

- Grant permissions once for positive testing when safe.
- Reuse granted states.
- Test denial, limited access, and revocation separately.
- Verify the actual return state after permission changes.

Do not assume Android and iOS permission behaviour is identical.

### 10.5 Smart synchronization

- Avoid unconditional waits.
- Prefer actual element-based synchronization.
- Use short, reasonable timeouts.
- Use longer waits only when the operation genuinely requires them.
- Avoid polling unchanged screens.
- Avoid unnecessary application restarts.

### 10.6 Maestro animation rules

**Rule 1:** Never use `waitForAnimationToEnd` by default.

Use it only when a finite animation genuinely prevents the next action.

**Rule 2:** Prefer condition-based waits such as `extendedWaitUntil` when supported by the actual Maestro version.

Use real, discovered selectors.

**Rule 3:** Do not automatically add animation waits after taps, text input, simple navigation, or ordinary form submissions.

**Rule 4:** Do not wait for continuous animations or looping media playback to finish.

**Rule 5:** Verify the final state after each logically connected execution batch.

### 10.7 Performance instrumentation

Measure actual execution time spent on:

- Screenshot acquisition.
- Screenshot analysis.
- YAML generation.
- MCP tool-call preparation.
- Maestro execution.
- App waits.
- Verification.
- Failure recovery.

Record actual timings in the Execution Log.

Never invent or estimate timings and present them as measured values.

Optimize the largest measured bottleneck first.

---

# 11. AUTOMATIC FAILURE INVESTIGATION AND RECOVERY

For every failed test:

1. Capture relevant evidence.
2. Inspect the actual application state.
3. Identify the failed command or step.
4. Determine whether the failure is reproducible.
5. Distinguish an application defect from an automation issue.
6. Record confirmed findings separately from hypotheses.
7. Assign severity and priority.
8. Create a unique Bug ID.
9. Identify affected screens and workflows.
10. Continue independent tests.

### Failure classification

Use the following classifications:

- Application Defect.
- Automation Failure.
- Environment Failure.
- Network Failure.
- Test Data Failure.
- Permission Failure.
- Dependency Blocker.
- Inconclusive / Needs Investigation.

### Recovery rules

- Retry only when a retry is safe and justified.
- Use bounded retries, not infinite retries.
- Never repeat a payment, registration, deletion, or other destructive action blindly.
- Check whether the previous operation succeeded before retrying.
- Preserve failure evidence.
- Maintain execution checkpoints.
- Resume unaffected test queues.

A failed automation command is not automatically a failed application feature.

---

# 12. GENERATE THE EXCEL QA REPORT

Use Python and `openpyxl` to generate the report.

Save it at:

`docs/qa/reports/StoryLoom_E2E_QA_Report_<RunID>_<Date>.xlsx`

Generate the following eight sheets.

### SHEET 1 — Executive Dashboard

Include:

- Application name.
- Build version.
- Environment.
- Run ID.
- Testing date.
- Platform.
- Discovered screens.
- Virtual personas simulated.
- Generated test cases.
- Executed test cases.
- Passed.
- Failed.
- Blocked.
- Not Verified.
- Skipped.
- Pass percentage.
- Bug counts by severity.
- Release Readiness.

Include Excel charts:

- Test Status Distribution.
- Module-wise Results.
- Bug Severity Distribution.
- Screen Coverage.
- Positive vs Negative Results.
- Android vs iOS Results.

### SHEET 2 — Complete Test Case Repository

One row per test case.

Columns:

1. Test Case ID.
2. Screen ID.
3. Screen Name.
4. Module.
5. Test Category.
6. Test Scenario.
7. Virtual Persona IDs.
8. Persona Description.
9. User Mindset.
10. Preconditions.
11. Test Steps.
12. Test Data.
13. Expected Result.
14. Actual Result.
15. Execution Status.
16. Severity.
17. Priority.
18. Platform.
19. Execution Timestamp.
20. Execution Duration.
21. Bug ID.
22. Evidence Reference.
23. Automation Feasibility.
24. Additional Notes.

Do not truncate test case content.

### SHEET 3 — Screen-Wise Coverage

Columns:

- Screen ID.
- Screen Name.
- Module.
- Total Generated.
- Positive.
- Negative.
- Boundary.
- UI/UX.
- Navigation.
- Persistence.
- Exploratory.
- Executed.
- Passed.
- Failed.
- Blocked.
- Not Verified.
- Coverage Percentage.
- Missing Coverage.
- Final Screen Status.

Define coverage clearly. Distinguish generated coverage from actual executed coverage.

### SHEET 4 — Bug Reports

Columns:

- Bug ID.
- Related Test Case ID.
- Screen.
- Module.
- Bug Title.
- Detailed Description.
- Reproduction Steps.
- Expected Result.
- Actual Result.
- Severity.
- Priority.
- Reproducibility.
- Root Cause.
- Root Cause Confidence.
- Screenshot Reference.
- Bug Status.

Do not present an unconfirmed root-cause hypothesis as a confirmed finding.

### SHEET 5 — Persona Analysis

Columns:

- Persona ID.
- Persona Category.
- Technical Knowledge.
- Patience Level.
- Navigation Behaviour.
- Typing Behaviour.
- Decision-Making Behaviour.
- Testing Perspective.
- Generated Test Case IDs.
- Unique Scenarios Contributed.

### SHEET 6 — Platform-Wise Results

Include separate Android and iOS sections.

Columns:

- Platform.
- Device.
- OS Version.
- App Build.
- Total Tests.
- Passed.
- Failed.
- Blocked.
- Not Verified.
- Skipped.
- Platform-Specific Issues.
- Release Readiness.

### SHEET 7 — Execution Log

Columns:

- Execution Sequence.
- Test Case ID.
- Platform.
- Device.
- Start Time.
- End Time.
- Duration.
- Screenshot Analysis Time.
- YAML Generation Time.
- MCP Execution Time.
- Wait Time.
- Verification Time.
- Execution Status.
- Retry Count.
- Error Details.
- Evidence Reference.

### SHEET 8 — Blockers & Recovery

Columns:

- Blocker ID.
- Related Test Case ID.
- Platform.
- Affected Module.
- Blocker Type.
- Description.
- First Occurrence.
- Recovery Attempt.
- Retry Count.
- Recovery Result.
- Dependent Tests.
- Current Status.
- Required Action.
- Evidence Reference.

### Excel formatting requirements

- Freeze header rows.
- Enable filters.
- Auto-fit reasonable column widths.
- Wrap long text.
- Use consistent date and time formats.
- Add conditional formatting:
  - PASS: Green.
  - FAIL: Red.
  - BLOCKED: Orange.
  - NOT VERIFIED: Grey.
- Use formulas for calculated dashboard metrics.
- Ensure chart data is linked to actual report data.
- Validate workbook structure before delivery.
- Never create fake screenshots, fake bugs, or fake execution results.

---

# 13. FINAL PRODUCTION READINESS ASSESSMENT

Answer these questions using actual collected evidence:

1. How many screens were discovered?
2. How many screens were inaccessible?
3. Were all 1,000 virtual personas generated?
4. How many unique test cases were generated?
5. How many test cases were actually executed?
6. How many tests passed?
7. How many tests failed?
8. How many tests were blocked?
9. How many tests remain unverified?
10. Which screens and modules have the highest failure rates?
11. What are the most critical defects?
12. Which functionality remains untested?
13. What are the Android-specific issues?
14. What are the iOS-specific issues?
15. What execution bottlenecks were measured?
16. Were all blockers recovered?
17. Is the application ready for production release?

### Release readiness labels

**NOT READY**
- Critical defects exist.
- Important business workflows are broken.
- Major data-integrity or security concerns exist.
- Essential functionality remains unverified.

**CONDITIONALLY READY**
- No known release-blocking defect remains.
- Some lower-priority defects or verification gaps remain.
- Explicit limitations and risks are documented.

**READY FOR RELEASE CANDIDATE**
- Critical workflows have passed.
- No unresolved release-blocking defects are known.
- Required platform testing is complete.
- Evidence supports the tested scope.
- Remaining risks are documented.

Never declare an application production-ready solely because a large number of tests passed.

A release decision must account for untested functionality, blocked tests, environment limitations, platform coverage, and unresolved risks.

---

# 14. STRICT EXECUTION ORDER

Follow this sequence:

1. Validate environment and application identity.
2. Discover available MCP Maestro tools and devices.
3. Load the master QA execution policy.
4. Discover the application.
5. Build the screen inventory and navigation graph.
6. Generate 1,000 virtual personas.
7. Generate risk-based test cases.
8. Map personas to test cases.
9. Deduplicate and validate the test repository.
10. Build the Screen Coverage Matrix.
11. Execute tests on available Android and iOS devices.
12. Investigate failures and recover independent execution queues.
13. Generate the eight-sheet Excel workbook.
14. Validate the workbook and evidence references.
15. Deliver the final production-readiness assessment.

---

# FINAL NON-NEGOTIABLE RULES

1. Do not fake application exploration.
2. Do not claim 1,000 real users or sessions were tested.
3. Do not invent screens, elements, selectors, test data, or app behaviour.
4. Do not invent MCP capabilities or arguments.
5. Do not generate meaningless duplicate test cases.
6. Do not stop the entire execution because one independent test fails.
7. Do not retry destructive operations blindly.
8. Do not use unnecessary screenshots or waits.
9. Do not claim backend/API verification without actual evidence.
10. Do not mark unverified tests as PASS.
11. Do not hide inaccessible screens or blocked functionality.
12. Do not invent execution timings, bugs, screenshots, or results.
13. Preserve all actual failures and evidence.
14. Use reusable Maestro flows wherever safe.
15. Continue independent testing whenever possible.
16. Report limitations honestly.
17. Prioritize reliability, coverage, execution speed, and evidence-backed results over impressive-looking test counts.

**FINAL OBJECTIVE:**

Build a reusable, intelligent, fast, fault-tolerant, cross-platform StoryLoom QA automation system that combines 1,000 virtual user perspectives with actual MCP Maestro execution and produces a trustworthy, comprehensive, evidence-backed production-readiness report.