"use client";

import { buildIsolatedHtmlDocument, isPreviewSizeAllowed } from "@/lib/workspace/preview";

type SandboxPreviewProps = { html: string };

export default function SandboxPreview({ html }: SandboxPreviewProps) {
  if (!isPreviewSizeAllowed(html)) {
    return <div className="grid h-full min-h-[320px] place-items-center rounded-lg border border-[#4a3940] bg-[#17131a] p-6 text-center text-xs text-[#e3aab7]">Preview is limited to 300 KB of HTML. Reduce this file before previewing.</div>;
  }
  return <div className="h-full min-h-[320px] overflow-hidden rounded-lg border border-[#252835] bg-white">
    <iframe
      title="Isolated HTML project preview"
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      srcDoc={buildIsolatedHtmlDocument(html)}
      className="h-full min-h-[320px] w-full border-0"
    />
  </div>;
}
