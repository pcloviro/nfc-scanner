export const nfcSupported = () => typeof window !== "undefined" && "NDEFReader" in window;

let reader = null;
const getReader = () => (reader = reader || new window.NDEFReader());

const decodeText = (rec) => {
  try {
    return new TextDecoder(rec.encoding || "utf-8").decode(rec.data).trim();
  } catch {
    return "";
  }
};

// Resolves on first successful read: { code, serial }. Read errors keep the scan alive and call onError.
export function scanTag(signal, onError) {
  return new Promise((resolve, reject) => {
    const r = getReader();
    r.onreading = (e) => {
      const rec = (e.message?.records || []).find((x) => x.recordType === "text");
      resolve({ code: rec ? decodeText(rec) : "", serial: e.serialNumber || "" });
    };
    r.onreadingerror = () => onError?.();
    signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    r.scan({ signal }).catch(reject);
  });
}

// Keeps one scan session open and calls onTag for every read
export function listenTags(signal, onTag, onError) {
  const r = getReader();
  r.onreading = (e) => {
    const rec = (e.message?.records || []).find((x) => x.recordType === "text");
    onTag({ code: rec ? decodeText(rec) : "", serial: e.serialNumber || "" });
  };
  r.onreadingerror = () => onError?.();
  return r.scan({ signal });
}

// Writes the tool id; resolves with the tag serial when it could be read
export async function writeTag(toolId, signal) {
  const r = getReader();
  let serial = "";
  r.onreading = (e) => { serial = e.serialNumber || serial; };
  r.onreadingerror = null;
  try {
    await r.scan({ signal });
  } catch {
    /* scan is only used to capture the serial */
  }
  await r.write({ records: [{ recordType: "text", data: toolId, lang: "fr" }] }, { signal, overwrite: true });
  return serial;
}

export const nfcErrorText = (err) => {
  if (err?.name === "NotAllowedError") return "Autorisation NFC refusée. Autorisez le NFC pour ce site.";
  if (err?.name === "NotSupportedError") return "NFC désactivé ou indisponible sur cet appareil.";
  if (err?.name === "AbortError") return "Opération annulée.";
  if (err?.name === "NetworkError") return "Tag retiré trop tôt. Gardez-le contre le téléphone.";
  return err?.message || "Erreur NFC";
};
