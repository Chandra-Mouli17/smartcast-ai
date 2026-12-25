import { Panel } from "@/components/ui/panel";
import { TemperatureChart } from "@/components/charts/temperature-chart";
import type { SensorReading } from "@/types/telemetry";

function vector(value: { x: number; y: number; z: number }): string {
  return `x: ${value.x}, y: ${value.y}, z: ${value.z}`;
}

export function MonitoringView({ latest, history }: { latest: SensorReading; history: readonly SensorReading[] }) {
  return <div className="space-y-6">
    <h1>SmartCast monitoring</h1>
    <p className="rounded border border-amber-400 bg-amber-50 p-4 font-semibold">Simulated demonstration data — fixed synthetic samples, not real patient measurements.</p>
    <Panel title="Demonstration device status">
      <dl className="grid gap-2 sm:grid-cols-2">
        <dt>Device</dt><dd>{latest.deviceId}</dd>
        <dt>Connection (simulated)</dt><dd>{latest.connectivity.status}</dd>
        <dt>Last seen (UTC)</dt><dd><time dateTime={latest.connectivity.lastSeenAt}>{latest.connectivity.lastSeenAt}</time></dd>
        <dt>Sample timestamp (UTC)</dt><dd><time dateTime={latest.recordedAt}>{latest.recordedAt}</time></dd>
        <dt>Battery charge</dt><dd>{latest.battery.chargePercent}% · {latest.battery.charging ? "Charging" : "Not charging"}</dd>
      </dl>
    </Panel>
    <Panel title="Four FSR contact-force sensor responses">
      <ul className="list-disc pl-5">{latest.fsr.map((sensor) => <li key={sensor.sensorId}>{sensor.sensorId}: {sensor.rawAdc} ADC counts (uncalibrated)</li>)}</ul>
      <p className="mt-3 text-sm">Raw ADC counts are local contact-force responses. Conversion to force requires individual calibration. These are not intracompartmental pressure measurements.</p>
    </Panel>
    <Panel title="BME280 environment and MPU6050 motion">
      <dl className="grid gap-2 sm:grid-cols-2">
        <dt>Temperature</dt><dd>{latest.environment.temperatureCelsius} °C</dd>
        <dt>Relative humidity</dt><dd>{latest.environment.relativeHumidityPercent}% RH</dd>
        <dt>Atmospheric pressure</dt><dd>{latest.environment.atmosphericPressureHpa} hPa</dd>
        <dt>Acceleration (m/s²)</dt><dd>{vector(latest.motion.accelerationMetersPerSecondSquared)}</dd>
        <dt>Angular velocity (rad/s)</dt><dd>{vector(latest.motion.angularVelocityRadiansPerSecond)}</dd>
      </dl>
      <p className="mt-3 text-sm">Environmental and motion indicators do not diagnose infection, bone displacement or cast damage.</p>
    </Panel>
    <Panel title="Simulated temperature history">
      <TemperatureChart points={history.map((reading) => ({ time: reading.recordedAt.slice(11, 16), temperatureCelsius: reading.environment.temperatureCelsius }))} />
      <table className="mt-4 w-full text-left">
        <caption className="mb-2 text-left">Demonstration readings in chronological order</caption>
        <thead><tr><th scope="col">Timestamp (UTC)</th><th scope="col">Temperature (°C)</th></tr></thead>
        <tbody>{history.map((reading) => <tr key={reading.recordedAt}><th scope="row" className="font-normal">{reading.recordedAt}</th><td>{reading.environment.temperatureCelsius}</td></tr>)}</tbody>
      </table>
    </Panel>
  </div>;
}
