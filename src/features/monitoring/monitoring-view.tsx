"use client";

import { Cloud, Droplets, Thermometer } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { BatteryIndicator, ConnectivityIndicator, SensorMetricCard } from "@/components/dashboard/indicators";
import { ChartContainer } from "@/components/charts/chart-container";
import { TemperatureChart } from "@/components/charts/temperature-chart";
import type { DeviceHistory, Vector3 } from "@/types/telemetry";
import { useDevice } from "@/features/device/demo";
import { DeviceFallback, DeviceNotice, LastUpdate } from "@/features/device/status";

function vector({x, y, z}: Vector3) {
  return `x ${x} · y ${y} · z ${z}`;
}

export function MonitoringView({ readings }: {readings: DeviceHistory}) {
  const device = useDevice(readings);
  if (!device.latest) return <DeviceFallback status={device.status} />;
  const {latest,history,status} = device;
  const { environment, motion } = latest;
  return <div className="stack">
    <DeviceNotice status={status} />
    <div className="flex flex-wrap items-center gap-4">
      <strong className="mr-auto">Simulated demonstration data</strong>
      <ConnectivityIndicator {...latest.connectivity} />
      <BatteryIndicator {...latest.battery} />
    </div>
    <LastUpdate at={latest.recordedAt} />
    <div className="three-up">
      <SensorMetricCard icon={Thermometer} label="Temperature" value={environment.temperatureCelsius + " °C"} />
      <SensorMetricCard icon={Droplets} label="Relative humidity" value={environment.relativeHumidityPercent + "% RH"} />
      <SensorMetricCard icon={Cloud} label="Atmospheric pressure" value={environment.atmosphericPressureHpa + " hPa"} />
    </div>
    <ChartContainer title="Simulated temperature (UTC)" table={
      <table>
        <caption>Sample time and temperature</caption>
        <thead><tr><th scope="col">Time (UTC)</th><th scope="col">Temperature (°C)</th></tr></thead>
        <tbody>{history.map(reading => <tr key={reading.recordedAt}>
          <th scope="row"><time dateTime={reading.recordedAt}>{reading.recordedAt.slice(0, 16).replace("T", " ")}</time></th>
          <td>{reading.environment.temperatureCelsius}</td>
        </tr>)}</tbody>
      </table>}>
      <TemperatureChart points={history.map(reading => ({
        time: reading.recordedAt.slice(11, 16), temperatureCelsius: reading.environment.temperatureCelsius,
      }))} />
    </ChartContainer>
    <div className="two-up">
      <Card>
        <h2>Contact force sensors</h2>
        <ul>{latest.fsr.map(sensor => <li className="data-row" key={sensor.sensorId}>
          <span>{sensor.sensorId}</span><strong>{sensor.rawAdc} ADC counts</strong>
        </li>)}</ul>
        <p className="muted mt-4">Uncalibrated FSR responses cannot measure pressure inside the limb.</p>
      </Card>
      <Card>
        <h2>Movement</h2>
        <dl className="grid gap-3">
          <dt className="muted">MPU6050 acceleration (m/s²)</dt><dd>{vector(motion.accelerationMetersPerSecondSquared)}</dd>
          <dt className="muted">Angular velocity (rad/s)</dt><dd>{vector(motion.angularVelocityRadiansPerSecond)}</dd>
        </dl>
        <p className="muted mt-4">Motion and BME280 environment readings cannot confirm a diagnosis or cast damage.</p>
      </Card>
    </div>
    <details className="card"><summary>Sample details</summary>
      <p>Device ID {latest.deviceId}</p>
      <p>Last seen <time dateTime={latest.connectivity.lastSeenAt}>{latest.connectivity.lastSeenAt}</time></p>
      <p>Sample recorded <time dateTime={latest.recordedAt}>{latest.recordedAt}</time></p>
    </details>
  </div>;
}
