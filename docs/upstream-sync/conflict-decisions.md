# Conflict Decisions

This file records final Ergouzi decisions for CPAMC upstream sync.

Status values:

| Status | Meaning |
|---|---|
| `decided` | Final unless a future upstream change directly conflicts |
| `review` | Needs user or second-reviewer confirmation |
| `deferred` | Intentionally postponed |

## DEC-20260615-001: Maintain CPAMC as an Ergouzi management-console fork

| Field | Value |
|---|---|
| Status | `decided` |
| Area | workflow |
| Upstream base | `729df08` |
| Ergouzi source | `e1589dc` |

Final decision: Ergouzi uses
`aiman-labs/ergouzi-Cli-Proxy-API-Management-Center` as the management-console
fork. Changes are made directly on `main`; upstream is synced periodically but
is not the deployment source.

Review notes: Keep upstream as fetch-only. Do not propose PRs back to CPAMC for
Ergouzi-specific operations.

## DEC-20260615-002: Publish management.html from the Ergouzi fork

| Field | Value |
|---|---|
| Status | `decided` |
| Area | release |
| Upstream base | `729df08` |
| Ergouzi source | `e1589dc` |

Final decision: The CPAMC release workflow remains the path for producing
`management.html`. CLIProxyAPI downloads this asset from the Ergouzi CPAMC
latest release.

Review notes: Any upstream sync touching `.github/workflows/release.yml`,
`vite.config.ts`, or build output paths must preserve the server contract or
update the server fork in the same change set.

## DEC-20260615-003: Preserve filtered auth-file batch disable and page size 100

| Field | Value |
|---|---|
| Status | `decided` |
| Area | auth-files |
| Upstream base | `729df08` |
| Ergouzi source | `e1589dc` |

Final decision: Auth file management keeps Ergouzi's batch-disable operation
for the current filtered result and allows page size up to `100`.

Review notes: This is operational tooling for CPA account-pool management. If
upstream later implements similar batch actions, compare semantics before
replacing Ergouzi behavior.

## DEC-20260615-004: Release asset name must be management.html

| Field | Value |
|---|---|
| Status | `decided` |
| Area | release |
| Upstream base | `729df08` |
| Ergouzi source | `51b3f04` |

Final decision: The release asset consumed by CLIProxyAPI must be named exactly
`management.html`. GitHub release labels are not enough because the server
matches the asset `name` field.

Review notes: Keep `workflow_dispatch` on the release workflow so the tag can
be rebuilt manually when tag push events do not run.

## DEC-20260615-005: Treat account-pool operations as Ergouzi-owned UX

| Field | Value |
|---|---|
| Status | `decided` |
| Area | auth-files / quota |
| Upstream base | `729df08` |
| Ergouzi source | `c79feca` |

Final decision: CPAMC account-pool management UX is an Ergouzi-owned operational
surface. Preserve the CRUD-style filter list pattern: filters narrow the visible
list, batch actions operate on the current filtered scope, and dangerous actions
require second confirmation.

Review notes: Upstream UI changes can be adopted only after checking that they
do not regress filtered batch enable/disable/delete, quota search, quota
credential filters, operation-count labels, or large-list scrolling.

## DEC-20260615-006: CPAMC-only deploy refreshes static asset cache

| Field | Value |
|---|---|
| Status | `decided` |
| Area | deployment |
| Upstream base | `729df08` |
| Ergouzi source | `c79feca` |

Final decision: A CPAMC-only release updates the `management.html` asset and the
production static cache. It does not require a New API deploy, a CLIProxyAPI
image deploy, or a `cli-proxy-api` container restart.

Review notes: If the latest GitHub release is correct but production serves an
old page, refresh `/CLIProxyAPI/static/management.html` in the CPA container and
verify the served SHA-256. Do not change `config.yaml` or restart services just
to pick up a CPAMC UI-only release.

## DEC-20260620-007: Accept upstream Gemini CLI management removal

| Field | Value |
|---|---|
| Status | `decided` |
| Area | quota / oauth / visual-config |
| Upstream base | `v1.17.1` / `ed4124f` |
| Ergouzi source | `4653ae0` |

