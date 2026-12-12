// Fills English and French versions of every Chinese text field in data/content.json.
// A field is (re)translated when its _en/_fr is empty or its Chinese text changed since the last translation.
import fs from "node:fs";
import Anthropic from "@anthropic-ai/sdk";

const FILE = "data/content.json";
const KEYS = ["title", "medium", "description", "award", "place", "detail", "work", "school", "note", "name", "statement", "contactNote", "intro", "bio", "body", "caption", "small", "big"];
const SKIP = new Set(["site.name", "awards.title"]);
const CJK = /[㐀-鿿豈-﫿]/;

const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
const jobs = [];
let copied = 0;

function walk(node, path) {
  if (Array.isArray(node)) return node.forEach((n) => walk(n, path));
  if (!node || typeof node !== "object") return;
  for (const k of KEYS) {
    const zh = node[k];
    if (typeof zh !== "string" || !zh.trim() || SKIP.has(`${path}.${k}`)) continue;
    const src = node._src || {};
    const stale = src[k] !== zh;
    const needEn = !node[k + "_en"] || stale;
    const needFr = !node[k + "_fr"] || stale;
    if (!needEn && !needFr) continue;
    if (!CJK.test(zh)) { // already Latin text (names, English titles): keep as is
      if (needEn) node[k + "_en"] = zh;
      if (needFr) node[k + "_fr"] = zh;
      (node._src ||= {})[k] = zh;
      copied++;
      continue;
    }
    jobs.push({ id: String(jobs.length), node, key: k, zh, field: `${path}.${k}`, context: node.title || node.school || node.name || "" });
  }
  for (const [k, v] of Object.entries(node)) if (k !== "_src" && typeof v === "object") walk(v, path ? `${path}.${k}` : k);
}
walk(data, "");

if (!jobs.length) {
  if (copied) fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
  console.log(`Nothing to translate (${copied} Latin-script fields copied).`);
  process.exit(0);
}

const SYSTEM = `You are a senior translator for contemporary art institutions (museum wall texts, biennale catalogues, gallery press releases), translating Traditional Chinese into English and French for the portfolio website of the Taiwanese artist Lai Yu Ju (賴昱汝).

Standards:
- Write as a native-speaking art writer would: precise, idiomatic, restrained. No literal calques, no added interpretation, nothing omitted.
- English: British spelling (colour, aluminium). French: standard French art vocabulary, typographic apostrophes (’), a non-breaking space (U+00A0) before : ; ? ! and inside « ».
- Never assume the artist's gender. Write "Lai Yu Ju", "the artist" or "the work"; avoid he/she/il/elle for the artist and avoid gendered French agreements that refer to the artist (rephrase instead).
- Titles of works and exhibitions: drop Chinese book-title marks 《》, translate the title meaningfully, keep any part already in Latin script unchanged, use title case in English and French sentence case.
- Media and dimensions ("medium" fields): use catalogue conventions — "Acrylic on canvas | 116.5 × 91 cm" in English, "Acrylique sur toile | 116,5 × 91 cm" in French (decimal comma). Durations as 1′27″. Keep the "|" separators.
- Place names: official English names of Taiwanese institutions and cities (Taipei National University of the Arts, New Taipei City; in French "Nouveau Taipei", "Taïwan").
- Keep line breaks (\\n) where the source has them.
- Journal articles ("journal.body") are the artist's own first-person writing: keep the voice, tone and paragraphing, keep the light markup exactly: "## " headings, "> " quotes, **bold**, "---" dividers, [link text](url) (translate only the text), and image lines ![caption](path) (translate only the caption, never the path), and keep any URLs unchanged. Photo captions ("bts.caption") stay short and plain.

Return only a JSON object mapping each id to {"en": "...", "fr": "..."}, with no other text.`;

const payload = jobs.map(({ id, field, zh, context }) => ({ id, field, context, zh }));
const client = new Anthropic();
const response = await client.beta.messages.stream({
  model: "claude-opus-5-5",
  max_tokens: 64000,
  output_config: { effort: "high" },
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
  system: SYSTEM,
  messages: [{ role: "user", content: "Translate these fields:\n" + JSON.stringify(payload, null, 2) }],
}).finalMessage();
if (response.stop_reason === "refusal") throw new Error("The translation request was declined.");
if (response.stop_reason === "max_tokens") throw new Error("Output was cut off; nothing was changed.");
const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
const json = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));

let done = 0;
for (const j of jobs) {
  const t = json[j.id];
  if (!t || typeof t.en !== "string" || typeof t.fr !== "string" || !t.en.trim() || !t.fr.trim()) {
    console.warn(`No translation returned for ${j.field}`);
    continue;
  }
  j.node[j.key + "_en"] = t.en.trim();
  j.node[j.key + "_fr"] = t.fr.trim();
  (j.node._src ||= {})[j.key] = j.zh;
  done++;
}
fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
console.log(`Translated ${done}/${jobs.length} fields, copied ${copied}.`);
