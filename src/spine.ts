// The script spine per channel (Stability pipeline, phase 4b). One job: say which spine a Stability episode follows,
// and hold the PGS spine's words for the prompts that need them.
//
// Why: OAS and PGS share the Stability engine but not the script. OAS keeps the Phase 4 spine (recognize → gap → case →
// method → self-test → where it breaks → two paths → next level). PGS follows the founder's own spine
// (docs/prompts/source/24P_PGS_Episode01_Spine.md, canonical for PGS): a question hook, the founder as a curious
// friend, recognition in the inclusive "we", a worked example, validation against courses and official data, the
// solution and the possibility, then the CTA. No case, "where it breaks" or "two paths" beat: limits live in might /
// could hedges and in validation.
//
// The spine is a channel-profile setting ("spine": "oas" | "pgs"). A channel that never set it gets the code default
// (PGS → "pgs", everything else → "oas"), so nothing is written to any existing channel. The page has the same rule.

export type Spine = "oas" | "pgs";

/** The channel's spine: its profile setting when valid, else the code default by channel key. */
export function spineOf(ch: Record<string, any> | null | undefined, channel?: string): Spine {
  const v = String(ch?.spine ?? "").trim().toLowerCase();
  if (v === "oas" || v === "pgs") return v;
  return (channel ?? ch?.key) === "PGS" ? "pgs" : "oas";
}

/** A valid spine value from a profile save, or undefined (never an empty field). */
export const cleanSpine = (v: unknown): Spine | undefined => { const t = String(v ?? "").trim().toLowerCase(); return t === "oas" || t === "pgs" ? t : undefined; };

/** The PGS spine, beat by beat, in the founder's order (for the Hook Builder, the Writer and the review). */
export const PGS_SPINE = `The PGS spine (the founder's, canonical for PGS; beats in this order):
1. HOOK (Narrator): a question in the student's own world, about their aspiration. Shape only, never to copy: "If you're planning to study abroad, have you figured out how much your degree could actually earn you?"
2. FOUNDER: a curious friend's affirmation plus an invitation, worded fresh every episode. Shape only, never to copy: "It's an interesting question, right? Let's figure it out."
3. Recognition and agreement, in the inclusive "we / most of us": what we usually do, why that's understandable (what we want), then "there's one more interesting way of approaching this…", the reverse question.
4. Discovery: a concrete worked example ("Let's say you're planning…") with steps the viewer can do now, ending on the pattern they're beginning to discover.
5. Validation: check the pattern against the courses and official data; compare what each option could help them achieve, not rankings.
6. Solution: put everything together, then the possibility: options they hadn't considered, possibly within their academic and financial reach ("that's the interesting part", worded fresh).
7. CTA: "Comment KEYWORD to get the [named resource]", plus a warm close.
There is no required case, "where it breaks" or "two paths" beat. Limits live in might / could hedges and in validation. A kept real case may sit inside Discovery or Validation. Never promise admission, visas, scholarships or jobs.`;

/** Graduate outcomes data that needs its coverage said aloud (24P_PGS_Episode01_Spine.md, Sources). QC I1: it also matches
 *  the founder's own wording ("official graduate employment and earnings data from the UK government"). */
export const GOV_DATA = /\bLEO\b|longitudinal education outcomes|graduate outcomes|discover uni\b|\bHESA\b|(?:graduate|government|official)\b[^.?!]{0,40}\b(?:employment|earnings|salary|salaries|outcomes)\b[^.?!]{0,20}\bdata\b|\bUK government data\b/i;
/** Words that say who the figures cover, about graduates (a bare "cover", as in "the cost to cover", doesn't count). */
export const GOV_COVER = /\b(?:only|mainly)\b[^.?!]{0,40}\b(?:graduates?|undergraduates?|UK employment|domestic)\b|\bcover(?:s|ing)? only\b|\bgraduates (?:who|in sustained)\b|\bmainly undergraduate\b/i;
/** The first sentence that cites graduate outcomes data without saying who it covers, in that sentence or the next. */
export function govUncovered(text: string): string | undefined {
  const xs = String(text ?? "").split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter(Boolean);
  return xs.find((x, i) => GOV_DATA.test(x) && !GOV_COVER.test(x) && !GOV_COVER.test(xs[i + 1] ?? ""));
}
/** The spine's example founder line: shape only, never to copy (QC I4). */
export const PGS_FOUNDER_EXAMPLE = "It's an interesting question, right? Let's figure it out.";
/** Share of the shorter line's words found in the other (letters only, lower case): 1 = the same words. */
export function wordOverlap(a: string, b: string): number {
  const w = (t: string) => String(t ?? "").toLowerCase().replace(/[’']/g, "").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const x = w(a), y = new Set(w(b));
  if (!x.length || !y.size) return 0;
  const shared = new Set(x.filter((t) => y.has(t))).size;
  return shared / Math.max(new Set(x).size, y.size);
}
export const GOV_CAVEAT = "Official data: where the script cites graduate outcomes data such as LEO, say who the figures cover (LEO's international earnings cover only graduates in sustained UK employment; Discover Uni is mainly undergraduate).";

/** Example numbers (both channels, Stability mode): the on-screen label and the rule every prompt gets. */
export const ILLUS_LABEL = "Illustrative, not real outcomes";
