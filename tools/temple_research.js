#!/usr/bin/env node
/* Temple research files (database/temples/research/<id>.json, written by the temple-researcher agent) -> checked,
   reviewed, and turned into the data the temple pages show.

     node tools/temple_research.js list [ids | deity | state]   which temples, and where each stands
     node tools/temple_research.js show <id>                    the directory's own record
     node tools/temple_research.js check [ids]                  rules of evidence; exit code 1 on any error
     node tools/temple_research.js report [ids]                 review sheets in database/temples/research/reports/
     node tools/temple_research.js approve <id> <sections|all>  the person has read these sections
     node tools/temple_research.js build [--drafts]             swadhyay-temples-guide.js: approved sections only
                                                                (--drafts: .draft.js, shown on localhost only) */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "database", "temples", "research");
const SECTIONS = ["intro", "deities", "scripture", "history", "architecture", "timings", "festivals", "steps", "bestTime", "facilities", "tips", "stays", "cautions", "circuits"];
const STATUSES = ["official", "agreed", "reported", "tradition"];
const TYPES = ["official", "government", "news", "encyclopedia", "travel", "community"];
const KINDS = ["founded", "renovated", "gift", "inscription", "legend"];
const ROLES = ["devata", "devi", "upa"];

function temples() {
  const box = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "swadhyay-temples-data.js"), "utf8"), box);
  return box.SwadhyayTempleData.temples;
}

const fileOf = id => path.join(DIR, id + ".json");
const researched = () => fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => f.endsWith(".json")).map(f => f.slice(0, -5)).sort() : [];
const read = id => JSON.parse(fs.readFileSync(fileOf(id), "utf8"));
const host = url => new URL(url).hostname.replace(/^www\./, "");

