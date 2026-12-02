const API_BASE = "https://toontoday-service.bintoonime.workers.dev/api/v1";
const mainEl = document.getElementById("mainContent");

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const api = async (path) => {
  const r = await fetch(`${API_BASE}${path}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
};

const Storage = {
  getLibrary() { try { return JSON.parse(localStorage.getItem("toontoday_lib") || "[]"); } catch { return []; } },
  saveToLibrary(title) {
    const list = Storage.getLibrary().filter((x) => x.id !== title.id);
    list.unshift(title);
    localStorage.setItem("toontoday_lib", JSON.stringify(list));
  },
};

function setTab(tab) {
  document.querySelectorAll(".nav-pill, .bottom-nav-item").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
}

function cardGrid(items) {
  return `<div class="grid">${items.map((t) => `
    <article class="card" data-title-id="${esc(t.id)}">
      <img src="${esc(t.coverUrl)}" alt="${esc(t.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.opacity='0.15'" />
      <div class="card-grad">
        <div>${t.status === "ongoing" ? `<span class="badge">Ongoing</span>` : ""}</div>
        <div>
          <h3 class="card-h3">${esc(t.title)}</h3>
          <div class="tag-row">
            <span class="tag-w">${esc((t.format || "manhwa").toUpperCase())}</span>
            ${t.latestChapter ? `<span class="tag-d">Ch. ${esc(t.latestChapter)}</span>` : ""}
          </div>
        </div>
      </div>
    </article>`).join("")}</div>`;
}

function bindCards(root) {
  root.querySelectorAll("[data-title-id]").forEach((el) => {
    el.addEventListener("click", () => { location.hash = `#title/${encodeURIComponent(el.dataset.titleId)}`; });
  });
}

async function renderHome() {
  setTab("home");
  mainEl.innerHTML = `<div class="loader">Loading ToonToday...</div>`;
  try {
    const d = await api("/discover");
    mainEl.innerHTML = `
      <h2 class="section-title">🔥 Trending Manhwa</h2>
      ${cardGrid(d.trendingManhwa || [])}
      <h2 class="section-title">🆕 Recently Updated</h2>
      ${cardGrid(d.recentlyUpdated || [])}
      <h2 class="section-title">📚 Popular Manga</h2>
      ${cardGrid(d.popularManga || [])}
    `;
    bindCards(mainEl);
  } catch (e) {
    mainEl.innerHTML = `<p style="color:#ff453a;">Failed to load: ${esc(e.message)}</p>`;
  }
}

async function renderBrowse(q = "") {
  setTab("browse");
  const headerInput = document.getElementById("headerSearchInput");
  if (headerInput) headerInput.value = q;
  mainEl.innerHTML = `
    <h2 class="section-title">${q ? `Results for "${esc(q)}"` : "Browse Catalog"}</h2>
    <div id="sRes"><div class="loader">Searching...</div></div>
  `;
  const resEl = document.getElementById("sRes");
  try {
    const data = await api(`/search?q=${encodeURIComponent(q)}&limit=20`);
    resEl.innerHTML = data.items?.length ? cardGrid(data.items) : `<p style="color:var(--muted);">No results.</p>`;
    bindCards(resEl);
  } catch (e) {
    resEl.innerHTML = `<p style="color:#ff453a;">Search failed: ${esc(e.message)}</p>`;
  }
}

function renderLibrary() {
  setTab("library");
  const lib = Storage.getLibrary();
  mainEl.innerHTML = `
    <h2 class="section-title">Library (${lib.length})</h2>
    ${lib.length ? cardGrid(lib) : `<p style="color:var(--muted);">No saved titles yet.</p>`}
  `;
  bindCards(mainEl);
}

