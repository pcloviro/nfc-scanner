import { Link, NavLink, useNavigate } from "react-router-dom";
import { LogOut, Nfc, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAdmin } from "@/context/AdminContext";

const NAV = [
  ["/admin", "Tableau", "nav-dashboard"],
  ["/admin/outils", "Outils", "nav-tools"],
  ["/admin/emprunteurs", "Emprunteurs", "nav-borrowers"],
  ["/admin/historique", "Historique", "nav-history"],
  ["/admin/reglages", "Réglages", "nav-settings"],
];

const AdminNav = () => (
  <nav className="max-w-6xl mx-auto px-3 sm:px-6 flex flex-wrap gap-1 pb-2 -mt-1" data-testid="admin-nav">
    <NavLink to="/" end data-testid="nav-scan" className={({ isActive }) => navCls(isActive)}>Scanner</NavLink>
    {NAV.map(([to, label, id]) => (
      <NavLink key={to} to={to} end={to === "/admin"} data-testid={id} className={({ isActive }) => navCls(isActive)}>
        {label}
      </NavLink>
    ))}
  </nav>
);

const navCls = (a) =>
  `whitespace-nowrap px-3 sm:px-4 py-2.5 rounded-lg font-mono text-xs uppercase tracking-[0.15em] font-bold transition-colors ${
    a ? "bg-[#FF7A00] text-black" : "text-[#94A3B8] hover:text-white hover:bg-white/5"
  }`;

export const Header = () => {
  const { isAdmin, setLoginOpen, logout } = useAdmin();
  const nav = useNavigate();

  const onTitle = () => (isAdmin ? nav("/admin") : setLoginOpen(true));
  const onLogout = () => {
    logout();
    toast("Déconnecté du mode admin");
    nav("/");
  };

  return (
    <header className="sticky top-0 z-40 bg-[#14171D]/90 backdrop-blur-xl border-b border-[#2E3744]">
      <div className="hazard h-1.5 w-full" />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <button data-testid="header-admin-trigger" onClick={onTitle} className="flex items-center gap-3 text-left select-none">
          <span className="h-10 w-10 rounded-xl bg-[#FF7A00] text-black flex items-center justify-center">
            <Nfc className="h-6 w-6" strokeWidth={2.5} />
          </span>
          <span className="font-display font-black uppercase leading-none tracking-tight">
            <span className="block text-lg sm:text-xl">Outils NFC</span>
            <span className="block font-mono text-[10px] tracking-[0.25em] text-[#64748B] font-medium mt-1">Inventaire atelier</span>
          </span>
        </button>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <Link to="/admin" data-testid="admin-mode-pill" className="hidden sm:inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#00E5A3]/12 border border-[#00E5A3]/40 text-[#00E5A3] font-mono text-[11px] font-bold uppercase tracking-[0.15em]">
              <ShieldCheck className="h-4 w-4" /> Mode admin
            </Link>
            <button data-testid="admin-logout-btn" onClick={onLogout} aria-label="Déconnexion" className="h-11 w-11 rounded-lg border-2 border-[#2E3744] hover:border-[#FF3B30] hover:text-[#FF3B30] text-[#94A3B8] flex items-center justify-center transition-colors">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
      {isAdmin && <AdminNav />}
    </header>
  );
};
