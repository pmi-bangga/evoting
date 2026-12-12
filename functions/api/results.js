function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

export async function onRequestGet({ env }) {
  try {
    let votingOpen = true;
    try {
      const settingRow = await env.DB.prepare(
        "SELECT value FROM settings WHERE key = 'voting_open'"
      ).first();
      if (settingRow && settingRow.value !== undefined) {
        votingOpen =
          settingRow.value === "1" ||
          settingRow.value === 1 ||
          settingRow.value === "true" ||
          settingRow.value === true;
      }
    } catch (e) {
      try {
        const altRow = await env.DB.prepare(
          "SELECT voting_open FROM settings LIMIT 1"
        ).first();
        if (altRow && altRow.voting_open !== undefined) {
          votingOpen =
            altRow.voting_open === "1" ||
            altRow.voting_open === 1 ||
            altRow.voting_open === "true" ||
            altRow.voting_open === true;
        }
      } catch (e2) {}
    }

    const { results: candidates } = await env.DB.prepare(`
      SELECT
        c.id,
        c.number,
        c.name,
        c.school,
        c.photo_url,
        c.vision,
        COUNT(v.id) AS total_votes
      FROM candidates c
      LEFT JOIN votes v ON v.candidate_id = c.id
      GROUP BY c.id
      ORDER BY c.number ASC
    `).all();

    const tokenStats = await env.DB.prepare(`
      SELECT
        COUNT(*) AS total_tokens,
        COALESCE(SUM(CASE WHEN is_used = 1 THEN 1 ELSE 0 END), 0) AS used_tokens
      FROM tokens
    `).first();

    const totalTokens = Number(tokenStats?.total_tokens || 0);
    const usedTokens = Number(tokenStats?.used_tokens || 0);

    return jsonResponse({
      success: true,
      voting_open: votingOpen,
      candidates: candidates || [],
      stats: {
        total_tokens: totalTokens,
        used_tokens: usedTokens,
        total: totalTokens,
        used: usedTokens
      }
    });
  } catch (err) {
    return jsonResponse({ success: false, message: err.message }, 500);
  }
}
