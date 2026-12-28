import type { Command, Workspace } from "../../types/connected";
import type { Report } from "../../types/clinical-reports";

export async function send(command: Command) {
  const response = await fetch("/api/records", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify(command), cache:"no-store", redirect:"error",
  });
  if (!response.ok) throw new Error("Access denied");
  return response;
}

export async function load(patient?: string): Promise<Workspace> {
  const result = await send(patient ? {op:"load",patient} : {op:"load"});
  return result.json();
}

export async function report(patient:string, exporting:boolean): Promise<Report> {
  return (await send({op:"report",patient,exporting})).json();
}

export function download(blob:Blob, name:string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