async function renderTitle(id) {
  setTab("home");
  mainEl.innerHTML = `<div class="loader">Loading series...</div>`;
  try {
    const [detail, chaps] = await Promise.all([
      api(`/titles/${encodeURIComponent(id)}`),
      api(`/titles/${encodeURIComponent(id)}/chapters?order=desc`),
    ]);
    const allChapters = chaps.chapters || [];
    const firstCh = allChapters[allChapters.length - 1] || allChapters[0];
    const latestCh = allChapters[0];
    let sortDesc = true;
    let visibleCount = 20;
    const STEP = 20;
    const jumpOptions = allChapters
      .map((c) => `<option value="${esc(c.id)}">Ch. ${esc(c.chapter || "?")}${c.title ? ` — ${esc(c.title)}` : ""}</option>`)
      .join("");

    mainEl.innerHTML = `
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:18px;">
        <img src="${esc(detail.coverUrl)}" alt="" referrerpolicy="no-referrer" style="width:150px;border-radius:12px;object-fit:cover;" />
        <div style="flex:1;min-width:220px;">
          <h1 style="margin:0 0 8px;font-size:22px;">${esc(detail.title)}</h1>
          <p style="color:var(--muted);font-size:13px;margin:0 0 12px;">${esc((detail.genres || []).slice(0, 5).join(" • "))}</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            ${firstCh ? `<button type="button" class="btn-w" id="readFirstBtn">Read Ch. ${esc(firstCh.chapter || "1")}</button>` : ""}
            ${latestCh && latestCh.id !== firstCh?.id ? `<button type="button" class="btn-d" id="readLatestBtn">Latest Ch. ${esc(latestCh.chapter || "?")}</button>` : ""}
            <button type="button" class="btn-d" id="saveLibBtn">+ Save to Library</button>
          </div>
          <p style="color:#ccc;font-size:13px;line-height:1.5;">${esc(detail.description)}</p>
        </div>
      </div>
      <h2 class="section-title">Chapters (${allChapters.length})</h2>
      <div class="chap-toolbar">
        ${allChapters.length ? `<select id="chapJumpSelect" class="reader-select" style="flex:1;max-width:260px;padding:9px 14px;" aria-label="Jump to chapter"><option value="">Jump to chapter...</option>${jumpOptions}</select>` : ""}
        <button type="button" id="chapSortBtn" class="btn-d">Newest ↓</button>
      </div>
      <div id="chapList"></div>
      <div id="chapMoreWrap" style="text-align:center;margin-top:12px;"></div>
    `;

    const drawChapters = () => {
      const ordered = sortDesc ? allChapters : [...allChapters].reverse();
      const visible = ordered.slice(0, visibleCount);
      const listEl = document.getElementById("chapList");
      listEl.innerHTML = visible.length
        ? visible.map((c) => `
            <div class="chapter-item" data-ch-id="${esc(c.id)}">
              <span><strong>Chapter ${esc(c.chapter || "?")}</strong> ${c.title ? `— ${esc(c.title)}` : ""}</span>
              <span style="color:var(--muted);font-size:12px;">${esc(c.scanlationGroup || "")}</span>
            </div>`).join("")
        : `<p style="color:var(--muted);">No chapters available.</p>`;

      listEl.querySelectorAll("[data-ch-id]").forEach((el) => {
        el.addEventListener("click", () => { location.hash = `#read/${encodeURIComponent(el.dataset.chId)}`; });
      });

      const moreWrap = document.getElementById("chapMoreWrap");
      const remaining = ordered.length - visible.length;
      if (remaining > 0) {
        moreWrap.innerHTML = `<button type="button" id="chapShowMoreBtn" class="btn-d">Show More (${Math.min(STEP, remaining)} of ${remaining} left)</button>`;
        document.getElementById("chapShowMoreBtn")?.addEventListener("click", () => {
          visibleCount += STEP;
          drawChapters();
        });
      } else {
        moreWrap.innerHTML = "";
      }
    };

    drawChapters();
    document.getElementById("chapJumpSelect")?.addEventListener("change", (e) => {
      if (e.target.value) location.hash = `#read/${encodeURIComponent(e.target.value)}`;
    });
    document.getElementById("chapSortBtn")?.addEventListener("click", (e) => {
      sortDesc = !sortDesc;
      e.target.textContent = sortDesc ? "Newest ↓" : "Oldest ↑";
      visibleCount = STEP;
      drawChapters();
    });
    document.getElementById("readFirstBtn")?.addEventListener("click", () => {
      location.hash = `#read/${encodeURIComponent(firstCh.id)}`;
    });
    document.getElementById("readLatestBtn")?.addEventListener("click", () => {
      location.hash = `#read/${encodeURIComponent(latestCh.id)}`;
    });
    document.getElementById("saveLibBtn")?.addEventListener("click", () => {
      Storage.saveToLibrary(detail);
      document.getElementById("saveLibBtn").textContent = "✓ Saved";
    });
  } catch (e) {
    mainEl.innerHTML = `<p style="color:#ff453a;">Failed to load series: ${esc(e.message)}</p>`;
  }
}

