export async function onRequestPost({ request, env }) {
  try {
    // 0. Cek apakah sesi voting sedang dibuka oleh panitia
    const statusRow = await env.DB.prepare(
      "SELECT value FROM settings WHERE key = 'voting_open'"
    ).first();

    if (!statusRow || statusRow.value !== "1") {
      return Response.json(
        { success: false, message: "Sesi pemungutan suara belum dibuka atau sudah ditutup oleh panitia." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const rawToken = (body.token || "").trim().toUpperCase();
    const candidateId = Number(body.candidate_id);

    if (!rawToken || !candidateId) {
      return Response.json(
        { success: false, message: "Token dan pilihan kandidat wajib diisi." },
        { status: 400 }
      );
    }

    // 1. Cek validitas & status token
    const tokenRecord = await env.DB.prepare(
      "SELECT token, is_used FROM tokens WHERE token = ?"
    )
      .bind(rawToken)
      .first();

    if (!tokenRecord) {
      return Response.json(
        { success: false, message: "Token tidak terdaftar. Periksa kembali kartu Anda." },
        { status: 404 }
      );
    }

    if (tokenRecord.is_used === 1) {
      return Response.json(
        { success: false, message: "Token ini sudah pernah digunakan untuk memilih!" },
        { status: 403 }
      );
    }

    // 2. Eksekusi atomik: Hanguskan token & catat suara secara anonim
    const now = new Date().toISOString();
    const batchResults = await env.DB.batch([
      env.DB.prepare(
        "UPDATE tokens SET is_used = 1, used_at = ? WHERE token = ? AND is_used = 0"
      ).bind(now, rawToken),
      env.DB.prepare(
        "INSERT INTO votes (candidate_id, created_at) VALUES (?, ?)"
      ).bind(candidateId, now),
    ]);

    if (batchResults[0].meta.changes === 0) {
      return Response.json(
        { success: false, message: "Gagal memproses: token baru saja digunakan." },
        { status: 409 }
      );
    }

    return Response.json({
      success: true,
      message: "Terima kasih! Suara Anda telah sah tercatat.",
    });
  } catch (err) {
    return Response.json(
      { success: false, message: "Terjadi kesalahan server." },
      { status: 500 }
    );
  }
}
