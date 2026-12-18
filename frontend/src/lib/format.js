import { format, formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

export const fmtDate = (iso) => (iso ? format(new Date(iso), "dd/MM/yyyy 'à' HH:mm", { locale: fr }) : "—");
export const fmtAgo = (iso) => (iso ? formatDistanceToNow(new Date(iso), { addSuffix: true, locale: fr }) : "");
