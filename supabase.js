// Minimal client for Supabase's REST API. Settings come from config.js (see config.example.js).
window.db = (() => {
  const config = window.APP_CONFIG;
  const TIMEOUT = 15000;

  async function request(path, options = {}) {
    if (!config?.SUPABASE_URL) throw new Error("Supabase is not configured. Create config.js from config.example.js.");
    const reply = await fetch(`${config.SUPABASE_URL}/rest/v1/${path}`, {
      ...options,
      headers: { apikey: config.SUPABASE_ANON_KEY, ...options.headers },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!reply.ok) throw new Error(`Supabase request failed (${reply.status}).`);
    return reply;
  }

  return {
    async insert(table, row) {
      const body = JSON.stringify(row);
      await request(table, {
        method: "POST",
        // return=minimal: inserting must not require the right to read the row back.
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body,
        keepalive: body.length < 16000, // lets a small save finish if the page is reloaded
      });
    },
    async select(table, params) {
      const reply = await request(`${table}?${new URLSearchParams(params)}`);
      return reply.json();
    },
  };
})();
