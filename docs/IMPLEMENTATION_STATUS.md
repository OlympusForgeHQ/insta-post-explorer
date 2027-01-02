# Implementation Status

## Restaurant names and DeepSeek Flash 1214 — 2 January 2027

Local validation only. Policy `provider-context-v17` checks restaurant names
against independent caption and sign evidence, and recognises the French
state name Floride. OpenRouter text and vision now target Flash 1214.
See [checks and rollout](changes/2027-01-02-places-flash-1214.md).

## Hyphenated provider names — 23 November 2026

Policy `provider-context-v16` lets a hyphen in a provider name match a space in
the source (`Europa-Park` / `Europa Park`); every word must still be identical.
Web/API only. See [diagnosis and verification](changes/2026-11-23-places-hyphenated-names.md).

## Hermes session retention — 17 November 2026

The Places Hermes gateway crash-looped from 14 to 17 November: its startup
scan of 18,048 never-ended API sessions outlived its loop watchdog, so every
classification and Places inference failed. Sessions were purged, the gateway
restarted and the failed jobs requeued. A pre-start retention step now deletes
sessions idle for two days. Worker host only; no web, migration or schema
change. See [incident and verification](changes/2026-11-17-hermes-session-retention.md).

## Japanese block addresses located by a hint — 14 November 2026

Policy `provider-context-v15` locates a Japanese venue whose literal block
number and postcode the geographic provider cannot retrieve from text. The
Google hints already obtained for the candidate select which of the provider's
own unnamed buildings to read; one is accepted only on the same postcode and
block number, as an approximate 100 m zone named by the source. Nothing from
Google is stored. Web/API only; no migration or consumer change. See
[diagnosis and verification](changes/2026-11-14-places-hinted-block-address.md).

## Sights named without an address — 14 November 2026

Policy `provider-context-v14` resolves a named travel sight when the provider
also returns homonymous services, several records of the same large site, or
the sight under a qualified name (`Walibi Belgium`, `Citadel of Dinant`). Only
`voyage` candidates with a name and no address are concerned; qualified
matches are at most probable and zero-confidence records still need the
independent POI lookup. Web/API only; no migration or consumer change. See
[diagnosis and verification](changes/2026-11-14-places-named-sights.md).

## Busy inference slot defers classification — 14 November 2026

Classification, translation and Places share one inference slot. A busy slot
no longer spends one of a classification job's three attempts: the job is
deferred for two minutes, within 24 hours of its first start, as caption
translation already does. Other failures are unchanged. Web/API only; no
migration or consumer change. See
[diagnosis and verification](changes/2026-11-14-classification-busy-deferral.md).

## Source names for shops and sights — 13 November 2026

A place verified by its street address on an anonymous provider building now
keeps its source name in every category, not only restaurants, cafés and
pastry shops. Outside those categories the name must be written in the source
and be more than a city or the address itself. Occupant conflicts, legacy
proof and manual protections are unchanged. Web/API only; no migration or
policy change. Existing address-named places need a separate reviewed batch;
receipts are private under `.tmp/source-labels-20261113/`. See
[diagnosis and verification](changes/2026-11-13-places-source-labels-all-categories.md).

## Venues located by their host site — 12 November 2026

Policy `provider-context-v13` attaches a venue to the named site hosting it (an
attraction in a theme park, a stall in a market) when the post gives that host
instead of a street address. The host must be one provider-verified entity with
that exact name, in the source city, with bounds. The venue is the provider's
own same-named entity inside those bounds when it exists, otherwise an
approximate zone covering the host. Web/API only; host lookups never spend
Google or web-research requests. See
[requirements and verification](changes/2026-11-12-places-host-venue.md).

## Retry invalid classification results — 12 November 2026

A worker audit found seven classification jobs that failed permanently on their
first invalid model reply. `INVALID_RESULT` is now retried within the existing
three-attempt limit and backoff, as the Places worker already does. Web/API only;
no migration or consumer change. Existing failed jobs are not requeued. See
[finding and verification](changes/2026-11-12-classification-invalid-result-retry.md).

## Places street-number parsing — 12 November 2026

Policy `provider-context-v12` reads French repetition suffixes (`11 bis`) as part
of the house number, accepts a number separated from its street by a comma, and
ignores a postcode glued to the street only when it equals the provider's own.
Two Paris cafés from the 12 November sync had fallen back to a city-wide zone
for these reasons. Different numbers, suffixes and postcodes still fail.

Web/API change only; no migration, dependency, consumer or schedule change. See
[diagnosis and verification](changes/2026-11-12-places-street-number-parsing.md).
This entry alone does not assert deployment or recovery of the two saved
places; receipts are on the pull requests and under
`.tmp/places-street-number-20261112/`.

## Evidence-aware Places analysis — 27 October 2026

Policy `provider-context-v11` binds literal city variants only through a verified
administrative entity and preserves already grounded, more precise context.
Complementary address lookup can expand a bounded, verified Italian street name;
conflicting streets, house numbers, units and countries remain unverified.

The Places consumer rejects duplicate JSON keys and invalid evidence references
within its existing repair budget. Ambiguous OCR triggers a bounded review of
neighboring images during fusion, distinguishing product branding from separately
recommended venues. Server completion validates references before resolution.
Historical source payloads remain readable and immutable.

Deploy the compatible web/API and only the idle Places consumer. Preserve the
model, classification consumer, Hermes profile, sync schedule and manual state.
No migration, dependency or global reanalysis. See
[requirements and verification](changes/2026-10-27-places-evidence-context.md).
Private receipts under `.tmp/treviso-fix-20261027/` establish release and the
single reviewed post's recovery; this entry alone does not assert activation.

## Progressive geographic context — 26 October 2026

Policy `provider-context-v10` recognizes bounded Belgian street abbreviations,
bilingual municipality labels and the directional relationship between Brussels
and its communes. Literal guide context can ground a venue's city; conflicting
branches, explicit municipalities, postal codes and house numbers stay distinct.
A fallback uses the smallest independently verified building, street, district or
city area. Place details describe that precision in plain language; selection and
the existing Zones control retain their map behavior.

Provider address observations remain available when nearby business observations
cannot corroborate the source address. Worker preparation receives the context
rules through the existing API. Only the web/API needs deployment; no migration,
new provider, consumer restart or global historical backfill is introduced.
See [scope and evidence](changes/2026-10-26-geographic-mentions.md). Private release
and scoped recovery receipts under `.tmp/geographic-mentions-20261026/` determine
actual production activation and data results.

## Places completion ownership — 26 October 2026

Long completion retries share one durable computation per lease and payload.
Provider admission is fenced to that computation; terminal or stale work cannot
reserve new Google/web requests or continue Geoapify/candidate work. Caught
failures release only their own marker; crashes use existing lease reclaim.
Manual decisions, historical recovery budgets and receipts remain protected.
Web/API deployment only, without a migration or consumer restart. See
[design, risks and evidence](changes/2026-10-26-places-completion-ownership.md).
Private release receipts determine actual production activation.

## Bounded video frame admission — 26 October 2026

Hermes accepts at most ten images in one API admission. Classification and Places
OCR batch larger frame sets, retaining all extracted frames, media IDs, timestamps
and the complete transcript for synthesis. Inputs within the limit retain the
direct classification path. Failed batches never publish partial evidence. HTTP
errors log only bounded, allowlisted diagnostics, without private source content.

Only the two consumer releases need switching; keep the model, Hermes profile,
ASR environment, web application and sync schedule unchanged. See
[requirements and verification](changes/2026-10-26-video-frame-admission.md).
Private receipts under `.tmp/video-http400-20261026/` determine deployment and
scoped recovery completion; this entry alone does not assert either is complete.

## DeepSeek Flash 1017 — 25 October 2026

