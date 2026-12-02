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
      <img src="${esc(t.coverUrl)}" alt="${esc(t.title)}" loading="lazy" />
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
  mainEl.innerHTML = `
    <h2 class="section-title">Browse &amp; Search</h2>
    <form id="sForm" style="display:flex;gap:8px;margin-bottom:16px;">
      <input id="sInput" type="search" value="${esc(q)}" placeholder="Search Solo Leveling, Omniscient Reader..." style="flex:1;padding:10px 14px;border-radius:999px;border:1px solid #262628;background:var(--card);color:#fff;" />
      <button type="submit" class="btn-w">Search</button>
    </form>
    <div id="sRes"><div class="loader">Searching...</div></div>
  `;
  const run = async (query) => {
    const resEl = document.getElementById("sRes");
    resEl.innerHTML = `<div class="loader">Searching...</div>`;
    const data = await api(`/search?q=${encodeURIComponent(query)}&limit=20`);
    resEl.innerHTML = data.items?.length ? cardGrid(data.items) : `<p style="color:var(--muted);">No results.</p>`;
    bindCards(resEl);
  };
  document.getElementById("sForm").addEventListener("submit", (e) => {
    e.preventDefault();
    run(document.getElementById("sInput").value.trim());
  });
  run(q);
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
    let filterText = "";
    let pageIdx = 0;
    const PAGE_SIZE = 50;

    mainEl.innerHTML = `
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:18px;">
        <img src="${esc(detail.coverUrl)}" alt="" style="width:150px;border-radius:12px;object-fit:cover;" />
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
        <input id="chapFilterInput" class="chap-filter" type="search" placeholder="Jump to chapter # or title..." />
        <button type="button" id="chapSortBtn" class="btn-d">Newest ↓</button>
      </div>
      <div id="chapRanges" class="chap-ranges"></div>
      <div id="chapList"></div>
    `;

    const drawChapters = () => {
      const ordered = sortDesc ? allChapters : [...allChapters].reverse();
      const q = filterText.trim().toLowerCase();
      const filtered = q
        ? ordered.filter((c) => `${c.chapter || ""} ${c.title || ""}`.toLowerCase().includes(q))
        : ordered;

      const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
      if (pageIdx >= totalPages) pageIdx = 0;

      const rangesEl = document.getElementById("chapRanges");
      if (filtered.length > PAGE_SIZE) {
        rangesEl.innerHTML = Array.from({ length: totalPages }, (_, i) => {
          const slice = filtered.slice(i * PAGE_SIZE, (i + 1) * PAGE_SIZE);
          const a = slice[0]?.chapter || String(i * PAGE_SIZE + 1);
          const b = slice[slice.length - 1]?.chapter || String((i + 1) * PAGE_SIZE);
          const label = a === b ? `Ch. ${a}` : `${a} – ${b}`;
          return `<button type="button" class="range-pill ${i === pageIdx ? "active" : ""}" data-page="${i}">${esc(label)}</button>`;
        }).join("");
        rangesEl.querySelectorAll("[data-page]").forEach((btn) => {
          btn.addEventListener("click", () => {
            pageIdx = Number(btn.dataset.page);
            drawChapters();
          });
        });
      } else {
        rangesEl.innerHTML = "";
      }

      const visible = filtered.slice(pageIdx * PAGE_SIZE, (pageIdx + 1) * PAGE_SIZE);
      const listEl = document.getElementById("chapList");
      listEl.innerHTML = visible.length
        ? visible.map((c) => `
            <div class="chapter-item" data-ch-id="${esc(c.id)}">
              <span><strong>Chapter ${esc(c.chapter || "?")}</strong> ${c.title ? `— ${esc(c.title)}` : ""}</span>
              <span style="color:var(--muted);font-size:12px;">${esc(c.scanlationGroup || "")}</span>
            </div>`).join("")
        : `<p style="color:var(--muted);">No matching chapters.</p>`;

      listEl.querySelectorAll("[data-ch-id]").forEach((el) => {
        el.addEventListener("click", () => { location.hash = `#read/${encodeURIComponent(el.dataset.chId)}`; });
      });
    };

    drawChapters();
    document.getElementById("chapFilterInput")?.addEventListener("input", (e) => {
      filterText = e.target.value;
      pageIdx = 0;
      drawChapters();
    });
    document.getElementById("chapSortBtn")?.addEventListener("click", (e) => {
      sortDesc = !sortDesc;
      e.target.textContent = sortDesc ? "Newest ↓" : "Oldest ↑";
      pageIdx = 0;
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
        ${(data.pages || []).map((p) => `<img src="${esc(p.url)}" alt="Page ${p.index + 1}" loading="lazy" />`).join("")}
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