Final decision: CPAMC adopts upstream `v1.17.1` removal of Gemini CLI
management surfaces. Do not keep Gemini CLI quota cards, OAuth login labels,
visual-config endpoint toggles, quota store fields, or auth-file issue
injection paths when syncing this release.

Review notes: Preserve Ergouzi-owned Codex/Pro quota management and auth-file
batch operation UX while removing Gemini CLI-specific UI and config residues.
If CPA reintroduces Gemini CLI as a supported runtime later, treat it as a new
feature design instead of resurrecting stale pre-`v1.17.1` CPAMC code.

## DEC-20260713-008: Merge v1.18.3 concurrency fixes without replacing Ergouzi operations

| Field | Value |
|---|---|
| Status | `decided` |
| Area | quota / visual-config / providers / plugins |
| Upstream base | `v1.18.3` / `d3df9b07` |
| Ergouzi source | `sync/upstream-v1.18.3` |

Final decision: adopt upstream cache-generation invalidation, dirty-field YAML
writes, targeted provider APIs, and plugin install/config safety fixes while
preserving the Ergouzi-owned operational behavior around them.

Quota refresh keeps Ergouzi search and filters, scoped page/all refresh,
disabled credential refresh, concurrency limit `4`, progressive results, and
auth-file snapshot synchronization. Stale requests may finish, but their quota
state, notifications, and follow-up synchronization are discarded after the
cache generation changes.

Visual-config saves patch only dirty fields against current server YAML.
Ergouzi quota-governor, capacity-alert, and Codex plan-priority fields follow
the same rule, preserving untouched known values and unknown nested keys.

Sponsor provider changes use targeted create, update, and delete APIs. Clearing
a protocol removes only the visible Ergouzi sponsor entry; OpenAI clearing uses
its list index and does not delete hidden same-name providers. Multi-protocol
mutations remain non-transactional, so failures must refresh the snapshot while
preserving the original error.

Plugin installs keep source-aware polling and wait for the first settled store
row even when the backend reports that a restart is required. Official trust
requires both the official source and an official repository.

Review notes: future upstream syncs must retain quota generation tests, visual
config concurrency/unknown-key tests, sponsor mutation recovery, and plugin
trust/version-settling tests. A fully atomic sponsor mutation would require a
new backend transaction or stable-identity API and is deferred beyond this
sync.

## DEC-20260722-009: Keep FennoAI OpenAI configurations visible and editable

| Field | Value |
|---|---|
| Status | `decided` |
| Area | providers / FennoAI |
| Upstream base | `v1.18.5` / `6a6a22af` |
| Ergouzi source | `sync/upstream-v1.18.5` |

Final decision: FennoAI remains a three-protocol provider in CPAMC: OpenAI,
Codex, and Claude. OpenAI-compatible entries named for FennoAI are aggregated
into its resource so operators can view and edit configurations already
supported by the provider form. Preserve each normalized entry's backend
`sourceIndex`, and exclude FennoAI-owned entries from the generic OpenAI group.

Review notes: The upstream release definition and stated fix expose OpenAI, but
the new aggregation test retained the older two-protocol expectation. Keep the
test aligned with the visible form contract and retain malformed-row index and
group-deduplication regressions. If FennoAI OpenAI support is later removed,
remove the protocol, aggregation, persistence path, and tests together.

## DEC-20260727-010: Preserve Ergouzi auth operations and settle manual OAuth refreshes

| Field | Value |
|---|---|
| Status | `decided` |
| Area | auth files / quota refresh |
| Upstream base | `v1.19.3` / `21af5762` |
| Ergouzi source | `sync/upstream-v1.19.3` |

Final decision: Keep Ergouzi's multi-dimensional auth-file filters, page size
`100`, selected/current-filter batch operations, scoped page refresh, and
whole-pool backend Codex quota jobs while adopting upstream's OAuth manual
refresh action.

Manual refresh resolves the provider from the normalized auth file, sends the
backend refresh request, and then polls the auth-file inventory until refresh
state actually changes or a bounded timeout expires. The UI must not present
the PATCH acknowledgement as a completed credential refresh, and an unrelated
timestamp-only update is not sufficient evidence of completion.

