// Offline check of the Research v2 pure parts (no model, no network):
//   npx esbuild scripts/check-research-v2.ts --bundle --platform=node --format=esm --outfile=/tmp/check-r2.mjs && node /tmp/check-r2.mjs
import { numbersIn, quoteIn, researchDeskText, researchDossierText, sourcesOf, verify, type Research } from "../src/investigate";
import { assign, candidates, registerMd } from "../src/evidence";

// A response in the shape Anthropic's web search returns (H1 probe): server_tool_use → web_search_tool_result → text with citations.
const blocks = [
  { type: "text", text: "I'll search." },
  { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "cart abandonment just browsing share" } },
  { type: "web_search_tool_result", tool_use_id: "s1", content: [
    { type: "web_search_result", url: "https://baymard.com/blog/cart-abandonment-rate", title: "Cart abandonment", page_age: "2024" },
    { type: "web_search_result", url: "https://example.com/stats", title: "Stats" } ] },
  { type: "text", text: "Baymard says 58.6% abandon.", citations: [{ type: "web_search_result_location", url: "https://example.com/stats", title: "Stats", cited_text: "The average documented online shopping cart abandonment rate is 70.19% across studies", encrypted_index: "x" }] },
];
const got = sourcesOf(blocks);
const rec = (o: any) => ({ id: "R1", claim: "", quote: "", url: "", source_type: "independent research", category: "apparel survey, US", population: "US adults, 2024", doesnt_prove: "sales lift", stance: "supports", round: 1, status: "unverified", ...o });
const pages = new Map([["baymard.com/blog/cart-abandonment-rate", { text: "In our survey, 58.6% of US online shoppers said they abandoned an order because they were just browsing or not ready to buy." }], ["example.com/stats", { text: "", note: "HTTP 403" }]]);
const out = verify([
  rec({ id: "R1", claim: "58.6% of US shoppers abandoned because they were just browsing", quote: "58.6% of US online shoppers said they abandoned an order because they were just browsing", url: "https://baymard.com/blog/cart-abandonment-rate" }),
  rec({ id: "R2", claim: "40% abandoned because just browsing", quote: "58.6% of US online shoppers said they abandoned an order because they were just browsing", url: "https://baymard.com/blog/cart-abandonment-rate" }),
  rec({ id: "R3", claim: "The average abandonment rate is 70.19%", quote: "documented online shopping cart abandonment rate is 70.19% across studies", url: "https://example.com/stats" }),
  rec({ id: "R4", claim: "Abandonment is 55%", quote: "abandonment is a lot higher than most people think it is", url: "https://example.com/stats" }),
  rec({ id: "R5", claim: "Invented", quote: "this sentence is not anywhere to be found here", url: "https://baymard.com/blog/cart-abandonment-rate" }),
  rec({ id: "R6", claim: "Not in results", quote: "58.6% of US online shoppers said they abandoned an order", url: "https://nowhere.test/x" }),
  rec({ id: "R7", claim: "Contradicts: 70.19% abandon", quote: "documented online shopping cart abandonment rate is 70.19% across studies", url: "https://example.com/stats", stance: "contradicts" }),
], got.sources, pages);
const s = out.map((r) => `${r.id}:${r.status}${r.how ? "/" + r.how : ""}`).join(" ");
const want = "R1:verified/page R2:unverified R3:verified/search excerpt R4:inaccessible R5:unverified R6:unverified R7:verified/search excerpt";
const fails: string[] = [];
const eq = (name: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) fails.push(`${name}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`); };
eq("sources", got.sources.map((x) => x.url), ["https://baymard.com/blog/cart-abandonment-rate", "https://example.com/stats"]);
eq("queries", got.queries, ["cart abandonment just browsing share"]);
eq("verdicts", s, want);
eq("numbers", numbersIn("In 2024, 1,250 of 58.6% and 3"), ["1250", "58.6", "3"]);
eq("quoteIn short", quoteIn("a b c d", "a b c"), false);

// The verified records land in the evidence register with the E-id scheme, contradictions marked.
const research = { records: out.map((r) => ({ ...r, found_while: r.id === "R7" ? "does anyone report a higher rate?" : undefined })) } as unknown as Research;
const reg = assign(null, candidates({ research }), "2026-12-14");
eq("E-ids", reg.items.map((x) => x.id), ["E001", "E002", "E003"]);
const md = registerMd(reg, () => true);
if (!/CONTRADICTS · independent research \(apparel survey, US\)/.test(md) || !/found while following up on: does anyone/.test(md)) fails.push("registerMd missing markers:\n" + md);
const dos = researchDossierText({ ...research, language: [{ phrase: "is it worth it", via: "people also ask" }] } as Research, reg);
if (!/\[E003\] CONTRADICTS/.test(dos) || !/at least one CONTRADICTS or LIMIT/.test(dos) || !/never cite/.test(dos)) fails.push("dossier text:\n" + dos);
if (!/CONTRADICTS/.test(researchDeskText(research, "counter"))) fails.push("desk text");
console.log(fails.length ? "FAIL\n" + fails.join("\n") : "research v2 pure checks: OK");
process.exit(fails.length ? 1 : 0);
