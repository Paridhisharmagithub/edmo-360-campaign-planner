"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CalendarDays, CheckCircle2, CircleDollarSign, ClipboardCheck, Plus, Users, WandSparkles } from "lucide-react";
import { Shell } from "@/components/shell";

type Campaign = {
  id: string; title: string; program: string; eventStartsAt: string; status: string; paidBudgetCents: number;
  _count: { recommendations: number; assets: number };
};
type User = { id: string; email: string; name: string; role: string };

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(cents / 100);
const statusLabel: Record<string, string> = { DRAFT: "Brief draft", RECOMMENDATIONS_READY: "Plan in review", PLAN_APPROVED: "Plan approved", ASSETS_DRAFT: "Assets in review", READY_TO_LAUNCH: "Ready to launch", LAUNCHED: "Launched" };
const statusClass: Record<string, string> = { DRAFT: "status-gray", RECOMMENDATIONS_READY: "status-amber", PLAN_APPROVED: "status-leaf", ASSETS_DRAFT: "status-amber", READY_TO_LAUNCH: "status-green", LAUNCHED: "status-green" };

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const meRes = await fetch("/api/auth/me");
        const me = await meRes.json();
        if (!me.data?.user) { router.replace("/login"); return; }
        if (me.data.user.role !== "MARKETING") { router.replace("/access-denied"); return; }
        setUser(me.data.user);
        const response = await fetch("/api/campaigns");
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Unable to load campaigns.");
        setCampaigns(result.data);
      } catch (err) { setError(err instanceof Error ? err.message : "Unable to load campaigns."); }
      finally { setLoading(false); }
    }
    load();
  }, [router]);

  const stats = useMemo(() => ({
    total: campaigns.length,
    launched: campaigns.filter((campaign) => campaign.status === "LAUNCHED").length,
    pending: campaigns.reduce((sum, campaign) => sum + Math.max(0, campaign._count.assets), 0),
    budget: campaigns.reduce((sum, campaign) => sum + campaign.paidBudgetCents, 0)
  }), [campaigns]);

  return <Shell title="Overview" user={user}>
    <div className="workspace">
      <div className="page-heading">
        <div><div className="eyebrow">YOUR MARKETING WORKSPACE</div><h1>Good to see you{user?.name ? `, ${user.name.split(" ")[0]}` : ""}.</h1><p className="page-subtitle">Plan, review and launch campaigns for Connected University — with every critical decision under human control.</p></div>
        <Link href="/campaigns/new" className="btn btn-primary"><Plus size={15}/> Create campaign</Link>
      </div>
      <div className="metric-grid">
        <div className="card metric"><div className="metric-top"><span>Campaigns</span><span className="metric-icon"><CalendarDays size={16}/></span></div><div className="metric-value">{stats.total.toString().padStart(2,"0")}</div><div className="metric-foot">Total campaign workspaces</div></div>
        <div className="card metric"><div className="metric-top"><span>Launched</span><span className="metric-icon" style={{ background: "#eaf3e3", color: "#64864b" }}><CheckCircle2 size={16}/></span></div><div className="metric-value">{stats.launched.toString().padStart(2,"0")}</div><div className="metric-foot">Simulated live campaigns</div></div>
        <div className="card metric"><div className="metric-top"><span>Assets to review</span><span className="metric-icon" style={{ background: "#fff5e5", color: "#a76a25" }}><ClipboardCheck size={16}/></span></div><div className="metric-value">{stats.pending.toString().padStart(2,"0")}</div><div className="metric-foot">Across existing campaigns</div></div>
        <div className="card metric"><div className="metric-top"><span>Planned budget</span><span className="metric-icon"><CircleDollarSign size={16}/></span></div><div className="metric-value" style={{ fontSize: 23 }}>{money(stats.budget)}</div><div className="metric-foot">Sum of campaign budget caps</div></div>
      </div>
      <div className="content-grid">
        <section className="card card-pad">
          <div className="card-head"><div><h2>Campaign portfolio</h2><div className="small muted" style={{ marginTop: 5 }}>Your latest planning and launch activity</div></div><Link href="/campaigns/new" className="btn btn-outline btn-sm"><Plus size={13}/> New brief</Link></div>
          {error && <div className="alert alert-error">{error}</div>}
          {loading ? <div className="empty-state muted small">Loading your campaign workspace…</div> : campaigns.length === 0 ? <div className="empty-state"><div className="empty-icon"><WandSparkles size={22}/></div><h3>Your first campaign starts here</h3><p className="small muted">Create an event brief and turn it into a reviewed campaign plan.</p><Link href="/campaigns/new" className="btn btn-primary" style={{ marginTop: 14 }}>Create your first campaign</Link></div> : <div className="table-wrap"><table><thead><tr><th>Campaign</th><th>Event date</th><th>Budget</th><th>Needs review</th><th>Status</th><th></th></tr></thead><tbody>{campaigns.map((campaign) => <tr key={campaign.id}><td><Link href={`/campaigns/${campaign.id}`}><div className="table-title">{campaign.title}</div><div className="table-sub">{campaign.program}</div></Link></td><td>{new Date(campaign.eventStartsAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td><td>{money(campaign.paidBudgetCents)}</td><td>{campaign._count.assets}</td><td><span className={`status ${statusClass[campaign.status] ?? "status-gray"}`}>{statusLabel[campaign.status] ?? campaign.status}</span></td><td><Link href={`/campaigns/${campaign.id}`} className="btn-icon" aria-label="Open campaign"><ArrowUpRight size={15}/></Link></td></tr>)}</tbody></table></div>}
        </section>
        <aside className="card card-pad" style={{ background: "linear-gradient(150deg,#fff 0%,#f1f7e5 100%)" }}>
          <div className="eyebrow">HOW IT WORKS</div><h2>AI proposes. People approve.</h2><p className="small muted" style={{ lineHeight: 1.6, marginTop: 9 }}>Every campaign moves through a transparent workflow. Nothing launches until every asset is checked and approved by Marketing.</p>
          <div style={{ display: "grid", gap: 13, marginTop: 22 }}>
            {["Create an event brief", "Choose channel recommendations", "Edit and approve each asset", "Review compliance and launch"].map((label, index) => <div key={label} style={{ display: "flex", gap: 10, alignItems: "center" }}><div className="step-number" style={{ background: "#edf4de", color: "#49683c" }}>{index + 1}</div><div style={{ fontSize: 11, fontWeight: 700 }}>{label}</div></div>)}
          </div>
          <div className="insight-box" style={{ color: "#587345" }}><strong><Users size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 5 }}/>Role-aware by design</strong><br/>Marketing owns planning and approvals. Admissions Advisor accounts are blocked by both the UI and server APIs.</div>
        </aside>
      </div>
      <p className="tiny muted" style={{ marginTop: 18 }}>Planning estimates use illustrative channel cost assumptions. No external advertising accounts are connected.</p>
    </div>
  </Shell>;
}
