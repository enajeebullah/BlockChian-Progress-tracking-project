import Link from "next/link";
import {
  ArrowUpRight,
  BookOpenCheck,
  GraduationCap,
  LayoutDashboard,
  Plus,
  UserRound,
} from "lucide-react";
import WalletButton from "./WalletButton";

type DashboardShellProps = {
  role: "teacher" | "student";
  active: "overview" | "assignments";
  children: React.ReactNode;
};

export default function DashboardShell({
  role,
  active,
  children,
}: DashboardShellProps) {
  const teacher = role === "teacher";
  const roleLabel = teacher ? "Teacher workspace" : "Student workspace";

  return (
    <div className="dashboard-app">
      <aside className="sidebar">
        <Link aria-label="LedgerLearn home" className="brand sidebar-brand" href="/">
          <span className="brand-mark"><GraduationCap size={20} /></span>
          <span>ledger<span className="brand-light">learn</span></span>
        </Link>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-switcher">
          <span className={`workspace-avatar${teacher ? "" : " student-avatar"}`}>
            {teacher ? <BookOpenCheck size={17} /> : <UserRound size={17} />}
          </span>
          <span><strong>{roleLabel}</strong><small>Sepolia testnet</small></span>
        </div>
        <div className="sidebar-label">MENU</div>
        <nav aria-label="Dashboard navigation" className="sidebar-nav">
          <Link className={active === "overview" ? "sidebar-link active" : "sidebar-link"} href={teacher ? "/teacher" : "/student"}>
            <LayoutDashboard size={17} /> Overview
          </Link>
          <Link className={active === "assignments" ? "sidebar-link active" : "sidebar-link"} href={teacher ? "/teacher#assignments" : "/student#assignments"}>
            <BookOpenCheck size={17} /> Assignments
          </Link>
          {teacher && <Link className="sidebar-link" href="/teacher#new-assignment"><Plus size={17} /> Create assignment</Link>}
        </nav>
        <div className="sidebar-bottom">
          <div className="chain-card">
            <span className="chain-status" />
            <div><strong>Sepolia testnet</strong><small>Test ETH only</small></div>
            <ArrowUpRight size={15} />
          </div>
          <Link className="back-home" href="/">← Back to home</Link>
        </div>
      </aside>
      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="mobile-brand">
            <span className="brand-mark"><GraduationCap size={18} /></span>
            <span>ledger<span className="brand-light">learn</span></span>
          </div>
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{roleLabel}</strong></div>
          <div className="topbar-actions"><span className="preview-chip"><span /> Sepolia testnet</span><WalletButton /></div>
        </header>
        <main className="dashboard-content">{children}</main>
      </div>
    </div>
  );
}
