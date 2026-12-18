"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BadgeCheck, GraduationCap, ShieldCheck, Sparkles } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("marketing@example.edu");
  const [password, setPassword] = useState("DemoMarketing2027!");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to sign in.");
      if (result.data.role !== "MARKETING") router.push("/access-denied");
      else router.push("/dashboard");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  return <div className="login-wrap">
    <section className="login-brand-panel">
      <div style={{ position: "relative", zIndex: 1 }}>
        <div className="brand" style={{ padding: 0 }}>
          <div className="brand-mark"><GraduationCap size={24}/></div>
          <div><div className="brand-name">EDMO 360</div><div className="brand-sub">CAMPAIGN STUDIO</div></div>
        </div>
        <div style={{ marginTop: 86, maxWidth: 510, position: "relative", zIndex: 2 }}>
          <div className="eyebrow" style={{ color: "#c9e18d" }}>AI-ASSISTED ADMISSIONS MARKETING</div>
          <h1 style={{ color: "#fbfcf5", fontSize: "clamp(38px, 4vw, 54px)", letterSpacing: "-2.8px", lineHeight: 1.02, maxWidth: 500 }}>From first brief to launch-ready.</h1>
          <p style={{ color: "#c2d0c5", fontSize: 13, lineHeight: 1.8, marginTop: 22, maxWidth: 455 }}>Plan smarter university campaigns, shape every creative asset and move through a clear approval process - all in one considered workspace.</p>

          <div style={{ marginTop: 34, padding: 18, border: "1px solid rgba(233,241,220,.18)", borderRadius: 16, background: "rgba(255,255,255,.055)", backdropFilter: "blur(8px)", maxWidth: 450 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 15 }}>
              <span style={{ fontSize: 9, fontWeight: 850, letterSpacing: 1.4, color: "#c9d9c5" }}>THE CAMPAIGN WORKFLOW</span>
              <span style={{ fontSize: 9, color: "#d3e5a4", fontWeight: 750 }}>HUMAN-CONTROLLED</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
              {[{ n: "01", label: "Brief" }, { n: "02", label: "Plan" }, { n: "03", label: "Assets" }, { n: "04", label: "Launch" }].map((step, index) => <div key={step.n} style={{ padding: "12px 8px", borderRadius: 10, background: index === 3 ? "rgba(184,215,108,.14)" : "rgba(255,255,255,.055)", border: `1px solid ${index === 3 ? "rgba(184,215,108,.35)" : "rgba(255,255,255,.08)"}` }}><div style={{ color: "#cce28e", fontSize: 9, fontWeight: 850 }}>{step.n}</div><div style={{ color: "#f6f7ee", fontSize: 10, fontWeight: 750, marginTop: 7 }}>{step.label}</div></div>)}
            </div>
            <div style={{ height: 1, background: "rgba(255,255,255,.12)", margin: "15px 0 13px" }}/>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 15, color: "#d1decf", fontSize: 9 }}>
              <span><Sparkles size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 5, color: "#c9e18d" }}/>Explainable recommendations</span>
              <span><ShieldCheck size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 5, color: "#c9e18d" }}/>Server-side guardrails</span>
              <span><BadgeCheck size={13} style={{ display: "inline", verticalAlign: "middle", marginRight: 5, color: "#c9e18d" }}/>Versioned approvals</span>
            </div>
          </div>
        </div>
      </div>
      <div style={{ color: "#9eb0a1", fontSize: 9, letterSpacing: 1.1, position: "relative", zIndex: 1 }}>CONNECTED UNIVERSITY · FICTIONAL DEMO ENVIRONMENT</div>
    </section>

    <section className="login-main">
      <div className="login-card">
        <div className="eyebrow">WELCOME TO YOUR WORKSPACE</div>
        <div className="login-title">Sign in to continue.</div>
        <p className="page-subtitle" style={{ marginBottom: 27 }}>Access campaign plans, creative reviews and launch activity for Connected University.</p>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={submit} style={{ display: "grid", gap: 15 }}>
          <div className="field"><label htmlFor="email">Work email</label><input id="email" className="input" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required/></div>
          <div className="field"><label htmlFor="password">Password</label><input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required/></div>
          <button className="btn btn-primary" type="submit" disabled={loading} style={{ marginTop: 5, padding: 13 }}>{loading ? "Signing in…" : <>Enter Campaign Studio <ArrowRight size={15}/></>}</button>
        </form>
        <div style={{ marginTop: 27 }}>
          <div className="tiny muted" style={{ fontWeight: 850, letterSpacing: 1.2 }}>DEMO ACCESS</div>
          <div className="demo-credential"><strong>Marketing:</strong> marketing@example.edu · DemoMarketing2027!</div>
          <div className="demo-credential"><strong>Admissions Advisor:</strong> advisor@example.edu · DemoAdvisor2027! <span style={{ color: "#a64b42", fontWeight: 750 }}>(restricted)</span></div>
        </div>
        <p className="tiny muted" style={{ marginTop: 24, lineHeight: 1.6 }}>All institution, event and campaign data is fictional. Launch activity is simulated.</p>
      </div>
    </section>
  </div>;
}
