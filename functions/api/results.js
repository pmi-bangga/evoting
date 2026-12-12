export async function onRequestGet({ env }) {
  try {
    const setting = await env.DB.prepare(
      "SELECT value FROM settings WHERE key = 'voting_open'"
    ).first();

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
        SUM(CASE WHEN is_used = 1 THEN 1 ELSE 0 END) AS used_tokens
      FROM tokens
    `).first();

    const demoRow = await env.DB.prepare(`
      SELECT token
      FROM tokens
      WHERE UPPER(token) LIKE 'DEMO%'
      LIMIT 1
    `).first();

    return Response.json({
      success: true,
      voting_open: setting?.value === "1",
      candidates: candidates || [],
      stats: {
        total_tokens: Number(tokenStats?.total_tokens || 0),
        used_tokens: Number(tokenStats?.used_tokens || 0),
      },
      demo_token: demoRow?.token || null,
    });
  } catch (err) {
    return Response.json(
      { success: false, message: "Gagal memuat hasil voting." },
      { status: 500 }
    );
  }
}
