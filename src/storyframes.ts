// OAS Story (founder, 2026-12-22): "whatever brief was there, we are just reorganizing it. That's the only job of story."
// The founder picks what pulls the viewer in, then the framework that tells it; the nine beats keep one order. The page keeps the same list (STORY_BEATS, STORIES).
export const STORY_BEATS: [string, string][] = [
  ["Hook · The story we're telling", "What story this is, opened the way this option opens, at the stage the viewer is in now"],
  ["The FOMO point", "Why now: the FOMO point the founder selected, with its figures"],
  ["The opportunity gap", "What the viewer can take because of that shift: the gap the founder selected"],
  ["The message", "The one message of the episode, in the founder's words"],
  ["The problem we solve", "What keeps the viewer stuck today, said with respect"],
  ["The validation", "The proof: the data, and what other brands did, each by name with its result"],
  ["How to do it yourself", "The founder's steps in their order, each with what it is, why it matters and the first thing to do"],
  ["Before → After", "The viewer's world before, and the same world after the steps"],
  ["Conclusion and CTA", "The takeaway in one line, then the one ask"],
];
/** Pick 1: what pulls the viewer in. */
export const PULLS: [string, string, string][] = [
  ["yap", "Yapping", "The founder just talks: a curious, everyday chat that opens on something both of them recognise and wanders into the point. Curiosity carries it, always tied to hope."],
  ["fomo", "FOMO", "Triggers the shift: what customers already do now. Every beat comes back to why now."],
  ["gap", "Opportunity", "Triggers what is there to take. Every beat comes back to the opportunity gap."],
];
/** Pick 2: the framework that tells it. The last column is the CB script that is its real-world version. */
export const WAYS: [string, string, string, string][] = [
  ["mac", "MacGuffin", "One object or goal everyone wants carries the story from the first line to the last. The object pulls them; what it stands for is the lesson.", "CB Wonder Drop"],
  ["imr", "In medias res", "Opens in the middle of a moment already happening, then steps back to show how we got here and where it goes.", "CB Personal Stake"],
  ["herring", "Red herring", "Opens on the answer everyone expects, follows it fairly, then shows the real one. The viewer is surprised, never tricked with a false claim.", "CB Misconception Flip"],
  ["villain", "Fight the villain", "The hero against what stands in the way. Each step wins a round, and the turn wins the fight.", "CB Founder Education"],
  ["loop", "Open loop", "Asks a question and holds the answer back. Each answer opens the next question, until the pattern clicks.", "CB Looping Deep Dive"],
  ["spine", "Story spine", "Once upon a time, every day, until one day, because of that, until finally: an ordinary routine, the day it changes, and what follows.", "CB Optimistic Explainer"],
  ["reverse", "Outcome first", "Starts from a real result in the Brief and walks back, step by step, to where the viewer is today.", "What a real brand did, told backwards"],
];
/** One story per pair of picks: st_fomo_villain … */
export const STORIES: [string, string, string, string[]][] = PULLS.flatMap(([p, pn, pr]) => WAYS.map(([w, wn, wr]) => [`st_${p}_${w}`, `${pn} · ${wn}`, `${pr} ${wr}`, STORY_BEATS.map((b) => b[0])] as [string, string, string, string[]]));
/** The screenplay under the beats (founder: their own formula, Save the Cat, In the Blink of an Eye). Read out of the Brief, never invented. */
export const SCREENPLAY: [string, string, string][] = [
  ["hero", "Hero", "who this story is about: the viewer, at the stage they are in now"],
  ["want", "What they want", "the goal they would say out loud"],
  ["why", "Why it matters to them", "the desire underneath it, and why now"],
  ["villain", "Villain", "what stands in the way: a situation, an old habit or a confusion. Never a person, never the viewer"],
  ["fight", "The fight", "the pull between the hero and the villain: the doubts and objections, and what is at stake"],
  ["turn", "The turn", "the moment it flips: the idea or proof that shows the hero the way"],
  ["change", "The change", "the hero's world at the end, mirroring the world at the start"],
];
