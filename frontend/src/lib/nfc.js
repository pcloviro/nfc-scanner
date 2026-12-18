export const nfcSupported = () => typeof window !== "undefined" && "NDEFReader" in window;

const decodeText = (rec) => {
  try {
    return new TextDecoder(rec.encoding || "utf-8").decode(rec.data).trim();
  } catch {
    return "";
  }
};

// Resolves on first tag read: { code, serial }
export function scanTag(signal) {
  return new Promise((resolve, reject) => {
    const reader = new window.NDEFReader();
    reader.onreading = (e) => {
      const rec = (e.message?.records || []).find((r) => r.recordType === "text");
      resolve({ code: rec ? decodeText(rec) : "", serial: e.serialNumber || "" });
    };
    reader.onreadingerror = () => resolve({ code: "", serial: "" });
    reader.scan({ signal }).catch(reject);
  });
}

// Writes the tool id; resolves with the tag serial when it could be read
export async function writeTag(toolId, signal) {
  const reader = new window.NDEFReader();
  let serial = "";
  reader.onreading = (e) => { serial = e.serialNumber || serial; };
  try {
    await reader.scan({ signal });
  } catch {
    /* scan is only used to capture the serial */
  }
  await reader.write({ records: [{ recordType: "text", data: toolId, lang: "fr" }] }, { signal, overwrite: true });
  return serial;
}

export const nfcErrorText = (err) => {
  if (err?.name === "NotAllowedError") return "Autorisation NFC refusée. Autorisez le NFC pour ce site.";
  if (err?.name === "NotSupportedError") return "NFC désactivé ou indisponible sur cet appareil.";
  if (err?.name === "AbortError") return "Opération annulée.";
  if (err?.name === "NetworkError") return "Tag retiré trop tôt. Gardez-le contre le téléphone.";
  return err?.message || "Erreur NFC";
};
