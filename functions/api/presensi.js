async function ensureSchema(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS presensi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      school TEXT NOT NULL,
      is_present INTEGER DEFAULT 0,
      attended_at TEXT,
      created_at TEXT
    )
  `).run();

  try {
    await db.prepare("ALTER TABLE presensi ADD COLUMN is_present INTEGER DEFAULT 0").run();
  } catch (e) {}

  try {
    await db.prepare("ALTER TABLE presensi ADD COLUMN attended_at TEXT").run();
  } catch (e) {}

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    )
  `).run();
}

export async function onRequestGet({ env }) {
  try {
    await ensureSchema(env.DB);

    const stageRow = await env.DB.prepare(
      "SELECT value FROM settings WHERE key = 'presensi_stage'"
    ).first();
    const stage = stageRow?.value === "kehadiran" ? "kehadiran" : "dpt";

    const { results: dptList } = await env.DB.prepare(`
      SELECT id, full_name, school, COALESCE(is_present, 0) AS is_present, attended_at
      FROM presensi
      ORDER BY school ASC, full_name ASC
    `).all();

    const { results: attendees } = await env.DB.prepare(`
      SELECT id, full_name, school, COALESCE(is_present, 0) AS is_present, attended_at
      FROM presensi
      WHERE COALESCE(is_present, 0) = 1
      ORDER BY attended_at DESC, id DESC
    `).all();

    const { results: latestDpt } = await env.DB.prepare(`
      SELECT id, full_name, school, COALESCE(is_present, 0) AS is_present
      FROM presensi
      ORDER BY id DESC
    `).all();

    const rows = dptList || [];
    const presentRows = attendees || [];

    return Response.json({
      success: true,
      stage,
      dpt: rows,
      latest_dpt: latestDpt || [],
      attendees: presentRows,
      total_dpt: rows.length,
      total_present: presentRows.length,
    });
  } catch (err) {
    return Response.json(
      { success: false, message: "Gagal memuat data DPT & presensi." },
      { status: 500 }
    );
  }
}

export async function onRequestPost({ request, env }) {
  try {
    await ensureSchema(env.DB);
    const body = await request.json();
    const action = String(body.action || "").trim();

    // Aksi Admin: Ubah Tahap Presensi ('dpt' atau 'kehadiran')
    if (action === "set_stage") {
      const nextStage = body.stage === "kehadiran" ? "kehadiran" : "dpt";
      await env.DB.prepare(`
        INSERT INTO settings (key, value) VALUES ('presensi_stage', ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `).bind(nextStage).run();

      return Response.json({
        success: true,
        stage: nextStage,
        message: nextStage === "kehadiran"
          ? "Mode diubah ke Tahap 2: Verifikasi Kehadiran (Centang DPT)."
          : "Mode diubah ke Tahap 1: Pendataan DPT.",
      });
    }

    const stageRow = await env.DB.prepare(
      "SELECT value FROM settings WHERE key = 'presensi_stage'"
    ).first();
    const currentStage = stageRow?.value === "kehadiran" ? "kehadiran" : "dpt";

    // Tahap 2: Peserta mencentang / mengonfirmasi kehadirannya dari daftar DPT
    if (action === "checkin" || currentStage === "kehadiran") {
      const id = Number(body.id);
      if (!id) {
        return Response.json(
          { success: false, message: "Silakan pilih nama Anda dari daftar DPT terlebih dahulu." },
          { status: 400 }
        );
      }

      const person = await env.DB.prepare(
        "SELECT id, full_name, school, COALESCE(is_present, 0) AS is_present FROM presensi WHERE id = ?"
      ).bind(id).first();

      if (!person) {
        return Response.json(
          { success: false, message: "Data peserta tidak ditemukan di dalam DPT." },
          { status: 404 }
        );
      }

      if (Number(person.is_present) === 1) {
        return Response.json({
          success: true,
          already_checked: true,
          message: `${person.full_name} sudah tercatat hadir sebelumnya.`,
        });
      }

      await env.DB.prepare(`
        UPDATE presensi
        SET is_present = 1, attended_at = datetime('now', '+7 hours')
        WHERE id = ?
      `).bind(id).run();

      return Response.json({
        success: true,
        message: `Kehadiran ${person.full_name} (${person.school}) berhasil dikonfirmasi!`,
      });
    }

    // Tahap 1: Pendataan DPT Baru (Input Nama & Sekolah)
    const fullName = String(body.full_name || "").trim();
    const school = String(body.school || "").trim();

    if (!fullName || !school) {
      return Response.json(
        { success: false, message: "Nama lengkap dan asal sekolah/pangkalan wajib diisi." },
        { status: 400 }
      );
    }

    const existing = await env.DB.prepare(`
      SELECT id FROM presensi
      WHERE LOWER(TRIM(full_name)) = LOWER(TRIM(?))
        AND LOWER(TRIM(school)) = LOWER(TRIM(?))
      LIMIT 1
    `).bind(fullName, school).first();

    if (existing) {
      return Response.json(
        { success: false, message: "Nama Anda sudah terdaftar dalam Daftar Pemilih Tetap (DPT)." },
        { status: 409 }
      );
    }

    await env.DB.prepare(`
      INSERT INTO presensi (full_name, school, is_present, created_at)
      VALUES (?, ?, 0, datetime('now', '+7 hours'))
    `).bind(fullName, school).run();

    return Response.json({
      success: true,
      message: `Berhasil! ${fullName} telah terdaftar dalam DPT.`,
    });
  } catch (err) {
    return Response.json(
      { success: false, message: "Terjadi kesalahan saat memproses presensi." },
      { status: 500 }
    );
  }
}