Places, classification, translation and complementary address research select
`deepseek/deepseek-v4.1-flash-1017`. The internal alias stays `insta-places`; old
result identifiers remain readable while new producers emit accurate provenance.
There is no dependency, schema, ASR or sync scheduling change.
See [validation and rollout](changes/2026-10-25-deepseek-flash-1017.md). Private
runtime receipts under `.tmp/models-20261025/` determine deployment completion.

## Legacy identities and Japanese destinations — 23 October 2026

Policy v9 adds narrowly proved legacy address labeling, duplicate landmark reuse,
verified Tokyo ward containment and complementary research for named travel venues. Manual
decisions, conflicting occupants and unresolved provider identities remain
protected. There is no new dependency, schema or consumer process.

See [acceptance criteria and validation](changes/2026-10-23-places-identity-and-japan.md).
Private release and four-mention recovery receipts live in
`.tmp/places-fix-20261023/`; actual deployment is not asserted by this entry.

## Complementary place address research — 20 October 2026

The optional server resolver now verifies independently researched addresses
before retaining a broad geographic approximation. Policy v8 keeps web address
proof separate from provider building identity and source post evidence. Durable
request caps, bounded response/deadline handling and manual-history protections
use existing services and tables. No dependency, migration or consumer change.

See [acceptance criteria and verification](changes/2026-10-20-places-complementary-retrieval.md).
Actual production enablement and the scoped recovery are recorded privately in
`.tmp/places-complementary-20261020/`; this entry alone does not assert deployment.

## Transcription tails and empty Places fusion — 20 October 2026

The shared transcriber discards only a terminal sequence wholly beyond decoded
audio, retaining all valid speech and rejecting malformed or inconsistent timing.
Classification logs now distinguish sanitized local-media causes while keeping the
existing API failure contract. Places reviews an empty fusion once when earlier
stages proposed candidates, and explicitly supports a verified geographic area for
an unnamed recommended stay. No automatic union, new provider or schema change.

See [scope, safeguards and evidence](changes/2026-10-20-worker-media-and-destinations.md).
Deployment and the two-post recovery are recorded privately under
`.tmp/places-review-20261020/`; this note does not imply they are complete.


## Argos Discord read integration — 19 October 2026

The read-only integration slice is implemented and activated with the existing
API and Argos bot, using a native skill and Python client instead of MCP. All 14
read commands are available. Six HTTP/CLI tests, 615 runnable application tests,
lint, typecheck and build pass; 259 DB-dependent tests were skipped. Production
HTTP reads and the native Argos terminal path pass. Sensitive write operations
and a real Discord conversation remain outside this verification. See
[evidence](changes/2026-10-19-discord-api-access.md).

## Japanese source addresses in Places — 18 October 2026

The resolution policy `provider-context-v7` separates Japanese floor qualifiers
from complete ordered block identifiers, compares compatible municipality labels,
and refines a source-address district hint with an independent geographic lookup.
A hint cannot establish a location: only a verified provider area with bounds can
be saved as an approximate source venue. Parent/child municipalities, other named
businesses and conflicting address components remain distinct.

This is a web/API resolution fix; no model, consumer, synchronization, schema or
dependency change. A single-post recovery uses the existing caption batch services
with separate provenance and preserves the original multimodal analysis and manual
corrections. See [requirements and validation](changes/2026-10-18-places-japanese-context.md).
Private release and recovery receipts under `.tmp/places-review-20261018/`
determine the actual production state.

## Approximate zone presentation — 17 October 2026

Approximate Places are now explored from a dedicated Zones button using the
existing list drawer. The resting map has no approximate outlines; a selection
shows only its verified geographic extent with a restrained fill and solid border.
The camera leaves room for the detail and adapts to viewport resizing. Keyboard
focus, return, filtered selections and panel exclusivity are handled consistently.

The Apple Design direction comes from Iris's code review. No provider, data,
schema, worker or synchronization change. See [scope and fresh evidence](changes/2026-10-17-places-zone-presentation.md).
Actual deployment and production verification are recorded privately under
`.tmp/places-zone-design-20261017/`; this entry does not imply release completion.

## Recent searches — 16 October 2026

Production verification caught and corrected a Places input transition race: the
search text updates immediately while result filtering remains deferred. The final
release receipts are under `.tmp/recent-searches-transition-20261016/`.

The Posts and Places search bars offer five recent searches each, saved locally
and recalled without changing existing live filters, routes or shortcuts. Safe
storage fallback and keyboard/touch interactions are covered by focused tests;
real desktop/mobile browser flows check persistence, recall and focus navigation.
No schema, API, worker or Places-area-display change is included. See
[acceptance criteria and verification](changes/2026-10-16-recent-searches.md).

## Contextual approximate places — 16 October 2026

Implementation verified locally: precise retrieval followed by a verified
approximate area, distinct venue identities, geographic zone rendering and bounded
explicit reprocessing of a completed review. Manual decisions and original source
jobs stay protected. Validation includes 853 application tests, 231 worker tests,
six Python checks and 23 Places browser scenarios. See [scope, risks and fresh evidence](changes/2026-10-16-places-approximate-context.md).
Production rollout and the five-post application are recorded privately under
`.tmp/places-approximate-20261016/`; they are not implied by this entry.

## Administrative context during Places resolution — 16 October 2026

Geoapify's structured district and municipality labels are kept as geographic
context. A closed, China-only municipality rule prevents a containing city from
being mistaken for a conflicting district. Explicit districts and address units
still require corroboration; administrative labels never establish business
identity. Canonical provider labels and manual protections are preserved.

The resolution policy is versioned independently of inference. This is a web/API
change with no migration, new provider, extra request or historical reanalysis.
See [requirements and verification](changes/2026-10-16-places-administrative-context.md).

## Places consumer resilience — 16 October 2026

ASR loads the staged public model offline from its service cache before claiming
work. Runtime readiness and circuit backoff protect the queue; distinct errors
separate download, decoding, transcription and local storage failures. Transient
inference retries share a bounded deadline; provider cooldowns survive restarts.
Infrastructure deferrals are finite and preserve analysis attempts. A named failed
job can receive one explicit repair allowance without resetting its history,
manual protections or sync provenance. Classification/sync runtimes stay separate.

Validation and release procedure: [requirements and evidence](changes/2026-10-16-places-consumer-resilience.md),
[consumer runbook](../services/worker/places-consumer/README.md). No migration or new
dependency. Deploy the compatible web API before the consumer, then recover only
the intended jobs through the scoped API and verify their actual receipts.

## Desktop Places and library polish — 15 October 2026

Places thumbnails expand in place; detail dialogs are centered and restore their
actual opener without scrolling. Sidebar transitions preserve cards and capture
interrupted geometry. Desktop chrome, compact widths, text enlargement and
accessibility preferences follow Iris's Apple Design review. Early image failures,
requestless filter loading, reset state and split-emoji hydration are corrected.

Verification: 770 app tests with PostgreSQL, 38 generic browser scenarios,
three desktop/touch Places scenarios, lint, types and production build. The same
120-card CPU-4x fixture uses 48% less JavaScript and 9% less total task time; layout
time remains a limitation. No worker, schema or dependency change. See
[requirements, review and evidence](changes/2026-10-15-desktop-polish.md).

## Automatic Places after sync — 15 October 2026

Implementation adds durable admission for new sync imports after successful
classification, a serial automatic-only Places consumer and bounded failure
learning. Existing owner-confirmed identity memory and manual safeguards remain.
No historical backfill or schema migration. `PLACES_AUTO_ENABLED` defaults off.
Already opted-in posts can finish queueing during a pause; claims remain paused.

Verification: 764 app tests pass with PostgreSQL, including automatic admission and
lease-fenced learning; lint, types and the standard production build pass. Runtime
activation uses the existing VPS credentials and the dedicated consumer runbook.
Default-off configuration is preserved in source; verify the installed service and
new-sync receipt before claiming activation in any environment. See [decision](decisions/2026-10-15-automatic-places-after-sync.md)
and [consumer runbook](../services/worker/places-consumer/README.md). The new service
uses the existing scoped Places API and Hermes inference, with no DB/R2 credentials.

