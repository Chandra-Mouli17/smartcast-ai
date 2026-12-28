# SmartCast AI security architecture

## Phase 10 connected demonstration

The connected routes use Supabase Auth, a server-only session cookie, an active account, live session checks, doctor TOTP and patient-specific RLS. The operator assigns roles and relationships outside the web app. The previous sections describe the separate public simulation and the longer-term production design. See [connected demo](CONNECTED_DEMO.md) for the implemented controls and limits.

## Phase 07D and the target system

The current repository serves one Next.js application and a shared design system. Patient navigation stays within the patient shell. Protected-demo clinician pages use the nested `/doctor/(clinical)` layout. Both portals share the identity demo adapter. Governance permissions belong to authorized backend roles.

**Simulated access controls do not establish production security.** Demo sessions, policy inputs, sample identities and bundled data are visible to the browser. Direct clinician URLs serve a generic sign-in screen before any authorized demo content is shown. The patient preview remains public for fictional data. Client checks, route names, robots settings and unlinked pages provide no protection for real records.

### Doctor Portal clinical patient reads

The clinical workspace checks the current adapter-resolved doctor session before projecting directory rows or fetching a clinical profile. Verified and active status, explicit permissions and a single active care relationship are required. Medical information, telemetry, treatment, follow-ups, activity and alerts use their own resource permissions. Alerts also require an authorized recipient. The fixed telemetry is restricted to its configured fictional patient and device. Unknown and unauthorized profile identifiers show the same result. The directory omits emergency contact details, full dates of birth and medical history.

Phase 08B.1 separates the overview projection from detailed Patient View. The workspace re-resolves the current clinician session and enforces `patient-view.read` independently, then checks permissions on the Patient View surface for medical, treatment and follow-up data. Unknown, revoked, unassigned and duplicate selectors return a generic denial. The detailed view retains the clinician session and contains no mutation controls.

Navigation sends only the internal demo identifier as the route subject, in the overview path or the existing Patient View selector. Both links disable prefetching. Searches, filter values, record details, and notification read state stay in memory. Server-rendered route responses contain the generic gate and route parameters. Production requires server authentication, permission and relationship checks on each request, resource ownership checks, database RLS and audit logging.

### Phase 08C analytics and CSV

The clinical workspace resolves the current doctor session and checks clinician entry, patient read, telemetry read and the active care relationship before loading a scoped history. The assigned-patient selector comes from the same policy. The service verifies the fixture's patient-device mapping and shares the scoped rows across the chart, table, statistics and CSV. Analytics links carry only the internal patient selector and disable prefetching for patient-specific destinations. Search terms and range values stay in memory.

CSV export repeats authorization and range validation before creating a local Blob. The filename and file omit patient and device identifiers. Fields encode missing and invalid samples explicitly, quote text and neutralize formula-leading strings. The app revokes the download URL and keeps no copy. A downloaded file is controlled by the browser and the user. For real records, secure exports would require backend authorization, audit, and data-governance controls.

### Phase 08D read-only reviews

Each review checks the active verified clinician, current session, patient read permission, active relationship and either `records.read` or `diary.read`. Each document action repeats the records check and looks up the exact document ID within the authorized patient's fixtures. Symptom comparison also repeats `telemetry.read` and the existing patient-device mapping checks. Unknown and unauthorized subjects receive the same generic denial. Clinical values and search terms remain in memory.

Downloads and preview images use existing public, same-origin fictional assets. The frontend gates review actions, while the asset URLs themselves are public. Real documents require authorized private object delivery, relationship and ownership checks on every request, database RLS and an audit trail.

### Phase 08E clinical documentation

Reads and writes recheck the adapter-resolved clinician, current session, active care relationship, known patient and action permission. Draft edits, discard, finalization and amendment also check resource ownership and authorship. Draft version and treatment predecessor checks reject stale writes. A scoped submission token prevents duplicate application of successful commands. Audit and write attribution use the authenticated clinician reference. The editable treating-clinician field describes the treatment plan only.

Clinical data and action records are kept in memory for the clinician session. Expiry, sign-out, account replacement and demo reset clear the workspace. Unsaved forms prompt before closing the editor, following a portal link, or unloading the page. Patient View excludes clinician mutations and draft access. A production system requires server-side authorization, durable versioned transactions, database RLS, an auditable identity source and independently governed patient visibility.

### Phase 08F timeline and read-only Patient View

The timeline gate requires an active verified clinician, a known patient with an active relationship, and explicit patient and timeline permissions. The existing care, review, alert recipient and follow-up checks still apply before the aggregator receives source data. Patient View uses an independent read allowlist with no timeline, internal notes, alerts or mutation grants. Its service returns patient-facing baseline details and bounded mapped telemetry. It neither creates an authenticated patient session nor calls patient write operations.

