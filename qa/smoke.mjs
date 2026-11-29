import assert from "node:assert/strict";
import fs from "node:fs";
import { twinColumns } from "../field-position.js";

const baseUrl = (process.env.BASE_URL || "https://freetakuzu.com").replace(/\/$/, "");
const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(baseUrl);
const paths = [
  { request: "/", canonical: "https://freetakuzu.com/" },
  { request: isLocal ? "/strategies.html" : "/strategies", canonical: "https://freetakuzu.com/strategies" },
  { request: isLocal ? "/binairo-online.html" : "/binairo-online", canonical: "https://freetakuzu.com/binairo-online" },
  { request: isLocal ? "/binary-puzzle.html" : "/binary-puzzle", canonical: "https://freetakuzu.com/binary-puzzle" },
  { request: isLocal ? "/takuzu-vs-binairo.html" : "/takuzu-vs-binairo", canonical: "https://freetakuzu.com/takuzu-vs-binairo" },
  { request: isLocal ? "/binairo-gratuit.html" : "/binairo-gratuit", canonical: "https://freetakuzu.com/binairo-gratuit" },
];

console.log(`QA smoke - ${baseUrl}`);

let rootHtml = "";
let strategiesHtml = "";
let binairoOnlineHtml = "";

for (const { request, canonical } of paths) {
  const res = await fetch(`${baseUrl}${request}`);
  assert.equal(res.status, 200, `${request} returned ${res.status}`);
  const html = await res.text();
  assert.match(html, /<!DOCTYPE html>/i, `${request} missing doctype`);
  assert.match(html, new RegExp(`<link rel="canonical" href="${escapeRegex(canonical)}"`), `${request} canonical mismatch`);
  assert.match(html, /application\/ld\+json/i, `${request} missing JSON-LD`);
  assert.match(html, /href="https:\/\/bitterdesk\.com\/"/, `${request} support destination mismatch`);
  if (request === "/") rootHtml = html;
  if (canonical.endsWith("/strategies")) strategiesHtml = html;
  if (canonical.endsWith("/binairo-online")) binairoOnlineHtml = html;
}

assert.match(rootHtml, /<h1 id="page-title">Fill the grid\. Keep every line unique\.<\/h1>/, "root missing clear game promise");
assert.match(rootHtml, /href="\/appearance\.css"/, "root missing shared theme");
assert.match(rootHtml, /href="\/field-notes\.html"/, "root missing playable field note");
assert.match(rootHtml, /aria-label="8 by 8 Takuzu grid" aria-busy="true"/, "root missing accessible game state");
assert.match(rootHtml, /Underlined digits are clues/, "forced-color players need the clue legend");
assert.match(rootHtml, /type="checkbox" id="large-squares"/, "puzzle settings need a larger touch target option");
assert.match(rootHtml, /id="play-again"[^>]*hidden>New puzzle</, "finished board needs an in-place next puzzle");
assert.match(rootHtml, /class="next-game" href="https:\/\/freenonograms\.com\/"[^>]*hidden/, "finished board needs its related picture puzzle");
assert.match(rootHtml, /https:\/\/company\.sheetgenius\.com\//, "root missing SheetGenius attribution");
assert.doesNotMatch(rootHtml, /More Free Tools/, "root includes unrelated tool directory");
assert.doesNotMatch(rootHtml, /sends nothing to any server/i, "root includes an overbroad privacy claim");
assert.doesNotMatch(binairoOnlineHtml, /no server round trip/i, "guide includes an overbroad network claim");
assert.match(strategiesHtml, /Every puzzle generated on this site is checked for a unique solution/, "strategies missing scoped generator guarantee");
assert.doesNotMatch(strategiesHtml, /solve any (?:Binairo|Takuzu|binary) puzzle/i, "strategies overclaim universal coverage");
assert.doesNotMatch(strategiesHtml, /sufficient for any valid puzzle/i, "strategies overclaim universal sufficiency");
assert.doesNotMatch(strategiesHtml, /you will always find a way forward/i, "strategies include an unscoped absolute");

const agentInstructions = fs.readFileSync("AGENTS.md", "utf8");
assert.doesNotMatch(agentInstructions, /no backend, no data stored/i, "AGENTS includes an overbroad data claim");
assert.match(agentInstructions, /Public pages use Google Analytics/, "AGENTS omits analytics boundary");

const sitemapRes = await fetch(`${baseUrl}/sitemap.xml`);
assert.equal(sitemapRes.status, 200, `sitemap returned ${sitemapRes.status}`);
const sitemap = await sitemapRes.text();
for (const { canonical } of paths) {
  assert.ok(sitemap.includes(canonical), `sitemap missing ${canonical}`);
}

const publishedFiles = JSON.parse(fs.readFileSync("radicchio.json", "utf8")).files;
assert.ok(publishedFiles.includes("field-position.js"), "the named puzzle must be in the published files");
JSON.parse(fs.readFileSync("ops/manifest.json", "utf8"));
const positionModule = await fetch(baseUrl + "/field-position.js");
assert.equal(positionModule.status, 200, "the shared position must be available from the published site");
assert.match(positionModule.headers.get("content-type") || "", /javascript/i);

const fieldResponse = await fetch(baseUrl + "/field-notes.html");
assert.equal(fieldResponse.status, 200);
const article = await fieldResponse.text();
assert.ok(article.includes('href="/?position=twin-columns"'), "exact practice board must be linked from the Field Note");
const exercise = JSON.parse(article.match(/id="column-position"><script type="application\/json">([\s\S]*?)<\/script>/)[1]);
const lines = Array.from({ length: 64 }, (_, index) => index.toString(2).padStart(6, "0"))
  .filter(line => !/000|111/.test(line) && line.split("1").length === 4);
const answers = [];
function completeRows(rows) {
  const cols = Array.from({ length: 6 }, (_, col) => rows.map(row => row[col]).join(""));
  if (!cols.every(col => lines.some(line => line.startsWith(col)))) return;
  if (rows.length === 6) {
    if (new Set(cols).size === 6) answers.push(rows);
    return;
  }
  const givens = twinColumns.givens[rows.length];
  for (const line of lines) {
    if (!rows.includes(line) && [...givens].every((value, i) => value === "." || value === line[i])) completeRows([...rows, line]);
  }
}
completeRows([]);
assert.deepEqual(answers, [twinColumns.solution], "the authored board needs exactly its published answer");
for (const choice of exercise.choices) {
  const solution = answers[0].join("");
  assert.equal(choice.correct, solution[choice.index] === "1", "article choice disagrees with the full board");
  for (const [index, mark] of Object.entries(choice.marks)) {
    assert.equal(mark === solution[index], choice.correct, "the advertised consequence disagrees with the board");
  }
}

console.log("QA smoke passed");

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
