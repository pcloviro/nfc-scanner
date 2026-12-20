import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { KeyRound, LogOut, MonitorSmartphone } from "lucide-react";
import { SheetImportCard } from "@/components/SheetImportCard";
import { Btn, Card, Field, Kicker, inputCls } from "@/components/ui-kit";
import { useAdmin } from "@/context/AdminContext";
import { api, errMsg } from "@/lib/api";

export default function Settings() {
  const { setToken, logout } = useAdmin();
  const nav = useNavigate();
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (pw !== pw2) return toast.error("Les deux mots de passe ne correspondent pas");
    setBusy(true);
    try {
      const { data } = await api.post("/auth/change-password", { current_password: cur, new_password: pw });
      setToken(data.token);
      setCur(""); setPw(""); setPw2("");
      toast.success("Mot de passe modifié");
    } catch (ex) { toast.error(errMsg(ex)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <Kicker>Compte admin</Kicker>
        <h1 className="mt-2 font-display font-black uppercase text-4xl sm:text-5xl tracking-tight">Réglages</h1>
      </div>
      <Card className="p-5 sm:p-6">
        <h2 className="font-display font-black uppercase text-lg flex items-center gap-2"><KeyRound className="h-5 w-5 text-[#FF7A00]" /> Changer le mot de passe</h2>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <Field label="Mot de passe actuel"><input data-testid="current-password-input" type="password" required className={inputCls} value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></Field>
          <Field label="Nouveau mot de passe" hint="6 caractères minimum"><input data-testid="new-password-input" type="password" minLength={6} required className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
          <Field label="Confirmer"><input data-testid="confirm-password-input" type="password" minLength={6} required className={inputCls} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>
          <Btn data-testid="change-password-submit" type="submit" className="w-full" loading={busy}>Mettre à jour</Btn>
        </form>
      </Card>
      <Link to="/borne" data-testid="settings-kiosk-link" className="block">
        <Btn variant="secondary" className="w-full"><MonitorSmartphone className="h-5 w-5" /> Lancer le mode borne</Btn>
      </Link>
      <SheetImportCard />
      <Btn data-testid="settings-logout-btn" variant="secondary" className="w-full" onClick={() => { logout(); nav("/"); }}>
        <LogOut className="h-5 w-5" /> Se déconnecter
      </Btn>
    </div>
  );
}
