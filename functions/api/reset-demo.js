export async function onRequestPost({ env }) {
  try {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM votes"),
      env.DB.prepare("DELETE FROM tokens WHERE UPPER(token) LIKE 'DEMO%'"),
      env.DB.prepare("UPDATE tokens SET is_used = 0"),
      env.DB.prepare("UPDATE presensi SET is_present = 0, attended_at = NULL"),
    ]);

    return Response.json({
      success: true,
      message: "Suara simulasi & token DEMO berhasil dihapus. Data DPT tetap tersimpan!",
    });
  } catch (err) {
    return Response.json(
      { success: false, message: "Gagal mereset data simulasi." },
      { status: 500 }
    );
  }
}
