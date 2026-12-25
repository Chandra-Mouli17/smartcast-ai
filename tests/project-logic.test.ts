import assert from "node:assert/strict";
import test from "node:test";
import { parseDataSource } from "../src/lib/env.ts";
import { getRoute, routes } from "../src/constants/routes.ts";

test("environment defaults to simulation without credentials", () => {
  for (const value of [undefined, "", "simulated"]) assert.equal(parseDataSource(value), "simulated");
});

test("unsupported telemetry configuration fails explicitly", () => {
  for (const value of ["live", "production", "SIMULATED"]) assert.throws(() => parseDataSource(value), /only/);
});

test("required route registry is unique and resolves all navigation entries", () => {
  assert.equal(routes.length, 12);
  assert.equal(new Set(routes.map((route) => route.href)).size, 12);
  for (const route of routes) assert.equal(getRoute(route.href), route);
});
