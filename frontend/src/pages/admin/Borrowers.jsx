import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Btn, Card, Field, Kicker, inputCls } from "@/components/ui-kit";
import { PhoneLink } from "@/components/ToolRow";
import { api, errMsg } from "@/lib/api";

const EditDialog = ({ value, onClose, onSaved }) => {
  const [name, setName] = useState(value?.name || "");
  const [phone, setPhone] = useState(value?.phone || "");
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (value?.id) await api.put(`/borrowers/${value.id}`, { name, phone });
      else await api.post("/borrowers", { name, phone });
      toast.success("Emprunteur enregistré");
      onSaved();
    } catch (ex) { toast.error(errMsg(ex)); } finally { setBusy(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-testid="borrower-dialog" className="bg-[#14171D] border-2 border-[#2E3744] text-white rounded-2xl sm:max-w-md">
        <DialogHeader><DialogTitle className="font-display font-black uppercase text-2xl">{value?.id ? "Modifier" : "Ajouter"} un emprunteur</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <Field label="Nom"><input data-testid="borrower-name-input" required className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Téléphone"><input data-testid="borrower-phone-input" type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Btn data-testid="borrower-save-btn" type="submit" className="w-full" loading={busy} disabled={!name.trim()}>Enregistrer</Btn>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default function Borrowers() {
  const [list, setList] = useState(null);
  const [edit, setEdit] = useState(null);
  const load = useCallback(() => api.get("/borrowers").then((r) => setList(r.data)), []);
  useEffect(() => { load(); }, [load]);

  const remove = async (b) => {
    if (!window.confirm(`Supprimer ${b.name} ?`)) return;
    try { await api.delete(`/borrowers/${b.id}`); toast.success("Emprunteur supprimé"); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Kicker>Contacts</Kicker>
          <h1 className="mt-2 font-display font-black uppercase text-4xl sm:text-5xl tracking-tight">Emprunteurs</h1>
        </div>
        <Btn data-testid="add-borrower-btn" onClick={() => setEdit({})}><Plus className="h-5 w-5" /> Ajouter</Btn>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="borrowers-list">
        {list?.length === 0 && <Card className="p-8 text-[#64748B] md:col-span-2">Aucun emprunteur. Ils sont ajoutés automatiquement lors d'une sortie.</Card>}
        {list?.map((b) => (
          <Card key={b.id} data-testid={`borrower-row-${b.id}`} className="p-4 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="font-display font-black text-lg truncate">{b.name}</div>
              <div className="flex flex-wrap items-center gap-3 mt-1">
                <PhoneLink phone={b.phone} testId={`borrower-phone-${b.id}`} />
                {b.tools_out > 0 && <span className="font-mono text-xs text-[#FF3B30] uppercase tracking-wider">{b.tools_out} outil(s) sorti(s)</span>}
              </div>
            </div>
            <button data-testid={`borrower-edit-${b.id}`} onClick={() => setEdit(b)} aria-label="Modifier" className="h-12 w-12 rounded-lg border-2 border-[#2E3744] hover:border-[#FF7A00] flex items-center justify-center"><Pencil className="h-5 w-5" /></button>
            <button data-testid={`borrower-delete-${b.id}`} onClick={() => remove(b)} aria-label="Supprimer" className="h-12 w-12 rounded-lg border-2 border-[#2E3744] hover:border-[#FF3B30] hover:text-[#FF3B30] flex items-center justify-center"><Trash2 className="h-5 w-5" /></button>
          </Card>
        ))}
      </div>
      {edit && <EditDialog value={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}
