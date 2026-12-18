import { useState } from "react";
import { toast } from "sonner";
import { ArrowDownLeft, CheckCircle2, User } from "lucide-react";
import { Btn, Card } from "@/components/ui-kit";
import { api, errMsg } from "@/lib/api";
import { feedback } from "@/lib/feedback";
import { fmtAgo, fmtDate } from "@/lib/format";

export const ReturnPanel = ({ tool, onDone, justCheckedOut }) => {
  const [busy, setBusy] = useState(false);
  const [justOut, setJustOut] = useState(!!justCheckedOut);

  const submit = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/public/tools/${tool.id}/return`);
      feedback("ok");
      toast.success("Outil remis en stock");
      setJustOut(false);
      onDone(data);
    } catch (e) {
      feedback("error");
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6 space-y-5" data-testid="return-panel">
      {justOut && (
        <div data-testid="checkout-success" className="flex items-center gap-3 p-4 rounded-xl bg-[#FF7A00]/12 border border-[#FF7A00]/40 text-[#FF7A00] font-display font-black uppercase">
          <CheckCircle2 className="h-6 w-6" /> Sortie enregistrée
        </div>
      )}
      <div className="flex items-start gap-4">
        <span className="h-14 w-14 shrink-0 rounded-xl bg-[#FF3B30]/15 border border-[#FF3B30]/40 flex items-center justify-center">
          <User className="h-7 w-7 text-[#FF3B30]" />
        </span>
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#94A3B8]">Emprunté par</div>
          <div data-testid="current-borrower-name" className="font-display font-black text-2xl">{tool.borrower_name}</div>
          <div className="text-[#94A3B8] text-sm mt-1" data-testid="checkout-date">
            Sorti le {fmtDate(tool.out_at)} · {fmtAgo(tool.out_at)}
          </div>
          {tool.loan_note && <div className="mt-2 text-sm text-white/80" data-testid="loan-note">« {tool.loan_note} »</div>}
        </div>
      </div>
      {!justOut && (
        <Btn data-testid="confirm-return-btn" variant="success" size="xl" className="w-full" onClick={submit} loading={busy}>
          <ArrowDownLeft className="h-7 w-7" /> Confirmer le retour
        </Btn>
      )}
      {justOut && (
        <button data-testid="show-return-btn" onClick={() => setJustOut(false)} className="w-full text-center font-mono text-xs uppercase tracking-[0.2em] text-[#64748B] hover:text-white py-2">
          Erreur ? Annuler en rendant l'outil
        </button>
      )}
    </Card>
  );
};
