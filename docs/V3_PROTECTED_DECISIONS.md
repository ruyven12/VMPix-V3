# V3 Protected Decisions Index

## Authority and use

Status: **CURRENT / SPECIALIZED — index of existing decisions**. Portfolio record updated 2026-10-11, PASS 109AF, from explicit page-level approval; historical Wrestling migration remains PASS 9 (2026-09-10). The DA2–DA6 Daïion protection record was added 2026-12-11 from explicit task instructions; final human signoff remains pending. This index records supplied approvals; it does not create them or supersede [Project Rules](PROJECT_RULES.md) (engineering law), [Experience Build Rules](V3_EXPERIENCE_BUILD_RULES.md) (process), or [World Bible](design/world-bible.md) (creative canon). Read the cited section before changing an indexed item. Report conflicts; do not resolve them by inference.

Creative lock, source implementation, runtime/browser verification, physical-device QA, and human creative signoff are separate. See [Current State](CURRENT_STATE.md) for implementation and outstanding QA. PASS 109AF records the explicit Portfolio page-level signoff below; it performs no new browser tests or device checks and does not approve other experiences.

**AI behavior:** protected does not mean frozen against scoped bug fixes, accessibility, compatibility, or performance improvements, or explicitly approved enhancements. These must preserve the approved behavior. AI may not incidentally redesign, restructure, rename, retime, replace, reinterpret, or refactor it away during unrelated work. Existing task authorization counts; this index adds no separate approval gate. Detailed source restrictions still apply.

Each row supplies the item/status, scope/protection, allowed changes/approval boundary, and canonical reference/QA note. There are **14 general decisions across five protection categories and 10 migrated Wrestling records**, with later scoped Portfolio and Daïion records below and a separate UNRESOLVED category.

## LOCKED EXPERIENCE

