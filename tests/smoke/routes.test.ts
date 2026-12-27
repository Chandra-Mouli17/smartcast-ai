import assert from "node:assert/strict";
import test from "node:test";
import { routes } from "../../src/constants/routes.ts";

const origin = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000";
const url = new URL(origin);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) throw new Error("Smoke tests must target a local server.");

for (const route of routes) {
  test(`GET ${route.href} returns page content and headers`, async () => {
    const response = await fetch(new URL(route.href, origin), { signal: AbortSignal.timeout(60000) });
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /text\/html/);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("x-frame-options"), "DENY");
    const html = await response.text();
    assert.match(html, /<html[^>]*lang="en"/);
    assert.match(html, /<h1/);
    assert.ok(html.includes(route.title.replaceAll("&", "&amp;")));
    if (route.href === "/") {
      assert.match(html, /Smarter Cast/);
      assert.match(html, /does not provide a medical diagnosis/);
      assert.doesNotMatch(html, /id="primary-nav"/);
      for (const role of ["patient","doctor"]) assert.ok(html.includes(`href="/${role}/sign-in"`));
    }
    if (route.href === "/login") assert.match(html, /Choose your portal/);
    if (route.group === "doctor") {
      assert.match(html, /Doctor sign-in required/);
      assert.doesNotMatch(html, /id="primary-nav"/);
    }
    if (route.href === "/register") assert.match(html, /Choose your language/);
    if (["/verify-otp", "/setup-pin", "/onboarding"].includes(route.href)) {
      assert.match(html, /Start a new demo/);
    }
    if (route.href === "/patient/monitoring") {
      assert.match(html, /Simulated demonstration data/);
      assert.match(html, /fsr-1/);
      assert.doesNotMatch(html, /fsr-[234]/);
      assert.match(html, /ADC counts/);
    }
  });
}

for (const [path, heading] of [
  ["/login?role=patient", "Patient Portal"],
  ["/login?role=doctor", "Doctor Portal"],
  ["/login?role=unknown", "Choose your portal"],
  ["/register?role=doctor", "Doctor access request"],
] as const) {
  test(`GET ${path} selects the expected demo`, async () => {
    const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(60000) });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes(heading));
    assert.match(html, /Demo mode/);
  });
}

test("unknown route returns HTTP 404 and the custom not-found page", async () => {
  const response = await fetch(new URL("/this-page-does-not-exist", origin), { signal: AbortSignal.timeout(60000) });
  assert.equal(response.status, 404);
  assert.match(await response.text(), /Page not found/);
});

for (const id of ["DEMO-P001", "DEMO-P101", "unknown"]) {
  test(`GET /doctor/patients/${id} returns the generic clinical gate`, async () => {
    const response = await fetch(new URL(`/doctor/patients/${id}`, origin), { signal: AbortSignal.timeout(60000) });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Doctor sign-in required/);
    assert.doesNotMatch(html, /Ari Sample|Ren Sample|Distal radius fracture|Adhesive tape/);
  });
}

for (const id of ["DEMO-P001", "DEMO-P103", "unknown"]) {
  for (const section of ["medical-records", "symptoms", "clinical-notes", "treatment", "timeline"]) {
    const path = `/doctor/patients/${id}/${section}`;
    test(`GET ${path} renders the generic gate without record data`, async () => {
      const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(60000) });
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.match(html, /Doctor sign-in required/);
      assert.doesNotMatch(html, /Ari Sample|Follow-up prescription|Noticed an itch/);
    });
  }
}

test("a direct Patient View selector remains behind the generic clinical gate", async () => {
  const response = await fetch(new URL("/doctor/patient-view?patient=DEMO-P001", origin), { signal: AbortSignal.timeout(60000) });
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Doctor sign-in required/);
  assert.doesNotMatch(html, /Ari Sample|Adhesive tape|Read-only Patient View/);
});

for (const id of ["DEMO-A01", "DEMO-A04", "DEMO-A05", "unknown"]) {
  test(`GET /doctor/alerts/${id} returns only the generic clinical gate`, async () => {
    const response = await fetch(new URL(`/doctor/alerts/${id}`, origin), { signal: AbortSignal.timeout(60000) });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Doctor sign-in required/);
    assert.doesNotMatch(html, /Ari Sample|Cast concern flagged|Revoked fixture|different clinician/);
    assert.doesNotMatch(html, /id="primary-nav"/);
  });
}

for (const id of ["DEMO-F01", "DEMO-F03", "unknown"]) {
  test(`GET /doctor/appointments/${id} protects appointment data`, async () => {
    const response = await fetch(new URL(`/doctor/appointments/${id}`, origin), { signal: AbortSignal.timeout(60000) });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Doctor sign-in required/);
    assert.doesNotMatch(html, /Ari Sample|Cast review|Revoked fixture|id="primary-nav"/);
  });
}
