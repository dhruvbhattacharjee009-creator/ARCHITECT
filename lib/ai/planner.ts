export type PlanPhase = { title: string; objective: string; tasks: string[]; deliverable: string };
export type ProjectPlan = {
  title: string;
  summary: string;
  assumptions: string[];
  phases: PlanPhase[];
  acceptanceCriteria: string[];
  generatedAt: string;
  engine: "rules-v1";
};

export function buildProjectPlan(brief: string): ProjectPlan {
  const clean = brief.trim().replace(/\s+/g, " ");
  if (clean.length < 12) throw new Error("Please provide at least 12 characters describing the project.");
  if (clean.length > 5000) throw new Error("Please keep the project brief under 5,000 characters.");
  const lower = clean.toLowerCase();
  const isMobile = /android|mobile|ios|app/.test(lower);
  const isWeb = /website|web app|dashboard|browser|portal/.test(lower);
  const hasAuth = /login|sign.?up|account|auth|user profile/.test(lower);
  const hasData = /database|sync|cloud|save|storage|records/.test(lower);
  const hasAI = /ai|assistant|chatbot|model|recommend|intelligent/.test(lower);
  const hasPayments = /payment|subscription|checkout|billing/.test(lower);
  const platform = isMobile && isWeb ? "web and mobile" : isMobile ? "mobile" : isWeb ? "web" : "the target platform";
  const features = [
    ...(hasAuth ? ["identity and access flow"] : []),
    ...(hasData ? ["data model and persistence"] : []),
    ...(hasAI ? ["AI capability boundary and provider adapter"] : []),
    ...(hasPayments ? ["billing and payment safety review"] : []),
    ...(isMobile ? ["mobile navigation and device testing"] : []),
    ...(isWeb ? ["responsive browser experience"] : [])
  ];
  return {
    title: clean.length > 64 ? clean.slice(0, 61) + "..." : clean,
    summary: `A first-pass engineering plan for a ${platform} product. This is a deterministic planning baseline derived from the brief, not an AI-generated architecture.`,
    assumptions: [
      `Initial delivery targets ${platform}.`,
      "The first release should prioritize a small, testable end-to-end workflow.",
      ...(features.length ? [`Detected areas to investigate: ${features.join(", ")}.`] : ["Detailed feature scope must be confirmed before implementation."])
    ],
    phases: [
      { title: "Define the product", objective: "Turn the idea into a testable scope.", tasks: ["Identify primary user and main problem", "Write the first-release user journey", "Separate must-have features from later ideas"], deliverable: "Approved product brief and acceptance criteria" },
      { title: "Design the foundation", objective: "Choose boundaries before writing implementation code.", tasks: ["Define screens, data entities and state transitions", "Choose platform-compatible architecture", "Document privacy, security and failure states"], deliverable: "Architecture note and implementation checklist" },
      { title: "Build the core workflow", objective: "Deliver one complete path that users can actually finish.", tasks: ["Implement the primary user journey", "Add persistence and input validation", "Handle loading, empty, offline and error states"], deliverable: "Usable first-release feature" },
      { title: "Verify and release safely", objective: "Prove the workflow works before publishing.", tasks: ["Run automated checks and production build", "Test the main journey and edge cases", "Review changes and request explicit release approval"], deliverable: "Test report and approval-ready release" }
    ],
    acceptanceCriteria: [
      "A new user can complete the primary workflow without developer intervention.",
      "User data persists across refreshes or app restarts where persistence is required.",
      "Invalid input and network/provider failures produce understandable errors.",
      "The production build and relevant automated checks pass.",
      "No changes are published without explicit user approval."
    ],
    generatedAt: new Date().toISOString(),
    engine: "rules-v1"
  };
}