Review notes: Provider inference must stay centralized so Codex, Kimi, xAI, and
future OAuth providers use the correct refresh route. Keep the polling bounded
and reuse the latest backend file snapshot rather than introducing a second
front-end quota cache.

## DEC-20260727-011: Preserve Home runtime log compatibility

| Field | Value |
|---|---|
| Status | `decided` |
| Area | logs / Home runtime |
| Upstream base | `v1.19.3` / `21af5762` |
| Ergouzi source | `sync/upstream-v1.19.3` |

Final decision: Keep runtime detection from Home/CPA response headers with the
`/nodes` fallback probe. Only CPA requires `logging-to-file` before loading
logs. Home `{logs: [...]}` responses are normalized into ordered lines,
pagination is completed up to the requested limit, and request-log downloads
retain the record's `home_ip` routing metadata.

Home database logs cannot be cleared from CPAMC, and CPA-only error-log file
operations stay unavailable in Home mode. Preserve the runtime notice,
localized recovery messages, and their responsive styles.

Review notes: Do not infer the file-logging gate from configuration alone.
Removing runtime identity silently disables a supported Home management
surface even when the generic CPAMC build and CPA-only tests pass.

## DEC-20260807-012: Adopt the v1.22.2 redesign without weakening Ergouzi operations

| Field | Value |
|---|---|
| Status | `decided` |
| Area | auth files / quota / config / providers / logs |
| Upstream base | `v1.22.2` / `f60c8ca` |
| Ergouzi source | `sync/upstream-v1.22.0` |

Final decision: adopt the complete upstream `v1.22.2` release, including the
new feature-oriented page structure, provider workbench, configuration editor,
quota timeline, and single-file build changes. Reapply Ergouzi behavior at the
new ownership boundaries instead of retaining the deleted legacy page modules.

The quota page includes disabled credentials, supports page sizes through
`100`, refreshes the current page directly with global concurrency `4`, and
uses the CPA backend job for every Codex credential in a whole-inventory
refresh. Results are published progressively, drained terminal jobs reconcile
the targeted auth snapshots only after the backend terminal state is confirmed;
local polling failures retain the reconciliation context without treating a
possibly running remote task as finished. Quota errors remain available to auth-file
error filtering in the current UI session.

Quota refreshes now reconcile authentication metadata in the background and
merge only the credentials targeted by that refresh. Unchanged snapshots keep
their existing object and list references, so 401 governance and automatic
disablement remain visible without entering whole-inventory loading or
redrawing unrelated cards. Whole-pool jobs retain a job-bound reconciliation
context in the global job store until the matching terminal job has synced, so
leaving and returning to the quota route cannot lose the final metadata update;
duplicate route effects share the same in-flight snapshot request. Target-level
request ordering and mutation versions prevent an older snapshot from
overwriting a newer refresh or enable/disable result; affected targets retry
against a fresh backend snapshot instead. Whole-inventory requests participate
in the same start-order guard, so a late stale list response cannot replace a
newer targeted commit. Transient targeted-list failures retry within one
three-attempt budget, while concurrent whole-list loads keep loading and error
ownership with the newest request. Whole-list requests also capture the target
status-mutation epoch and retry within three attempts when an enable/disable
commit crosses the request. If terminal-job reconciliation wins the race
against the page's first inventory load, that full `/auth-files` response is
allowed to establish the base inventory once; later targeted syncs retain the
strict no-unrelated-additions merge rule.

The auth-file page preserves import options, import-time and priority sorting,
error/success-count/Codex-plan filters, quota details, bounded manual-refresh
polling, and page-scoped selected-item operations. Batch status changes exclude
credentials whose manual refresh is active. Search includes operational
metadata but never the backend `account` field because API-key credentials may
store the raw secret there.

Visual configuration keeps quota-governor, capacity-alert, and Codex
plan-priority fields in the new section registry and dirty-field YAML merge.
Provider updates use backend list indexes to disambiguate duplicate identities,
preserve unknown fields, and retain hidden sponsor entries. Home log runtime
support and source-aware plugin polling remain supported.

The release-gate retarget also adopts the Codex timeline lane selection fix and
the complete Infistar provider integration. Infistar-owned OpenAI-compatible
entries are excluded through the same centralized generic-provider classifier
used by existing sponsor providers, preserving the fork's duplicate-identity
and hidden-entry behavior.

