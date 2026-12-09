const PREVIEW_POLICY = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'\">";

export function buildIsolatedHtmlDocument(html: string): string {
  if (/<head(?:\s[^>]*)?>/i.test(html)) {
    return html.replace(/<head(?:\s[^>]*)?>/i, (head) => head + PREVIEW_POLICY);
  }
  if (/<html(?:\s[^>]*)?>/i.test(html)) {
    return html.replace(/<html(?:\s[^>]*)?>/i, (root) => root + "<head>" + PREVIEW_POLICY + "</head>");
  }
  return "<!doctype html><html><head><meta charset=\"utf-8\">" + PREVIEW_POLICY + "</head><body>" + html + "</body></html>";
}

export function isPreviewSizeAllowed(html: string): boolean {
  return new TextEncoder().encode(html).byteLength <= 300_000;
}
