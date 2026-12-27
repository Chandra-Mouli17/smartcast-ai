import { Text, Label, useCopy } from "@/components/ui/language-provider";
import { BatteryIndicator } from "@/components/dashboard/indicators";
import { documentCategories } from "@/services/medical-records";
import { symptomLabels } from "@/services/symptom-diary";
import type { AuthorizedPatientView } from "@/types/clinical-patient";
import { ClinicalTime, DeviceStatus, FreshnessStatus, measurement, missing, PatientDate, PatientDetail as Detail, vector } from "./patient-display";

type Device = AuthorizedPatientView["device"];

export function PatientDeviceStatus({ device }: { device: Device }) {
  return device ? <>
    <div className="patient-badges"><DeviceStatus status={device.connectivity} /><FreshnessStatus freshness={device.freshness} /></div>
    <p><Text id="monitoring.last_received" /> · <ClinicalTime value={device.latest?.connectivity.lastSeenAt ?? device.observedAt} /></p>
  </> : <p><Text id="monitoring.device_information_is_unavailable" /></p>;
}

export function PatientMonitoring({ device }: { device: Device }) {
  const sample = device?.latest;
  return <>
    <PatientDeviceStatus device={device} />
    {sample ? <>
      <p><Label source={device?.previous ? "Previous simulated readings" : "Latest simulated readings"} /> · <ClinicalTime value={sample.recordedAt} precise /></p>
      <dl className="patient-fields">
        <Detail label="FSR raw ADC">{measurement(sample.fsr[0]?.rawAdc, "ADC counts")}</Detail>
        <Detail label="BME280 temperature">{measurement(sample.environment.temperatureCelsius, "°C")}</Detail>
        <Detail label="BME280 relative humidity">{measurement(sample.environment.relativeHumidityPercent, "% RH")}</Detail>
        <Detail label="MPU6050 acceleration">{vector(sample.motion.accelerationMetersPerSecondSquared, "m/s²")}</Detail>
        <Detail label="MPU6050 angular velocity">{vector(sample.motion.angularVelocityRadiansPerSecond, "rad/s")}</Detail>
      </dl>
      <p className="muted"><Text id="analyticsUI.the_single_fsr_reports_uncalibrated_counts" /></p>
      <details className="clinical-disclosure"><summary><Text id="monitoring.technical_sensor_details" /></summary>
        <dl className="patient-fields">
          <Detail label="BME280 environmental pressure">{measurement(sample.environment.atmosphericPressureHpa, "hPa")}</Detail>
        </dl>
        <p className="muted"><Text id="analyticsUI.bme280_measures_the_surrounding_air" /></p>
      </details>
    </> : <p><Text id="analyticsUI.no_simulated_sensor_readings_available_for_this_patient" /></p>}
  </>;
}

export function PatientBattery({ device }: { device: Device }) {
  const sample = device?.latest;
  return <>
    <p className="muted"><Text id="analyticsUI.simulated_battery_charge" /></p>
    {device && <div className="patient-badges"><DeviceStatus status={device.connectivity} /></div>}
    {sample ? <>
      <p><Label source={device?.previous ? "Previous charge" : "Latest charge"} /> · <ClinicalTime value={sample.recordedAt} precise /></p>
      <BatteryIndicator {...sample.battery} />
      <details className="clinical-disclosure"><summary><Text id="analyticsUI.view_charge_history" /></summary>
        <ul className="clinical-list">{[...device.history].reverse().map(({ recordedAt, battery }) =>
          <li key={recordedAt}><ClinicalTime value={recordedAt} precise /> · {measurement(battery.chargePercent, "%")}</li>)}</ul>
      </details>
    </> : <p><Text id="analyticsUI.charge_unavailable" /></p>}
  </>;
}

export function PatientRecords({ records }: Pick<AuthorizedPatientView, "records">) {
  if (!records?.length) return <p>{records ? "No medical records available." : "Medical records are unavailable."}</p>;
  return <ul className="clinical-list patient-view-list">{records.map(record => <li key={record.id}>
    <details className="clinical-disclosure"><summary>{record.title}</summary>
      <dl className="patient-fields">
        <Detail label="Category"><Label source={documentCategories[record.category]} /></Detail>
        <Detail label="Document date"><PatientDate value={record.documentDate} /></Detail>
        <Detail label="Provider">{record.provider || missing}</Detail>
        <Detail label="Source"><Label source={record.source} /></Detail>
        <Detail label="Notes">{record.notes || missing}</Detail>
      </dl>
    </details>
  </li>)}</ul>;
}

export function PatientDiary({ symptoms }: Pick<AuthorizedPatientView, "symptoms">) {
  const copy = useCopy();
  if (!symptoms?.length) return <p>{symptoms ? copy("No symptom observations available.") : copy("Symptom diary is unavailable.")}</p>;
  return <ul className="clinical-list patient-view-list">{[...symptoms].sort((a, b) => b.observedAt.localeCompare(a.observedAt)).map(entry =>
    <li key={entry.id}><details className="clinical-disclosure"><summary><ClinicalTime value={entry.observedAt} /></summary>
      <dl className="patient-fields">
        <Detail label="Pain score">{entry.pain === null ? missing : `${entry.pain} / 10`}</Detail>
        <Detail label="Symptoms">{entry.symptoms.status === "reported" ? entry.symptoms.selected.map(item =>
          item === "other" && entry.other ? entry.other : copy(symptomLabels[item])).join(", ") :
          entry.symptoms.status === "none" ? copy("No symptoms reported") : copy(missing)}</Detail>
        <Detail label="Patient note">{entry.notes || missing}</Detail>
      </dl>
    </details></li>)}</ul>;
}
