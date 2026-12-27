"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { Button, Card, EmptyState, ErrorState, Input, Select, Spinner, StatusBadge } from "@/components/ui/primitives";
import { analyticsSensors, analyzeTelemetry, channelLabels, localDateInput, sensorInfo, type AnalyticsResult } from "@/services/doctor-analytics";
import { prototype } from "@/data/mock/telemetry";
import type { AnalyticsDevice, AnalyticsScenario, AnalyticsSelection, AnalyticsSensor } from "@/types/doctor-analytics";
import { AnalyticsChart, RawReadings, reading } from "./analytics-chart";
import { useClinicalDashboard } from "./clinical-workspace";
import { ClinicalTime, DeviceStatus, FreshnessStatus, PatientDetail } from "./patient-display";

const scenarios = { sample: "Recorded history", missing: "Sensor readings unavailable", empty: "No historical readings", error: "Simulated service failure" } as const;

function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <details className="card analytics-disclosure" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{title}</summary>
    {open && <div className="analytics-disclosure-body">{children}</div>}
  </details>;
}

function DeviceSummary({ device }: { device: AnalyticsDevice }) {
  return <Card className="analytics-surface">
    <div className="analytics-header">
      <div><h3>{device.patient.name}</h3><p className="muted">{device.patient.patientId}</p></div>
        <Link className="patient-jump" href={`/doctor/reports?patient=${device.patient.patientId}&type=sensors`} prefetch={false}>Sensor report</Link>
      <DeviceStatus status={device.connectivity} />
    </div>
    <dl className="analytics-fields">
      <PatientDetail label="Device identifier">{device.deviceId ?? "Not assigned"}</PatientDetail>
      <PatientDetail label="Last received"><ClinicalTime value={device.latest?.connectivity.lastSeenAt} precise /></PatientDetail>
      <PatientDetail label="Telemetry freshness"><FreshnessStatus freshness={device.freshness} /></PatientDetail>
      <PatientDetail label="Battery charge">{device.latest?.battery.chargePercent == null ? "Unavailable" : `${device.latest.battery.chargePercent}%`}</PatientDetail>
    </dl>
  </Card>;
}

function Statistics({ result }: { result: AnalyticsResult }) {
  return <Card className="analytics-surface">
    <h3>Statistical summary</h3>
    <p className="muted">Selected range · {result.unit} · Sample standard deviation</p>
    <div className="analytics-stat-grid">
      {result.series.map(({ channel, stats }) => <section key={channel}>
        {result.series.length > 1 && <h4>{channelLabels[channel]}</h4>}
        <dl className="analytics-fields">
          <PatientDetail label="Latest valid">{stats.latest ? <>
            <strong>{reading(stats.latest.value, result.digits)}</strong><span className="analytics-cell-state muted"><ClinicalTime value={stats.latest.at} /></span>
          </> : "Unavailable"}</PatientDetail>
          <PatientDetail label="Minimum">{reading(stats.min, result.digits)}</PatientDetail>
          <PatientDetail label="Maximum">{reading(stats.max, result.digits)}</PatientDetail>
          <PatientDetail label="Mean">{reading(stats.mean, result.digits)}</PatientDetail>
          <PatientDetail label="Median">{reading(stats.median, result.digits)}</PatientDetail>
          <PatientDetail label="Standard deviation">{reading(stats.deviation, result.digits)}</PatientDetail>
          <PatientDetail label="Valid samples">{result.rows.length ? stats.valid : "Unavailable"}</PatientDetail>
          <PatientDetail label="Missing samples">{result.rows.length ? stats.missing : "Unavailable"}</PatientDetail>
        </dl>
      </section>)}
    </div>
  </Card>;
}

function Quality({ device, result, sensor }: { device: AnalyticsDevice; result: AnalyticsResult; sensor: AnalyticsSensor }) {
  return <Disclosure title="Telemetry quality">
    <dl className="analytics-fields">
      <PatientDetail label="Connection"><DeviceStatus status={device.connectivity} /></PatientDetail>
      <PatientDetail label="Freshness"><FreshnessStatus freshness={device.freshness} /></PatientDetail>
      <PatientDetail label="Last received"><ClinicalTime precise value={device.latest?.connectivity.lastSeenAt} /></PatientDetail>
      <PatientDetail label="Latest packet sensor availability">{result.available ? "Available" : "Unavailable"}</PatientDetail>
      <PatientDetail label="Calibration">{sensor === "fsr" ? "Uncalibrated · raw ADC only" : "Calibration record unavailable"}</PatientDetail>
      <PatientDetail label="Data source">Simulated historical telemetry</PatientDetail>
    </dl>
    {result.rows.length ? result.series.map(({ channel, stats }) => <section key={channel}>
      <h4>{channelLabels[channel]} · selected range</h4>
      <dl className="analytics-fields">
        <PatientDetail label="Latest valid timestamp"><ClinicalTime precise value={stats.latest?.at} /></PatientDetail>
        <PatientDetail label="Valid samples">{stats.valid}</PatientDetail>
        <PatientDetail label="Missing samples">{stats.missing}</PatientDetail>
        <PatientDetail label="Invalid samples">{stats.invalid}</PatientDetail>
      </dl>
    </section>) : <p>Sample counts are unavailable. This range contains no packets.</p>}
  </Disclosure>;
}