Review notes: keep the 1600-credential inventory/concurrency regressions, four
locale key parity, config-field registry parity, provider duplicate-index
tests, Home log compatibility tests, and the release asset contract as gates
for later upstream redesigns.

## DEC-20260827-013: Adopt v1.22.9 provider updates without duplicating sponsor entries

| Field | Value |
|---|---|
| Status | `decided` |
| Area | providers / config / quota presentation |
| Upstream base | `v1.22.9` / `d249ff00` |
| Ergouzi source | `sync/upstream-v1.22.9` |

Final decision: adopt the complete official `v1.22.2..v1.22.9` release diff,
including the temporary sponsor visibility mechanism, BestProxy configuration
link, APIMart documentation assets, quota typography normalization, Claudeapi
display-name correction, Codex User-Agent update, and Claude fingerprint-profile
configuration.

When a sponsor brand is temporarily hidden, its protocol configurations remain
available through the generic Gemini, Codex, Claude, and OpenAI-compatible
groups. Preserve Ergouzi's centralized generic OpenAI classifier and backend
`sourceIndex` semantics: FennoAI and QiniuCloud entries are excluded from the
generic group while their dedicated sponsor cards are visible, and included
only while the matching sponsor brand is hidden. This prevents duplicate cards
without making already configured endpoints unreachable.

The configuration sponsor hint keeps upstream's link contract and uses a
`22px` desktop spacer so neighboring inputs remain aligned. The spacer is
removed in the single-column mobile layout. Newly introduced source comments
remain English; localized product copy and provider names are unchanged.

Claude and Claude API key forms use the backend `fingerprint-profile` contract.
The empty/default value preserves caller-owned prompts and headers; the explicit
`claude-code-cli` value opts into that request fingerprint. Saving the default
also removes the deprecated `experimental-cch-signing` field while preserving
unknown provider fields.

Review notes: future sponsor-visibility changes must test both visible and
hidden states for each protocol. Do not replace the shared generic-provider
classifier with name-only filtering or discard backend indexes during
normalization.

## DEC-20260924-014: Compose v1.24.2 with Ergouzi lifecycle contracts

Status: decided. Upstream commit: `4530da271ba2e89810d4dccebc57f3091afa590a`.

Retain backend index selectors and unknown provider fields across the new Meta
provider API. A duplicate-identity regression verifies only the selected entry
changes. Keep generic provider classification, hidden-sponsor fallback and
source indexes; adopt upstream removal of obsolete sponsor modules.

Compose upstream identity-based quota caches with Ergouzi physical-file
invalidation. Compare job session generations by value, check each file before
commit, and consume result sequence numbers even when an invalidated target is
skipped. Preserve backend statistics and inventory reconciliation, bounded
concurrency, disabled-account visibility, batch actions and 100-item pages.

Use one config parser and the real baseline for AST-preserving serialization;
retain dirty-only governance fields and unknown YAML content. Keep upstream
search/clear controls and new quota providers. Preserve the bounded grid and
fix mobile search flex-basis when the toolbar changes to a column.

Local UI verification used 160 synthetic accounts: 100-item bounded scroll,
search, quota refresh and governance controls; light/dark desktop and 390x844
mobile rendering. No live account mutation was used. Full job lifecycle across
a target plus unrelated account edit remains a useful follow-up integration
test; pure result-batch tests cover partial/all invalidation and replay.

## DEC-20260930-015: Adopt v1.25.0 with Ergouzi governance contracts

Status: decided.

Adopt the v8 management/config API and upstream log workspace. Normalize saved
v0/v8 full management URLs to the connection base, then use v8 only. Preserve
backend-declared plugin extension paths without rewriting them to v8.

Replace legacy provider-list index mutations with v8 group/credential source
identity. Retain unknown fields, exact duplicate selection, stale-selection
rejection, hidden-sponsor fallback and multi-key sponsor preservation. Replace
obsolete helper-only concurrency tests with API-level v8 regressions.