async function renderReader(chapterId) {
  setTab("home");
  mainEl.innerHTML = `<div class="loader">Loading chapter pages...</div>`;
  try {
    const data = await api(`/chapters/${encodeURIComponent(chapterId)}/pages`);
    const chapsData = await api(`/titles/${encodeURIComponent(data.title.id)}/chapters?order=desc`).catch(() => ({ chapters: [] }));
    const chList = chapsData.chapters || [];
    const optionsHtml = chList.length
      ? chList.map((c) => `<option value="${esc(c.id)}" ${c.id === data.chapter.id ? "selected" : ""}>Ch. ${esc(c.chapter || "?")}</option>`).join("")
      : `<option value="${esc(data.chapter.id)}" selected>Ch. ${esc(data.chapter.chapter || "?")}</option>`;

    mainEl.innerHTML = `
      <div class="reader-pages" id="readerPages">
        ${(data.pages || []).length
          ? data.pages.map((p) => `<img src="${esc(p.url)}" alt="Page ${p.index + 1}" loading="lazy" referrerpolicy="no-referrer" onerror="this.dataset.err='1';this.alt='Failed to load page ${p.index + 1}';" />`).join("")
          : `<div class="loader" style="min-height:45vh;">No pages available for this chapter (it may be locked or early-access on the source). Try Prev/Next below.</div>`}
      </div>
      <div class="reader-end-bar">
        <button type="button" class="btn-d" id="endBackBtn">← Series</button>
        <div style="display:flex;gap:8px;">
          ${data.prevChapterId ? `<button type="button" class="btn-d" id="endPrevBtn">‹ Prev</button>` : ""}
          ${data.nextChapterId ? `<button type="button" class="btn-w" id="endNextBtn">Next ›</button>` : ""}
        </div>
      </div>
      <div class="reader-dock" id="readerDock">
        <button type="button" class="dock-btn" id="backTitleBtn" title="${esc(data.title.title)}">←</button>
        <button type="button" class="dock-btn" id="prevChBtn" ${data.prevChapterId ? "" : "disabled"}>‹ Prev</button>
        <select id="readerChSelect" class="reader-select" aria-label="Select chapter">${optionsHtml}</select>
        <button type="button" class="dock-btn primary" id="nextChBtn" ${data.nextChapterId ? "" : "disabled"}>Next ›</button>
      </div>
    `;

    const dock = document.getElementById("readerDock");
    document.getElementById("readerPages")?.addEventListener("click", () => {
      dock?.classList.toggle("hidden");
    });
    const goTitle = () => { location.hash = `#title/${encodeURIComponent(data.title.id)}`; };
    const goPrev = () => { if (data.prevChapterId) location.hash = `#read/${encodeURIComponent(data.prevChapterId)}`; };
    const goNext = () => { if (data.nextChapterId) location.hash = `#read/${encodeURIComponent(data.nextChapterId)}`; };

    document.getElementById("backTitleBtn")?.addEventListener("click", goTitle);
    document.getElementById("endBackBtn")?.addEventListener("click", goTitle);
    document.getElementById("prevChBtn")?.addEventListener("click", goPrev);
    document.getElementById("endPrevBtn")?.addEventListener("click", goPrev);
    document.getElementById("nextChBtn")?.addEventListener("click", goNext);
    document.getElementById("endNextBtn")?.addEventListener("click", goNext);
    document.getElementById("readerChSelect")?.addEventListener("change", (e) => {
      location.hash = `#read/${encodeURIComponent(e.target.value)}`;
    });
    window.scrollTo(0, 0);
  } catch (e) {
    mainEl.innerHTML = `<p style="color:#ff453a;">Failed to load chapter: ${esc(e.message)}</p>`;
  }
}

function route() {
  const h = location.hash || "#home";
  document.body.classList.toggle("reading-mode", h.startsWith("#read/"));
  if (h.startsWith("#title/")) renderTitle(decodeURIComponent(h.slice(7)));
  else if (h.startsWith("#read/")) renderReader(decodeURIComponent(h.slice(6)));
  else if (h.startsWith("#browse")) renderBrowse(decodeURIComponent(h.split("/")[1] || ""));
  else if (h === "#library") renderLibrary();
  else renderHome();
}

document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { location.hash = `#${b.dataset.tab}`; }));
document.getElementById("brandHomeBtn").addEventListener("click", () => { location.hash = "#home"; });
document.getElementById("headerSearchForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = document.getElementById("headerSearchInput").value.trim();
  location.hash = q ? `#browse/${encodeURIComponent(q)}` : "#browse";
});
window.addEventListener("hashchange", route);
route();
