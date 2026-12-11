# V3 Current State

## 1. Document Status

- Project: Website-V3 / VMPix-V3
- Purpose: Current project-state snapshot
- Status: Active / frequently updated
- Last reviewed: 2026-12-11 — DA6 Daïion landing verification/documentation only; untouched area snapshots retain their original evidence dates.
- Basis: PASS 5 direction and PASS 6–7 implementation snapshots; PASS 26 workflow verification and PASS 10–25/follow-up reports remain the basis for unchanged areas. Portfolio uses the supplied PASS 109V–109AE QA/correction reports and explicit PASS 109AF page-level approval. No application re-audit, browser/E2E rerun or physical-device validation was performed in PASS 109AF. DA6 adds focused Daïion browser verification and reuses DA2–DA5 evidence below; it does not change application code or confer human signoff.

Read [AGENTS.md](../AGENTS.md) first. This file records **state, not permanent law**; engineering, workflow, and creative authority remain in the governing documents.

[Lore Master](design/V3_LORE_MASTER.md) consolidates lore/story context (PASS 29) beneath World Bible authority; provisional, inspired, deferred, and unresolved material is preserved without promoting canon.

Evidence labels: **Approved/documented decision** records direction or protection; **Documented implementation — runtime verification pending** records reported or previously documented work, not a passing runtime check; **Pending QA/signoff** means evidence or human acceptance remains outstanding. Future work is not implemented or newly authorized by this record. **Source-verified implementation** means code presence confirmed in PASS 6. Runtime/browser verification, physical-device QA, and human creative signoff are separate evidence stages; none implies the next.

## 2. Current Build Phase

**Experience Build.** Per Chris's current direction, major backend/data groundwork is substantially completed; the priority is finishing the frontend experience. Music and Wrestling have progressed beyond original mock-only planning. This is owner-reported project state, not a fresh backend audit.

**Finish and sign off surfaces before moving forward.** See [Experience Build rules](V3_EXPERIENCE_BUILD_RULES.md) for the existing completion process.

## 3. Current Build Priority

1. Wrestling experience completion/polish.
2. Music experience build using patterns proven during Wrestling.
3. Remaining /portfolio worlds/modules using reusable V3 patterns.
4. Utility/final pages afterward.

This sequence comes from Chris's PASS 5 direction and supersedes older development-focus snapshots for scheduling only. It does not change World Bible canon or resolve creative ownership. No completion dates are set.

## 4. Locked / Protected Major Experiences

