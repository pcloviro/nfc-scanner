import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Maximize, Nfc, TriangleAlert, X } from "lucide-react";
import { Btn, StatusBadge, ToolPhoto } from "@/components/ui-kit";
import { CheckoutForm } from "@/components/CheckoutForm";
import { ReturnPanel } from "@/components/ReturnPanel";
import { api } from "@/lib/api";
import { feedback } from "@/lib/feedback";
import { listenTags, nfcSupported } from "@/lib/nfc";
import { useWakeLock } from "@/hooks/useWakeLock";

const NOTICE_MS = 6000;
const IDLE_AFTER_INACTIVITY = 120000;

const Idle = ({ notice }) => (
  <div data-testid="kiosk-idle" className="flex-1 flex flex-col items-center justify-center text-center px-6">
    <div className="relative h-72 w-72 flex items-center justify-center">
      {[0, 0.7, 1.4].map((d) => (
        <span key={d} className="radar-ring absolute inset-0 rounded-full border-4 border-[#FF7A00]" style={{ animationDelay: `${d}s` }} />
      ))}
      <span className="relative h-32 w-32 rounded-full bg-[#FF7A00] text-black flex items-center justify-center shadow-[0_0_80px_rgba(255,122,0,0.5)]">
        <Nfc className="h-16 w-16" strokeWidth={2.5} />
      </span>
    </div>
    <h1 className="mt-10 font-display font-black uppercase text-4xl sm:text-5xl lg:text-6xl">Approchez un outil</h1>
    <p className="mt-4 text-[#94A3B8] text-lg sm:text-xl">Posez le tag de l'outil contre la borne pour le sortir ou le rendre.</p>
    {notice && (
      <div data-testid="kiosk-notice" className={`mt-8 inline-flex items-center gap-3 px-6 py-4 rounded-2xl border-2 text-lg font-display font-black uppercase rise ${notice.ok ? "border-[#00E5A3] text-[#00E5A3] bg-[#00E5A3]/10" : "border-[#FF3B30] text-[#FF3B30] bg-[#FF3B30]/10"}`}>
        {notice.ok ? <CheckCircle2 className="h-7 w-7" /> : <TriangleAlert className="h-7 w-7" />} {notice.text}
      </div>
    )}
  </div>
);

const ToolView = ({ tool, onDone, onClose }) => (
  <div data-testid="kiosk-tool" className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-6 grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-6 items-start rise">
    <div className="bg-[#1C2129] border-2 border-[#2E3744] rounded-2xl overflow-hidden">
      <ToolPhoto id={tool.id} tool={tool} className="w-full aspect-[4/3] border-0 border-b-2" iconSize="h-16 w-16" />
      <div className="p-5">
        <StatusBadge status={tool.status} testId="kiosk-tool-status" />
        <h2 data-testid="kiosk-tool-name" className="mt-3 font-display font-black text-3xl leading-tight">{tool.name}</h2>
        <div className="mt-2 font-mono text-[#94A3B8]">{tool.reference}</div>
      </div>
    </div>
    <div className="space-y-4 min-w-0">
      {tool.status === "out" ? <ReturnPanel tool={tool} onDone={(t) => onDone(t, "return")} /> : <CheckoutForm tool={tool} onDone={(t) => onDone(t, "out")} />}
      <Btn data-testid="kiosk-cancel-btn" variant="ghost" className="w-full" onClick={onClose}><X className="h-5 w-5" /> Annuler</Btn>
    </div>
  </div>
);

export default function Kiosk() {
  const [started, setStarted] = useState(false);
  const [tool, setTool] = useState(null);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState("");
  const timer = useRef(null);
  const noticeTimer = useRef(null);
  const flashNotice = useCallback((n) => {
    setNotice(n);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), NOTICE_MS);
  }, []);
  useWakeLock(started);

  const toIdle = useCallback((n = null, delay = 0) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { setTool(null); setNotice(n); }, delay);
  }, []);

  const onTag = useCallback(async ({ code, serial }) => {
    try {
      const { data } = await api.get("/public/lookup", { params: { code, serial } });
      feedback("scan");
      setNotice(null);
      setTool(data);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => toIdle(), IDLE_AFTER_INACTIVITY);
    } catch {
      feedback("error");
      flashNotice({ ok: false, text: "Outil non enregistré" });
    }
  }, [toIdle, flashNotice]);

  useEffect(() => {
    if (!started) return;
    const ctrl = new AbortController();
    const onError = () => {
      feedback("error");
      flashNotice({ ok: false, text: "Lecture incomplète, réapprochez le tag" });
    };
    listenTags(ctrl.signal, (t) => (t.code || t.serial ? onTag(t) : onError()), onError)
      .catch((e) => { if (!ctrl.signal.aborted) { setError(e?.message || "NFC indisponible"); setStarted(false); } });
    return () => { ctrl.abort(); clearTimeout(timer.current); clearTimeout(noticeTimer.current); };
  }, [started, onTag, flashNotice]);

  const start = () => {
    setError("");
    document.documentElement.requestFullscreen?.().catch(() => {});
    setStarted(true);
  };

  const onDone = (t, kind) => {
    clearTimeout(timer.current);
    setTool(null);
    flashNotice({ ok: true, text: kind === "out" ? `Sortie : ${t.name}` : `Retour : ${t.name}` });
  };

  return (
    <div className="min-h-screen flex flex-col grid-bg" data-testid="kiosk-page">
      <div className="hazard h-2 w-full" />
      <div className="flex items-center justify-between px-4 sm:px-8 py-4">
        <span className="font-display font-black uppercase text-xl flex items-center gap-3">
          <span className="h-10 w-10 rounded-xl bg-[#FF7A00] text-black flex items-center justify-center"><Nfc className="h-6 w-6" /></span>
          Borne atelier
        </span>
        <Link to="/" data-testid="kiosk-exit-link" onClick={() => document.fullscreenElement && document.exitFullscreen()} className="font-mono text-xs uppercase tracking-[0.2em] text-[#64748B] hover:text-white">Quitter</Link>
      </div>
      {!started ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6" data-testid="kiosk-start">
          <h1 className="font-display font-black uppercase text-4xl sm:text-5xl">Mode borne</h1>
          <p className="mt-4 text-[#94A3B8] text-lg max-w-md">L'écran reste allumé et le scanner est actif en permanence. Fixez la tablette au mur, branchée sur secteur.</p>
          {!nfcSupported() && <p data-testid="kiosk-unsupported" className="mt-4 text-[#FFB27A] max-w-md">Le NFC fonctionne uniquement dans Chrome sur Android.</p>}
          {error && <p data-testid="kiosk-error" className="mt-4 text-[#FF3B30]">{error}</p>}
          <Btn data-testid="kiosk-start-btn" size="xl" className="mt-8 min-w-[280px]" onClick={start} disabled={!nfcSupported()}>
            <Maximize className="h-6 w-6" /> Démarrer la borne
          </Btn>
        </div>
      ) : tool ? (
        <>
          {notice && !notice.ok && (
            <div data-testid="kiosk-tool-notice" className="mx-auto mt-2 px-5 py-3 rounded-xl border-2 border-[#FF3B30] text-[#FF3B30] bg-[#FF3B30]/10 font-display font-black uppercase">{notice.text}</div>
          )}
          <ToolView key={tool.id + tool.status} tool={tool} onDone={onDone} onClose={() => toIdle()} />
        </>
      ) : (
        <Idle notice={notice} />
      )}
    </div>
  );
}
