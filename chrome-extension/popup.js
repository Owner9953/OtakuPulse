const FEEDS = [
  { url: "https://toonworld4all.me/feed/", source: "ToonWorld4All", tab: "tw4a", filter: null },
  { url: "https://gokuhd.com/feed/", source: "GokuHD", tab: "gokuhd", filter: null, fallbackUrls: ["https://gokuhd.my/feed/"] },
  { url: "https://animemirchi.com/feed/", source: "Anime Mirchi", tab: "hindidub", filter: null },
  { url: "https://animenewsindia.com/feed/", source: "Anime News India", tab: "hindidub", filter: null },
  { url: "https://cr-news-api-service.prd.crunchyrollsvc.com/v1/en-US/rss", source: "Crunchyroll News", tab: "hindidub", filter: /(hindi|dub)/i },
  { url: "https://www.animedubhindi.link/feed/", source: "Anime Dub Hindi", tab: "animedubhindi", filter: null, fallbackUrls: ["https://animedubhindi.link/feed/"] },
  { url: "https://animevilla.org/feed/", source: "AnimeVilla", tab: "animevilla", filter: null, fallbackUrls: ["https://www.animevilla.org/feed/"] },
  { url: "https://animehub4u.in/feed/", source: "AnimeHub4U", tab: "animehub4u", filter: null, fallbackUrls: ["https://www.animehub4u.in/feed/"] }
];

let allItems = [];
let currentTab = "tw4a";
const activeTags = new Set();

const newsList = document.getElementById("newsList");
const searchInput = document.getElementById("searchInput");
const searchWrap = document.getElementById("searchWrap");
const tagFilters = document.getElementById("tagFilters");
const filtersBar = document.getElementById("filtersBar");
const resultCount = document.getElementById("resultCount");
const refreshBtn = document.getElementById("refreshBtn");
const refreshIcon = document.getElementById("refreshIcon");
const lastUpdated = document.getElementById("lastUpdated");
const footerSource = document.getElementById("footerSource");
const sourceSelect = document.getElementById("sourceSelect");
const hindiDubBtn = document.getElementById("hindiDubBtn");

