// Writes search-engine data from data/content.json: structured data and a plain-text copy of the
// site in index.html (between the seo markers), plus sitemap.xml. Run after content changes.
import fs from "node:fs";
const BASE = "https://laiuneamelibre.github.io/laiyujuportfolio/";
const D = JSON.parse(fs.readFileSync("data/content.json", "utf8"));
const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const abs = (p) => (/^https?:/.test(p) ? p : BASE + String(p || "").replace(/^\.?\//, ""));
const noBr = (s) => String(s || "").replace(/^《(.*)》$/, "$1");
const plain = (s) => String(s || "").replace(/^!\[[^\]]*\]\([^)]*\)$/gm, "").replace(/\*\*/g, "").replace(/^(##|>)\s*/gm, "").replace(/\s+/g, " ").trim();
const S = D.site || {}, A = D.about || {};
const works = (D.works || []).filter((w) => !w.hidden);
const posts = (D.journal || []).filter((p) => !p.hidden && p.id).sort((a, b) => String(b.date).localeCompare(String(a.date)));
const cat = (id) => (D.categories || []).find((c) => c.id == id) || {};

const person = {
  "@type": "Person", "@id": BASE + "#artist", name: "Lai Yu Ju", alternateName: ["賴昱汝", S.nameZh].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i),
  url: BASE, image: works[0] ? abs(works[0].image) : undefined, jobTitle: "Artist", birthDate: "2004",
  birthPlace: "New Taipei City, Taiwan", nationality: "Taiwan", email: S.email ? "mailto:" + S.email : undefined,
  description: S.statement_en || S.statement || "",
  alumniOf: (A.education || []).map((e) => ({ "@type": "CollegeOrUniversity", name: e.school_en || e.school, alternateName: e.school })),
  award: (D.awards || []).map((a) => `${a.detail_en || a.detail || a.title} (${a.year})`),
  knowsAbout: ["Non-representational painting", "Experimental video", "Mixed media", "New media art"],
  sameAs: [S.instagram, S.website, ...(S.links || [])].filter(Boolean),
};
const graph = [
  { "@type": "WebSite", "@id": BASE + "#site", url: BASE, name: "Lai Yu Ju 賴昱汝｜Artist Portfolio", inLanguage: ["zh-Hant", "en", "fr"], publisher: { "@id": BASE + "#artist" } },
  person,
  ...works.map((w) => ({ "@type": "VisualArtwork", name: noBr(w.title), alternateName: w.title_en ? noBr(w.title_en) : undefined, creator: { "@id": BASE + "#artist" },
    dateCreated: String(w.year || ""), artform: cat(w.category).name_en || cat(w.category).name, artMedium: w.medium_en || w.medium, image: abs(w.image),
    description: w.description_en || w.description || undefined, url: BASE + "#works" })),
  ...posts.map((p) => ({ "@type": "BlogPosting", headline: p.title, alternativeHeadline: p.title_en, datePublished: p.date, author: { "@id": BASE + "#artist" },
    image: p.image ? abs(p.image) : undefined, url: BASE + "#journal/" + p.id, description: plain(p.body).slice(0, 160) })),
];
const ld = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")}</script>`;

// Plain-text copy for crawlers and link previews that do not run JavaScript.
const st = `<noscript><div style="padding:24px;max-width:760px;margin:auto">
<h1>Lai Yu Ju 賴昱汝</h1><p>${esc(S.statement)}</p><p>${esc(S.statement_en)}</p>
<h2>Works 作品</h2><ul>${works.map((w) => `<li><img src="${esc(w.image)}" alt="${esc(noBr(w.title))}" width="320"><b>${esc(noBr(w.title))}</b>${w.title_en ? " / " + esc(noBr(w.title_en)) : ""}, ${esc(w.year)}. ${esc(w.medium)}. ${esc(w.description)}</li>`).join("")}</ul>
<h2>Exhibitions 展覽</h2><ul>${(D.exhibitions || []).map((e) => `<li>${esc(e.year)} 《${esc(e.title)}》 ${esc(e.title_en)}, ${esc(e.place)}</li>`).join("")}</ul>
<h2>Awards 獎項</h2><ul>${(D.awards || []).map((a) => `<li>${esc(a.year)} ${esc(a.detail)} ${esc(a.work)}</li>`).join("")}</ul>
${posts.length ? `<h2>Journal 日誌</h2><ul>${posts.map((p) => `<li><a href="#journal/${esc(p.id)}">${esc(p.title)}</a> (${esc(p.date)})</li>`).join("")}</ul>` : ""}
<h2>About 關於</h2><p>${esc(A.intro)}</p><p>${esc(plain(A.bio))}</p>
<p>Contact 聯絡: <a href="mailto:${esc(S.email)}">${esc(S.email)}</a></p></div></noscript>`;

let html = fs.readFileSync("index.html", "utf8");
const put = (name, body) => {
  const re = new RegExp(`<!--seo:${name}-->[\\s\\S]*?<!--/seo:${name}-->`);
  if (!re.test(html)) throw new Error(`index.html has no seo:${name} marker`);
  html = html.replace(re, () => `<!--seo:${name}-->${body}<!--/seo:${name}-->`);
};
put("ld", ld);
put("static", st);
const vg = String(S.googleVerify || "").match(/content="([^"]+)"/)?.[1] || String(S.googleVerify || "").trim();
const vb = String(S.bingVerify || "").match(/content="([^"]+)"/)?.[1] || String(S.bingVerify || "").trim();
put("verify", (vg ? `<meta name="google-site-verification" content="${esc(vg)}">` : "") + (vb ? `<meta name="msvalidate.01" content="${esc(vb)}">` : ""));
fs.writeFileSync("index.html", html);

const today = new Date().toISOString().slice(0, 10);
const alt = ["zh-Hant|?lang=zh", "en|?lang=en", "fr|?lang=fr", "x-default|"].map((x) => { const [l, q] = x.split("|"); return `<xhtml:link rel="alternate" hreflang="${l}" href="${BASE}${q}"/>`; }).join("");
const urls = ["", "?lang=zh", "?lang=en", "?lang=fr"].map((q) => `<url><loc>${BASE}${q}</loc><lastmod>${today}</lastmod>${alt}</url>`).join("\n");
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`);
console.log(`SEO data written: ${works.length} works, ${posts.length} posts.`);
