import { NextResponse } from "next/server";
import { buildProjectPlan } from "@/lib/ai/planner";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body || typeof body.brief !== "string") {
      return NextResponse.json({ error: "A project brief is required." }, { status: 400 });
    }
    const plan = buildProjectPlan(body.brief);
    return NextResponse.json({ plan });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create a plan.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