| Experience | Design status | Implementation status | QA/device-validation status |
| --- | --- | --- | --- |
| Home Story v1.0 | APPROVED/protected; World Bible also records LOCKED. | Documented complete; runtime verification pending. | Final mobile validation remains pending in the source; no newer device acceptance established here. |
| Interactive Portfolio | LOCKED/protected; [approved Portfolio record](V3_PROTECTED_DECISIONS.md#portfolio-experience-build). | **COMPLETE — PAGE-LEVEL SIGNOFF**, PASS 109AF; first completed V3 Experience Build page, `/portfolio`, Shared V3 Shell-owned. | Page QA passed on the recorded portrait/landscape/desktop matrix; explicit page-level approval received. [Shared transition and physical-device verification](#shared-shell-transition-qa-backlog) remain open; no full end-to-end performance signoff. |
| Approved Shell/Engine Bar behavior | Protected Shell ownership and established persistence. | Shell-owned Engine/Console behavior documented; runtime verification pending. | Regression/device evidence pending confirmation; cold-entry/return-Home contract remains unresolved. |

Canonical protection details: [Project Rules](PROJECT_RULES.md), [Home Story / Experience Build](V3_EXPERIENCE_BUILD_RULES.md), and [World Bible](design/world-bible.md). LOCKED is not proof that all device checks passed; do not reopen approved design merely because QA evidence needs recording.

Portfolio page-level completion does not mark the full V3 release complete or change any other module's status. The [Portfolio QA record](#portfolio-page-level-signoff) and [open Shell backlog](#shared-shell-transition-qa-backlog) define the acceptance boundary.

## 5. Wrestling Implementation Snapshot and Later Milestones

**Current landing milestone:** [DA6 verification](#daiion-da6) records `/wrestling` as technically ready for human signoff. It supersedes historical runtime-coverage gaps for the landing only; the retained Hall/detail snapshots below are not a current completeness audit.

The table and source details below retain the PASS 6–7 snapshot, not a fresh completeness audit. Later pass reports supersede its match-failure recommendation: PASS 12 completed explicit match loading/unavailable/error handling; PASS 17 fixed missing-venue substitution. PASS 19–24/follow-up delivered scoped multi-agent Hall refinements with browser QA and review, while physical/creative acceptance remains separate. See §§8 and 11 for workflow evidence. No broad application audit is claimed here.

**Historical protection records:** PASS 9 migrated the user-supplied prior approvals for Daïion identity/atmosphere, Wrestling Engine energy, Daïion-to-Hall continuity, Hall of Crusades structure/title morph/atmosphere, Hall of Champions structure, Fields of Conflict production structure, and venue dossier organization into [Protected Decisions](V3_PROTECTED_DECISIONS.md). Definitions and approval boundaries live there. These historical creative/structural approvals do not establish current runtime or physical-device acceptance. The retained source snapshot below must be read alongside the later milestones above.

| Surface | PASS 6 source-verified snapshot |
| --- | --- |
| Daïion / Wrestling landing | Implemented/current. |
| Hall of Crusades / Shows | Implemented/current. |
| Hall of Champions / People | Implemented/current. |
| Fields of Conflict / Venues | Partial/in progress: some coordinate configuration remains temporary. |
| Person dossier | Implemented/current. |
| Venue dossier | Implemented/current with partial-data fallback. |
| Show / Campaign detail | Implemented/current. |
| Match dossier/gallery | Partial/in progress: failure-state behavior remains incomplete. |
| Match photo lightbox | Implemented/current; runtime acceptance still pending. |

The [Route Manifest](V3_ROUTE_MANIFEST.md) owns the exact nine canonical routes, compatibility inputs, retired paths, and API endpoint inventory. [Module Status](V3_MODULE_STATUS.md) records per-surface live/fallback behavior. The earlier [mock inventory](V3_MOCK_DATA_INVENTORY.md) and [Data Contracts](V3_DATA_CONTRACTS.md) remain historical/proposal references, not proof of current API behavior.

Shell integration is source-verified: shared routing/state, browser `popstate` synchronization, Engine/back mappings for drilldowns, and direct mounts that can establish entered-state without Home ignition. **Engine Bar cold-entry / return-Home lifecycle still requires explicit contract verification.**

Some Wrestling module and inline venue code directly mutates Shell classes/datasets. **Architecture review item — not authorization to refactor.** Protected Shell ownership and Engine Bar behavior remain governing rules.

**Historical PASS 6 finding, superseded by the PASS 12 report:** unresolved matches rendered generic `Side Pending` content. This is retained as the reason for subsequent failure-state work, not a current next-task instruction.

**Next Wrestling step:** use current task-specific evidence and pending physical/visual review to select the next surface; do not restart the superseded PASS 6 failure-state recommendation from this snapshot.

## 6. Music Current State

**Next major world after Wrestling**, using proven V3 architecture and reusable workflow.

- Existing documented work: /music landing; /music/bands with radar/list/search; /music/shows; /music/people and person details; band detail and set detail paths.
- Older static/prototype work: landing stats/activity, fixture-backed archives, and set/gallery/lightbox placeholders. The older /music/venues record describes a reserved slot returning to the landing; current behavior needs verification.
- Data/backend readiness: groundwork has progressed per Chris; exact frontend/API integration and deployed contract compatibility remain unverified here.
- Unfinished experience work: Music completion/polish and per-surface acceptance still follow Wrestling; existing routes are not evidence of finished experiences.

Status: **Documented implementation — runtime verification pending**. Sources: [Route Manifest](V3_ROUTE_MANIFEST.md), [Module Status](V3_MODULE_STATUS.md), and [Mock inventory](V3_MOCK_DATA_INVENTORY.md). Their older status statements are not promoted to fresh runtime facts.

## 7. Backend / Data State

PostgreSQL/VMPix-Data remains the backend source of truth. Chris reports substantially completed major Music/Wrestling data groundwork beyond initial mock-only planning.

Relationship architecture is documented through stable IDs, venue joins, shows/matches/people, winners, tags, and derived counts. Earlier frontend adapters and backend-shaped snapshots are recorded; diagnostics requirements and editing safeguards are documented in the [Admin Editing Roadmap](V3_ADMIN_EDITING_ROADMAP.md).

Wrestling frontend bindings to `https://vmpix-data.onrender.com` are source-verified: shows/people/venues statistics and database endpoints. **Source binding verified; remote service success was not runtime-tested in PASS 6.** See the [endpoint inventory](V3_ROUTE_MANIFEST.md) and [surface fallback summary](V3_MODULE_STATUS.md). Deployed diagnostics, payload compatibility, and non-Wrestling integration remain **verification pending**. Do not infer that every surface is live or treat historical mock envelopes as live responses.

## 8. QA State

The [QA Skill](../.agents/skills/v3-qa/SKILL.md) selects proportional checks; the [existing harness](../scripts/v3-qa.js), exposed by [package.json](../package.json), executes them using Playwright. These mechanisms are operational, not future work.

| Mode | Current role |
| --- | --- |
| `npm run v3:qa -- smoke` | Existing route smoke coverage; default when no mode is supplied. |
| `npm run v3:qa -- route /wrestling/shows` | One route at 360×800, 412×915, and 1920×1080, each with normal and reduced motion: six health checks. |
| `npm run v3:qa -- wrestling` | Current Wrestling smoke cases plus generic gateway/Hall/show health. |
| `npm run v3:qa -- all` | Complete existing E2E suite plus generic routes; includes legacy assertions and is not the default for surgical changes. |

Generic health covers rendering, application runtime errors, horizontal overflow, accessible control bounds, and scrolling. It does not establish data correctness, full accessibility, interaction/animation quality, or physical-device acceptance. Supplement it with relevant browser gestures, visible-pixel/frame inspection, failure checks, and device evidence. Existing failure screenshots/traces support diagnosis; reports may be replaced by later runs.

**Recorded results, not reruns in PASS 26:** PASS 17 reached **37/37 green smoke checks** after the missing-venue defect was fixed, without weakening its assertion. PASS 19–24 and the rail-breakpoint follow-up repeatedly used successful scoped route-health runs and independent browser checks. The follow-up recorded **12/12** Hall/show checks and **565 transition frames** at 412px and 591px. These results describe those tested builds and routes, not a current all-suite or deployment guarantee.

**Remaining test drift:** Wrestling mode explicitly excludes the legacy people-responsive, venues-responsive, and relationship-hooks specs; they remain available unchanged in `all`/`test:e2e`. Retired selectors/routes and old viewport/placeholder assumptions still require incremental modernization when relevant work touches them. Home/Calendar assertions also need triage. The PASS 6 absence of verified 1920px/reduced-motion coverage is historical; the generic layer now supplies both, without modernizing every specialized test.

Physical Samsung S25 Ultra, iPhone Safari, and embedded-webview verification remain separate from viewport emulation. Chris's supplied recordings/screenshots prompted follow-up fixes; they do not automatically approve the resulting builds. Final cinematic/device acceptance for recent Hall refinements remains pending. Use the [animation checklist](CODEX_UI_ANIMATION_CHECKLIST.md) and keep source, browser, automated-test, physical-device, and human-visual evidence distinct.

### Portfolio page-level signoff

**`/portfolio` — COMPLETE — PAGE-LEVEL SIGNOFF.** Module ownership: **Shared V3 Shell**. First completed V3 Experience Build page; explicit approval supplied in **PASS 109AF (2026-10-11)**. This is page-level Experience Build acceptance, not full V3 release completion or complete end-to-end transition-performance approval.

**QA basis:** PASS 109V, PASS 109W, PASS 109X, PASS 109Y, PASS 109Z, PASS 109Z.1, PASS 109AA, PASS 109AB, PASS 109AC, PASS 109AD and PASS 109AE. These are the supplied prior QA/correction/diagnostic records; PASS 109AF records their results and the owner's approval without rerunning tests. Diagnostic passes that found no visually equivalent correction do not imply that their outstanding transition issues passed.

Recorded page checks passed:

- Portrait and landscape responsive layouts; star selection, all eight labels/classifications and touch-target preservation.
- Accessible destination names matching visible identities; native buttons, visible keyboard focus, Enter/Space and touch interaction.
- Central ENGAGE readiness and sole traversal ownership; only Zhento/Daïion enter, unavailable destinations remain unavailable and the old right-emitter location cannot traverse.
- Zhento/Daïion upper identification and lower briefing presentation, reveal/departure coordination, selection switching and clean reset.
- Cancellation, rapid switching, repeated-activation protection, Back/re-entry and reduced-motion behavior; navigation/landing readiness passed without changing route/history contracts.
- Settled unselected and selected idle performance. PASS 109Z.1 removed the selected-state lightning filter bottleneck; recurring 200–400ms selected-idle stalls did not return. This result does not cover the unresolved formation/handoff stalls below.

| Completed correction | Recorded result |
| --- | --- |
| PASS 109W | Daïion's upper classification fits/wraps inside the metadata column at 360×800 without altering panel geometry or Zhento. |
| PASS 109X | Landscape HUD/ENGAGE clearance and Cosmos visibility corrected; controlled briefing scrolling preserves accessible content. Protected portrait layouts retained. |
| PASS 109Y | All eight accessible destination names align with visible identities/classifications; existing unavailable semantics and interaction preserved. |

Recorded viewport coverage: portrait **360×800 / 412×915**; landscape **800×360 / 915×412 / 844×390 / 932×430**; desktop **1280×720 / 1440×900 / 1920×1080**. Browser-emulated mobile coverage is not Samsung S25 Ultra hardware acceptance. Desktop headed Chrome and headless comparison evidence likewise does not establish all GPU/browser combinations.

The approved design/timing record lives only in [Protected Decisions](V3_PROTECTED_DECISIONS.md#portfolio-experience-build); destination/classification/traversal mappings live only in the [Route Manifest](V3_ROUTE_MANIFEST.md#portfolio-destination-mapping). Other modules' retained QA/status entries above are unchanged.

<a id="daiion-da6"></a>

### Daïion landing verification — DA6

**2026-12-11: GO — ready for human signoff.** Scope: Shell-owned `/wrestling` and its immediate Hall departure/return paths. Technical result: **PASS — HUMAN VISUAL REVIEW REQUIRED**. No new in-scope blocking defect was reproduced. This is not owner page-level approval, physical-device acceptance or full V3 release/deployment signoff.

**Build and method:** local checkout `60fb5a7`, application source clean at the start of DA6; documentation-only changes in this pass. Existing Playwright/Chrome tooling and static server, with live Wrestling API responses for fresh checks. Primary 412×915; representative 360×800 and 1920×1080. No new test infrastructure, exhaustive suite or profiling cycle.

| Area | Evidence and result |
| --- | --- |
| Cold/warm/direct entry and refresh | DA2/DA3/DA5 passing readiness and re-entry results reused, including hard refresh. Fresh DA6 direct entry at all three sizes, repeat Hall returns and primary refresh passed. |
| Artwork readiness / recovery | Reused DA2/DA3/DA5: `battleground-main.png` load/decode before reveal; cached readiness, normal preparation behind the boot mask, 10-second bounded failure, failure-only message/Retry, delayed loading and navigation cancellation passed. These failure cases were not rerun in DA6. |
| Portfolio arrival / landing Back | DA3/DA5 passing Portfolio arrival, cancellation, readiness and return evidence reused. Engine Back from the landing retains `/portfolio`; shared browser history contracts remain protected. |
| Hall entries and returns | Fresh DA6: Shows, People and Venues at 412×915; Shows at 360×800 with reduced motion; Venues at 1920×1080 with normal motion. Correct destination/background, one Shell history increment per entry, visible Engine Bar, cleared portal state and non-inert destination passed. Engine returns passed; primary Venues browser Back/Forward/Back passed. Child-detail and cross-Hall matrices were not repeated. |
| Atmosphere lifecycle | DA5 hidden-animation/media cleanup evidence reused. Fresh Hall arrivals had no running Daïion ember/glow/gust animations; landing returns completed. Approved visible atmosphere remains unchanged. |
| Statistics | DA5 sharing, independent cancellation, expiry, timeout, partial/unavailable/confirmed-zero checks reused. Fresh DA6 live Shows/People/Venues statistics returned HTTP 200; opening Planet Stats reused all three cached responses without new statistics requests. Observed live values: 19,279 photos, 49 shows, 379 matches, 306 people, 9 venues; this is an observation, not an aggregation audit. |
| Accessibility / responsive layout | DA3/DA5 keyboard, focus, reduced-motion and layout results reused. Fresh accessible H1 `Planet Daïion — The Wrestling Archive` and zero horizontal overflow at all three sizes; representative landing/Hall screenshots reviewed. Fresh reduced-motion journey at 360×800 passed. Broader child-page accessibility and physical safe areas are outside this signoff. |
| Runtime / services | No application page errors in fresh journeys. Observed statistics and archive API responses succeeded. Aborted `background-fire.mp4` requests coincided with navigation/media pause; no new failure state resulted. External-service failure handling relies on prior scoped DA5 fixtures, not a new live outage test. |

**Retained DA5 performance evidence — not rerun in DA6.** Controlled Chrome 159, 4× CPU throttling, local frontend and fixed statistics fixtures. Cells show p95 / largest frame interval in milliseconds, before → after DA5.

| Viewport | Settled landing | Portfolio → Daïion |
| --- | --- | --- |
| 360×800 | 66.9 / 133.5 → 50.1 / 66.7 | 100.2 / 383.7 → 50.1 / 300.4 |
| 412×915 | 66.8 / 83.4 → 50.1 / 50.1 | 83.4 / 367.0 → 50.1 / 300.2 |
| 1920×1080 | 50.2 / 83.4 → 50.1 / 66.8 | 67.0 / 367.0 → 50.1 / 283.8 |

DA5 reduced duplicate statistics calls from six to three and removed hidden rendering work without reducing the approved atmosphere. Residual arrival maxima of approximately 284–300ms remain above the owner-supplied DA1 234ms maximum; the exact DA1 environment was not reproduced. The [shared Shell performance backlog](#shared-shell-transition-qa-backlog), including cold formation, covered handoff and the previously reported physical-device landing nudge, remains open and is not waived by this recommendation.

**Accepted non-blocking deferrals:** Lore awaits owner-written content; Origins retains its current presentation with content updates later; Archive Progress is future work following Zhento's statistics model; the current approved atmosphere is retained. [Protected Decisions](V3_PROTECTED_DECISIONS.md#daiion-da2-da6) owns these decisions and the protected readiness/lifecycle assets.

**Not verified here:** physical Samsung S25 Ultra, iPhone/Safari, older phones and social-media webviews; full child-route accessibility/regression; final subjective motion and safe-area acceptance. Browser viewport emulation is not device evidence. Human signoff remains pending; no additional implementation, commit, push or deployment is authorized by this record.

### Shared Shell transition QA backlog

**OPEN — outside Portfolio page-level signoff.** Preserve approved effects while tracking these separate Shell/arrival limitations. No issue below is resolved or waived by PASS 109AF; no follow-up implementation, visual redesign or deployment is authorized here.

| Open limitation | Evidence / current boundary | Remaining verification / acceptance |
| --- | --- | --- |
| Cold portal formation | First-use GPU/compositor stalls remain; PASS 109AE cold desktop formation reached approximately 250ms while warm formation was approximately 16.8ms. Artwork predecoding did not eliminate the stall. No visually equivalent surgical correction validated; exact lower-level material/driver cause remains unresolved. | Track under shared Shell transitions. Preserve approved portal material, contours, crop and 580/560/380ms transport; profile physical hardware and additional GPU/browser combinations before a separately approved correction. |
| Daïion covered handoff | Ember-field compositor/raster activation burst: approximately 83–134ms frame gaps. PASS 109AD found no visually equivalent correction; approved ember density, distribution, movement, timing and atmospheric depth remain preserved. Separate from cold portal formation. | Remains open under shared Shell/world arrival. Any future optimization must demonstrate rendered visual equivalence as well as lower layer/raster workload. |
| Traverse preparation | Improved in PASS 109AC; some synchronous settlement cost remains after ENGAGE acceptance, before visible portal formation. Preparation improvement does not resolve GPU formation or ember activation. | Keep the remaining cost visible; measure separately from visible-transition stalls before any future hotfix. Preserve focus accessibility, readiness and existing departure/transport timing. |
| Physical-device and broader environment verification | Samsung S25 Ultra performance and safe-area behavior remain pending, including the previously observed physical-device landing nudge. Additional desktop GPU/browser verification is still required; viewport emulation and the tested desktop environment cannot establish device-wide acceptance. | Physical-device profiling and visual review remain necessary. Do not mark the landing nudge resolved from browser-only results or claim full end-to-end transition-performance approval. |

**Signoff boundary:** Portfolio page-level Experience Build is complete. Shared transition performance, pending physical-device verification, other destination experiences and full V3 release readiness remain incomplete/separately tracked.

## 9. Current Known Unresolved Decisions

- Calendar / Trajectory / Comms creative ownership.
- Engine Bar cold-entry / return-Home contract.
- Home terminology alignment.
- Wrestling identifier mapping, including person_id versus wrestling_person_id, requiring verification.

None is resolved here. They do not block unrelated development; raise them when the next task depends on a decision.

## 10. Near-Term Development Sequence

1. Use the operational AI/Codex workflow for normal Experience Build; keep optional upgrades separately scoped.
2. Resume the current Wrestling Experience Build surface; identify its exact next story beat and acceptance criteria before editing.
3. Complete and sign off Wrestling surfaces.
4. Build Music using proven V3 architecture and reusable workflow.
5. Expand remaining Portfolio worlds/modules.
6. Finish indexes/details/galleries/utilities as required.
7. Complete integrated QA and launch preparation.

Future stages are direction, not blanket implementation or deployment approval.

## 11. Current AI Development Workflow

### Operational now

The engineering workflow upgrade is **substantially complete for normal Experience Build use**; optional enhancements are not all complete.

- [AGENTS.md](../AGENTS.md) supplies inherited operating rules; the [short pass template](CODEX_PASS_TEMPLATE.md) supplies task-specific scope and acceptance criteria.
- [$v3-qa](../.agents/skills/v3-qa/SKILL.md) provides reusable QA selection/reporting. `npm run v3:qa` provides execution; modes and evidence limits are summarized in §8.
- [V3 Module Blueprint](V3_MODULE_BLUEPRINT.md), created in PASS 25, defines reusable gateways, indexes, details, media, Shell/Engine, data/recovery, responsive, and signoff contracts for Music and future Portfolio worlds. It preserves each world's independent creative identity.

- Render integration is available (PASS 28, 2026-09-10): read-only inspection may be used for V3 deployment/backend troubleshooting. Write/deploy operations require explicit Chris approval; see [AGENTS.md](../AGENTS.md).

| Project role | Responsibility |
| --- | --- |
| [v3_scout](../.codex/agents/v3-scout.toml) | Investigate the actual path and evidence; recommend minimum scope; no implementation. |
| [v3_builder](../.codex/agents/v3-builder.toml) | Designated, sole application-writing subagent; implement authorized changes and in-scope corrections. |
| [v3_qa](../.codex/agents/v3-qa.toml) | Independently verify with the Skill/harness/browser tools; ordinary QA artifacts allowed, no application/test/documentation repairs. |
| [v3_reviewer](../.codex/agents/v3-reviewer.toml) | Review the final diff and QA evidence; no writes. Technical review does not replace Chris's approval. |

The parent coordinates Scout → Builder → QA → Reviewer when appropriate, chooses proportional checks, and relays findings directly. For an in-scope defect, return it to Builder, then QA retests before review/handoff. Chris need not relay routine findings. Not every pass needs all four roles; no competing implementations or silent scope expansion.

- Creative/lore workflow is available via [$v3-lore](../.agents/skills/v3-lore/SKILL.md) and [v3_lore](../.codex/agents/v3-lore.toml) → [v3_story](../.codex/agents/v3-story.toml) → [v3_canon_reviewer](../.codex/agents/v3-canon-reviewer.toml), used proportionally. PASS 30 verified enabled repository-skill discovery and three read-only behavioral delegation exercises; automatic TOML activation and role-specific sandbox enforcement remain unverified. Chris approval precedes later authorized canon updates and Builder implementation; canon remains unchanged.

### Runtime and implementation evidence

PASS 18 created the four project role definitions. PASS 18B successfully ran all four named read-only delegation exercises; PASS 19–24 and the rail follow-up used the roles for real Wrestling diagnosis, implementation, independent QA, and final review. Recent examples include measured carousel opacity continuity, prepared-dossier geometry/visibility handoff, fade completion before cleanup, and rail breakpoint verification. Review verdicts retained **human visual review required** where applicable.

Runtime qualification: delegated task names and role-instruction use were verified. Automatic TOML configuration application, effective model/reasoning, role-specific sandbox enforcement, and interactive `/agent` switching were not established by PASS 18B. Successful role-guided delegation is not proof of those unavailable metadata or enforcement details.

Repository files verify the workflow's definitions and commands in PASS 26. Execution outcomes above come from completed pass reports in this task history; no browser/E2E or physical-device runs occurred in this documentation pass.

### Remaining upgrade items

- Reusable visual baseline/reference workflow remains pending; individual screenshots/frame comparisons are not that complete system.
- Stale-test modernization remains incremental and scoped.
- Optional hooks, worktree, and security workflow enhancements remain future work.

These are recorded follow-ups, not permission to design or implement them in this pass.

## 12. Update Policy

Update this record when a route is promoted, a page signed off, a protected experience added, a module completed, a major QA milestone achieved, the phase changed, or significant implementation status changed. Do not update for every tiny CSS adjustment.

Refresh the review date and identify the source or verification evidence; keep approval, implementation, runtime evidence, pending QA, and future work separate. Reconcile older status/history documents in later targeted passes, not through assumed completion.
