const baseUrl = (process.env.JELLYFIN_BASE_URL || "").trim().replace(/\/+$/, "");
const userId = (process.env.JELLYFIN_USER_ID || "").trim();
const apiKey = (process.env.JELLYFIN_API_KEY || "").trim();

if (!baseUrl || !userId || !apiKey) {
  console.error("Missing JELLYFIN_BASE_URL, JELLYFIN_USER_ID, or JELLYFIN_API_KEY in .env");
  process.exit(1);
}

const headers = {
  Authorization: `MediaBrowser Token="${apiKey}", Client="Raycast", Device="macOS", DeviceId="raycast-jellyfin-control", Version="1.0.0"`,
  Accept: "application/json",
};

async function getJson(path) {
  const res = await fetch(`${baseUrl}${path}`, { headers });
  if (!res.ok) {
    throw new Error(`GET ${path} failed: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

const libraries = await getJson(`/Users/${encodeURIComponent(userId)}/Views`);
const resume = await getJson(
  `/Users/${encodeURIComponent(userId)}/Items/Resume?Limit=10&Recursive=true&MediaTypes=Video`
);
const nextUp = await getJson(`/Shows/NextUp?UserId=${encodeURIComponent(userId)}&Limit=10&EnableResumable=false`);
const collections = await getJson(
  `/Users/${encodeURIComponent(userId)}/Items?IncludeItemTypes=BoxSet&Recursive=true&Limit=10`
);

const resumeIds = new Set((resume.Items || []).map((i) => i.Id));
const dedupedNextUp = (nextUp.Items || []).filter((i) => !resumeIds.has(i.Id));

console.log("Libraries:", (libraries.Items || []).map((l) => l.Name).join(", "));
console.log("Continue Watching:", resume.Items?.length ?? 0);
console.log("Next Up (deduped):", dedupedNextUp.length);
console.log("Collections:", collections.TotalRecordCount ?? 0);

const sample = resume.Items?.[0] || dedupedNextUp[0];
if (sample) {
  const head = await fetch(
    `${baseUrl}/Videos/${encodeURIComponent(sample.Id)}/stream?static=true&api_key=${encodeURIComponent(apiKey)}`,
    { method: "HEAD" }
  );
  if (!head.ok) {
    throw new Error(`Direct stream HEAD failed: ${head.status}`);
  }
  console.log("Direct stream check:", head.status, head.headers.get("content-type"));
}

console.log("Smoke test passed.");
