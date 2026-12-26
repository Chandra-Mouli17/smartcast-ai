import assert from "node:assert/strict";
import test from "node:test";
import { createClinicalDashboard } from "../src/services/clinical-dashboard.ts";
import { careRelationships, sampleDoctors } from "../src/data/mock/portal-accounts.ts";
import type { PortalSession } from "../src/types/portal-access.ts";

const anchor = new Date(2026, 11, 26, 12, 0);
const doctor: PortalSession = {
  actor: { id: sampleDoctors[0].id, role: "doctor", status: "active", verification: "verified" },
  expiresAt: anchor.getTime() + 60_000,
};
const start = (session: PortalSession | null = doctor) => createClinicalDashboard(session, { now: () => anchor, delay: 0 });
type Service = ReturnType<typeof start>;
async function ready(service: Service, action = () => service.open("sample")) {
  await new Promise<void>(resolve => {
    const off = service.subscribe(() => {
      if (service.snapshot().status !== "loading") { off(); resolve(); }
    });
    action();
  });
  return service.snapshot();
}
function data(service: Service) {
  const state = service.snapshot();
  assert.equal(state.status, "ready");
  return state.data;
}

test("authorized metrics, device buckets and preview lists exclude missing and revoked relationships", async () => {
  const service = start();
  await ready(service);
  assert.deepEqual(data(service).metrics, { patients: 4, connected: 1, critical: 1, today: 1 });
  assert.deepEqual(data(service).connectivity, { Connected: 1, Offline: 1, Unknown: 1, "No device assigned": 1 });
  assert.deepEqual(data(service).patients.map(row => row.patientId), ["DEMO-P001", "DEMO-P104", "DEMO-P105", "DEMO-P106"]);
  assert.doesNotMatch(JSON.stringify(data(service)), /DEMO-P101|DEMO-P103|Revoked fixture/);
});

test("authorization denies unverified, patient, expired and unauthenticated sessions", async () => {
  for (const bad of [null, { ...doctor, expiresAt: anchor.getTime() },
    { ...doctor, actor: { ...doctor.actor, role: "doctor", verification: "pending" } },
    { ...doctor, actor: { id: "p", role: "patient", patientId: "DEMO-P001", status: "active" } },
  ] as const) {
    const service = start(bad);
    assert.equal((await ready(service)).status, "denied");
    assert.equal(service.markRead("DEMO-A01"), false);
  }
});

test("notification previews require an authorized recipient and read leaves clinical status intact", async () => {
  const service = start();
  await ready(service);
  assert.deepEqual(data(service).alerts.map(row => row.id), ["DEMO-A02", "DEMO-A01", "DEMO-A03"]);
  assert.equal(data(service).unread, 3);
  assert.equal(service.markRead("DEMO-A04"), false);
  assert.equal(service.markRead("DEMO-A05"), false);
  const before = data(service).alerts.find(row => row.id === "DEMO-A01");
  assert.equal(before?.acknowledgment.status, "acknowledged");
  assert.equal(before?.resolved, false);
  assert.equal(service.markRead("DEMO-A01"), true);
  assert.equal(service.markRead("DEMO-A01"), true);
  assert.equal(data(service).unread, 2);
  assert.equal(data(service).metrics.critical, 1);
  assert.deepEqual(data(service).alerts.find(row => row.id === "DEMO-A01"), { ...before, read: true });
});

test("today's follow-ups use local dates, exclude cancellations and do not count tomorrow", async () => {
  const late = new Date(2026, 11, 26, 23, 55);
  const service = createClinicalDashboard({ ...doctor, expiresAt: late.getTime() + 60_000 }, { now: () => late, delay: 0 });
  await ready(service);
  assert.equal(data(service).metrics.today, 0);
  assert.equal(data(service).followUps.length, 2);
  assert.ok(data(service).followUps.every(row => new Date(row.startsAt).getDate() === 27));
});

test("loading, empty and failure states recover without restoring revoked access", async () => {
  const service = createClinicalDashboard(doctor, { now: () => anchor, delay: 0,
    relationships: careRelationships.map(row => ({ ...row, status: "revoked" })),
  });
  const loading = ready(service, () => service.open("empty"));
  assert.equal(service.snapshot().status, "loading");
  await loading;
  assert.deepEqual(data(service).metrics, { patients: 0, connected: 0, critical: 0, today: 0 });
  assert.equal((await ready(service, () => service.open("error"))).status, "error");
  await ready(service, service.retry);
  assert.equal(data(service).unread, 0);
  await ready(service);
  assert.equal(data(service).patients.length, 0);
});

test("read markers and snapshots are session-local and expiry invalidates ready data", async () => {
  let clock = anchor;
  const first = createClinicalDashboard(doctor, { now: () => clock, delay: 0 });
  const second = start();
  await ready(first);
  await ready(second);
  first.markRead("DEMO-A02");
  assert.equal(data(second).unread, 3);
  clock = new Date(doctor.expiresAt);
  assert.equal(first.snapshot().status, "denied");
  assert.equal(first.markRead("DEMO-A02"), false);
});
