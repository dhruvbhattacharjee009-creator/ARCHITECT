import type { ProjectPlan } from "@/lib/ai/planner";

const PLAN_KEY = "architect.latest-plan.v1";

export function saveLatestPlan(plan: ProjectPlan): void {
  localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
}

export function loadLatestPlan(): ProjectPlan | null {
  try {
    const value = localStorage.getItem(PLAN_KEY);
    return value ? (JSON.parse(value) as ProjectPlan) : null;
  } catch {
    return null;
  }
}
