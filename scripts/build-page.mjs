// Copies the approved prototype to public/index.html and adds the live adapter. The prototype stays the one source of the UI.
import { readFileSync, writeFileSync } from "node:fs";
const src = readFileSync(new URL("../docs/script-desk-prototype.html", import.meta.url), "utf8");
const at = src.lastIndexOf("</body>");
const page = at < 0 ? src + '\n<script src="/live.js"></script>\n' : src.slice(0, at) + '<script src="/live.js"></script>\n' + src.slice(at);
writeFileSync(new URL("../public/index.html", import.meta.url), page);
console.log("public/index.html", page.length, "bytes");