## Pinterest proportions after early image loading — 14 October 2026

Cards now recover natural image dimensions on DOM attachment when loading finished
before hydration. This prevents the first visible posts from retaining the same
4:5 placeholder and restores varied Pinterest heights and staggered columns.
Square view, sorted DOM order and continuous motion remain unchanged. See
[reproduction and verification](changes/2026-10-14-pinterest-intrinsic-ratios.md).

## Continuous grid / Pinterest motion — 14 October 2026

Switching views now animates each visible card’s position, dimensions and media
crop over 520ms, retaining its DOM/media identity and left-to-right reading order.
Reversals start from the current frame; intrinsic image updates and responsive
column changes retarget the same layout. The selector has a sliding indicator.
Container measurement preserves scroll at transition start, and reduced motion
cancels running animation. Shared duration parsing also fixes premature non-modal
panel removal when production CSS expresses milliseconds as seconds. No data,
API, dependency or worker changes. See
[requirements and verification](changes/2026-10-14-grid-layout-motion.md).

## Interface motion — 14 October 2026

Shared motion tokens now cover controls (including portals), dialogs, Places panels,
list entrances and post/media navigation. Radix retains closing dialogs; non-modal
panels exit briefly while inert and support immediate reopening. Reduced motion
also disables press scaling and programmatic grid transitions. Places reloads post
metadata after a completed close. No data/API/worker changes. See
[scope and verification](changes/2026-10-14-interface-motion.md).

## Mobile library and horizontal Pinterest — 14 October 2026

The mobile library uses a compact header, translucent toolbar, rounded cards and
short motion with reduced-motion support. Masonry keeps the sorted DOM list and
places successive posts left-to-right across columns, resizing on media/content
changes. Video previews preserve their poster target to avoid cancelled clicks;
filter-sheet close controls stay visible while scrolling. No data/API/worker changes.
See [requirements and verification](changes/2026-10-14-mobile-library-polish.md).

## Unobstructed map layout — 13 October 2026

Places now fits the viewport with search/filter controls above the map and a compact
footer below it. The recent-place limit is shown beside the count; statistics hold
the additional totals. Every rendered individual pin with a usable thumbnail shows
its preview without a zoom, collision or count threshold, including partial edge
pins. This supersedes the zoom thresholds in the previous entries. The dedicated
post sheet remains in use. See [scope and verification](changes/2026-10-13-places-map-layout.md).

## Map-specific post sheet — 13 October 2026

The map stage now contains its own stacking context so controls cannot paint over
portaled post dialogs. Places uses a dedicated responsive sheet with a fixed close
header, shared carousel/video, descriptions and associated places. Isolated pins
can show thumbnails from city zoom (10). See
[diagnosis and proof](changes/2026-10-13-map-preview-sheet.md).

## Places post previews — 13 October 2026

The map shows bounded 48px post thumbnails from zoom 13 for visible unclustered
places. A preview opens the full post without moving the camera; its associated
place link opens the place sheet in the same map. Existing pins remain available.
No schema, worker, provider or data changes. See
[scope and verification](changes/2026-10-13-map-post-previews.md).

## Verified business identity and address presentation — 13 October 2026

Anonymous provider buildings retain the verified source business label with explicit
provenance. Distinct occupants and stale manual-rename provenance remain in review.
A bounded GB ground-floor address comparison also preserves full street-number checks.
No schema, service, API, provider payload or automatic historical backfill changes.
The integrated correction follows the Critical route for persistent identity safety;
verification and rollback are described in [business identity](changes/2026-10-13-source-business-labels.md)
and [address presentation](changes/2026-10-13-places-ground-floor-address.md).



## Owner no-place review — 13 October 2026 (reviewed)

The existing Places review service now supports a durable owner-authored no-place
confirmation. It preserves source results and existing links, cancels active/review
jobs, and blocks worker/metadata admission and persistence under the post lock.
No schema, public endpoint or UI change. See
[scope, races and proof](changes/2026-10-13-owner-no-place-review.md).
Independent review and 739 application tests passed. Rollout and owner
corrections are tracked separately.

## Generic city business scope — 13 October 2026 (reviewed)

Owner-approved generic brand/city recommendations can retain all independently
verified city branches through optional grounded extraction scope. Specific
neighborhoods, addresses and uncertain or absent scope remain conservative.
The change passed independent review and 733 application tests; deployment and
historical maintenance are tracked separately. See
[scope, compatibility and evidence](changes/2026-10-13-places-city-branch-scope.md).

## Provider context recovery — 13 October 2026

Policy `provider-context-v4` adds bounded bilingual retrieval and a POI lookup
inside a uniquely verified city boundary. Current provider aliases and complete
Belgian bilingual street labels can corroborate identity; explicit region/country
conflicts, different occupants, directions and branches remain protected.
Provider geographic areas require bounds and stay approximate. Transit homonyms
cannot replace an attraction. See [scope and verification](changes/2026-10-13-places-provider-context.md).
Private replay, research and maintenance receipts are under
`.tmp/places-remainder-20261013/`; consult them for actual application progress.
No new extraction, service, schedule, retry budget or schema is introduced.


## Places evidence recovery — 12 October 2026

The owner authorized fixing and resuming the interrupted incremental refresh.
Empty geographic candidates now remain reviewable; invalid evidence is grounded
and repaired once. Explicit failed-job retries preserve owner/hash/attempt limits.
See [behavior and release gates](changes/2026-10-12-places-evidence-recovery.md).
Private recovery and live status receipts: `.tmp/places-recovery-20261012/` and
the original `.tmp/places-refresh-20261012/batch-state-private.json`. Consult them
before claiming deployment, batch progress or completion.

## Places incremental refresh — 12 October 2026

The owner requested Places analysis after post reclassification. Category guidance
now distinguishes venue purpose, mixed itineraries and incidental products. A
later unknown type cannot erase a known category, and legacy canonical category
corrections remain protected even without confirmation flags. Link-only reviews
remain independent. See [scope and validation](changes/2026-10-12-places-category-guidance.md).
The private cohort excludes all previously analyzed posts. Deployment/batch
receipts live in `.tmp/places-refresh-20261012/`; consult their status before
claiming the live refresh is running or complete.


Last updated: 9 October 2026 — throughput release active; historical classification running

## Verified worker memory — 9 October 2026

