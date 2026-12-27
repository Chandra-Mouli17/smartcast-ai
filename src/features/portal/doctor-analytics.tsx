"use client";

import { Text, useCopy, Label } from "@/components/ui/language-provider";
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
    <summary><Label source={title} /></summary>
    {open && <div className="analytics-disclosure-body">{children}</div>}
  </details>;
}

function DeviceSummary({ device }: { device: AnalyticsDevice }) {
  const copy = useCopy();
  return <Card className="analytics-surface">
    <div className="analytics-header">
      <div><h3>{device.patient.name}</h3><p className="muted">{device.patient.patientId}</p></div>
        <Link className="patient-jump" href={`/doctor/reports?patient=${device.patient.patientId}&type=sensors`} prefetch={false}><Text id="alerts.sensor_report" /></Link>
      <DeviceStatus status={device.connectivity} />
    </div>
    <dl className="analytics-fields">
      <PatientDetail label={copy("Device identifier")}>{device.deviceId ?? "Not assigned"}</PatientDetail>
      <PatientDetail label={copy("Last received")}><ClinicalTime value={device.latest?.connectivity.lastSeenAt} precise /></PatientDetail>
      <PatientDetail label={copy("Telemetry freshness")}><FreshnessStatus freshness={device.freshness} /></PatientDetail>
      <PatientDetail label={copy("Battery charge")}>{device.latest?.battery.chargePercent == null ? copy("Unavailable") : `${device.latest.battery.chargePercent}%`}</PatientDetail>
    </dl>
  </Card>;
}

function Statistics({ result }: { result: AnalyticsResult }) {
  const copy = useCopy();
  return <Card className="analytics-surface">
    <h3><Text id="analyticsUI.statistical_summary" /></h3>
    <p className="muted"><Text id="analyticsUI.selected_range" /> · {result.unit} · <Text id="analyticsUI.sample_standard_deviation" /></p>
    <div className="analytics-stat-grid">
      {result.series.map(({ channel, stats }) => <section key={channel}>
        {result.series.length > 1 && <h4><Label source={channelLabels[channel]} /></h4>}
        <dl className="analytics-fields">
          <PatientDetail label="Latest valid">{stats.latest ? <>
            <strong>{reading(stats.latest.value, result.digits)}</strong><span className="analytics-cell-state muted"><ClinicalTime value={stats.latest.at} /></span>
          </> : copy("Unavailable")}</PatientDetail>
          <PatientDetail label="Minimum">{reading(stats.min, result.digits)}</PatientDetail>
          <PatientDetail label="Maximum">{reading(stats.max, result.digits)}</PatientDetail>
          <PatientDetail label={copy("Mean")}>{reading(stats.mean, result.digits)}</PatientDetail>
          <PatientDetail label="Median">{reading(stats.median, result.digits)}</PatientDetail>
          <PatientDetail label="Standard deviation">{reading(stats.deviation, result.digits)}</PatientDetail>
          <PatientDetail label="Valid samples">{result.rows.length ? stats.valid : copy("Unavailable")}</PatientDetail>
          <PatientDetail label="Missing samples">{result.rows.length ? stats.missing : copy("Unavailable")}</PatientDetail>
        </dl>
      </section>)}
    </div>
  </Card>;
}

function Quality({ device, result, sensor }: { device: AnalyticsDevice; result: AnalyticsResult; sensor: AnalyticsSensor }) {
  const copy = useCopy();
  return <Disclosure title={copy("Telemetry quality")}>
    <dl className="analytics-fields">
      <PatientDetail label={copy("Connection")}><DeviceStatus status={device.connectivity} /></PatientDetail>
      <PatientDetail label={copy("Freshness")}><FreshnessStatus freshness={device.freshness} /></PatientDetail>
      <PatientDetail label={copy("Last received")}><ClinicalTime precise value={device.latest?.connectivity.lastSeenAt} /></PatientDetail>
      <PatientDetail label={copy("Latest packet sensor availability")}>{result.available ? copy("Available") : copy("Unavailable")}</PatientDetail>
      <PatientDetail label={copy("Calibration")}>{sensor === "fsr" ? copy("Uncalibrated · raw ADC only") : copy("Calibration record unavailable")}</PatientDetail>
      <PatientDetail label={copy("Data source")}><Text id="analyticsUI.simulated_historical_telemetry" /></PatientDetail>
    </dl>
    {result.rows.length ? result.series.map(({ channel, stats }) => <section key={channel}>
      <h4><Label source={channelLabels[channel]} /> · <Text id="analyticsUI.selected_range" /></h4>
      <dl className="analytics-fields">
        <PatientDetail label="Latest valid timestamp"><ClinicalTime precise value={stats.latest?.at} /></PatientDetail>
        <PatientDetail label="Valid samples">{stats.valid}</PatientDetail>
        <PatientDetail label="Missing samples">{stats.missing}</PatientDetail>
        <PatientDetail label="Invalid samples">{stats.invalid}</PatientDetail>
      </dl>
    </section>) : <p><Text id="analyticsUI.sample_counts_are_unavailable_this_range_contains_no_packets" /></p>}
  </Disclosure>;
}

