import { useEffect, useState } from "react";
import { Card, Kicker } from "@/components/ui-kit";
import { MovementRow } from "@/components/MovementRow";
import { ExportButton } from "@/components/ExportButton";
import { api } from "@/lib/api";

const FILTERS = [["", "Tout"], ["out", "Sorties"], ["return", "Retours"]];

export default function History() {
  const [list, setList] = useState(null);
  const [type, setType] = useState("");
  useEffect(() => { api.get("/movements", { params: { limit: 500 } }).then((r) => setList(r.data)); }, []);
  const shown = list?.filter((m) => !type || m.type === type);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Kicker>Journal</Kicker>
          <h1 className="mt-2 font-display font-black uppercase text-4xl sm:text-5xl tracking-tight">Historique</h1>
        </div>
        <ExportButton path="/export/movements.csv" filename="historique-mouvements" testId="export-history-btn" />
      </div>
      <div className="flex gap-2">
        {FILTERS.map(([v, l]) => (
          <button key={v || "all"} data-testid={`history-filter-${v || "all"}`} onClick={() => setType(v)}
            className={`min-h-[48px] px-4 rounded-xl font-mono text-xs font-bold uppercase tracking-[0.12em] border-2 transition-colors ${type === v ? "bg-[#FF7A00] border-[#FF7A00] text-black" : "border-[#2E3744] text-[#94A3B8] hover:text-white"}`}>
            {l}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3" data-testid="history-list">
        {shown?.length === 0 && <Card className="p-8 text-[#64748B] lg:col-span-2">Aucun mouvement.</Card>}
        {shown?.map((m) => <MovementRow key={m.id} m={m} />)}
      </div>
    </div>
  );
}
