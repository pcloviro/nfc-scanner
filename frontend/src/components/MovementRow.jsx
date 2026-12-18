import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Card, ToolPhoto } from "@/components/ui-kit";
import { PhoneLink } from "@/components/ToolRow";
import { fmtDate } from "@/lib/format";

export const MovementRow = ({ m }) => {
  const out = m.type === "out";
  return (
    <Card data-testid={`movement-${m.id}`} className="min-w-0 p-3 flex gap-3 items-center">
      <Link to={`/admin/outils/${m.tool_id}`} className="shrink-0">
        <ToolPhoto id={m.tool_id} tool={m} className="h-14 w-14 rounded-lg" iconSize="h-6 w-6" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-extrabold uppercase tracking-[0.15em] ${out ? "bg-[#FF7A00]/15 text-[#FF7A00]" : "bg-[#00E5A3]/15 text-[#00E5A3]"}`}>
            {out ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownLeft className="h-3 w-3" />}
            {out ? "Sortie" : "Retour"}
          </span>
          <span className="font-bold truncate">{m.tool_name}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-[#94A3B8]">
          <span className="text-white/90">{m.borrower_name}</span>
          <PhoneLink phone={m.borrower_phone} />
          <span className="font-mono text-xs">{fmtDate(m.at)}</span>
        </div>
        {m.note && <div className="text-xs text-[#64748B] mt-0.5 truncate">« {m.note} »</div>}
      </div>
    </Card>
  );
};
