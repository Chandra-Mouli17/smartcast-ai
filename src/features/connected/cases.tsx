import { Label, useCopy, useDisplayLocale } from "@/components/ui/language-provider";
import { Button, Card, Input, StatusBadge, Textarea } from "@/components/ui/primitives";
import type { Case } from "@/types/connected";
import { localDateTime } from "../wallet/controls";
import type { Context } from "./wallet";

function actions(item:Case, doctor:boolean): [string,string][] {
  if (item.state === "requested") return doctor ?
    [["confirm","Accept request"],["decline","Decline request"]] : [["cancel","Cancel appointment"]];
  if (item.state === "confirmed") {
    if (Date.parse(item.starts_at!) <= Date.now()) return doctor ? [["complete","Mark completed"]] : [];
    return [["cancel","Cancel appointment"]];
  }
  if (!doctor) return [];
  if (item.state === "received") return [["acknowledge","Acknowledge alert"]];
  if (item.state === "acknowledged") return [["review","Review alert"]];
  if (item.state === "reviewed") return [["escalate","Escalate alert"],["resolve","Resolve alert"]];
  return item.state === "escalated" ? [["resolve","Resolve alert"]] : [];
}

function status(value:string) {
  return value[0]!.toUpperCase() + value.slice(1);
}

export function Cases({patient,doctor,state,save,busy,module}: Context) {
  const locale = useDisplayLocale();
  const copy = useCopy();
  const appointment = module === "appointments";
  const items = state.cases.filter(item => item.kind === module);
  return <>
    <h2 id="module-title" tabIndex={-1}><Label source={appointment ? "Appointments & follow-ups" : "Clinical alerts"} /></h2>
    {(appointment || doctor) && <Card className="portal-card">
      <form key={items.length} onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const body = String(fields.get("body"));
        const input = fields.get("slot");
        save({op:"change",patient,action:appointment ? doctor ? "confirm" : "request" : "receive",body,
          ...(input ? {slot:new Date(String(input)).toISOString()} : {})});
      }}>
        <fieldset className="review-card" disabled={busy}>
          {appointment && <Input name="slot" label="Start (local time)" type="datetime-local" required />}
          <Textarea name="body" label={appointment ? "Reason" : "Clinical alert fixture"} required maxLength={600} rows={2} />
          <Button type="submit">{copy(appointment ? doctor ? "Create appointment" : "Request appointment" : "Save")}</Button>
        </fieldset>
      </form>
    </Card>}
    {!items.length && <p className="muted"><Label source="No matching records." /></p>}
    {items.map(item => <Card key={item.id} className="portal-card">
      <div className="portal-actions">
        <StatusBadge>{status(item.state)}</StatusBadge>
        <time dateTime={item.starts_at ?? item.created_at}>{localDateTime(item.starts_at ?? item.created_at,locale)}</time>
      </div>
      <p className="care-text">{item.body}</p>
      <div className="review-actions">
        {actions(item,doctor).map(([action,label]) => <Button key={action} variant="outline" disabled={busy}
          onClick={() => save({op:"change",patient,action,id:item.id,revision:item.revision})}>{label}</Button>)}
      </div>
    </Card>)}
  </>;
}

export function Notices({state,patient,busy,save}:Context) {
  const locale = useDisplayLocale();
  return <>
    <h2 id="module-title" tabIndex={-1}><Label source="Notifications" /></h2>
    {!state.notices.length && <p className="muted"><Label source="No notifications." /></p>}
    {state.notices.map(notice => <Card key={notice.id} className="portal-card">
      <div className="portal-actions">
        <strong><Label source={state.cases.find(item => item.id === notice.case_id)?.kind === "alerts" ? "Alerts" : "Appointments"} /></strong>
        <StatusBadge>{status(notice.state)}</StatusBadge>
        <time dateTime={notice.created_at}>{localDateTime(notice.created_at,locale)}</time>
      </div>
      {notice.read_at ? <span><Label source="Read" /></span> : <Button disabled={busy} variant="outline"
        onClick={() => save({op:"change",patient,action:"read",id:notice.case_id,revision:notice.revision})}>Mark as read</Button>}
    </Card>)}
  </>;
}