Owner-authorized integration adds explicit manual correction memory, bounded
retrieval and content-free attempt observations to the existing classification/
translation consumer. No historical batch is requeued. Protected imported tags
never become verified examples automatically. See
[specification](changes/worker-learning/spec.md) and
[operations](../services/worker/classification/README.md#verified-learning-memory-9-october).
Rollout order: additive migration → compatible web API → opt-in independent worker.
Deployment receipts and integrity hashes: private `.tmp/worker-learning-20261009/`.


## Contextual translation review — 9 October 2026

The completed historical pass left 58 language reviews and one technical failure.
A bounded second opinion now supplies neighboring caption context only for uncertain
units. Accepted units and originals remain locally preserved; unresolved cases stay
NEEDS_REVIEW. Explicit snapshot recovery is operator-only and audited. See
[context review evidence](changes/2026-10-09-caption-context-review.md) and private
`.tmp/caption-review-20261009/` receipts for diagnostic and activation outcomes.

## Latest caption worker follow-ups

Mixed-language marker restoration shipped through PRs #134/#135 (main `e30677a`),
while web remains `e84e96c`. A further sentence-boundary defect was reproduced and
fixed: protected markers must remain atomic when punctuation touches an emoji or
other protected value. See the recovery evidence for the red/green regression and
`.tmp/caption-recovery-20261009/` for current activation/cohort receipts. The
initial 08:14 observations below are historical; do not treat them as live counts.

## Caption recovery — 9 October 2026

Indexed inference/local preservation and bounded busy deferral are deployed on
web `e84e96c` and consumer `20261009-translation-recovery`. All 666 app tests,
146 worker tests and quality/browser CI passed. The owned job drained before
activation, and five real synthetic provider cases passed. At 08:13 UTC, 141
failed translations were recovered; replay changed zero. The cohort is still
processing (five successes and no new failures at 08:14 UTC). Original captions
and protected content match; sync and deployment controls are preserved. See
[recovery evidence](changes/2026-10-09-caption-translation-recovery.md) and private
`.tmp/caption-recovery-20261009/` receipts for newer cohort observations.

## Caption translation — 8 October 2026

The owner requested French translations for descriptions in languages other than
French/English, for both existing and future posts. Implementation adds a separate
versioned text-only queue in the existing classification table, transactional import
admission, current-hash DTOs and French/default + original toggle. It preserves
original captions, Post.updatedAt, categories, protected tags, deletions and Places.
Classification retains priority. No schema migration or additional service is needed.

PR #127 merged into develop at `edf507f`; release PR #129 deployed web/main
`365f545` after green quality/browser CI. At 21:24 UTC the protocol fence let the
active post finish before replacing the consumer with release
`20261008-translation`; Node owns the canonical lock, quota remains four CPUs,
`KillMode=mixed`, and zero restarts were observed. New classification jobs completed
successfully after activation. At 21:25 UTC all 3,923 existing captions were admitted
to `caption-translation-v1`; these jobs are queued, not claimed to be translated.
Future imports admit new/changed descriptions automatically. Classification retains
priority: the 21:25 UTC snapshot has 3,501 successes, one active and 417 pending;
four historical failures remain. Original-caption and protected-tag/deletion/Places
fingerprints match. Web/sync auto-deployment controls were restored; sync image and
hourly recovery command remain unchanged.

Validation: 664 app tests, 139 worker tests, builds/types/lint and Chromium toggle
passed. Five synthetic cases passed against the real provider, including mixed
languages and long text; no production captions were exported for testing. The
isolated systemd test proves child drainage and lock retention until completion.
Private receipts live in `.tmp/caption-translation-20261008/` (activation, admission,
API proof, deployment controls and aggregate integrity snapshots). Future status
queries must filter analysisVersion to avoid counting translations as classification.
See [translation specification and rollout](changes/2026-10-08-caption-translation.md).

## Classification throughput — 8 October 2026

The owner authorized optimization without interrupting the active analysis.
The two-CPU live trial preserved the PID/start time and zero restarts. The reviewed
replacement removes the fixed 15-second success delay and configures four CPU
threads, supported by five identical-transcript ASR trials (about 43 → 27 seconds).
Manual tags, deletions, Places, full audio and serial inference remain protected.
PR #125 merged at `bb3d5e3` after green quality/browser CI. Release 20261008
was activated at 09:58:40 UTC, after the old post completed. Three new successful
posts verify ASR/image coverage and 0.15–0.17-second success-to-next-job gaps.
Effective quota/threads are four, with zero restarts and the same 2 GiB cap.
The 10:00 UTC snapshot has 2,392 successes; all protected fingerprints match.
Web/main and sync image/schedule are unchanged. The library batch is still
running; this is not a batch completion claim.
See [requirements, measurements and rollout](changes/2026-10-08-classification-throughput.md).

## Long classification videos and historical library — 6 October 2026

The owner extended classification to the existing library and confirmed that
protected tags stay unchanged. The private queue admission and representative
pilot passed; the bulk analysis is in progress. The finished geographic review,
manual tags and deletions are preserved.

The classification-only long-media slice accepts 600 MiB/sixty-minute videos,
with full ASR, up to twelve timeline frames, ninety-minute job/process bounds,
ten-minute complete-download bounds and two-hour signed reads. Images and Places
retain their existing numeric limits. Focused contract, real-media and PostgreSQL
checks pass. PRs #117/#119 and release #118 passed quality/browser CI and are
merged. Web release `5620a9d` is healthy; sync retains its existing image,
cron and quota. The permanent 20261006 consumer is active and enabled after the owner’s 09:35 Brussels root handover; parent/child cgroup and canonical kernel lock were verified at 09:55, with successful jobs after handover and zero restarts. It processes the same durable queue. All 3,910 historical posts are admitted;
all eleven missing originals are restored with immutable source identity and
audits. All three 50.91/51.63/36-minute originals succeeded with full ASR and
twelve frames each; the final restored DASH post also succeeded. At 08:31 UTC, 486 jobs succeeded, 3,424 were pending, no jobs required review or failed, and 126 categories differed from baseline. All protected fingerprints and 2,763 manual/imported links compared per post matched. The 3,786 unchanged pilot holds were released at 02:33 UTC
and ordinary processing resumed. The bulk library remains in progress.
An orphaned old pilot consumer was identified and stopped; its three expired
large-video claims were retained in audit during the successful one-time retry.
The reviewed root handover now checks all classification consumers before
downtime and exclusivity at startup, with ten passing private guard tests. A reproduced flock fork-before-exec race explained the installer’s false FOREIGN_CONSUMER_PROCESS message. Its corrected readiness check waits for exact identity before twelve strict stable samples, without restarting the functioning service.
Evidence and remaining operational gates are tracked in
[verification](changes/2026-10-06-classification-long-videos.md).
Permanent service handover is now verified; whole-library processing remains ongoing. Two understood subjects exposed overly narrow model taxonomy interpretation. The existing output schema now carries category/tag guidance compatible with the installed consumer. PR #122 and release #123 passed both CI jobs; the web-only rollout was confirmed by compiled production guidance, unchanged capabilities and sync deployment history, and restored controls. Both guarded retries succeeded on total attempt two as Divers and Cuisine, preserving their ten protected links and audited prior results. The consumer kept its PID and zero restarts. See [the verified focused change](changes/2026-10-06-classification-theme-guidance.md).

## Independent post classification — production rollout — 5 October 2026

`feat/post-classification-worker` adds new-sync-only durable enqueue, scoped
classification API and independent host consumer of the existing private Hermes
DeepSeek runtime. It analyzes description/images/video frames/full available
audio ASR and applies an existing theme with 3–5 relevant proposed tags. Existing
tags are reused; precise new tags may be created. Manual post/tag and global
catalog changes fence stale writes; deletions retain job/audit history.

Application637/637 and worker107/107 tests pass with real disposable PostgreSQL;
eight Python tests, lint, type checks, both builds, cross-layer real-media
integration, built-release smoke and unit syntax verification pass. Independent
review is clear. Publication, migration, deployment and pilot are now authorized.
PR #111 is merged in `develop` (`2371239`) after successful quality/browser CI;
release PR #112 is merged in `main` (`ec2bc14`). The additive production migration is applied and
recorded by Prisma without replaying three unrelated historical migrations absent
from production history. Before/after library, Places, tag, deletion and sync
fingerprints match; no historical classification jobs exist. The application is
configured with a dedicated digest and flag 1. The owner explicitly authorized
DeepSeek via OpenRouter. The installed consumer's real pilot classified seven
new posts on attempt one, with four or five persisted tags each: six videos with
full-audio ASR and a three-image carousel, 75 frames in total. Completion audit,
search text, media coverage, cleanup and preserved historical data were verified.
The owner subsequently enabled/started the independent Argos systemd unit at
23:41 Brussels time; active/enabled, one scoped Node process, exclusive lock and
zero restarts are verified. The pilot ran supervised before that activation;
no new media job under systemd was needed for the startup/configuration check.
New verified imports now trigger classification automatically. Web/sync/Hermes
are healthy and the existing hourly recovery cron and automatic quotas are intact.
See [scope/evidence](changes/2026-10-05-post-classification.md) and
[operations](../services/worker/classification/README.md).

## Local correction — active Places visibility — 5 October 2026

The default list/map and place-scoped statistics now require an owner-owned
post link or manual confirmation; default active reads exclude rejections.
Historical details and explicit review queries remain accessible. The map
filters before its unchanged 1,000-place limit.
Branch `fix/places-active-visibility`: lint, typecheck, build and 437 application
tests pass; 171 PostgreSQL tests skipped, including four new behavior scenarios.
Independent review and 16 production read-only getter checks pass. CI will
execute the skipped PostgreSQL regressions before merge. No DB mutation.
See [scope and evidence](changes/2026-10-05-places-active-visibility.md).

## Current correction — long Places itineraries — 5 October 2026

The deployed candidate-capacity correction expands the dedicated worker contract from
50 to 200 candidates and removes its smaller duplicated inference bound. A model
response reaching or exceeding its declared capacity, or its output-token limit fails without a
compacting retry. Fusion output is bounded to 32,768 tokens. Caption imports remain
limited to 50. No schema migration, schedule or automatic reanalysis is introduced.
Branch `fix/places-video-duration` aligns extraction, coverage and evidence timestamps
at 15 minutes, preserving the actual media timeline. Real 450s/900s extraction
passes; 901s media and timestamps/durations above 900,000ms remain rejected.
Follow-up checks: app437 passed/167 DB skips, worker88 passed/7 DB skips, three
Python tests, lint, both type checks and both builds pass. Independent review
has no blocking findings; its 15 targeted tests pass. Deployment verification
of this video follow-up remains pending.
The earlier candidate-capacity verification below used disposable PostgreSQL:
Application 603/603 and worker 94/94 tests pass with disposable PostgreSQL;
three Python transcription tests, lint, type checks and worker build also pass.
Independent review has no blocking findings; application production build passes.
The candidate-capacity correction is deployed at production `bf22721` (PR #106).
The serial library review continues. See [scope and verification](changes/2026-10-05-places-long-post-capacity.md).

## Previous correction — shared place certainty — 4 October 2026

Branch `fix/places-shared-resolution-confidence` preserves the stronger canonical
precision/confidence when another post resolves to identical place data. Each
post link and its evidence retain their own score. Changed coordinates or
classification can still be corrected, and manually confirmed places remain
protected. A row lock prevents reading stale certainty during concurrent writes.
Focused PostgreSQL18/18, full app601/601, lint, types, build and independent review
pass. No schema or scheduling change. See [scope and verification](changes/2026-10-04-places-shared-confidence.md).
The remaining-library review is still running; this correction does not mark it
complete. Deployment health must be checked after merge.

## Previous correction — library review quality — 4 October 2026

The40-post pilot is persisted and verified; its measured gate passed. The first
example is also rechecked. Serial analysis and manual review of381remaining posts
are running, with incremental synchronization checking for arrivals. This does not
complete the entire library or enable unattended scheduling.

Branch `fix/places-review-quality` fixes speech segment ends beyond real audio,
GB-scoped London locality context, and zero-confidence specific matches. See
[scope and evidence](changes/2026-10-04-places-review-quality.md). Prior geographic
previews must be refreshed before persistence. Temporary sync auto-deployment
protection must be restored after the active manual synchronization terminates.

## Places area identity correction — 4 October 2026

Branch `fix/places-unverified-areas` prevents named venues from becoming a city
circle based only on contextual locality. The pilot demonstrated incorrect
envelopes and category collisions. Explicit geographic areas remain supported.
581 app tests and 90 worker tests, lint/typecheck/build and independent review
pass. See [scope and evidence](changes/2026-10-04-places-unverified-areas.md).

## Places geographic language matching — 4 October 2026

IMPLEMENTED AND REVIEWED on `fix/places-geographic-matching`. Geographic pilot
results exposed false rejections of translated country names and provider
bilingual localities. Exact ISO-backed country aliases and complete locality
components now match; conflicting entity names and unresolved branch identities
are rejected. Real geographic contradictions, precision thresholds and categories
remain protected. 580 app tests and 90 worker tests with disposable PostgreSQL,
lint/types/build and independent review pass. Pilot persistence and full-library
review remain in progress.
See [requirements and verification](changes/2026-10-04-places-geographic-matching.md).

## Places 40-post pilot and execution hardening — 4 October 2026

COMPLETED PILOT on `fix/places-pilot-hardening`. The fixed sample of20Restaurant
and20Voyages posts is analyzed, manually reviewed, persisted and verified. The
owner-authorized pilot gate passed; the remaining library review is in progress. Malformed model JSON now receives one strict repair attempt
within the same deadline, and sampled frames use video stream timing while audio
remains complete. Application 570/570 and worker 90/90 tests pass; lint/types/app
build and independent code review pass. No migration, dependency or scheduler
change. See [evidence](changes/2026-10-04-places-pilot-hardening.md).

## Places multimodal integration and owner categories — 4 October 2026

DEPLOYED AND VERIFIED on the authorized named-post pilot. Only the owner's five
categories are accepted, with content provenance.
The scoped V1 worker API guards owner, lease, current post/media, idempotence and
confirmed edits; a serial CLI joins caption/OCR/full audio through Hermes before
calling geographic resolution and atomic Places persistence.

Application tests 570/570 and worker tests 85/85 pass against disposable PostgreSQL;
lint, both type checks and builds pass. Isolated additive evidence migration
rehearsal preserves divergent history. Real named-post analysis yields one cafe
candidate. The authorized production run completed in 60.412 seconds and updated
the existing place/link to cafe, EXACT, with nine evidence records and atomic
audit events. Live post → Places navigation, the Café & brunch badge, map and
Google Maps link pass. Production web/sync and the isolated Places service are
healthy; temporary media and private candidate payloads are cleaned up. Release
PR #93 records the deployed SHA and evidence. This is a Phase H integration slice;
the measured 30–50-post gate and library-wide backfill remain pending. See
[verification](changes/2026-10-04-places-pipeline/verification.md).

## Separate Places inference service — 4 October 2026

CONFIGURED AND ACTIVE on the VPS as `insta-explorer-places.service`, independently
of the existing Instagram sync worker. Hermes 0.21.5 uses OpenRouter model
`deepseek/deepseek-v4.1-flash`, including vision. Local authenticated API on
127.0.0.1:8645; one concurrent request, 1 CPU, 2 GiB RAM, isolated state and no
agent tools. Real synthetic text/OCR calls and recorded runtime model/provider
passed; two simultaneous requests produced 200/429. Existing services are healthy.

Installer tests 3/3, lint/types/app+worker builds and available suites passed
(app 412 with 159 DB skips; worker 70 with 7 DB skips). Independent review issues
were resolved and verified live. No database change. The analysis handler,
automatic post processing, category changes and Places write integration remain
unfinished; this is not completion of phases H/J. See
[architecture](decisions/2026-10-04-separate-places-service.md) and
[operations](../services/worker/places-hermes/README.md).

## Preserve Places camera on detail close — 4 October 2026

IMPLEMENTED AND REVIEWED on `fix/preserve-places-viewport`: clearing selection
preserves the user's zoom, center, bearing and pitch. Automatic framing remains
for initial maps, filtered place sets and incoming selected-place links.
Real MapLibre browser red/green, two close cycles, filter/deep-link checks, all
571 application tests on PostgreSQL, lint/types/build and independent review
passed. No migration, dependency, API or worker change. See
[requirements and evidence](changes/2026-10-04-preserve-places-viewport.md).
Live release receipts belong in the associated PRs.

## Post → Places and Google Maps — 3 October 2026

DEPLOYED from `feat/post-place-navigation`: valid associated places
appear in post details with direct `placeId` links, primary first. Known addresses
are Maps links in post details, Places details and the Places list; missing street
addresses use existing name/locality. Owner boundaries and rejected/unknown
exclusions are preserved. No migration, dependency, worker or V1 contract change.
571 PostgreSQL-backed tests, lint/types/build and the real-browser integration
journey passed. Desktop/mobile and keyboard checks passed; independent review
found no blocking issue. See [requirements and evidence](changes/2026-10-03-post-place-navigation.md).
PRs #86/#88 merged to develop at `19b7825`, release #87 to main at `e620920`.
CI and read-only preview/production checks passed; web and worker are healthy.
Two linked places, Maps popup, unlinked absence and mobile layout passed, with
production search at 14/14. Receipts are on PR #87.

## Admin multiselection — 3 October 2026

DEPLOYED from `feat/post-multiselection`: explicit selection of
loaded cards, count, select-all-displayed and confirmed grouped deletion. Existing
owner-scoped suppression/audit endpoint reused sequentially; partial retry,
lost responses, failed filters and unmount are handled. No migration or dependency.
566 application tests against PostgreSQL, lint/types/build and three real-auth
browser scenarios passed. Desktop/mobile layout and keyboard checks passed;
independent review has no remaining important findings. See
[requirements and evidence](changes/2026-10-03-post-multiselection.md).
PR #84 merged at `0f348d9`, release PR #85 at `5c1667d`; CI and preview browser
verification passed. Production web/worker are healthy, with read-only admin,
journal and 14/14 search checks passed. Receipts are recorded on those PRs.

## Permanent deletions and database journal — 3 October 2026

DEPLOYED: `fix/persist-manual-post-deletions`
preserves owner-scoped deletion identities, removes aliases and suppresses future
imports, including in-flight sync requests. The admin journal records committed
INSERT/UPDATE/DELETE/TRUNCATE effects on all business tables, with before/after
snapshots, transactional consistency, owner isolation and read-only consultation.
No read-query logging. Both changes passed independent review.

557 app tests and 77 worker tests passed on PostgreSQL; lint, both type checks,
production build and two targeted auth/import/journal browser scenarios passed.
Both additive migrations were rehearsed on a new database. The broader auth
suite's unrelated legacy selector/logout issue remains documented.

The user authorized access, migrations, merge and release. CI quality/browser
checks passed. Preview web/worker and the live deletion/reimport/journal smoke
passed. Both database upgrades completed with 40 active triggers and unchanged
historical migration records. PR #82 merged at `f4aa7a2`; production web and worker
finished healthy. Live checks passed for private journal access and search at
14/14 results; PR #83 synced docs to develop. Native one-shot Coolify tasks provide access using the
existing application connection. Fresh backups, exact-schema checks, a targeted
migration rehearsal and preservation of the existing history gate deployment.
Do not run full-repository migrations on these databases: the pre-existing
migration history needs separate reconciliation. See the
[release procedure and evidence](changes/2026-10-03-audit-release.md).

Live schema and backup inspection found no prior deletion journal. Earlier
manual deletions cannot be reliably reconstructed from the available evidence;
no historical post was deleted based on inference. See
[deletion evidence](changes/2026-10-03-permanent-post-deletions.md) and
[audit evidence](changes/2026-10-03-database-audit.md).

## Search result visibility — 27 September 2026

DEPLOYED: `fix/search-results-count`, from develop
`ec46735`, corrects the redundant browser text filter and ignores stale paging
and discovery responses. Independent code review approved the final diff.
396 unit tests passed (138 database-bound skips), 20 library browser tests
passed, lint/typecheck/build passed. The owner authorized merge and deployment
after the exact `pomme de terre` check passed: 14/14 cards, previously 7/14.
PRs #79 and #80 merged; CI and production checks passed at `cd58ab9`. No migration.
See [change and evidence](changes/2026-09-27-search-results-count.md).

## Daily sync worker — 11 September 2026

AWAITING_REVIEW (publication gate): functional code is implemented and reviewed locally on `feat/daily-instagram-sync`
from develop `3dc1e85`. The worker uses Chromium and extension 4.2.8, with dedicated
revocable authorization, owner-scoped admission, daily deduplication, renewable
leases and transactional imports. Manual PC sync is preserved. Synthetic browser,
HTTP and PostgreSQL integration pass. App tests 527/527, worker tests 77/77,
lint, both typechecks, both builds and independent review pass.
The additive migration has run only on disposable PostgreSQL. No feature commit,
push, live Instagram login, production migration or scheduler activation has occurred.
See `daily-instagram-sync.md` and the functional-worker plan for operational gates.

## Extension 4.2.8 — 11 September 2026

Coolify production/preview replace the old Vercel origins at every extension
gate. The bridge uses the authorized browser page origin as the API destination,
independently of proxy-derived server URLs. Package:
`outputs/insta-saved-sync-v4.2.8.zip`. The user confirmed the fix works and
authorized publication to `develop` and `main`.

Lint/typecheck/build, 12 focused tests, 371 unit tests and package checks pass;
132 database tests skipped. See `changes/2026-09-11-extension-coolify-origins.md`
for scope, verification and update instructions.


This file is the compact state ledger. Detailed scope, dependencies and exit gates remain authoritative in `CODEX_IMPLEMENTATION_ORDER.md` and `HANDOFF.md`.

Status values:

- `COMPLETE`: merged and supported by recorded proof;
- `READY`: entry gate is satisfied and work may start in a dedicated branch;
- `IN_PROGRESS`: the broader phase has completed sub-phases but is not finished;
- `AWAITING_REVIEW`: implementation proof exists but the work is not merged;
- `AWAITING_OWNER_DECISION`: the entry gate is satisfied and the design pack exists, but implementation is held until the owner resolves the recorded product/provider decisions;
- `DESIGN_APPROVED`: the design pack is approved and every product/provider decision is closed; implementation may start in a dedicated PR but no production code exists yet;
- `BLOCKED`: a required predecessor or decision is incomplete;
- `NOT_STARTED`: no work has begun and it is not the next executable phase.

| Phase | Status | Dependencies | Branch / PR | Required or recorded evidence |
| --- | --- | --- | --- | --- |
| 0 — API and Places audit | COMPLETE | None | PR #15 | Architecture, gaps, phase order and Places eligibility documented. |
| A — Library filter consistency | COMPLETE | Phase 0 | PR #18, squash `69ea0da` | Shared Prisma/SQL predicates and PostgreSQL regressions; CI green. |
| B — Places theme eligibility | COMPLETE | Phase A | PR #19, squash `2323e0d` | Canonical eligibility predicate and 8 tests; no collection dependency. |
| E2e suite re-green | COMPLETE | — | PR #21, squash `1b5fa16` | Browser suite restored to green. |
| Global test suite consolidation | COMPLETE | Current merged codebase | PR #38, squash `fc019a4` | Risk-based consolidation with zero production-code changes. Unit tests 466 → 448; E2E scenarios 56 → 46; E2E executions 112 → 46; mobile executions 56 → 1. CI #121 green. Critical PostgreSQL, ownership, security, API, idempotence, P2002 and WebGL regression coverage preserved. |
| Extension/web sync reconciliation | COMPLETE | Existing sync API and extension | PR #40 squash `ba56573`; PR #42 squash `2b877ba`; 4.2.6 DB-first follow-up | PostgreSQL is authoritative; paired owner-scoped identities align a fresh or locally advanced extension after successful web sync. Duplicate running states no longer keep the spinner alive. Exact Preview origin remains bounded with no wildcard; RED/GREEN, 329 tests, build, VibeSpec validation and flat package inspection pass. Authenticated smoke remains an operator action. No migration. |
| C — R2 media identity and worker isolation | COMPLETE | Reviewed design | PR #24, squash `0870d69` | Additive migration, owner backfill, restricted role and PostgreSQL tests. Migration recorded on Neon `main` and `develop`. |
| D — External API V1 | COMPLETE | Phase A | PR #26, squash `9e57f93` | Read-only Bearer API, stable errors, six thin routes and tests. |
| F design and plan | COMPLETE | Phases B and D | PR #28, squash `fd9754e` | Reviewed metadata-first design, Geoapify abstraction and F1/F2/F3 plan. |
| F1 — Places schema and domain contracts | COMPLETE | F design | PR #29, squash `8bf8523` | 4 Places tables, SQL invariants, strict text candidates, opaque cursor, owner-scoped repository and idempotent jobs. Migration recorded on Neon `develop` and promoted transactionally to Neon `main` on 28 July 2026 after a disposable-branch rehearsal and backup branch creation. |
| F2 — Geoapify and caption resolution | COMPLETE | F1 merged | PR #30, squash `7cc05e2`; hardening PR #32, squash `216b975` | Server-only resolver, deterministic scoring, JSONL workflow, stale-input guard, atomic persistence, bounded retries with exponential backoff/jitter/Retry-After, quiet idempotent job creation, unit/e2e proof and successful owner-reported local rerun. No migration. |
| F3 — Read API, statistics and review | COMPLETE | F2 merged | PR #31, squash `15356e9` | Seven read-only Places routes, owner-scoped cursor queries, `source_theme` statistics, durable review decisions, complete audit evidence, exact job ownership validation, conditional Geoapify preflight, CI #94 green and Preview ready. No migration. |
| F — Places metadata-first domain | COMPLETE | Phases B and D | F1/F2/F3 + hardening PR #32, squash `216b975` | Code and robustness work complete. Exit gate accepted via a successful real local validation: real import succeeded, an identical re-import stayed idempotent with no unwanted duplicates, the expected P2002 no longer appears, transient errors recovered, and `UNKNOWN` was handled correctly. No migration; no public-contract break; no sensitive data committed. |
| E — Global worker foundation | COMPLETE | Phase C | PR #39, squash `c4e37f6` | Worker code promoted to Production with VibeSpec convergence PASS. The additive queue migration is recorded on Neon `main`; VPS operational activation remains pending. |
| G — Places 2D UI and contextual navigation | COMPLETE | Phase F complete | PR #34, squash `2bd2098` | `/places`, Leaflet + markercluster, Geoapify raster tiles, synchronized list, complete filters, statistics, detail sheet, review actions, deep links, responsive and keyboard-accessible UI. Review fixes validated: authenticated read Server Action, complete `sourceThemes`, all countries filterable. CI #107 green; 50 files / 440 tests locally; no migration. |
| Places mobile usability correction | COMPLETE | Phases G and I complete | PR #49, squash `8dbfd46` | Mobile 2D/3D bounds, explicit return link, public configured-owner linked-post reads and 10 km city approximation are on Production. CI #149 and Vercel deployment `dpl_HHKuBeSYf5L9izLHqCfMsyxmCNMh` passed. Neon backup `br-curly-firefly-asy8hqti` was created and exactly 29 existing 25 km rows were transactionally changed to 10 km with unchanged aggregates. Live mobile linked-post smoke and runtime-error checks pass. |
| Places address contract correction | COMPLETE | Phase F2 complete | PR #52, squash `71106cc`; PR #54, squash `f98da30` | Strict candidate `address`, export schema v3, places-v2 identity and address-first Geoapify query are merged on develop. The authorized real dry-run returned amenity/rank 1/inner_part and scores EXACT at confidence 1 with radius null. CI #157 proves the 0.95 inner-part threshold, clean CLI exit, PostgreSQL automatic-primary supersession and confirmed-link preservation. Vercel develop deployment `dpl_GWMGkdvQptBCz1icJidE6zUJM8vL` is READY. No migration or data write; Released to Production through PR #61 at `36fc98a` on 7 August 2026 after a read-only merged-revision dry-run returned EXACT / confidence 1 / radius null with zero writes. |
| H — Deep Places analysis | BLOCKED | Phases C and E, stable F | None | FFmpeg, OCR, transcription, multimodal escalation and measured pilot. |
| I — Places 3D globe | COMPLETE | Phase G complete, design approved | PR #36, squash `08be9f0` | Historical Three.js implementation; T1–T10 merged and its real-GPU evidence remains recorded. Superseded on `develop` by the MapLibre follow-up below; still the runtime served by Production. |
| I follow-up — MapLibre 2D + globe renderer | COMPLETE, IN PRODUCTION, D6 DEROGATED | Historical Phase I | PR #57, squash `78b3bbf`; PR #67, squash `438f7ff`; PR #71, squash `a91f254` | Shared MapLibre canvas, native globe projection, GeoJSON clustering, WebGL2 gate and local Natural Earth fallback. PR #67 adds continuous-globe verification; PR #68 fixes the vector-style projection regression; PR #71 repairs the D6 harness and adds DB error logging. Aligned to `main` at `daaca2c` on 24 August 2026. **The D6 FPS budget is not measured on real hardware**; explicit owner derogation remains open; the measurement harness is now functional. |
| MapLibre globe projection regression | COMPLETE | PR #67 merged | PR #68, squash `056cfdda1de4b697bf4c4f4ae4a0dc88cb982abe` | Styles without `projection` now have focused RED/GREEN coverage; DB-less generic E2E excludes auth/import and a dedicated explicit-target config handles it. The correction was squash-merged into `develop`; pre-merge local verification is recorded, and an attempted Claude Opus review was quota-blocked. No migration file or application deployment; the local harness applies existing Prisma migrations only in its disposable PostgreSQL container. |
| Places points-only map detail | COMPLETE | Phase G complete | Direct push `626aee5`, spec `007` | Exact points and post detail refinement; convergence `PASS`. Landed on `develop` without a pull request on 1 August 2026, contrary to `AGENTS.md` §8. Recorded, not reverted. |
| Places panel coordination | COMPLETE | Phase G complete | Direct push `0a933a1`, spec `008` | Detail sheet and explorer panel coordination, post preview; convergence `PASS`. Same git-discipline deviation as above. |
| VibeSpec cloud bundle 2.3.0 | COMPLETE | None | PR #58, squash `9e3a749` | Tooling-only. Repository test policy moved out of the managed block byte-for-byte — 1731 bytes, SHA-256 `1cb68d59…6459` identical before and after. Preflight skill added for Claude and Codex. No product code. |
| CI standardization on `develop` | COMPLETE | PR #56 on `main` | PR #59, squash `439ec57` | Cherry-picks `4fb05e3`, `85a70f5`, `bb77f56`. `git diff main develop -- .github/ scripts/ci/ next-env.d.ts` is now empty. A full back-merge was attempted and rejected — merge base `67e3c1b` makes Production squashes look like new work and would have reverted the address contract. |
| J — Unified MCP and Hermes | BLOCKED | Phase D; complete F for Places tools | None | One MCP server, shared API client and confirmations for sensitive commands. |
| Places v5 international addresses | BLOCKED | Phase H activation | Spec `006`, convergence `PENDING` | Contract drafted only; zero implementation, model call or data write. The v4 mechanical extractor emits no candidate for street-then-number addresses such as `Rue de Trèves 74, 1040 Bruxelles`. Needs an OpenAI key, an owner-approved spend cap and an explicit caption-egress authorization. |

## Current execution pointer

```text
Current state
- Phase F is CLOSED and COMPLETE.
- Phase G is CLOSED and COMPLETE (PR #34, squash 2bd2098).
- Phase I design is APPROVED and merged (PR #35, squash 3fef818); the ADR is ACCEPTED.
- Phase I implementation is CLOSED and COMPLETE after PR #36, squash merge
  08be9f04df60c9d8e138242fc0d7b0504e0ba51e.
- The MapLibre follow-up is MERGED on develop (PR #57, squash 78b3bbf) and
  supersedes the historical Phase I runtime. Its FPS D6 gate is NOT satisfied; it
  was derogated by explicit owner decision on 7 August 2026 and stays open.
- PR #67 is merged on `develop` at `438f7ff`; it adds the continuous globe and
  local visual harness. Preview deployment state is not proven by this ledger.
- The post-merge regression correction was squash-merged into `develop` as PR #68,
  `056cfdda1de4b697bf4c4f4ae4a0dc88cb982abe`. Its pre-merge local verification is
  recorded; an attempted Claude Opus review was quota-blocked. It adds no migration
  file or application deployment. The local harness applies existing Prisma
  migrations only in its disposable PostgreSQL container.
- Global test suite consolidation is CLOSED and COMPLETE after PR #38, squash merge
  fc019a410603f491adae253f1466e67e0e30f88e.
- CI #121 passed on reviewed head 60e228e7112b12ffaff9330b4ff2337206b7686a.
- The historical 78b3bbf figures below remain release evidence only. The latest
  correction branch evidence is recorded in
  `docs/changes/places-globe-projection-regression/verification.md`: 369 passing
  unit tests + 132 environment-bound DB skips and 15 passing isolated Places E2E.
  The generic suite lists 28 database-less tests without auth/import; its fresh
  parallel run has unrelated Library/mobile flakes recorded in the verification
  report. The separate real-auth/import suite is deliberately not run without an
  explicitly prepared disposable target.
- VibeSpec cloud bundle migrated to 2.3.0 (PR #58, squash 9e3a749), tooling only.
- CI standardization brought down to develop (PR #59, squash 439ec57). Both
  branches now validate with byte-identical CI. Do NOT back-merge main into
  develop: merge base 67e3c1b makes Production squashes read as new work and the
  trial merge would have reverted the address contract test suites.
- Two commits reached develop directly without a pull request on 1 August 2026
  (626aee5, 0a933a1). CI-green with converged specs 007 and 008; recorded as a
  process deviation, not reverted.
- Phase E PR #39 is promoted to Production. Its additive queue migration is
  recorded on Neon `main`; VPS operational activation remains pending.
- PR #47 and the documentation follow-up PR #48 are merged on `main` at 44b0da0; the corresponding Vercel Production
  deployment is READY. The validated Places candidate batch imported 407/407
  posts with zero failures and zero importer errors.
- Production now contains 51 unique places, 301 post/place links, 254 linked
  posts, 1,203 evidence rows and 407 jobs (307 SUCCEEDED, 100 NEEDS_REVIEW).
  Owner-isolation and approximate-radius post-import checks have zero violations.
- The Places mobile usability correction is released through PR #49 at
  `8dbfd46`. Production has zero remaining 25 km rows and 29 corrected 10 km
  rows; backup branch `br-curly-firefly-asy8hqti` retains the prior state.
- The Places address contract correction is merged on `develop` through PR #52
  at `71106cc`. CI #153 and immutable Vercel Preview deployment
  `dpl_632ZKgw3HdT6XwuCfynP3RQkBZBc` pass. A read-only schema-v3 export of the
  real `hungryconsti` input succeeded. The owner then authorized the live
  Geoapify dry-run: amenity/rank 1/inner_part scored EXACT at confidence 1 with
  no radius, the importer exited 0, and Neon develop retained its original one
  approximate primary because the run was non-committing. PR #54 is merged at
  `f98da30`; CI #157 and the READY develop Preview pass. A final merged-revision
  dry-run remains required before any separately approved data write.
- PR #40 extension/web reconciliation is merged at ba56573 and PR #42 exact
  develop Preview support is merged at 2b877ba. The 4.2.6 DB-first follow-up
  preserves the additive legacy contract, repairs the no-progress watchdog and
  has fresh local verification. Extension reload and authenticated smoke remain.
- Production Places data was replaced on 8 August 2026 with develop's dataset:
  301 places, 182 map-visible, 180 linked posts, review queue at 559. Destructive,
  owner-authorized, rollback branch backup-main-2026-08-08. See
  changes/2026-08-08-places-production-data-replacement.md.
- Phase H and Phase J remain blocked.

Reference develop implementation
`a91f254`, including PR #52, PR #54, specs 007 and 008, PR #58, PR #59, PR #57,
the 4.2.6 DB-first synchronization correction, PR #68 (globe projection fix),
and PR #71 (D6 harness repair and DB error logging).

Reference production base
`daaca2c` (merge commit, 24 August 2026). `main` and `develop` are aligned.
Production now includes: the address contract, specs 007/008, VibeSpec 2.3.0, CI
alignment, MapLibre renderer, worker fix, continuous globe, vector style support,
projection regression fix, D6 harness repair and DB error logging. The full delta
was validated by a 3-agent Fable review before alignment.

Recorded proof for Phase I
- PR #36 reviewed twice and squash-merged after the WebGL lazy-load defect was fixed.
- Phase I performance validated on real GPU hardware (NVIDIA GeForce RTX 5090, ANGLE/D3D11):
  240 fps and 276-326 ms first globe render at 100, 500 and 1000 places, desktop and
  mobile viewport. All D6 budgets met.
- Status: FPS_BUDGET_VALIDATED_ON_REAL_GPU.
- No Prisma migration, no public-contract break, no Neon change, no secret.

Recorded proof for global test consolidation
- PR #38 squash-merged with zero production-code changes.
- Unit tests: 466 -> 448.
- E2E scenarios: 56 -> 46.
- E2E executions: 112 -> 46; mobile executions: 56 -> 1.
- CI #121 green.
- PostgreSQL ownership, idempotence, P2002, transactions, worker isolation,
  security boundaries, API contracts and FR-I-12 lazy-loading regression preserved.
```

## Next agent action

1. Configure `DATABASE_URL` and `GEOAPIFY_API_KEY`. The repository has no `.env`,
   only `.env.example`, so the Places dry-run cannot run.
2. Re-run the read-only hungryconsti dry-run from the merged PR #68 application
   revision `056cfdda1de4b697bf4c4f4ae4a0dc88cb982abe` on develop, then promote
   develop to main as a reviewed pull request. The merge is a
   Production deployment and needs owner authorization at that moment.
3. Close the MapLibre D6 FPS derogation on a machine with a real GPU: local
   throwaway PostgreSQL, build with `NEXT_PUBLIC_PLACES_BENCHMARK=1`, then
   `npm run places:measure-globe`. The Phase I RTX 5090 evidence validated the
   Three.js runtime and does not transfer to MapLibre.
4. Use the consolidated baseline for future PRs; do not reintroduce duplicate desktop/mobile E2E executions without a real device-specific behavior.
5. Reload extension 4.2.6 from `C:\tmp\insta-saved-sync-v4.2.6-db-first.zip`
   in the existing Chrome extension directory and run
   the documented stable develop Preview smoke.
6. Phase H remains blocked until Phase E VPS operational activation is separately authorized.
7. Spec `006` (Places v5 international addresses) remains blocked until an OpenAI
   key, an approved spend cap and an explicit caption-egress authorization exist.
8. Keep Phase E activation, H and J in separate changes; do not mix worker operations, deep analysis, Hermes or MCP work.
9. Branch and open a pull request for every change; never push to develop directly.

## MapLibre 2D + globe renderer — merged on develop

PR #57, squash `78b3bbf`, merged 7 August 2026. It supersedes the historical
Phase G Leaflet and Phase I Three.js renderers in
`src/features/places/components/places-map.tsx`. The historical Phase G and
Phase I status rows are deliberately left intact: they record the runtime that
was shipped and validated at the time, and Production still serves it.

The first-render budget passes. The D6 FPS budget does not: it was derogated,
not met. `HANDOFF.md` §7 holds the full record — what is proven, what is not,
why no better measurement exists in the agent environment, and the exact
procedure to close it. Change record:
`docs/changes/2026-08-03-maplibre-2d-renderer.md`.
