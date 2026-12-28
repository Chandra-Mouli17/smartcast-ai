import assert from "node:assert/strict";
import test from "node:test";
import { databaseReport } from "../src/services/connected/report.ts";
import { reportCell } from "../src/lib/report-language.ts";
import type { Entry, Identity, Sources } from "../src/types/connected.ts";

const doctor:Identity = { id:"doctor", name:"Dr Mira Sample", role:"doctor", status:"active", authorized:true };
const now = new Date("2026-12-28T03:30:00Z");
const entry:Entry = {
  id:"sample",patient:"patient",author:"doctor",kind:"note",title:"Sample",body:"Fictional record",
  created_at:"2026-12-28T08:30:00+05:30",observed_at:"2026-12-28T08:30:00+05:30",
  value:null,diastolic:null,pain:null,draft:false,previous:null,
};
const source:Sources = {
  patient:"Ari Sample", permissions:["notes","diary","alerts"],
  records:[entry,{...entry,id:"draft",draft:true,body:"Private draft"},
    {...entry,id:"observation",kind:"diary",title:"",body:"Unscored",author:"patient"},
    {...entry,id:"history",kind:"history",body:"Outside grant"}],
  cases:[{id:"alert",doctor:"doctor",patient:"patient",state:"received",kind:"alerts",
    body:"lowercase text",created_at:entry.created_at,revision:1,starts_at:null}],
};

test("connected reports preserve missing observations, original text and authorized sections", () => {
  const report = databaseReport(source,"patient",doctor,now);
  assert.deepEqual(report.sections,["symptoms","notes","alerts"]);
  assert.doesNotMatch(JSON.stringify(report),/Private draft|Outside grant/);
  assert.deepEqual(report.blocks[0]!.tables[0]!.rows[0],["2026-12-28T03:00:00.000Z",null,null,"Unscored"]);
  const table = report.blocks[2]!.tables[0]!;
  assert.equal(reportCell("alerts",table,table.rows[0]!,2, value => value.toUpperCase()),"lowercase text");
  assert.throws(() => databaseReport({...source,permissions:[]},"patient",doctor,now));
});
