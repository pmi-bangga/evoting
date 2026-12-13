function isAuthorized(request, env) {
  const authHeader = request.headers.get("Authorization") || "";
  const expected = `Bearer ${env.ADMIN_PASSWORD}`;
  return env.ADMIN_PASSWORD && authHeader === expected;
}

function createRandomToken(prefix = "PMR-", length = 6) {
  const charset = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += charset[bytes[i] % charset.length];
  }
  return prefix + code;
}

export async function onRequestGet({ request, env }) {
  if (!isAuthorized(request, env)) {
    return Response.json({ success: false, message: "Password admin salah." }, { status: 401 });
  }

  try {
    const setting = await env.DB.prepare(
      "SELECT value FROM settings WHERE key = 'voting_open'"
    ).first();

    const stats = await env.DB.prepare(`
      SELECT 
        COUNT(*) AS total,
        SUM(CASE WHEN is_used = 1 THEN 1 ELSE 0 END) AS used
      FROM tokens
    `).first();

    const candidatesQuery = await env.DB.prepare(
      "SELECT id, number, name, school, vision, photo_url FROM candidates ORDER BY number ASC"
    ).all();

    const url = new URL(request.url);
    const search = (url.searchParams.get("q") || "").trim().toUpperCase();
    const exportAll = url.searchParams.get("export") === "1";

    let tokensQuery;
    if (exportAll) {
      tokensQuery = await env.DB.prepare(
        "SELECT token, is_used, used_at FROM tokens ORDER BY rowid ASC"
      ).all();
    } else if (search) {
      tokensQuery = await env.DB.prepare(
        "SELECT token, is_used, used_at FROM tokens WHERE token LIKE ? LIMIT 100"
      ).bind(`%${search}%`).all();
    } else {
      tokensQuery = await env.DB.prepare(
        "SELECT token, is_used, used_at FROM tokens ORDER BY is_used DESC, used_at DESC LIMIT 100"
      ).all();
    }

    return Response.json({
      success: true,
      voting_open: setting?.value === "1",
      stats: {
        total: stats?.total || 0,
        used: stats?.used || 0,
      },
      candidates: candidatesQuery.results,
      tokens: tokensQuery.results,
    });
  } catch (err) {
    return Response.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function onRequestPost({ request, env }) {
  if (!isAuthorized(request, env)) {
    return Response.json({ success: false, message: "Password admin salah." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const action = body.action || "toggle_voting";

    if (action === "toggle_voting") {
      const newValue = body.voting_open ? "1" : "0";
      await env.DB.prepare(
        "INSERT INTO settings (key, value) VALUES ('voting_open', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      ).bind(newValue).run();

      return Response.json({
        success: true,
        message: newValue === "1" ? "Bilik suara DIBUKA." : "Bilik suara DITUTUP.",
      });
    }

    if (action === "add_candidate") {
      const number = Number(body.number);
      const name = (body.name || "").trim();
      const school = (body.school || "").trim();
      const vision = (body.vision || "").trim();
      const photoUrl = (body.photo_url || "").trim() || `https://placehold.co/300x300/E30613/ffffff?text=Calon+${number}`;

      if (!number || !name || !school || !vision) {
        return Response.json(
          { success: false, message: "Nomor urut, nama, asal sekolah, dan visi wajib diisi." },
          { status: 400 }
        );
      }

      const dupCheck = await env.DB.prepare(
        "SELECT id FROM candidates WHERE number = ?"
      ).bind(number).first();

      if (dupCheck) {
        return Response.json(
          { success: false, message: `Nomor urut ${number} sudah digunakan kandidat lain.` },
          { status: 409 }
        );
      }

      await env.DB.prepare(
        "INSERT INTO candidates (number, name, school, vision, photo_url) VALUES (?, ?, ?, ?, ?)"
      ).bind(number, name, school, vision, photoUrl).run();

      return Response.json({ success: true, message: `Kandidat No. ${number} (${name}) berhasil ditambahkan.` });
    }

    if (action === "edit_candidate") {
      const id = Number(body.id);
      const number = Number(body.number);
      const name = (body.name || "").trim();
      const school = (body.school || "").trim();
      const vision = (body.vision || "").trim();
      const photoUrl = (body.photo_url || "").trim() || `https://placehold.co/300x300/E30613/ffffff?text=Calon+${number}`;

      if (!id || !number || !name || !school || !vision) {
        return Response.json(
          { success: false, message: "ID, nomor urut, nama, asal sekolah, dan visi wajib diisi." },
          { status: 400 }
        );
      }

      const dupCheck = await env.DB.prepare(
        "SELECT id FROM candidates WHERE number = ? AND id != ?"
      ).bind(number, id).first();

      if (dupCheck) {
        return Response.json(
          { success: false, message: `Nomor urut ${number} sudah dipakai oleh kandidat lain.` },
          { status: 409 }
        );
      }

      await env.DB.prepare(
        "UPDATE candidates SET number = ?, name = ?, school = ?, vision = ?, photo_url = ? WHERE id = ?"
      ).bind(number, name, school, vision, photoUrl, id).run();

      return Response.json({ success: true, message: `Data kandidat No. ${number} (${name}) berhasil diperbarui.` });
    }

    if (action === "delete_candidate") {
      const id = Number(body.id);
      if (!id) {
        return Response.json({ success: false, message: "ID kandidat tidak valid." }, { status: 400 });
      }

      const voteCheck = await env.DB.prepare(
        "SELECT COUNT(*) AS count FROM votes WHERE candidate_id = ?"
      ).bind(id).first();

      if (voteCheck && voteCheck.count > 0) {
        return Response.json(
          { success: false, message: "Kandidat tidak bisa dihapus karena sudah memiliki suara masuk." },
          { status: 409 }
        );
      }

      await env.DB.prepare("DELETE FROM candidates WHERE id = ?").bind(id).run();
      return Response.json({ success: true, message: "Kandidat berhasil dihapus." });
    }

    if (action === "generate_tokens") {
      const count = Math.min(Math.max(Number(body.count) || 50, 1), 1000);
      const prefix = (body.prefix || "PMR-").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");

      const generated = new Set();
      while (generated.size < count) {
        generated.add(createRandomToken(prefix, 6));
      }

      const tokenArray = Array.from(generated);
      const CHUNK_SIZE = 100;

      for (let i = 0; i < tokenArray.length; i += CHUNK_SIZE) {
        const chunk = tokenArray.slice(i, i + CHUNK_SIZE);
        const statements = chunk.map((t) =>
          env.DB.prepare("INSERT OR IGNORE INTO tokens (token) VALUES (?)").bind(t)
        );
        await env.DB.batch(statements);
      }

      return Response.json({
        success: true,
        message: `Berhasil membuat ${tokenArray.length} token baru!`,
      });
    }

    if (action === "reset_data") {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM votes"),
        env.DB.prepare("DELETE FROM tokens"),
        env.DB.prepare("UPDATE settings SET value = '0' WHERE key = 'voting_open'"),
      ]);
      return Response.json({
        success: true,
        message: "Seluruh data suara dan token berhasil dikosongkan. Sesi voting otomatis ditutup.",
      });
    }

    return Response.json({ success: false, message: "Aksi tidak dikenali." }, { status: 400 });
  } catch (err) {
    return Response.json({ success: false, message: err.message }, { status: 500 });
  }
}
