import { Nfc, X } from "lucide-react";

export const NfcOverlay = ({ open, title, subtitle, onCancel, testId = "nfc-scan-modal", children }) => {
  if (!open) return null;
  return (
    <div data-testid={testId} className="fixed inset-0 z-50 bg-[#0D0F12]/95 backdrop-blur-md flex flex-col items-center justify-center px-6 grid-bg">
      <div className="relative h-64 w-64 flex items-center justify-center">
        {[0, 0.7, 1.4].map((d) => (
          <span key={d} className="radar-ring absolute inset-0 rounded-full border-4 border-[#FF7A00]" style={{ animationDelay: `${d}s` }} />
        ))}
        <span className="relative h-28 w-28 rounded-full bg-[#FF7A00] text-black flex items-center justify-center shadow-[0_0_60px_rgba(255,122,0,0.5)]">
          <Nfc className="h-14 w-14" strokeWidth={2.5} />
        </span>
      </div>
      <h2 className="mt-10 font-display font-black uppercase text-3xl text-center">{title}</h2>
      {subtitle && <p className="mt-3 text-[#94A3B8] text-lg text-center max-w-sm">{subtitle}</p>}
      {children}
      {onCancel && (
        <button
          data-testid={`${testId}-cancel`}
          onClick={onCancel}
          className="mt-10 min-h-[60px] px-8 rounded-xl border-2 border-[#455367] font-display font-black uppercase tracking-wider flex items-center gap-2 hover:bg-white/5 active:scale-[0.97] transition-transform"
        >
          <X className="h-5 w-5" /> Annuler
        </button>
      )}
    </div>
  );
};
