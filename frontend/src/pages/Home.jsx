import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Keyboard, Nfc, Search, TriangleAlert } from "lucide-react";
import { NfcOverlay } from "@/components/NfcOverlay";
import { Btn, Card, Kicker, inputCls } from "@/components/ui-kit";
import { useAdmin } from "@/context/AdminContext";
import { api, errMsg } from "@/lib/api";
import { feedback } from "@/lib/feedback";
import { nfcErrorText, nfcSupported, scanTag } from "@/lib/nfc";

export default function Home() {
  const { isAdmin } = useAdmin();
  const nav = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState("");
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [scanHint, setScanHint] = useState("");
  const ctrl = useRef(null);
  const supported = nfcSupported();

  const resolve = async (code, serial = "") => {
    setBusy(true);
    try {
      const { data } = await api.get("/public/lookup", { params: { code, serial } });
      feedback("scan");
      nav(`/outil/${data.id}`);
    } catch (e) {
      if (e?.response?.status === 404 && isAdmin && (serial || code)) {
        feedback("scan");
        toast("Tag inconnu : création d'un nouvel outil");
        nav(`/admin/outils/nouveau?${new URLSearchParams({ serial, code })}`);
      } else {
        feedback("error");
        if (e?.response?.status === 404) setUnknown(true);
        else toast.error(errMsg(e));
      }
    } finally {
      setBusy(false);
    }
  };

  const startScan = async () => {
    setUnknown(false);
    if (!supported) return toast.error("NFC indisponible : utilisez Chrome sur Android, ou la saisie manuelle.");
    ctrl.current = new AbortController();
    setScanHint("");
    setScanning(true);
    try {
      const { code, serial } = await scanTag(ctrl.current.signal, () => {
        feedback("error");
        setScanHint("Lecture incomplète : retirez le tag puis réapprochez-le, sans bouger.");
      });
      ctrl.current.abort();
      setScanning(false);
      if (!code && !serial) { feedback("error"); setUnknown(true); return; }
      await resolve(code, serial);
    } catch (e) {
      setScanning(false);
      if (e?.name !== "AbortError") { feedback("error"); toast.error(nfcErrorText(e)); }
    }
  };

  const cancel = () => { ctrl.current?.abort(); setScanning(false); };

  const submitManual = (e) => {
    e.preventDefault();
    if (manual.trim()) { setUnknown(false); resolve(manual.trim()); }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 sm:py-16">
      <div className="rise">
        <Kicker>Sortie · Retour</Kicker>
        <h1 className="mt-3 font-display font-black uppercase text-4xl sm:text-5xl lg:text-6xl leading-[0.95] tracking-tight">
          Scannez<br />l'outil.
        </h1>
        <p className="mt-4 text-[#94A3B8] text-base sm:text-lg max-w-md">
          Approchez le tag NFC de l'outil pour le sortir ou le rendre.
        </p>
      </div>

      <button
        data-testid="home-big-scan-btn"
        onClick={startScan}
        disabled={busy}
        className="rise mt-10 w-full min-h-[140px] rounded-3xl bg-[#FF7A00] hover:bg-[#FF8C1A] text-black shadow-[0_16px_48px_rgba(255,122,0,0.35)] active:scale-[0.98] transition-[transform,background-color] duration-100 flex items-center justify-center gap-5 disabled:opacity-60"
        style={{ animationDelay: "0.08s" }}
      >
        <Nfc className="h-14 w-14" strokeWidth={2.5} />
        <span className="font-display font-black uppercase text-3xl sm:text-4xl tracking-wide">Scanner</span>
      </button>

      {!supported && (
        <div data-testid="nfc-unsupported-notice" className="mt-5 flex gap-3 items-start p-4 rounded-xl border border-[#FF7A00]/40 bg-[#FF7A00]/10 text-sm text-[#FFB27A]">
          <TriangleAlert className="h-5 w-5 shrink-0 mt-0.5" />
          <span>Le NFC fonctionne uniquement dans Chrome sur Android, NFC activé. Utilisez la saisie manuelle ci-dessous.</span>
        </div>
      )}

      {unknown && (
        <Card data-testid="unknown-tool-alert" className="mt-5 p-5 border-[#FF3B30]/60 bg-[#FF3B30]/10 rise">
          <p className="font-display font-black uppercase text-xl text-[#FF3B30]">Outil non enregistré</p>
          <p className="text-[#94A3B8] mt-1">Ce tag n'est lié à aucun outil. Contactez le responsable de l'atelier.</p>
        </Card>
      )}

      <Card className="mt-8 p-5 sm:p-6 rise" style={{ animationDelay: "0.16s" }}>
        <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-[#94A3B8]">
          <Keyboard className="h-4 w-4" /> Saisie manuelle de la référence
        </div>
        <form onSubmit={submitManual} className="mt-4 flex gap-3">
          <input
            data-testid="manual-ref-input"
            className={`${inputCls} font-mono uppercase`}
            placeholder="Ex : PERF-042"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
          />
          <Btn data-testid="manual-ref-submit" variant="secondary" type="submit" loading={busy} disabled={!manual.trim()} className="shrink-0 !min-h-[56px]" aria-label="Rechercher">
            <Search className="h-5 w-5" />
          </Btn>
        </form>
      </Card>

      <NfcOverlay open={scanning} title="Approchez le tag" subtitle="Placez le tag de l'outil contre le dos du téléphone." onCancel={cancel}>
        {scanHint && (
          <p data-testid="nfc-scan-hint" className="mt-5 px-4 py-3 rounded-xl border border-[#FF7A00]/50 bg-[#FF7A00]/10 text-[#FFB27A] text-center max-w-sm">{scanHint}</p>
        )}
      </NfcOverlay>
    </div>
  );
}
