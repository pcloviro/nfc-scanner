import { useState } from "react";
import { toast } from "sonner";
import { Download } from "lucide-react";
import { Btn } from "@/components/ui-kit";
import { api, errMsg } from "@/lib/api";

export const ExportButton = ({ path, filename, testId, label = "Export CSV" }) => {
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    try {
      const { data } = await api.get(path, { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Fichier téléchargé");
    } catch (e) {
      toast.error(errMsg(e, "Export impossible"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Btn data-testid={testId} variant="secondary" onClick={download} loading={busy}>
      {!busy && <Download className="h-5 w-5" />} {label}
    </Btn>
  );
};