The hook and exported visual-config serializer share one implementation. Keep
upstream draft recovery, rebased payload AST and stale-list guards, while
retaining dirty-only governor fields and plan priorities at their existing
paths. Correct capacity search-index paths to the real nested backend layout.
Retain account batching, bounded grids, disabled visibility, quota job session
isolation and captured-connection cancellation. Preserve Home log normalization
and runtime-specific file-logging gating alongside the upstream cursor viewer.

The release artifact remains a single HTML file. This candidate was verified
against synthetic browser fixtures, not production or real credentials.

PR #29 review follow-up (2026-10-01): preserve Home's timestamp `after`
protocol independently of CPA opaque cursors. Retain the timestamp across empty
incremental pages and merge node metadata with incremental logs; reset both
on connection/runtime changes. Preview and download request logs with the
associated `home_ip`, retaining cancellation. Home reads do not require file
logging; Home clear and unsupported error-file listing remain unavailable,
with live runtime checks before both confirmation and mutation.

The complete verify suite passed 1308 tests plus lint and the single-file build.
Synthetic Home browser checks verified disabled file logging, after polling,
empty-page retention, preview/download node routing, and no clear/error-list
requests. This is not a live Home or production acceptance claim.

PR #29 provider follow-up: row-level Base URL edits must not rewrite a shared
v8 group address. For a multi-key group, split around the selected credential
into prefix, edited and suffix groups, retaining flattened credential order.
Clone raw policies and null inheritance; keep unaffected sibling routes and
keys exactly. Generate unique group names and remove only selected credential
response metadata. A single-key group and OpenAI group-level edits retain
their existing behavior. Seven provider families have change/clear regressions,
plus duplicate keys, name collisions and first/middle/last position coverage.
Full verification passed 1324 tests and a single-file build; focused final lint
passed without warnings after removing an unused test binding.

## DEC-20261008-016: Adopt v1.25.6 with Ergouzi lifecycle contracts

Status: decided.

Adopt the official v1.25.0 to v1.25.6 release delta. Retain name/authIndex
mutation identities, connection revisions, import options, batch actions and
bounded quota concurrency. Adopt synchronous single-account refresh and remove
obsolete polling. Initial quota state renders before optional enrichment; each
worker awaits enrichment so slow metadata cannot bypass the four-account limit.
Every queued status mutation checks its captured connection before issuing PATCH.

Preserve the shared visual-config serializer, dirty validation, governance and
baseline protection while adopting ICE and server additions. Preserve reset detail
and expose Codex credit fields. Add fallback English translations for fork-only
Vietnamese and Korean keys; native Vietnamese/Korean translation of these keys remains deferred.
Keep canonical status messages and the structured provider resolver.

The status target resolver and batch worker exchange full name/authIndex identity
keys; a filtered snapshot must never expand to invisible same-name credentials.


## DEC-20261015-017: Compose v1.26.4 settings and OAuth with fork isolation

Status: decided for the validated release candidate; no release or deployment.

Apply the exact v1.25.6 to v1.26.4 release delta; preserve the squash-integrated
baseline. Adopt upstream setting rows and OAuth feature layout. Retain the fork
quota-governance tab and three plan-priority inputs using the new field primitives.
Remove obsolete switch-project/preview-model controls and parsing. Move Antigravity
credit settings to Advanced and remove duplicate search entries. Preserve visual
serializer dirty validation, baseline protection and opaque/unknown document data;
the backend remains authoritative about valid configuration sections.

Retain structured Team resolution: aggregate Team includes Bug, K12 and Regular;
filename labels never override persisted structured identity. Preserve full
name/authIndex mutation targets, filtered batch boundaries, priority PATCH,
synchronous single-account refresh, bounded enrichment and cancel confirmation.
Retain disabled account visibility and fork quota controls alongside new plugin
quota cards and Claude usage rendering.

Capture the connection revision before plugin quota discovery; check before the
legacy plugin POST and after its response. Vertex imports own a cancellable attempt,
synchronously invalidate on base/key/auth changes and suppress all late state,
notification and credential-count effects. Plugin OAuth discovery resets and
refetches on same-base key/auth changes and rejects stale success/error responses.
Regressions execute the actual hook bodies without adding a DOM framework.

Legacy quota discovery also requires the backend's effectiveEnabled flag. Disabled
plugins cannot shadow an enabled provider match or become the sole fallback route;
request-level regressions cover both cases after GitHub review identified the gap.