| Decision / status | Scope / what is protected | Allowed changes / explicit approval required | Canonical source / QA note |
| --- | --- | --- | --- |
| **1. Home Story v1.0 — APPROVED / LOCKED** | Home story: Void → Transmission → Archive Discovery → Archive Awakening → Worlds Online → Core Online → ENGAGE. | Scoped Home QA Fix or approved Home Enhancement; explicit approval for story chapters, restructuring, or timing/design changes. | [Experience Build Rules](V3_EXPERIENCE_BUILD_RULES.md), “Protected Asset – Home Story Sequence”; [World Bible](design/world-bible.md), “Current Build Status.” Final mobile validation remains pending despite creative lock. |
| **2. Interactive Portfolio — LOCKED / COMPLETE — PAGE-LEVEL SIGNOFF** | Shell-owned `/portfolio` galaxy, destination selection, branding/introduction, identification HUDs, Archive Briefings, central ENGAGE and persistent Engine presentation. Selection remains separate from traversal. | Scoped repairs preserving the approved result; explicit approval before visual redesign, structural replacement or changes to protected animation decisions. No incidental retiming. | [Portfolio Experience Build record](#portfolio-experience-build) is the current approved presentation/timing record (PASS 109AF), superseding older Portfolio launcher/future-transport wording for this scope. [World Bible](design/world-bible.md) remains creative canon. Page-level approval is not full transition-performance or physical-device acceptance. |

## PROTECTED SYSTEM

| Decision / status | Scope / what is protected | Allowed changes / explicit approval required | Canonical source / QA note |
| --- | --- | --- | --- |
| **3. Universal Shell — established ownership** | Routing, layout, navigation, transitions, viewport, overlays, and global state belong to Shell. | Scoped fixes/extensions within ownership; approval for architecture changes or replacement of shared systems. | [Project Rules](PROJECT_RULES.md), §5; [AGENTS.md](../AGENTS.md), “Human approval.” Verify affected shared surfaces. |
| **4. Engine Bar — protected Shell lifecycle ownership** | Persistent archive-experience role; Home is the only normal route without the persistent bar by default. Modules may update context/content, never create, destroy, replace, or own lifecycle. | Context updates and scoped repairs preserving ownership/persistence; lifecycle redesign requires approval. | [Project Rules](PROJECT_RULES.md), §6 and “Open documentation questions.” Cold-entry/return-Home contract remains unresolved; direct-mount code presence does not settle it. |
| **5. Independent modules — established boundary** | Modules own local content/state, drilldowns, and data rendering/states; no competing routers, Shell systems, or disconnected mini-apps. | Local fixes/extensions within Shell contract; approval for changed architectural responsibility. | [Project Rules](PROJECT_RULES.md), §7 and “Current principles supplement”; [AGENTS.md](../AGENTS.md), “Human approval.” Current Wrestling Shell mutations are a review item, not an approved exception. |
| **6. Mobile-first and stability — established project decision** | Samsung S25 Ultra is primary; mobile defines experience, desktop enhances. Preserve safe areas, webviews, reduced motion, performance, and stable navigation. | Compatibility/accessibility/performance improvements preserving experience; explicit approval for protected design changes, not a waiver of engineering safeguards. | [Project Rules](PROJECT_RULES.md), §§3–4, 14, 17; [Experience Build Rules](V3_EXPERIENCE_BUILD_RULES.md), §§9–10, 15. Current QA targets/results belong in [Current State](CURRENT_STATE.md); emulation is not physical QA. |

## PROTECTED CREATIVE DECISION

| Decision / status | Scope / what is protected | Allowed changes / explicit approval required | Canonical source / QA note |
| --- | --- | --- | --- |
| **7. World identity, compass and colors — documented creative canon** | Locked Living Worlds retain identity and approved bearings. Portfolio world-color system is protected; mappings remain in the source rather than copied here. | Content expressing existing identity; approval for renaming, remapping, recoloring, or reinterpretation. | [World Bible](design/world-bible.md), “Global World System,” “World Rules,” “Star Behavior,” “World Theme Colors,” and Portfolio protected assets. Planned Meta Worlds are not promoted to locked experiences; their ownership conflict remains open. |
| **8. Wrestling / The Battleground — LOCKED identity** | NE/red world: ancient Hall of Legacy, honorable competition, respect, and “Every battle leaves a legacy.” Preserve its world concept and expansion philosophy. | Natural additions within the world; explicit approval for identity redesign or replacement. | [World Bible](design/world-bible.md), “World: The Battleground.” The idea bucket alone does not approve a UI. Explicit historical Daïion and Hall production approvals are now recorded in W1–W10 below; implementation alone still does not establish approval. |
| **9. Story-first animation — established process decision** | Story → Timing → Motion → Effects → Technical implementation; one story beat / meaningful creative change per pass unless explicitly approved otherwise. Subjective cinematic acceptance remains human. | Scoped iteration following this order; approval for broader creative passes or changed established beats. | [Project Rules](PROJECT_RULES.md), §§15–16 and supplement; [Experience Build Rules](V3_EXPERIENCE_BUILD_RULES.md), authority and §18. Technical verification does not replace Chris's visual/device judgment. |

## PROTECTED IMPLEMENTATION

| Decision / status | Scope / what is protected | Allowed changes / explicit approval required | Canonical source / QA note |
| --- | --- | --- | --- |
| **10. Home and Portfolio protected assets — documented approval** | Home timing sections, Core ignition/sizing, ENGAGE composition, status placement, red kinetic border, hidden Portfolio activation and Home bar state. Current Portfolio assets are recorded once in the Portfolio record below. | Repairs preserving assets under the owning lock; explicit approval for redesign, replacement or changes to protected timing/behavior. | [Experience Build Rules](V3_EXPERIENCE_BUILD_RULES.md), Home protected asset list; [Portfolio Experience Build record](#portfolio-experience-build); [World Bible](design/world-bible.md), Portfolio creative context. Mixed future/current subsections do not authorize rebuilding approved assets or claim every future detail is implemented. |
| **11. Approved prototypes/effects — protection upon documented approval** | Preserve the timing, staging, density, identity, and interaction that made a prototype/effect approved. This rule is not a blanket approval of all existing code. | Scoped fixes/extensions preserving the approved result; explicit task coverage for protected-surface changes and approval for redesign/replacement. | [Experience Build Rules](V3_EXPERIENCE_BUILD_RULES.md), §§13–14, 17. Check affected approved effects after shared changes; missing individual signoff records belong below. |

## ACCEPTED DATA / ROUTE RULE

| Decision / status | Scope / what is protected | Allowed changes / explicit approval required | Canonical source / QA note |
| --- | --- | --- | --- |
| **12. Stable public routes — established contract rule** | Predictable Shell routes, deep links, history/back, and recoverable drilldowns. Exact current Wrestling paths/compatibility inputs remain in the manifest. | Contract-preserving fixes; explicit approval to change public route contracts. Source-observed routes are not visual signoff. | [Project Rules](PROJECT_RULES.md), §18; [AGENTS.md](../AGENTS.md), “Human approval”; [Route Manifest](V3_ROUTE_MANIFEST.md), canonical Wrestling routes. Runtime acceptance remains separate. |
| **13. Backend authority and relationships — established convention** | PostgreSQL/VMPix-Data owns backend truth; frontend owns experience. Preserve stable IDs and relationship-first data integrity. | Compatible adapters/failure-state fixes within scope; approval for material architecture/data-contract changes. Do not choose an unresolved identifier mapping. | [Project Rules](PROJECT_RULES.md), supplement and §9; [AGENTS.md](../AGENTS.md), approval/scope. [Current State](CURRENT_STATE.md) separates source bindings from remote success; no schema duplication here. |
| **14. Non-destructive editing/import safeguards — current constraints on future admin work** | Preserve manual DB edits by default, surface import conflicts, require approval before overwrite; no destructive edits, prefer soft delete, retain authentication/diagnostics/audit safeguards. | Safeguard-preserving work only within approved scope; explicit admin approval for replacing manually edited values. No editing system authorized by this index. | [Admin Editing Roadmap](V3_ADMIN_EDITING_ROADMAP.md), “Authority and phase,” “Non-Negotiable Safety Rules,” and “Import Conflict Rules.” Safeguards are required constraints, not evidence of deployed implementation. |

## Portfolio Experience Build

### Approval and ownership

**Route:** `/portfolio`. **Module ownership:** Shared V3 Shell. **Experience Build status: COMPLETE — PAGE-LEVEL SIGNOFF.** This is the first completed V3 Experience Build page, explicitly approved in **PASS 109AF (2026-10-11)** following QA and corrections through PASS 109AE.

This approval covers the Portfolio page's approved design, functionality and settled performance. It does **not** establish full end-to-end transition performance approval, completion of Music/Wrestling destination experiences, physical-device acceptance or full V3 release readiness. [Current State](CURRENT_STATE.md#portfolio-page-level-signoff) owns the QA evidence; its [open shared Shell backlog](CURRENT_STATE.md#shared-shell-transition-qa-backlog) remains separate from this page-level signoff.

Portfolio presentation, shared portal transport and shared world arrival/landing remain Shell-owned. Modules retain their own destination experiences and local journeys under the existing ownership rules above. Approved visual effects require explicit approval before redesign. Mobile-first behavior remains mandatory; desktop enhances the same experience.

### Protected presentation

- Approved galaxy artwork/crop and compass arrangement; preserve all eight star coordinates, touch targets, world colors, core shimmer, diffraction rays and existing selection response. Continuous expanding star circles are removed. The [Route Manifest](V3_ROUTE_MANIFEST.md#portfolio-destination-mapping) is the single destination/name/classification/traversal inventory.
- Authentic transparent logo: `assets/branding/voodoo-media-logo-transparent.png`. Preserve artwork, aspect ratio, approved displayed size/opacity, centered positioning and `object-fit: contain`; no recoloring, cropping, filters or replacement asset. Unified `V  3.0.01` designation uses the existing Shell build value (`[data-archive-build]`), rather than another hardcoded version. Preserve its spacing, baseline, larger major-version digit and silver angular rails with a center opening.
- Branding and informational **Choose Your Destination** prompt follow Portfolio readiness. Stars remain usable throughout. Branding restores after deselection/Back without replaying the full intro on ordinary deselection; it stays hidden during traversal and outside Portfolio. Destination labels remain readable during settled selection and clear for transport.
- Central angular **ENGAGE** preserves its approved position, dimensions, native button semantics and visible keyboard focus. It is the sole user-facing traversal control. Only Zhento and Daïion enable after existing charging readiness, using violet/crimson illumination respectively and one angular outward wave. The other six selections retain their information/unavailable behavior with ENGAGE disabled. The right emitter is not interactive; retain its static illumination, charging/feed geometry and transport anchors. The left emitter is unchanged.
- Upper Zhento/Daïion Planet Identification HUDs retain the three-column orbital / centered Planet and world name / centered metadata arrangement, exact authored capitalization, world palettes, angular frame, background opacity approximately 0.504, 14px grid, dividers, registration marks and static glow. Preserve orbital geometry and living effects. Daïion's classification wraps within its metadata column without changing other columns. Approved reference sizes remain 340×128px at 360×800, 392×128px at 412×915 and 472×135px at 1920×1080.
- Lower Archive Briefings retain **Archive Briefing**, **Signal Acquired**, approved descriptions, centered readable text and matching world-colored holographic presentation. No redundant world footer or resolved decoding row; no additional continuous lower-panel animation.
- Persistent Engine Bar retains the centered cutout, rails, controls and stable geometry. Portfolio's center readout remains **Current View** / **Interactive Portfolio** with its established styling regardless of selected destination.
- Preserve approved portrait, landscape and desktop responsiveness: safe-area handling, mobile edge-label fit, landscape HUD/ENGAGE clearance, visible Cosmos, readable briefing content and controlled internal scrolling where necessary. No hidden content, unintended page scrolling or horizontal overflow. Reduced motion retains complete static presentation and normal accessible interaction.

### Protected animation decisions

| Surface | Approved sequence / timing | Lifecycle protection |
| --- | --- | --- |
| Branding | 1100ms coordinated electronic reveal: rails → logo → version → settled header. Selection fade: 180ms. | Start at Portfolio readiness; cancel pending reveal on selection; smooth ordinary restoration without full intro replay. |
| Destination introduction | After branding completes: 450ms electronic reveal, 1000ms readable hold, 400ms digital vaporization using 56 pixel fragments distributed across text/frame. | Immediate cancellation on any star selection, skipping vaporization; no delayed reappearance or lingering fragments. Once per valid arrival; never an interaction gate. |
| Upper identification HUDs | 600ms CRT ignition, coordinated orbital scan and identity resolution; settled living orbital, grid and waveform effects. | Start living effects only after ignition; stop/reset on departure, deselection, switching, cancellation and route change. No competing clocks. |
| Archive Briefings | 560ms electronic reveal after upper identification completes. | Existing selection generation/cancellation; settled lower panel has no continuous animation. |
| Accepted ENGAGE / HUD departure | Upper and lower HUDs reverse together over 800ms through the existing single Shell departure gate. | Stop ENGAGE idle energy on acceptance; clear ENGAGE and both HUDs before visible portal formation. Preserve readiness checks, single activation and generation-scoped cleanup. |
| ENGAGE ready energy | Existing world-colored breathing illumination and one angular expanding wave. | Active only for ready Zhento/Daïion; no idle wave for charging, hidden or unavailable states; static illuminated readiness with reduced motion. |
| Star effects | Core shimmer, diffraction rays and existing selected-state/one-time selection response retained; no continuous expanding circles. | Preserve hit areas and selection/decoding behavior; do not change shared portal/emitter effects through star styling. |
| Shared portal transport | Existing 580 / 560 / 380ms transport, artwork compensation and world-specific contour correction. | Preserve route/history semantics, landing readiness, cancellation and Back/re-entry. Open performance limits are recorded in Current State, not waived by page signoff. |

Reduced motion resolves branding/HUDs immediately, displays the complete prompt briefly without fragments, disables continuous outward/idle motion and preserves selection, readiness and keyboard interaction. These are approved behaviors; PASS 109AF is documentation-only and does not rerun their verification.

<a id="daiion-da2-da6"></a>

## Daïion Landing — DA2–DA6 Protection Record

**Source:** Chris's explicit DA2 artwork-readiness, DA3 accessibility/readiness, DA5 performance and DA6 final-verification instructions. These authorize preservation and scoped improvements; they do not constitute new owner page-level signoff. DA6 is verification/documentation only. [Current State — DA6](CURRENT_STATE.md#daiion-da6) records the technical GO recommendation, evidence, performance limits and pending human/device acceptance.

| Protected decision / asset | Preservation boundary |
| --- | --- |
| Shell-owned `/wrestling` | Preserve Universal Shell ownership, existing Engine Bar, browser history and landing Engine Back to `/portfolio`. No competing lifecycle or routing implementation. |
| DA2 artwork readiness | `battleground-main.png` must load and decode before cinematic reveal. Preserve cached readiness, bounded 10-second failure recovery, Retry, cancellation and duplicate-initialization safeguards. |
| DA3 readiness presentation / identity | Normal preparation stays concealed behind the boot mask, without the temporary loading panel. Recovery UI appears only on failure. Preserve the accessible heading/region identity `Planet Daïion — The Wrestling Archive`, keyboard/focus behavior and reduced motion. |
| Approved visible atmosphere / arrival | Preserve current ember density, heat shimmer, magma illumination, background, planet title/subtitle and arrival timing. Hidden-only rendering optimizations must not reduce visible quality or rebuild historical effect counts. |
| Portal and navigation continuity | Preserve approved hub-to-Hall and cross-Hall portals, destination artwork/readiness, Engine choreography, Back wipe, cancellation, cleanup and same-Hall behavior. DA6 immediate Hall journeys do not reopen their design or approve a new transition engine. |
| DA5 shared statistics | Landing initialization and Planet Stats share cached valid responses and in-flight requests. Current bounds: 60-second memory cache and 8-second timeout. Preserve independent consumer cancellation, request abort when no consumers remain, and distinct unavailable/error/confirmed-zero states. |
| DA5 rendering safeguards | Preserve paused hidden atmosphere/Home effects and correctly timed fire-video suspension/resumption, removed hidden decode timers and skipped unchanged telemetry writes. Do not extend arrival timing to conceal performance problems. |

### Accepted non-blocking deferrals — DA6

- **Lore:** owner-written content forthcoming; no replacement copy invented by this signoff.
- **Origins:** retain the existing presentation; content updates later.
- **Archive Progress:** future implementation following Zhento's statistics model; not implemented or newly authorized by this record.
- **Atmosphere:** retain the current approved appearance; optional redesign is not a release prerequisite.

These deferrals are not release blockers. They do not waive the separate [shared Shell performance/device backlog](CURRENT_STATE.md#shared-shell-transition-qa-backlog). Historical W1–W10 below remain approval history, not instructions to reconstruct older density/count values. Final cinematic acceptance belongs to Chris.

## Historical Wrestling Signoffs — PASS 9 Migration

### Evidence and acceptance boundary

Source for W1–W10: **Chris's supplied “VMPix-V3 — PASS 9: Migrate Historical Wrestling Signoffs,” Historical Wrestling Decisions To Migrate, items 1–10**, migrated 2026-09-10. These are explicitly supplied prior-development/signoff decisions, not approvals inferred from code. Original approval dates/build identifiers were not supplied; the migration date does not stand in for them. This section is their durable repository record; World Bible lore is unchanged.

For **every row**, historical creative/structural approval is recorded; current runtime/browser verification and physical-device QA remain unverified by this migration. Historical approval does not establish current 412×915, 1920×1080, iPhone, or webview success. Reduced-motion safety is part of the accepted behavior where specified, not a newly passed test. Scoped repairs preserving the approved result remain allowed; explicit optimization/enhancement passes may revise implementation without incidental redesign.

| Record / protection status | Scope / approved behavior | Allowed changes / approval boundary | Evidence / QA |
| --- | --- | --- | --- |
| **W1. Daïion gateway — PROTECTED CREATIVE / EXPERIENCE DECISION** | `/wrestling` is the Daïion Wrestling gateway: primary `PLANET // DAÏION`; archive identity Wrestling Archive / The Battleground. `Enter the Halls` leads to Hall of Crusades / Shows. Destination-selection back navigation returns predictably without stale selection. Daïion remains the Wrestling world; Hall of Crusades, Hall of Champions, and Fields of Conflict are destinations within it. | Preserve identity and navigation result in scoped fixes; explicit approval for identity/experience restructuring. No lore rewritten here. | PASS 9 historical item 1; current runtime/device acceptance remains unverified. |
| **W2. Daïion atmosphere — PROTECTED IMPLEMENTATION / CREATIVE TREATMENT** | Ember field, flare/surge variation, heat shimmer, dust/gust atmosphere; intentionally strong mobile/desktop visibility and reduced-motion-safe behavior. Accepted implementation reached **78 ember pockets / 312 nodes**, **four dust-gust instances**, and full-strength ember visibility. | Protect atmospheric character and accepted implementation against incidental redesign; explicitly approved optimization/enhancement remains possible. Counts describe historical acceptance, not a fresh code measurement. | PASS 9 historical item 2; current runtime/device acceptance remains unverified. |
| **W3. Wrestling Engine energy — PROTECTED IMPLEMENTATION / CREATIVE TREATMENT** | Daïion/Hall fractured + pulse hybrid energy, animated pulse streams/nodes, and title exclusion region protecting Engine text. Wrestling presentation remains Shell-owned. | Scoped fixes preserving treatment/text legibility; explicit approval for replacement/redesign. Modules may not replace or independently own Engine Bar. | PASS 9 historical item 3; current runtime/device acceptance remains unverified; no lifecycle question resolved. |
| **W4. Daïion → Hall of Crusades continuity — PROTECTED EXPERIENCE RESULT** | No visible edge blink or intermediate background flash; Hall arrival visually continues from Daïion with Shell/Engine continuity intact. | Protect the no-flicker/no-blink result, not a particular internal coding technique. Scoped corrective implementation is allowed; changing the approved continuity requires approval. | PASS 9 historical item 4; current runtime/device acceptance remains unverified. |
| **W5. Hall of Crusades — PROTECTED EXPERIENCE / PRODUCTION STRUCTURE** | Approved variant promoted to canonical `/wrestling/shows`. Hall identity, Campaign Archive, Archive Crystal Year / Banner / Field / Search filters, newest → oldest progression, clamped carousel endpoints rather than wrap, centered active campaign where practical, and continuing Wrestling Engine Bar. | Scoped repairs/polish preserving structure; explicit approval for structural or interaction redesign. | PASS 9 historical item 5; current runtime/device acceptance remains unverified. |
| **W6. Hall Engine title morph — PROTECTED IMPLEMENTATION / IDENTITY WORDING** | Alternates primary `Daiion - Hall of Crusades` and alternate `(Wrestling Show Archive)` instead of the old `Current View` presentation. | Preserve behavior and exact identity wording; explicit revision required to replace either. Scoped repairs remain allowed. | PASS 9 historical item 6; current runtime/device acceptance remains unverified. |
| **W7. Hall of Crusades atmosphere — PROTECTED IMPLEMENTATION / CREATIVE TREATMENT** | Asymmetric brazier/firelight breathing, broad environmental haze rather than circular fog blobs, rising cinders/ash, warm/charred variation, human-visible strength balanced with usability, mobile/reduced-motion safety. | Protect atmospheric language and approved balance; individual CSS values are not frozen against explicit future polish. No unrelated redesign. | PASS 9 historical item 7; current runtime/device acceptance remains unverified. |
| **W8. Hall of Champions — PROTECTED EXPERIENCE / PRODUCTION STRUCTURE** | Promoted canonical `/wrestling/people`: pedestal, crystal, hologram plane, SEARCH / A-Z / CATEGORY / TEAM selection, lower selector/pedestal, crystal-driven expansion anchored to the crystal line. Expanded desktop presentation may use the broad viewport rather than an old narrow cap. | Scoped repairs/extensions preserving structure; explicit approval for redesign. Old `people2`/prototype naming is not current authority. | PASS 9 historical item 8; current runtime/device acceptance remains unverified. |
| **W9. Fields of Conflict — PROTECTED PRODUCTION STRUCTURE** | Promoted canonical `/wrestling/venues`: planetary/globe selection, coordinate-lock presentation, selectable markers, one active venue lock, venue dossier drilldown at `/wrestling/venues/:venueSlug`. | Preserve production structure; scoped completion may replace temporary coordinates/data. Those limitations are unfinished and **not protected**; this is not a final creative lock of every detail. | PASS 9 historical item 9; current runtime/device acceptance remains unverified. |
| **W10. Venue dossier — PROTECTED INFORMATION ARCHITECTURE** | Static venue information precedes the carousel journey: **1. Venue Location → 2. About the Venue → 3. Events Held / Timeline → 4. Championship History → 5. Notable Moments → 6. Exterior Gallery → 7. Highlights → 8. Contributors**. | Protect organization, not unfinished data or `COMING SOON` text. Scoped content completion/fixes allowed; restructuring requires approval. | PASS 9 historical item 10; current runtime/device acceptance remains unverified. |

### Explicit exclusions

No protection is assigned by implementation presence to person dossier prototype behavior, match dossier/gallery failure handling, `Side Pending`, match unavailable states, or lightbox visual signoff. Temporary Fields coordinates, unfinished venue content, obsolete route/function/class names, and QA assertions targeting replaced UI are not protected final decisions. Existing implementation/QA limitations in [Current State](CURRENT_STATE.md) remain in force.

## Protection Records Still Needing Migration

**Approval evidence still insufficient; no new protection assigned:**

- Person dossier prototype behavior and show/Campaign dossier behaviors beyond the expressly migrated Hall structure: production approval needs separate evidence.
- Match dossier/gallery and lightbox visual/interaction signoffs: current implementation or runtime state does not supply creative approval; failure/unavailable behavior and `Side Pending` remain unfinished, not presumed approved.
- Any additional dossier behavior or promoted prototype outside W1–W10: migrate only the specifically evidenced approved scope. Venue information architecture is now recorded in W10; this does not approve every animation, detail, or placeholder.

The Daïion, Hall, Fields production structures and venue organization supplied in PASS 9 have been removed from the unsubstantiated migration list. No code inspection or historical conversation retrieval was needed: this migration uses the user's explicit historical evidence. Missing current QA is an evidence gap separate from historical creative approval; absence of protection evidence does not authorize incidental redesign.

## Unresolved Decisions

Status for every row: **UNRESOLVED — not a protected final decision; protected from autonomous resolution.** Allowed work is evidence gathering or unrelated scoped work; explicit human decision is required to settle the question. No QA/signoff here resolves it.

| Item / scope | What must remain open / explicit decision needed | Canonical reference |
| --- | --- | --- |
| Calendar / Trajectory / Comms | Calendar ownership differs between Global World System and Meta Worlds; do not choose an owner or alter canon/routes. | [World Bible](design/world-bible.md), reconciliation notes; [Current State](CURRENT_STATE.md), §9. |
| Engine cold entry / return Home | Establish the lifecycle contract without inferring approval from current entered-state code or overriding protected persistence. | [Project Rules](PROJECT_RULES.md), open questions; [Current State](CURRENT_STATE.md), §§5, 9. |
| Home terminology | Align START/lightning shorthand with protected Home Story/ENGAGE without inventing a new sequence. | [Project Rules](PROJECT_RULES.md), open questions; [Experience Build Rules](V3_EXPERIENCE_BUILD_RULES.md), Home Story. |
| Wrestling identifier mapping | Resolve consistency, including `person_id` versus `wrestling_person_id`; current route normalization does not settle data identity. | [Current State](CURRENT_STATE.md), §9; [Route Manifest](V3_ROUTE_MANIFEST.md), compatibility notes. |

Update this index only from a cited existing decision or explicit new approval. Keep detailed rules and schemas in their owning references. The approved Portfolio presentation/motion record lives above; its route inventory lives in the Route Manifest and its QA/open Shell backlog in Current State.
