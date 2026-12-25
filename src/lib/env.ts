export function parseDataSource(value: string | undefined): "simulated" {
  if (value === undefined || value === "" || value === "simulated") return "simulated";
  throw new Error("Phase 01 supports only NEXT_PUBLIC_DATA_SOURCE=simulated.");
}
