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
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  try {
    await env.DB.prepare("ALTER TABLE attendance ADD COLUMN has_token INTEGER DEFAULT 0").run();
  } catch (e) {}
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);

  try {
    await ensureTables(env);

    if (url.searchParams.get("schools") === "1") {
      const { results } = await env.DB.prepare(
        "SELECT id, name FROM schools ORDER BY name ASC"
      ).all();
      return jsonResponse({ success: true, schools: results || [] });
    }

    if (url.searchParams.get("live") === "1") {
      const { results } = await env.DB.prepare(`
        SELECT id, full_name, school, gender, created_at
        FROM attendance
        ORDER BY id DESC
      `).all();

      return jsonResponse({
        success: true,
        total_present: (results || []).length,
        attendees: results || []
      });
    }

    if (!isAuthorized(request, env)) {
      return jsonResponse({ success: false, message: "Unauthorized" }, 401);
    }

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

    return jsonResponse({
      success: true,
      attendees: attendees || [],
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
    if (body.action === "add_school") {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }

      const rawName = String(body.name || "").replace(/\s+/g, " ").trim();
      if (rawName.length < 3) {
        return jsonResponse({
          success: false,
          message: "Nama sekolah minimal terdiri dari 3 karakter."
        }, 400);
      }

      const existing = await env.DB.prepare(
        "SELECT id, name FROM schools WHERE LOWER(TRIM(name)) = LOWER(?)"
      )
        .bind(rawName)
        .first();

      if (existing) {
        return jsonResponse({
          success: false,
          message: `Sekolah "${existing.name}" sudah terdaftar di sistem.`
        }, 409);
      }

      await env.DB.prepare("INSERT INTO schools (name) VALUES (?)")
        .bind(rawName)
        .run();

      return jsonResponse({
        success: true,
        message: `Sekolah "${rawName}" berhasil ditambahkan ke daftar.`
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
      return jsonResponse({ success: true, message: "Data presensi dihapus." });
    }

    if (body.action === "reset_attendance") {
      if (!isAuthorized(request, env)) {
        return jsonResponse({ success: false, message: "Unauthorized" }, 401);
      }
      await env.DB.prepare("DELETE FROM attendance").run();
      return jsonResponse({ success: true, message: "Seluruh data presensi berhasil dikosongkan." });
    }

    // ==================== SUBMIT PRESENSI PESERTA ====================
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
        message: "Semua kolom wajib diisi lengkap sebelum mengirim presensi."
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
        message: `Presensi ditolak: Nomor HP ${phone} sudah terdaftar atas nama ${dupPhone.full_name} (${dupPhone.school}).`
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
        message: `Presensi ditolak: Peserta atas nama ${fullName} dari ${school} sudah tercatat hadir sebelumnya.`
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
        message: `Presensi ditolak: Nama "${fullName}" dari ${school} sudah tercatat hadir. Hubungi panitia jika ada dua peserta bernama persis sama.`
      }, 409);
    }

    await env.DB.prepare(`
      INSERT INTO attendance (full_name, school, gender, birth_place, birth_date, address, phone, has_token, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, datetime('now', '+7 hours'))
    `)
      .bind(fullName, school, gender, birthPlace, birthDate, address, phone)
      .run();

    return jsonResponse({
      success: true,
      message: "Presensi berhasil dicatat! Silakan tunjukkan bukti ini ke meja panitia untuk pengambilan token.",
      data: { full_name: fullName, school, gender, birth_place: birthPlace, birth_date: birthDate }
    });
  } catch (err) {
    return jsonResponse({ success: false, message: "Terjadi kesalahan server: " + err.message }, 500);
  }
}
