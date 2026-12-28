/* Upload the recordings to Cloudflare R2. No packages to install: requests are signed with node:crypto.
   Put these in .env.local (git-ignored):
     R2_ACCOUNT_ID=...  R2_ACCESS_KEY_ID=...  R2_SECRET_ACCESS_KEY=...  R2_BUCKET=...
   Run:  node --env-file=.env.local tools/cdn/upload-r2.mjs --dry-run             what would be sent, nothing uploaded
         node --env-file=.env.local tools/cdn/upload-r2.mjs                       upload what is missing or changed
         node --env-file=.env.local tools/cdn/upload-r2.mjs --sub audio/ganesha   only that folder
         node tools/cdn/upload-r2.mjs --selftest                                  check the request signing
   Keys in the bucket are the same as in the old Blob store (media/audio/...), so only the base URL of a link changes. */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const flag = (n) => args.includes("--" + n);
const opt = (n) => { const i = args.indexOf("--" + n); return i === -1 ? null : args[i + 1]; };

/* ---------- AWS signature v4, which R2 accepts ---------- */
const sha = (d) => crypto.createHash("sha256").update(d).digest("hex");
const hmac = (k, d) => crypto.createHmac("sha256", k).update(d).digest();
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

function sign({ method, host, pathname, query = {}, headers = {}, body = "", key, secret, region, now }) {
  const date = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = date.slice(0, 8);
  const all = { ...headers, host, "x-amz-content-sha256": sha(body), "x-amz-date": date };
  const names = Object.keys(all).sort();
  const qs = Object.keys(query).sort().map((k) => `${enc(k)}=${enc(query[k])}`).join("&");
  const canonical = [method, pathname.split("/").map(enc).join("/"), qs,
    names.map((n) => `${n}:${all[n]}\n`).join(""), names.join(";"), all["x-amz-content-sha256"]].join("\n");
  const scope = `${day}/${region}/s3/aws4_request`;
  const signingKey = [day, region, "s3", "aws4_request"].reduce((k, part) => hmac(k, part), "AWS4" + secret);
  const signature = hmac(signingKey, ["AWS4-HMAC-SHA256", date, scope, sha(canonical)].join("\n")).toString("hex");
  delete all.host;   // fetch sets it
  all.authorization = `AWS4-HMAC-SHA256 Credential=${key}/${scope}, SignedHeaders=${names.join(";")}, Signature=${signature}`;
  return { url: `https://${host}${pathname.split("/").map(enc).join("/")}${qs ? "?" + qs : ""}`, headers: all };
}

if (flag("selftest")) {   // the worked "GET Object" example in Amazon's signature v4 documentation
  const s = sign({ method: "GET", host: "examplebucket.s3.amazonaws.com", pathname: "/test.txt", headers: { range: "bytes=0-9" },
    key: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", region: "us-east-1", now: new Date("2013-05-24T00:00:00Z") });
  const ok = s.headers.authorization.endsWith("f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41");
  console.log(ok ? "signing OK" : "signing WRONG");
  process.exit(ok ? 0 : 1);
}

/* ---------- what there is to send ---------- */
const TYPES = { ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".ogg": "audio/ogg", ".mp4": "video/mp4", ".webm": "video/webm" };
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (TYPES[path.extname(e.name).toLowerCase()]) out.push(p);
  }
  return out;
}
const sub = opt("sub")?.replace(/\/?$/, "/");
const local = ["audio", "video"].flatMap((d) => walk(path.join(ROOT, "assets", d)))
  .map((f) => ({ f, name: "media/" + path.relative(path.join(ROOT, "assets"), f).split(path.sep).join("/"), size: fs.statSync(f).size }))
  .filter((t) => !sub || t.name.startsWith("media/" + sub));
const mb = (n) => (n / 1048576).toFixed(1) + " MB";

const { R2_ACCOUNT_ID: account, R2_ACCESS_KEY_ID: key, R2_SECRET_ACCESS_KEY: secret, R2_BUCKET: bucket } = process.env;
const ready = account && key && secret && bucket;
if (!ready && !flag("dry-run")) { console.error("R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET must be set (see the header of this file)."); process.exit(1); }

async function r2(method, objectName, { query, headers, body } = {}) {
  const s = sign({ method, host: `${account}.r2.cloudflarestorage.com`, pathname: `/${bucket}${objectName ? "/" + objectName : ""}`, query, headers, body, key, secret, region: "auto", now: new Date() });
  const res = await fetch(s.url, { method, headers: s.headers, body });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(text.match(/<Message>([^<]*)/) || [])[1] || ""}`);
  return text;
}

/* what the bucket already holds, to skip it: same size and same content hash (the ETag of a single-part upload is its MD5) */
const remote = new Map();
if (ready) {
  let token;
  do {
    const xml = await r2("GET", "", { query: { "list-type": "2", prefix: "media/", ...(token && { "continuation-token": token }) } });
    for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const get = (t) => (m[1].match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1] || "";
      remote.set(get("Key"), get("ETag").replace(/&quot;|"/g, ""));
    }
    token = (xml.match(/<NextContinuationToken>([^<]*)/) || [])[1];
  } while (token);
}
const todo = local.filter((t) => remote.get(t.name) !== crypto.createHash("md5").update(fs.readFileSync(t.f)).digest("hex"));
console.log(`${todo.length} to upload (${mb(todo.reduce((a, t) => a + t.size, 0))}), ${local.length - todo.length} already up to date.`);
if (flag("dry-run")) {
  todo.slice(0, 12).forEach((t) => console.log("  " + t.name + "  " + mb(t.size)));
  if (todo.length > 12) console.log(`  ... and ${todo.length - 12} more`);
  process.exit(0);
}

/* ---------- upload ---------- */
let done = 0, failed = 0, stop = false;
async function one(t) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      await r2("PUT", t.name, { body: fs.readFileSync(t.f), headers: { "content-type": TYPES[path.extname(t.f).toLowerCase()], "cache-control": "public, max-age=31536000" } });
      if (++done % 100 === 0 || done === todo.length) console.log(`  ${done}/${todo.length}`);
      return;
    } catch (e) {
      // a refusal (bad key, no bucket, account blocked) is the same for every file: stop at the first
      if (/HTTP (401|403|404)/.test(e.message)) { stop = true; failed++; console.error(`FAILED ${t.name}: ${e.message}`); return; }
      if (attempt === 4) { failed++; console.error(`FAILED ${t.name}: ${e.message}`); return; }
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}
const queue = todo.slice();
await Promise.all(Array.from({ length: 6 }, async () => { for (let t; !stop && (t = queue.shift()); ) await one(t); }));
console.log(stop ? "\nStopped: R2 refused the request. Check the four R2_ values." : failed ? `\n${failed} file(s) failed -- run the same command again.` : "\nAll uploaded.");
process.exit(failed ? 1 : 0);