The routes carry the fictional patient reference only. Filters and clinical content stay in memory, and a fresh page starts without a clinician session. Production requires server-enforced source and relationship checks, resource ownership, database RLS, durable event attribution and an explicit patient visibility policy.

### Phase 08G clinical alerts

The session-scoped service checks the verified doctor, patient ownership, active relationship, read access and intended recipient before returning an alert. Each mutation additionally checks the applicable permission, confirmation, expected history version and unique submission token. A backup must be an eligible verified clinician with an active assignment to that patient. Delivery, read markers and clinical actions have independent records. Sign-out, expiry, reset, account replacement and reload dispose the workspace.

The patient notices service authorizes the patient-facing fixture independently. The public preview uses a fictional baseline and has no clinical workspace access. Clinical action text stays out of notification previews, patient notices, timeline summaries, URLs and persistent storage. Production requires server authorization, approved recipient policy, transaction-safe transitions and a durable audit and delivery system.

### Phase 08H appointment authorization

The scheduling service checks the authenticated actor and resource owner on each read and command. Doctor management requires an active verified account, assigned clinician and active relationship. Patient requests require the patient's own reference and explicit request permission. The public preview and Patient View are read-only. A separate patient-facing baseline excludes clinician edits and operational history. Appointment notices are scoped to the authorized rows and have independent session read markers.

### Phase 08I report access

Language selection uses a validated code in `smartcast.language`. It is independent of role, session and patient selection. The catalogs and fonts ship with the application. The provider sends no patient content to a translation service. Translated labels are presentation data. Authorization checks use the original identifiers, relationships, permissions and expiry. Localized PDF rendering runs before the final download authorization check.

Report generation requires the current verified clinician, an active care relationship, patient access, reports.read and every selected source permission. The service binds a random reference to a patient and clinician session. Reopening checks the same permissions. Downloads also require reports.export and a final authorization check after asynchronous PDF generation. Patient View has neither report permission.

Snapshots remain in memory until the clinical workspace is disposed. PDF and CSV exports use local blobs and reference-only filenames. CSV text escapes quotes and spreadsheet formulas. The patient-facing lab sample has an explicit owner and the existing Medical Records preview and download path. Generated clinician reports never enter the patient record. Real sharing requires server-side authorization, private storage, recipient checks, secure delivery, retention policy and durable audit logging.

```mermaid
flowchart LR
  Public["Public website"]
  Patient["Patient Portal"]
  Doctor["Doctor Portal"]
  Identity["Proposed Supabase Auth"]
  BFF["Portal servers / BFF"]
  API["Medical API and authorization"]
  DB["Private PostgreSQL with RLS"]
  Files["Private document storage"]
  Audit["Security audit trail"]
  Public --> Patient
  Public --> Doctor
  Patient --> BFF
  Doctor --> BFF
  BFF <--> Identity
  BFF --> API
  API --> DB
  API --> Files
  API --> Audit
```

Possible future hosts include `smartcastai.com`, `patient.smartcastai.com`, `doctor.smartcastai.com` and `api.smartcastai.com`. These names are illustrative. Keep one codebase initially. Independent deployments can reuse the domain contracts and UI while giving each portal its own same-origin server and host-scoped session.

## Sign-in, verification and session lifecycle