function sanitizeHtml(html) {
  if (!html) return "";
  let s = String(html);
  s = s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  s = s.replace(/<img\b[^>]*>/gi, "");
  s = s.replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "");
  s = s.replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, "");
  s = s.replace(/<embed\b[^>]*>/gi, "");
  s = s.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  s = s.replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*("|')/gi, "$1=$2#$3");
  s = s.replace(/file:\/\/[^\s"'<>]*/gi, "");
  return s;
}

function stripHtml(html) {
  if (!html) return "";
  let s = String(html);
  s = s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ");
  s = s.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ");
  s = s.replace(/<[^>]+>/g, " ");
  const div = document.createElement("div");
  div.innerHTML = s;
  return (div.textContent || div.innerText || "").replace(/\s+/g, " ").trim();
}

function parseDate(str) {
  const d = new Date(str);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}

function formatDate(str) {
  const d = new Date(str);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function getEncodedEl(it) {
  const ns = "http://purl.org/rss/1.0/modules/content/";
  const els = it.getElementsByTagNameNS ? it.getElementsByTagNameNS(ns, "encoded") : null;
  if (els && els.length) return els[0];
  for (const c of (it.children || [])) {
    const name = (c.localName || c.nodeName || "").toLowerCase();
    if (name.endsWith("encoded")) return c;
  }
  return null;
}

const DEEP_MAX_PAGE = 8;
let deepLoaded = false;
let deepLoading = false;
let deepLoadPromise = null;

async function fetchFeed(feed, page = 1) {
  const bases = feed.resolvedUrl ? [feed.resolvedUrl] : [feed.url, ...(feed.fallbackUrls || [])];
  for (const base of bases) {
    let url = base;
    if (page > 1) url += (url.includes("?") ? "&" : "?") + "paged=" + page;
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) continue;
      const text = await res.text();
      const doc = new DOMParser().parseFromString(text, "text/xml");
      const items = Array.from(doc.querySelectorAll("item"));
      if (items.length === 0) continue;
      const parsed = items.map((it) => {
        const title = it.querySelector("title")?.textContent?.trim() || "Untitled";
        const link = it.querySelector("link")?.textContent?.trim() || "";
        const pubDate = it.querySelector("pubDate")?.textContent?.trim() || "";
        const descRaw = it.querySelector("description")?.textContent?.trim() || "";
        const contentEl = getEncodedEl(it);
        const fullRaw = (contentEl?.textContent || descRaw).trim();
        const descText = stripHtml(descRaw);
        let cleanDesc = descText.replace(/^ToonWorld4All\s*[\u2013-]\s*Your Gateway to Endless Animated Adventures\s*/i, "").trim();
        if (cleanDesc.toLowerCase().startsWith(title.toLowerCase())) cleanDesc = cleanDesc.slice(title.length).trim();
        const desc = cleanDesc.length > 180 ? cleanDesc.slice(0, 179).trim() + "\u2026" : cleanDesc;
        const fullText = stripHtml(fullRaw);
        let synopsis = "";
        const synMatch = fullText.match(/Synopsis\b[:\s]*\n?\s*(.+?)(?:Audio Track Info\b|\u21d2|SCREENSHOTS|Download\b|The post\b|$)/is);
        if (synMatch) synopsis = synMatch[1].replace(/\s+/g, " ").trim();

        let episode = "";
        let statusTag = "";
        if (feed.tab === "tw4a") {
          const newMatches = [...fullText.matchAll(/Episode\s+(\d+(?:\s*-\s*\d+)?)\s*\{NEW\}/gi)];
          const nums = [];
          for (const m of newMatches) {
            const part = String(m[1] || "").trim();
            if (part.includes("-")) {
              const [a, b] = part.split("-").map((s) => parseInt(s.trim(), 10));
              if (!isNaN(a) && !isNaN(b)) for (let n = a; n <= b; n++) nums.push(n);
            } else {
              const n = parseInt(part, 10);
              if (!isNaN(n)) nums.push(n);
            }
          }
          const uniqueNums = [...new Set(nums)].sort((a, b) => a - b);
          const ranges = [];
          for (const n of uniqueNums) {
            if (ranges.length && n === ranges[ranges.length - 1].end + 1) ranges[ranges.length - 1].end = n;
            else ranges.push({ start: n, end: n });
          }
          const newNums = ranges.map((r) => (r.start === r.end ? String(r.start) : (r.start + "-" + r.end)));
          const completed = /COMPLETE\s+SEASON/i.test(fullText);
          const moreComing = /MORE\s+EPISODES\s+WILL\s+BE\s+ADDED/i.test(fullText);
          const parts = [];
          if (newNums.length) parts.push("New: " + newNums.map((n) => "Ep " + n).join(", "));
          if (completed) { parts.push("Season Complete"); statusTag = "Completed"; }
          else if (moreComing) { parts.push("Ongoing"); statusTag = "Ongoing"; }
          episode = parts.join(" \u00b7 ");
        } else if (feed.tab === "gokuhd") {
          const cats = Array.from(it.querySelectorAll("category")).map((c) => c.textContent || "").join(" ");
          if (/completed/i.test(cats)) statusTag = "Completed";
          else if (/ongoing/i.test(cats)) statusTag = "Ongoing";
          else statusTag = "Completed";
          const bracket = title.match(/\[([^\]]*Added[^\]]*)\]/i);
          if (bracket) {
            const inside = bracket[1];
            const m = inside.match(/S\s*(\d+)\s*E\s*(\d+)/i);
            if (m) episode = "New: S" + parseInt(m[1], 10) + " E" + parseInt(m[2], 10);
            else {
              const m2 = inside.match(/E\s*(\d+)/i);
              if (m2) episode = "New: Ep " + parseInt(m2[1], 10);
            }
          }
        } else {
          const epMatch = descText.match(/Episodes?:\s*(\d+(?:\s*-\s*\d+)?)/i);
          if (epMatch) episode = "Ep: " + epMatch[1].trim();
        }
        const tags = statusTag ? [statusTag] : [];
        return { title, link, pubDate, desc, synopsis, source: feed.source, tab: feed.tab, episode, tags };
      });
      if (feed.filter) {
        const filtered = parsed.filter((it) => feed.filter.test(it.title + " " + it.desc + " " + it.synopsis));
        if (filtered.length) { feed.resolvedUrl = base; return filtered; }
        continue;
      }
      feed.resolvedUrl = base;
      return parsed;
    } catch (e) {
      console.warn("Feed failed:", url, e);
      continue;
    }
  }
  console.warn("Feed failed for all bases:", feed.url);
  return [];
}

async function fetchFeedPages(feed, startPage, endPage) {
  const out = [];
  for (let p = startPage; p <= endPage; p++) {
    const items = await fetchFeed(feed, p);
    if (!items || items.length === 0) break;
    out.push(...items);
  }
  return out;
}

