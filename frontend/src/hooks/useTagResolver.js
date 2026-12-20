import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAdmin } from "@/context/AdminContext";
import { api, errMsg } from "@/lib/api";
import { feedback } from "@/lib/feedback";

// Looks up a scanned tag and navigates; returns "found" | "unknown" | "error"
export const useTagResolver = () => {
  const { isAdmin } = useAdmin();
  const nav = useNavigate();

  return useCallback(async (code, serial = "", currentId = null) => {
    try {
      const { data } = await api.get("/public/lookup", { params: { code, serial } });
      if (data.id === currentId) return "same";
      feedback("scan");
      nav(`/outil/${data.id}`);
      return "found";
    } catch (e) {
      if (e?.response?.status === 404 && isAdmin && (serial || code)) {
        feedback("scan");
        toast("Tag inconnu : création d'un nouvel outil");
        nav(`/admin/outils/nouveau?${new URLSearchParams({ serial, code })}`);
        return "found";
      }
      feedback("error");
      if (e?.response?.status === 404) return "unknown";
      toast.error(errMsg(e));
      return "error";
    }
  }, [isAdmin, nav]);
};
