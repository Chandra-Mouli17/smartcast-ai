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

Wallet values stay in a JavaScript object in the current document. The UI sends no clinical data over the network or to local storage, session storage, cookies, IndexedDB or analytics. Existing appearance and language preferences keep their normal storage. Each route is a public demo. Local access, route selection and the in-memory service enforce no real security.

Vital measurements are manual demonstration records. They do not read from or write to the SmartCast telemetry provider. The ESP32-C3 Mini setup has one FSR, BME280, MPU6050 and optional battery telemetry. BME280 data describe the cast environment, including temperature, relative humidity and atmospheric pressure. Clinical body temperature, heart rate, blood pressure, oxygen saturation and respiratory rate come from separate measurement sources.

## Future access and integration

Patients may edit personal details and emergency contacts, report history, and add self-reported measurements. Clinician-recorded history, clinical vitals and cast care are read-only in the patient experience. In Phase 08, a verified clinician with an authorised patient relationship should be able to review patient entries, record or verify measurements, and update treatment and follow-up. Preserve the original authorship and add dated revisions and audit entries. A verified record should not be silently overwritten.

A future backend adapter must enforce authenticated identities, patient-to-clinician relationships, consent where applicable, database RLS, audit trails and validation on the server. Keep account changes in secured account management. Store measurements and treatment events with author, source and timestamps. Evaluate data retention, consent and handling of sensitive records before accepting real information.

Phase 07B covers medical records and documents, including upload, prescriptions and appropriate access and sharing. Phase 07C covers symptom diary, treatment timeline and integration.
