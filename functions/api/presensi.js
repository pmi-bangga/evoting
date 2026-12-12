function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

function isAuthorized(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  const adminPass = env.ADMIN_PASSWORD || "pmr2026";
  return token && token === adminPass;
}

function normalizePhone(raw) {
  let digits = String(raw || "").replace(/[^0-9]/g, "");
  if (digits.startsWith("62")) {
    digits = "0" + digits.slice(2);
  }
  return digits;
}

async function ensureTables(env) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS schools (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      school TEXT NOT NULL,
      gender TEXT NOT NULL,
      birth_place TEXT NOT NULL,
      birth_date TEXT NOT NULL,
      address TEXT NOT NULL,
      phone TEXT NOT NULL,
      has_token INTEGER DEFAULT 0,
      is_present INTEGER DEFAULT 0,
      attended_at TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  try {
    await env.DB.prepare("ALTER TABLE attendance ADD COLUMN has_token INTEGER DEFAULT 0").run();
  } catch (e) {}

  try {
    await env.DB.prepare("ALTER TABLE attendance ADD COLUMN is_present INTEGER DEFAULT 0").run();
  } catch (e) {}

  try {
    await env.DB.prepare("ALTER TABLE attendance ADD COLUMN attended_at TEXT").run();
  } catch (e) {}
}

