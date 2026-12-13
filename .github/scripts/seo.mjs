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
<h1>Lai Yu Ju 賴昱汝</h1><p>${esc(S.statement)}</p><p lang="en">${esc(S.statement_en)}</p>${S.statement_fr ? `<p lang="fr">${esc(S.statement_fr)}</p>` : ""}
<h2>Works 作品 Œuvres</h2><p><a href="s/works.html">Works index · Index des œuvres</a> · <a href="s/about.html">About · À propos</a> · <a href="s/exhibitions.html">Exhibitions · Expositions</a> · <a href="s/journal.html">Journal</a></p><ul>${works.map((w) => `<li><img src="${esc(w.image)}" alt="${esc(noBr(w.title))} — 賴昱汝 Lai Yu Ju" width="320"><b>${esc(noBr(w.title))}</b>${w.title_en ? " / " + esc(noBr(w.title_en)) : ""}${w.title_fr && noBr(w.title_fr) !== noBr(w.title_en || "") ? " / " + esc(noBr(w.title_fr)) : ""}, ${esc(w.year)}. ${esc(w.medium)}. ${esc(w.description)}</li>`).join("")}</ul>
<h2>Exhibitions 展覽 Expositions</h2><ul>${(D.exhibitions || []).map((e) => `<li>${esc(e.year)} 《${esc(e.title)}》 ${esc(e.title_en)}${e.title_fr && e.title_fr !== e.title_en ? " / " + esc(e.title_fr) : ""}, ${esc(e.place)}</li>`).join("")}</ul>
<h2>Awards 獎項 Prix</h2><ul>${(D.awards || []).map((a) => `<li>${esc(a.year)} ${esc(a.detail)} ${esc(a.work)}${a.detail_fr ? " / " + esc(a.detail_fr) : ""}</li>`).join("")}</ul>
${posts.length ? `<h2>Journal 日誌</h2><ul>${posts.map((p) => `<li><a href="#journal/${esc(p.id)}">${esc(p.title)}</a> (${esc(p.date)})</li>`).join("")}</ul>` : ""}
<h2>About 關於 À propos</h2><p>${esc(A.intro)}</p><p>${esc(plain(A.bio))}</p>${A.bio_fr ? `<p lang="fr">${esc(A.intro_fr || "")} ${esc(plain(A.bio_fr))}</p>` : ""}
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


