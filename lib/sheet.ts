const CACHE_TTL_MS = 60 * 1000;

let cachedCSV: string | null = null;
let cachedAt: number = 0;

export async function fetchFAQ(): Promise<string> {
  const now = Date.now();

  if (cachedCSV && now - cachedAt < CACHE_TTL_MS) {
    return cachedCSV;
  }

  try {
    const url = process.env.SHEET_CSV_URL!;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`Sheet fetch failed: ${res.status}`);
    const csv = await res.text();
    cachedCSV = csv;
    cachedAt = now;
    return csv;
  } catch (err) {
    console.error("[sheet] fetch error:", err);
    if (cachedCSV) {
      console.warn("[sheet] using stale cache");
      return cachedCSV;
    }
    throw err;
  }
}
