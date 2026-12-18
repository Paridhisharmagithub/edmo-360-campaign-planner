"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CalendarDays, Filter, Plus, Search, SlidersHorizontal } from "lucide-react";
import { Shell } from "@/components/shell";

type Campaign = {
  id: string;
  title: string;
  program: string;
  eventType: string;
  eventStartsAt: string;
  timezone: string;
  status: string;
  paidBudgetCents: number;
  registrationGoal: number;
  _count: { recommendations: number; assets: number };
};
type User = { id: string; name: string; email: string; role: string };

const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(cents / 100);
const statusLabel: Record<string, string> = {
  DRAFT: "Brief draft", RECOMMENDATIONS_READY: "Plan in review", PLAN_APPROVED: "Plan approved",
  ASSETS_DRAFT: "Assets in review", READY_TO_LAUNCH: "Ready to launch", LAUNCHED: "Launched"
};
const statusClass: Record<string, string> = {
  DRAFT: "status-gray", RECOMMENDATIONS_READY: "status-amber", PLAN_APPROVED: "status-leaf",
  ASSETS_DRAFT: "status-amber", READY_TO_LAUNCH: "status-green", LAUNCHED: "status-green"
};

export default function CampaignsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const meResponse = await fetch("/api/auth/me");
        const me = await meResponse.json();
        if (!me.data?.user) { router.replace("/login"); return; }
        if (me.data.user.role !== "MARKETING") { router.replace("/access-denied"); return; }
        if (active) setUser(me.data.user);
        const response = await fetch("/api/campaigns");
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Unable to load campaigns.");
        if (active) setCampaigns(result.data);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load campaigns.");
      } finally { if (active) setLoading(false); }
    }
    load();
    return () => { active = false; };
  }, [router]);

  const filtered = useMemo(() => campaigns.filter((campaign) => {
    const matchesSearch = `${campaign.title} ${campaign.program} ${campaign.eventType}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (status === "ALL" || campaign.status === status);
  }), [campaigns, search, status]);

  return <Shell title="Campaigns" user={user}>
    <div className="workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">CONNECTED UNIVERSITY · CAMPAIGN PORTFOLIO</div>
          <h1>All campaigns, one workspace.</h1>
          <p className="page-subtitle">Track every event brief from its first recommendation through asset review and simulated launch.</p>
        </div>
        <Link href="/campaigns/new" className="btn btn-primary"><Plus size={15}/> New campaign</Link>
      </div>

      <div className="metric-grid">
        <div className="card metric"><div className="metric-top">Total campaigns <span className="metric-icon"><CalendarDays size={16}/></span></div><div className="metric-value">{campaigns.length.toString().padStart(2, "0")}</div><div className="metric-foot">Saved campaign workspaces</div></div>
        <div className="card metric"><div className="metric-top">In progress <span className="metric-icon"><SlidersHorizontal size={16}/></span></div><div className="metric-value">{campaigns.filter((item) => item.status !== "LAUNCHED").length.toString().padStart(2, "0")}</div><div className="metric-foot">Briefs, plans and assets being reviewed</div></div>
        <div className="card metric"><div className="metric-top">Ready to launch <span className="metric-icon"><Filter size={16}/></span></div><div className="metric-value">{campaigns.filter((item) => item.status === "READY_TO_LAUNCH").length.toString().padStart(2, "0")}</div><div className="metric-foot">All approvals complete</div></div>
        <div className="card metric"><div className="metric-top">Launched <span className="metric-icon"><ArrowUpRight size={16}/></span></div><div className="metric-value">{campaigns.filter((item) => item.status === "LAUNCHED").length.toString().padStart(2, "0")}</div><div className="metric-foot">Simulated campaign launches</div></div>
      </div>

      <section className="card card-pad">
        <div className="card-head">
          <div><h2>Campaign portfolio</h2><p className="small muted" style={{ margin: "5px 0 0" }}>Search by campaign, program or event type.</p></div>
          <span className="status status-gray">{filtered.length} shown</span>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 18 }}>
          <div style={{ position: "relative", flex: "1 1 260px" }}>
            <Search size={14} style={{ position: "absolute", left: 12, top: 12, color: "var(--muted)" }}/>
            <input aria-label="Search campaigns" className="input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search campaigns…" style={{ paddingLeft: 35 }}/>
          </div>
          <select aria-label="Filter by status" className="select" value={status} onChange={(event) => setStatus(event.target.value)} style={{ width: "auto", minWidth: 190 }}>
            <option value="ALL">All statuses</option>
            {Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        {loading ? <div className="empty-state muted small">Loading campaign portfolio…</div> : filtered.length === 0 ? <div className="empty-state"><div className="empty-icon"><CalendarDays size={22}/></div><h3>{campaigns.length ? "No campaigns match these filters" : "Your campaign portfolio is empty"}</h3><p className="small muted">{campaigns.length ? "Try a different search or status." : "Create an event brief to start your first campaign."}</p>{!campaigns.length && <Link href="/campaigns/new" className="btn btn-primary" style={{ marginTop: 14 }}>Create campaign</Link>}</div> : <div className="table-wrap"><table><thead><tr><th>Campaign</th><th>Event</th><th>Event date</th><th>Registration goal</th><th>Paid budget</th><th>Assets to review</th><th>Status</th><th></th></tr></thead><tbody>
          {filtered.map((campaign) => <tr key={campaign.id}>
            <td><Link href={`/campaigns/${campaign.id}`}><div className="table-title">{campaign.title}</div><div className="table-sub">{campaign.program}</div></Link></td>
            <td>{campaign.eventType}</td>
            <td>{new Date(campaign.eventStartsAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: campaign.timezone })}</td>
            <td>{campaign.registrationGoal.toLocaleString("en-US")}</td>
            <td>{money(campaign.paidBudgetCents)}</td>
            <td>{campaign._count.assets}</td>
            <td><span className={`status ${statusClass[campaign.status] ?? "status-gray"}`}>{statusLabel[campaign.status] ?? campaign.status}</span></td>
            <td><Link href={`/campaigns/${campaign.id}`} className="btn-icon" aria-label={`Open ${campaign.title}`}><ArrowUpRight size={15}/></Link></td>
          </tr>)}
        </tbody></table></div>}
      </section>
      <p className="tiny muted" style={{ marginTop: 17 }}>All records belong to the fictional Connected University demo environment. Launch is simulated; no advertising platform is connected.</p>
    </div>
  </Shell>;
}