function loadDeep() {
  if (deepLoaded) return Promise.resolve();
  if (deepLoadPromise) return deepLoadPromise;
  deepLoading = true;
  deepLoadPromise = (async () => {
    try {
      const results = await Promise.all(FEEDS.map((f) => fetchFeedPages(f, 2, DEEP_MAX_PAGE)));
      const existing = new Set(allItems.map((it) => it.link));
      for (const it of results.flat()) {
        if (it.link && existing.has(it.link)) continue;
        allItems.push(it);
        if (it.link) existing.add(it.link);
      }
      allItems.sort((a, b) => parseDate(b.pubDate) - parseDate(a.pubDate));
      deepLoaded = true;
      updateFooter();
    } finally {
      deepLoading = false;
    }
  })();
  return deepLoadPromise;
}

async function loadAll() {
  newsList.innerHTML = '<div class="p-gutter-xl rounded bg-dark-surface-container border border-dark-outline-variant text-center flex flex-col items-center gap-gutter-sm"><span class="material-symbols-outlined text-headline-lg text-dark-on-surface-variant">inbox</span><p data-design-text-token="body-md" class="font-body text-body-md text-dark-on-surface-variant">Loading feeds...</p></div>';
  const results = await Promise.all(FEEDS.map((f) => fetchFeedPages(f, 1, 4)));
  allItems = results.flat();
  allItems.sort((a, b) => parseDate(b.pubDate) - parseDate(a.pubDate));
  lastUpdated.textContent = "Updated " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  updateFooter();
  renderFilters();
  renderFeed();
}

function updateFooter() {
  footerSource.textContent = new Set(allItems.map((i) => i.source)).size + " feeds synced";
}

function updateSearchVisibility() {
  const hide = currentTab === "hindidub";
  searchWrap.hidden = hide;
  searchWrap.style.display = hide ? "none" : "";
}

function selectSource(tabId, labelText) {
  currentTab = tabId;
  activeTags.clear();
  searchInput.value = "";
  const isNews = tabId === "hindidub";
  hindiDubBtn.setAttribute("aria-pressed", isNews ? "true" : "false");
  hindiDubBtn.className = isNews
    ? "shrink-0 inline-flex items-center justify-center w-9 h-8 rounded-sm bg-dark-primary-container text-dark-on-primary border border-dark-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary-container transition-colors duration-state-change ease-state-change"
    : "shrink-0 inline-flex items-center justify-center w-9 h-8 rounded-sm bg-dark-secondary-container text-dark-on-secondary-container border border-dark-secondary hover:bg-dark-secondary hover:text-dark-on-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary-container transition-colors duration-state-change ease-state-change";

  if (sourceSelect) {
    const opt = Array.from(sourceSelect.options).find((o) => o.value === tabId);
    sourceSelect.value = opt ? tabId : "";
  }

  updateSearchVisibility();
  renderFilters();
  renderFeed();
}

