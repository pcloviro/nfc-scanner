import { Loader2, Wrench } from "lucide-react";
import { useState } from "react";
import { photoUrl } from "@/lib/api";

const BTN = {
  primary: "bg-[#FF7A00] hover:bg-[#FF8C1A] text-black shadow-[0_8px_24px_rgba(255,122,0,0.3)]",
  success: "bg-[#00E5A3] hover:bg-[#1AECB1] text-black shadow-[0_8px_24px_rgba(0,229,163,0.25)]",
  danger: "bg-[#FF3B30] hover:bg-[#FF5247] text-white shadow-[0_8px_24px_rgba(255,59,48,0.3)]",
  secondary: "bg-[#212832] hover:bg-[#2A3441] text-white border-2 border-[#455367]",
  ghost: "bg-transparent hover:bg-white/5 text-[#94A3B8] hover:text-white",
};
const SIZE = { xl: "min-h-[76px] text-xl rounded-2xl px-6", lg: "min-h-[60px] text-base rounded-xl px-5", md: "min-h-[46px] text-sm rounded-lg px-4" };

export const Btn = ({ variant = "primary", size = "lg", loading, className = "", children, disabled, ...p }) => (
  <button
    {...p}
    disabled={disabled || loading}
    className={`font-display font-black uppercase tracking-wider inline-flex items-center justify-center gap-3 select-none transition-[transform,background-color,opacity] duration-100 active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none ${BTN[variant]} ${SIZE[size]} ${className}`}
  >
    {loading && <Loader2 className="h-5 w-5 animate-spin" />}
    {children}
  </button>
);

export const StatusBadge = ({ status, testId }) => {
  const out = status === "out";
  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-xs font-extrabold uppercase tracking-[0.15em] ${
        out ? "bg-[#FF3B30]/15 text-[#FF3B30] border-[#FF3B30]/40" : "bg-[#00E5A3]/15 text-[#00E5A3] border-[#00E5A3]/40"
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${out ? "bg-[#FF3B30]" : "bg-[#00E5A3]"}`} />
      {out ? "Sorti" : "Disponible"}
    </span>
  );
};

export const ToolPhoto = ({ id, tool, className = "", iconSize = "h-8 w-8" }) => {
  const [broken, setBroken] = useState(false);
  const src = photoUrl(id, tool);
  return (
    <div className={`bg-[#14171D] border border-[#2E3744] overflow-hidden flex items-center justify-center ${className}`}>
      {src && !broken ? (
        <img src={src} alt={tool?.name || tool?.tool_name || "Outil"} className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        <Wrench className={`${iconSize} text-[#455367]`} />
      )}
    </div>
  );
};

export const Field = ({ label, children, hint }) => (
  <label className="block space-y-2">
    <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#94A3B8]">{label}</span>
    {children}
    {hint && <span className="block text-xs text-[#64748B]">{hint}</span>}
  </label>
);

export const inputCls =
  "w-full min-h-[56px] rounded-xl bg-[#14171D] border-2 border-[#2E3744] focus:border-[#FF7A00] focus:outline-none px-4 text-lg text-white placeholder:text-[#64748B] transition-colors";

export const Card = ({ className = "", children, ...p }) => (
  <div {...p} className={`bg-[#1C2129] border-2 border-[#2E3744] rounded-2xl ${className}`}>{children}</div>
);

export const Kicker = ({ children }) => (
  <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#FF7A00]">{children}</div>
);
