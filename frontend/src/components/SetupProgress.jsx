import { Link } from "react-router-dom";
import { Camera, ChevronRight, Nfc } from "lucide-react";
import { Card } from "@/components/ui-kit";

const Bar = ({ icon: Icon, label, done, total, color, to, testId }) => {
  const pct = total ? Math.round((done / total) * 100) : 0;
  const left = total - done;
  return (
    <Link to={to} data-testid={testId} className="group block">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 font-display font-black uppercase">
          <Icon className="h-5 w-5" style={{ color }} /> {label}
        </span>
        <span className="font-mono text-sm" data-testid={`${testId}-value`}>
          <span className="font-bold" style={{ color }}>{done}</span>
          <span className="text-[#64748B]"> / {total} · {pct}%</span>
        </span>
      </div>
      <div className="mt-2 h-4 rounded-full bg-[#14171D] border border-[#2E3744] overflow-hidden">
        <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: color }} />
      </div>
      <div className="mt-2 flex items-center justify-between text-sm text-[#94A3B8]">
        <span data-testid={`${testId}-left`}>{left ? `${left} outil(s) restant(s)` : "Terminé"}</span>
        {left > 0 && (
          <span className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-[0.15em] text-[#FF7A00] group-hover:underline">
            Voir <ChevronRight className="h-4 w-4" />
          </span>
        )}
      </div>
    </Link>
  );
};

export const SetupProgress = ({ s }) => (
  <Card className="p-5 sm:p-6" data-testid="setup-progress">
    <h2 className="font-display font-black uppercase text-lg">Progression de l'atelier</h2>
    <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
      <Bar icon={Camera} label="Photos" done={s?.with_photo ?? 0} total={s?.total ?? 0} color="#00D2FF" to="/admin/outils?todo=photo" testId="progress-photo" />
      <Bar icon={Nfc} label="Tags" done={s?.with_tag ?? 0} total={s?.total ?? 0} color="#FF7A00" to="/admin/outils?todo=tag" testId="progress-tag" />
    </div>
  </Card>
);