- `/patient/sign-in` preserves the simulated PIN and patient registration flow. `/doctor/sign-in` uses a clinical demo phone challenge. `/login` chooses a portal. The old role query remains a UI shortcut. It cannot assign a role.
- Doctor access requests create a pending demo applicant only. Approved, pending and suspended accounts are pre-seeded. The mock issues an object registered to one adapter instance, resolves it against private in-memory state, and accepts only the current unexpired reference. This is a simulation and uses publicly documented fixtures.
- Demo sessions expire after 30 minutes. A fresh sign-in invalidates the prior instance. Sign-out, explicit demo reset and expiry clear session-scoped medical services, in-progress workspace data and the telemetry simulator. Reload restores only fictional fixtures. Preferences may stay in browser storage. No demo medical state or session is stored in browser persistence.
- Future doctor onboarding follows invitation or application, identity and professional credential verification, approval by an authorized administrator, backend role assignment, mandatory MFA enrollment, and clinical access. Suspension or revocation removes access and closes clinical subscriptions. Pending or suspended status alone does not authorize anything. See [Supabase Auth MFA](https://supabase.com/docs/guides/auth/auth-mfa).

## Permission and relationship policy

| Capability | Patient | Doctor | Admin |
| --- | --- | --- | --- |
| Medical information and telemetry | Own approved resources | Active assigned patient, within scope | None by default |
| Medical records and symptom diary | Read and manage permitted own entries | Review assigned patient entries | None by default |
| Treatment and follow-up | View instructions and dates shared with the patient | View and manage assigned patient information | None by default |
| Patient directory and clinical observations | None | Assigned patients only, create attributed observations | None by default |
| Clinical alerts | Patient-appropriate alerts explicitly addressed to the patient | Review and acknowledge assigned alerts when addressed | None by default |
| Read-only Patient View | Own patient portal separately | Scoped read-only projection using clinician identity | None by default |
| Governance | None | None by virtue of being a clinician | Doctor verification, account governance, care relationship administration, device registration and audit review |

`authorize` denies by default. It takes an identity-adapter-resolved session, explicit action, requested surface, a patient identifier derived from the resource owner, and care relationships. Session validity, trusted role, active account, clinician verification, permission and patient association all matter. A patient must own the resource. A doctor must have exactly one applicable active relationship. Pending, revoked, missing or ambiguous relationships deny. In production the API must resolve the owner from storage before authorization, including linked objects such as device packets, documents, alerts and attachments. Caller-supplied IDs select a resource only.

The demo checks pending, active and revoked links against fictional patients. The only exposed sample link points to the assigned patient. Future linking candidates include patient-approved invitations with explicit scope and revocation, and verified clinical enrollment with documented patient consent. The exact workflow and exceptions require owner approval.

The Phase 08A dashboard applies this policy before displaying any patient, device, follow-up or activity entry or calculating totals. Alert previews additionally check the recipient and current assignment. Read markers are local to the session and remain separate from clinical acknowledgment or resolution. The browser still contains fictional fixture definitions. See [Doctor Portal architecture](DOCTOR_PORTAL_ARCHITECTURE.md).

## Proposed production contract

- Centralize identity in the proposed Supabase Auth service. Portal servers establish sessions and verify identity on every protected request using the established provider SDK. Validate token signature, issuer, intended audience and expiry against server configuration. Load current account and role assignments from trusted server data. Enforce doctor MFA assurance for clinical access and every sensitive API operation. See [Supabase JWTs](https://supabase.com/docs/guides/auth/jwts) and [server authentication](https://supabase.com/docs/guides/auth/server-side/creating-a-client).
- Use HTTPS/TLS for portal, API and storage traffic. Prefer opaque portal session handles in host-only, Secure, HttpOnly cookies with an appropriate SameSite policy, narrow scope and no parent-domain sharing. Store provider credentials on the server. Define idle and absolute expiry, rotation on authentication and privilege changes, server-side revocation, refresh error handling and logout. Reevaluate relationship and account state after role, consent or assignment changes. Invalidate caches, streams and outstanding authorizations according to the revocation policy. See [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
- Prefer same-origin browser endpoints per portal. For cookie-authenticated mutations, require an anti-CSRF token and verify the request origin before processing. Keep GET read-only. If a browser-to-API cross-origin exception is approved, enumerate exact trusted origins, methods and headers. Credentialed responses require an explicit origin and must never use a wildcard. CORS is independent of authentication and authorization. See [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).
- Send every medical-data operation through a backend authorization service. Validate inputs and allowed fields, deny unexpected actions or relationships, return minimal authorized results, and use private/no-store response and cache policies for sensitive data. Apply per-account and request-class rate limits, validation and out-of-scope denial to sign-in, invitations, reads, uploads, mutations and alert actions.
- Store medical metadata in private PostgreSQL. Use least-privilege database access and row-level security as defense in depth. Private document storage requires explicit authorization for file creation, preview and retrieval, narrow short-lived transfer grants, validated file types and sizes, quarantine and an approved revocation model. Keep database secrets and privileged provider credentials in server-only secret management. See [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [storage buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals).
- Record access decisions, verification approvals, role changes, relationship grants/revocations, document access and clinical actions with actor, resource reference, action, outcome, server time and correlation ID. Restrict audit access and retention. Avoid putting medical content, session secrets or sensitive document metadata in logs, analytics, notification previews or URL paths.

## Threat model and decisions to approve

| Threat | Planned production control |
| --- | --- |
| Untrusted role hints or unauthorized role changes | Server-owned roles, explicit permissions and audited administrator approvals |
| Access to unrelated patient data | Ownership and current relationship checks per action, RLS, and filtered results |
| Stolen session, stale credentials or suspended access | Short-lived and revocable sessions, MFA, rate limits, and server checks on sensitive operations |
| Cross-origin actions or browser injection | Same-origin routing, CSRF checks, output encoding, a restrictive content policy and dependency review |
| Overexposed documents or alert previews | Private storage, minimized notification payloads, delivery-time recipient checks and minimal response bodies |
| Overprivileged admins or service accounts | Separate governance permissions, least-privilege identities, audit trail and reviewed exceptional access |

Before handling any real records, approve the portal deployment topology, enrollment and consent model, administrator approval process, MFA factors and recovery, session lifetimes and revocation strategy, document transfer and retention policies, and independent backend security verification. Clinical alert rules, staffing, escalation timing and governance remain separate approval decisions. See [Doctor Portal architecture](DOCTOR_PORTAL_ARCHITECTURE.md).
