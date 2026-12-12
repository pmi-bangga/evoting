export async function onRequestPost({ request, env }) {
  const fail = (message, status) =>
    Response.json({ success: false, message }, { status });

  try {
    const body = await request.json();
    const token = String(body.token || "").trim().toUpperCase();
    const candidateId = Number(body.candidate_id);

    if (!token || !candidateId) {
      return fail("Token dan pilihan kandidat wajib diisi.", 400);
    }

    // 1. Cek status bilik suara terlebih dahulu agar pesan error spesifik
    const setting = await env.DB.prepare(
      "SELECT value FROM settings WHERE key = 'voting_open'"
    ).first();

    if (setting?.value !== "1") {
      return fail("Sesi voting belum dibuka atau sudah ditutup.", 403);
    }

    // 2. Tetap validasi di dalam transaksi atomik untuk mencegah race condition
    const valid = `
      EXISTS (SELECT 1 FROM settings WHERE key = 'voting_open' AND value = '1')
      AND EXISTS (SELECT 1 FROM candidates WHERE id = ?)`;

    // Mode Simulasi: Token berawalan DEMO- yang terdaftar bisa dipakai berkali-kali oleh semua orang
    if (token.startsWith("DEMO-")) {
      const demoInsert = await env.DB.prepare(`
        INSERT INTO votes (candidate_id, created_at)
        SELECT ?, ''
        WHERE EXISTS (SELECT 1 FROM tokens WHERE token = ?)
          AND ${valid}
      `).bind(candidateId, token, candidateId).run();

      if (!demoInsert.meta?.changes) {
        return fail("Suara simulasi ditolak: token DEMO tidak terdaftar atau kandidat tidak ditemukan.", 403);
      }

      return Response.json({
        success: true,
        message: "Simulasi berhasil! Suara percobaan Anda telah tercatat.",
      });
    }

    // Mode Pemilihan Resmi: 1 Token = 1 Suara (terkunci otomatis setelah dipakai)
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
      return fail("Suara ditolak: token tidak valid, sudah digunakan, atau kandidat tidak ditemukan.", 403);
    }

    return Response.json({
      success: true,
      message: "Terima kasih! Suara Anda telah sah tercatat.",
    });
  } catch (err) {
    return fail("Terjadi kesalahan server.", 500);
  }
}