Compose six locale trees, preserving fork keys and adopting upstream changes.
Retain existing English fallbacks for untranslated fork-only Vietnamese/Korean
keys. Keep hash routing, version injection and a single inlined dist/index.html;
dist is generated evidence, not committed source. All application APIs use v8
management paths; no v0 data fallback is added. Validate against the paired CPA
candidate plus explicitly synthetic OAuth/quota fixtures, never real credentials.

## DEC-20261031-018: Compose v1.27.0 login, routing and quotas

Status: local candidate; no merge, release or deployment.

Apply the exact official v1.26.4 to v1.27.0 delta to the squash-integrated baseline.
Adopt login reveal/redirect, SIWC, routing and quota changes while preserving
connection revisions, runtime-kind detection, account name/authIndex targets,
filtered batch scope, quota governance, bounded enrichment and priority controls.
Credential field writes keep the backend's existing name contract; runtime-only
entries remain locked. Do not invent an authIndex field unsupported by that API.

Storage v2 retires pre-v2 remembered login credentials without decoding/migrating
them; users must re-enter their management key. The new format is reversible
obfuscation, not cryptographic encryption. Do not represent browser storage as
protection against same-origin scripts. Old persisted credentials stay retired
when rolling back; recovery is a fresh login with the existing management key.

Preserve approved auth/quota badge assets and the Pro platinum tier, adding Pro
Max without downgrading Pro. Merge locale trees from the explicit upstream delta,
retaining fork keys; untranslated fork-only Turkish keys use English fallback,
matching the established Vietnamese/Korean policy. Native fallback translation is
deferred, not claimed complete.

Keep hash routing, version injection, pinned Bun 1.4.3 and the single inlined
management.html artifact contract. All application APIs remain v8-only; do not
add v0 data fallback. CPA v8 is required; new v1.27 endpoints should be enabled
only with the paired v8.0.48 host. Upgrade CPA before refreshing the panel; rollback
the panel before an older incompatible host. The public repository contains no
private operations facts. Isolated loopback fixtures cannot prove real OAuth,
quota-provider access or an installed production plugin.

## DEC-20261107-019: Compose v1.27.3 OAuth entries and preserve quota presentation

Apply the complete official `v1.27.0..v1.27.3` delta. Multi-entry plugin OAuth
metadata is decoded once and rendered as untrusted React text or attributes;
only declared identifiers may provide entry metadata. Disabled providers cannot
shadow enabled providers, and discovery/result publication remains fenced by
the current connection revision. New backend capabilities require the paired
CPA `v8.0.58` candidate; deploy the host before refreshing the panel.

Retain the approved downstream Pro flagship/platinum style, full card-tier
surfaces, initial tier resolution and previous tier during loading/error states.
The upstream jade palette and removal of tiered card surfaces are intentionally
not adopted. These are presentation decisions, not upstream defect fixes.

Compose AIcodemirror with existing source/index mutation identity and the
temporary hidden-sponsor rules. Generic provider groups still retain hidden
brand entries while excluding AIcodemirror entries from duplicate display.
Merge the locale trees structurally and retain downstream keys. Preserve hash
routing, version injection and the single inlined `management.html` contract.
Real OAuth/provider writes are not proven by synthetic or static checks.

## DEC-20261115-020: Compose v1.28.0 layouts and account controls with fork ownership

Status: candidate. Merge, publication and production acceptance are separate facts.

Apply the complete official v1.27.3..v1.28.0 delta (43 commits / 151 paths) to the
squash-integrated fork. Adopt persistent Even rows / Stacked / Compact layouts,
independent quota timelines, model-catalog synchronization and model-rule draft
workspaces. Shared renderers retain downstream filter/sort/pagination, fixed bulk
mutation scope, manual credential refresh, quota-only refresh, status toggles,
optional reset details and connection/auth-revision fences.

Retain approved Pro flagship/platinum and full card-tier surfaces, initial tier
resolution and previous tiers while loading/error. Compact details toggles compose
with those surfaces; they do not replace the fork's tier classes. Structural locale
merges retain downstream keys. Retire only the unused provider-placeholder keys
whose replaced model-rule controls no longer consume them. New comments stay English.

