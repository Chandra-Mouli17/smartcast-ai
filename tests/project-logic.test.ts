import assert from "node:assert/strict";
import test from "node:test";
import { parseDataSource } from "../src/lib/env.ts";
import { getRoute, patientRoutes, routes } from "../src/constants/routes.ts";
import { readTheme } from "../src/lib/theme.ts";

test("environment defaults to simulation without credentials", () => {
  for (const value of [undefined, "", "simulated"]) assert.equal(parseDataSource(value), "simulated");
});

test("unsupported telemetry configuration fails explicitly", () => {
  for (const value of ["live", "production", "SIMULATED"]) assert.throws(() => parseDataSource(value), /only/);
});

test("required route registry is unique and resolves all navigation entries", () => {
  assert.equal(routes.length, 20);
  assert.deepEqual(routes.filter(route => route.group === "wallet").map(route => route.href), [
    "/patient/wallet/patient-details", "/patient/wallet/medical-history", "/patient/wallet/vital-signs", "/patient/wallet/treatment",
    "/patient/wallet/medical-records", "/patient/wallet/symptom-diary",
  ]);
  assert.equal(new Set(routes.map((route) => route.href)).size, routes.length);
  for (const route of routes) assert.equal(getRoute(route.href), route);
});

test("patient destinations follow the approved order and exclude secondary pages", () => {
  assert.deepEqual(patientRoutes.map(({ title, href }) => [title, href]), [
    ["Home", "/patient/dashboard"], ["Monitoring", "/patient/monitoring"],
    ["Battery", "/patient/battery"], ["Smart Wallet", "/patient/wallet"], ["Profile", "/patient/profile"],
  ]);
});

test("theme preferences fall back to the OS for invalid or absent storage", () => {
  for (const value of ["light", "dark", "system"]) assert.equal(readTheme(value), value);
  for (const value of [null, "", "invalid", "DARK"]) assert.equal(readTheme(value), "system");
});
