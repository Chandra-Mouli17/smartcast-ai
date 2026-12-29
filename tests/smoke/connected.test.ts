import test from "node:test";
import assert from "node:assert/strict";

const url = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
assert.ok(["127.0.0.1","localhost","[::1]"].includes(url.hostname));
const api = new URL("/api/records",url);
const post = (origin:string) => fetch(api, {
  method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify({op:"load"}),
});

test("connected entry points default to disabled or require an authenticated session", async () => {
  const response = await post(url.origin);
  assert.ok([401,404].includes(response.status));
  assert.match(response.headers.get("cache-control") ?? "",/no-store/);
  const enabled = response.status === 401;
  assert.equal((await post("https://example.org")).status,enabled ? 403 : 404);
  assert.equal((await fetch(api)).status,405);
  for (const role of ["patient","doctor"]) {
    const page = await fetch(new URL("/"+role+"/records",url));
    assert.equal(page.status,enabled ? 200 : 404);
    if (enabled) {
      const html = await page.text();
      assert.match(html,/Research prototype · Fictional records/);
      assert.doesNotMatch(html,/sb_publishable_|sb_secret_|Ari Sample|Dr Mira Sample/);
    }
  }
});
