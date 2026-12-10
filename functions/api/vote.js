export async function onRequestPost({ request, env }) {
  const fail = (message, status) =>
    Response.json({ success: false, message }, { status });

  try {
    const body = await request.json();
    const token = String(body.token || "").trim().toUpperCase();
    const candidateId = Number(body.candidate_id);
    if (!token || !candidateId) return fail("Token dan pilihan kandidat wajib diisi.", 400);

    const valid = `
      EXISTS (SELECT 1 FROM settings WHERE key = 'voting_open' AND value = '1')
      AND EXISTS (SELECT 1 FROM candidates WHERE id = ?)`;

    // Satu transaksi. Suara hanya masuk jika token belum dipakai.
    // Waktu sengaja tidak disimpan demi kerahasiaan.
    const [, update] = await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO votes (candidate_id, created_at)
        SELECT ?, ''
        WHERE EXISTS (SELECT 1 FROM tokens WHERE token = ? AND is_used = 0)
          AND ${valid}
      `).bind(candidateId, token, candidateId),
      env.DB.prepare(`
        UPDATE tokens SET is_used = 1
        WHERE token = ? AND is_used = 0 AND ${valid}
      `).bind(token, candidateId),
    ]);

    if (update.meta.changes === 0) {
      return fail("Suara ditolak: token salah atau sudah dipakai, sesi ditutup, atau kandidat tidak ada.", 403);
    }

    return Response.json({ success: true, message: "Terima kasih! Suara Anda telah sah tercatat." });
  } catch (err) {
    return fail("Terjadi kesalahan server.", 500);
  }
}
