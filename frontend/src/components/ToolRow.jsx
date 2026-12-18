import { Link } from "react-router-dom";
import { Phone } from "lucide-react";
import { Card, StatusBadge, ToolPhoto } from "@/components/ui-kit";
import { fmtDate } from "@/lib/format";

export const PhoneLink = ({ phone, testId }) =>
  phone ? (
    <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} data-testid={testId} onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1.5 font-mono text-sm text-[#FF7A00] hover:underline">
      <Phone className="h-3.5 w-3.5" /> {phone}
    </a>
  ) : null;

export const ToolRow = ({ tool }) => (
  <Card data-testid={`tool-row-${tool.id}`} className="p-3 sm:p-4 flex gap-4 items-center hover:border-[#455367] transition-colors">
    <Link to={`/admin/outils/${tool.id}`} className="shrink-0">
      <ToolPhoto id={tool.id} tool={tool} className="h-20 w-20 rounded-xl" />
    </Link>
    <div className="min-w-0 flex-1">
      <Link to={`/admin/outils/${tool.id}`} className="block">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display font-black text-lg truncate">{tool.name}</span>
          <StatusBadge status={tool.status} testId={`tool-row-status-${tool.id}`} />
          {!tool.tag_written_at && <span data-testid={`tool-row-notag-${tool.id}`} className="px-2 py-1 rounded-md border border-[#455367] font-mono text-[10px] uppercase tracking-[0.15em] text-[#64748B]">Sans tag</span>}
        </div>
        <div className="mt-1 text-sm text-[#94A3B8] truncate">
          <span className="font-mono">{tool.reference || tool.id}</span>
          {tool.category && ` · ${tool.category}`}
          {tool.location && ` · ${tool.location}`}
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