function SensorDetails() {
  const copy = useCopy();
  return <Disclosure title={copy("Technical sensor information")}>
    <dl className="analytics-fields">
      <PatientDetail label={prototype.environment}><Text id="analyticsUI.environmental_temperature_in_c_relative_humidity_in_rh_and_environmental_air_pressure_in_hpa" /></PatientDetail>
      <PatientDetail label="FSR · fsr-1"><Text id="analyticsUI.one_uncalibrated_channel_in_raw_adc_counts_final_hardware_configuration_is_pending" /></PatientDetail>
      <PatientDetail label={prototype.motion}><Text id="analyticsUI.acceleration_axes_and_magnitude_in_m_s_angular_velocity_axes_in_rad_s" /></PatientDetail>
      <PatientDetail label={copy("Battery")}><Text id="analyticsUI.reported_percentage_when_present" /></PatientDetail>
      <PatientDetail label={copy("Algorithm outputs")}><Text id="analyticsUI.movement_classification_contact_pressure_classification_orientation_estimation_and_clinical_aler" /></PatientDetail>
      <PatientDetail label={copy("Freshness setting")}><Text id="additional.15_seconds_for_this_simulation_historical_packets_stay_at_their_recorded_timestamps" /></PatientDetail>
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

  const copy = useCopy();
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
      <h3><Text id="analyticsUI.historical_analysis" /></h3>
      <div className="analytics-controls">
        <Select label={copy("Sensor")} value={selection.sensor} onChange={event => {
          const sensor = event.target.value as AnalyticsSensor;
          update({ sensor, series: sensor === "acceleration" || sensor === "gyroscope" ? "xyz" : "value" });
        }}>{analyticsSensors.map(sensor => <option key={sensor} value={sensor}>{copy(sensorInfo[sensor].label)}</option>)}</Select>
        {axes && <Select label={copy("Axes")} value={selection.series}
          onChange={event => update({ series: event.target.value as AnalyticsSelection["series"] })}>
          <option value="xyz"><Text id="analyticsUI.x_y_and_z" /></option><option value="x"><Text id="patient.x_axis" /></option><option value="y"><Text id="patient.y_axis" /></option><option value="z"><Text id="patient.z_axis" /></option>
          {selection.sensor === "acceleration" && <option value="magnitude"><Text id="patient.magnitude" /></option>}
        </Select>}
        <Select label={copy("Time range")} value={selection.range} onChange={event => update({ range: event.target.value as AnalyticsSelection["range"] })}>
          {["1 hour", "6 hours", "24 hours", "7 days"].map(range => <option key={range} value={range}><Text id="analyticsUI.last" /> {copy(range)}</option>)}
          <option value="custom"><Text id="analyticsUI.custom_range" /></option>
        </Select>
      </div>
      {selection.range === "custom" && <div className="analytics-controls">
        <Input type="datetime-local" label={copy("Start (local time)")} value={selection.start} onChange={event => update({ start: event.target.value })} />
        <Input type="datetime-local" label={copy("End (local time)")} value={selection.end} onChange={event => update({ end: event.target.value })} />
      </div>}
      {"error" in result ? <ErrorState>{result.error}</ErrorState> : <>
        <div className="analytics-header analytics-chart-heading">
          <div><h4><Label source={result.label} /> · {result.unit}</h4><p className="muted"><Text id="analyticsUI.simulated_history_local_time" />{selection.sensor === "fsr" && ` · ${copy("Uncalibrated")}`}</p></div>
          <Button variant="outline" onClick={exportCsv} disabled={!result.rows.length}><Download size={18} aria-hidden="true" /><Text id="analyticsUI.export_simulated_csv" /></Button>
        </div>
        {message && <p role="status">{copy(message)}</p>}
        {!result.available && device.latest && <p className="analytics-unavailable"><Text id="analyticsUI.the_latest_packet_has_no_valid_reading_for_this_selection" />
          {device.connectivity === "Connected" && " The device is connected."}</p>}
        {result.rows.length ? <AnalyticsChart result={result} /> : <p><Text id="analyticsUI.no_historical_readings_in_this_range" /></p>}
      </>}
    </Card>
    {"rows" in result && <>
      <Statistics result={result} />
      <Quality device={device} result={result} sensor={selection.sensor} />
      <Disclosure title={copy("Raw-data table")}>
        {result.rows.length ? <RawReadings key={JSON.stringify(selection)} result={result} /> : <p><Text id="analyticsUI.no_rows_in_this_range" /></p>}
      </Disclosure>
    </>}
  </>;
}

