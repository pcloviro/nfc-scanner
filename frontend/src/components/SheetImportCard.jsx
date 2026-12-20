import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { FileSpreadsheet } from "lucide-react";
import { Btn, Card } from "@/components/ui-kit";
import { api, errMsg } from "@/lib/api";

export const SheetImportCard = () => {
  const [s, setS] = useState(null);
  const load = useCallback(() => api.get("/admin/import-sheet").then((r) => setS(r.data)), []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (s?.state !== "running") return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [s?.state, load]);

  const start = async () => {
    try { await api.post("/admin/import-sheet"); toast("Import lancé"); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };

  const running = s?.state === "running";
  return (
    <Card className="p-5 sm:p-6" data-testid="sheet-import-card">
      <h2 className="font-display font-black uppercase text-lg flex items-center gap-2">
        <FileSpreadsheet className="h-5 w-5 text-[#00E5A3]" /> Import Google Sheets
      </h2>
      <p className="mt-2 text-sm text-[#94A3B8]">
        Importe les outils et leurs photos depuis le fichier d'inventaire. Sans risque de doublon : seuls les éléments manquants sont ajoutés.
      </p>
      <div className="mt-4 font-mono text-sm space-y-1" data-testid="sheet-import-status">
        <div>Outils importés : <b>{s?.imported_tools ?? "–"}</b> · avec photo : <b>{s?.imported_with_photo ?? "–"}</b></div>
        {running && <div className="text-[#FF7A00]">{s.step}… {s.photos_total ? `(${s.photos} fiches photographiées)` : ""}</div>}
        {s?.state === "done" && <div className="text-[#00E5A3]">Import terminé · {s.tools_created} outil(s) créé(s), {s.photos} photo(s) ajoutée(s)</div>}
        {s?.state === "error" && <div className="text-[#FF3B30]">{s.error}</div>}
      </div>
      <Btn data-testid="sheet-import-btn" className="mt-4 w-full" onClick={start} loading={running}>
        {running ? "Import en cours" : "Lancer l'import"}
      </Btn>
    </Card>
  );
};