function SensorDetails() {
  return <Disclosure title="Technical sensor information">
    <dl className="analytics-fields">
      <PatientDetail label={prototype.environment}>Environmental temperature in °C, relative humidity in % RH and environmental air pressure in hPa.</PatientDetail>
      <PatientDetail label="FSR · fsr-1">One uncalibrated channel in raw ADC counts. Final hardware configuration is pending.</PatientDetail>
      <PatientDetail label={prototype.motion}>Acceleration axes and magnitude in m/s². Angular velocity axes in rad/s.</PatientDetail>
      <PatientDetail label="Battery">Reported percentage when present.</PatientDetail>
      <PatientDetail label="Algorithm outputs">Movement classification, contact pressure classification, orientation estimation and clinical alert evaluation are unavailable.</PatientDetail>
      <PatientDetail label="Freshness setting">15 seconds for this simulation. Historical packets stay at their recorded timestamps.</PatientDetail>
    </dl>
  </Disclosure>;
}

function SensorAnalysis({ device, download }: { device: AnalyticsDevice; download: (selection: AnalyticsSelection) => string | null }) {
  const anchor = device.latest ? Date.parse(device.latest.recordedAt) : device.asOf;
  const [selection, setSelection] = useState<AnalyticsSelection>(() => ({
    sensor: "temperature", series: "value", range: "1 hour",
    start: localDateInput(anchor - 3600_000), end: localDateInput(Math.ceil(anchor / 60_000) * 60_000),
  }));
  const [message, setMessage] = useState("");
  const result = analyzeTelemetry(device, selection);
  const axes = selection.sensor === "acceleration" || selection.sensor === "gyroscope";
  const update = (next: Partial<AnalyticsSelection>) => {
    setMessage("");
    setSelection(current => ({ ...current, ...next }));
  };

  function exportCsv() {
    const csv = download(selection);
    if (csv === null) {
      setMessage("Export unavailable. Check access and the selected range.");
      return;
    }
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "smartcast-simulated-telemetry.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Simulated CSV downloaded.");
  }

  return <>
    <Card className="analytics-surface">
      <h3>Historical analysis</h3>
      <div className="analytics-controls">
        <Select label="Sensor" value={selection.sensor} onChange={event => {
          const sensor = event.target.value as AnalyticsSensor;
          update({ sensor, series: sensor === "acceleration" || sensor === "gyroscope" ? "xyz" : "value" });
        }}>{analyticsSensors.map(sensor => <option key={sensor} value={sensor}>{sensorInfo[sensor].label}</option>)}</Select>
        {axes && <Select label="Axes" value={selection.series}
          onChange={event => update({ series: event.target.value as AnalyticsSelection["series"] })}>
          <option value="xyz">X, Y and Z</option><option value="x">X axis</option><option value="y">Y axis</option><option value="z">Z axis</option>
          {selection.sensor === "acceleration" && <option value="magnitude">Magnitude</option>}
        </Select>}
        <Select label="Time range" value={selection.range} onChange={event => update({ range: event.target.value as AnalyticsSelection["range"] })}>
          {["1 hour", "6 hours", "24 hours", "7 days"].map(range => <option key={range} value={range}>Last {range}</option>)}
          <option value="custom">Custom range</option>
        </Select>
      </div>
      {selection.range === "custom" && <div className="analytics-controls">
        <Input type="datetime-local" label="Start (local time)" value={selection.start} onChange={event => update({ start: event.target.value })} />
        <Input type="datetime-local" label="End (local time)" value={selection.end} onChange={event => update({ end: event.target.value })} />
      </div>}
      {"error" in result ? <ErrorState>{result.error}</ErrorState> : <>
        <div className="analytics-header analytics-chart-heading">
          <div><h4>{result.label} · {result.unit}</h4><p className="muted">Simulated history · Local time{selection.sensor === "fsr" && " · Uncalibrated"}</p></div>
          <Button variant="outline" onClick={exportCsv} disabled={!result.rows.length}><Download size={18} aria-hidden="true" />Export simulated CSV</Button>
        </div>
        {message && <p role="status">{message}</p>}
        {!result.available && device.latest && <p className="analytics-unavailable">The latest packet has no valid reading for this selection.
          {device.connectivity === "Connected" && " The device is connected."}</p>}
        {result.rows.length ? <AnalyticsChart result={result} /> : <p>No historical readings in this range.</p>}
      </>}
    </Card>
    {"rows" in result && <>
      <Statistics result={result} />
      <Quality device={device} result={result} sensor={selection.sensor} />
      <Disclosure title="Raw-data table">
        {result.rows.length ? <RawReadings key={JSON.stringify(selection)} result={result} /> : <p>No rows in this range.</p>}
      </Disclosure>
    </>}
  </>;
}

