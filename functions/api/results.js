export async function onRequestGet({ env }) {
  try {
    const { results: tally } = await env.DB.prepare(`
      SELECT 
        c.id, 
        c.number, 
        c.name, 
        c.school,
        COUNT(v.id) AS total_votes
      FROM candidates c
      LEFT JOIN votes v ON c.id = v.candidate_id
      GROUP BY c.id
      ORDER BY c.number ASC
    `).all();

    const tokenStats = await env.DB.prepare(`
      SELECT 
        COUNT(*) AS total_tokens,
        SUM(CASE WHEN is_used = 1 THEN 1 ELSE 0 END) AS used_tokens
      FROM tokens
    `).first();

    return Response.json({
      success: true,
      candidates: tally,
      stats: {
        total_tokens: tokenStats?.total_tokens || 0,
        used_tokens: tokenStats?.used_tokens || 0,
      },
    });
  } catch (err) {
    return Response.json({ success: false, error: err.message }, { status: 500 });
  }
}