function check(id, doc, known) {
  const errors = [];
  const bad = m => errors.push(id + ": " + m);
  if (!known.has(id)) bad("no temple of this id in swadhyay-temples-data.js");
  if (doc.id !== id) bad("`id` must be the file name");
  if (!/^\d{4}-\d\d-\d\d$/.test(doc.researchedOn || "")) bad("`researchedOn` must be YYYY-MM-DD");
  if (!Array.isArray(doc.approved)) bad("`approved` must be a list");
  const sources = doc.sources || {};
  for (const [key, s] of Object.entries(sources)) {
    if (!/^https?:\/\/[^\s]+$/.test(s.url || "")) bad(key + ": bad url");
    if (!TYPES.includes(s.type)) bad(key + ": type must be one of " + TYPES.join(", "));
    if (!s.title) bad(key + ": no title");
    // a government type must be earned by the address, not claimed
    if (s.type === "government" && !/(\.gov\.in|\.nic\.in|\.gov|tourism\.org|tourism\.com)$/.test(safeHost(s.url))) bad(key + ": \"government\" needs a government address");
  }
  function safeHost(url) { try { return host(url); } catch (e) { return ""; } }
  function text(where, o, key, required) {
    const en = o[key], hi = o[key + "Hi"];
    if (!en && !hi) { if (required) bad(where + ": `" + key + "` missing"); return; }
    if (typeof en !== "string" || typeof hi !== "string" || !en || !hi) return bad(where + ": `" + key + "` and `" + key + "Hi` must both be text");
    if (!/[ऀ-ॿ]/.test(hi)) bad(where + ": `" + key + "Hi` is not in Devanagari");
    for (const v of [en, hi]) {
      if (/<[a-z!\/]|javascript:|https?:\/\/|www\./i.test(v)) bad(where + ": `" + key + "` has code or a link");
      if (/(\+91[\s-]?)?\b\d{5}[\s-]?\d{5}\b|\b0\d{2,4}[\s-]\d{3,4}[\s-]?\d{3,4}\b/.test(v)) bad(where + ": `" + key + "` has a phone number");
    }
  }
  for (const name of Object.keys(doc.sections || {})) if (!SECTIONS.includes(name)) bad("unknown section " + name);
  for (const name of SECTIONS) {
    const sec = (doc.sections || {})[name];
    if (!sec) continue;
    if (!Array.isArray(sec.items)) { bad(name + ": `items` must be a list"); continue; }
    text(name, sec, "gapNote", false);
    sec.items.forEach((it, i) => {
      const where = name + "[" + i + "]";
      text(where, it, "text", true);
      text(where, it, "title", false);
      text(where, it, "when", false);
      if (!STATUSES.includes(it.status)) bad(where + ": status must be one of " + STATUSES.join(", "));
      if (name === "history" && !KINDS.includes(it.kind)) bad(where + ": kind must be one of " + KINDS.join(", "));
      if (name === "deities" && !ROLES.includes(it.role)) bad(where + ": role must be one of " + ROLES.join(", "));
      if (name === "deities" && !it.title) bad(where + ": the deity's name goes in `title`");
      if (it.stops !== undefined && (name !== "circuits" || !Array.isArray(it.stops) || it.stops.length < 2 || it.stops.some(x => typeof x !== "string" || !x || /[<>]|https?:/.test(x))))
        bad(where + ": `stops` is for circuits: two or more place names");
      // a picture of our own folder, given by the person (the agent adds none)
      if (it.photo !== undefined && (!/^assets\/temples\/[\w\/-]+\.(webp|jpe?g|png)$/.test(it.photo) || !fs.existsSync(path.join(ROOT, it.photo))))
        bad(where + ": `photo` must be an existing file under assets/temples/");
      if (it.kind === "legend" && it.status !== "tradition") bad(where + ": a legend has the status \"tradition\"");
      const cited = (it.sources || []).map(k => sources[k]);
      if (!cited.length || cited.some(s => !s)) return bad(where + ": needs `sources` that exist");
      const strong = cited.filter(s => s.type !== "community");
      const sites = new Set(strong.map(s => safeHost(s.url)));
      if (it.status === "official" && !cited.some(s => s.type === "official" || s.type === "government")) bad(where + ": \"official\" needs a temple or government source");
      if (it.status === "agreed" && sites.size < 2) bad(where + ": \"agreed\" needs two non-community sources on different sites");
      if (name === "history" && it.kind !== "legend" && !strong.length) bad(where + ": history cannot rest on reviews or blogs");
      if (name === "cautions") {
        const firm = cited.some(s => ["official", "government", "news"].includes(s.type));
        const all = new Set(cited.map(s => safeHost(s.url)));
        if (!firm && all.size < 2) bad(where + ": a caution needs an official, government or news source, or two sites");
      }
    });
  }
  for (const name of doc.approved || []) if (!(doc.sections || {})[name]) bad("approved section " + name + " does not exist");
  return errors;
}

function checkAll(ids) {
  const known = new Set(temples().map(t => t.id));
  const errors = [];
  for (const id of ids) {
    try { errors.push(...check(id, read(id), known)); }
    catch (e) { errors.push(id + ": " + (e.code === "ENOENT" ? "no research file" : e.message)); }
  }
  return errors;
}

function report(id) {
  const doc = read(id), out = ["# " + id + " (researched " + doc.researchedOn + ")", ""];
  for (const name of SECTIONS) {
    const sec = doc.sections[name];
    out.push("## " + name + (doc.approved.includes(name) ? " (approved)" : " (waiting for review)"));
    if (!sec) { out.push("", "Not researched.", ""); continue; }
    out.push("");
    for (const it of sec.items) {
      out.push("- **" + it.status + "**" + (it.title ? " " + it.title + ":" : "") + (it.when ? " [" + it.when + "]" : "") + " " + it.text);
      out.push("  - हिन्दी: " + it.textHi);
      out.push("  - " + it.sources.map(k => "[" + doc.sources[k].type + ": " + host(doc.sources[k].url) + "](" + doc.sources[k].url + ")").join(", "));
    }
    if (sec.gapNote) out.push("- Gap: " + sec.gapNote);
    if (!sec.items.length && !sec.gapNote) out.push("Nothing found.");
    out.push("");
  }
  if ((doc.conflicts || []).length) out.push("## To decide", "", ...doc.conflicts.map(c => "- " + c), "");
  const file = path.join(DIR, "reports", id + ".md");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out.join("\n"));
  return file;
}

