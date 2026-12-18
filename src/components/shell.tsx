"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { GraduationCap, LayoutDashboard, CalendarRange, CalendarPlus, LogOut, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

type User = { id: string; name: string; email: string; role: string };

export function Shell({ children, title = "Campaign Studio", user: initialUser }: { children: React.ReactNode; title?: string; user?: User | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(initialUser ?? null);

  useEffect(() => {
    if (!user) fetch("/api/auth/me").then((r) => r.json()).then((r) => {
      if (!r.data?.user) router.replace("/login");
      else if (r.data.user.role !== "MARKETING") router.replace("/access-denied");
      else setUser(r.data.user);
    }).catch(() => router.replace("/login"));
  }, [user, router]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  const nav = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard, isActive: pathname === "/dashboard" },
    { href: "/campaigns", label: "Campaigns", icon: CalendarRange, isActive: pathname === "/campaigns" || (pathname.startsWith("/campaigns/") && pathname !== "/campaigns/new") },
    { href: "/campaigns/new", label: "Create campaign", icon: CalendarPlus, isActive: pathname === "/campaigns/new" }
  ];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark"><GraduationCap size={23}/></div>
        <div className="brand-copy"><div className="brand-name">EDMO 360</div><div className="brand-sub">CAMPAIGN STUDIO</div></div>
      </div>
      <div className="nav-label">WORKSPACE</div>
      {nav.map((item) => {
        const Icon = item.icon;
        return <Link key={item.label} href={item.href} className={`nav-link ${item.isActive ? "active" : ""}`}><Icon size={17}/><span>{item.label}</span>{item.isActive && <ChevronRight size={13} style={{ marginLeft: "auto" }}/>}</Link>;
      })}
      <div className="nav-spacer"/>
      <div className="user-card">
        <div className="avatar">{user?.name?.split(" ").map((part) => part[0]).join("").slice(0,2) ?? "CU"}</div>
        <div className="user-copy" style={{ minWidth: 0, flex: 1 }}><div className="user-name">{user?.name ?? "Marketing user"}</div><div className="user-email">{user?.email ?? "marketing@example.edu"}</div></div>
        <button className="btn-icon" title="Sign out" onClick={logout}><LogOut size={15}/></button>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="topbar-title">{title}</div><div className="topbar-right"><span className="status status-green">● Connected University</span><span className="muted tiny">Human approval required</span></div></header>
      {children}
    </main>
  </div>;
}
