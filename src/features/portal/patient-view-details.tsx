import { BatteryIndicator } from "@/components/dashboard/indicators";
import { documentCategories } from "@/services/medical-records";
import { symptomLabels } from "@/services/symptom-diary";
import type { AuthorizedPatientView } from "@/types/clinical-patient";
import { ClinicalTime, DeviceStatus, FreshnessStatus, measurement, missing, PatientDate, PatientDetail as Detail, vector } from "./patient-display";

type Device = AuthorizedPatientView["device"];

export function PatientDeviceStatus({ device }: { device: Device }) {
  return device ? <>
    <div className="patient-badges"><DeviceStatus status={device.connectivity} /><FreshnessStatus freshness={device.freshness} /></div>
    <p>Last received · <ClinicalTime value={device.latest?.connectivity.lastSeenAt ?? device.observedAt} /></p>
  </> : <p>Device information is unavailable.</p>;
}

export function PatientMonitoring({ device }: { device: Device }) {
  const sample = device?.latest;
  return <>
    <PatientDeviceStatus device={device} />
    {sample ? <>
      <p>{device?.previous ? "Previous simulated readings" : "Latest simulated readings"} · <ClinicalTime value={sample.recordedAt} precise /></p>
      <dl className="patient-fields">
        <Detail label="FSR raw ADC">{measurement(sample.fsr[0]?.rawAdc, "ADC counts")}</Detail>
        <Detail label="BME280 temperature">{measurement(sample.environment.temperatureCelsius, "°C")}</Detail>
        <Detail label="BME280 relative humidity">{measurement(sample.environment.relativeHumidityPercent, "% RH")}</Detail>
        <Detail label="MPU6050 acceleration">{vector(sample.motion.accelerationMetersPerSecondSquared, "m/s²")}</Detail>
        <Detail label="MPU6050 angular velocity">{vector(sample.motion.angularVelocityRadiansPerSecond, "rad/s")}</Detail>
      </dl>
      <p className="muted">The single FSR reports uncalibrated counts.</p>
      <details className="clinical-disclosure"><summary>Technical sensor details</summary>
        <dl className="patient-fields">
          <Detail label="BME280 environmental pressure">{measurement(sample.environment.atmosphericPressureHpa, "hPa")}</Detail>
        </dl>
        <p className="muted">BME280 measures the surrounding air.</p>
      </details>
    </> : <p>No simulated sensor readings available for this patient.</p>}
  </>;
}

export function PatientBattery({ device }: { device: Device }) {
  const sample = device?.latest;
  return <>
    <p className="muted">Simulated battery charge.</p>
    {device && <div className="patient-badges"><DeviceStatus status={device.connectivity} /></div>}
    {sample ? <>
      <p>{device?.previous ? "Previous charge" : "Latest charge"} · <ClinicalTime value={sample.recordedAt} precise /></p>
      <BatteryIndicator {...sample.battery} />
      <details className="clinical-disclosure"><summary>View charge history</summary>
        <ul className="clinical-list">{[...device.history].reverse().map(({ recordedAt, battery }) =>
          <li key={recordedAt}><ClinicalTime value={recordedAt} precise /> · {measurement(battery.chargePercent, "%")}</li>)}</ul>
      </details>
    </> : <p>Charge unavailable.</p>}
  </>;
}

export function PatientRecords({ records }: Pick<AuthorizedPatientView, "records">) {
  if (!records?.length) return <p>{records ? "No medical records available." : "Medical records are unavailable."}</p>;
  return <ul className="clinical-list patient-view-list">{records.map(record => <li key={record.id}>
    <details className="clinical-disclosure"><summary>{record.title}</summary>
      <dl className="patient-fields">
        <Detail label="Category">{documentCategories[record.category]}</Detail>
        <Detail label="Document date"><PatientDate value={record.documentDate} /></Detail>
        <Detail label="Provider">{record.provider || missing}</Detail>
        <Detail label="Source">{record.source}</Detail>
        <Detail label="Notes">{record.notes || missing}</Detail>
      </dl>
    </details>
  </li>)}</ul>;
}

export function PatientDiary({ symptoms }: Pick<AuthorizedPatientView, "symptoms">) {
  if (!symptoms?.length) return <p>{symptoms ? "No symptom observations available." : "Symptom diary is unavailable."}</p>;
  return <ul className="clinical-list patient-view-list">{[...symptoms].sort((a, b) => b.observedAt.localeCompare(a.observedAt)).map(entry =>
    <li key={entry.id}><details className="clinical-disclosure"><summary><ClinicalTime value={entry.observedAt} /></summary>
      <dl className="patient-fields">
        <Detail label="Pain score">{entry.pain === null ? missing : `${entry.pain} / 10`}</Detail>
        <Detail label="Symptoms">{entry.symptoms.status === "reported" ? entry.symptoms.selected.map(item =>
          item === "other" && entry.other ? entry.other : symptomLabels[item]).join(", ") :
          entry.symptoms.status === "none" ? "No symptoms reported" : missing}</Detail>
        <Detail label="Patient note">{entry.notes || missing}</Detail>
      </dl>
    </details></li>)}</ul>;
}
