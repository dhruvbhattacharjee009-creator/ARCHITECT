"use client";

type SandboxPreviewProps = { html: string };

function buildIsolatedDocument(html: string): string {
  const policy = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'\">";
  if (/<head(?:\\s[^>]*)?>/i.test(html)) return html.replace(/<head(?:\\s[^>]*)?>/i, (head) => head + policy);
  if (/<html(?:\\s[^>]*)?>/i.test(html)) return html.replace(/<html(?:\\s[^>]*)?>/i, (root) => root + "<head>" + policy + "</head>");
  return "<!doctype html><html><head><meta charset=\"utf-8\">" + policy + "</head><body>" + html + "</body></html>";
}

export default function SandboxPreview({ html }: SandboxPreviewProps) {
  if (html.length > 300_000) {
    return <div className="grid h-full min-h-[320px] place-items-center rounded-lg border border-[#4a3940] bg-[#17131a] p-6 text-center text-xs text-[#e3aab7]">Preview is limited to 300 KB of HTML. Reduce this file before previewing.</div>;
  }
  return <div className="h-full min-h-[320px] overflow-hidden rounded-lg border border-[#252835] bg-white">
    <iframe
      title="Isolated HTML project preview"
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      srcDoc={buildIsolatedDocument(html)}
      className="h-full min-h-[320px] w-full border-0"
    />
  </div>;
}
