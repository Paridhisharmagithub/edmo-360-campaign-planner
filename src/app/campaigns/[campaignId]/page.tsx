"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Check, CheckCircle2, CircleAlert, FileText, Globe2, Mail, Megaphone, Pencil, RefreshCw, Rocket, ShieldCheck, Sparkles, Users, WandSparkles } from "lucide-react";
import { Shell } from "@/components/shell";

type User = { id: string; name: string; email: string; role: string };
type Recommendation = { id: string; channel: string; audience: string; rationale: string; fitScore: number; budgetCents: number; costPerRegistrationCents: number; estimatedRegistrations: number; selected: boolean };
type Asset = { id: string; type: string; channel: string | null; title: string; content: Record<string, unknown>; status: string; version: number; versions?: Array<{ id: string; version: number; changeType: string; createdAt: string; changedBy: { name: string; email: string } }>; validationErrors: Array<{ code: string; message: string; field?: string }> ; approvedAt?: string | null };
type Campaign = { id: string; title: string; eventType: string; program: string; eventStartsAt: string; timezone: string; targetAudience: string; registrationGoal: number; paidBudgetCents: number; status: string; planApprovedAt?: string | null; recommendations: Recommendation[]; assets: Asset[]; launch?: { id: string; launchedAt: string; liveManifest: Array<{ assetId: string; title: string; type: string; channel: string | null; version: number }> } | null };
type Audit = { id: string; action: string; entityType: string; entityId?: string | null; details: Record<string, unknown>; createdAt: string; user: { name: string; email: string; role: string } };
type Tab = "BRIEF" | "PLAN" | "ASSETS" | "LAUNCH" | "AUDIT";

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(cents / 100);
const channelNames: Record<string, string> = { META: "Meta", LINKEDIN: "LinkedIn", GOOGLE_SEARCH: "Google Search", RETARGETING: "Retargeting", ORGANIC_SOCIAL: "Organic social", EMAIL: "Email" };
const assetNames: Record<string, string> = { META_AD: "Meta advertisement", LINKEDIN_AD: "LinkedIn advertisement", GOOGLE_AD: "Google Search advertisement", RETARGETING_AD: "Retargeting advertisement", ORGANIC_POST: "Organic social post", EMAIL: "Email campaign", LANDING_PAGE: "Landing page", REGISTRATION_FORM: "Registration form" };
const statusNames: Record<string, string> = { DRAFT: "Brief draft", RECOMMENDATIONS_READY: "Plan in review", PLAN_APPROVED: "Plan approved", ASSETS_DRAFT: "Assets in review", READY_TO_LAUNCH: "Ready to launch", LAUNCHED: "Launched" };
const statusClasses: Record<string, string> = { DRAFT: "status-gray", RECOMMENDATIONS_READY: "status-amber", PLAN_APPROVED: "status-leaf", ASSETS_DRAFT: "status-amber", READY_TO_LAUNCH: "status-green", LAUNCHED: "status-green" };

function safeText(value: unknown) { return typeof value === "string" ? value : ""; }

