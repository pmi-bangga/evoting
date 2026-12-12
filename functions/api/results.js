<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Live Count & Presensi - Youth Conference PMR 2026</title>
  <link rel="icon" type="image/x-icon" href="/img/favicon.ico" />
  <link rel="apple-touch-icon" href="/img/logo-pmi.png" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.browser.min.js"></script>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
  <script>
    tailwind.config = {
      theme: {
        extend: {
          fontFamily: { sans: ['"Plus Jakarta Sans"', 'sans-serif'] },
          colors: {
            pmi: { red: '#E30613', dark: '#B8000B', soft: '#FFF1F2', border: '#FECDD3' }
          }
        }
      }
    }
  </script>
  <style>
    @keyframes floatCrown {
      0%, 100% { transform: translateY(0px) rotate(-2deg); }
      50% { transform: translateY(-6px) rotate(2deg); }
    }
    .animate-crown {
      animation: floatCrown 2.4s ease-in-out infinite;
    }
    .champion-final-glow {
      box-shadow: 0 24px 55px -8px rgba(245, 158, 11, 0.6), 0 0 0 4px rgba(245, 158, 11, 0.85);
    }
  </style>
</head>
<body class="bg-[#F8F9FA] text-gray-900 min-h-screen font-sans antialiased">
  <div class="bg-pmi-red h-2 w-full"></div>

  <div class="max-w-6xl mx-auto p-3.5 sm:p-6 lg:p-8">
    <!-- Header Utama -->
    <div class="bg-white p-4 sm:p-5 lg:px-6 rounded-2xl border border-gray-200 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
      <div class="flex items-center gap-3 sm:gap-4 flex-1">
        <img
          src="/img/logo-pmi.png"
          onerror="this.style.display='none'"
          alt="Palang Merah Indonesia"
          class="h-10 sm:h-12 w-auto object-contain shrink-0"
        />
        <div class="flex-1 border-l border-gray-200 pl-3 sm:pl-4">
          <div class="flex flex-wrap items-center justify-between lg:justify-start gap-2">
            <span class="text-[10px] sm:text-xs font-extrabold text-pmi-red uppercase tracking-wider leading-tight">
              E-Voting • PMI Kab. Purbalingga
            </span>
            <span id="liveBadge" class="inline-flex items-center gap-1.5 bg-pmi-soft text-pmi-red border border-pmi-border text-[10px] sm:text-[11px] font-extrabold px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full uppercase tracking-wider shrink-0">
              <span class="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-pmi-red animate-ping"></span>
              <span>Live Voting</span>
            </span>
          </div>
          <h1 class="text-[13px] sm:text-lg lg:text-xl font-black text-gray-900 mt-1 leading-tight whitespace-normal">
            Youth Conference PMR 2026
          </h1>
          <p class="text-xs sm:text-sm font-bold text-gray-600 mt-0.5 leading-snug">
            PMI Kab. Purbalingga
          </p>
        </div>
      </div>

      <div class="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 shrink-0">
        <!-- Total Presensi Hadir -->
        <div class="flex-1 sm:flex-initial bg-emerald-50/70 px-3.5 sm:px-4 py-2.5 rounded-xl border border-emerald-200">
          <div class="flex items-baseline justify-between sm:justify-start gap-1.5">
            <span class="text-xs font-bold text-emerald-800">Presensi Hadir:</span>
            <span id="presensiTotalText" class="text-sm sm:text-base font-black text-emerald-950">0 Peserta</span>
          </div>
          <p class="text-[11px] font-semibold text-emerald-700 mt-0.5">Terdaftar di meja registrasi</p>
        </div>

        <!-- Token Terpakai / Total Token -->
        <div class="flex-1 sm:flex-initial bg-gray-50 px-3.5 sm:px-4 py-2.5 rounded-xl border border-gray-200">
          <div class="flex items-baseline justify-between sm:justify-start gap-1.5">
            <span class="text-xs font-bold text-gray-600">Suara Masuk:</span>
            <span id="turnoutText" class="text-sm sm:text-base font-black text-gray-900">0 / 0 Token</span>
          </div>
          <p id="turnoutPct" class="text-[11px] font-semibold text-gray-500 mt-0.5">(0.0% partisipasi)</p>
        </div>

        <button
          type="button"
          id="celebrateBtn"
          onclick="toggleChampionMode()"
          class="w-full sm:w-auto justify-center bg-white hover:bg-amber-50 text-gray-900 border-2 border-amber-400 font-extrabold text-xs sm:text-sm px-4 py-3 rounded-xl shadow-xs transition shrink-0 flex items-center gap-1.5"
          title="Klik saat hasil akhir ditetapkan untuk membuka perolehan suara & merayakan pemenang"
        >
          <span>🎉</span>
          <span id="celebrateBtnText">Umumkan Juara</span>
        </button>
      </div>
    </div>

    <!-- Spanduk Perayaan Juara -->
    <div id="championBanner" class="hidden mb-8 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 p-5 sm:p-6 rounded-2xl text-center shadow-lg border-2 border-amber-300">
      <p class="text-xs sm:text-sm font-black uppercase tracking-widest text-amber-950">🏆 HASIL AKHIR PEMILIHAN RESMI 🏆</p>
      <h2 id="championBannerTitle" class="text-xl sm:text-3xl font-black text-gray-950 mt-1">
        Selamat Kepada Peraih Suara Terbanyak!
      </h2>
    </div>

    <!-- Area Kandidat (Mode Rahasia saat Live / Podium Juara saat Diumumkan) -->
    <div id="podiumSection" class="mb-8 pt-2">
      <div id="podiumContainer" class="grid grid-cols-1 md:grid-cols-3 gap-5">
        <p class="text-gray-500 text-sm col-span-full text-center py-8">Memuat daftar kandidat...</p>
      </div>
    </div>

    <!-- Peringkat Lanjutan (#4 dst - Hanya tampil saat mode pengumuman) -->
    <div id="runnerUpSection" class="hidden space-y-3 mb-8">
      <div class="flex items-center justify-between px-1">
        <h3 class="text-xs font-extrabold uppercase tracking-wider text-gray-500">Peringkat Berikutnya</h3>
        <span class="text-xs text-gray-400">Diurutkan berdasarkan suara terbanyak</span>
      </div>
      <div id="runnerUpContainer" class="grid grid-cols-1 lg:grid-cols-2 gap-3.5"></div>
    </div>

    <!-- Daftar Peserta yang Sudah Presensi (Real-Time) -->
    <div class="bg-white rounded-2xl border border-gray-200 shadow-xs p-4 sm:p-6 mt-6">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-gray-100">
        <div class="flex items-center gap-2.5">
          <span class="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <h3 class="text-sm sm:text-base font-extrabold text-gray-900">
            Peserta Hadir (Presensi Live)
          </h3>
          <span id="livePresensiBadge" class="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold px-2.5 py-0.5 rounded-full">
            0 Hadir
          </span>
        </div>
        <span class="text-xs text-gray-400">Diperbarui otomatis setiap 3 detik</span>
      </div>

      <div id="liveAttendeeList" class="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-96 overflow-y-auto pr-1">
        <p class="text-xs text-gray-400 col-span-full text-center py-4">Memuat daftar peserta hadir...</p>
      </div>
    </div>

    <p id="footerStatusText" class="text-xs text-gray-400 mt-8 text-center font-medium">
      Presensi & suara masuk diperbarui otomatis setiap 3 detik • Perolehan suara dibuka saat pengumuman resmi
    </p>
  </div>

  <script>
    let isChampionMode = false;
    let lastTopCandidateName = "";
    let candidatePhotoCache = {};

    function escapeHtml(str) {
      return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    function getFallbackAvatar(name, number) {
      const label = encodeURIComponent(name || `No ${number}`);
      return `https://ui-avatars.com/api/?name=${label}&background=FFF1F2&color=E30613&bold=true&size=256`;
    }

    function resolveCandidatePhoto(c) {
      const directUrl = c.photo_url || c.photo || c.image_url;
      if (directUrl && String(directUrl).trim() !== "") {
        return String(directUrl).trim();
      }
      const cached = candidatePhotoCache[c.id] || candidatePhotoCache[`num_${c.number}`];
      if (cached && String(cached).trim() !== "") {
        return String(cached).trim();
      }
      return getFallbackAvatar(c.name, c.number);
    }

    async function loadCandidatePhotos() {
      try {
        const res = await fetch("/api/candidates");
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          json.data.forEach((item) => {
            if (item.photo_url) {
              candidatePhotoCache[item.id] = item.photo_url;
              candidatePhotoCache[`num_${item.number}`] = item.photo_url;
            }
          });
        }
      } catch (e) {
        console.warn("Gagal memuat cache foto kandidat:", e);
      }
    }

    function launchConfetti() {
      if (typeof confetti !== "function") return;
      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.6 },
        colors: ["#E30613", "#F59E0B", "#FACC15", "#10B981", "#FFFFFF"]
      });
      setTimeout(() => {
        confetti({
          particleCount: 70,
          angle: 60,
          spread: 60,
          origin: { x: 0, y: 0.65 }
        });
        confetti({
          particleCount: 70,
          angle: 120,
          spread: 60,
          origin: { x: 1, y: 0.65 }
        });
      }, 300);
    }

    function toggleChampionMode() {
      if (!isChampionMode) {
        const ok = confirm("Buka perolehan suara akhir dan umumkan juara sekarang?");
        if (!ok) return;
      }

      isChampionMode = !isChampionMode;
      const banner = document.getElementById("championBanner");
      const btnText = document.getElementById("celebrateBtnText");
      const liveBadge = document.getElementById("liveBadge");
      const footerText = document.getElementById("footerStatusText");

      if (isChampionMode) {
        banner.classList.remove("hidden");
        if (lastTopCandidateName) {
          document.getElementById("championBannerTitle").textContent =
            `Selamat Kepada ${lastTopCandidateName}!`;
        }
        btnText.textContent = "Sembunyikan Hasil";
        liveBadge.innerHTML = `<span>🏆</span><span>Hasil Final</span>`;
        footerText.textContent = "Hasil Resmi Pemilihan • Youth Conference PMR 2026 PMI Kab. Purbalingga";
        launchConfetti();
      } else {
        banner.classList.add("hidden");
        btnText.textContent = "Umumkan Juara";
        liveBadge.innerHTML = `<span class="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-pmi-red animate-ping"></span><span>Live Voting</span>`;
        footerText.textContent = "Presensi & suara masuk diperbarui otomatis setiap 3 detik • Perolehan suara dibuka saat pengumuman resmi";
      }
      fetchAllLiveData();
    }

    function getGoldCrownSvg(sizeClass) {
      return `
        <svg viewBox="0 0 64 48" class="${sizeClass} mx-auto drop-shadow-md animate-crown" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M6 38L3 13L19 24L32 7L45 24L61 13L58 38H6Z" fill="url(#crownGrad)" stroke="#B45309" stroke-width="2.5" stroke-linejoin="round"/>
          <rect x="6" y="38" width="52" height="6" rx="3" fill="#D97706" stroke="#92400E" stroke-width="2"/>
          <circle cx="3" cy="11" r="3.5" fill="#FDE047" stroke="#B45309" stroke-width="1.8"/>
          <circle cx="32" cy="5" r="4.2" fill="#FDE047" stroke="#B45309" stroke-width="1.8"/>
          <circle cx="61" cy="11" r="3.5" fill="#FDE047" stroke="#B45309" stroke-width="1.8"/>
          <circle cx="20" cy="30" r="2.5" fill="#E30613"/>
          <circle cx="32" cy="28" r="3" fill="#E30613"/>
          <circle cx="44" cy="30" r="2.5" fill="#E30613"/>
          <defs>
            <linearGradient id="crownGrad" x1="32" y1="7" x2="32" y2="38" gradientUnits="userSpaceOnUse">
              <stop stop-color="#FEF08A"/>
              <stop offset="0.5" stop-color="#FACC15"/>
              <stop offset="1" stop-color="#F59E0B"/>
            </linearGradient>
          </defs>
        </svg>
      `;
    }

    function renderBlindCandidateCard(c) {
      const photoUrl = resolveCandidatePhoto(c);
      const fallbackUrl = getFallbackAvatar(c.name, c.number);

      return `
        <div class="bg-white rounded-2xl border-2 border-gray-200 p-6 shadow-xs flex flex-col justify-between text-center transition-all duration-300 hover:border-red-200">
          <div class="flex flex-col items-center">
            <span class="inline-flex items-center gap-1.5 bg-pmi-soft text-pmi-red border border-pmi-border text-xs font-extrabold px-3.5 py-1 rounded-full uppercase tracking-wider mb-4">
              Kandidat No. Urut ${c.number}
            </span>

            <div class="relative inline-block">
              <img
                src="${escapeHtml(photoUrl)}"
                onerror="this.onerror=null;this.src='${escapeHtml(fallbackUrl)}'"
                alt="${escapeHtml(c.name)}"
                class="w-28 h-28 sm:w-32 sm:h-32 rounded-full object-cover mx-auto bg-white ring-4 ring-gray-100 shadow-xs"
              />
              <span class="absolute -bottom-1 -right-1 bg-gray-900 text-white text-xs font-black px-2.5 py-0.5 rounded-full border-2 border-white">
                #${c.number}
              </span>
            </div>

            <h2 class="text-lg sm:text-xl font-black uppercase text-gray-900 mt-4 leading-snug">
              ${escapeHtml(c.name)}
            </h2>
            <p class="text-xs sm:text-sm font-semibold text-gray-500 mt-1">
              ${escapeHtml(c.school)}
            </p>
          </div>

          <div class="mt-5 pt-4 border-t border-gray-100">
            <div class="inline-flex items-center justify-center gap-1.5 bg-gray-100 text-gray-600 text-xs font-bold px-3.5 py-2 rounded-xl w-full">
              <span>🔒</span>
              <span>Perolehan Suara Dirahasiakan</span>
            </div>
          </div>
        </div>
      `;
    }

    function renderPodiumCard(c, rank, totalVotes, totalTopCount) {
      const pct = totalVotes > 0 ? ((c.total_votes / totalVotes) * 100).toFixed(1) : "0.0";
      const hasVotes = c.total_votes > 0;
      const photoUrl = resolveCandidatePhoto(c);
      const fallbackUrl = getFallbackAvatar(c.name, c.number);

      let colSpanClass = "";
      if (totalTopCount >= 3) {
        colSpanClass =
          rank === 1
            ? "md:col-span-6 md:order-2"
            : rank === 2
              ? "md:col-span-3 md:order-1"
              : "md:col-span-3 md:order-3";
      } else if (totalTopCount === 2) {
        colSpanClass = rank === 1 ? "md:col-span-7 md:order-1" : "md:col-span-5 md:order-2";
      } else {
        colSpanClass = "md:col-span-12";
      }

      if (rank === 1) {
        const cardGlow = hasVotes
          ? "champion-final-glow border-amber-500 bg-gradient-to-b from-amber-100/80 via-amber-50/40 to-white"
          : "border-gray-200 bg-white";

        const crownSvg = hasVotes
          ? `<div class="-mb-2.5 relative z-10">${getGoldCrownSvg("w-14 h-11 sm:w-16 sm:h-12")}</div>`
          : "";

        return `
          <div class="${colSpanClass} ${cardGlow} rounded-3xl border-2 p-6 sm:p-8 flex flex-col justify-between text-center transition-all duration-300 relative">
            <div class="flex flex-col items-center">
              <div class="inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-gray-950 text-xs sm:text-sm font-black px-4 py-1.5 rounded-full uppercase tracking-wider shadow-xs mb-3">
                <span>👑</span>
                <span>JUARA 1 • TERPILIH</span>
              </div>

              ${crownSvg}

              <div class="relative inline-block">
                <img
                  src="${escapeHtml(photoUrl)}"
                  onerror="this.onerror=null;this.src='${escapeHtml(fallbackUrl)}'"
                  alt="${escapeHtml(c.name)}"
                  class="w-32 h-32 sm:w-40 sm:h-40 ring-[5px] ring-amber-400 shadow-lg rounded-full object-cover mx-auto bg-white"
                />
                <span class="absolute -bottom-1 right-0 bg-gray-900 text-white text-xs sm:text-sm font-black px-3 py-1 rounded-full border-2 border-white shadow-xs">
                  No. ${c.number}
                </span>
              </div>

              <h2 class="text-2xl sm:text-3xl font-black uppercase text-gray-900 mt-4 leading-tight tracking-tight">
                ${escapeHtml(c.name)}
              </h2>
              <p class="text-xs sm:text-sm font-bold text-gray-600 mt-1">
                ${escapeHtml(c.school)}
              </p>
            </div>

            <div class="mt-5 pt-4 border-t border-amber-200/70">
              <div class="flex items-baseline justify-center gap-2 mb-3">
                <span class="text-4xl sm:text-5xl font-black text-gray-900">${c.total_votes}</span>
                <span class="text-xs sm:text-sm font-bold text-gray-600">suara</span>
                <span class="text-base sm:text-lg font-black text-amber-600">(${pct}%)</span>
              </div>
              <div class="w-full bg-amber-100/70 rounded-full h-4 overflow-hidden border border-amber-200 p-0.5">
                <div
                  class="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 h-full rounded-full transition-all duration-700"
                  style="width: ${pct}%"
                ></div>
              </div>
            </div>
          </div>
        `;
      }

      const subConfig = rank === 2
        ? {
            badgeBg: "bg-slate-200 text-slate-800",
            cardBorder: "border-slate-300 bg-gradient-to-b from-slate-50/80 via-white to-white",
            medal: "🥈",
            label: "PERINGKAT #2",
            avatarSize: "w-20 h-20 sm:w-24 sm:h-24 ring-4 ring-slate-300",
            barColor: "bg-slate-500",
            pctTextColor: "text-slate-700"
          }
        : {
            badgeBg: "bg-orange-100 text-orange-900 border border-orange-200",
            cardBorder: "border-orange-200 bg-gradient-to-b from-orange-50/60 via-white to-white",
            medal: "🥉",
            label: "PERINGKAT #3",
            avatarSize: "w-20 h-20 sm:w-24 sm:h-24 ring-4 ring-orange-200",
            barColor: "bg-orange-500",
            pctTextColor: "text-orange-700"
          };

      return `
        <div class="${colSpanClass} ${subConfig.cardBorder} rounded-2xl border-2 p-5 shadow-xs flex flex-col justify-between text-center transition-all duration-300">
          <div class="flex flex-col items-center">
            <div class="inline-flex items-center gap-1.5 ${subConfig.badgeBg} text-[11px] font-black px-3 py-1 rounded-full uppercase tracking-wider mb-3.5">
              <span>${subConfig.medal}</span>
              <span>${subConfig.label}</span>
            </div>

            <div class="relative inline-block">
              <img
                src="${escapeHtml(photoUrl)}"
                onerror="this.onerror=null;this.src='${escapeHtml(fallbackUrl)}'"
                alt="${escapeHtml(c.name)}"
                class="${subConfig.avatarSize} rounded-full object-cover mx-auto bg-white"
              />
              <span class="absolute -bottom-1 -right-1 bg-gray-900 text-white text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border-2 border-white">
                No. ${c.number}
              </span>
            </div>

            <h2 class="text-base sm:text-lg font-black uppercase text-gray-900 mt-3.5 leading-snug">
              ${escapeHtml(c.name)}
            </h2>
            <p class="text-xs font-semibold text-gray-500 mt-0.5">
              ${escapeHtml(c.school)}
            </p>
          </div>

          <div class="mt-4 pt-3.5 border-t border-gray-100">
            <div class="flex items-baseline justify-center gap-1.5 mb-2">
              <span class="text-2xl sm:text-3xl font-black text-gray-900">${c.total_votes}</span>
              <span class="text-xs font-bold text-gray-600">suara</span>
              <span class="text-xs sm:text-sm font-extrabold ${subConfig.pctTextColor}">(${pct}%)</span>
            </div>
            <div class="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden border border-gray-200 p-0.5">
              <div
                class="${subConfig.barColor} h-full rounded-full transition-all duration-700"
                style="width: ${pct}%"
              ></div>
            </div>
          </div>
        </div>
      `;
    }

    async function fetchLivePresensi() {
      try {
        const res = await fetch("/api/presensi?live=1");
        const json = await res.json();
        if (!json.success) return;

        const attendees = json.attendees || [];
        const totalPresent = Number(json.total_present ?? attendees.length);

        document.getElementById("presensiTotalText").textContent = `${totalPresent} Peserta`;
        document.getElementById("livePresensiBadge").textContent = `${totalPresent} Hadir`;

        const container = document.getElementById("liveAttendeeList");
        if (!attendees.length) {
          container.innerHTML = `<p class="text-xs text-gray-400 col-span-full text-center py-4">Belum ada peserta yang mengisi presensi.</p>`;
          return;
        }

        container.innerHTML = attendees
          .map((p, idx) => {
            const numberOrder = totalPresent - idx;
            return `
              <div class="flex items-center gap-2.5 bg-gray-50 hover:bg-emerald-50/40 border border-gray-200/80 rounded-xl px-3 py-2.5 transition">
                <span class="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[11px] inline-flex items-center justify-center shrink-0">
                  ${numberOrder}
                </span>
                <div class="min-w-0 flex-1">
                  <p class="text-xs sm:text-sm font-extrabold text-gray-900 truncate">${escapeHtml(p.full_name)}</p>
                  <p class="text-[11px] font-medium text-gray-500 truncate">${escapeHtml(p.school)}</p>
                </div>
                <span class="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                  ✓ Hadir
                </span>
              </div>
            `;
          })
          .join("");
      } catch (e) {
        console.warn("Gagal memuat presensi live:", e);
      }
    }

    async function fetchResults() {
      try {
        if (Object.keys(candidatePhotoCache).length === 0) {
          await loadCandidatePhotos();
        }

        const res = await fetch("/api/results");
        const json = await res.json();
        if (!json.success) return;

        const candidates = json.candidates || [];
        const stats = json.stats || {};

        const totalVotes = candidates.reduce((sum, c) => sum + Number(c.total_votes || 0), 0);
        const usedTokens = Number(stats.used_tokens ?? stats.used ?? totalVotes);
        const totalTokens = Number(stats.total_tokens ?? stats.total ?? usedTokens);
        const turnoutPct = totalTokens > 0
          ? ((usedTokens / totalTokens) * 100).toFixed(1)
          : "0.0";

        document.getElementById("turnoutText").textContent =
          `${usedTokens} / ${totalTokens} Token`;
        document.getElementById("turnoutPct").textContent =
          `(${turnoutPct}% partisipasi)`;

        const podiumContainer = document.getElementById("podiumContainer");
        const runnerUpSection = document.getElementById("runnerUpSection");
        const runnerUpContainer = document.getElementById("runnerUpContainer");

        if (candidates.length === 0) {
          podiumContainer.innerHTML = `<p class="text-gray-500 text-sm col-span-full bg-white p-6 rounded-2xl border text-center">Belum ada kandidat terdaftar.</p>`;
          runnerUpSection.classList.add("hidden");
          return;
        }

        if (!isChampionMode) {
          runnerUpSection.classList.add("hidden");
          const byNumber = [...candidates].sort((a, b) => Number(a.number) - Number(b.number));

          if (byNumber.length === 1) {
            podiumContainer.className = "max-w-md mx-auto";
          } else if (byNumber.length === 2) {
            podiumContainer.className = "grid grid-cols-1 md:grid-cols-2 gap-5 max-w-3xl mx-auto";
          } else {
            podiumContainer.className = "grid grid-cols-1 md:grid-cols-3 gap-5";
          }

          podiumContainer.innerHTML = byNumber
            .map((c) => renderBlindCandidateCard(c))
            .join("");
          return;
        }

        const ranked = [...candidates].sort((a, b) => {
          if (Number(b.total_votes) !== Number(a.total_votes)) {
            return Number(b.total_votes) - Number(a.total_votes);
          }
          return Number(a.number) - Number(b.number);
        });

        lastTopCandidateName = ranked[0]?.name || "";
        if (lastTopCandidateName) {
          document.getElementById("championBannerTitle").textContent =
            `Selamat Kepada ${lastTopCandidateName}!`;
        }

        const topThree = ranked.slice(0, 3);
        const others = ranked.slice(3);

        if (topThree.length === 1) {
          podiumContainer.className = "max-w-xl mx-auto";
        } else {
          podiumContainer.className = "grid grid-cols-1 md:grid-cols-12 gap-5 items-end";
        }

        podiumContainer.innerHTML = topThree
          .map((c, idx) => renderPodiumCard(c, idx + 1, totalVotes, topThree.length))
          .join("");

        if (others.length > 0) {
          runnerUpSection.classList.remove("hidden");
          runnerUpContainer.innerHTML = others
            .map((c, idx) => {
              const rank = idx + 4;
              const pct = totalVotes > 0 ? ((Number(c.total_votes) / totalVotes) * 100).toFixed(1) : "0.0";
              const photoUrl = resolveCandidatePhoto(c);
              const fallbackUrl = getFallbackAvatar(c.name, c.number);

              return `
              <div class="bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
                <div class="flex items-center justify-between gap-3 mb-2.5">
                  <div class="flex items-center gap-3 min-w-0">
                    <span class="w-7 h-7 rounded-full bg-gray-100 text-gray-700 font-extrabold text-xs inline-flex items-center justify-center shrink-0">
                      #${rank}
                    </span>
                    <img
                      src="${escapeHtml(photoUrl)}"
                      onerror="this.onerror=null;this.src='${escapeHtml(fallbackUrl)}'"
                      alt="${escapeHtml(c.name)}"
                      class="w-11 h-11 rounded-full object-cover border border-gray-200 shrink-0"
                    />
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5">
                        <span class="text-[10px] font-extrabold text-pmi-red bg-pmi-soft px-2 py-0.5 rounded-full">No. ${c.number}</span>
                        <h4 class="font-extrabold text-sm text-gray-900 truncate">${escapeHtml(c.name)}</h4>
                      </div>
                      <p class="text-xs text-gray-500 truncate">${escapeHtml(c.school)}</p>
                    </div>
                  </div>
                  <div class="text-right shrink-0">
                    <span class="text-lg font-extrabold text-gray-900">${c.total_votes}</span>
                    <span class="text-xs font-bold text-pmi-red ml-0.5">(${pct}%)</span>
                  </div>
                </div>
                <div class="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                  <div class="bg-pmi-red h-full rounded-full transition-all duration-500" style="width: ${pct}%"></div>
                </div>
              </div>
            `;
            })
            .join("");
        } else {
          runnerUpSection.classList.add("hidden");
        }
      } catch (e) {
        console.error("Gagal refresh hasil:", e);
      }
    }

    function fetchAllLiveData() {
      fetchResults();
      fetchLivePresensi();
    }

    fetchAllLiveData();
    setInterval(fetchAllLiveData, 3000);
  </script>
</body>
</html>
