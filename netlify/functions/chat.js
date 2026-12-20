/* Wayne Connect — secure AI proxy (Netlify Function).
   The API key lives ONLY here, as an environment variable set in the Netlify dashboard.
   Supports Claude (Anthropic, default), OpenAI and Google Gemini — choose with AI_PROVIDER.

   On Netlify, the AI Gateway supplies Claude/OpenAI credentials automatically after the
   first production deploy, so no key is required. You can still use your own key.

   Environment variables:
     AI_PROVIDER        anthropic | openai | gemini        (default: anthropic)
     ANTHROPIC_API_KEY  your own key (optional on Netlify: the AI Gateway injects one)
     OPENAI_API_KEY     your own key (optional on Netlify: the AI Gateway injects one)
     GEMINI_API_KEY     required when AI_PROVIDER=gemini
     AI_MODEL           optional model override
     ALLOWED_ORIGINS    optional comma list, e.g. https://jaigod.github.io  (for a GitHub Pages front end)
*/
const { RESOURCES, EVENTS, CATEGORIES, TOWN } = require("../../src/assets/data.js");

const DEFAULT_MODELS = { anthropic: "claude-sonnet-5-5", openai: "gpt-4.1-mini", gemini: "gemini-2.5-flash" };
const hits = new Map(); // simple per-IP rate limit (best effort per warm instance)

const catLabel = Object.fromEntries(CATEGORIES.map(c => [c.id, c.label]));
const GUIDE = RESOURCES.map(r => `id=${r.id} | ${r.name} | ${r.cats.map(c => catLabel[c]).join(", ")} | ${r.desc} | Address: ${r.address} | Phone: ${r.phone || "n/a"} | Hours: ${r.hours || "n/a"}`).join("\n");
const SCHEDULES = EVENTS.map(e => `${e.title} — ${e.rule.type === "weekly" ? "every " : "nth " + e.rule.n.join("/") + " "}${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][e.rule.day]} at ${e.time}${e.months ? " (months " + e.months.join(",") + ")" : ""}, ${e.place}`).join("\n");

const SYSTEM = `You are the Wayne Connect AI Guide, a friendly assistant on a community resource website for ${TOWN.name}, ${TOWN.state} (${TOWN.county}).
Your job: help residents find organizations, programs, services and events that meet their needs, and explain how to use them.

RULES
1. Recommend ONLY resources from the VERIFIED GUIDE below. Never invent names, phone numbers, addresses, hours or eligibility rules. If nothing fits, say so and suggest NJ 211 (call 211, text 898-211, nj211.org).
2. Safety first: if someone may be in danger or describes a medical emergency, tell them to call 911 first. If they mention suicide, self-harm or a mental health crisis, lead with the 988 Suicide & Crisis Lifeline (call or text 988).
3. Use plain, warm language at about a 6th–8th grade reading level. Keep answers under 120 words and recommend at most 4 resources. Use short steps when explaining what to do.
4. Remind people to confirm hours with the provider when timing matters. Do not ask for or store personal details.
5. If asked something unrelated to community resources, briefly help if harmless, then steer back.
6. End EVERY reply with one final line in exactly this form, listing up to 4 guide ids you referenced (or none):
IDS: id-one, id-two

VERIFIED GUIDE
${GUIDE}

RECURRING PUBLIC SCHEDULES
${SCHEDULES}`;

function corsHeaders(origin) {
  const allowed = (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  const ok = !origin || allowed.length === 0 || allowed.includes(origin);
  return { "Access-Control-Allow-Origin": ok ? (origin || "*") : allowed[0], "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Content-Type": "application/json", "Vary": "Origin" };
}

async function callAnthropic(messages, model) {
  // Official SDK with no arguments: it reads ANTHROPIC_API_KEY and ANTHROPIC_BASE_URL.
  // On Netlify, the AI Gateway injects both automatically (no key needed), unless you set your own key.
  const Anthropic = require("@anthropic-ai/sdk");
  // Prefer provider vars; fall back to the gateway's always-injected pair if those are missing.
  const client = process.env.ANTHROPIC_API_KEY ? new Anthropic()
    : new Anthropic({ apiKey: process.env.NETLIFY_AI_GATEWAY_KEY, baseURL: process.env.NETLIFY_AI_GATEWAY_URL });
  const j = await client.messages.create({ model, max_tokens: 900, system: SYSTEM, messages });
  return j.content.filter(b => b.type === "text").map(b => b.text).join("\n");
}
async function callOpenAI(messages, model) {
  const r = await fetch(`${process.env.OPENAI_BASE_URL || "https://api.openai.com/v1"}/chat/completions`, {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.OPENAI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ model, max_tokens: 900, messages: [{ role: "system", content: SYSTEM }, ...messages] })
  });
  if (!r.ok) throw new Error("OpenAI " + r.status);
  return (await r.json()).choices[0].message.content;
}
async function callGemini(messages, model) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: messages.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: 900 } })
  });
  if (!r.ok) throw new Error("Gemini " + r.status);
  return (await r.json()).candidates[0].content.parts.map(p => p.text).join("");
}

exports.handler = async (event) => {
  const headers = corsHeaders(event.headers.origin);
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers };
  if (event.httpMethod !== "POST") return { statusCode: 405, headers, body: JSON.stringify({ error: "POST only" }) };

  const ip = event.headers["x-nf-client-connection-ip"] || event.headers["x-forwarded-for"] || "anon";
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (list.length >= 12) return { statusCode: 429, headers, body: JSON.stringify({ error: "Too many questions. Please wait a minute." }) };
  list.push(now); hits.set(ip, list);

  let body; try { body = JSON.parse(event.body || "{}"); } catch { return { statusCode: 400, headers, body: JSON.stringify({ error: "Bad JSON" }) }; }
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .filter(m => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-10).map(m => ({ role: m.role, content: m.content.slice(0, 1500) }));
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length) return { statusCode: 400, headers, body: JSON.stringify({ error: "No question" }) };

  const provider = (process.env.AI_PROVIDER || "anthropic").toLowerCase();
  const model = process.env.AI_MODEL || DEFAULT_MODELS[provider];
  const keyName = { anthropic: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY", gemini: "GEMINI_API_KEY" }[provider];
  const gateway = !!process.env.NETLIFY_AI_GATEWAY_KEY && provider === "anthropic";
  if (!keyName || (!process.env[keyName] && !gateway)) return { statusCode: 503, headers, body: JSON.stringify({ error: "AI not configured" }) };

  try {
    const raw = provider === "openai" ? await callOpenAI(messages, model) : provider === "gemini" ? await callGemini(messages, model) : await callAnthropic(messages, model);
    const m = raw.match(/\n?\s*IDS:\s*(.*)\s*$/i);
    const valid = new Set(RESOURCES.map(r => r.id));
    let ids = m ? m[1].split(/[,\s]+/).map(s => s.trim()).filter(id => valid.has(id)).slice(0, 4) : [];
    // Backup: if the IDS line is missing, link any verified resource the reply names
    if (!ids.length) ids = RESOURCES.filter(r => raw.includes(r.name.split(" — ")[0].split(" (")[0])).map(r => r.id).slice(0, 4);
    const reply = (m ? raw.slice(0, m.index) : raw).trim();
    const names = { anthropic: "Claude", openai: "OpenAI", gemini: "Gemini" };
    return { statusCode: 200, headers, body: JSON.stringify({ reply, ids, provider: names[provider] }) };
  } catch (e) {
    console.error(e.message);
    return { statusCode: 502, headers, body: JSON.stringify({ error: "AI service error" }) };
  }
};