// ---------- standalone pages for search engines and link previews (s/...) ----------
const L3 = (o, k) => [o?.[k], o?.[k + "_en"], o?.[k + "_fr"]];
const slugOf = (w, i) => (String(w.title_en || "").normalize("NFKD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40) || String(w.image || "").split("/").pop().replace(/\.[^.]+$/, "").replace(/[^\w-]/g, "") || "work") + "";
const used = new Set();
const wslug = works.map((w, i) => { let b = slugOf(w, i), x = b, n = 2; while (used.has(x)) x = `${b}-${n++}`; used.add(x); return x; });
const css = `body{margin:0;background:#eee8e1;color:#111;font:17px/1.8 "Noto Sans TC","Noto Sans",system-ui,sans-serif}a{color:#c8161d}main{max-width:820px;margin:auto;padding:28px 20px 60px}header{display:flex;gap:14px;flex-wrap:wrap;align-items:baseline;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:28px}header b{font-size:22px;margin-right:auto}header a{color:#111;text-decoration:none;font-weight:700;font-size:15px}h1{font-size:clamp(30px,6vw,56px);line-height:1.15;margin:.2em 0}h2{margin-top:2em;border-left:4px solid #c8161d;padding-left:10px}img{max-width:100%;height:auto;display:block;margin:18px 0}.m{color:#6d655e;font-size:14px}.go{display:inline-block;margin:26px 0;padding:12px 22px;background:#c8161d;color:#fff;border-radius:999px;text-decoration:none;font-weight:700}ul{padding-left:20px}li{margin:6px 0}.lang{margin-top:26px;padding-top:12px;border-top:1px solid #d6cdc3}`;
const nav = (up) => `<header><b><a href="${up}">LAI YU JU 賴昱汝</a></b><a href="${up}s/about.html">About 關於 À propos</a><a href="${up}s/works.html">Works 作品 Œuvres</a><a href="${up}s/exhibitions.html">Exhibitions 展覽 Expositions</a><a href="${up}s/journal.html">Journal 日誌</a></header>`;
function page({ path, title, desc, img, body, hash, ld }) {
  const up = "../".repeat(path.split("/").length - 1), url = BASE + path;
  return `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(String(desc || "").slice(0, 300))}"><link rel="canonical" href="${url}">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(String(desc || "").slice(0, 300))}"><meta property="og:url" content="${url}"><meta property="og:site_name" content="Lai Yu Ju 賴昱汝">${img ? `<meta property="og:image" content="${abs(img)}"><meta name="twitter:card" content="summary_large_image">` : ""}
<meta name="author" content="Lai Yu Ju 賴昱汝"><meta name="theme-color" content="#c8161d">
${ld ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...ld }).replace(/</g, "\\u003c")}</script>` : ""}
<style>${css}</style></head><body><main>${nav(up)}${body}<a class="go" href="${up}${hash || ""}">進入完整作品集 View the full portfolio · Voir le portfolio complet →</a></main></body></html>\n`;
}
const pg = [];
const add = (path, o) => { fs.mkdirSync(path.split("/").slice(0, -1).join("/"), { recursive: true }); fs.writeFileSync(path, page({ path, ...o })); pg.push(path); };
fs.rmSync("s", { recursive: true, force: true });
const tri = (o, k, tag = "p") => { const [zh, en, fr] = L3(o, k); return [zh, en !== zh ? en : "", fr !== zh && fr !== en ? fr : ""].filter(Boolean).map((x) => `<${tag}>${esc(x).replace(/\n/g, "<br>")}</${tag}>`).join(""); };
works.forEach((w, i) => {
  const t = noBr(w.title), te = noBr(w.title_en || ""), cn = cat(w.category);
  add(`s/w/${wslug[i]}.html`, {
    title: `${t}${te && te !== t ? " " + te : ""} (${w.year}) — Lai Yu Ju 賴昱汝`,
    desc: `${t}${te && te !== t ? " / " + te : ""}，${w.year}，${w.medium || ""}。賴昱汝 Lai Yu Ju ${cn.name || ""} ${cn.name_en || ""}. ${w.description_en || w.description || ""}`,
    img: w.image, hash: "#works",
    ld: { "@type": "VisualArtwork", name: t, alternateName: te || undefined, creator: { "@type": "Person", name: "Lai Yu Ju", alternateName: "賴昱汝", url: BASE }, dateCreated: String(w.year), artform: cn.name_en, artMedium: w.medium_en || w.medium, image: abs(w.image), description: w.description_en || w.description, url: BASE + `s/w/${wslug[i]}.html` },
    body: `<p class="m">${esc(cn.name || "")} ${esc(cn.name_en || "")} · ${esc(w.year)}</p><h1>${esc(t)}${te && te !== t ? `<br><small>${esc(te)}</small>` : ""}</h1>${w.image ? `<img src="../../${esc(w.image)}" alt="${esc(t)} — 賴昱汝 Lai Yu Ju, ${esc(w.year)}">` : ""}${tri(w, "medium", "p class=\"m\"").replace(/<\/p class="m">/g, "</p>")}${w.award ? tri(w, "award") : ""}${tri(w, "description")}${w.url ? `<p><a href="${esc(w.url)}">${esc(w.url)}</a></p>` : ""}`,
  });
});
add("s/works.html", { title: "Works 作品 Œuvres — Lai Yu Ju 賴昱汝", desc: `賴昱汝 Lai Yu Ju 作品 ${works.length} 件：${works.map((w) => noBr(w.title)).join("、")}. Works by Lai Yu Ju.`, img: works[0]?.image, hash: "#works",
  body: `<h1>Works 作品 Œuvres</h1><ul>${works.map((w, i) => `<li><a href="w/${wslug[i]}.html">${esc(noBr(w.title))}${w.title_en && noBr(w.title_en) !== noBr(w.title) ? " / " + esc(noBr(w.title_en)) : ""}${w.title_fr && noBr(w.title_fr) !== noBr(w.title_en || "") && noBr(w.title_fr) !== noBr(w.title) ? " / " + esc(noBr(w.title_fr)) : ""}</a> <span class="m">${esc(w.year)} · ${esc(w.medium)}</span></li>`).join("")}</ul>` });
add("s/about.html", { title: "About 關於 À propos — Lai Yu Ju 賴昱汝｜Artist", desc: `${S.statement || ""} ${S.statement_en || ""}`, img: works[0]?.image, hash: "#about", ld: { ...person, "@context": undefined },
  body: `<h1>Lai Yu Ju 賴昱汝</h1>${tri(S, "statement")}${tri(A, "intro")}${tri(A, "bio")}<h2>Education 學歷 Formation</h2><ul>${(A.education || []).map((e) => `<li>${esc(e.years)} ${esc(e.school)} ${esc(e.note || "")}<br>${esc(e.school_en || "")}${e.note_en ? ", " + esc(e.note_en) : ""}${e.school_fr ? `<br>${esc(e.school_fr)}${e.note_fr ? ", " + esc(e.note_fr) : ""}` : ""}</li>`).join("")}</ul><p>Contact 聯絡：<a href="mailto:${esc(S.email)}">${esc(S.email)}</a></p>` });
add("s/exhibitions.html", { title: "Exhibitions & Awards 展覽與獎項 Expositions et prix — Lai Yu Ju 賴昱汝", desc: `賴昱汝 Lai Yu Ju 展覽與獎項：${(D.exhibitions || []).map((e) => e.title).join("、")}`, hash: "#exhibitions",
  body: `<h1>Exhibitions 展覽 Expositions</h1><ul>${(D.exhibitions || []).map((e) => `<li>${esc(e.year)} 《${esc(e.title)}》 ${esc(e.title_en || "")}${e.title_fr && e.title_fr !== e.title_en ? " / " + esc(e.title_fr) : ""} — ${esc(e.place)} ${e.place_en ? "/ " + esc(e.place_en) : ""}${e.place_fr ? " / " + esc(e.place_fr) : ""}</li>`).join("")}</ul><h2>Awards 獎項 Prix</h2><ul>${(D.awards || []).map((a) => `<li>${esc(a.year)} ${esc(a.detail)} / ${esc(a.detail_en || "")}${a.detail_fr ? " / " + esc(a.detail_fr) : ""} — ${esc(a.work)}</li>`).join("")}</ul>` });
posts.forEach((p) => add(`s/j/${p.id}.html`, {
  title: `${p.title}${p.title_en ? " " + p.title_en : ""} — Lai Yu Ju 賴昱汝 Journal`, desc: plain(p.body).slice(0, 200) + " " + plain(p.body_en || "").slice(0, 100), img: p.image, hash: "#journal/" + p.id,
  ld: { "@type": "BlogPosting", headline: p.title, alternativeHeadline: p.title_en, datePublished: p.date, author: { "@type": "Person", name: "Lai Yu Ju", alternateName: "賴昱汝", url: BASE }, url: BASE + `s/j/${p.id}.html` },
  body: `<p class="m">${esc(p.date)}</p><h1>${esc(p.title)}</h1>${p.image ? `<img src="../../${esc(p.image)}" alt="${esc(p.title)}">` : ""}${plain(p.body) ? `<p>${esc(p.body).replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\n/g, "<br>")}</p>` : ""}${p.body_en ? `<div class="lang"><h2>${esc(p.title_en || "")}</h2><p>${esc(p.body_en).replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\n/g, "<br>")}</p></div>` : ""}${p.body_fr ? `<div class="lang"><h2>${esc(p.title_fr || "")}</h2><p>${esc(p.body_fr).replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\n/g, "<br>")}</p></div>` : ""}`,
}));
add("s/journal.html", { title: "Journal 日誌 — Lai Yu Ju 賴昱汝", desc: "賴昱汝 Lai Yu Ju 的創作筆記與日誌 Studio notes and essays. Notes d’atelier et réflexions.", hash: "#journal",
  body: `<h1>Journal 日誌</h1><ul>${posts.map((p) => `<li><a href="j/${p.id}.html">${esc(p.title)}${p.title_en ? " / " + esc(p.title_en) : ""}${p.title_fr ? " / " + esc(p.title_fr) : ""}</a> <span class="m">${esc(p.date)}</span></li>`).join("") || "<li>Coming soon</li>"}</ul>` });

const today = new Date().toISOString().slice(0, 10);
const alt = ["zh-Hant|?lang=zh", "en|?lang=en", "fr|?lang=fr", "x-default|"].map((x) => { const [l, q] = x.split("|"); return `<xhtml:link rel="alternate" hreflang="${l}" href="${BASE}${q}"/>`; }).join("");
const urls = ["", "?lang=zh", "?lang=en", "?lang=fr"].map((q) => `<url><loc>${BASE}${q}</loc><lastmod>${today}</lastmod>${alt}</url>`).join("\n");
const extra = pg.map((p) => `<url><loc>${BASE}${p}</loc><lastmod>${today}</lastmod></url>`).join("\n");
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n${extra}\n</urlset>\n`);
console.log(`SEO data written: ${works.length} works, ${posts.length} posts.`);
