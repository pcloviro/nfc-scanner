import { useEffect, useState } from "react";
import { Nfc } from "lucide-react";
import { useTagResolver } from "@/hooks/useTagResolver";
import { feedback } from "@/lib/feedback";
import { listenTags, nfcSupported } from "@/lib/nfc";

// Background scan kept active after a checkout/return
export const ContinuousScan = ({ currentId }) => {
  const resolveTag = useTagResolver();
  const [msg, setMsg] = useState("");
  const [off, setOff] = useState(false);

  useEffect(() => {
    if (!nfcSupported()) return;
    const ctrl = new AbortController();
    let busy = false;
    const onTag = async ({ code, serial }) => {
      if (busy || ctrl.signal.aborted) return;
      if (!code && !serial) { feedback("error"); setMsg("Tag vierge : outil non enregistré."); return; }
      busy = true;
      const r = await resolveTag(code, serial, currentId);
      busy = false;
      if (r === "found") return ctrl.abort();
      setMsg(r === "unknown" ? "Outil non enregistré. Approchez un autre tag." : r === "same" ? "" : "Erreur, réessayez.");
    };
    const onError = () => { feedback("error"); setMsg("Lecture incomplète : réapprochez le tag sans bouger."); };
    listenTags(ctrl.signal, onTag, onError).catch(() => { if (!ctrl.signal.aborted) setOff(true); });
    return () => ctrl.abort();
  }, [currentId, resolveTag]);

  if (!nfcSupported() || off) return null;
  return (
    <div data-testid="continuous-scan-banner" className="fixed bottom-4 inset-x-4 z-30 max-w-xl mx-auto rounded-2xl border-2 border-[#FF7A00]/60 bg-[#1C1309]/95 backdrop-blur-md shadow-[0_12px_40px_rgba(0,0,0,0.6)] p-4 flex items-center gap-4 rise">
      <span className="relative h-12 w-12 shrink-0 flex items-center justify-center">
        <span className="radar-ring absolute inset-0 rounded-full border-2 border-[#FF7A00]" />
        <span className="relative h-10 w-10 rounded-full bg-[#FF7A00] text-black flex items-center justify-center"><Nfc className="h-5 w-5" strokeWidth={2.5} /></span>
      </span>
      <div className="min-w-0">
        <div className="font-display font-black uppercase">Prêt pour l'outil suivant</div>
        <div className="text-sm text-[#FFB27A]" data-testid="continuous-scan-msg">{msg || "Approchez directement le tag suivant."}</div>
      </div>
    </div>
  );
};
