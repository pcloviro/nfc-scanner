import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Nfc, Plus, Search } from "lucide-react";
import { BatchWrite } from "@/components/BatchWrite";
import { Btn, Card, Kicker, inputCls } from "@/components/ui-kit";
import { ToolRow } from "@/components/ToolRow";
import { ExportButton } from "@/components/ExportButton";
import { api } from "@/lib/api";

const FILTERS = [["", "Tous"], ["available", "Disponibles"], ["out", "Sortis"]];

export default function ToolsList() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [tools, setTools] = useState(null);
  const [batch, setBatch] = useState(false);
  const [reload, setReload] = useState(0);
  const [todo, setTodo] = useState(() => {
    const t = new URLSearchParams(window.location.search).get("todo");
    return { noPhoto: t === "photo", noTag: t === "tag" };
  });

  useEffect(() => {
    const params = { q, status, no_photo: todo.noPhoto, no_tag: todo.noTag };
    const t = setTimeout(() => api.get("/tools", { params }).then((r) => setTools(r.data)), 250);
    return () => clearTimeout(t);
  }, [q, status, todo, reload]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Kicker>Parc</Kicker>
          <h1 className="mt-2 font-display font-black uppercase text-4xl sm:text-5xl tracking-tight">Outils</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Btn data-testid="batch-write-btn" variant="secondary" onClick={() => setBatch(true)} disabled={!tools?.length}>
            <Nfc className="h-5 w-5" /> Écrire en série
          </Btn>
          <ExportButton path="/export/tools.csv" filename="inventaire-outils" testId="export-tools-btn" />
          <Link to="/admin/outils/nouveau"><Btn data-testid="new-tool-btn"><Plus className="h-5 w-5" /> Nouvel outil</Btn></Link>
        </div>
      </div>
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-[#64748B]" />
          <input data-testid="tools-search-input" className={`${inputCls} pl-12`} placeholder="Nom, référence, emprunteur…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-2">
          {FILTERS.map(([v, l]) => (
            <button key={v || "all"} data-testid={`tools-filter-${v || "all"}`} onClick={() => setStatus(v)}
              className={`min-h-[56px] px-4 rounded-xl font-mono text-xs font-bold uppercase tracking-[0.12em] border-2 transition-colors ${status === v ? "bg-[#FF7A00] border-[#FF7A00] text-black" : "border-[#2E3744] text-[#94A3B8] hover:text-white"}`}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {[["noPhoto", "Sans photo", Camera], ["noTag", "Sans tag", Nfc]].map(([k, l, Icon]) => (
          <button key={k} data-testid={`tools-filter-${k === "noPhoto" ? "no-photo" : "no-tag"}`} aria-pressed={todo[k]}
            onClick={() => setTodo((t) => ({ ...t, [k]: !t[k] }))}
            className={`min-h-[48px] px-4 rounded-xl font-mono text-xs font-bold uppercase tracking-[0.12em] border-2 inline-flex items-center gap-2 transition-colors ${todo[k] ? "bg-[#00D2FF]/15 border-[#00D2FF] text-[#7FE6FF]" : "border-dashed border-[#455367] text-[#94A3B8] hover:text-white"}`}>
            <Icon className="h-4 w-4" /> {l}
          </button>
        ))}
        {tools && <span data-testid="tools-count" className="ml-auto font-mono text-xs uppercase tracking-[0.15em] text-[#64748B]">{tools.length} outil(s)</span>}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3" data-testid="tools-list">
        {tools === null && <div className="text-[#64748B] font-mono">Chargement…</div>}
        {tools?.length === 0 && <Card className="p-8 text-[#64748B] lg:col-span-2">Aucun outil trouvé.</Card>}
        {tools?.map((t) => <ToolRow key={t.id} tool={t} onUpdated={(u) => setTools((l) => l.map((x) => (x.id === u.id ? u : x)))} />)}
      </div>
      {batch && <BatchWrite tools={tools} onClose={(changed) => { setBatch(false); if (changed) setReload((r) => r + 1); }} />}
    </div>
  );
}
