import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { NfcOverlay } from "@/components/NfcOverlay";
import { Btn } from "@/components/ui-kit";
import { api } from "@/lib/api";
import { feedback } from "@/lib/feedback";
import { nfcErrorText, nfcSupported, writeTag } from "@/lib/nfc";

// state: writing | done | error | unsupported
export const WriteTagDialog = ({ tool, open, onClose }) => {
  const [state, setState] = useState("writing");
  const [error, setError] = useState("");
  const ctrl = useRef(null);

  const start = useCallback(async () => {
    if (!nfcSupported()) return setState("unsupported");
    setState("writing");
    ctrl.current = new AbortController();
    try {
      const serial = await writeTag(tool.id, ctrl.current.signal);
      ctrl.current.abort();
      await api.post(`/tools/${tool.id}/tag-written`, { tag_serial: serial || null });
      feedback("ok");
      toast.success("Tag écrit avec succès");
      setState("done");
    } catch (e) {
      ctrl.current?.abort();
      if (e?.name === "AbortError") return;
      feedback("error");
      setError(nfcErrorText(e));
      setState("error");
    }
  }, [tool]);

  useEffect(() => {
    if (open) start();
    return () => ctrl.current?.abort();
  }, [open, start]);

  const close = () => { ctrl.current?.abort(); onClose(state === "done"); };

  if (!open) return null;
  if (state === "writing")
    return <NfcOverlay open testId="nfc-write-modal" title="Approchez le tag" subtitle={`Gardez le tag NTAG213 contre le dos du téléphone. Identifiant : ${tool.id}`} onCancel={close} />;

  const ok = state === "done";
  return (
    <div data-testid="nfc-write-result" className="fixed inset-0 z-50 bg-[#0D0F12]/95 backdrop-blur-md flex flex-col items-center justify-center px-6 text-center">
      {ok ? <CheckCircle2 className="h-24 w-24 text-[#00E5A3]" /> : <TriangleAlert className="h-24 w-24 text-[#FF7A00]" />}
      <h2 className="mt-6 font-display font-black uppercase text-3xl">
        {ok ? "Tag enregistré" : state === "unsupported" ? "NFC indisponible" : "Écriture échouée"}
      </h2>
      <p className="mt-3 text-[#94A3B8] text-lg max-w-sm">
        {ok
          ? `Le tag est maintenant lié à « ${tool.name} ».`
          : state === "unsupported"
          ? "L'écriture NFC fonctionne uniquement dans Chrome sur Android. Vous pourrez écrire le tag plus tard depuis la fiche de l'outil."
          : error}
      </p>
      <p className="mt-2 font-mono text-sm text-[#64748B]">ID : {tool.id}</p>
      <div className="mt-8 flex flex-col sm:flex-row gap-3 w-full max-w-sm">
        {state === "error" && (
          <Btn data-testid="nfc-write-retry-btn" onClick={start} className="flex-1">Réessayer</Btn>
        )}
        <Btn data-testid="nfc-write-close-btn" variant={ok ? "success" : "secondary"} onClick={close} className="flex-1">
          {ok ? "Terminé" : "Plus tard"}
        </Btn>
      </div>
    </div>
  );
};
