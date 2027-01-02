export function fileExtensionForFormat(fmt: string) {
  if (fmt === "excel") return "xlsx";
  if (fmt === "word") return "doc";
  return "pdf";
}

/** Trigger a real file download (works for PDF blobs on mobile and desktop). */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadReportFile(params: URLSearchParams, basename: string) {
  const fmt = params.get("format") || "pdf";
  const res = await fetch(`/api/reports/download?${params}`);
  if (!res.ok) {
    let message = "Download failed";
    try {
      const err = await res.json();
      if (err?.error) message = err.error;
    } catch { /* ignore */ }
    throw new Error(message);
  }
  const blob = await res.blob();
  const mime =
    fmt === "pdf" ? "application/pdf"
    : fmt === "excel" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    : fmt === "word" ? "application/msword"
    : blob.type || "application/octet-stream";
  saveBlob(new Blob([blob], { type: mime }), `${basename}.${fileExtensionForFormat(fmt)}`);
}

export async function downloadUrl(url: string, filename: string) {
  if (url.startsWith("data:")) {
    const [meta, data] = url.split(",");
    const mime = meta.split(":")[1]?.split(";")[0] || "application/octet-stream";
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    saveBlob(new Blob([bytes], { type: mime }), filename);
    return;
  }
  const fetchUrl = url.startsWith("/api/files/")
    ? `${url}${url.includes("?") ? "&" : "?"}download=1`
    : url;
  const res = await fetch(fetchUrl);
  if (!res.ok) throw new Error("Could not download file");
  const blob = await res.blob();
  saveBlob(blob, filename);
}
