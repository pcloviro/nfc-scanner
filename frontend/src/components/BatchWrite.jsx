import { useEffect, useRef, useState } from "react";
import { CheckCircle2, SkipForward, Square, TriangleAlert } from "lucide-react";
import { NfcOverlay } from "@/components/NfcOverlay";
import { Btn } from "@/components/ui-kit";
import { api, errMsg } from "@/lib/api";
import { feedback } from "@/lib/feedback";
import { nfcErrorText, nfcSupported, writeTag } from "@/lib/nfc";

const Shell = ({ children, testId }) => (
  <div data-testid={testId} className="fixed inset-0 z-50 bg-[#0D0F12]/95 backdrop-blur-md flex flex-col items-center justify-center px-6 text-center">
    {children}
  </div>
);

const Progress = ({ i, n, label }) => (
  <div className="w-full max-w-sm">
    <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#94A3B8]" data-testid="batch-progress">{label}</div>
    <div className="mt-2 h-2 rounded-full bg-[#212832] overflow-hidden">
      <div className="h-full bg-[#FF7A00] transition-[width] duration-300" style={{ width: `${(i / n) * 100}%` }} />
    </div>
  </div>
);

// step: intro | writing | ok | error | finished
export const BatchWrite = ({ tools, onClose }) => {
  const [includeTagged, setIncludeTagged] = useState(false);
  const [queue, setQueue] = useState([]);
  const [i, setI] = useState(0);
  const [step, setStep] = useState("intro");
  const [error, setError] = useState("");
  const [written, setWritten] = useState(0);
  const ctrl = useRef(null);
  const untagged = tools.filter((t) => !t.tag_written_at);
  const list = includeTagged ? tools : untagged;
  const tool = queue[i];

  useEffect(() => () => ctrl.current?.abort(), []);

  const write = async (q, idx) => {
    const t = q[idx];
    if (!t) return setStep("finished");
    setStep("writing");
    ctrl.current = new AbortController();
    try {
      const serial = await writeTag(t.id, ctrl.current.signal);
      ctrl.current.abort();
      await api.post(`/tools/${t.id}/tag-written`, { tag_serial: serial || null });
      feedback("ok");
      setWritten((w) => w + 1);
      setStep("ok");
    } catch (e) {
      ctrl.current?.abort();
      if (e?.name === "AbortError") return;
      feedback("error");
      setError(e?.response ? errMsg(e) : nfcErrorText(e));
      setStep("error");
    }
  };

  const start = () => { setQueue(list); setI(0); setWritten(0); write(list, 0); };
  const next = () => { const n = i + 1; setI(n); write(queue, n); };
  const stop = () => { ctrl.current?.abort(); setStep("finished"); };

  if (step === "intro") return (
    <Shell testId="batch-intro">
      <h2 className="font-display font-black uppercase text-3xl">Écriture en série</h2>
      {!nfcSupported() ? (
        <p data-testid="batch-unsupported" className="mt-4 text-[#FFB27A] max-w-sm">L'écriture NFC fonctionne uniquement dans Chrome sur Android. Ouvrez cette page sur le téléphone.</p>
      ) : (
        <p className="mt-4 text-[#94A3B8] text-lg max-w-sm">
          Les outils affichés vont défiler un par un. Approchez un tag vierge pour chacun, puis touchez « Suivant ».
        </p>
      )}
      <div className="mt-6 font-display font-black text-5xl text-[#FF7A00]" data-testid="batch-count">{list.length}</div>
      <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#94A3B8]">outil(s) à tagger</div>
      <label className="mt-5 flex items-center gap-3 text-[#94A3B8] cursor-pointer">
        <input data-testid="batch-include-tagged" type="checkbox" className="h-6 w-6 accent-[#FF7A00]" checked={includeTagged} onChange={(e) => setIncludeTagged(e.target.checked)} />
        Inclure les outils déjà taggés ({tools.length - untagged.length})
      </label>
      <div className="mt-8 flex flex-col sm:flex-row gap-3 w-full max-w-sm">
        <Btn data-testid="batch-start-btn" className="flex-1" onClick={start} disabled={!list.length || !nfcSupported()}>Commencer</Btn>
        <Btn data-testid="batch-cancel-btn" variant="secondary" className="flex-1" onClick={() => onClose(false)}>Annuler</Btn>
      </div>
    </Shell>
  );

  if (step === "finished") return (
    <Shell testId="batch-finished">
      <CheckCircle2 className="h-24 w-24 text-[#00E5A3]" />
      <h2 className="mt-6 font-display font-black uppercase text-3xl">Série terminée</h2>
      <p className="mt-3 text-[#94A3B8] text-lg" data-testid="batch-summary">{written} tag(s) écrit(s) sur {queue.length}</p>
      <Btn data-testid="batch-close-btn" variant="success" className="mt-8 w-full max-w-sm" onClick={() => onClose(written > 0)}>Terminé</Btn>
    </Shell>
  );

  if (step === "writing") return (
    <NfcOverlay open testId="batch-writing" title={tool.name} subtitle={`${tool.reference || tool.id} · Approchez un tag vierge`} onCancel={stop}>
      <div className="mt-6 w-full flex justify-center"><Progress i={i} n={queue.length} label={`Outil ${i + 1} / ${queue.length}`} /></div>
      <button data-testid="batch-skip-btn" onClick={() => { ctrl.current?.abort(); next(); }} className="mt-6 inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[#94A3B8] hover:text-white">
        <SkipForward className="h-4 w-4" /> Passer cet outil
      </button>
    </NfcOverlay>
  );

  const ok = step === "ok";
  const last = i + 1 >= queue.length;
  return (
    <Shell testId={ok ? "batch-ok" : "batch-error"}>
      {ok ? <CheckCircle2 className="h-24 w-24 text-[#00E5A3]" /> : <TriangleAlert className="h-24 w-24 text-[#FF7A00]" />}
      <h2 className="mt-6 font-display font-black uppercase text-3xl">{ok ? "Tag écrit" : "Écriture échouée"}</h2>
      <p className="mt-2 text-lg font-bold">{tool.name}</p>
      <p className="mt-1 text-[#94A3B8]">{ok ? "Collez ce tag sur l'outil et retirez-le du téléphone." : error}</p>
      <div className="mt-6 w-full flex justify-center"><Progress i={i + (ok ? 1 : 0)} n={queue.length} label={`${i + 1} / ${queue.length} traité(s)`} /></div>
      <div className="mt-8 flex flex-col gap-3 w-full max-w-sm">
        {!ok && <Btn data-testid="batch-retry-btn" onClick={() => write(queue, i)}>Réessayer</Btn>}
        <Btn data-testid="batch-next-btn" size="xl" variant={ok ? "primary" : "secondary"} onClick={last ? () => setStep("finished") : next}>
          {last ? "Terminer" : ok ? "Suivant" : "Passer"}
        </Btn>
        <button data-testid="batch-stop-btn" onClick={stop} className="inline-flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[#94A3B8] hover:text-white py-2">
          <Square className="h-4 w-4" /> Arrêter la série
        </button>
      </div>
    </Shell>
  );
};
