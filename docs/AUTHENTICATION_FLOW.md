# Authentication and onboarding demo

The sign-in demo uses fictional accounts. The Patient Portal supports public preview. The independent clinical layout requires a verified demo doctor account. **Explore Demo** at `/` opens `/patient/dashboard` directly. No action sends SMS, checks credentials with a real provider, retrieves patient records, contacts a reviewer or searches for hardware. Use only the sample data, including when testing recovery.

## Routes and test data

| Entry point | Try it with India (+91) |
| --- | --- |
| `/login` | Choose Patient or Doctor. Missing, unknown and repeated role hints show the chooser. |
| `/patient/sign-in` | Use `0000000001` and the default PIN `2468`. Choose **Forgot PIN?** for recovery. |
| `/register` or `/register?role=patient` | Use `0000000003` and a new four-digit fictional PIN. Patient is the default registration flow. |
| `/doctor/sign-in` | Use `0000000002` for verified, `0000000005` for pending or `0000000006` for suspended, with the displayed code. |
| `/register?role=doctor` | Choose **Fill sample profile**, then use `0000000004`. |

The numbers are strings with leading zeros. The selector also offers +1, +44 and +971 with simplified demo length checks. **Fill example** selects the appropriate +91 fixture. Role switches change the form only.

## Patient walkthrough

1. Select a language. Registration and Settings share the same radio group. The locale list in `src/lib/locales.ts` is English, Malayalam (മലയാളം), Tamil (தமிழ்), Hindi (हिन्दी), Telugu (తెలుగు). Unsupported values fall back to English. The header and Settings update the same preference. Switching languages preserves the current step and entered form values.
2. Enter a fictional mobile number. Use **Back** to revisit an earlier step. **Change mobile number** returns from verification to phone entry.
3. On `/verify-otp`, paste or type `123456` into the single numeric field. Try `222222` to see a mismatch. Resend unlocks after 30 seconds. Each code expires after two minutes. Resend replaces the challenge and alternates between `654321` and `123456`. Follow the displayed value.
4. At `/setup-pin`, choose and confirm four digits. Try unequal values and the visibility buttons. Never reuse an actual PIN.
5. On `/onboarding`, use **Fill sample profile** for a name and age. The optional emergency number can stay blank. Leave out real personal and medical information.
6. Enter an incorrect **Device identification code** to see progress and failure. Retry with `SC-DEMO-01` and open the dashboard, or select **Skip for now**. The mock maps this code to `demo-cast-001`. Skipping hides telemetry on Home, Battery and Monitoring. Choose **Explore paired demo** to try a separate sample and **Exit preview** to return to the unpaired screen. Profile reports the account's actual demo pairing choice.
7. Sign out from Profile or Settings and sign in again without reloading, using the registration number and chosen PIN.

For recovery, start from patient sign-in, choose **Forgot PIN?**, verify a known demo phone with a new code and confirm the replacement PIN. Return to sign-in. The old PIN now fails. **Fill example** always inserts the original fixture, so enter the replacement PIN manually until the demo is reset.

## Doctor walkthrough

For an access request, supply fictional details and verify the sample number on `/verify-otp`. **Verify and request review** creates a pending applicant. Pending and suspended accounts see Access denied on the clinical dashboard. Only the seeded verified demo account can open the assigned fictional Patient View. Both old sign-in query links remain supported. See [Security architecture](SECURITY_ARCHITECTURE.md).

## State and integration boundary

- `src/types/auth.ts` defines the asynchronous service contract. `src/services/mock-auth.ts` creates one in-memory implementation per mounted demo provider. The hard-coded examples in `src/data/mock/accounts.ts` are public. Demonstration codes and one-use, purpose-specific verification results are predictable and provide no security.
- Form values live in React state. The mock validates the profile and retains the phone, demo PIN, pairing flag, fictional account reference, name and emergency phone for patient sign-in, or phone membership for doctor sign-in. The adapter resolves only the current issued demo session. It expires after 30 minutes. Sign-out clears the active session and outstanding challenge or verification result. Completed mock accounts stay in memory for a return visit within that document. Sign-out discards Wallet edits and restores the account defaults on the next sign-in.
- **Reset demo** or a page reload restores the initial fixtures and clears unfinished steps. Direct entry to verification, PIN setup or onboarding without prerequisites offers a restart. App storage is limited to `smartcast.theme` and `smartcast.language`. No credentials or profiles belong in browser storage, URLs, logs or analytics.
- A future Supabase Auth and FastAPI implementation must replace mock identity, OTP and session handling. Remove displayed codes and fixture shortcuts. Enforce verification, expiry, attempt limits, secure PIN hashing and verification, rate limiting, recovery and stronger verification on the backend. Define session revocation and authenticated API operations before using real data.
- Server authorisation must check roles, professional verification, patient relationships and consent, with database RLS and auditing. Real pairing requires authenticated device ownership verification and backend authorisation. Never trust a role query, client state, displayed status or typed device ID as evidence of access.

## Repeatable checks

Run `npm test` for service rules and validation. With the local app running and Chrome installed, use `npm run test:smoke` and `npm run test:auth`. The browser suite advances a test clock for expiry and checks local storage, session storage, accessible cookies and IndexedDB for unexpected persistence. It exercises 10 screens at 360, 390, 768, 1366 and 1920 pixels in Light and Dark modes, including a reload with the opposite system preference. The suite writes mobile and desktop captures under `artifacts/phase-04/` using `{screen}-{width}-{theme}.png`. Run `npm run test:landing` for public navigation and theme selection and dismissal.