Adopt OAuth login proxy entry using the existing server POST-body contract; never
persist proxy secrets or put them into query strings. Built-in and plugin login
results remain bound to their connection and declared provider/source. The plugin
store refactor carries the downstream install-settlement predicate into its new
hook, including disabled installs and expected versions, while mutations lock store
installs. Installed plugin libraries and production enablement are not changed.

Codex credit-overage is an account-user write-only setting, initially unknown and
changed only after explicit selection/save. Preserve account/user identity, shared
credential locking, ambiguous-write state and stale-connection protection; no real
account setting is changed by source or synthetic UI verification. Claude grant
selection remains explicit and confirmed; no upstream reset is redeemed in tests.

Keep v8 management API, existing capability/session/error events, hash routing,
version injection, pinned Bun1.4.3 and one public management.html with no dependent
assets. Pair with the CPA v8.0.73 candidate and verify affected browser routes.
Deploy the host before refreshing the static asset; panel refresh does not restart
CPA. Retain the old panel and host as distinct rollback artifacts. Synthetic tests
and screenshots do not establish real provider OAuth/quota-write acceptance.

Delivery workflow alignment: remove the legacy webhook notification job from the
component artifact workflow. Artifact build/publication jobs remain unchanged.
The coordinator sends the separately authorized canonical bot release/deploy
receipts once each and verifies their message IDs, avoiding duplicate mass pings.

## DEC-20261126-021: Reconcile upstream v1.29.2 with protected behavior

Status: `decided`. Official delta: `v1.28.0` / `3d893ec88938c3ceef200a15be6af8cf972564b3` to `v1.29.2` / `3866a16878b04c19627ef0db06a33f5cd79878cf`.

Reconcile the complete release delta with all four hybrid protection clusters.
Preserve quota tier colors/legend and last known tier state. Native group edits keep
member inheritance, unknown metadata, original group order, ETag and captured
connection identity. Keep Fenno's three protocol bundle and hidden-brand behavior
while adopting upstream workbench claiming and grouped editor changes.

Carry credential status behavior into the extracted module: select immutable
identities, never broaden same-name selection, cap requests at four workers, stop
queued writes on connection change and isolate stale settlement. Retain refresh
locking. Keep visual YAML draft/rebase lineage and conflict errors; adopt upstream
payload.replace/OAuth validation without swallowing errors. Structural locale
merges retain downstream keys; new untranslated values use English fallback.

Keep v8 endpoints, hash routing, pinned Bun1.4.3, version injection and the single
public management.html contract. Pair with CPA v8.1.6; host deployment precedes
static refresh. No provider accounts, OAuth grants or quota writes are exercised by
synthetic verification. Artifact, browser, latest-head review and production checks
remain separate evidence and must not be inferred from this candidate record.

## DEC-20261128-022: Drop the CPAMC-F003 dependency on the removed Codex Invite plugin

Status: `decided`. Registry-only change; no code or release behavior changes.

The Codex Invite plugin (`aiman-labs/ergouzi-cpa-plugin-codex-invite`,
INVITE-F001) stopped maintenance on 2026-11-04; on 2026-11-29 it was removed
from production CPA together with its plugin store source, and its repository
was archived. CPAMC-F003 therefore no longer declares a dependency on it.
Source-aware plugin identity stays protected by the existing CPAMC-F003
invariant that the same plugin ID from different sources remains
distinguishable; the plugin store now lists only the official source.

## DEC-20261202-023: Reconcile upstream v1.29.3 with protected behavior

Status: decided. Exact official delta: `v1.29.2` / `3866a16878b04c19627ef0db06a33f5cd79878cf` to `v1.29.3` / `7e7f17f4953224cbd54953e0b6d1899f8a96bc0a`.

Adopt upstream connection-revision, conditional ETag writes, bounded log previews
and timestamp-aligned dashboard buckets while preserving fork v8/Home behavior.
Auth deletion captures only the currently filtered selectable names, never a
wildcard delete-all request; retain current-page selection and all fork filters.
Import transformations retain options and check connection identity before upload,
after the upload response and after list refresh.

