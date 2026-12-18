"use client";

import { useRouter } from "next/navigation";
import { ShieldAlert, LogOut } from "lucide-react";

export default function AccessDeniedPage() {
  const router = useRouter();
  async function signOut() { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/login"); }
  return <div className="access-denied card">
    <div className="empty-icon" style={{ background: "var(--red-wash)", color: "var(--red)" }}><ShieldAlert size={25}/></div>
    <div className="eyebrow">ACCESS RESTRICTED</div>
    <h1 style={{ fontSize: 27 }}>This workspace is for Marketing users.</h1>
    <p className="page-subtitle" style={{ margin: "12px auto 22px" }}>Your Admissions Advisor account cannot access campaign planning, recommendations, approvals or launch operations.</p>
    <button className="btn btn-primary" onClick={signOut}><LogOut size={15}/> Sign out</button>
    <p className="tiny muted" style={{ marginTop: 22 }}>This restriction is also enforced by the server APIs.</p>
  </div>;
}