function PatientAnalytics({ patientId, scenario, retry }: { patientId: string; scenario: AnalyticsScenario; retry: () => void }) {
  const { service } = useClinicalDashboard();
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), 250);
    return () => clearTimeout(timer);
  }, []);
  const read = loaded ? service.readAnalytics(patientId, scenario) : null;
  if (!read) return <Card><Spinner label="Loading analytics" /></Card>;
  if (read.status === "denied") return <Denied />;
  if (read.status !== "ready") return <Card className="analytics-surface">
    <ErrorState>Telemetry service unavailable.</ErrorState><Button variant="outline" onClick={retry}>Retry</Button>
  </Card>;
  const { device } = read;
  return <>
    <DeviceSummary device={device} />
    {!device.deviceId ? <Card><EmptyState title="No device assigned">Analytics will be available when this patient has a device with readings.</EmptyState></Card> :
      <SensorAnalysis device={device} download={selection => service.exportAnalytics(patientId, scenario, selection)} />}
    <SensorDetails />
  </>;
}

function Denied() {
  return <Card><ErrorState>Patient analytics unavailable. Select an authorized patient.</ErrorState></Card>;
}

function Workspace({ requested }: { requested: string | null }) {
  const { service } = useClinicalDashboard();
  const patients = service.analyticsPatients();
  const [selection, setSelection] = useState(requested ?? patients[0]?.patientId ?? "");
  const [search, setSearch] = useState("");
  const [scenario, setScenario] = useState<AnalyticsScenario>("sample");
  const title = useRef<HTMLHeadingElement>(null);
  const term = search.trim().toLowerCase();
  const matches = patients.filter(patient => `${patient.name} ${patient.patientId}`.toLowerCase().includes(term));
  const authorized = patients.some(patient => patient.patientId === selection);
  return <div className="doctor-analytics">
    <div className="analytics-header">
      <div><h2 ref={title} tabIndex={-1}>Advanced sensor analytics</h2><p className="muted">Review recorded simulated telemetry for an assigned patient.</p></div>
      <StatusBadge tone="info">Simulated data</StatusBadge>
    </div>
    {patients.length ? <Card className="analytics-surface analytics-controls">
      <Input type="search" label="Search assigned patients" value={search} onChange={event => setSearch(event.target.value)} />
      <Select label="Assigned patient" value={matches.some(patient => patient.patientId === selection) ? selection : ""}
        onChange={event => { setSelection(event.target.value); setScenario("sample"); }}>
        <option value="" disabled>{matches.length ? "Select patient" : "No matching patients"}</option>
        {matches.map(({ patientId, name }) => <option key={patientId} value={patientId}>{name} · {patientId}</option>)}
      </Select>
    </Card> : <Card><EmptyState title="No assigned patients">Analytics is available for patients assigned to your clinician account.</EmptyState></Card>}
    {authorized ? <PatientAnalytics key={selection + scenario} patientId={selection} scenario={scenario}
      retry={() => { setScenario("sample"); title.current?.focus(); }} /> : (requested !== null || patients.length > 0) && <Denied />}
    {authorized && <details className="clinical-demo"><summary>Analytics demo options</summary>
      <Select label="Analytics scenario" value={scenario} onChange={event => setScenario(event.target.value as AnalyticsScenario)}>
        {Object.entries(scenarios).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
    </details>}
  </div>;
}

export function DoctorAnalytics() {
  const values = useSearchParams().getAll("patient");
  const requested = values.length === 0 ? null : values.length === 1 ? values[0] ?? "" : "";
  return <Workspace key={requested ?? "default"} requested={requested} />;
}
