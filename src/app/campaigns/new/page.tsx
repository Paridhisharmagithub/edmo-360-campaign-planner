"use client";

import { fromZonedTime } from "date-fns-tz";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Sparkles } from "lucide-react";
import { Shell } from "@/components/shell";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";

export default function NewCampaignPage() {
  const router = useRouter();
  const [form, setForm] = useState({ eventType: "Webinar", program: "Online MBA", title: "Online MBA Info Session", date: "2027-01-14", time: "18:00", timezone: "Asia/Kolkata", targetAudience: "Working professionals exploring flexible graduate business education", registrationGoal: "300", paidBudget: "4000" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const eventStartsAt = fromZonedTime(`${form.date}T${form.time}:00`, form.timezone).toISOString();
      const response = await fetch("/api/campaigns", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: form.title, eventType: form.eventType, program: form.program, eventStartsAt, timezone: form.timezone, targetAudience: form.targetAudience, registrationGoal: Number(form.registrationGoal), paidBudgetCents: Math.round(Number(form.paidBudget) * 100) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to create campaign.");
      const campaignId = result.data.id;
      const planResponse = await fetch(`/api/campaigns/${campaignId}/recommendations/generate`, { method: "POST" });
      const planResult = await planResponse.json();
      if (!planResponse.ok) throw new Error(planResult.error ?? "Brief saved, but recommendations could not be generated.");
      router.push(`/campaigns/${campaignId}?tab=plan`);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to create campaign."); }
    finally { setBusy(false); }
  }

  return <Shell title="Create campaign brief"><div className="workspace">
    <div className="page-heading"><div><Link href="/dashboard" className="small muted" style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 15 }}><ArrowLeft size={13}/> Back to overview</Link><div className="eyebrow">STEP 01 · EVENT BRIEF</div><h1>Give your event a starting point.</h1><p className="page-subtitle">Tell the planner what you are promoting. It will use these details to recommend channels and build campaign assets.</p></div></div>
    {error && <div className="alert alert-error">{error}</div>}
    <div className="content-grid" style={{ gridTemplateColumns: "minmax(0,1fr) 290px" }}>
      <form className="card card-pad" onSubmit={submit}>
        <div className="card-head"><div><h2>Event details</h2><div className="small muted" style={{ marginTop: 5 }}>All fields are required for a complete brief.</div></div><span className="status status-leaf">Connected University</span></div>
        <div className="form-grid">
          <div className="field"><label>Event type *</label><select className="select" value={form.eventType} onChange={(e) => update("eventType", e.target.value)}><option>Webinar</option><option>Open house</option><option>Information session</option><option>Campus event</option><option>Application workshop</option></select></div>
          <div className="field"><label>Program *</label><select className="select" value={form.program} onChange={(e) => update("program", e.target.value)}><option>Online MBA</option><option>MS in Computer Science</option><option>MS in Data Analytics</option><option>BS in Business</option><option>Graduate Certificate</option></select></div>
          <div className="field full"><label>Event title *</label><input className="input" value={form.title} onChange={(e) => update("title", e.target.value)} minLength={4} maxLength={140} required/></div>
          <div className="field"><label>Event date *</label><input className="input" type="date" value={form.date} onChange={(e) => update("date", e.target.value)} required/></div>
          <div className="field"><label>Event time *</label><input className="input" type="time" value={form.time} onChange={(e) => update("time", e.target.value)} required/></div>
          <div className="field"><label>Event timezone *</label><select className="select" value={form.timezone} onChange={(e) => update("timezone", e.target.value)}><option value="Asia/Kolkata">India Standard Time (IST)</option><option value="America/New_York">Eastern Time (ET)</option><option value="America/Chicago">Central Time (CT)</option><option value="America/Denver">Mountain Time (MT)</option><option value="America/Los_Angeles">Pacific Time (PT)</option></select></div>
          <div className="field"><label>Registration goal *</label><input className="input" type="number" min="1" max="100000" value={form.registrationGoal} onChange={(e) => update("registrationGoal", e.target.value)} required/></div>
          <div className="field full"><label>Target audience *</label><textarea className="textarea" value={form.targetAudience} onChange={(e) => update("targetAudience", e.target.value)} minLength={5} maxLength={300} required style={{ minHeight: 72 }}/><span className="field-help">Be specific about audience intent, career stage, interests or geography.</span></div>
          <div className="field"><label>Paid campaign budget (USD) *</label><div style={{ position: "relative" }}><span style={{ position: "absolute", left: 12, top: 11, color: "#78847c", fontSize: 12 }}>$</span><input className="input" style={{ paddingLeft: 26 }} type="number" min="0" step="50" value={form.paidBudget} onChange={(e) => update("paidBudget", e.target.value)} required/></div></div>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 24 }}><button className="btn btn-primary" disabled={busy} type="submit"><Sparkles size={15}/>{busy ? "Creating plan…" : "Generate campaign recommendations"}</button></div>
      </form>
      <aside className="card card-pad" style={{ height: "fit-content" }}><div className="eyebrow">BRIEF PREVIEW</div><h2>{form.title || "Your event title"}</h2><p className="small muted" style={{ lineHeight: 1.6, marginTop: 8 }}>{form.program} · {form.eventType}</p><div className="summary-row"><span className="muted">Event date</span><strong>{form.date ? formatDate(`${form.date}T12:00:00`) : "Not set"}</strong></div><div className="summary-row"><span className="muted">Registration goal</span><strong>{formatNumber(Number(form.registrationGoal || 0))}</strong></div><div className="summary-row"><span className="muted">Available budget</span><strong>{formatMoney(Number(form.paidBudget || 0) * 100)}</strong></div><div className="insight-box"><CalendarDays size={14} style={{ display: "inline", marginRight: 5, verticalAlign: "middle" }}/>The planner will produce six channel options with editable budget allocations and illustrative cost-per-registration assumptions.</div></aside>
    </div>
  </div></Shell>;
}
