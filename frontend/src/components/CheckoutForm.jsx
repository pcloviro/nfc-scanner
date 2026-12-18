import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { Btn, Card, Field, inputCls } from "@/components/ui-kit";
import { api, errMsg } from "@/lib/api";
import { feedback } from "@/lib/feedback";

const NEW = "__new__";

export const CheckoutForm = ({ tool, onDone, justReturned }) => {
  const [people, setPeople] = useState([]);
  const [sel, setSel] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get("/public/borrowers").then((r) => { setPeople(r.data); if (!r.data.length) setSel(NEW); });
  }, []);

  const isNew = sel === NEW;
  const valid = isNew ? name.trim() && phone.trim() : !!sel;

  const submit = async () => {
    setBusy(true);
    try {
      const body = isNew ? { new_name: name.trim(), new_phone: phone.trim(), note } : { borrower_id: sel, note };
      const { data } = await api.post(`/public/tools/${tool.id}/checkout`, body);
      feedback("ok");
      toast.success(`Sortie validée pour ${data.borrower_name}`);
      onDone(data);
    } catch (e) {
      feedback("error");
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6 space-y-5" data-testid="checkout-panel">
      {justReturned && (
        <div data-testid="return-success" className="flex items-center gap-3 p-4 rounded-xl bg-[#00E5A3]/12 border border-[#00E5A3]/40 text-[#00E5A3] font-display font-black uppercase">
          <CheckCircle2 className="h-6 w-6" /> Outil rendu, remis en stock
        </div>
      )}
      <h2 className="font-display font-black uppercase text-xl">Sortir cet outil</h2>
      <Field label="Emprunteur">
        <select data-testid="borrower-select" className={`${inputCls} appearance-none`} value={sel} onChange={(e) => setSel(e.target.value)}>
          <option value="" disabled>Choisir un nom…</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value={NEW}>+ Nouvel emprunteur</option>
        </select>
      </Field>
      {isNew && (
        <div className="grid sm:grid-cols-2 gap-4 rise">
          <Field label="Nom et prénom">
            <input data-testid="new-borrower-name-input" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Marc Dupont" autoComplete="name" />
          </Field>
          <Field label="Téléphone">
            <input data-testid="new-borrower-phone-input" type="tel" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="06 12 34 56 78" autoComplete="tel" />
          </Field>
        </div>
      )}
      <Field label="Note (facultatif)">
        <input data-testid="checkout-note-input" className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Chantier, état de l'outil…" />
      </Field>
      <Btn data-testid="confirm-checkout-btn" size="xl" className="w-full" onClick={submit} loading={busy} disabled={!valid}>
        <ArrowUpRight className="h-7 w-7" /> Confirmer la sortie
      </Btn>
    </Card>
  );
};
