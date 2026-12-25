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
    assert.ok(html.includes(route.title));
    if (route.href === "/") {
      assert.match(html, /Smarter Cast/);
      assert.match(html, /does not provide a medical diagnosis/);
      assert.doesNotMatch(html, /id="primary-nav"/);
      for (const role of ["patient","doctor"]) assert.ok(html.includes(`href="/login?role=${role}"`));
    }
    if (route.href === "/patient/monitoring") {
      assert.match(html, /Simulated demonstration data/);
      assert.match(html, /fsr-4/);
      assert.match(html, /ADC counts/);
    }
  });
}

test("unknown route returns HTTP 404 and the custom not-found page", async () => {
  const response = await fetch(new URL("/this-page-does-not-exist", origin), { signal: AbortSignal.timeout(60000) });
  assert.equal(response.status, 404);
  assert.match(await response.text(), /Page not found/);
});
