/** Supabase gives the QR code as raw SVG markup after the comma; an image needs it encoded. */
export function svgDataUrl(qrCode: string): string {
  const svg = qrCode.slice(qrCode.indexOf(',') + 1).trim();
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
