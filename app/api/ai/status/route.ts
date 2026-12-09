import { NextResponse } from "next/server";
import { getPublicProviderStatus } from "@/lib/ai/provider-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getPublicProviderStatus(), {
    headers: { "Cache-Control": "no-store" }
  });
}