async function getCurrentStage(env) {
  const row = await env.DB.prepare(
    "SELECT value FROM settings WHERE key = 'presensi_stage'"
  ).first();
  if (row?.value === "kehadiran") return "kehadiran";
  if (row?.value === "voting_ulang") return "voting_ulang";
  return "dpt";
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);

  try {
    await ensureTables(env);

    // 1. Daftar Sekolah untuk Autocomplete
    if (url.searchParams.get("schools") === "1") {
      const { results } = await env.DB.prepare(
        "SELECT id, name FROM schools ORDER BY name ASC"
      ).all();
      return jsonResponse({ success: true, schools: results || [] });
    }

    // 2. Data Publik untuk Halaman Presensi
    if (url.searchParams.get("public") === "1") {
      const stage = await getCurrentStage(env);
      const { results } = await env.DB.prepare(`
        SELECT id, full_name, school, gender, birth_place, birth_date, COALESCE(is_present, 0) AS is_present
        FROM attendance
        ORDER BY school ASC, full_name ASC
      `).all();

      const rows = results || [];
      const totalPresent = rows.filter((r) => Number(r.is_present) === 1).length;

      return jsonResponse({
        success: true,
        stage,
        total_dpt: rows.length,
        total_present: totalPresent,
        dpt: rows
      });
    }

    // 3. Data Live untuk Layar Proyektor (/results)
    if (url.searchParams.get("live") === "1") {
      const stage = await getCurrentStage(env);

      const { results: allDpt } = await env.DB.prepare(`
        SELECT id, full_name, school, gender, COALESCE(is_present, 0) AS is_present, created_at
        FROM attendance
        ORDER BY id DESC
      `).all();

      const { results: presentList } = await env.DB.prepare(`
        SELECT id, full_name, school, gender, COALESCE(is_present, 0) AS is_present, attended_at, created_at
        FROM attendance
        WHERE COALESCE(is_present, 0) = 1
        ORDER BY attended_at DESC, id DESC
      `).all();

      const dptRows = allDpt || [];
      const presentRows = presentList || [];

      return jsonResponse({
        success: true,
        stage,
        total_dpt: dptRows.length,
        total_present: presentRows.length,
        latest_dpt: dptRows,
        attendees: presentRows
      });
    }

    // 4. Data Lengkap Khusus Admin
    if (!isAuthorized(request, env)) {
      return jsonResponse({ success: false, message: "Unauthorized" }, 401);
    }

    const stage = await getCurrentStage(env);
    const q = (url.searchParams.get("q") || "").trim();
    let query = "SELECT * FROM attendance ORDER BY id DESC";
    let params = [];

    if (q) {
      query = `
        SELECT * FROM attendance
        WHERE full_name LIKE ? OR school LIKE ? OR phone LIKE ?
        ORDER BY id DESC
      `;
      const like = `%${q}%`;
      params = [like, like, like];
    }

    const stmt = params.length ? env.DB.prepare(query).bind(...params) : env.DB.prepare(query);
    const { results: attendees } = await stmt.all();
    const { results: schoolRows } = await env.DB.prepare(
      "SELECT COUNT(*) as total FROM schools"
    ).all();

    const rows = attendees || [];
    const totalPresent = rows.filter((r) => Number(r.is_present) === 1).length;

    return jsonResponse({
      success: true,
      stage,
      total_dpt: rows.length,
      total_present: totalPresent,
      attendees: rows,
      school_count: schoolRows?.[0]?.total || 0
    });
  } catch (err) {
    return jsonResponse({ success: false, message: err.message }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    await ensureTables(env);

    // ==================== AKSI KHUSUS ADMIN ====================
    if (body.action === "set_stage") {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }

      const allowedStages = ["dpt", "kehadiran", "voting_ulang"];
      const nextStage = allowedStages.includes(body.stage) ? body.stage : "dpt";

      if (nextStage === "kehadiran") {
        let hasOfficialVotes = false;
        let hasDemoLeftover = false;

        try {
          const officialUsed = await env.DB.prepare(
            "SELECT COUNT(*) AS cnt FROM tokens WHERE UPPER(token) NOT LIKE 'DEMO%' AND is_used = 1"
          ).first();
          hasOfficialVotes = Number(officialUsed?.cnt || 0) > 0;

          const demoCount = await env.DB.prepare(
            "SELECT COUNT(*) AS cnt FROM tokens WHERE UPPER(token) LIKE 'DEMO%'"
          ).first();
          const voteCount = await env.DB.prepare(
            "SELECT COUNT(*) AS cnt FROM votes"
          ).first();

          hasDemoLeftover =
            !hasOfficialVotes &&
            (Number(demoCount?.cnt || 0) > 0 || Number(voteCount?.cnt || 0) > 0);
        } catch (e) {}

        if (hasDemoLeftover) {
          await env.DB.batch([
            env.DB.prepare(`
              INSERT INTO settings (key, value) VALUES ('presensi_stage', 'kehadiran')
              ON CONFLICT(key) DO UPDATE SET value = excluded.value
            `),
            env.DB.prepare(`
              INSERT INTO settings (key, value) VALUES ('voting_open', '0')
              ON CONFLICT(key) DO UPDATE SET value = excluded.value
            `),
            env.DB.prepare(`
              INSERT INTO settings (key, value) VALUES ('is_open', '0')
              ON CONFLICT(key) DO UPDATE SET value = excluded.value
            `),
            env.DB.prepare("DELETE FROM votes"),
            env.DB.prepare("DELETE FROM tokens WHERE UPPER(token) LIKE 'DEMO%'"),
            env.DB.prepare("UPDATE tokens SET is_used = 0"),
            env.DB.prepare("UPDATE attendance SET is_present = 0, attended_at = NULL, has_token = 0")
          ]);

          return jsonResponse({
            success: true,
            stage: "kehadiran",
            message: "Tahap 2 (Centang Kehadiran) aktif, data demo dibersihkan, dan sesi voting otomatis ditutup."
          });
        }
      }

      await env.DB.prepare(`
        INSERT INTO settings (key, value) VALUES ('presensi_stage', ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `).bind(nextStage).run();

      const stageMessages = {
        dpt: "Mode diubah ke Tahap 1: Pendataan DPT.",
        kehadiran: "Mode diubah ke Tahap 2: Centang Kehadiran dari Daftar DPT.",
        voting_ulang: "Mode diubah ke Tahap 3: E-Voting Ulang (QR Code langsung ke Bilik Suara)."
      };

      return jsonResponse({
        success: true,
        stage: nextStage,
        message: stageMessages[nextStage]
      });
    }

    if (body.action === "reset_demo") {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }

      await env.DB.batch([
        env.DB.prepare("DELETE FROM votes"),
        env.DB.prepare("DELETE FROM tokens WHERE UPPER(token) LIKE 'DEMO%'"),
        env.DB.prepare("UPDATE tokens SET is_used = 0"),
        env.DB.prepare("UPDATE attendance SET is_present = 0, attended_at = NULL, has_token = 0")
      ]);

      return jsonResponse({
        success: true,
        message: "Suara simulasi & token DEMO berhasil dihapus. Data DPT tetap tersimpan!"
      });
    }

    if (body.action === "reset_votes_keep_tokens") {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }

      await env.DB.batch([
        env.DB.prepare("DELETE FROM votes"),
        env.DB.prepare("UPDATE tokens SET is_used = 0"),
        env.DB.prepare(`
          INSERT INTO settings (key, value) VALUES ('presensi_stage', 'voting_ulang')
          ON CONFLICT(key) DO UPDATE SET value = excluded.value
        `),
        env.DB.prepare(`
          INSERT INTO settings (key, value) VALUES ('voting_open', '0')
          ON CONFLICT(key) DO UPDATE SET value = excluded.value
        `),
        env.DB.prepare(`
          INSERT INTO settings (key, value) VALUES ('is_open', '0')
          ON CONFLICT(key) DO UPDATE SET value = excluded.value
        `)
      ]);

      return jsonResponse({
        success: true,
        stage: "voting_ulang",
        message: "Suara direset & Tahap 3 (E-Voting Ulang) aktif! Token lama kembali berlaku dan QR Code langsung ke Bilik Suara."
      });
    }

    if (body.action === "toggle_present_mark") {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }

      const attendeeId = Number(body.id);
      const nextState = body.is_present ? 1 : 0;

      if (nextState === 1) {
        await env.DB.prepare(
          "UPDATE attendance SET is_present = 1, attended_at = datetime('now', '+7 hours') WHERE id = ?"
        ).bind(attendeeId).run();
      } else {
        await env.DB.prepare(
          "UPDATE attendance SET is_present = 0, attended_at = NULL WHERE id = ?"
        ).bind(attendeeId).run();
      }

      return jsonResponse({
        success: true,
        message: nextState ? "Peserta ditandai hadir." : "Status hadir dibatalkan."
      });
    }

    if (body.action === "toggle_token_mark") {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }

      const attendeeId = Number(body.id);
      const nextState = body.has_token ? 1 : 0;

      await env.DB.prepare("UPDATE attendance SET has_token = ? WHERE id = ?")
        .bind(nextState, attendeeId)
        .run();

      return jsonResponse({
        success: true,
        message: nextState
          ? "Peserta ditandai sudah menerima token."
          : "Tanda pengambilan token dibatalkan."
      });
    }

    if (body.action === "upload_schools") {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }

      const rawList = Array.isArray(body.schools) ? body.schools : [];
      const cleaned = [
        ...new Set(
          rawList
            .map((s) => String(s || "").trim())
            .filter((s) => s.length >= 3)
        )
      ];

      if (!cleaned.length) {
        return jsonResponse({
          success: false,
          message: "Tidak ada nama sekolah valid di dalam file CSV."
        }, 400);
      }

      if (body.replace) {
        await env.DB.prepare("DELETE FROM schools").run();
      }

      const stmts = cleaned.map((name) =>
        env.DB.prepare("INSERT OR IGNORE INTO schools (name) VALUES (?)").bind(name)
      );
      await env.DB.batch(stmts);

      return jsonResponse({
        success: true,
        message: `Berhasil menyimpan ${cleaned.length} data sekolah ke sistem.`
      });
    }

    if (body.action === "delete_attendance") {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }
      await env.DB.prepare("DELETE FROM attendance WHERE id = ?").bind(Number(body.id)).run();
      return jsonResponse({ success: true, message: "Data peserta dihapus." });
    }

    if (body.action === "reset_attendance") {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }
      await env.DB.prepare("DELETE FROM attendance").run();
      return jsonResponse({ success: true, message: "Seluruh data DPT & presensi berhasil dikosongkan." });
    }

    // ==================== TAHAP 2: PESERTA CENTANG KEHADIRAN DARI DPT ====================
    if (body.action === "checkin") {
      const attendeeId = Number(body.id);
      if (!attendeeId) {
        return jsonResponse({
          success: false,
          message: "Silakan pilih nama Anda dari daftar DPT terlebih dahulu."
        }, 400);
      }

      const person = await env.DB.prepare(
        "SELECT id, full_name, school, gender, birth_place, birth_date, COALESCE(is_present, 0) AS is_present FROM attendance WHERE id = ?"
      ).bind(attendeeId).first();

      if (!person) {
        return jsonResponse({
          success: false,
          message: "Data peserta tidak ditemukan dalam DPT."
        }, 404);
      }

      if (Number(person.is_present) !== 1) {
        await env.DB.prepare(`
          UPDATE attendance
          SET is_present = 1, attended_at = datetime('now', '+7 hours')
          WHERE id = ?
        `).bind(attendeeId).run();
      }

      return jsonResponse({
        success: true,
        message: "Kehadiran berhasil dikonfirmasi! Silakan tunjukkan bukti ini ke meja panitia untuk pengambilan token.",
        data: {
          full_name: person.full_name,
          school: person.school,
          gender: person.gender,
          birth_place: person.birth_place,
          birth_date: person.birth_date
        }
      });
    }

    // ==================== TAHAP 1: PENDAFTARAN BIODATA DPT ====================
    const fullName = String(body.full_name || "").replace(/\s+/g, " ").trim();
    const school = String(body.school || "").replace(/\s+/g, " ").trim();
    const gender = String(body.gender || "").trim();
    const birthPlace = String(body.birth_place || "").trim();
    const birthDate = String(body.birth_date || "").trim();
    const address = String(body.address || "").trim();
    const phone = normalizePhone(body.phone);

    if (!fullName || !school || !gender || !birthPlace || !birthDate || !address || !phone) {
      return jsonResponse({
        success: false,
        message: "Semua kolom wajib diisi lengkap sebelum mengirim data DPT."
      }, 400);
    }

    if (!["Laki-laki", "Perempuan"].includes(gender)) {
      return jsonResponse({
        success: false,
        message: "Pilih jenis kelamin Laki-laki atau Perempuan."
      }, 400);
    }

    if (phone.length < 9 || phone.length > 15) {
      return jsonResponse({
        success: false,
        message: "Nomor handphone tidak valid (9–15 digit angka)."
      }, 400);
    }

    const dupPhone = await env.DB.prepare(
      "SELECT full_name, school FROM attendance WHERE phone = ?"
    )
      .bind(phone)
      .first();

    if (dupPhone) {
      return jsonResponse({
        success: false,
        message: `Pendaftaran ditolak: Nomor HP ${phone} sudah terdaftar atas nama ${dupPhone.full_name} (${dupPhone.school}).`
      }, 409);
    }

    const dupIdentity = await env.DB.prepare(
      "SELECT id FROM attendance WHERE LOWER(TRIM(full_name)) = LOWER(?) AND LOWER(TRIM(school)) = LOWER(?) AND birth_date = ?"
    )
      .bind(fullName, school, birthDate)
      .first();

    if (dupIdentity) {
      return jsonResponse({
        success: false,
        message: `Pendaftaran ditolak: Peserta atas nama ${fullName} dari ${school} sudah terdaftar dalam DPT.`
      }, 409);
    }

    const dupNameSchool = await env.DB.prepare(
      "SELECT id FROM attendance WHERE LOWER(TRIM(full_name)) = LOWER(?) AND LOWER(TRIM(school)) = LOWER(?)"
    )
      .bind(fullName, school)
      .first();

    if (dupNameSchool) {
      return jsonResponse({
        success: false,
        message: `Pendaftaran ditolak: Nama "${fullName}" dari ${school} sudah terdaftar di DPT. Hubungi panitia jika ada dua peserta bernama persis sama.`
      }, 409);
    }

    await env.DB.prepare(`
      INSERT INTO attendance (full_name, school, gender, birth_place, birth_date, address, phone, has_token, is_present, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, datetime('now', '+7 hours'))
    `)
      .bind(fullName, school, gender, birthPlace, birthDate, address, phone)
      .run();

    return jsonResponse({
      success: true,
      message: "Berhasil terdaftar dalam Daftar Pemilih Tetap (DPT)!",
      data: { full_name: fullName, school, gender, birth_place: birthPlace, birth_date: birthDate }
    });
  } catch (err) {
    return jsonResponse({ success: false, message: "Terjadi kesalahan server: " + err.message }, 500);
  }
}
