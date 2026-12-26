# Smart Wallet architecture

## Phase 07A

Smart Wallet contains the patient identity summary, personal details and emergency contact, medical history, vital signs and read-only cast treatment. Four nested routes stay inside the existing five-item patient navigation. All examples are fictional.

## Data model

- `PatientMedicalProfile` combines a stable demo reference, registered phone, personal information, emergency contact, history, vital measurements and optional treatment. Registration supplies the fictional reference, name, phone and emergency phone. Wallet edits are independent of mock sign-in settings.
- Birth dates and treatment dates are calendar dates. Age is derived from the browser-local date. For birthdays on 29 February, age advances on 1 March in non-leap years.
- Seven history categories can contain several records. Each has an explicit status for empty lists. Adding or removing the final patient entry does not infer a negative finding. Allergies carry a reported reaction, surgeries accept a calendar date or year, and medication entries accept names and optional patient notes.
- Vital records retain the timestamp, source, numeric value and optional notes. Blood pressure keeps systolic and diastolic values together. Units are fixed by measurement kind. The latest value for each kind is selected by measurement time, including when a user enters an older value. The UI displays timestamps in local time and stores them as ISO UTC timestamps. For an adult demo patient, BMI is derived from height and weight and carries no interpretation.
- Treatment can contain a cast, injury, care team, follow-up, written notes and an associated device reference. Expected removal appears only if explicitly recorded.

## Service and privacy

`MedicalProfileService` defines the UI boundary. The in-memory implementation in `src/services/medical-profile.ts` publishes snapshots, validates edits and simulates loading and failure. Fictional fixtures are under `src/data/mock/`. The demo provider owns one adapter across client navigation. Reset, sign-out, sign-in and document reload discard temporary edits, including incomplete forms. Missing-information and default scenarios have independent working data within a session.

Wallet values stay in a JavaScript object in the current document. The UI sends no clinical data over the network or to local storage, session storage, cookies, IndexedDB or analytics. Existing appearance and language preferences keep their normal storage. Patient routes expose a public fictional preview. A clinical demo identity cannot use those routes as the patient. The separate Doctor Patient View retains the clinician identity, and the current application provides no production protection. See [Security architecture](SECURITY_ARCHITECTURE.md).

Vital measurements are manual demonstration records. They do not read from or write to the SmartCast telemetry provider. The ESP32-C3 Mini setup has one FSR, BME280, MPU6050 and optional battery telemetry. BME280 data describe the cast environment, including temperature, relative humidity and atmospheric pressure. Clinical body temperature, heart rate, blood pressure, oxygen saturation and respiratory rate come from separate measurement sources.

## Future access and integration

Patients may edit personal details and emergency contacts, report history, and add self-reported measurements. Clinician-recorded history, clinical vitals and cast care are read-only in the patient experience. In Phase 08, a verified clinician with an authorised patient relationship should be able to review patient entries, record or verify measurements, and update treatment and follow-up. Preserve the original authorship and add dated revisions and audit entries. A verified record should not be silently overwritten.

A future backend adapter must enforce authenticated identities, patient-to-clinician relationships, consent where applicable, database RLS, audit trails and validation on the server. Keep account changes in secured account management. Store measurements and treatment events with author, source and timestamps. Evaluate data retention, consent and handling of sensitive records before accepting real information.

## Phase 07B medical records

`MedicalDocument` holds the document date, added timestamp, category, optional provider and notes, source and optional typed attachment. The list sorts by document date descending and then by added time. Search is case-insensitive across title, category and provider. Detail selection and filters stay inside the Medical Records screen.

`MedicalRecordService` owns a client-side snapshot per demo session and uses deterministic example documents. The default sample account and public preview show five fictional fixtures. Other signed-in identities start with an empty list. The empty-list demo has independent temporary records. The default and empty datasets survive client navigation and clear when the session adapter is replaced on sign-in, sign-out, reset or reload. Clinician-issued fixtures are read-only at both the interface and service layers.

The add form chooses a file from a fixed catalog. It validates format and a decimal 10 MB limit, simulates progress with cancellable timers and adds metadata only after success. It does not open a local file picker. A one-time failure can be armed from **Records demo options** and retried with the form values intact. The PDF preview is a static render of the bundled PDF. The image previews and download files are served directly by the local app, without a metadata query or upload endpoint. Explicit sample downloads may remain on the user's device. Git treats the PDF, JPG and PNG samples as binary.

### Future secure document handling

Use private object storage with access controlled by the server. Authorise list, preview, upload, update, download, share and removal separately against the authenticated identity, patient ownership, clinician relationship and patient consent. Enforce tenant separation and database RLS. Issue scoped, short-lived transfer URLs only after authorisation, with retention and revocation rules.

Check both format signatures and MIME type on the server, enforce size and quota limits, sanitise metadata, use generated object keys, and quarantine uploads until validation and malware scanning finish. Serve previews from controlled origins with safe response headers. Keep original files and revisions separate from user edits. Audit access, transfers, changes and sharing with actor, patient relationship, timestamp and outcome. Keep sensitive values out of URLs, analytics and logs.

## Phase 07C symptom diary

The diary lives at `/patient/wallet/symptom-diary`. It adds one Wallet link after Medical records, inside the existing patient navigation. `SymptomDiaryService` exposes snapshots and subscriptions, period-filtered listing, single-entry retrieval, create, edit, remove and simulated load/retry operations. The session provider owns one in-memory instance. The sample account and public preview receive six fictional observations at deterministic offsets from the session clock. Other signed-in identities start empty. The empty simulation has its own temporary entries. Signing in, signing out, resetting or reloading replaces both datasets.

The service validates local input times, rejects impossible or future dates and stores valid observations as UTC ISO timestamps. Entries keep stable identifiers through edits. The 7-day and 30-day filters use rolling elapsed time. A missing pain score stays null, and a reported zero stays zero. Symptom selection represents unrecorded, explicit absence or a list of one or more reported symptoms. Notes and descriptions have explicit length limits.

The chart uses one point per scored observation with a fixed 0–10 axis. It skips unscored observations without drawing connecting lines. The chronological data table includes unscored and same-day entries with their local times. The summary shows the latest recorded pain score, and the history count reflects the selected period.

No symptom data is persisted in browser storage, put in URLs, sent to external services or combined with FSR, BME280, MPU6050, battery, vitals or medical documents. The diary is a fictional patient-facing record with no clinician monitoring or notification. A future Doctor Portal adapter should enforce authenticated identity, patient relationships and consent on the server. Preserve patient authorship, observation timestamps, revisions and audit trails, with scoped clinician access. Any clinician review and acknowledgement should be a separately attributed record.
