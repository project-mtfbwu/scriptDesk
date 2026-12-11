export const researchOnlyInternship = /\b(?:research[\s-]+(?:internships?|placements?|interns?)|(?:lab|laboratory)[\s-]+(?:internships?|placements?))\b/i;

export const approvedWhat = (brief: string) =>
  brief.match(/^\s*(?:[-*]\s+)?(?:\*\*)?What\s*:(?:\*\*)?\s*(.+)$/im)?.[1] ?? "";

/** The edited What sets the scope when the title or supporting sections still use an older topic. */
export function internshipScope(brief: string) {
  const what = approvedWhat(brief);
  const broader = /\binternships?\b/i.test(what) && !researchOnlyInternship.test(what);
  const olderScope = researchOnlyInternship.test(brief);
  return {
    broader,
    direction: broader ? [
      "Apply the approved What to the entire episode. Cover internships generally and use the episode audience in Who it's for.",
      olderScope && "The narrower research-internship wording elsewhere in the Brief, title or Draft is older context and cannot narrow the assignment.",
      "Keep studying abroad and short-term courses in scope to the extent the approved Brief specifies them.",
    ].filter(Boolean).join(" ") : "",
  };
}

export function outdatedHandoff(brief: string, output: {handoffVersion?: number; scopeBrief?: string} | null | undefined) {
  if (!output || !brief) return false;
  return output.scopeBrief != null ? output.handoffVersion !== 2 || output.scopeBrief !== brief
    : internshipScope(brief).broader;
}

export function requireCurrentHandoff(brief: string, output: {handoffVersion?: number; scopeBrief?: string} | null | undefined, stage: string) {
  if (outdatedHandoff(brief,output)) throw new Error(stage + " was made with older scope instructions. Rebuild " + stage + " from the approved Brief before continuing.");
}