function PatientAnalytics({ patientId, scenario, retry }: { patientId: string; scenario: AnalyticsScenario; retry: () => void }) {
  const copy = useCopy();
  const { service } = useClinicalDashboard();
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), 250);
    return () => clearTimeout(timer);
  }, []);
  const read = loaded ? service.readAnalytics(patientId, scenario) : null;
  if (!read) return <Card><Spinner label={copy("Loading analytics")} /></Card>;
  if (read.status === "denied") return <Denied />;
  if (read.status !== "ready") return <Card className="analytics-surface">
    <ErrorState><Text id="analyticsUI.telemetry_service_unavailable" /></ErrorState><Button variant="outline" onClick={retry}><Text id="common.retry" /></Button>
  </Card>;
  const { device } = read;
  return <>
    <DeviceSummary device={device} />
    {!device.deviceId ? <Card><EmptyState title={copy("No device assigned")}><Text id="analyticsUI.analytics_will_be_available_when_this_patient_has_a_device_with_readings" /></EmptyState></Card> :
      <SensorAnalysis device={device} download={selection => service.exportAnalytics(patientId, scenario, selection)} />}
    <SensorDetails />
  </>;
}

function Denied() {
  return <Card><ErrorState><Text id="analyticsUI.patient_analytics_unavailable_select_an_authorized_patient" /></ErrorState></Card>;
}

function Workspace({ requested }: { requested: string | null }) {
  const copy = useCopy();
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
      <div><h2 ref={title} tabIndex={-1}><Text id="doctor.advanced_sensor_analytics" /></h2><p className="muted"><Text id="analyticsUI.review_recorded_simulated_telemetry_for_an_assigned_patient" /></p></div>
      <StatusBadge tone="info"><Text id="common.simulated_data" /></StatusBadge>
    </div>
    {patients.length ? <Card className="analytics-surface analytics-controls">
      <Input type="search" label={copy("Search assigned patients")} value={search} onChange={event => setSearch(event.target.value)} />
      <Select label={copy("Assigned patient")} value={matches.some(patient => patient.patientId === selection) ? selection : ""}
        onChange={event => { setSelection(event.target.value); setScenario("sample"); }}>
        <option value="" disabled>{matches.length ? copy("Select patient") : copy("No matching patients")}</option>
        {matches.map(({ patientId, name }) => <option key={patientId} value={patientId}>{name} · {patientId}</option>)}
      </Select>
    </Card> : <Card><EmptyState title={copy("No assigned patients")}><Text id="analyticsUI.analytics_is_available_for_patients_assigned_to_your_clinician_account" /></EmptyState></Card>}
    {authorized ? <PatientAnalytics key={selection + scenario} patientId={selection} scenario={scenario}
      retry={() => { setScenario("sample"); title.current?.focus(); }} /> : (requested !== null || patients.length > 0) && <Denied />}
    {authorized && <details className="clinical-demo"><summary><Text id="analyticsUI.analytics_demo_options" /></summary>
      <Select label={copy("Analytics scenario")} value={scenario} onChange={event => setScenario(event.target.value as AnalyticsScenario)}>
        {Object.entries(scenarios).map(([value, label]) => <option key={value} value={value}>{copy(label)}</option>)}
      </Select>
    </details>}
  </div>;
}

export function DoctorAnalytics() {
  const values = useSearchParams().getAll("patient");
  const requested = values.length === 0 ? null : values.length === 1 ? values[0] ?? "" : "";
  return <Workspace key={requested ?? "default"} requested={requested} />;
}
