import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Loader2, Phone } from "lucide-react";
import { toast } from "sonner";
import { Card, StatusBadge, ToolPhoto } from "@/components/ui-kit";
import { api, errMsg } from "@/lib/api";
import { compressImage } from "@/lib/image";
import { fmtDate } from "@/lib/format";

export const PhoneLink = ({ phone, testId }) =>
  phone ? (
    <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} data-testid={testId} onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1.5 font-mono text-sm text-[#FF7A00] hover:underline">
      <Phone className="h-3.5 w-3.5" /> {phone}
    </a>
  ) : null;

const RowPhoto = ({ tool, onUpdated }) => {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", await compressImage(f), "photo.jpg");
      const { data } = await api.post(`/tools/${tool.id}/photo`, fd);
      onUpdated?.(data);
      toast.success("Photo ajoutée");
    } catch (ex) {
      toast.error(errMsg(ex, ex.message));
    } finally {
      setBusy(false);
    }
  };

  if (tool.has_photo) return (
    <Link to={`/admin/outils/${tool.id}`} className="shrink-0">
      <ToolPhoto id={tool.id} tool={tool} className="h-20 w-20 rounded-xl" />
    </Link>
  );
  return (
    <button type="button" data-testid={`tool-row-add-photo-${tool.id}`} onClick={() => input.current.click()} disabled={busy}
      className="shrink-0 h-20 w-20 rounded-xl border-2 border-dashed border-[#455367] hover:border-[#FF7A00] text-[#64748B] hover:text-[#FF7A00] flex flex-col items-center justify-center gap-1 transition-colors">
      {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
      <span className="font-mono text-[9px] uppercase tracking-[0.15em]">Photo</span>
      <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} />
    </button>
  );
};

export const ToolRow = ({ tool, onUpdated }) => (
  <Card data-testid={`tool-row-${tool.id}`} className="min-w-0 p-3 sm:p-4 flex gap-4 items-center hover:border-[#455367] transition-colors">
    <RowPhoto tool={tool} onUpdated={onUpdated} />
    <div className="min-w-0 flex-1">
      <Link to={`/admin/outils/${tool.id}`} className="block min-w-0">
        <div className="font-display font-black text-lg truncate">{tool.name}</div>
        <div className="mt-1 text-sm text-[#94A3B8] truncate">
          <span className="font-mono">{tool.reference || tool.id}</span>
          {tool.category && ` · ${tool.category}`}
          {tool.location && ` · ${tool.location}`}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <StatusBadge status={tool.status} testId={`tool-row-status-${tool.id}`} />
          {!tool.tag_written_at && <span data-testid={`tool-row-notag-${tool.id}`} className="px-2 py-1 rounded-md border border-[#455367] font-mono text-[10px] uppercase tracking-[0.15em] text-[#94A3B8]">Sans tag</span>}
        </div>
      </Link>
      {tool.status === "out" && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span className="font-semibold">{tool.borrower_name}</span>
          <PhoneLink phone={tool.borrower_phone} testId={`tool-row-phone-${tool.id}`} />
          <span className="text-[#64748B]">depuis le {fmtDate(tool.out_at)}</span>
        </div>
      )}
    </div>
  </Card>
);
