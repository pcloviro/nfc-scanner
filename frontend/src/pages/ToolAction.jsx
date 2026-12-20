import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, FileText, MapPin, Nfc, Tag } from "lucide-react";
import { Btn, Card, StatusBadge, ToolPhoto } from "@/components/ui-kit";
import { CheckoutForm } from "@/components/CheckoutForm";
import { ReturnPanel } from "@/components/ReturnPanel";
import { ContinuousScan } from "@/components/ContinuousScan";
import { useAdmin } from "@/context/AdminContext";
import { api, errMsg } from "@/lib/api";

const Meta = ({ icon: Icon, children }) =>
  children ? (
    <span className="inline-flex items-center gap-2 text-[#94A3B8]"><Icon className="h-4 w-4 text-[#64748B]" />{children}</span>
  ) : null;

export default function ToolAction() {
  const { id } = useParams();
  const { isAdmin } = useAdmin();
  const [tool, setTool] = useState(null);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState(null);

  const load = useCallback(() => {
    setTool(null); setError(""); setFlash(null);
    api.get(`/public/tools/${id}`).then((r) => setTool(r.data)).catch((e) => setError(errMsg(e)));
  }, [id]);
  useEffect(load, [load]);

  const done = (t, kind) => { setTool(t); setFlash(kind); };

  if (error) return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center">
      <p data-testid="tool-error" className="font-display font-black uppercase text-2xl text-[#FF3B30]">{error}</p>
      <Link to="/" className="inline-block mt-6"><Btn variant="secondary">Retour au scan</Btn></Link>
    </div>
  );
  if (!tool) return <div className="py-24 text-center font-mono text-[#64748B]">Chargement…</div>;

  return (
    <div className={`max-w-xl mx-auto px-4 sm:px-6 py-6 sm:py-10 ${flash ? "pb-32" : ""}`}>
      {flash && <div key={flash + tool.status} className={`flash pointer-events-none fixed inset-0 z-30 ${flash === "out" ? "bg-[#FF7A00]" : "bg-[#00E5A3]"}`} />}
      <div className="flex items-center justify-between gap-3">
        <Link to="/" data-testid="back-to-scan-link" className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[#94A3B8] hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Scan
        </Link>
        {isAdmin && (
          <Link to={`/admin/outils/${tool.id}`} data-testid="admin-tool-sheet-link" className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-[#FF7A00] hover:underline">
            <FileText className="h-4 w-4" /> Fiche de l'outil
          </Link>
        )}
      </div>

      <Card className="mt-4 overflow-hidden rise" data-testid="tool-card">
        <ToolPhoto id={tool.id} tool={tool} className="w-full aspect-[4/3] border-0 border-b-2" iconSize="h-16 w-16" />
        <div className="p-5 sm:p-6">
          <StatusBadge status={tool.status} testId="tool-status-badge" />
          <h1 data-testid="tool-name" className="mt-3 font-display font-black text-3xl sm:text-4xl leading-tight">{tool.name}</h1>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Meta icon={Tag}><span className="font-mono">{tool.reference}</span></Meta>
            <Meta icon={Nfc}>{tool.category}</Meta>
            <Meta icon={MapPin}>{tool.location}</Meta>
          </div>
        </div>
      </Card>

      <div className="mt-5 rise" style={{ animationDelay: "0.1s" }}>
        {tool.status === "out" ? (
          <ReturnPanel tool={tool} justCheckedOut={flash === "out"} onDone={(t) => done(t, "return")} />
        ) : (
          <CheckoutForm tool={tool} justReturned={flash === "return"} onDone={(t) => done(t, "out")} />
        )}
      </div>

      {flash && (
        <>
          <ContinuousScan currentId={tool.id} />
          <Link to="/" className="block mt-4">
            <Btn data-testid="scan-another-btn" variant="secondary" className="w-full">Retour à l'accueil</Btn>
          </Link>
        </>
      )}
    </div>
  );
}