export default function CampaignWorkspacePage() {
  const params = useParams<{ campaignId: string }>();
  const router = useRouter();
  const campaignId = params.campaignId;
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<Tab>("PLAN");
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const selectedAssetIdRef = useRef("");
  const [editingContent, setEditingContent] = useState<Record<string, unknown>>({});
  const [audit, setAudit] = useState<Audit[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [launchDialogOpen, setLaunchDialogOpen] = useState(false);

  const load = useCallback(async () => {
    const meResponse = await fetch("/api/auth/me");
    const me = await meResponse.json();
    if (!me.data?.user) { router.replace("/login"); return; }
    if (me.data.user.role !== "MARKETING") { router.replace("/access-denied"); return; }
    setUser(me.data.user);
    const response = await fetch(`/api/campaigns/${campaignId}`);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "Unable to load campaign.");
    setCampaign(result.data);
    setRecommendations(result.data.recommendations ?? []);
    if (!selectedAssetIdRef.current && result.data.assets?.length) {
      selectedAssetIdRef.current = result.data.assets[0].id;
      setSelectedAssetId(result.data.assets[0].id);
      setEditingContent(result.data.assets[0].content ?? {});
    } else if (selectedAssetIdRef.current) {
      const match = result.data.assets?.find((item: Asset) => item.id === selectedAssetIdRef.current);
      if (match) setEditingContent(match.content ?? {});
    }
  }, [campaignId, router]);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Unable to load campaign.")).finally(() => setLoading(false));
  }, [load]);

  const selectedBudget = useMemo(() => recommendations.filter((item) => item.selected).reduce((sum, item) => sum + item.budgetCents, 0), [recommendations]);
  const estimatedRegistrations = useMemo(() => recommendations.filter((item) => item.selected).reduce((sum, item) => sum + Math.floor(item.budgetCents / item.costPerRegistrationCents), 0), [recommendations]);
  const selectedCount = recommendations.filter((item) => item.selected).length;
  const allAssetsApproved = Boolean(campaign?.assets.length) && campaign!.assets.every((asset) => asset.status === "APPROVED");
  const expectedAdType: Record<string, string> = { META: "META_AD", LINKEDIN: "LINKEDIN_AD", GOOGLE_SEARCH: "GOOGLE_AD", RETARGETING: "RETARGETING_AD", ORGANIC_SOCIAL: "ORGANIC_POST", EMAIL: "EMAIL" };
  const selectedChannels = recommendations.filter((item) => item.selected).map((item) => item.channel);
  const assetSetComplete = Boolean(campaign) && campaign!.assets.length === selectedChannels.length + 2
    && campaign!.assets.filter((asset) => asset.type === "LANDING_PAGE").length === 1
    && campaign!.assets.filter((asset) => asset.type === "REGISTRATION_FORM").length === 1
    && selectedChannels.every((channel) => campaign!.assets.filter((asset) => asset.channel === channel && asset.type === expectedAdType[channel]).length === 1);
  const selectedAsset = campaign?.assets.find((asset) => asset.id === selectedAssetId) ?? null;
  const paidBudget = campaign?.paidBudgetCents ?? 0;
  const planDirty = Boolean(campaign) && recommendations.some((item) => {
    const saved = campaign!.recommendations.find((original) => original.id === item.id);
    return !saved || saved.budgetCents !== item.budgetCents || saved.selected !== item.selected;
  });
  const assetDirty = Boolean(selectedAsset) && JSON.stringify(editingContent) !== JSON.stringify(selectedAsset!.content);

  async function request(url: string, method = "POST", body?: unknown) {
    const response = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? "The requested action failed.");
    return result.data;
  }

  async function runAction(label: string, action: () => Promise<void>) {
    setBusy(true); setError(""); setNotice("");
    try { await action(); setNotice(label); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "The requested action failed."); }
    finally { setBusy(false); }
  }

  async function savePlan() {
    const changed = recommendations.filter((item) => {
      const saved = campaign?.recommendations.find((original) => original.id === item.id);
      return !saved || saved.budgetCents !== item.budgetCents || saved.selected !== item.selected;
    });
    if (changed.length === 0) { setNotice("There are no unsaved plan changes."); return; }
    await runAction("Plan changes saved. Previous plan approval and active assets were invalidated.", async () => {
      await request(`/api/campaigns/${campaignId}/recommendations`, "PATCH", {
        recommendations: recommendations.map((recommendation) => ({
          id: recommendation.id,
          budgetCents: recommendation.budgetCents,
          selected: recommendation.selected
        }))
      });
    });
  }

  async function approvePlan() {
    await runAction("Campaign plan approved.", async () => { await request(`/api/campaigns/${campaignId}/plan/approve`); });
  }

  async function generateRecommendations() {
    await runAction("Campaign recommendations generated.", async () => {
      await request(`/api/campaigns/${campaignId}/recommendations/generate`);
    });
  }

  async function generateAssets() {
    await runAction("Campaign assets generated.", async () => { await request(`/api/campaigns/${campaignId}/assets/generate`); setTab("ASSETS"); });
  }

  async function saveAsset() {
    if (!selectedAsset) return;
    await runAction("Asset saved. Its previous approval has been reset.", async () => {
      await request(`/api/assets/${selectedAsset.id}`, "PATCH", { title: selectedAsset.title, content: editingContent });
    });
  }

  async function approveAsset() {
    if (!selectedAsset) return;
    await runAction("Asset approved.", async () => { await request(`/api/assets/${selectedAsset.id}/approve`); });
  }

  async function regenerateAsset() {
    if (!selectedAsset) return;
    await runAction("A fresh asset version has been generated. Reapproval is required.", async () => { await request(`/api/assets/${selectedAsset.id}/regenerate`); });
  }

  async function confirmLaunch() {
    await runAction("Campaign launched successfully (simulated).", async () => { await request(`/api/campaigns/${campaignId}/launch`); setTab("LAUNCH"); });
    setLaunchDialogOpen(false);
  }

  function launchCampaign() {
    setLaunchDialogOpen(true);
  }

  async function loadAudit() {
    try {
      const result = await request(`/api/campaigns/${campaignId}/audit`, "GET");
      setAudit(result as Audit[]);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to load audit history."); }
  }

  useEffect(() => { if (tab === "AUDIT") loadAudit(); }, [tab]);

  function changeRecommendation(id: string, patch: Partial<Recommendation>) {
    setRecommendations((current) => current.map((item) => item.id === id ? { ...item, ...patch, estimatedRegistrations: Math.floor((patch.budgetCents ?? item.budgetCents) / item.costPerRegistrationCents) } : item));
  }

  function updateContent(key: string, value: unknown) {
    setEditingContent((current) => ({ ...current, [key]: value }));
  }

  function updateConsent(required: boolean) {
    const fields = Array.isArray(editingContent.fields) ? [...editingContent.fields as Array<Record<string, unknown>>] : [];
    const index = fields.findIndex((field) => field.id === "emailConsent");
    if (index >= 0) fields[index] = { ...fields[index], type: "checkbox", required };
    else fields.push({ id: "emailConsent", label: "I agree to receive event-related email updates from Connected University.", type: "checkbox", required });
    updateContent("fields", fields);
  }

  function updateFormField(index: number, patch: Partial<Record<string, unknown>>) {
    const fields = Array.isArray(editingContent.fields) ? [...editingContent.fields as Array<Record<string, unknown>>] : [];
    if (!fields[index]) return;
    fields[index] = { ...fields[index], ...patch };
    updateContent("fields", fields);
  }

  function selectAsset(asset: Asset) {
    if (assetDirty && !window.confirm("Discard your unsaved edits to this asset?")) return;
    selectedAssetIdRef.current = asset.id;
    setSelectedAssetId(asset.id);
    setEditingContent(asset.content ?? {});
  }

  if (loading) return <Shell title="Campaign workspace" user={user}><div className="workspace"><div className="card card-pad muted small">Loading campaign workspace…</div></div></Shell>;
  if (!campaign) return <Shell title="Campaign workspace" user={user}><div className="workspace"><div className="alert alert-error">{error || "Campaign not found."}</div></div></Shell>;

  const steps = [
    { label: "Brief", detail: "Event details", done: true, tab: "BRIEF" as Tab },
    { label: "Plan", detail: "Channel selection", done: Boolean(campaign.planApprovedAt), tab: "PLAN" as Tab },
    { label: "Assets", detail: "Creative approvals", done: allAssetsApproved, tab: "ASSETS" as Tab },
    { label: "Launch", detail: "Final confirmation", done: campaign.status === "LAUNCHED", tab: "LAUNCH" as Tab }
  ];

  return <Shell title="Campaign workspace" user={user}><div className="workspace">
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 17, flexWrap: "wrap" }}>
      <div><div className="eyebrow">CAMPAIGNS / {campaign.program.toUpperCase()}</div><h1 style={{ fontSize: 27 }}>{campaign.title}</h1><div className="small muted" style={{ marginTop: 8, display: "flex", gap: 13, flexWrap: "wrap" }}><span>{new Date(campaign.eventStartsAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: campaign.timezone })} ({campaign.timezone})</span><span>·</span><span>{campaign.program}</span><span>·</span><span>Goal: {campaign.registrationGoal.toLocaleString()}</span><span>·</span><span>Budget: {money(paidBudget)}</span></div></div>
      <span className={`status ${statusClasses[campaign.status] ?? "status-gray"}`}>{statusNames[campaign.status] ?? campaign.status}</span>
    </div>

    <div className="workflow">{steps.map((step, index) => <button key={step.label} type="button" className={`workflow-step ${tab === step.tab ? "active" : ""} ${step.done ? "done" : ""}`} onClick={() => setTab(step.tab)}><div className="step-number">{step.done ? <Check size={14}/> : index + 1}</div><div style={{ minWidth: 0, textAlign: "left" }}><div className="step-title">{step.label}</div><div className="step-caption">{step.detail}</div></div></button>)}</div>

    {error && <div className="alert alert-error">{error}</div>}{notice && <div className="alert alert-success">{notice}</div>}

    <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 16 }}>
      {(["BRIEF", "PLAN", "ASSETS", "LAUNCH", "AUDIT"] as Tab[]).map((item) => <button key={item} className={`btn ${tab === item ? "btn-primary" : "btn-outline"} btn-sm`} onClick={() => setTab(item)}>{item === "BRIEF" ? "Brief" : item === "PLAN" ? "Recommendations" : item === "ASSETS" ? "Asset studio" : item === "LAUNCH" ? "Launch review" : "Audit trail"}</button>)}
    </div>

    {tab === "BRIEF" && <div className="content-grid">
      <section className="card card-pad"><div className="card-head"><div><h2>Event brief</h2><div className="small muted" style={{ marginTop: 5 }}>The source of truth for every recommendation and generated asset.</div></div><span className="status status-green">Saved</span></div>
        <div className="form-grid"><div><div className="tiny muted">EVENT TYPE</div><strong className="small">{campaign.eventType}</strong></div><div><div className="tiny muted">PROGRAM</div><strong className="small">{campaign.program}</strong></div><div className="field full"><div className="tiny muted">TARGET AUDIENCE</div><strong className="small" style={{ lineHeight: 1.6 }}>{campaign.targetAudience}</strong></div><div><div className="tiny muted">REGISTRATION GOAL</div><strong className="small">{campaign.registrationGoal.toLocaleString()}</strong></div><div><div className="tiny muted">PAID BUDGET</div><strong className="small">{money(paidBudget)}</strong></div></div>
        <div className="insight-box">Briefs are immutable after creation in this prototype. To change event details, create a revised campaign brief so the old plan and approvals remain auditable.</div>
      </section>
      <aside className="card card-pad"><h2>Campaign readiness</h2><div className="summary-row"><span className="muted">Recommendations</span><strong>{recommendations.length}/6</strong></div><div className="summary-row"><span className="muted">Selected channels</span><strong>{selectedCount}</strong></div><div className="summary-row"><span className="muted">Generated assets</span><strong>{campaign.assets.length}</strong></div><div className="summary-row"><span className="muted">Approved assets</span><strong>{campaign.assets.filter((asset) => asset.status === "APPROVED").length}</strong></div><button className="btn btn-primary" style={{ width: "100%", marginTop: 12 }} onClick={() => setTab("PLAN")}>Review recommendations</button></aside>
    </div>}

    {tab === "PLAN" && <div className="content-grid">
      <section className="card card-pad"><div className="card-head"><div><h2>Build your campaign mix</h2><div className="small muted" style={{ marginTop: 5 }}>Recommendations are matched to audience intent and the event context.</div></div><span className="status status-leaf"><Sparkles size={11}/> Explainable channel mix</span></div>
        {recommendations.length === 0 ? <div className="empty-state"><div className="empty-icon"><WandSparkles size={22}/></div><h3>Your brief is saved. Recommendations are not ready yet.</h3><p className="small muted">Generate the six channel options now. This can be retried safely if a provider request fails.</p><button className="btn btn-primary" style={{ marginTop: 14 }} disabled={busy} onClick={generateRecommendations}><Sparkles size={14}/> Generate recommendations</button></div> : <>
        <div className="channel-scroll"><div style={{ minWidth: 790 }}><div className="channel-row" style={{ background: "#f4f3ec", border: 0, marginBottom: 8, padding: "9px 12px" }}><div className="tiny muted">CHANNEL</div><div className="tiny muted">AUDIENCE</div><div className="tiny muted">WHY IT FITS</div><div className="tiny muted">BUDGET</div><div className="tiny muted">COST / REG.</div><div className="tiny muted">EST. REG.</div><div className="tiny muted">USE</div></div>
          {recommendations.map((item) => <div className={`channel-row ${item.selected ? "selected" : ""}`} key={item.id}><div><div className="channel-name">{channelNames[item.channel] ?? item.channel}</div><div className="channel-sub">Fit score · {item.fitScore}/100</div></div><div className="channel-copy">{item.audience}</div><div className="channel-copy">{item.rationale}</div><div>{["ORGANIC_SOCIAL", "EMAIL"].includes(item.channel) ? <span className="tiny muted">Owned · $0 paid</span> : <input className="money-input" aria-label={`${item.channel} budget in dollars`} type="number" min="0" step="1" value={Math.round(item.budgetCents / 100)} onChange={(e) => changeRecommendation(item.id, { budgetCents: Math.max(0, Math.round(Number(e.target.value || 0) * 100)) })}/>}</div><div className="small">{money(item.costPerRegistrationCents)}</div><div className="small" style={{ fontWeight: 800 }}>{Math.floor(item.budgetCents / item.costPerRegistrationCents)}</div><div style={{ textAlign: "center" }}><input className="checkbox" aria-label={`Select ${item.channel}`} type="checkbox" checked={item.selected} onChange={(e) => changeRecommendation(item.id, { selected: e.target.checked })}/></div></div>)}
        </div></div>
        {planDirty && <div className="alert alert-amber" style={{ marginTop: 12 }}>You have unsaved channel changes. Save them before approving the plan or moving to launch.</div>}
        <div className="alert alert-info" style={{ marginTop: 12, marginBottom: 0 }}>Cost per registration values are transparent planning assumptions, not live advertising-platform benchmarks. Forecast = allocated budget ÷ assumed cost per registration.</div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginTop: 18, flexWrap: "wrap" }}><button className="btn btn-outline" disabled={busy} onClick={savePlan}>Save plan changes</button><div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}><button className="btn btn-primary" disabled={busy || planDirty || selectedCount === 0 || selectedBudget > paidBudget || Boolean(campaign.planApprovedAt)} onClick={approvePlan}><CheckCircle2 size={14}/> Approve plan</button><button className="btn btn-primary" disabled={busy || planDirty || !campaign.planApprovedAt} onClick={generateAssets}><WandSparkles size={14}/> Generate assets</button></div></div>
        </>}
      </section>
      <aside className="card summary-card"><div className="card-head" style={{ marginBottom: 5 }}><h2>Plan summary</h2><span className="status status-leaf">Live forecast</span></div>
        <div className="summary-row"><span className="muted">Registration goal</span><strong className="summary-value">{campaign.registrationGoal.toLocaleString()}</strong></div>
        <div className="summary-row"><span className="muted">Estimated registrations</span><strong className="summary-value" style={{ color: estimatedRegistrations >= campaign.registrationGoal ? "#64864b" : "#a76a25" }}>{estimatedRegistrations.toLocaleString()}</strong></div>
        <div className="summary-row"><span className="muted">Selected budget</span><strong className="summary-value">{money(selectedBudget)}</strong></div>
        <div className="summary-row"><span className="muted">Remaining budget</span><strong className="summary-value">{money(paidBudget - selectedBudget)}</strong></div>
        <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.min(100, paidBudget ? selectedBudget / paidBudget * 100 : 0)}%` }}/></div>
        <div className="summary-row" style={{ border: 0 }}><span className="muted">Goal attainment</span><strong>{Math.round(estimatedRegistrations / Math.max(1, campaign.registrationGoal) * 100)}%</strong></div>
        {selectedBudget > paidBudget ? <div className="alert alert-error" style={{ marginTop: 12 }}>Selected budget exceeds the campaign cap.</div> : estimatedRegistrations >= campaign.registrationGoal ? <div className="alert alert-success" style={{ marginTop: 12 }}>The current estimate meets or exceeds the registration goal.</div> : <div className="alert alert-info" style={{ marginTop: 12 }}>The current estimate is {Math.max(0, campaign.registrationGoal - estimatedRegistrations).toLocaleString()} registrations below goal. Adjust the mix or budget.</div>}
        <div className="insight-box"><strong>Why these options?</strong><br/>We combine high-intent search, professional reach, social discovery and follow-up channels. Fit scores and CPR values are illustrative and configurable.</div>
      </aside>
    </div>}

    {tab === "ASSETS" && <div>
      {!campaign.planApprovedAt && <div className="alert alert-error">Approve the campaign plan before generating creative assets.</div>}
      {campaign.planApprovedAt && campaign.assets.length === 0 && <div className="card empty-state"><div className="empty-icon"><WandSparkles size={22}/></div><h3>Your creative workspace is ready</h3><p className="small muted">Generate one ad per selected channel, plus a landing page and registration form.</p><button className="btn btn-primary" style={{ marginTop: 15 }} disabled={busy} onClick={generateAssets}><Sparkles size={14}/> Generate campaign assets</button></div>}
      {campaign.assets.length > 0 && <div className="asset-layout">
        <div className="card asset-list"><div className="tiny muted" style={{ padding: "8px 10px", fontWeight: 800, letterSpacing: 1 }}>CAMPAIGN ASSETS · {campaign.assets.length}</div>{campaign.assets.map((asset) => <button key={asset.id} className={`asset-item ${asset.id === selectedAssetId ? "active" : ""}`} onClick={() => selectAsset(asset)}><div style={{ color: "inherit" }}>{asset.type === "LANDING_PAGE" ? <Globe2 size={17}/> : asset.type === "REGISTRATION_FORM" ? <FileText size={17}/> : asset.type === "EMAIL" ? <Mail size={17}/> : <Megaphone size={17}/>}</div><div style={{ minWidth: 0, flex: 1 }}><div className="asset-item-name">{assetNames[asset.type] ?? asset.type}</div><div className="asset-item-sub">{asset.channel ? channelNames[asset.channel] ?? asset.channel : "Core asset"} · v{asset.version}</div></div><span className={`status ${asset.status === "APPROVED" ? "status-green" : "status-amber"}`}>{asset.status === "APPROVED" ? "Approved" : "Pending"}</span></button>)}</div>
        <section className="card asset-editor">
          {selectedAsset && <>
            <div className="card-head"><div><div className="eyebrow">ASSET STUDIO · VERSION {selectedAsset.version}</div><h2>{selectedAsset.title}</h2><div className="small muted" style={{ marginTop: 5 }}>{assetNames[selectedAsset.type]}{selectedAsset.channel ? ` · ${channelNames[selectedAsset.channel] ?? selectedAsset.channel}` : ""}</div></div><span className={`status ${selectedAsset.status === "APPROVED" ? "status-green" : "status-amber"}`}>{selectedAsset.status}</span></div>
            {Object.entries(editingContent).filter(([key, value]) => typeof value === "string" && !["destination"].includes(key)).map(([key, value]) => <div className="field" key={key} style={{ marginBottom: 13 }}><label>{key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}{selectedAsset.type === "GOOGLE_AD" && key === "headline" ? ` · ${Array.from(String(value)).length}/30` : selectedAsset.type === "GOOGLE_AD" && key === "description" ? ` · ${Array.from(String(value)).length}/90` : ""}</label><textarea className="textarea" value={String(value)} onChange={(e) => updateContent(key, e.target.value)} rows={key.toLowerCase().includes("text") || key === "body" || key === "description" ? 4 : 2}/></div>)}
            {selectedAsset.type === "REGISTRATION_FORM" && <div style={{ padding: 13, border: "1px solid var(--line)", borderRadius: 10, marginBottom: 14 }}><div className="small" style={{ fontWeight: 800, marginBottom: 9 }}>Registration fields</div>{(Array.isArray(editingContent.fields) ? editingContent.fields as Array<Record<string, unknown>> : []).map((field, index) => <div key={String(field.id ?? index)} style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 10, alignItems: "center", padding: "9px 0", borderBottom: "1px solid var(--line)" }}><div><div className="tiny muted" style={{ marginBottom: 5 }}>{String(field.id ?? `field-${index}`)} · {String(field.type)}</div><input className="input" aria-label={`Registration field label ${index + 1}`} value={String(field.label ?? "")} onChange={(event) => updateFormField(index, { label: event.target.value })}/></div><label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 9, fontWeight: 700, whiteSpace: "nowrap" }}><input className="checkbox" type="checkbox" checked={Boolean(field.required)} disabled={field.id === "emailConsent"} onChange={(event) => updateFormField(index, { required: event.target.checked })}/> Required</label></div>)}<label style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 11, fontWeight: 700, marginTop: 12 }}><input className="checkbox" type="checkbox" checked={Boolean((Array.isArray(editingContent.fields) ? editingContent.fields as Array<Record<string, unknown>> : []).find((f) => f.id === "emailConsent")?.required)} onChange={(e) => updateConsent(e.target.checked)}/> Require explicit email consent</label></div>}
            {selectedAsset.type === "GOOGLE_AD" && <div className="alert alert-info">Google Search limits: headline 30 characters · description 90 characters.</div>}
            <div style={{ marginTop: 15, padding: 16, background: "#fcfbf7", border: "1px solid var(--line)", borderRadius: 12 }}>
              <div className="eyebrow" style={{ marginBottom: 8 }}>CONTENT PREVIEW · CURRENT EDITS</div>
              <div style={{ background: "white", border: "1px solid #e5e5da", borderRadius: 10, padding: 15, maxWidth: 600 }}>
                <div className="tiny muted" style={{ marginBottom: 8 }}>CONNECTED UNIVERSITY {selectedAsset.type.includes("AD") ? "· SPONSORED" : ""}</div>
                <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-.35px", lineHeight: 1.3 }}>{safeText(editingContent.headline) || safeText(editingContent.subject) || selectedAsset.title}</div>
                <div className="small muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.6, marginTop: 8 }}>{safeText(editingContent.primaryText) || safeText(editingContent.body) || safeText(editingContent.description) || "Your edited campaign content will appear here."}</div>
                <div style={{ display: "inline-flex", marginTop: 12, background: "#183b31", color: "white", padding: "8px 12px", borderRadius: 7, fontSize: 10, fontWeight: 800 }}>{safeText(editingContent.callToAction) || safeText(editingContent.submitLabel) || "Learn more"}</div>
              </div>
            </div>
            {assetDirty && <div className="alert alert-amber" style={{ marginTop: 10 }}>You have unsaved edits. Save the new version before regenerating, approving or launching.</div>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}><button className="btn btn-outline" disabled={busy || assetDirty} onClick={regenerateAsset}><RefreshCw size={14}/> Regenerate</button><button className="btn btn-secondary" disabled={busy || !assetDirty} onClick={saveAsset}><Pencil size={14}/> Save edits</button><button className="btn btn-primary" disabled={busy || assetDirty || selectedAsset.status === "APPROVED"} onClick={approveAsset}><CheckCircle2 size={14}/> Approve asset</button></div>
            {selectedAsset.versions && selectedAsset.versions.length > 0 && <div style={{ marginTop: 22, borderTop: "1px solid var(--line)", paddingTop: 17 }}><div className="card-head" style={{ marginBottom: 8 }}><h3>Version history</h3><span className="tiny muted">Latest {selectedAsset.versions.length}</span></div>{selectedAsset.versions.map((version) => <div className="summary-row" key={version.id}><div><div style={{ fontWeight: 750 }}>Version {version.version} · {version.changeType.toLowerCase()}</div><div className="tiny muted">{version.changedBy.name} · {new Date(version.createdAt).toLocaleString()}</div></div>{version.version === selectedAsset.version ? <span className="status status-leaf">Current</span> : <span className="status status-gray">Previous</span>}</div>)}</div>}
            <div style={{ marginTop: 22, borderTop: "1px solid var(--line)", paddingTop: 17 }}><div className="card-head" style={{ marginBottom: 10 }}><h3>Compliance checks</h3><span className={`status ${(Array.isArray(selectedAsset.validationErrors) && selectedAsset.validationErrors.length > 0) ? "status-red" : "status-green"}`}>{Array.isArray(selectedAsset.validationErrors) && selectedAsset.validationErrors.length > 0 ? "Needs attention" : "No saved issues"}</span></div><div className="validation-list">{(Array.isArray(selectedAsset.validationErrors) && selectedAsset.validationErrors.length > 0) ? selectedAsset.validationErrors.map((issue, index) => <div key={`${issue.code}-${index}`} className="validation-item fail"><CircleAlert size={14}/><span><strong>{issue.code}</strong><br/>{issue.message}</span></div>) : <div className="validation-item pass"><ShieldCheck size={14}/><span>Saved validation snapshot is clear. The server rechecks the current content again when approval is requested.</span></div>}</div></div>
          </>}
        </section>
      </div>}
    </div>}

    {tab === "LAUNCH" && <div className="content-grid">
      <section className="card card-pad"><div className="card-head"><div><h2>Final launch review</h2><div className="small muted" style={{ marginTop: 5 }}>Only approved and compliant asset versions can be simulated as live.</div></div><span className={`status ${campaign.status === "LAUNCHED" ? "status-green" : allAssetsApproved ? "status-green" : "status-amber"}`}>{campaign.status === "LAUNCHED" ? "Launched" : allAssetsApproved ? "Ready" : "Review required"}</span></div>
        {(planDirty || assetDirty) && <div className="alert alert-error">Save or discard your unsaved edits before launching. The launch manifest always uses the latest saved and approved versions.</div>}
        {campaign.launch ? <div className="launch-hero"><div className="launch-icon"><CheckCircle2 size={32}/></div><h2 style={{ fontSize: 25 }}>Campaign launched successfully.</h2><p className="small muted" style={{ marginTop: 8 }}>Simulated launch recorded on {new Date(campaign.launch.launchedAt).toLocaleString()}.</p></div> : <>
          <div className="validation-list">{[
            { label: "Campaign plan approved", pass: Boolean(campaign.planApprovedAt) },
            { label: "At least one channel selected", pass: selectedCount > 0 },
            { label: "One ad per selected channel, plus landing page and form", pass: assetSetComplete },
            { label: "Every asset individually approved", pass: allAssetsApproved },
            { label: "Current asset versions pass server-side checks", pass: campaign.assets.every((asset) => Array.isArray(asset.validationErrors) && asset.validationErrors.length === 0) }
          ].map((item) => <div key={item.label} className={`validation-item ${item.pass ? "pass" : "fail"}`}>{item.pass ? <CheckCircle2 size={15}/> : <CircleAlert size={15}/>}<span>{item.label}</span><strong style={{ marginLeft: "auto" }}>{item.pass ? "Complete" : "Pending"}</strong></div>)}</div>
          <div className="alert alert-info" style={{ marginTop: 17 }}>This prototype simulates launch. It does not connect to Meta, LinkedIn or Google advertising accounts and does not publish real campaigns.</div>
          <button className="btn btn-primary" style={{ width: "100%", marginTop: 7, padding: 13 }} disabled={busy || planDirty || assetDirty || !campaign.planApprovedAt || !allAssetsApproved || !assetSetComplete} onClick={launchCampaign}><Rocket size={15}/> Confirm and simulate launch</button>
        </>}
      </section>
      <aside className="card card-pad"><h2>Launch manifest</h2><p className="small muted" style={{ marginTop: 5 }}>Asset versions that will be recorded as live.</p>{campaign.assets.length === 0 ? <div className="empty-state small muted">No assets generated yet.</div> : campaign.assets.map((asset) => <div className="summary-row" key={asset.id}><div><div style={{ fontWeight: 750 }}>{assetNames[asset.type] ?? asset.type}</div><div className="tiny muted">{asset.channel ? channelNames[asset.channel] : "Core asset"} · v{asset.version}</div></div><span className={`status ${asset.status === "APPROVED" ? "status-green" : "status-amber"}`}>{asset.status}</span></div>)}</aside>
    </div>}

    {tab === "AUDIT" && <section className="card card-pad"><div className="card-head"><div><h2>Campaign activity</h2><div className="small muted" style={{ marginTop: 5 }}>A timestamped record of decisions and changes made to this campaign.</div></div><button className="btn btn-outline btn-sm" onClick={loadAudit}><RefreshCw size={13}/> Refresh</button></div>{audit.length === 0 ? <div className="empty-state muted small">No audit events recorded yet.</div> : audit.map((entry) => <div className="audit-item" key={entry.id}><div className="audit-dot"><HistoryIcon action={entry.action}/></div><div><div className="audit-title">{entry.action.replaceAll("_", " ").toLowerCase().replace(/^./, (s) => s.toUpperCase())}</div><div className="audit-meta">{entry.user.name} · {entry.user.email} · {new Date(entry.createdAt).toLocaleString()}</div><div className="tiny muted" style={{ marginTop: 5 }}>{entry.entityType}{entry.entityId ? ` · ${entry.entityId}` : ""} · {JSON.stringify(entry.details)}</div></div></div>)}</section>}

    <p className="tiny muted" style={{ marginTop: 18 }}>EDMO 360 Campaign Studio · Fictional Connected University data · All launch actions are simulated.</p>
    {launchDialogOpen && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setLaunchDialogOpen(false); }}>
      <section className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="launch-dialog-title">
        <div className="confirm-dialog-icon"><Rocket size={24}/></div>
        <h2 id="launch-dialog-title">Confirm simulated launch</h2>
        <p>The currently approved asset versions will be recorded as live. This prototype does not publish to external advertising platforms.</p>
        <div className="confirm-dialog-actions">
          <button className="btn btn-outline" type="button" disabled={busy} onClick={() => setLaunchDialogOpen(false)}>Cancel</button>
          <button className="btn btn-primary" type="button" disabled={busy} onClick={confirmLaunch}>{busy ? "Launching…" : "Confirm launch"}</button>
        </div>
      </section>
    </div>}
  </div></Shell>;
}

function HistoryIcon({ action }: { action: string }) {
  if (action.includes("APPROVED")) return <Check size={14}/>;
  if (action.includes("LAUNCH")) return <Rocket size={14}/>;
  if (action.includes("GENERATED")) return <Sparkles size={14}/>;
  return <Pencil size={14}/>;
}
