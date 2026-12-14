// Channel plan (Script Intelligence V2, F1): what each channel stands for and sells, as data the Stability desks read.
//   logline    one sentence: who the channel is for and what it gives them
//   pillars    the three desire pillars episodes serve
//   offers     the offer catalog (the CTA is chosen from it; there is always a no-purchase path)
//   exclusions things episodes must never promise or push
// Everything below DEFAULT_PLAN is PROVISIONAL: drafted from the existing profile text and the V2 handoff (section 9)
// while the founder's homework (H2 offers and prices, H3 pillars) is open. A default stays flagged "provisional" until
// the founder edits it in the channel profile; an offer is confirmed by deleting the "provisional" word on its line.
// Stored in the channel profile JSON (no migration). Only Stability prompts read it, so other episodes are unchanged.

export type OfferTier = "free" | "course" | "paid";
export type Offer = { name: string; tier: OfferTier; price: string; solves: string; ready: boolean; status: "provisional" | "confirmed" };
export type ChannelPlan = { logline: string; pillars: string[]; offers: Offer[]; exclusions: string[] };

const P = (name: string, tier: OfferTier, price: string, solves: string): Offer => ({ name, tier, price, solves, ready: true, status: "provisional" });

/** PROVISIONAL defaults (H2 offers and prices from V2-HANDOFF section 9, H3 pillars from the build brief). */
export const DEFAULT_PLAN: Record<string, ChannelPlan> = {
  OAS: {
    logline: "Founder-led go-to-market for established owners moving online: stories build brands, strategy builds sales.",
    pillars: ["FOMO and the changing online world", "Sell better online", "Online PR and repeat purchases"],
    offers: [
      P("Free resource by comment DM", "free", "Free", "A short guide or checklist that gives the first win (only what the channel's dmReady list names)"),
      P("Courses", "course", "from ₹1,499", "Learn the method yourself, step by step"),
      P("Course bundle", "course", "₹3,999", "The core courses together"),
      P("Campaign Blueprint", "paid", "₹20,000", "A campaign plan built for your business"),
      P("Campaign Run", "paid", "₹55,000", "We run the campaign for you"),
      P("Product Launch Kit", "paid", "₹49,000", "Launch a product online with a ready kit"),
      P("Lead Gen Launch Kit", "paid", "₹64,000", "Start getting qualified leads online"),
      P("Stay Visible", "paid", "₹29,000 a month", "Stay in front of your buyers every month"),
      P("Instagram Brand & Video Ads", "paid", "₹59,000", "Brand and video ads on Instagram"),
    ],
    exclusions: ["Guaranteed sales or revenue", "Fake urgency or fear"],
  },
  PGS: {
    logline: "A knowledgeable friend guiding students and parents to the right study-abroad decision at purpleguide.study.",
    pillars: ["Aspiration", "Future stability", "Show-off and recognition"],
    offers: [
      P("Free resource by comment DM", "free", "Free", "A short guide or checklist that gives the first win (only what the channel's dmReady list names)"),
      P("PurpleCourses", "course", "₹999 to ₹4,999", "Focused courses on one step of the journey"),
      P("Full course", "course", "from ₹14,999", "The whole study-abroad journey in one course"),
      P("PurplePremium", "paid", "price not set", "Personal guidance through the decision"),
    ],
    exclusions: ["Guaranteed admission, visa or job outcomes", "Naming a university as the only right choice"],
  },
};

const s = (v: unknown, n = 300) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const strs = (v: unknown, n: number) => (Array.isArray(v) ? v : String(v ?? "").split("\n")).map((x) => s(x)).filter(Boolean).slice(0, n);

export function cleanOffers(raw: unknown): Offer[] {
  return (Array.isArray(raw) ? raw : []).slice(0, 30).flatMap((o: any) => {
    const name = s(o?.name, 120);
    if (!name) return [];
    return [{ name, tier: (["free", "course", "paid"] as string[]).includes(o?.tier) ? o.tier : "paid", price: s(o?.price, 60), solves: s(o?.solves, 200), ready: o?.ready !== false, status: o?.status === "provisional" ? "provisional" : "confirmed" } as Offer];
  });
}

/** Saved values win; a field the channel never saved falls back to the provisional default. */
export function planOf(ch: Record<string, any>): ChannelPlan & { provisional: string[] } {
  const d = DEFAULT_PLAN[String(ch.key)] ?? { logline: "", pillars: [], offers: [], exclusions: [] };
  const logline = s(ch.logline, 300) || d.logline;
  const pillars = strs(ch.pillars, 3).length ? strs(ch.pillars, 3) : d.pillars;
  const exclusions = ch.exclusions !== undefined ? strs(ch.exclusions, 12) : d.exclusions;
  const offers = Array.isArray(ch.offers) ? cleanOffers(ch.offers) : d.offers;
  // A field stays provisional while it still equals the default.
  const provisional = [logline === d.logline && "logline", pillars.join("|") === d.pillars.join("|") && "pillars", exclusions.join("|") === d.exclusions.join("|") && "exclusions", offers.some((o) => o.status === "provisional") && "offers"].filter(Boolean) as string[];
  return { logline, pillars, offers, exclusions, provisional };
}

/** The channel as the Stability prompts need it: logline, pillars, the offer ladder (free, then course, then service) and exclusions. */
export function planText(ch: Record<string, any>): string {
  const p = planOf(ch);
  const ladder = (["free", "course", "paid"] as OfferTier[]).map((t) => ({ t, list: p.offers.filter((o) => o.tier === t) })).filter((x) => x.list.length);
  return [p.logline && `Channel logline${p.provisional.includes("logline") ? " (provisional)" : ""}: ${p.logline}`,
    p.pillars.length && `Desire pillars${p.provisional.includes("pillars") ? " (provisional)" : ""}: ${p.pillars.map((x, i) => `${i + 1}. ${x}`).join(" · ")}`,
    ladder.length && `Offer catalog${p.provisional.includes("offers") ? " (prices provisional)" : ""}, ladder free → course → service. Ready offers only; there is always a no-purchase path:\n${ladder.map(({ t, list }) => `- ${t === "paid" ? "service" : t}: ${list.map((o) => `${o.name} (${o.price}${o.ready ? "" : ", not ready"}): ${o.solves}`).join(" | ")}`).join("\n")}`,
    p.exclusions.length && `Never promise or push: ${p.exclusions.join("; ")}`].filter(Boolean).join("\n");
}

/** One editable line per offer, for the channel profile form: name | tier | price | what it solves | ready/not ready | provisional. */
export const offerLine = (o: Offer) => [o.name, o.tier, o.price, o.solves, o.ready ? "ready" : "not ready", o.status === "provisional" ? "provisional" : ""].join(" | ").replace(/ \| $/, "");