// what the page needs: no sources, no editor notes
function build(drafts) {
  const ids = researched(), errors = checkAll(ids);
  if (errors.length) return fail(errors);
  const guides = {};
  for (const id of ids) {
    const doc = read(id), sections = {};
    for (const name of SECTIONS) {
      const sec = doc.sections[name];
      const approved = doc.approved.includes(name);
      if (!sec || !(approved || drafts) || !(sec.items.length || sec.gapNote)) continue;
      sections[name] = {
        items: sec.items.map(({ sources, ...item }) => item),
        gapNote: sec.gapNote, gapNoteHi: sec.gapNoteHi, draft: approved ? undefined : true
      };
    }
    if (Object.keys(sections).length) guides[id] = { checkedOn: doc.researchedOn, sections };
  }
  const name = drafts ? "swadhyay-temples-guide.draft.js" : "swadhyay-temples-guide.js";
  fs.writeFileSync(path.join(ROOT, name),
    "/* Made by tools/temple_research.js from database/temples/research/. Do not edit by hand. */\n" +
    "window." + (drafts ? "SwadhyayTempleGuideDraft" : "SwadhyayTempleGuide") + " = " + JSON.stringify(guides, null, 1) + ";\n");
  console.log(name + ": " + Object.keys(guides).length + " temple(s)");
}

function fail(errors) { console.error(errors.join("\n")); process.exitCode = 1; }

const [command, ...args] = process.argv.slice(2);
if (command === "list") {
  const done = new Set(researched());
  const rows = temples().filter(t => !args.length || args.some(a => [t.id, t.god, t.state].some(v => v.toLowerCase() === a.toLowerCase())));
  rows.forEach(t => console.log(t.id + "\t" + t.god + "\t" + t.state + "\t" +
    (done.has(t.id) ? "researched " + read(t.id).researchedOn + ", approved: " + (read(t.id).approved.join(" ") || "none") : "not researched")));
  console.log(rows.length + " temple(s)");
} else if (command === "show") {
  const t = temples().find(x => x.id === args[0]);
  if (t) console.log(JSON.stringify(t, null, 2)); else fail(["no such temple: " + args[0]]);
} else if (command === "check") {
  const ids = args.length ? args : researched(), errors = checkAll(ids);
  if (errors.length) fail(errors); else console.log("OK: " + ids.length + " file(s)");
} else if (command === "report") {
  const ids = args.length ? args : researched(), errors = checkAll(ids);
  if (errors.length) fail(errors); else ids.forEach(id => console.log(report(id)));
} else if (command === "approve") {
  const [id, ...names] = args, errors = checkAll([id]);
  if (errors.length) fail(errors);
  else {
    const doc = read(id), wanted = names.includes("all") ? Object.keys(doc.sections) : names;
    const unknown = wanted.filter(n => !doc.sections[n]);
    if (!wanted.length || unknown.length) fail(["name sections of this file (or all): " + Object.keys(doc.sections).join(" ")]);
    else {
      doc.approved = SECTIONS.filter(n => doc.approved.includes(n) || wanted.includes(n));
      fs.writeFileSync(fileOf(id), JSON.stringify(doc, null, 2) + "\n");
      console.log(id + " approved: " + doc.approved.join(" "));
    }
  }
} else if (command === "build") {
  build(args.includes("--drafts"));
} else {
  console.log("usage: node tools/temple_research.js list|show|check|report|approve|build   (see the top of the file)");
}