function renderFilters() {
  const q = searchInput.value.trim().toLowerCase();
  const baseItems = q
    ? allItems.filter((it) => it.tab !== "hindidub")
    : allItems.filter((it) => it.tab === currentTab);
  const tags = [...new Set(baseItems.flatMap((it) => it.tags || []))];

  tagFilters.innerHTML = "";
  filtersBar.hidden = false;
  filtersBar.style.display = "flex";
  if (tags.length === 0) {
    return;
  }

  const label = document.createElement("span");
  label.setAttribute("data-design-text-token", "label-sm");
  label.className = "font-label text-label-sm text-dark-on-surface-variant mr-gutter-xs";
  label.textContent = "Status";
  tagFilters.appendChild(label);

  tags.forEach((tag) => {
    const isSelected = activeTags.has(tag);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("data-component-id", isSelected ? "chip-filter-selected" : "chip-action");
    btn.setAttribute("data-component-type", "chip");
    btn.setAttribute("data-component-variant", "filter");
    btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
    btn.className = isSelected
      ? "inline-flex items-center px-gutter-md py-0.5 rounded-full border border-dark-secondary-container bg-dark-secondary-container text-dark-on-secondary-container transition-colors duration-state-change ease-state-change"
      : "inline-flex items-center px-gutter-md py-0.5 rounded-full border border-dark-outline-variant bg-dark-surface-container text-dark-on-surface-variant hover:border-dark-secondary hover:text-dark-secondary transition-colors duration-state-change ease-state-change";

    const span = document.createElement("span");
    span.setAttribute("data-design-text-token", "label-sm");
    span.className = "font-label text-label-sm";
    span.textContent = tag;
    btn.appendChild(span);

    btn.addEventListener("click", () => {
      if (activeTags.has(tag)) activeTags.delete(tag);
      else activeTags.add(tag);
      renderFilters();
      renderFeed();
    });
    tagFilters.appendChild(btn);
  });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderFeed() {
  const q = searchInput.value.trim().toLowerCase();
  const filtered = allItems.filter((it) => {
    if (!q) {
      if (activeTags.size && !(it.tags || []).some((t) => activeTags.has(t))) return false;
      return it.tab === currentTab;
    }
    if (it.tab === "hindidub") return false;
    const haystack = (it.title + " " + it.desc + " " + it.synopsis + " " + it.episode + " " + it.source + " " + (it.tags || []).join(" ")).toLowerCase();
    if (!haystack.includes(q)) return false;
    if (activeTags.size && !(it.tags || []).some((t) => activeTags.has(t))) return false;
    return true;
  });

  resultCount.textContent = filtered.length + (filtered.length === 1 ? " drop" : " drops");

  if (filtered.length === 0) {
    newsList.innerHTML = `
      <div class="p-gutter-xl rounded bg-dark-surface-container border border-dark-outline-variant text-center flex flex-col items-center gap-gutter-sm">
        <span class="material-symbols-outlined text-headline-lg text-dark-on-surface-variant" aria-hidden="true">inbox</span>
        <p data-design-text-token="body-md" class="font-body text-body-md text-dark-on-surface-variant">No matching episodes or news found.</p>
      </div>
    `;
    return;
  }

  newsList.innerHTML = filtered.map((it) => {
    const tag = (it.tags && it.tags.length) ? it.tags[0] : "";
    const badgeClass = tag === "Completed"
      ? "bg-dark-surface-container-highest text-dark-primary-container border border-dark-outline-variant"
      : "bg-dark-secondary-container text-dark-on-secondary-container";
    return `
      <a href="${escapeHtml(it.link)}" target="_blank" rel="noopener noreferrer"
        data-component-id="card-interactive"
        data-component-type="card"
        data-component-variant="interactive"
        class="block w-full p-gutter-sm rounded bg-dark-surface-container border border-dark-outline-variant hover:bg-dark-surface-container-high hover:border-dark-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-primary-container transition-colors duration-state-change ease-state-change">
        <header class="mb-gutter-xs">
          <h3 data-design-text-token="headline-md" class="font-headline text-headline-md text-dark-on-surface text-balance">
            ${escapeHtml(it.title)}
          </h3>
        </header>
        <div class="flex flex-wrap items-center justify-between gap-gutter-xs mb-gutter-sm">
          <div class="flex items-center gap-gutter-sm">
            <span data-design-text-token="mono-sm" class="font-mono text-mono-sm text-dark-on-surface-variant tabular-nums">
              ${escapeHtml(formatDate(it.pubDate))}
            </span>
          </div>
          ${it.episode ? `
            <span data-design-text-token="label-sm" class="font-label text-label-sm px-gutter-sm py-0.5 rounded-full ${badgeClass}">
              ${escapeHtml(it.episode)}
            </span>
          ` : ""}
        </div>
        ${(it.synopsis || it.desc) ? `
          <p data-design-text-token="body-sm" class="font-body text-body-sm text-dark-on-surface-variant text-pretty mt-gutter-xs">
            ${escapeHtml(it.synopsis || it.desc)}
          </p>
        ` : ""}
      </a>
    `;
  }).join("");
}

if (sourceSelect) {
  sourceSelect.addEventListener("change", () => {
    const opt = sourceSelect.options[sourceSelect.selectedIndex];
    if (opt && opt.value) selectSource(opt.value, opt.textContent.trim());
  });
}

hindiDubBtn.addEventListener("click", () => {
  selectSource("hindidub", "Hindi Dub News");
});

searchInput.addEventListener("input", async () => {
  const q = searchInput.value.trim();
  if (q && !deepLoaded) {
    newsList.innerHTML = '<div class="p-gutter-xl rounded bg-dark-surface-container border border-dark-outline-variant text-center flex flex-col items-center gap-gutter-sm"><span class="material-symbols-outlined text-headline-lg text-dark-on-surface-variant">search</span><p data-design-text-token="body-md" class="font-body text-body-md text-dark-on-surface-variant">Searching more posts...</p></div>';
    await loadDeep();
  }
  renderFilters();
  renderFeed();
});

refreshBtn.addEventListener("click", () => {
  refreshIcon.classList.add("animate-spin");
  setTimeout(() => {
    refreshIcon.classList.remove("animate-spin");
  }, 450);
  loadAll();
});

updateSearchVisibility();
loadAll();