Provider edits remain inside the fresh-snapshot conditional mutation. Splitting a
middle credential keeps its original position, sibling order, inherited settings
and unknown fields. Keep Home runtime metadata and home_ip for abortable streamed
log previews, with the upstream 2 MiB limit. Dashboard alignment retains provider,
endpoint and key deduplication. Quota page refresh and all-credential refresh stay
separate actions; keep lazy reset-credit loading and refresh credits after an
explicit successful reset. Preserve single-file management.html and hash routing.

The upstream optional browser test skips remain explicit; local browser/API
checks are separately recorded and do not claim real provider or production
acceptance. Pair with CPA v8.1.11 before production panel refresh.

Classification of checker-reported unregistered upstream surfaces: provider auth,
catalog/session routing, SDK protocol/ABI types and general management/layout,
storage, localization and diagnostics remain inherited upstream behavior. They
are not new downstream-origin features. Cross-cutting auth/plugin/payload/config
invariants above apply where those inherited paths interact with protected
clusters; the full release delta and complete regression suite cover the broader
integration. No new downstream feature ID or business root is introduced.

## DEC-20261223-024: Reconcile upstream v1.29.9 with protected behavior

Status: `decided`. Exact official delta: `v1.29.3` / `7e7f17f4953224cbd54953e0b6d1899f8a96bc0a` to `v1.29.9` / `98adea3111c90721ad458d7c9b547376e2829b9e` (25 commits / 167 paths).

Adopt upstream v1.29.4 through v1.29.9 changes—including Prussian blue theme tokens (`--primary-solid`), SIWC/credential recovery prompts, Codex manual reset credits, Google Ultra SIWG OAuth and monthly quota parsing, ModelGo quick-fill provider, APIKEY.FUN endpoint updates, SystemPage model search/copy, routing session-affinity rebind policy (`routingSessionAffinityRebindOn`), multi-document YAML stream preservation, LAN discovery alignment, inbound request body limit, upstream TLS handshake timeout, SSE pre-first-token heartbeats, model catalog sources, and log filter/parse refactoring—while preserving all four protected Ergouzi feature clusters (`CPAMC-F001` through `CPAMC-F004`).

Preserve fork-owned behavior across conflicted surfaces:
- `src/styles/themes.scss` and `ToggleSwitch.module.scss`: adopt upstream Prussian blue tokens (`--primary-solid`, `--primary-solid-hover`) while retaining fork `--action-secondary-*` and `--switch-off-*` custom properties.
- `src/features/authFiles/logic.ts`: retain fork search metadata fields (`note`, `authIndex`, `status`), `resolveAuthFileDeleteTargets` frozen-snapshot deletion, and `sortAuthFiles` re-export while adopting `normalizeQuotaProviderKey` and `matchesAuthFileSearchPrepared`.
- `src/features/logs/LogsPage.tsx`: retain `home_ip` propagation (`logBuffer.requestLogHomeIpById[byRequestId]`) inside the upstream `useCallback` wrapper for `openErrorLog`.
- `src/types/visualConfig.ts` and `src/hooks/useVisualConfig.ts`: retain fork `quotaAutoDisable*`, `quotaCapacity*`, and `routingCodex*PlanPriority` fields and exported standalone `parseVisualConfigValuesFromYaml`/`applyVisualConfigValuesToYaml` helpers while integrating upstream `routingSessionAffinityRebindOn`, `readConfigBoolean`, `validateConfigStream`/`splitConfigStream`, and `serializeConfigHead` multi-document tail preservation.
- `src/i18n/locales/*.json`: structural three-way merge preserving all downstream fork keys with zero semantic key conflicts.
- `tests/*`: keep 7 canonical config tabs (including fork `quota` tab), adopt upstream 9 connectivity anchors (`advertise-management` removed), and reflect 4 visible quick-fill partners (ModelGo, FennoAI, QiniuCloud, AiCodeMirror; APIKEY.FUN remains hidden) plus Kimi registration link.

Keep single-file `management.html` build contract, hash routing, and v8 management API. New upstream capabilities (Google Ultra, ModelGo, credential recovery, SystemPage model search, routing rebind policy, catalog source editing) remain inherited upstream behavior, not new downstream feature IDs. Pair with compatible CPA release before production static refresh.
