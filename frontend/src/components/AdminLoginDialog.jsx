import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Btn, inputCls } from "@/components/ui-kit";
import { useAdmin } from "@/context/AdminContext";
import { errMsg } from "@/lib/api";
import { feedback } from "@/lib/feedback";

export const AdminLoginDialog = () => {
  const { loginOpen, setLoginOpen, login } = useAdmin();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErr("");
    try {
      await login(pw);
      feedback("ok");
      toast.success("Accès administrateur déverrouillé");
      setPw("");
      setLoginOpen(false);
      nav("/admin");
    } catch (ex) {
      feedback("error");
      setErr(errMsg(ex, "Connexion impossible"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={loginOpen} onOpenChange={(o) => { setLoginOpen(o); setErr(""); }}>
      <DialogContent data-testid="admin-login-dialog" className="bg-[#14171D] border-2 border-[#2E3744] text-white sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display font-black uppercase text-2xl flex items-center gap-3">
            <Lock className="h-6 w-6 text-[#FF7A00]" /> Accès admin
          </DialogTitle>
          <DialogDescription className="text-[#94A3B8]">Saisissez le mot de passe administrateur.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <input
            data-testid="admin-password-input"
            type="password"
            autoFocus
            autoComplete="current-password"
            className={inputCls}
            placeholder="Mot de passe"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          {err && <p data-testid="admin-login-error" className="text-[#FF3B30] font-semibold">{err}</p>}
          <Btn data-testid="admin-login-submit-btn" type="submit" className="w-full" loading={loading} disabled={!pw}>
            Déverrouiller
          </Btn>
        </form>
      </DialogContent>
    </Dialog>
  );
};
