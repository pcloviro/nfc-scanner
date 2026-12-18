import { useRef } from "react";
import { Camera, ImagePlus, Wrench } from "lucide-react";

export const PhotoPicker = ({ preview, onPick }) => {
  const cam = useRef(null);
  const gal = useRef(null);
  const pick = (e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; };

  return (
    <div className="space-y-3">
      <div className="aspect-[4/3] w-full rounded-2xl bg-[#14171D] border-2 border-dashed border-[#455367] overflow-hidden flex items-center justify-center">
        {preview ? <img data-testid="photo-preview" src={preview} alt="Aperçu" className="h-full w-full object-cover" /> : (
          <div className="text-center text-[#64748B]"><Wrench className="h-12 w-12 mx-auto" /><div className="mt-2 text-sm">Aucune photo</div></div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" data-testid="photo-camera-btn" onClick={() => cam.current.click()}
          className="min-h-[58px] rounded-xl bg-[#212832] border-2 border-[#455367] hover:bg-[#2A3441] font-display font-black uppercase text-sm flex items-center justify-center gap-2 active:scale-[0.97] transition-transform">
          <Camera className="h-5 w-5" /> Prendre
        </button>
        <button type="button" data-testid="photo-gallery-btn" onClick={() => gal.current.click()}
          className="min-h-[58px] rounded-xl bg-[#212832] border-2 border-[#455367] hover:bg-[#2A3441] font-display font-black uppercase text-sm flex items-center justify-center gap-2 active:scale-[0.97] transition-transform">
          <ImagePlus className="h-5 w-5" /> Galerie
        </button>
      </div>
      <input ref={cam} data-testid="photo-camera-input" type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} />
      <input ref={gal} data-testid="photo-file-input" type="file" accept="image/*" className="hidden" onChange={pick} />
    </div>
  );
};
