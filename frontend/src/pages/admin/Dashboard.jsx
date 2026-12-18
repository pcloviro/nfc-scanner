import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Nfc, Plus } from "lucide-react";
import { Btn, Card, Kicker } from "@/components/ui-kit";
import { MovementRow } from "@/components/MovementRow";
import { ToolRow } from "@/components/ToolRow";
import { SetupProgress } from "@/components/SetupProgress";
import { api } from "@/lib/api";

const Stat = ({ label, value, accent, testId }) => (
  <Card className="p-5">
    <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#94A3B8]">{label}</div>
    <div data-testid={testId} className="mt-2 font-display font-black text-4xl sm:text-5xl" style={{ color: accent }}>{value}</div>
  </Card>
);

export default function Dashboard() {
  const [s, setS] = useState(null);
  useEffect(() => { api.get("/stats").then((r) => setS(r.data)); }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Kicker>Espace admin</Kicker>
          <h1 className="mt-2 font-display font-black uppercase text-4xl sm:text-5xl tracking-tight">Tableau de bord</h1>
        </div>
        <div className="flex gap-3">
          <Link to="/"><Btn variant="secondary" data-testid="dash-scan-btn"><Nfc className="h-5 w-5" /> Scanner</Btn></Link>
          <Link to="/admin/outils/nouveau"><Btn data-testid="dash-new-tool-btn"><Plus className="h-5 w-5" /> Nouvel outil</Btn></Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Total outils" value={s?.total ?? "–"} accent="#fff" testId="stat-total" />
        <Stat label="Sortis" value={s?.out ?? "–"} accent="#FF3B30" testId="stat-out" />
        <Stat label="Disponibles" value={s?.available ?? "–"} accent="#00E5A3" testId="stat-available" />
        <Stat label="Emprunteurs" value={s?.borrowers ?? "–"} accent="#FF7A00" testId="stat-borrowers" />
      </div>

      <SetupProgress s={s} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="min-w-0">
          <h2 className="font-display font-black uppercase text-lg mb-3">Outils en circulation</h2>
          <div className="space-y-3" data-testid="dash-out-tools">
            {s?.out_tools?.length ? s.out_tools.map((t) => <ToolRow key={t.id} tool={t} />) : (
              <Card className="p-6 text-[#64748B]">Aucun outil sorti pour le moment.</Card>
            )}
          </div>
        </section>
        <section className="min-w-0">
          <h2 className="font-display font-black uppercase text-lg mb-3">Derniers mouvements</h2>
          <div className="space-y-3" data-testid="dash-recent">
            {s?.recent?.length ? s.recent.map((m) => <MovementRow key={m.id} m={m} />) : (
              <Card className="p-6 text-[#64748B]">Aucun mouvement enregistré.</Card>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
