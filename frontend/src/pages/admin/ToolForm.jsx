import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Nfc, Save, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Btn, Card, Field, Kicker, StatusBadge, inputCls } from "@/components/ui-kit";
import { PhotoPicker } from "@/components/PhotoPicker";
import { WriteTagDialog } from "@/components/WriteTagDialog";
import { MovementRow } from "@/components/MovementRow";
import { PhoneLink } from "@/components/ToolRow";
import { api, errMsg, photoUrl } from "@/lib/api";
import { compressImage } from "@/lib/image";
import { fmtDate } from "@/lib/format";

const EMPTY = { name: "", reference: "", category: "", location: "", notes: "" };

export default function ToolForm() {
  const { id } = useParams();
  const isNew = !id;
  const [params] = useSearchParams();
  const serial = params.get("serial") || "";
  const nav = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [tool, setTool] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [writeFor, setWriteFor] = useState(null);
  const [history, setHistory] = useState([]);
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    if (isNew) { setForm(EMPTY); setTool(null); setPreview(null); return; }
    api.get(`/tools/${id}`).then((r) => {
      setTool(r.data);
      setForm({ name: r.data.name, reference: r.data.reference, category: r.data.category, location: r.data.location, notes: r.data.notes });
      setPreview(photoUrl(r.data.id, r.data));
    }).catch((e) => toast.error(errMsg(e)));
    api.get("/movements", { params: { tool_id: id, limit: 20 } }).then((r) => setHistory(r.data));
  }, [id, isNew]);

  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onPick = async (file) => {
    try {
      const blob = await compressImage(file);
      setPhoto(blob);
      setPreview(URL.createObjectURL(blob));
    } catch (e) { toast.error(e.message); }
  };

  const uploadPhoto = async (toolId) => {
    const fd = new FormData();
    fd.append("file", photo, "photo.jpg");
    const { data } = await api.post(`/tools/${toolId}/photo`, fd);
    return data;
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      let t = isNew
        ? (await api.post("/tools", { ...form, tag_serial: serial || null })).data
        : (await api.put(`/tools/${id}`, form)).data;
      if (photo) {
        try { t = await uploadPhoto(t.id); setPhoto(null); }
        catch (ex) { toast.error(`Outil enregistré, mais photo non envoyée : ${errMsg(ex)}`); }
      }
      setTool(t);
      toast.success(isNew ? "Outil créé" : "Fiche mise à jour");
      if (isNew) setWriteFor(t);
    } catch (ex) {
      toast.error(errMsg(ex));
    } finally {
      setSaving(false);
    }
  };

  const onWriteClose = () => {
    const t = writeFor;
    setWriteFor(null);
    if (isNew) nav(`/admin/outils/${t.id}`, { replace: true });
    else api.get(`/tools/${t.id}`).then((r) => setTool(r.data));
  };

  const remove = async () => {
    try { await api.delete(`/tools/${id}`); toast.success("Outil supprimé"); nav("/admin/outils"); }
    catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="space-y-6">
      <Link to="/admin/outils" className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[#94A3B8] hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Outils
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Kicker>{isNew ? "Création" : `ID ${id}`}</Kicker>
          <h1 className="mt-2 font-display font-black uppercase text-3xl sm:text-5xl tracking-tight">{isNew ? "Nouvel outil" : form.name || "Fiche outil"}</h1>
        </div>
        {tool && <StatusBadge status={tool.status} testId="tool-form-status" />}
      </div>

      {isNew && serial && (
        <div data-testid="scanned-tag-notice" className="flex items-center gap-3 p-4 rounded-xl border border-[#00D2FF]/40 bg-[#00D2FF]/10 text-[#7FE6FF]">
          <Nfc className="h-5 w-5 shrink-0" />
          <span>Tag scanné sélectionné <span className="font-mono">({serial})</span>. Gardez-le près du téléphone pour l'écriture.</span>
        </div>
      )}

      {tool?.status === "out" && (
        <Card className="p-4 border-[#FF3B30]/50 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#FF3B30]">Sorti par</span>
          <span className="font-bold">{tool.borrower_name}</span>
          <PhoneLink phone={tool.borrower_phone} testId="tool-form-borrower-phone" />
          <span className="text-sm text-[#94A3B8]">le {fmtDate(tool.out_at)}</span>
        </Card>
      )}

      <form onSubmit={save} className="grid lg:grid-cols-[minmax(0,380px)_1fr] gap-6">
        <PhotoPicker preview={preview} onPick={onPick} />
        <Card className="p-5 sm:p-6 space-y-5">
          <Field label="Nom de l'outil *">
            <input data-testid="tool-name-input" required className={inputCls} value={form.name} onChange={set("name")} placeholder="Perforateur SDS+" />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Référence">
              <input data-testid="tool-reference-input" className={`${inputCls} font-mono uppercase`} value={form.reference} onChange={set("reference")} placeholder="PERF-042" />
            </Field>
            <Field label="Catégorie">
              <input data-testid="tool-category-input" className={inputCls} value={form.category} onChange={set("category")} placeholder="Électroportatif" />
            </Field>
          </div>
          <Field label="Emplacement">
            <input data-testid="tool-location-input" className={inputCls} value={form.location} onChange={set("location")} placeholder="Rack B · étagère 3" />
          </Field>
          <Field label="Notes">
            <textarea data-testid="tool-notes-input" rows={3} className={`${inputCls} py-3`} value={form.notes} onChange={set("notes")} />
          </Field>
          <Btn data-testid="tool-save-btn" type="submit" size="xl" className="w-full" loading={saving} disabled={!form.name.trim()}>
            {isNew ? <><Nfc className="h-6 w-6" /> Enregistrer et écrire le tag</> : <><Save className="h-6 w-6" /> Enregistrer</>}
          </Btn>
          {!isNew && tool && (
            <div className="flex flex-col sm:flex-row gap-3">
              <Btn data-testid="nfc-write-start-btn" type="button" variant="secondary" className="flex-1" onClick={() => setWriteFor(tool)}>
                <Nfc className="h-5 w-5" /> {tool.tag_written_at ? "Réécrire le tag" : "Écrire le tag"}
              </Btn>
              <Btn data-testid="tool-delete-btn" type="button" variant="ghost" className="sm:w-auto" onClick={() => setConfirmDel(true)}>
                <Trash2 className="h-5 w-5" /> Supprimer
              </Btn>
            </div>
          )}
          {tool && (
            <p className="font-mono text-xs text-[#64748B]" data-testid="tag-status">
              {tool.tag_written_at ? `Tag écrit le ${fmtDate(tool.tag_written_at)}` : "Tag pas encore écrit"}
            </p>
          )}
        </Card>
      </form>

      {!isNew && history.length > 0 && (
        <section>
          <h2 className="font-display font-black uppercase text-lg mb-3">Mouvements de cet outil</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">{history.map((m) => <MovementRow key={m.id} m={m} />)}</div>
        </section>
      )}

      {writeFor && <WriteTagDialog tool={writeFor} open onClose={onWriteClose} />}

      <AlertDialog open={confirmDel} onOpenChange={setConfirmDel}>
        <AlertDialogContent className="bg-[#14171D] border-2 border-[#2E3744] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display font-black uppercase">Supprimer cet outil ?</AlertDialogTitle>
            <AlertDialogDescription className="text-[#94A3B8]">L'outil disparaîtra de l'inventaire. L'historique est conservé.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="tool-delete-cancel" className="bg-transparent border-[#455367] text-white">Annuler</AlertDialogCancel>
            <AlertDialogAction data-testid="tool-delete-confirm" onClick={remove} className="bg-[#FF3B30] hover:bg-[#FF5247] text-white">Supprimer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
