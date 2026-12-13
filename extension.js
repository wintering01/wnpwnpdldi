// Marinara 게임 UI 확장 v1.40 (장소 알약 · 진입 연출 · 작은 지도 · HUD 위젯 · 선택지 · 입력창 · 주사위 트레이)
// 게임 모드 화면에서만 동작하고, 데이터는 읽기만 한다.
const ICONS = {"world": "001111100010010010100010001100010001111111111100010001100010001010010010001111100", "city": "000000111000000101001110111001010101101110111101010101111011111101010101111111111", "village": "000000000000100000001110000011111010001010111001110101001010101001110111111111111", "street": "000010000001111100010101010100101001100101001100101001010101010001111100000010000", "slum": "111111111100010001111111111101000101111111111100010001111111111101000101111111111", "danger": "000010000000101000000101000001010100001010100010010010010000010100010001111111111", "building": "011111110010101010011111110010101010011111110010101010011111110010010010111101111", "house": "000010000000111000001111100011111110111111111010000010010110010010110010011111110", "school": "000011100000010000000111000001010100111111111101010101111111111101010101111101111", "castle": "101010101111111111100000001101000101100000001100010001100111001100101001111111111", "prison": "111111111101010101101010101111111111101010101101010101101010101101010101111111111", "hospital": "111111111100000001100010001100010001101111101100010001100010001100000001111111111", "lab": "001111100000101000000101000000101000001000100010000010101111101101111101011111110", "shop": "011111110101010101101010101111111111010000010010111010010101010010101010111111111", "tavern": "010101000111111100100000111100000101100000101100000111100000100100000100111111100", "temple": "000010000001111100111111111010101010010101010010101010010101010111111111111111111", "tower": "001010100001111100000101000000101000000111000000101000000101000001000100011111110", "factory": "010000000010000000010010010010110110111111111101010101111111111101010101111111111", "stairs": "000000000000000111000000111000011111000011111001111111001111111111111111111111111", "door": "011111110010000010010000010010000010010001010010000010010000010010000010111111111", "forest": "000010000000111000001111100000111000001111100011111110111111111000010000000111000", "mountain": "000000000000100000001110000001010010010001110010001011100010001100100001111111111", "water": "000000000011000110100101001000010000000000000011000110100101001000010000000000000", "cave": "001111100011111110111111111111000111110000011110000011100000001100000001111111111", "portal": "001111100010000010100111001101000101101010101101000101100111001010000010001111100", "unknown": "001111000010000100000000100000001000000010000000010000000000000000010000000000000"};
const NS = "mgu";
const POLL_MS = 4000;
const KIND_ICON = { region: "world", settlement: "city", place: "street", building: "building", floor: "stairs", room: "door" };
const KIND_LABEL = { region: "지역", settlement: "도시·마을", place: "장소", building: "건물", floor: "층", room: "방" };
const NAME_ICON = [
  [/학교|학원|아카데미/, "school"], [/성|궁|왕궁/, "castle"], [/감옥|교도소|수용소/, "prison"],
  [/병원|의무실|진료/, "hospital"], [/연구|실험/, "lab"], [/상점|가게|시장|상가/, "shop"],
  [/주점|술집|식당|카페|여관/, "tavern"], [/신전|성당|교회|사원/, "temple"], [/탑|타워/, "tower"],
  [/공장|제철|작업장/, "factory"], [/숲|정원|공원/, "forest"], [/산|봉우리|고개/, "mountain"],
  [/강|호수|바다|항구|해변|물가/, "water"], [/동굴|지하/, "cave"], [/균열|포털|차원/, "portal"],
  [/계단|층/, "stairs"], [/집|저택|주택|숙소/, "house"], [/빈민|슬럼/, "slum"], [/번화가|거리|광장/, "street"],
  [/마을|촌/, "village"], [/도시|시티|수도/, "city"], [/위험|폐허|전장/, "danger"],
];
const LABELS = new Map([
  ["Public description", "장소 설명"],
  ["Private model memory", "AI만 아는 정보"],
  ["Awareness summary", "들어왔을 때 느낌"],
  ["World", "전체 지도"],
  ["Local", "내 주변"],
]);

const state = { chatId: null, spatial: null, game: null, lastLocId: null, lastName: null, root: null, selected: null, tab: "world", open: false, full: false };
const cleanups = [];
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ── 작은 도우미 ──
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : String(kid));
  return el;
}
const SVGNS = "http://www.w3.org/2000/svg";
function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : String(kid));
  return el;
}
function iconKeyFor(loc) {
  if (!loc) return "unknown";
  for (const [re, key] of NAME_ICON) if (re.test(loc.name || "")) return key;
  return KIND_ICON[loc.kind] || "unknown";
}
function dotIcon(key, size = 18, color = "currentColor") {
  const bits = ICONS[key] || ICONS.unknown;
  const svg = s("svg", { viewBox: "0 0 9 9", width: size, height: size, "shape-rendering": "crispEdges", class: `${NS}-icon`, "aria-hidden": "true" });
  for (let i = 0; i < 81; i++) if (bits[i] === "1") svg.append(s("rect", { x: i % 9, y: Math.floor(i / 9), width: 1, height: 1, fill: color }));
  return svg;
}
async function getJson(path) {
  const headers = { Accept: "application/json" };
  try {
    const secret = localStorage.getItem("marinara_admin_secret")?.trim();
    if (secret) headers["X-Admin-Secret"] = secret;
  } catch {}
  const doFetch = typeof marinara !== "undefined" && marinara.fetch ? marinara.fetch : window.fetch.bind(window);
  const res = await doFetch(`/api${path}`, { headers, credentials: "same-origin" });
  if (!res.ok) return null;
  return res.json();
}

// ── 데이터 ──
function gameRoot() {
  return document.querySelector('[data-chat-mode="game"]');
}
function activeChatId(root) {
  const el = root?.querySelector("[data-chat-composer][data-chat-id]") || document.querySelector('textarea[data-chat-composer="true"][data-chat-id]');
  const fromDom = el?.getAttribute("data-chat-id");
  if (fromDom) return fromDom;
  // 게임 입력창에는 data-chat-id가 없어서, 마리나라가 저장해 두는 현재 채팅 ID를 읽는다.
  try { return localStorage.getItem("marinara-active-chat-id") || null; } catch { return null; }
}
function locations() {
  return (state.spatial?.definition?.locations || []).filter((l) => l.status !== "archived");
}
function byId(id) {
  return locations().find((l) => l.id === id) || null;
}
function childrenOf(id) {
  return locations().filter((l) => l.parentId === id).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}
function ancestors(id) {
  const out = [];
  let cur = byId(id);
  const seen = new Set();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    out.unshift(cur);
    cur = cur.parentId ? byId(cur.parentId) : null;
  }
  return out;
}
function treePath(fromId, toId) {
  const a = ancestors(fromId);
  const b = ancestors(toId);
  let i = 0;
  while (i < a.length && i < b.length && a[i].id === b[i].id) i++;
  const up = a.slice(i - 1 < 0 ? 0 : i - 1).reverse();
  const down = b.slice(i);
  return [...up, ...down];
}
function steps(fromId, toId) {
  return Math.max(0, treePath(fromId, toId).length - 1);
}
function currentLoc() {
  return byId(state.spatial?.currentLocationId);
}
function isIndoor(loc) {
  return ancestors(loc?.id).some((l) => l.kind === "building" || l.kind === "floor" || l.kind === "room");
}

async function refresh() {
  const root = gameRoot();
  if (!root) {
    teardownUi();
    state.root = null;
    return;
  }
  if (root !== state.root) {
    teardownUi();
    state.root = root;
    mountUi(root);
  }
  const chatId = activeChatId(root);
  if (!chatId) return;
  if (chatId !== state.chatId) {
    state.chatId = chatId;
    state.lastLocId = null;
    state.lastName = null;
  }
  const [spatial, game, chat] = await Promise.all([
    getJson(`/chats/${encodeURIComponent(chatId)}/spatial-context`).catch(() => null),
    getJson(`/chats/${encodeURIComponent(chatId)}/game-state`).catch(() => null),
    getJson(`/chats/${encodeURIComponent(chatId)}`).catch(() => null),
  ]);
  // 게임 모드의 시간은 채팅 정보(metadata.gameTime: 일차·시·분)에 따로 저장된다
  let meta = chat?.metadata ?? chat?.chat?.metadata ?? null;
  if (typeof meta === "string") { try { meta = JSON.parse(meta); } catch { meta = null; } }
  state.gameTime = meta?.gameTime && typeof meta.gameTime === "object" ? meta.gameTime : null;
  state.weather = meta?.gameWeather?.type || game?.weather || null;
  if (chatId !== state.chatId) return;
  state.spatial = spatial && spatial.definition && spatial.definition.enabled !== false ? spatial : null;
  state.game = game;
  updatePill();
  refreshNpcAvatars().catch(() => {});
  try { enhanceMore(); } catch {}
  try { if (state.root) enhanceWidgetIcons(state.root); } catch {}
  if (state.open) renderMap();
}

// ── 장소 알약 ──
let pillEl = null;
let popEl = null;
let fullEl = null;
function mountUi(root) {
  pillEl = h("button", { type: "button", class: `${NS}-pill`, hidden: true, "aria-haspopup": "dialog", "aria-expanded": "false", onclick: togglePop },
    h("span", { class: `${NS}-pill-icon` }),
    h("span", { class: `${NS}-pill-text` },
      h("span", { class: `${NS}-pill-name` }),
      h("span", { class: `${NS}-pill-sub` })),
    h("span", { class: `${NS}-pill-chev`, "aria-hidden": "true" }, "⌄"));
  root.classList.add(`${NS}-on`);
  root.append(pillEl);
}
function teardownUi() {
  state.root?.classList.remove(`${NS}-on`, `${NS}-has-pill`);
  pillEl?.remove();
  popEl?.remove();
  fullEl?.remove();
  // 진입 연출은 화면 틀이 새로 그려져도 끝까지 재생한다 (장소가 바뀔 때 마리나라가 틀을 다시 그리는 경우가 많음)
  pillEl = popEl = fullEl = null;
  state.open = state.full = false;
}
function sceneInfo() {
  const loc = currentLoc();
  const crumbs = state.spatial?.breadcrumb || [];
  const name = loc?.name || state.game?.location || "";
  const parent = loc ? (crumbs.length > 1 ? crumbs[crumbs.length - 2].name : "") : "";
  const mapText = state.root?.querySelector(".game-map-container")?.textContent || "";
  const dayMatch = mapText.match(/(?:일차|Day)\s*(\d+)|(\d+)\s*일차/i);
  const gt = state.gameTime;
  const dayNum = gt?.day ?? (dayMatch ? dayMatch[1] || dayMatch[2] : null);
  const day = dayNum != null && dayNum !== "" ? `DAY ${String(dayNum).padStart(2, "0")}` : "";
  let clock = "";
  if (gt && gt.hour != null && Number.isFinite(Number(gt.hour))) {
    clock = `${String(Number(gt.hour)).padStart(2, "0")}:${String(Number(gt.minute) || 0).padStart(2, "0")}`;
  } else if (state.game?.time) clock = String(state.game.time);
  const when = [day, state.game?.date, clock].filter(Boolean).join(" · ");
  return { loc, name, parent, when, key: loc?.id || name };
}
function updatePill() {
  if (!pillEl) return;
  const info = sceneInfo();
  pillEl.hidden = !info.name;
  if (!info.name) {
    state.root.classList.remove(`${NS}-has-pill`);
    return;
  }
  const iconSlot = pillEl.querySelector(`.${NS}-pill-icon`);
  iconSlot.replaceChildren(dotIcon(info.loc ? iconKeyFor(info.loc) : "street", 18));
  pillEl.querySelector(`.${NS}-pill-sub`).textContent = info.when;
  pillEl.querySelector(`.${NS}-pill-sub`).hidden = !info.when;
  pillEl.disabled = !state.spatial;
  pillEl.title = state.spatial ? `${info.parent ? info.parent + " › " : ""}${info.name} · 지도 열기` : "";
  state.root.classList.toggle(`${NS}-has-pill`, Boolean(state.spatial));
  const nameEl = pillEl.querySelector(`.${NS}-pill-name`);
  const changed = state.lastLocId !== null && state.lastLocId !== info.key;
  state.lastLocId = info.key;
  if (changed) playReveal(info, nameEl);
  else {
    nameEl.textContent = info.name;
    if (state.revealUntil > Date.now() && document.querySelector(`.${NS}-reveal`)) nameEl.style.opacity = "0";
  }
  state.lastName = info.name;
}

// ── 장소 진입 연출 (V1) ──
function playReveal(info, nameEl) {
  document.querySelector(`.${NS}-reveal`)?.remove();
  if (reduceMotion()) {
    nameEl.textContent = info.name;
    return;
  }
  nameEl.style.opacity = "0";
  nameEl.textContent = info.name;
  const root = state.root;
  const box = root.getBoundingClientRect();
  const reveal = h("div", { class: `${NS}-reveal`, "aria-hidden": "true" },
    h("div", { class: `${NS}-reveal-kicker` }, info.parent || ""),
    h("div", { class: `${NS}-reveal-title` }, info.name),
    h("div", { class: `${NS}-reveal-line` }));
  reveal.style.left = `${box.left + box.width / 2}px`;
  reveal.style.top = `${box.top + box.height * 0.38}px`;
  document.body.append(reveal);
  const title = reveal.querySelector(`.${NS}-reveal-title`);
  state.revealUntil = Date.now() + 3200;
  const curName = () => document.querySelector(`.${NS}-pill .${NS}-pill-name`) || nameEl;
  const t = window.setTimeout(() => {
    nameEl = curName();
    nameEl.style.opacity = "0";
    const pill = nameEl.closest(`.${NS}-pill`);
    const from = title.getBoundingClientRect();
    const to = nameEl.getBoundingClientRect();
    const scale = to.height / from.height || 0.3;
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    reveal.classList.add("is-leaving");
    title.style.transition = "none";
    title.style.animation = "none";
    const DUR = 900;
    const finish = () => {
      state.revealUntil = 0;
      reveal.remove();
    };
    if (!title.animate) { finish(); curName().style.opacity = ""; return; }
    // 한 번에 매끈하게: 가로 이동(translate)과 세로 이동+축소(transform)를 각각 하나의 곡선 속도로 동시에 →
    // 가로가 먼저 빠르게 나가고 세로가 뒤따라 자연스러운 곡선이 되며, 중간에 속도가 끊기는 지점이 없다
    const optsX = { duration: DUR, easing: "cubic-bezier(.33, 0, .12, 1)", fill: "forwards" };
    const optsY = { duration: DUR, easing: "cubic-bezier(.62, 0, .2, 1)", fill: "forwards" };
    const fly = title.animate([{ translate: "0px 0px" }, { translate: `${dx}px 0px` }], optsX);
    title.animate([{ transform: "translateY(0px) scale(1)" }, { transform: `translateY(${dy}px) scale(${scale})` }], optsY);
    title.animate([{ opacity: 1, filter: "blur(0px)" }, { opacity: 1, filter: "blur(0px)", offset: 0.78 }, { opacity: 0, filter: "blur(2px)" }], { duration: DUR, easing: "linear", fill: "forwards" });
    // 도착 직전부터 알약 글씨가 흐림에서 또렷하게 겹쳐 나타남 + 알약이 받아 주듯 살짝 커졌다 돌아오며 반짝
    const t3 = window.setTimeout(() => {
      const n = curName();
      n.style.opacity = "";
      n.animate?.([
        { opacity: 0, filter: "blur(5px)", transform: "translateX(-6px)" },
        { opacity: 1, filter: "blur(0px)", transform: "translateX(0px)" },
      ], { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
      const p = n.closest(`.${NS}-pill`) || pill;
      p?.animate?.([
        { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(191,224,255,0)" },
        { transform: "scale(1.06)", boxShadow: "0 0 0 6px rgba(191,224,255,.25), 0 0 26px rgba(191,224,255,.45)", offset: 0.4 },
        { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(191,224,255,0)" },
      ], { duration: 520, easing: "cubic-bezier(.3,1.4,.5,1)" });
    }, DUR * 0.72);
    cleanups.push(() => window.clearTimeout(t3));
    fly.onfinish = finish;
    const t2 = window.setTimeout(finish, DUR + 200);
    cleanups.push(() => window.clearTimeout(t2));
  }, 1700);
  cleanups.push(() => window.clearTimeout(t));
}

// ── 작은 지도 ──
function togglePop() {
  if (!state.spatial) return;
  state.open = !state.open;
  pillEl.setAttribute("aria-expanded", String(state.open));
  if (!state.open) {
    popEl?.remove();
    popEl = null;
    return;
  }
  state.selected = null;
  state.scopeId = null;
  state.peekId = null;
  state.hl = null;
  popEl = h("div", { class: `${NS}-pop`, role: "dialog", "aria-label": "지도" });
  state.root.append(popEl);
  renderMap();
}
function closePop() {
  if (!state.open) return;
  state.open = false;
  pillEl?.setAttribute("aria-expanded", "false");
  popEl?.remove();
  popEl = null;
}
function renderMap(force) {
  if (!popEl) return;
  const cur = currentLoc();
  // 바뀐 게 없으면 다시 그리지 않는다 (애니메이션이 처음부터 다시 시작되는 것 방지)
  const sp = state.spatial;
  const sig = JSON.stringify([cur?.id, state.tab, state.scopeId, state.peekId, state.hl, sp?.definition?.revision, sp?.definition?.locations?.length, sp?.currentLocationId, document.documentElement.getAttribute("data-mgu-mapfont")]);
  if (!force && !state.morph && popEl.dataset.sig === sig && popEl.childElementCount) return;
  const firstDraw = !popEl.dataset.sig;
  popEl.dataset.sig = sig;
  if (!cur) {
    popEl.replaceChildren(h("div", { class: `${NS}-card ${NS}-empty` }, "현재 위치 미정"));
    return;
  }
  const world = state.tab === "world";
  const tabs = h("div", { class: `${NS}-tabs`, role: "tablist" },
    tabBtn("world", "전체 지도", lucide("map")), tabBtn("local", "내 주변", lucide("plan")));
  const card = h("div", { class: `${NS}-card` },
    ...(world ? worldCard(cur) : localCard(cur)),
    h("span", { class: `${NS}-grow` }),
    h("div", { class: `${NS}-card-foot` },
      nativeMapButton() ? h("button", { type: "button", class: `${NS}-pillbtn is-ghost`, title: "마리나라 월드맵 편집 창 열기", onclick: openNativeMap }, nativeMapIcon(), "월드맵") : null));
  const note = placeNote(cur);
  const mapEl = world ? radarHtml(cur) : planHtml(cur);
  if (state.morph === "peek") {
    if (!reduceMotion()) mapEl.classList.add(`${NS}-peek-in`);
    state.morph = null;
  }
  if (state.morph && !reduceMotion()) {
    mapEl.classList.add(`${NS}-morph-${state.morph}`);
    card.classList.add(`${NS}-morph-card`);
  }
  state.morph = null;
  if (firstDraw) mapEl.classList.add(`${NS}-boot`);
  popEl.replaceChildren(h("div", { class: `${NS}-pop-left` }, mapEl, tabs), card, ...(note ? [note] : []));
}
// 마리나라의 원래 월드맵 편집 창 열기 (숨겨 둔 기존 지도 칸의 버튼을 대신 누른다)
function nativeMapButton() {
  return state.root?.querySelector(".game-map-container button:has(> .lucide-external-link)") || null;
}
function openNativeMap() {
  const btn = nativeMapButton();
  if (!btn) return;
  closePop();
  closeFull();
  btn.click();
}
function nativeMapIcon() {
  const svg = s("svg", { viewBox: "0 0 24 24", width: 14, height: 14, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" });
  svg.append(s("path", { d: "M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" }));
  return svg;
}
function lucide(name) {
  const d = {
    map: ["M9 4l-6 2v14l6-2 6 2 6-2V4l-6 2z", "M9 4v14M15 6v14"],
    plan: ["M3 12h7v9M14 3v8h7"],
    expand: ["M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"],
    back: ["M15 6l-6 6 6 6"],
    close: ["M6 6l12 12M18 6L6 18"],
    go: ["M5 12h14M13 6l6 6-6 6"],
  }[name];
  const svg = s("svg", { viewBox: "0 0 24 24", width: name === "back" ? 16 : 14, height: name === "back" ? 16 : 14, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" });
  if (name === "plan") svg.append(s("rect", { x: 3, y: 3, width: 18, height: 18, rx: 2 }));
  for (const p of d) svg.append(s("path", { d: p }));
  return svg;
}
function cardHeader(scope, onBack) {
  const parent = scope.parentId ? byId(scope.parentId) : null;
  return [
    h("div", { class: `${NS}-chead` },
      h("button", { type: "button", class: `${NS}-back`, "aria-label": "상위 장소로", disabled: !onBack, onclick: onBack || null }, lucide("back")),
      h("div", { class: `${NS}-ctitle` },
        parent ? h("p", { class: `${NS}-crumb` }, `${parent.name} ›`) : null,
        h("p", { class: `${NS}-cname` }, dotIcon(iconKeyFor(scope), 18), h("span", {}, scope.name)))),
    h("div", { class: `${NS}-cdiv` }),
  ];
}
function placeRow(loc, opts) {
  return h("button", { type: "button", class: `${NS}-prow${opts.now ? " is-now" : ""}${state.hl === loc.id ? " is-hl" : ""}`, onclick: () => pickPlace(loc) },
    h("span", { class: `${NS}-ptile` }, dotIcon(iconKeyFor(loc), 18)),
    h("span", { class: `${NS}-ptext` },
      h("span", { class: `${NS}-pname` }, loc.name),
      h("span", { class: `${NS}-psub` }, KIND_LABEL[loc.kind] || "")),
    opts.now ? nowMark() : h("span", { class: `${NS}-pmeta` }, childrenOf(loc.id).length && state.tab === "world" ? `${opts.meta || ""} ›` : (opts.meta || "")));
}
function nowMark() {
  return h("span", { class: `${NS}-nowmark` }, h("i"), h("b", {}, "NOW"));
}
function worldCard(cur) {
  const v = worldView(cur);
  const back = v.scope.parentId ? () => { state.scopeId = v.scope.parentId; renderMap(); } : null;
  const rows = v.nodes.slice(0, 40).map((n) => placeRow(n, { now: n === v.mine, meta: `${v.dist(n)}단계` }));
  return [...cardHeader(v.scope, back), h("p", { class: `${NS}-clabel` }, "PLACES"),
    h("div", { class: `${NS}-cbody` }, rows.length ? rows : h("div", { class: `${NS}-hint` }, "등록된 장소 없음"))];
}
// 층 이름으로 위아래를 짐작해 번호를 붙인다 (이름에 숫자가 있으면 그 숫자를 그대로)
const FLOOR_UNDER = /지하|basement|^b\d|\bb\d/i;
const FLOOR_TOP = /옥상|최상|상층|펜트|꼭대기|top|roof/i;
const FLOOR_GROUND = /로비|지상|입구|현관|1층|lobby|ground/i;
function orderFloors(floors) {
  const under = floors.filter((f) => FLOOR_UNDER.test(f.name));
  let above = floors.filter((f) => !under.includes(f));
  // 데이터가 아래층부터 적혀 있으면 뒤집는다: 지하가 맨 앞이거나, 상층이 맨 뒤 / 1층이 맨 앞이면
  const num = (f) => { const m = /(\d+)\s*(?:f\b|층)/i.exec(f.name); return m ? Number(m[1]) : null; };
  const nums = above.map(num);
  let bottomUp = false;
  if (nums.filter((x) => x != null).length >= 2) {
    const k = nums.filter((x) => x != null);
    bottomUp = k[0] < k[k.length - 1];
  } else if (above.length > 1) {
    const ti = above.findIndex((f) => FLOOR_TOP.test(f.name)), gi = above.findIndex((f) => FLOOR_GROUND.test(f.name));
    if (ti >= 0) bottomUp = ti > (above.length - 1) / 2;
    else if (gi >= 0) bottomUp = gi < (above.length - 1) / 2;
    else bottomUp = floors.length > 1 && FLOOR_UNDER.test(floors[0].name);
  }
  if (bottomUp) above = above.slice().reverse();
  under.sort((x, y) => (Number(/(\d+)/.exec(x.name)?.[1]) || 1) - (Number(/(\d+)/.exec(y.name)?.[1]) || 1));
  return { above, under };
}
function floorCodes(floors) {
  const { above, under } = orderFloors(floors);
  const map = new Map();
  above.forEach((f, i) => {
    const m = /(\d+)\s*(?:f\b|층)/i.exec(f.name);
    map.set(f.id, m ? `${m[1]}F` : `${above.length - i}F`);
  });
  under.forEach((f, i) => { const m = /b\s*(\d+)|지하\s*(\d+)/i.exec(f.name); map.set(f.id, `B${m ? (m[1] || m[2]) : i + 1}`); });
  return map;
}
function sortedFloors(floors) {
  const { above, under } = orderFloors(floors);
  return [...above, ...under];
}
function buildingOf(target) {
  return [...ancestors(target.id)].reverse().find((l) => l.kind === "building") || null;
}
function localCard(cur) {
  const home = localTarget(cur);
  const target = viewTarget(cur);
  const chain = ancestors(cur.id);
  const building = buildingOf(target);
  const peeking = target !== home;
  const backHome = peeking ? () => { state.peekId = null; state.hl = null; state.morph = "peek"; renderMap(); } : null;
  if (building) {
    const floors = sortedFloors(childrenOf(building.id).filter((l) => l.kind === "floor"));
    const codes = floorCodes(floors);
    const rows = floors.map((f) => {
      const now = chain.some((a) => a.id === f.id);
      const seen = f.id === target.id;
      return h("button", { type: "button", class: `${NS}-frow${now ? " is-now" : ""}${seen ? " is-seen" : ""}`, "aria-pressed": String(seen),
        onclick: () => { if (seen) return; state.peekId = now ? null : f.id; state.hl = null; state.morph = "peek"; renderMap(); } },
        h("span", { class: `${NS}-fcode` }, codes.get(f.id) || ""),
        h("span", { class: `${NS}-fname` }, f.name),
        now ? h("span", { class: `${NS}-fnow` }, "NOW") : (seen ? h("span", { class: `${NS}-fseen` }, "보는 중") : null));
    });
    return [...cardHeader(target, backHome), h("p", { class: `${NS}-clabel` }, peeking ? "FLOORS · 다른 층 보는 중" : "FLOORS"), h("div", { class: `${NS}-cbody` }, rows)];
  }
  const kids = childrenOf(target.id);
  const exits = exitsOf(target);
  return [...cardHeader(target, backHome),
    h("p", { class: `${NS}-clabel` }, "PLACES"),
    h("div", { class: `${NS}-cbody` }, kids.length ? kids.map((k) => placeRow(k, { now: chain.some((a) => a.id === k.id) })) : h("div", { class: `${NS}-hint` }, "안쪽 장소 없음")),
    exits.length ? h("p", { class: `${NS}-clabel` }, "EXITS") : null,
    exits.length ? h("div", { class: `${NS}-cbody` }, exits.map((e) => placeRow(e.dest, { meta: e.blocked ? "막힘" : (e.label || "출구") }))) : null].filter(Boolean);
}
// 전체 지도: 시안 R1 (300px 유리 원, 1단계 60 · 2단계 108 고리)
function radarHtml(cur) {
  const v = worldView(cur);
  const S = 300, c = 150, R1 = 62, R2 = 112;
  const center = v.mine || v.scope;
  const others = v.nodes.filter((n) => n !== v.mine).slice(0, 10);
  const wrap = h("div", { class: `${NS}-radar` });
  wrap.append(h("div", { class: `${NS}-radar-grid` }), h("span", { class: `${NS}-radar-n` }, "N"));
  const ring = (r, a) => h("span", { class: `${NS}-ring`, style: `left:${c - r}px;top:${c - r}px;width:${r * 2}px;height:${r * 2}px;border-color:rgba(255,255,255,${a})` });
  // 단계 글씨는 아래쪽 고리 위(장소를 두지 않는 자리)에
  wrap.append(ring(R1, .22), ring(R2, .16),
    h("span", { class: `${NS}-ringlbl`, style: `left:${c}px;top:${c + R1 - 6}px` }, "1단계"),
    h("span", { class: `${NS}-ringlbl`, style: `left:${c}px;top:${c + R2 - 6}px` }, "2단계"));
  const groups = { 1: [], 2: [] };
  for (const n of others) groups[Math.min(2, v.dist(n))].push(n);
  if (groups[1].length > 6) groups[2].unshift(...groups[1].splice(6));
  // 위(NOW 글씨)와 아래(가운데 이름·단계 글씨)는 비워 두고, 나머지 각도에 고르게 놓는다
  const deg = Math.PI / 180;
  const spread = (n, gaps, shift) => {
    const arcs = [];
    let prev = -180;
    for (const [a0, a1] of gaps) { if (a0 > prev) arcs.push([prev, a0]); prev = a1; }
    if (prev < 180) arcs.push([prev, 180]);
    const total = arcs.reduce((t, [x, y]) => t + y - x, 0);
    const out = [];
    for (let i = 0; i < n; i++) {
      let t = ((i + 0.5 + shift) / n) * total;
      for (const [x, y] of arcs) { if (t <= y - x) { out.push((x + t) * deg); break; } t -= y - x; }
    }
    return out;
  };
  const pos = [];
  const a1 = spread(groups[1].length, [[-125, -55], [28, 152]], 0);
  const a2 = spread(groups[2].length, [[-105, -75], [55, 125]], groups[1].length ? 0.5 : 0);
  groups[1].forEach((n, i) => pos.push([n, c + Math.cos(a1[i]) * R1, c + Math.sin(a1[i]) * R1, 20]));
  groups[2].forEach((n, i) => pos.push([n, c + Math.cos(a2[i]) * R2, c + Math.sin(a2[i]) * R2, 20]));
  const lines = s("svg", { width: S, height: S, viewBox: `0 0 ${S} ${S}`, class: `${NS}-radar-lines`, "aria-hidden": "true" });
  const g = s("g", { stroke: "rgba(255,255,255,.32)", "stroke-width": 1.3, "stroke-dasharray": "1 6", "stroke-linecap": "round" });
  for (const [, x, y] of pos) g.append(s("line", { x1: c, y1: c, x2: x, y2: y }));
  lines.append(g);
  wrap.append(lines, h("span", { class: `${NS}-glow` }),
    h("span", { class: `${NS}-sweep`, "aria-hidden": "true" }));
  // 글씨 자리 고르기: 원·다른 글씨와 겹치지 않고 원 밖으로 나가지 않는 쪽
  const ctx = document.createElement("canvas").getContext("2d");
  const mapFont = getComputedStyle(popEl || document.body).fontFamily || "system-ui, sans-serif";
  const textW = (t, px, wt) => { ctx.font = `${wt} ${px}px ${mapFont}`; return Math.ceil(ctx.measureText(t).width * 1.08) + 6; };
  const boxes = [];
  const overlap = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const outside = (bx) => {
    let o = 0;
    for (const [x, y] of [[bx.l, bx.t], [bx.r, bx.t], [bx.l, bx.b], [bx.r, bx.b]]) o += Math.max(0, Math.hypot(x - c, y - c) - 144);
    return o;
  };
  const cw = textW(center.name, 12.5, 700);
  const cbox = { l: c - cw / 2, r: c + cw / 2, t: c + 32, b: c + 48 };
  boxes.push(cbox, { l: c - 26, r: c + 26, t: c - 26, b: c + 26 }, { l: c - 16, r: c + 16, t: c - 48, b: c - 36 },
    { l: c - 16, r: c + 16, t: c + R1 - 7, b: c + R1 + 5 }, { l: c - 16, r: c + 16, t: c + R2 - 7, b: c + R2 + 5 });
  for (const [, x, y, r] of pos) boxes.push({ l: x - r, r: x + r, t: y - r, b: y + r });
  const labels = [];
  for (const [n, x, y, r] of pos) {
    const w = textW(n.name, 11.5, 600), hh = 15, gap = 5;
    const out = x >= c ? 1 : -1;
    const cands = [
      { l: x - w / 2, t: y + r + gap },
      { l: x - w / 2, t: y - r - gap - hh },
      out > 0 ? { l: x + r + gap, t: y - hh / 2 } : { l: x - r - gap - w, t: y - hh / 2 },
      out > 0 ? { l: x - r - gap - w, t: y - hh / 2 } : { l: x + r + gap, t: y - hh / 2 },
    ];
    let best = null;
    cands.forEach((cd, i) => {
      const bx = { l: cd.l, r: cd.l + w, t: cd.t, b: cd.t + hh };
      let score = i * 2 + outside(bx) * 40;
      for (const o of boxes) score += overlap(bx, o) * 3;
      if (!best || score < best.score) best = { bx, score };
    });
    boxes.push(best.bx);
    labels.push([n, best.bx, w]);
  }
  wrap.append(
    h("button", { type: "button", class: `${NS}-rnode is-now`, "aria-label": center.name, title: center.name, style: `left:${c - 26}px;top:${c - 26}px`, onclick: () => pickPlace(center) }, dotIcon(iconKeyFor(center), 27)),
    h("span", { class: `${NS}-rname is-now`, style: `left:${cbox.l}px;top:${cbox.t}px;width:${cw}px` }, center.name),
    h("span", { class: `${NS}-rnow`, style: `left:${c}px;top:${c - 48}px` }, "NOW"));
  const SWEEP = 8;
  pos.forEach(([n, x, y], i) => {
    const theta = ((Math.atan2(y - c, x - c) * 180) / Math.PI + 90 + 360) % 360;
    const delay = (theta / 360) * SWEEP - SWEEP;
    wrap.append(h("button", { type: "button", class: `${NS}-rnode${state.hl === n.id ? " is-hl" : ""}`, "aria-label": n.name, title: n.name,
      style: `left:${x - 20}px;top:${y - 20}px;--blip:${delay.toFixed(2)}s;--boot:${(0.18 + i * 0.06).toFixed(2)}s`, onclick: () => pickPlace(n) }, dotIcon(iconKeyFor(n), 18)));
  });
  for (const [n, bx, w] of labels) {
    wrap.append(h("span", { class: `${NS}-rname${state.hl === n.id ? " is-hl" : ""}`, title: n.name, style: `left:${bx.l}px;top:${bx.t}px;width:${w}px` }, n.name));
  }
  return wrap;
}
// 내 주변: 시안 L2 설계도 (300px, 방 영역 30~290 × 52~272, 복도 142~182)
function planHtml(cur) {
  const target = viewTarget(cur);
  const chain = ancestors(cur.id);
  const building = buildingOf(target);
  const indoor = !!building || isIndoor(target);
  let rooms = childrenOf(target.id).filter((k) => k.kind !== "floor");
  const single = !rooms.length;
  if (single) rooms = [target];
  const L = 24, R = 276, T = 52, B = 272;
  const seed = [...(target.id + target.name)].reduce((t, ch) => (t * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const weight = (r) => /라운지|홀|강당|집무|연구|격납|작전실|회의|식당|훈련|체육|도서|lounge|hall|lab/i.test(r.name) ? 1.6 : /계단|창고|샤워|화장실|탕비|엘리베이터|보관함|stair|storage/i.test(r.name) ? 0.6 : 1;
  const split = (list, from, to) => {
    const tw = list.reduce((t, r) => t + weight(r), 0) || 1;
    let p = from;
    return list.map((r) => { const len = ((to - from) * weight(r)) / tw; const o = { r, a: p, len }; p += len; return o; });
  };
  let cells = [], hall = null, kind = "single";
  if (single) cells = [{ r: rooms[0], x: L, y: T, w: R - L, hgt: B - T, side: null }];
  else {
    const kinds = rooms.length <= 4 ? ["h", "v", "b"] : ["h", "v"];
    kind = kinds[seed % kinds.length];
    // 양쪽 무게가 비슷하도록 나눈다 (큰 방끼리 한쪽에 몰리지 않게), 같은 쪽 안에서는 원래 순서
    const halves = () => {
      const a = [], b = [];
      let wa = 0, wb = 0;
      [...rooms].map((r, i) => ({ r, i })).sort((x, y) => weight(y.r) - weight(x.r) || x.i - y.i).forEach(({ r, i }) => {
        if (wa <= wb) { a.push({ r, i }); wa += weight(r); } else { b.push({ r, i }); wb += weight(r); }
      });
      const ord = (l) => l.sort((x, y) => x.i - y.i).map((o) => o.r);
      return [ord(a), ord(b)];
    };
    if (kind === "h") {
      const CT = 142, CB = 182, [up, down] = halves();
      hall = { x: L, y: CT, w: R - L, h: CB - CT };
      cells = [...split(up, L, R).map((o) => ({ r: o.r, x: o.a, y: T, w: o.len, hgt: CT - T, side: "b" })),
        ...split(down, L, R).map((o) => ({ r: o.r, x: o.a, y: CB, w: o.len, hgt: B - CB, side: "t" }))];
    } else if (kind === "v") {
      const flip = (seed >> 3) & 1, CL = flip ? 140 : 114, CR = CL + 36, [lf, rt] = halves();
      hall = { x: CL, y: T, w: CR - CL, h: B - T };
      cells = [...split(lf, T, B).map((o) => ({ r: o.r, x: L, y: o.a, w: CL - L, hgt: o.len, side: "r" })),
        ...split(rt, T, B).map((o) => ({ r: o.r, x: CR, y: o.a, w: R - CR, hgt: o.len, side: "l" }))];
    } else {
      const top = (seed >> 2) & 1, CY = top ? T : B - 40;
      hall = { x: L, y: CY, w: R - L, h: 40 };
      cells = split(rooms, L, R).map((o) => ({ r: o.r, x: o.a, y: top ? T + 40 : T, w: o.len, hgt: B - T - 40, side: top ? "t" : "b" }));
    }
  }
  const wrap = h("div", { class: `${NS}-plan${indoor ? "" : " is-out"}` }, h("div", { class: `${NS}-plan-grid` }));
  const svg = s("svg", { width: 300, height: 300, viewBox: "0 0 300 300", class: `${NS}-plan-svg`, "aria-hidden": "true" });
  if (hall) svg.append(s("rect", { x: hall.x, y: hall.y, width: hall.w, height: hall.h, fill: "rgba(191,224,255,.05)" }));
  let walls = "";
  const hasStairs = cells.some((c) => /계단|stair/i.test(c.r.name));
  for (const c of cells) {
    const now = chain.some((a) => a.id === c.r.id);
    if (now) svg.append(s("rect", { x: c.x, y: c.y, width: c.w, height: c.hgt, fill: "rgba(201,168,255,.22)" }));
    else if (state.hl === c.r.id) svg.append(s("rect", { x: c.x, y: c.y, width: c.w, height: c.hgt, fill: "rgba(143,184,255,.16)" }));
    if (indoor) walls += `M${c.x} ${c.y}h${c.w}v${c.hgt}h${-c.w}z`;
    else svg.append(s("rect", { x: c.x + 6, y: c.y + 6, width: c.w - 12, height: c.hgt - 12, rx: 10, fill: "rgba(191,224,255,.06)", stroke: "#bfe0ff", "stroke-width": 1.2 }));
    if (now) svg.append(s("rect", indoor ? { x: c.x, y: c.y, width: c.w, height: c.hgt, fill: "none", stroke: "#dcc8ff", "stroke-width": 2 } : { x: c.x + 6, y: c.y + 6, width: c.w - 12, height: c.hgt - 12, rx: 10, fill: "none", stroke: "#dcc8ff", "stroke-width": 2 }));
    if (indoor && /계단|stair/i.test(c.r.name)) {
      if (c.w >= c.hgt) for (let x = Math.max(c.x + 14, c.x + c.w - 80); x < c.x + c.w - 8; x += 11) svg.append(s("line", { x1: x, y1: c.y + 12, x2: x, y2: c.y + c.hgt - 12, stroke: "#bfe0ff", "stroke-width": 1 }));
      else for (let y = Math.max(c.y + 14, c.y + c.hgt - 80); y < c.y + c.hgt - 8; y += 11) svg.append(s("line", { x1: c.x + 12, y1: y, x2: c.x + c.w - 12, y2: y, stroke: "#bfe0ff", "stroke-width": 1 }));
    }
    if (indoor && c.side) {
      const D = 20, gap = { stroke: "rgba(14,38,78,1)", "stroke-width": 3 }, arc = { fill: "none", stroke: "#bfe0ff", "stroke-width": 1 };
      if (c.side === "b" || c.side === "t") {
        const dx = c.x + Math.max(8, Math.min(c.w * 0.4, c.w - D - 8)), Y = c.side === "b" ? c.y + c.hgt : c.y;
        svg.append(s("line", { x1: dx, y1: Y, x2: dx + D, y2: Y, ...gap }),
          s("path", { d: c.side === "b" ? `M${dx} ${Y}L${dx} ${Y - D}A${D} ${D} 0 0 1 ${dx + D} ${Y}` : `M${dx} ${Y}L${dx} ${Y + D}A${D} ${D} 0 0 0 ${dx + D} ${Y}`, ...arc }));
      } else {
        const dy = c.y + Math.max(8, c.hgt - D - 12), X = c.side === "r" ? c.x + c.w : c.x;
        svg.append(s("line", { x1: X, y1: dy, x2: X, y2: dy + D, ...gap }),
          s("path", { d: c.side === "r" ? `M${X} ${dy}L${X - D} ${dy}A${D} ${D} 0 0 0 ${X} ${dy + D}` : `M${X} ${dy}L${X + D} ${dy}A${D} ${D} 0 0 1 ${X} ${dy + D}`, ...arc }));
      }
    }
  }
  // 건물인데 계단 방이 따로 없으면 복도 끝에 계단 표시
  if (indoor && building && hall && !hasStairs) {
    const st = { stroke: "rgba(191,224,255,.7)", "stroke-width": 1 };
    if (hall.w > hall.h) { const x0 = (seed & 1) ? hall.x + 8 : hall.x + hall.w - 52; for (let x = x0; x <= x0 + 44; x += 8) svg.append(s("line", { x1: x, y1: hall.y + 7, x2: x, y2: hall.y + hall.h - 7, ...st })); }
    else { const y0 = (seed & 1) ? hall.y + 8 : hall.y + hall.h - 52; for (let y = y0; y <= y0 + 44; y += 8) svg.append(s("line", { x1: hall.x + 7, y1: y, x2: hall.x + hall.w - 7, y2: y, ...st })); }
  }
  if (walls) svg.insertBefore(s("path", { d: walls, fill: "none", stroke: "#bfe0ff", "stroke-width": 1.6, "stroke-linecap": "square" }), svg.firstChild?.nextSibling || null);
  wrap.append(svg);
  for (const c of cells) {
    const now = chain.some((a) => a.id === c.r.id);
    const lbl = h("button", { type: "button", class: `${NS}-plbl${now ? " is-now" : ""}`, style: `left:${c.x + c.w / 2}px;top:${c.y + c.hgt / 2}px;max-width:${c.w - 10}px`, title: c.r.name, onclick: () => pickPlace(c.r) },
      now ? h("span", { class: `${NS}-plbl-now` }, "NOW") : null, c.r.name);
    wrap.append(lbl);
  }
  let code = "";
  if (building && target.kind === "floor") code = floorCodes(childrenOf(building.id).filter((l) => l.kind === "floor")).get(target.id) || "";
  wrap.append(h("span", { class: `${NS}-plan-tag`, style: "left:12px" }, `${code ? code + " · " : ""}${indoor ? "BLUEPRINT" : "MAP"}`),
    h("span", { class: `${NS}-plan-tag`, style: "right:12px" }, "N↑"));
  return wrap;
}
function tabBtn(id, label, icon) {
  return h("button", { type: "button", role: "tab", "aria-selected": String(state.tab === id), class: `${NS}-tab`, onclick: () => {
    if (state.tab === id) return;
    state.morph = id === "local" ? "to-plan" : "to-round";
    state.tab = id;
    state.peekId = null;
    state.hl = null;
    renderMap();
  } }, icon, label);
}
function iconTile(loc, now) {
  return h("span", { class: `${NS}-tile${now ? " is-now" : ""}` }, dotIcon(iconKeyFor(loc), 16));
}
function row(loc, meta, opts = {}) {
  const isNow = !!opts.now;
  return h("button", {
    type: "button",
    class: `${NS}-row${isNow ? " is-now" : ""}${state.selected === loc.id ? " is-sel" : ""}`,
    onclick: () => (opts.onPick ? opts.onPick(loc) : openFull(loc.id)),
  },
  iconTile(loc, isNow),
  h("span", { class: `${NS}-row-text` },
    h("span", { class: `${NS}-row-name` }, loc.name),
    opts.sub === false ? null : h("span", { class: `${NS}-row-sub` }, opts.sub || KIND_LABEL[loc.kind] || "")),
  isNow ? h("span", { class: `${NS}-nowdot` }, "NOW") : h("span", { class: `${NS}-row-meta` }, meta ?? ""));
}
function cardHead(scope, opts = {}) {
  const parent = scope.parentId ? byId(scope.parentId) : null;
  return h("div", { class: `${NS}-card-head` },
    opts.onBack && parent ? h("button", { type: "button", class: `${NS}-back`, "aria-label": `${parent.name}(으)로`, onclick: opts.onBack }, "‹") : null,
    h("div", { class: `${NS}-card-title` },
      parent ? h("span", { class: `${NS}-crumb` }, `${parent.name} ›`) : null,
      h("strong", {}, dotIcon(iconKeyFor(scope), 16), scope.name)));
}
// 전체 지도: 내가 들어 있는 '구역'(방이면 그 건물)을 가운데 두고, 같은 단계의 이웃 장소를 둘레에
function worldView(cur) {
  const chain = ancestors(cur.id);
  let ai = chain.length - 1;
  while (ai > 0 && (chain[ai].kind === "room" || chain[ai].kind === "floor")) ai--;
  let scope = chain[ai - 1] || chain[ai];
  if (state.scopeId && byId(state.scopeId)) scope = byId(state.scopeId);
  const nodes = childrenOf(scope.id);
  const mine = nodes.find((n) => chain.some((a) => a.id === n.id)) || null;
  const linked = (x, y) => (x.links || []).some((l) => l.targetId === y.id && l.state !== "hidden") || (y.links || []).some((l) => l.targetId === x.id && l.state !== "hidden");
  const dist = (n) => (mine ? (linked(mine, n) ? 1 : Math.max(1, steps(mine.id, n.id))) : 1);
  return { scope, nodes, mine, dist };
}
function worldScope(cur) {
  return worldView(cur).scope;
}
function worldList(cur) {
  const v = worldView(cur);
  const back = () => { state.scopeId = v.scope.parentId; renderMap(); };
  const rows = v.nodes.slice(0, 40).map((n) => row(n, n === v.mine ? "" : `${v.dist(n)}단계`, { now: n === v.mine }));
  return h("div", { class: `${NS}-list` },
    cardHead(v.scope, { onBack: v.scope.parentId ? back : null }),
    h("div", { class: `${NS}-label` }, "장소"),
    h("div", { class: `${NS}-list-body` }, rows.length ? rows : h("div", { class: `${NS}-hint` }, "등록된 장소 없음")));
}
// 장소를 고르면 카드 아래에서 올라오는 작은 정보 메모 (설명 · 연결 · 이동)
function placeNote(cur) {
  const sel = state.hl && byId(state.hl);
  if (!sel) return null;
  const chain = ancestors(cur.id);
  const here = chain.some((a) => a.id === sel.id);
  const links = (sel.links || []).filter((l) => l.state !== "hidden").map((l) => byId(l.targetId)?.name).filter(Boolean);
  const close = () => { state.hl = null; renderMap(); };
  const dist = !here && state.tab === "world" ? worldView(cur).dist(sel) : null;
  return h("aside", { class: `${NS}-note`, role: "region", "aria-label": `${sel.name} 정보` },
    h("div", { class: `${NS}-note-head` },
      h("span", { class: `${NS}-note-tile` }, dotIcon(iconKeyFor(sel), 20)),
      h("div", { class: `${NS}-note-ttl` },
        h("p", { class: `${NS}-note-kind` }, KIND_LABEL[sel.kind] || "장소", here ? h("b", { class: `${NS}-note-here` }, "NOW") : dist ? h("span", {}, ` · ${dist}단계`) : null),
        h("p", { class: `${NS}-note-name` }, sel.name)),
      h("button", { type: "button", class: `${NS}-note-x`, "aria-label": "정보 닫기", onclick: close }, lucide("close"))),
    h("div", { class: `${NS}-cdiv` }),
    h("div", { class: `${NS}-note-body` },
      sel.description ? h("p", { class: `${NS}-note-desc` }, sel.description) : h("p", { class: `${NS}-note-desc is-empty` }, "등록된 설명 없음"),
      links.length ? h("p", { class: `${NS}-clabel ${NS}-note-lbl` }, "LINKED") : null,
      links.length ? h("div", { class: `${NS}-note-links` }, links.map((n) => h("span", {}, n))) : null),
    here ? null : h("div", { class: `${NS}-card-foot` },
      h("button", { type: "button", class: `${NS}-pillbtn`, title: locationRow() ? "스토리 위치 이동 예약 · 다음 행동 전송 시 반영" : "", onclick: () => {
        closePop();
        if (!queueMove(sel)) prefill(`(${sel.name}(으)로 이동한다)`);
        else document.querySelector("[data-chat-input-container] textarea")?.focus();
      } }, lucide("go"), "여기로 이동")));
}
// 내 주변 창에서 '보고 있는' 장소: 다른 층을 누르면 그 층 설계도를 잠깐 보여 준다
function viewTarget(cur) {
  const p = state.peekId && byId(state.peekId);
  return p || localTarget(cur);
}
function pickPlace(loc) {
  // 크게 보기로 튀지 않고, 이 창 안에서 고르기만 한다. 안쪽 장소가 있으면 한 단계 들어가서 보여 준다.
  if (state.tab === "world" && childrenOf(loc.id).length) {
    state.scopeId = loc.id;
    state.hl = null;
  } else {
    state.hl = state.hl === loc.id ? null : loc.id;
  }
  renderMap();
}
function localTarget(cur) {
  return childrenOf(cur.id).length ? cur : (cur.parentId ? byId(cur.parentId) : cur);
}
function exitsOf(target) {
  const out = [];
  for (const link of target.links || []) {
    if (link.state === "hidden") continue;
    const dest = byId(link.targetId);
    if (dest) out.push({ dest, label: link.label || "", blocked: link.state === "blocked" });
  }
  if (target.parentId && !out.length) {
    const p = byId(target.parentId);
    if (p) out.push({ dest: p, label: "밖으로", blocked: false });
  }
  return out;
}
function localList(cur) {
  const target = localTarget(cur);
  const chain = ancestors(cur.id);
  const indoor = isIndoor(target) || target.kind === "building";
  if (indoor) {
    const building = [...ancestors(target.id)].reverse().find((l) => l.kind === "building") || target;
    const floors = childrenOf(building.id).filter((l) => l.kind === "floor");
    const rooms = childrenOf(target.id).filter((l) => l.kind !== "floor");
    return h("div", { class: `${NS}-list` },
      cardHead(target),
      floors.length ? h("div", { class: `${NS}-label` }, "층") : null,
      floors.length ? h("div", { class: `${NS}-list-body ${NS}-floors` }, floors.map((f) => row(f, "", { now: chain.some((a) => a.id === f.id), sub: false }))) : null,
      rooms.length ? h("div", { class: `${NS}-label` }, "이 층의 방") : null,
      rooms.length ? h("div", { class: `${NS}-list-body` }, rooms.map((r) => row(r, "", { now: r.id === cur.id, sub: false }))) : null);
  }
  const kids = childrenOf(target.id);
  const exits = exitsOf(target);
  return h("div", { class: `${NS}-list` },
    cardHead(target),
    h("div", { class: `${NS}-label` }, "안쪽 장소"),
    h("div", { class: `${NS}-list-body` }, kids.length ? kids.map((k) => row(k, "", { now: chain.some((a) => a.id === k.id), sub: false })) : h("div", { class: `${NS}-hint` }, "안쪽 장소 없음 · 월드맵 편집에서 확장 가능")),
    exits.length ? h("div", { class: `${NS}-label` }, "나가는 길") : null,
    exits.length ? h("div", { class: `${NS}-list-body ${NS}-floors` }, exits.map((e) => row(e.dest, e.blocked ? "막힘" : (e.label || "출구"), { sub: false }))) : null);
}

// 원형 레이더
function radarSvg(cur, size, opts = {}) {
  const v = worldView(cur);
  const c = size / 2;
  const R1 = size * 0.27;
  const R2 = size * 0.42;
  const svg = s("svg", { viewBox: `0 0 ${size} ${size}`, width: size, height: size, class: `${NS}-svg ${NS}-radar`, role: "img", "aria-label": "전체 지도" });
  const pid = `${NS}-dots-${size}`;
  svg.append(s("defs", {}, s("pattern", { id: pid, width: 14, height: 14, patternUnits: "userSpaceOnUse" }, s("circle", { cx: 7, cy: 7, r: 0.9, class: `${NS}-griddot` }))));
  svg.append(s("circle", { cx: c, cy: c, r: c - 1, class: `${NS}-radar-bg` }), s("circle", { cx: c, cy: c, r: c - 1, fill: `url(#${pid})` }));
  svg.append(s("circle", { cx: c, cy: c, r: size * 0.13, class: `${NS}-ring is-inner` }), s("circle", { cx: c, cy: c, r: R1, class: `${NS}-ring` }), s("circle", { cx: c, cy: c, r: R2, class: `${NS}-ring` }));
  svg.append(s("text", { x: c, y: 14, "text-anchor": "middle", class: `${NS}-ringlbl` }, "N"));
  svg.append(s("text", { x: c + R1 * 0.62, y: c - R1 * 0.8, class: `${NS}-ringlbl` }, "1단계"), s("text", { x: c + R2 * 0.6, y: c - R2 * 0.82, class: `${NS}-ringlbl` }, "2단계"));
  const center = v.mine || v.scope;
  const others = v.nodes.filter((n) => n !== v.mine).slice(0, 12);
  const pick = (l) => (opts.onPick ? opts.onPick(l) : openFull(l.id));
  const ring = new Map([[1, []], [2, []]]);
  for (const n of others) ring.get(Math.min(2, v.dist(n))).push(n);
  const pos = new Map([[center.id, [c, c]]]);
  for (const [d, list] of ring) {
    const r = d === 1 ? R1 : R2;
    const start = d === 1 ? -Math.PI / 5 : Math.PI * 0.62;
    list.forEach((n, i) => {
      const ang = start + (i / Math.max(1, list.length)) * Math.PI * 2;
      pos.set(n.id, [c + Math.cos(ang) * r, c + Math.sin(ang) * r]);
    });
  }
  const links = s("g");
  if (state.selected && pos.has(state.selected) && state.selected !== center.id) {
    const [x, y] = pos.get(state.selected);
    links.append(s("line", { x1: c, y1: c, x2: x, y2: y, class: `${NS}-route` }));
  }
  svg.append(links);
  const nodeR = Math.max(15, size * 0.058);
  for (const n of others) {
    const [x, y] = pos.get(n.id);
    const g = s("g", { class: `${NS}-node${state.selected === n.id ? " is-sel" : ""}`, tabindex: "0", role: "button", "aria-label": n.name });
    g.append(s("circle", { cx: x, cy: y, r: nodeR, class: `${NS}-node-bg` }));
    const ic = dotIcon(iconKeyFor(n), nodeR * 1.05);
    ic.setAttribute("x", x - nodeR * 0.525); ic.setAttribute("y", y - nodeR * 0.525);
    g.append(ic, s("text", { x, y: y + nodeR + 14, "text-anchor": "middle", class: `${NS}-lbl` }, n.name));
    g.addEventListener("click", () => pick(n));
    svg.append(g);
  }
  const cR = nodeR * 1.4;
  const cg = s("g", { class: `${NS}-node is-now`, tabindex: "0", role: "button", "aria-label": `${center.name} · 지금 위치` });
  cg.append(s("circle", { cx: c, cy: c, r: cR + 7, class: `${NS}-now-halo` }), s("circle", { cx: c, cy: c, r: cR, class: `${NS}-node-bg is-now` }));
  const cic = dotIcon(iconKeyFor(center), cR * 1.05);
  cic.setAttribute("x", c - cR * 0.525); cic.setAttribute("y", c - cR * 0.525);
  cg.append(cic,
    s("text", { x: c, y: c - cR - 12, "text-anchor": "middle", class: `${NS}-nowlbl` }, "NOW"),
    s("text", { x: c, y: c + cR + 17, "text-anchor": "middle", class: `${NS}-lbl now` }, center.name));
  cg.addEventListener("click", () => pick(center));
  svg.append(cg);
  return svg;
}

// 내 주변: 건물 안은 설계도, 바깥은 약도
function localSvg(cur, size, opts = {}) {
  const target = localTarget(cur);
  const indoor = isIndoor(target) || target.kind === "building";
  const kids = childrenOf(target.id).filter((k) => !(indoor && k.kind === "floor" && childrenOf(target.id).some((x) => x.kind !== "floor")));
  const svg = s("svg", { viewBox: `0 0 ${size} ${size}`, width: size, height: size, class: `${NS}-svg ${indoor ? "is-plan" : "is-street"}`, role: "img", "aria-label": "내 주변" });
  const pad = size * 0.1;
  const inner = size - pad * 2;
  svg.append(s("rect", { x: 0, y: 0, width: size, height: size, rx: 18, class: `${NS}-local-bg` }));
  const grid = s("g", { class: `${NS}-grid` });
  for (let i = 1; i < 12; i++) {
    const v = (size / 12) * i;
    grid.append(s("line", { x1: v, y1: 0, x2: v, y2: size }), s("line", { x1: 0, y1: v, x2: size, y2: v }));
  }
  svg.append(grid);
  svg.append(s("text", { x: 12, y: 16, class: `${NS}-bp-lbl` }, `${indoor ? "BLUEPRINT" : "MAP"} · ${target.name}`.slice(0, 34)),
    s("text", { x: size - 12, y: 16, "text-anchor": "end", class: `${NS}-bp-lbl` }, "N↑"));
  const pick = (l) => (opts.onPick ? opts.onPick(l) : openFull(l.id));
  const n = kids.length;
  const perSide = Math.max(1, Math.ceil(n / 2));
  const corridor = inner * 0.16;
  const cellW = inner / perSide;
  const cellH = (inner - corridor) / 2;
  const top = pad;
  const midY = pad + cellH;
  if (indoor) {
    const walls = s("g", { class: `${NS}-walls` });
    walls.append(s("rect", { x: pad, y: pad, width: inner, height: inner, class: `${NS}-outer` }));
    svg.append(walls);
  } else {
    svg.append(s("rect", { x: pad, y: pad, width: inner, height: inner, rx: 18, class: `${NS}-area` }));
    svg.append(s("rect", { x: pad, y: midY, width: inner, height: corridor, class: `${NS}-road` }));
  }
  if (!n) {
    svg.append(s("rect", { x: pad + inner * 0.25, y: pad + inner * 0.3, width: inner * 0.5, height: inner * 0.4, rx: indoor ? 0 : 10, class: `${NS}-block is-now` }));
    svg.append(s("text", { x: size / 2, y: size / 2 + 4, "text-anchor": "middle", class: `${NS}-lbl now` }, target.name));
  }
  if (indoor && n) {
    svg.append(s("line", { x1: pad, y1: midY, x2: pad + inner, y2: midY, class: `${NS}-wall` }), s("line", { x1: pad, y1: midY + corridor, x2: pad + inner, y2: midY + corridor, class: `${NS}-wall` }));
    for (let col = 1; col < perSide; col++) {
      const x = pad + col * cellW;
      svg.append(s("line", { x1: x, y1: pad, x2: x, y2: midY, class: `${NS}-wall` }), s("line", { x1: x, y1: midY + corridor, x2: x, y2: pad + inner, class: `${NS}-wall` }));
    }
  }
  kids.forEach((k, i) => {
    const side = i % 2;
    const col = Math.floor(i / 2);
    const x = pad + col * cellW;
    const y = side === 0 ? top : midY + corridor;
    const isNow = ancestors(cur.id).some((a) => a.id === k.id);
    const sel = state.selected === k.id;
    const g = s("g", { class: `${NS}-mark${sel ? " is-sel" : ""}`, tabindex: "0" });
    if (indoor) {
      g.append(s("rect", { x: x + 1, y: y + 1, width: cellW - 2, height: cellH - 2, class: `${NS}-room${isNow ? " is-now" : ""}${k.kind === "floor" ? " is-stairs" : ""}` }));
      // 문: 복도 쪽 벽을 끊고 ¼ 원 여닫이
      const dx = x + cellW / 2 - 9;
      const dy = side === 0 ? y + cellH - 1 : y + 1;
      g.append(s("line", { x1: dx, y1: dy, x2: dx + 18, y2: dy, class: `${NS}-door-gap` }));
      const sweep = side === 0 ? `M ${dx} ${dy} L ${dx} ${dy - 18} A 18 18 0 0 1 ${dx + 18} ${dy}` : `M ${dx} ${dy} L ${dx} ${dy + 18} A 18 18 0 0 0 ${dx + 18} ${dy}`;
      g.append(s("path", { d: sweep, class: `${NS}-door` }));
    } else {
      g.append(s("rect", { x: x + 6, y: y + 6, width: cellW - 12, height: cellH - 12, rx: 8, class: `${NS}-block${isNow ? " is-now" : ""}` }));
    }
    const ty = y + cellH / 2 + (isNow ? -2 : 4);
    g.append(s("text", { x: x + cellW / 2, y: ty, "text-anchor": "middle", class: `${NS}-lbl${isNow ? " now" : ""}` }, k.name.length > 9 ? `${k.name.slice(0, 8)}…` : k.name));
    if (isNow) g.append(s("text", { x: x + cellW / 2, y: ty + 14, "text-anchor": "middle", class: `${NS}-now-tag` }, "NOW"));
    g.addEventListener("click", () => pick(k));
    svg.append(g);
  });
  if (!indoor) {
    const exits = exitsOf(target).slice(0, 4);
    const spots = [[size - 4, size / 2, 0], [4, size / 2, 180], [size / 2, 4, -90], [size / 2, size - 4, 90]];
    exits.forEach((e, i) => {
      const [x, y, rot] = spots[i];
      const g = s("g", { class: `${NS}-exit${e.blocked ? " is-blocked" : ""}`, tabindex: "0" });
      g.append(s("path", { d: "M -10 -6 L 0 0 L -10 6", transform: `translate(${x},${y}) rotate(${rot})`, class: `${NS}-arrow` }));
      const lx = rot === 0 ? x - 16 : rot === 180 ? x + 16 : x;
      const ly = rot === -90 ? y + 18 : rot === 90 ? y - 12 : y - 10;
      g.append(s("text", { x: lx, y: ly, "text-anchor": rot === 0 ? "end" : rot === 180 ? "start" : "middle", class: `${NS}-exit-lbl` }, e.label || e.dest.name));
      g.addEventListener("click", () => pick(e.dest));
      svg.append(g);
    });
  }
  return svg;
}

// ── 크게 보기 ──
function openFull(selectedId) {
  const cur = currentLoc();
  if (!cur) return;
  state.selected = selectedId || null;
  state.fullList = false;
  closePop();
  state.full = true;
  fullEl?.remove();
  fullEl = h("div", { class: `${NS}-full`, role: "dialog", "aria-modal": "true", "aria-label": "크게 보기", onclick: (e) => { if (e.target === fullEl) closeFull(); } });
  document.body.append(fullEl);
  renderFull();
}
function closeFull() {
  state.full = false;
  fullEl?.remove();
  fullEl = null;
}
function renderFull() {
  if (!fullEl) return;
  const cur = currentLoc();
  if (!cur) return;
  const world = state.tab === "world";
  const v = worldView(cur);
  const scope = world ? v.scope : localTarget(cur);
  const nodes = world ? v.nodes : childrenOf(scope.id).filter((k) => k.kind !== "floor" || !buildingOf(scope));
  const sel = byId(state.selected) || v.mine || cur;
  const parent = scope.parentId ? byId(scope.parentId) : null;
  const pick = (l) => { state.selected = l.id; renderFull(); };
  const back = world && parent ? () => { state.scopeId = parent.id; state.selected = null; renderFull(); } : null;

  // 왼쪽: 제목
  const head = h("div", { class: `${NS}-f-head` },
    parent ? h("button", { type: "button", class: `${NS}-f-crumb`, disabled: !back, onclick: back || null }, h("span", { class: `${NS}-f-crumbbtn` }, lucide("back")), parent.name) : null,
    h("h2", { class: `${NS}-f-title` }, scope.name),
    h("div", { class: `${NS}-f-line` }),
    h("p", { class: `${NS}-f-count` }, `이 안의 장소 ${nodes.length}곳`));

  // 가운데: 지도 또는 목록
  let stage;
  if (state.fullList) {
    stage = h("div", { class: `${NS}-f-list` }, nodes.map((n) => placeRow(n, { now: world ? n === v.mine : ancestors(cur.id).some((a) => a.id === n.id), meta: world && n !== v.mine ? `${v.dist(n)}단계` : "" })));
    stage.querySelectorAll(`.${NS}-prow`).forEach((el, i) => { el.onclick = () => pick(nodes[i]); if (nodes[i].id === sel.id) el.classList.add("is-sel"); });
  } else if (world) {
    stage = fullGraph(v, sel, pick);
  } else {
    stage = h("div", { class: `${NS}-f-planwrap` }, planHtml(cur));
    stage.querySelectorAll(`.${NS}-plbl`).forEach((el) => {
      const loc = nodes.find((n) => el.textContent.endsWith(n.name)) || null;
      if (loc) el.onclick = () => pick(loc);
    });
  }
  const viewToggle = h("div", { class: `${NS}-f-toggle` },
    h("button", { type: "button", "aria-label": "지도로 보기", "aria-pressed": String(!state.fullList), onclick: () => { state.fullList = false; renderFull(); } }, lucide("map")),
    h("button", { type: "button", "aria-label": "목록으로 보기", "aria-pressed": String(!!state.fullList), onclick: () => { state.fullList = true; renderFull(); } }, listIcon()),
    nativeMapButton() ? h("button", { type: "button", "aria-label": "마리나라 월드맵 편집 창 열기", title: "월드맵 편집", onclick: openNativeMap }, nativeMapIcon()) : null);
  const tabs = h("div", { class: `${NS}-f-tabs`, role: "tablist" },
    ...[["world", "전체 지도"], ["local", "내 주변"]].map(([id, label]) =>
      h("button", { type: "button", role: "tab", "aria-selected": String(state.tab === id), onclick: () => { state.tab = id; state.selected = null; renderFull(); } }, label)));

  // 오른쪽: 고른 장소
  const route = treePath(cur.id, sel.id);
  const inside = ancestors(cur.id).some((a) => a.id === sel.id) && sel.id !== cur.id;
  const here = sel.id === cur.id;
  const links = (sel.links || []).filter((l) => l.state !== "hidden").map((l) => byId(l.targetId)?.name).filter(Boolean);
  const canEnter = !here && childrenOf(sel.id).length > 0;
  const actions = here
    ? [h("p", { class: `${NS}-f-note` }, "현재 위치")]
    : [
        inside ? h("p", { class: `${NS}-f-note` }, `현재 이 안의 ${cur.name}`)
          : h("button", { type: "button", class: `${NS}-f-go`, onclick: () => prefill(`(${sel.name}(으)로 이동한다)`) }, boltIcon(), "바로 이동"),
        h("div", { class: `${NS}-f-sub` },
          !inside && route.length > 2 ? h("button", { type: "button", onclick: () => prefill(`(${route[1].name}(으)로 향한다)`) }, "한 단계씩") : null,
          canEnter ? h("button", { type: "button", onclick: () => prefill(`(${sel.name} 안으로 들어간다)`) }, "안으로 들어가기") : null),
      ];
  const panel = h("aside", { class: `${NS}-f-panel` },
    h("button", { type: "button", class: `${NS}-f-close`, "aria-label": "닫기", onclick: closeFull }, "✕"),
    h("div", { class: `${NS}-f-hero` },
      h("p", { class: `${NS}-f-kind` }, dotIcon(iconKeyFor(sel), 14), KIND_LABEL[sel.kind] || ""),
      h("h3", { class: `${NS}-f-name` }, sel.name)),
    h("div", { class: `${NS}-f-body` },
      sel.description ? h("p", { class: `${NS}-f-desc` }, sel.description) : null,
      route.length > 1 ? h("p", { class: `${NS}-clabel` }, `ROUTE · ${route.length - 1}`) : null,
      route.length > 1 ? h("ol", { class: `${NS}-f-route` }, route.map((l, i) => h("li", { class: i === 0 ? "is-from" : i === route.length - 1 ? "is-to" : "" }, l.name, i === 0 ? h("b", {}, "NOW") : null))) : null,
      links.length ? h("p", { class: `${NS}-f-links` }, `연결 · ${links.join(", ")}`) : null,
      h("span", { class: `${NS}-grow` }),
      ...actions,
      !here && !inside ? h("p", { class: `${NS}-f-hint` }, "버튼을 누르면 입력창에 이동 문장 입력 · 전송은 직접") : null));

  fullEl.replaceChildren(h("div", { class: `${NS}-f-left` }, head, stage, viewToggle, tabs), panel);
}
function listIcon() {
  const svg = s("svg", { viewBox: "0 0 24 24", width: 14, height: 14, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "aria-hidden": "true" });
  svg.append(s("path", { d: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" }));
  return svg;
}
function boltIcon() {
  const svg = s("svg", { viewBox: "0 0 24 24", width: 15, height: 15, fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linejoin": "round", "aria-hidden": "true" });
  svg.append(s("path", { d: "M13 2L4 14h7l-1 8 9-12h-7z" }));
  return svg;
}
function fullGraph(v, sel, pick) {
  const wrap = h("div", { class: `${NS}-f-graph` });
  const center = v.mine || v.scope;
  const others = v.nodes.filter((n) => n !== v.mine).slice(0, 14);
  const W = 1000, H = 600;
  const pos = new Map([[center.id, [W / 2, H * 0.3]]]);
  others.forEach((n, i) => {
    const ang = Math.PI * (0.15 + (others.length === 1 ? 0.35 : (0.7 * i) / Math.max(1, others.length - 1)));
    const r = 300 + (v.dist(n) > 1 ? 40 : 0);
    pos.set(n.id, [W / 2 - Math.cos(ang) * r * 1.15, H * 0.3 + Math.sin(ang) * r]);
  });
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: `${NS}-f-lines`, preserveAspectRatio: "xMidYMid meet", "aria-hidden": "true" });
  const drawn = new Set();
  const all = [center, ...others];
  for (const a of all) {
    const targets = (a.links || []).filter((l) => l.state !== "hidden").map((l) => l.targetId);
    if (a === center) others.forEach((o) => targets.push(o.id));
    for (const t of targets) {
      if (!pos.has(t) || t === a.id) continue;
      const key = [a.id, t].sort().join("|");
      if (drawn.has(key)) continue;
      drawn.add(key);
      const [x1, y1] = pos.get(a.id), [x2, y2] = pos.get(t);
      svg.append(s("line", { x1, y1, x2, y2 }));
    }
  }
  wrap.append(svg);
  for (const n of all) {
    const [x, y] = pos.get(n.id);
    const now = n === center && !!v.mine;
    const node = h("button", { type: "button", class: `${NS}-f-node${now ? " is-now" : ""}${n.id === sel.id ? " is-sel" : ""}`, style: `left:${(x / W) * 100}%;top:${(y / H) * 100}%`, onclick: () => pick(n) },
      now ? h("span", { class: `${NS}-f-nowchip` }, "NOW") : null,
      h("span", { class: `${NS}-f-disc` }, dotIcon(iconKeyFor(n), now ? 32 : 28)),
      h("span", { class: `${NS}-f-lbl` }, n.name));
    wrap.append(node);
  }
  return wrap;
}
function prefill(text) {
  const ta = state.root?.querySelector("textarea[data-chat-composer]") || document.querySelector('textarea[data-chat-composer="true"]');
  if (!ta) return;
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
  setter.call(ta, ta.value ? `${ta.value} ${text}` : text);
  ta.dispatchEvent(new Event("input", { bubbles: true }));
  closeFull();
  ta.focus();
}


// ── 위젯 다듬기 (게이지 → 숫자 + 가는 막대, 숫자 → 한 줄, 유대도 → 초상화 줄, 목록 → 점 목록) ──
const bondMemory = new Map();
const avatarCache = new Map();
const avatarPending = new Set();
const expandedBonds = new Set();
const npcAvatars = new Map();
let npcFetchedAt = 0;
let npcChatId = null;
function normName(n) { return String(n || "").trim().toLowerCase(); }
function matchKey(v) { return typeof v === "string" ? v.normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/gu, " ") : ""; }
function fileKey(src) { return String(src || "").split("?")[0].split("/").pop().toLowerCase(); }
let chatCards = [];
// 최근에 말한 인물 (대사창 이름 · 사이드 채팅): 이번 턴과 바로 전 턴에 말했으면 장면에 있는 것으로 본다
const spokeAt = new Map(); // name key -> turn index
let turnIdx = 0, lastTurnKey = null;
function noteSpeakers() {
  const tk = typeof bondTurn === "function" ? bondTurn() : "?";
  if (tk !== lastTurnKey) { if (lastTurnKey !== null) turnIdx++; lastTurnKey = tk; }
  for (const el of document.querySelectorAll("[data-chat-mode='game'] .experience-dialogue-speaker, [data-chat-mode='game'] .experience-side-line .mgu-sname")) {
    const k = matchKey(el.textContent);
    if (k && !/^(dialogue|나레이션|narration|narrator|gm)$/i.test(k)) spokeAt.set(k, turnIdx);
  }
}
const charTitles = new Map();
let chatCardsFor = null;
// 지금 장면에 있는 인물 → 카드 id · 이름 · 사진 파일 모음 (마리나라가 쓰는 맞추기 규칙과 같게: id, ':cast:' 앞 id, 이름, 별명)
function presentKeys() {
  const list = Array.isArray(state.game?.presentCharacters) ? state.game.presentCharacters : [];
  const ids = new Set(), names = new Set(), files = new Set();
  for (const p of list) {
    if (!p || typeof p !== "object") continue;
    const cid = typeof p.characterId === "string" ? p.characterId.trim().toLowerCase() : "";
    const cast = cid.includes(":cast:") ? cid.slice(0, cid.indexOf(":cast:")) : "";
    const nk = matchKey(p.name);
    const f = fileKey(p.avatarPath || p.avatarUrl);
    if (nk) names.add(nk);
    if (f) files.add(f);
    for (const card of chatCards) {
      if (card.id === cid || card.id === cast || (nk && card.names.has(nk)) || card.names.has(matchKey(p.characterId)) || (f && card.file === f)) {
        ids.add(card.id);
        for (const n of card.names) names.add(n);
        if (card.file) files.add(card.file);
      }
    }
  }
  return { count: list.length, names, files, shown: list.map((p) => p?.name).filter(Boolean) };
}
async function refreshNpcAvatars() {
  const chatId = state.chatId;
  if (!chatId || (chatId === npcChatId && Date.now() - npcFetchedAt < 30000)) return;
  npcChatId = chatId;
  npcFetchedAt = Date.now();
  const chat = await getJson(`/chats/${encodeURIComponent(chatId)}`).catch(() => null);
  let meta = chat?.metadata ?? chat?.chat?.metadata;
  if (typeof meta === "string") { try { meta = JSON.parse(meta); } catch { meta = null; } }
  // 이 채팅에 붙은 캐릭터 카드: 이름 + 별명 + 사진 파일 (장면 인물 맞추기용)
  let ids = chat?.characterIds ?? chat?.chat?.characterIds;
  if (typeof ids === "string") { try { ids = JSON.parse(ids); } catch { ids = []; } }
  // 게임 파티 멤버도 함께 (마리나라가 파티 창에 쓰는 목록)
  const partyIds = Array.isArray(meta?.gamePartyCharacterIds) ? meta.gamePartyCharacterIds : Array.isArray(meta?.gameSetupConfig?.partyCharacterIds) ? meta.gameSetupConfig.partyCharacterIds : [];
  ids = [...new Set([...(Array.isArray(ids) ? ids : []), ...partyIds].filter((x) => typeof x === "string" && x.trim()))];
  if (Array.isArray(ids) && chatCardsFor !== chatId) {
    chatCardsFor = chatId;
    const cards = [];
    for (const id of ids.slice(0, 40)) {
      const c = await getJson(`/characters/${encodeURIComponent(id)}`).catch(() => null);
      if (!c) continue;
      const row = c.character || c;
      let data = row.data;
      if (typeof data === "string") { try { data = JSON.parse(data); } catch { data = null; } }
      const names = [data?.name, row.name, ...(Array.isArray(data?.nameAliases) ? data.nameAliases : []), ...(Array.isArray(data?.name_aliases) ? data.name_aliases : []),
        ...(Array.isArray(data?.extensions?.nameAliases) ? data.extensions.nameAliases : [])].map(matchKey).filter(Boolean);
      // 캐릭터 카드의 얼굴 자르기는 카드 안 extensions.avatarCrop에 들어 있다 (문자열로 두 번 감싸인 경우도 있음)
      const crop = normCrop(data?.extensions?.avatarCrop ?? row.avatarCrop ?? data?.avatarCrop);
      cards.push({ id: String(row.id || id).toLowerCase(), names: new Set(names), file: fileKey(row.avatarPath || row.avatarUrl || data?.avatar), src: row.avatarUrl || row.avatarPath || null, crop });
    }
    chatCards = cards;
    try { enhanceSideLines(); } catch {}
  }
  // 게임 캐릭터 카드의 '직업/역할(class)' → 이름표 직함
  if (Array.isArray(meta?.gameCharacterCards)) {
    charTitles.clear();
    for (const c of meta.gameCharacterCards) if (c?.name && typeof c.class === "string" && c.class.trim()) charTitles.set(matchKey(c.name), c.class.trim());
  }
  const npcs = Array.isArray(meta?.gameNpcs) ? meta.gameNpcs : [];
  let added = false;
  for (const npc of npcs) {
    if (npc?.name && npc.avatarUrl && npcAvatars.get(normName(npc.name)) !== npc.avatarUrl) {
      npcAvatars.set(normName(npc.name), npc.avatarUrl);
      added = true;
    }
  }
  if (added) enhanceWidgets();
}
function lookupAvatar(name) {
  const key = normName(name);
  // 1) 게임에 등록된 NPC의 사진
  if (npcAvatars.has(key)) return npcAvatars.get(key);
  // 2) 이미 찾은 사진
  if (avatarCache.get(key)) return avatarCache.get(key);
  // 3) 화면 어딘가(등장인물 창, 대사창 등)에 같은 이름으로 떠 있는 사진
  const img = [...document.querySelectorAll("img[alt]")].find((el) => normName(el.alt) === key && el.src && !el.closest(`.${NS}-wbody, .experience-side-line, .mari-game-narration-surface`) && !el.hasAttribute(`data-${NS}-pfp`));
  if (img) {
    avatarCache.set(key, img.src);
    return img.src;
  }
  // 4) 캐릭터 라이브러리 (한 번만 찾아본다)
  if (!avatarPending.has(key)) {
    avatarPending.add(key);
    getJson(`/characters?search=${encodeURIComponent(name)}&limit=10`).then((res) => {
      const list = Array.isArray(res) ? res : res?.items || res?.characters || res?.data || res?.rows || [];
      const hit = list.find((c) => {
        let data = c?.data;
        if (typeof data === "string") { try { data = JSON.parse(data); } catch { data = null; } }
        return normName(data?.name || c?.name) === key;
      });
      const src = hit?.avatarUrl || hit?.avatarPath || null;
      if (src) {
        avatarCache.set(key, src);
        let data = hit.data;
        if (typeof data === "string") { try { data = JSON.parse(data); } catch { data = null; } }
        libCards.set(matchKey(name), { id: String(hit.id || ""), names: new Set([matchKey(name)]), file: fileKey(src), src, crop: normCrop(data?.extensions?.avatarCrop ?? hit.avatarCrop) });
        enhanceWidgets();
      }
    }).catch(() => {});
  }
  return null;
}
function readWidget(body) {
  const w = body.firstElementChild;
  if (!w || w.classList.contains(`${NS}-wbody`)) return null;
  const gaugeTrack = w.querySelector(".rounded-t-full");
  if (gaugeTrack) {
    const value = Number(w.querySelector("span")?.textContent.trim());
    const fill = gaugeTrack.nextElementSibling;
    const rot = /rotate\((-?[\d.]+)deg\)/.exec(fill?.style.transform || "");
    const pct = rot ? Math.max(0, Math.min(1, (Number(rot[1]) + 90) / 180)) : null;
    const max = pct ? Math.round(value / pct) : null;
    return { type: "meter", value, max, pct: pct ?? 0, color: fill?.style.background || "", danger: /ef4444/.test(fill?.style.background || "") };
  }
  const bar = w.querySelector(".h-2.overflow-hidden.rounded-full > div");
  const spans = w.querySelectorAll(":scope > div:first-child > span");
  if (bar && spans.length === 2 && /^\/\s*\d/.test(spans[1].textContent.trim())) {
    const value = Number(spans[0].textContent.trim());
    const max = Number(spans[1].textContent.replace(/[^\d.-]/g, ""));
    return { type: "meter", value, max, pct: max ? Math.max(0, Math.min(1, value / max)) : 0, color: "", danger: bar.classList.contains("animate-pulse") };
  }
  const big = w.querySelector(".text-2xl.tabular-nums");
  if (big && w.children.length === 1) return { type: "count", value: big.textContent.trim() };
  if (w.classList.contains("grid") && w.classList.contains("grid-cols-2")) {
    const stats = [...w.children].map((row) => {
      const sp = row.querySelectorAll("span");
      return { name: sp[0]?.textContent.trim() || "", raw: sp[1]?.textContent.trim() || "" };
    });
    if (stats.length && stats.every((st) => st.name && /^-?\d+(\.\d+)?$/.test(st.raw))) {
      return { type: "bond", stats: stats.map((st) => ({ name: st.name, value: Number(st.raw) })) };
    }
    return null;
  }
  if (w.classList.contains("space-y-0.5")) {
    const items = [...w.children].map((row) => row.querySelectorAll("span")[1]?.textContent.trim()).filter(Boolean);
    if (items.length) return { type: "list", items };
  }
  return null;
}

// 유대도 변동 기억: 채팅별로 저장 (새로고침해도 이어짐). '턴' = 게임 상태가 붙은 메시지
function bondTurn() {
  const g = state.game;
  return g ? `${g.messageId || g.id || "?"}:${g.swipeIndex ?? 0}` : "?";
}
function bondStoreKey(key) { return `mgu-bond:${state.chatId || "?"}:${key}`; }
function bondMem(key) {
  const k = bondStoreKey(key);
  if (bondMemory.has(k)) return bondMemory.get(k);
  let m = {};
  try { m = JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch { m = {}; }
  bondMemory.set(k, m);
  return m;
}
function saveBondMem(key, m) {
  try { localStorage.setItem(bondStoreKey(key), JSON.stringify(m)); } catch {}
}
function renderWidget(shell, body, data) {
  const head = shell.querySelector(":scope > [role='button']");
  const key = (head?.querySelector(":scope > span[class*='flex-1']")?.textContent || head?.textContent || "").trim();
  let mount = body.querySelector(`:scope > .${NS}-wbody`);
  const sig = JSON.stringify(data) + (data.type === "bond" ? `|${expandedBonds.has(key)}|${data.stats.map((st) => (domCrops.get(matchKey(st.name))?.css || cardFor(st.name)?.src || lookupAvatar(st.name) || "")).join(",")}|${bondTurn()}|${JSON.stringify(bondMem(key))}` : "");
  if (mount && mount.dataset.sig === sig) return;
  if (!mount) {
    mount = h("div", { class: `${NS}-wbody` });
    body.append(mount);
  }
  mount.dataset.sig = sig;
  body.classList.add(`${NS}-enh`);
  shell.dataset.mguWidget = data.type;
  if (data.type === "meter") {
    const color = data.danger ? "#ff6b7d" : "#e8768d";
    mount.replaceChildren(
      h("div", { class: `${NS}-meter-top` },
        h("span", { class: `${NS}-meter-val${data.danger ? " is-danger" : ""}` }, String(data.value)),
        data.max ? h("span", { class: `${NS}-meter-max` }, `/ ${data.max}`) : null),
      h("div", { class: `${NS}-meter-track` }, h("div", { class: `${NS}-meter-fill`, style: `width:${Math.round(data.pct * 100)}%;background:${color}` })));
  } else if (data.type === "count") {
    mount.replaceChildren(h("span", { class: `${NS}-count` }, data.value));
  } else if (data.type === "bond") {
    // '이번 턴' = 마지막으로 턴이 바뀐 때(조금 앞까지 포함)부터 생긴 변화. 위젯과 게임 상태가 몇 초 차이로 갱신돼도 같은 턴으로 본다
    const turn = bondTurn();
    const mem = bondMem(key);
    let dirty = false;
    if (!mem.__tt || mem.__tt.turn !== turn) { mem.__tt = { turn, since: Date.now() }; dirty = true; }
    const since = mem.__tt.since - 20000;
    for (const st of data.stats) {
      const seen = mem[st.name];
      if (!seen) { mem[st.name] = { v: st.value, d: 0, at: 0 }; dirty = true; }
      else if (seen.v !== st.value) {
        const diff = st.value - seen.v;
        mem[st.name] = { v: st.value, d: (seen.at || 0) >= since ? (seen.d || 0) + diff : diff, at: Date.now() };
        dirty = true;
      }
    }
    if (dirty) saveBondMem(key, mem);
    const live = (n) => (mem[n] && (mem[n].at || 0) >= since ? mem[n].d || 0 : 0);
    // 최근에 바뀐 사람이 위로, 나머지는 높은 순
    const sorted = [...data.stats].sort((x, y) => (mem[y.name]?.at || 0) - (mem[x.name]?.at || 0) || y.value - x.value);
    const open = expandedBonds.has(key);
    const shown = open ? sorted : sorted.slice(0, 4);
    const rows = shown.map((st) => {
      const delta = live(st.name);
      const avatar = lookupAvatar(st.name);
      const dom = domCrops.get(matchKey(st.name));
      const card = cardFor(st.name);
      const neg = st.value < 0;
      const now = Math.min(100, Math.abs(st.value)), before = Math.min(100, Math.abs(st.value - delta));
      const lo = delta ? Math.min(now, before) : now, hi = delta ? Math.max(now, before) : now;
      const grew = delta && now > before;
      return h("div", { class: `${NS}-bond${delta ? " is-changed" : ""}` },
        // 카드가 있으면 등장인물 창처럼 카드의 '얼굴 자르기'를 그대로 적용해 두상만 보이게
        dom ? h("span", { class: `${NS}-bond-pic is-crop` }, h("img", { src: dom.src, alt: "", style: `width:100%;height:100%;object-fit:cover;${dom.css}` }))
          : card ? h("span", { class: `${NS}-bond-pic is-crop` }, h("img", { src: card.src, alt: "", style: cropCss(card.crop) }))
          : avatar ? h("img", { class: `${NS}-bond-pic`, src: avatar, alt: "" }) : h("span", { class: `${NS}-bond-pic` }, st.name.slice(0, 1).toUpperCase()),
        h("div", { class: `${NS}-bond-main` },
          h("div", { class: `${NS}-bond-line` },
            h("span", { class: `${NS}-bond-name` }, st.name),
            delta ? h("span", { class: `${NS}-bond-delta ${delta > 0 ? "up" : "down"}` }, `${delta > 0 ? "+" : "−"}${Math.abs(delta)}`) : null,
            h("span", { class: `${NS}-bond-val${neg ? " neg" : ""}` }, String(st.value))),
          h("div", { class: `${NS}-bond-track` },
            h("div", { class: `${NS}-bond-fill${neg ? " neg" : ""}`, style: `width:${lo}%` }),
            delta && hi > lo ? h("div", { class: `${NS}-bond-seg ${grew ? "grow" : "shrink"} ${delta > 0 ? "up" : "down"}`, style: `left:${lo}%;width:${hi - lo}%` }) : null)));
    });
    const hiddenChanged = open ? [] : sorted.slice(4).filter((st) => live(st.name));
    const total = `전체 ${sorted.length}명 ›`;
    const more = sorted.length > 4
      ? h("button", { type: "button", class: `${NS}-bond-more`, onclick: (e) => { e.stopPropagation(); if (open) expandedBonds.delete(key); else expandedBonds.add(key); mount.dataset.sig = ""; enhanceWidgets(); } },
        open ? "접기" : hiddenChanged.length
          ? [h("span", { class: `${NS}-bond-hname` }, hiddenChanged[0].name),
             h("span", { class: `${NS}-bond-delta ${live(hiddenChanged[0].name) > 0 ? "up" : "down"}` }, `${live(hiddenChanged[0].name) > 0 ? "+" : "−"}${Math.abs(live(hiddenChanged[0].name))}`),
             h("span", { class: `${NS}-bond-mdim` }, `${hiddenChanged.length > 1 ? `외 ${hiddenChanged.length - 1}명 · ` : "· "}${total}`)]
          : total)
      : null;
    mount.replaceChildren(...rows, more);
  } else if (data.type === "list") {
    mount.replaceChildren(...data.items.map((item) => h("div", { class: `${NS}-li` }, h("span", { class: `${NS}-li-dot` }), h("span", {}, item))));
  }
}
function enhanceWidgets() {
  const root = state.root;
  if (!root) return;
  for (const shell of root.querySelectorAll(".mari-game-panel-surface")) {
    const body = shell.querySelector(":scope > .border-t");
    if (!body) continue;
    const data = readWidget(body);
    if (!data) {
      if (!body.querySelector(`:scope > :not(.${NS}-wbody)`)) continue;
      body.classList.remove(`${NS}-enh`);
      body.querySelector(`:scope > .${NS}-wbody`)?.remove();
      delete shell.dataset.mguWidget;
      continue;
    }
    renderWidget(shell, body, data);
  }
}

// ── 한국어 라벨 ──
function relabel(rootNode) {
  const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT);
  const hits = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.nodeValue.trim();
    if (!LABELS.has(text)) continue;
    const parent = node.parentElement;
    if (!parent || parent.closest(`[class^="${NS}-"]`)) continue;
    if ((text === "World" || text === "Local") && !parent.closest('button, [role="tab"]')) continue;
    hits.push([node, LABELS.get(text)]);
  }
  for (const [node, ko] of hits) node.nodeValue = node.nodeValue.replace(node.nodeValue.trim(), ko);
}


// ── v1.2: 선택지 · 입력창 · 주사위 트레이 · 대사 아이콘 ──
const DIE_KEYS = new Set(["d4", "d6", "2d6", "d8", "d10", "d12", "d20", "d100"]);
const MODE_LABEL = { scene: "행동", party: "파티에게", gm: "GM에게" };
let lastAddressPick = null;

function isEditable(el) {
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}
function choiceSection() {
  const root = gameRoot();
  return root ? root.querySelector('[data-game-section="choices"]') : null;
}
function choiceButtons(sec) {
  return [...sec.querySelectorAll('[data-component="GameChoiceCards.Options"] > button')];
}

function enhanceInput() {
  const root = gameRoot();
  if (!root) return;

  // 선택지: 번호 배지를 키캡으로, 대사창과 같은 폭으로
  const sec = root.querySelector('[data-game-section="choices"]');
  if (sec) {
    sec.setAttribute(`data-${NS}-choices`, "");
    sec.parentElement?.setAttribute(`data-${NS}-choices-wrap`, "");
  }

  // 대사 위 아이콘 묶음: 마우스를 올렸을 때만
  for (const act of root.querySelectorAll(".mari-game-active-action")) {
    act.parentElement?.setAttribute(`data-${NS}-actions`, "");
  }

  for (const box of root.querySelectorAll("[data-chat-input-container]")) {
    // 말 거는 대상 칩
    const addr = box.querySelector('button[aria-haspopup="menu"]');
    const bar = addr?.parentElement?.parentElement;
    if (bar && !bar.hasAttribute(`data-${NS}-bar`)) bar.setAttribute(`data-${NS}-bar`, "");
    if (addr) {
      let mode = "scene";
      if (!/text-foreground\/40/.test(addr.className)) {
        mode = lastAddressPick || (/party|파티/i.test(addr.title || "") ? "party" : "gm");
      } else {
        lastAddressPick = null;
      }
      if (addr.getAttribute(`data-${NS}-mode`) !== mode) {
        addr.setAttribute(`data-${NS}-mode`, mode);
        addr.setAttribute(`data-${NS}-label`, MODE_LABEL[mode]);
        box.setAttribute(`data-${NS}-mode`, mode);
      }
    }

    // 주사위 트레이
    const tray = box.querySelector('[data-chat-input-popup="dice"]');
    if (tray && !tray.hasAttribute(`data-${NS}-dice`)) tray.setAttribute(`data-${NS}-dice`, "");
    if (tray) {
      for (const btn of tray.querySelectorAll(":scope > button")) {
        if (btn.hasAttribute(`data-${NS}-die`)) continue;
        for (const node of [...btn.childNodes]) {
          if (node.nodeType === 3 && node.nodeValue.includes("🎲")) node.nodeValue = node.nodeValue.replace(/🎲\s*/u, "");
        }
        const key = (btn.textContent || "").trim().toLowerCase();
        btn.setAttribute(`data-${NS}-die`, DIE_KEYS.has(key) ? key : "custom");
      }
      const field = tray.querySelector("[data-chat-dice-input]");
      const roll = field?.parentElement?.querySelector(":scope > button");
      if (roll && !roll.hasAttribute(`data-${NS}-roll`)) roll.setAttribute(`data-${NS}-roll`, "굴리기");
    }
  }
}

const onAddressPick = (e) => {
  const item = e.target.closest?.('[data-chat-input-popup="address"] button');
  if (!item) return;
  const pick = item.querySelector(".lucide-users") ? "party" : "gm";
  const box = item.closest("[data-chat-input-container]");
  const current = box?.querySelector('button[aria-haspopup="menu"]')?.getAttribute(`data-${NS}-mode`);
  lastAddressPick = current === pick ? null : pick;
};

const onChoiceKey = (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isEditable(document.activeElement)) return;
  if (document.querySelector('[data-component="GameCharacterSheet"]')) return;
  const sec = choiceSection();
  if (!sec) return;
  if (/^[1-9]$/.test(e.key)) {
    const btn = choiceButtons(sec)[Number(e.key) - 1];
    if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
  } else if (e.key === "Escape" && !state.open && !state.full) {
    const close = sec.querySelector(":scope > div:first-child > button");
    if (close) { e.preventDefault(); close.click(); }
  }
};
document.addEventListener("keydown", onChoiceKey);
document.addEventListener("pointerdown", onAddressPick, true);
cleanups.push(() => {
  document.removeEventListener("keydown", onChoiceKey);
  document.removeEventListener("pointerdown", onAddressPick, true);
});


// ── v1.3: STORY LOCATION 줄 · 아이콘 버튼 · 캐릭터 시트 ──
function enhanceMore() {
  const root = gameRoot();
  if (!root) return;

  // STORY LOCATION 줄: 장소 알약이 같은 정보를 보여줄 때만 숨긴다.
  // 이동 확인처럼 버튼이 3개 이상인 상태는 숨기지 않는다.
  const hasPill = root.classList.contains(`${NS}-has-pill`);
  for (const box of root.querySelectorAll("[data-chat-input-container]")) {
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    let label = null;
    while (walker.nextNode()) {
      if (/^\s*story location\s*:?\s*$/i.test(walker.currentNode.nodeValue)) { label = walker.currentNode.parentElement; break; }
    }
    const prev = box.querySelector(`[data-${NS}-locrow]`);
    if (!label) { prev?.removeAttribute(`data-${NS}-locrow`); continue; }
    let row = label;
    while (row.parentElement && row.parentElement !== box && !row.parentElement.querySelector("textarea, [data-chat-input-popup]")) row = row.parentElement;
    const quiet = row.querySelectorAll("button").length <= 2;
    if (prev && prev !== row) prev.removeAttribute(`data-${NS}-locrow`);
    if (hasPill && quiet) row.setAttribute(`data-${NS}-locrow`, "");
    else row.removeAttribute(`data-${NS}-locrow`);
  }

  // 로그 · 인벤토리 · 전투: 아이콘만 남기고 이름은 툴팁으로
  for (const btn of root.querySelectorAll(".mari-game-narration-surface .mari-game-meta")) {
    const text = btn.querySelector("span.hidden")?.textContent?.trim();
    if (text && !btn.title) btn.title = text;
    if (text && !btn.getAttribute("aria-label")) btn.setAttribute("aria-label", text);
  }



  // 판정 결과: 성공은 민트, 실패는 살구
  for (const res of root.querySelectorAll(".skill-check-roll--game .skill-check-roll-result strong")) {
    const t = (res.textContent || "").trim().toLowerCase();
    const ok = /성공|success|pass|hit/.test(t) && !/실패|fail|miss/.test(t);
    res.setAttribute(`data-${NS}-result`, ok ? "ok" : (/실패|fail|miss/.test(t) ? "fail" : "other"));
  }

  // 캐릭터 시트: 영어 항목 이름을 한국어로 (보기 화면의 글자만)
  const sheetEl = document.querySelector('[data-component="GameCharacterSheet"]');
  if (sheetEl) {
    const editing = !!sheetEl.querySelector('textarea, input:not([type="file"]):not(.sr-only)');
    if (sheetEl.hasAttribute(`data-${NS}-editing`) !== editing) sheetEl.toggleAttribute(`data-${NS}-editing`, editing);
    const sheet = sheetEl;
    const KEYS = { voice: "말투", personalstake: "동기", temptation: "흔들림", key: "키워드", keys: "키워드", motivation: "동기", fear: "두려움", secret: "비밀", appearance: "외모", personality: "성격" };
    const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
    const hits = [];
    while (walker.nextNode()) {
      const n = walker.currentNode;
      const k = n.nodeValue.trim().replace(/[\s_:-]/g, "").toLowerCase();
      if (KEYS[k] && !n.parentElement.closest("input, textarea")) hits.push([n, KEYS[k]]);
    }
    for (const [n, ko] of hits) n.nodeValue = n.nodeValue.replace(n.nodeValue.trim(), ko);
  }


  // 지금 장면에 있는 인물: 민트 점
  noteSpeakers();
  const pk = presentKeys();
  for (const [k, t] of spokeAt) if (turnIdx - t <= 1) {
    pk.names.add(k);
    const card = chatCards.find((c) => c.names.has(k));
    if (card) { for (const n of card.names) pk.names.add(n); if (card.file) pk.files.add(card.file); }
  }
  const isPresent = (name, img) => {
    const nk = matchKey(name);
    if (nk && pk.names.has(nk)) return true;
    const f = img ? fileKey(img.getAttribute("src")) : "";
    if (f && pk.files.has(f)) return true;
    // 카드 사진으로 카드를 찾고, 그 카드 이름이 장면 목록에 있으면
    const card = chatCards.find((c) => (f && c.file === f) || (nk && c.names.has(nk)));
    return !!card && [...card.names].some((n) => pk.names.has(n));
  };
  for (const win of document.querySelectorAll('[data-tour="game-party"][role="dialog"]')) {
    let any = false;
    for (const btn of win.querySelectorAll("button[title]")) {
      const name = normName(btn.querySelector("span.truncate, span:last-child")?.textContent);
      const on = isPresent(name, btn.querySelector("img"));
      any ||= on;
      if (btn.hasAttribute(`data-${NS}-present`) !== on) btn.toggleAttribute(`data-${NS}-present`, on);
    }
    if (win.hasAttribute(`data-${NS}-any-present`) !== any) win.toggleAttribute(`data-${NS}-any-present`, any);
    win.querySelector(`.${NS}-scenetip`)?.remove();
  }
  for (const row of root.querySelectorAll(`.${NS}-bond`)) {
    const on = isPresent(normName(row.querySelector(`.${NS}-bond-name`)?.textContent), row.querySelector("img"));
    if (row.hasAttribute(`data-${NS}-present`) !== on) row.toggleAttribute(`data-${NS}-present`, on);
  }

  // 등장인물 창: 제목을 '등장인물 N'으로
  for (const win of document.querySelectorAll('[data-tour="game-party"][role="dialog"]')) {
    const count = [...win.querySelectorAll("button[title]")].filter((b) => b.querySelector("span.truncate")).length;
    const walker = document.createTreeWalker(win, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const n = walker.currentNode;
      const t = n.nodeValue.trim();
      if (/^(캐릭터 프로필|character profiles?)$/i.test(t) || /^등장인물( \d+)?$/.test(t)) {
        const want = `등장인물${count ? " " + count : ""}`;
        if (t !== want) n.nodeValue = want;
        break;
      }
    }
  }

  // 숫자 하나뿐인 위젯(공간 좌표 중첩 등)은 접을 게 없으니 제목 줄을 눌러도 접히지 않게
  for (const shell of root.querySelectorAll('[data-mgu-widget="count"]')) {
    const head = shell.querySelector(":scope > [role='button']");
    if (!head || head.dataset.mguNofold) continue;
    head.dataset.mguNofold = "1";
    const block = (e) => {
      if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
      if (e.target.closest("button")) return;
      if (!shell.querySelector(`.${NS}-wbody`)) return; // 이미 접혀 있으면 한 번은 펼칠 수 있게
      e.stopPropagation();
      e.preventDefault();
    };
    head.addEventListener("click", block, true);
    head.addEventListener("keydown", block, true);
  }

  // 캐릭터 시트: '재시도'를 'AI로 다시 쓰기'로
  const sheet = document.querySelector('[data-component="GameCharacterSheet"]');
  document.documentElement.toggleAttribute(`data-${NS}-sheet-open`, !!sheet);
  if (sheet) {
    const regen = sheet.querySelector("button:has(> .lucide-refresh-cw)");
    const span = regen?.querySelector("span");
    if (span && span.textContent.trim() && span.textContent.trim() !== "AI로 다시 쓰기" && !/\.\.\.|…/.test(span.textContent)) {
      regen.title = "AI로 다시 쓰기";
      span.textContent = "AI로 다시 쓰기";
    }
  }
}


// ── v1.3.1: 오른쪽 위 버튼들을 유리 알약 하나로 모으기 ──
// 버튼(최소화된 창)은 마리나라가 위치를 정하므로 직접 옮기지 않고, 화면에서만 밀어서 붙인다.
let trayEl = null;
function resetBubble(b) {
  b.removeAttribute(`data-${NS}-packed`);
  b.style.removeProperty(`--${NS}-dx`);
  b.style.removeProperty(`--${NS}-dy`);
  delete b.dataset.mguDx;
  delete b.dataset.mguDy;
}
function packTopRight() {
  // v1.13: 오른쪽 위 묶음은 아래 syncToolbar()가 맡는다. 예전 방식의 흔적만 지운다.
  trayEl?.remove();
  trayEl = null;
  for (const b of document.querySelectorAll(`[data-${NS}-packed]`)) resetBubble(b);
  for (const b of document.querySelectorAll(`[data-${NS}-seg], [data-${NS}-intray]`)) { b.removeAttribute(`data-${NS}-seg`); b.removeAttribute(`data-${NS}-intray`); }
}
let packQueued = false;
function queuePack() {
  if (packQueued) return;
  packQueued = true;
  requestAnimationFrame(() => { packQueued = false; try { packTopRight(); } catch {} });
}
const onPackPointerUp = () => window.setTimeout(queuePack, 60);
window.addEventListener("resize", queuePack);
document.addEventListener("pointerup", onPackPointerUp, true);
const packTimer = window.setInterval(queuePack, 1500);
cleanups.push(() => {
  window.removeEventListener("resize", queuePack);
  document.removeEventListener("pointerup", onPackPointerUp, true);
  window.clearInterval(packTimer);
  for (const b of document.querySelectorAll(`[data-${NS}-packed]`)) resetBubble(b);
  trayEl?.remove();
  trayEl = null;
});


// ── v1.8: 창을 열어도 버튼 자리를 비우지 않기 ──
// 마리나라는 창을 열면 그 버튼을 없애고 창으로 바꾼다. 확장은 버튼이 있던 자리에 '눌린 상태' 아이콘을 그대로 그려 둔다.
// 이 아이콘은 클릭을 통과시키므로, 다시 누르면 창 바깥 클릭으로 처리되어 창이 닫히고 원래 버튼이 돌아온다.
const bubbleMemo = new Map();
const ghosts = new Map();
function syncGhosts() {
  for (const g of ghosts.values()) g.remove();
  ghosts.clear();
  return;
  const root = gameRoot();
  const live = new Set();
  if (root) {
    for (const b of document.querySelectorAll('.mari-window-bubble[data-minimized="true"][data-window]')) {
      const id = b.getAttribute("data-window");
      live.add(id);
      const r = b.getBoundingClientRect();
      if (!r.width) continue;
      const icon = b.querySelector(".mari-window-bubble__icon");
      bubbleMemo.set(id, { left: r.left, top: r.top, w: r.width, h: r.height, icon: icon ? icon.cloneNode(true) : null, badge: [...b.children].filter((c) => !c.classList.contains("mari-window-bubble__paint") && !c.classList.contains("mari-window-bubble__icon")).map((c) => c.cloneNode(true)) });
    }
  }
  for (const [id, m] of bubbleMemo) {
    let open = false;
    if (root && !live.has(id)) {
      const win = [...document.querySelectorAll('[data-window][role="dialog"]')].find((w) => w.getAttribute("data-window") === id);
      open = !!win && !win.hidden;
    }
    let g = ghosts.get(id);
    if (!open) {
      if (g) { g.remove(); ghosts.delete(id); }
      continue;
    }
    if (!g) {
      g = h("div", { class: `${NS}-ghost`, "aria-hidden": "true" });
      if (m.icon) g.append(m.icon.cloneNode(true));
      for (const extra of m.badge) g.append(extra.cloneNode(true));
      document.body.append(g);
      ghosts.set(id, g);
    }
    Object.assign(g.style, { left: `${m.left}px`, top: `${m.top}px`, width: `${m.w}px`, height: `${m.h}px` });
  }
}
let ghostQueued = false;
function queueGhosts() {
  if (ghostQueued) return;
  ghostQueued = true;
  requestAnimationFrame(() => { ghostQueued = false; try { syncGhosts(); } catch {} });
}
const ghostTimer = window.setInterval(queueGhosts, 800);
cleanups.push(() => { window.clearInterval(ghostTimer); for (const g of ghosts.values()) g.remove(); ghosts.clear(); });


// ── v1.10: 인벤토리 (시안 2: 가진 아이템만, 도트 아이템 아이콘, 소유자 한 줄) ──
const ITEM_ICONS = {"열쇠": "000000000000000000011100000100011111100010101011100000000000000000000000000000000", "가방": "000111000001000100111111111100000001100010001100111001100000001100000001111111111", "도구": "011000000101000000100100000011110000000111000000011100000001110000000111000000011", "지도": "111111111100100101100100101100101101100100101101100101100100101100100101111111111", "통신기": "000000000001111100001000100001000100001000100001000100001111100001010100001111100", "신분증": "000000000111111111100000001101101101101100001100001101100000001111111111000000000", "검": "000000001000000011000000110000001100100011000010110000001100000010100000100010000", "총": "000000000111111111111111111111010000111011000111000000111000000111000000000000000", "방패": "111111111100010001100010001111111111100010001010010010001010100000111000000010000", "옷": "001101100011111110111111111111111111001111100001111100001111100001111100001111100", "모자": "000000000000000000000111000001111100001111100001111100111111111011111110000000000", "반지": "000111000001010100000111000001000100010000010010000010010000010001000100000111000", "보석": "000000000001111100010101010111111111010101010001010100000101000000010000000000000", "음식": "000010000000011000011010110111111111111111111111111111111111111011111110001101100", "물약": "000111000000010000000010000000101000001000100010000010111111111111111111011111110", "생활용품": "000111000000111000000010000001111100010000010010111010010111010010000010001111100", "돈": "001111100010000010100010001100111001100111001100010001100000001010000010001111100", "편지": "000000000111111111110000011101000101100101001100010001100000001111111111000000000", "책·문서": "111111110100000011101111011100000011101111011100000011100000011111111111000000000", "미확인": "111111111100000001100111001101000101100001001100010001100000001100010001111111111"};
const ITEM_RULES = [
  [/세면|칫솔|치약|비누|수건|샴푸|생활/, "생활용품"], [/중계기|통신|무전|단말|폰|전화|radio|phone/i, "통신기"],
  [/열쇠|카드키|(^|\s)키(\s|$)|key/i, "열쇠"], [/신분증|증명서|배지|badge|\bid\b/i, "신분증"], [/가방|배낭|파우치|bag/i, "가방"],
  [/도구|공구|렌치|tool/i, "도구"], [/지도|map/i, "지도"], [/검|칼|단검|sword|blade|knife/i, "검"], [/총|권총|라이플|gun|pistol|rifle/i, "총"],
  [/방패|갑옷|armor|shield/i, "방패"], [/모자|헬멧|hat|helmet/i, "모자"], [/옷|복|셔츠|코트|의상|재킷|suit|cloth|jacket|coat/i, "옷"],
  [/반지|목걸이|팔찌|ring|necklace/i, "반지"], [/보석|크리스탈|수정|gem|crystal/i, "보석"],
  [/음식|빵|샌드위치|도시락|과자|음료|커피|food|bread/i, "음식"], [/물약|포션|약|주사|potion|medicine/i, "물약"],
  [/돈|금화|코인|지폐|gold|coin|money/i, "돈"], [/편지|쪽지|메모|letter|note/i, "편지"], [/책|문서|서류|기록|노트|파일|book|document/i, "책·문서"],
];
const ITEM_COLOR = { 열쇠: "#f2c879", 가방: "#f2c879", 도구: "#f2c879", 지도: "#f2c879", 통신기: "#f2c879", 신분증: "#f2c879", 검: "#ff9f8f", 총: "#ff9f8f", 방패: "#ff9f8f", 옷: "#b8ccff", 모자: "#b8ccff", 반지: "#b8ccff", 보석: "#b8ccff", 음식: "#a8f0d6", 물약: "#a8f0d6", 생활용품: "#a8f0d6", 돈: "#a8f0d6", 편지: "#e8d9b0", "책·문서": "#e8d9b0", 미확인: "#c9d2de" };
const itemIconUrl = new Map();
function itemIconFor(name) {
  const key = (ITEM_RULES.find(([re]) => re.test(name || "")) || [null, "미확인"])[1];
  if (!itemIconUrl.has(key)) {
    const bits = ITEM_ICONS[key] || ITEM_ICONS["미확인"];
    let rects = "";
    for (let i = 0; i < 81; i++) if (bits[i] === "1") rects += `<rect x='${i % 9}' y='${Math.floor(i / 9)}' width='1' height='1'/>`;
    itemIconUrl.set(key, `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 9 9' shape-rendering='crispEdges'>${rects}</svg>")`);
  }
  return { key, url: itemIconUrl.get(key), color: ITEM_COLOR[key] || "#c9d2de" };
}
let showEmptyBags = false;
function enhanceInventory() {
  const inv = document.querySelector('[data-game-section="inventory"]');
  if (!inv) return;
  const counts = new Map();
  let total = 0;
  for (const slot of inv.querySelectorAll(".grid > button")) {
    if (slot.disabled) continue;
    total++;
    const label = slot.querySelector("span.block")?.textContent?.trim() || slot.getAttribute("title") || "";
    const fb = slot.querySelector(":scope > div.h-8.w-8, :scope > * > div.h-8.w-8");
    const ic = itemIconFor(label);
    if (fb && fb.dataset.mguIcon !== ic.key) {
      fb.dataset.mguIcon = ic.key;
      fb.style.setProperty("--mgu-item", ic.url);
      fb.style.setProperty("--mgu-item-color", ic.color);
    }
    const holder = [...slot.querySelectorAll(":scope > span")].find((sp) => sp.classList.contains("truncate"));
    if (holder) {
      const name = holder.textContent.trim();
      holder.setAttribute(`data-${NS}-holder`, name.slice(0, 1).toUpperCase());
      counts.set(name, (counts.get(name) || 0) + 1);
    }
  }
  // 인물 탭: 개수 붙이기, 비어 있는 인물은 숨기기 (전체 보기일 때만 셀 수 있음)
  const tabs = [...inv.querySelectorAll(".scrollbar-hide button, .overflow-x-auto button")];
  if (!tabs.length) return;
  const allTab = tabs[0];
  const viewingAll = allTab.getAttribute("aria-pressed") === "true";
  if (viewingAll) inv.__mguCounts = { counts, total };
  const known = inv.__mguCounts;
  if (!known) return;
  allTab.setAttribute(`data-${NS}-count`, String(known.total));
  let empty = 0;
  for (const t of tabs.slice(1)) {
    if (t.classList.contains(`${NS}-bagmore`)) continue;
    const n = known.counts.get(t.textContent.replace(/\d+$/, "").trim()) || 0;
    t.setAttribute(`data-${NS}-count`, n ? String(n) : "");
    const hide = !n && !showEmptyBags && t.getAttribute("aria-pressed") !== "true" && !t.className.includes("bg-white/10");
    t.toggleAttribute(`data-${NS}-empty`, hide);
    if (!n) empty++;
  }
  const row = allTab.parentElement;
  let more = row.querySelector(`.${NS}-bagmore`);
  if (empty) {
    if (!more) {
      more = h("button", { type: "button", class: `${NS}-bagmore`, onclick: () => { showEmptyBags = !showEmptyBags; enhanceInventory(); } });
      row.append(more);
    }
    more.textContent = showEmptyBags ? "빈 인물 숨기기" : `빈 인물 ${empty}명 보기`;
  } else more?.remove();
}



// 위젯 제목 옆 이모지 → 9×9 도트 아이콘
const WIDGET_EMOJI = [
  [/📁|📂|🗂|📋|📝|📜|📖|📚|📓|📒|🗒|✅|☑/u, "책·문서"], [/💰|🪙|💵|💴|💶|💳|💸/u, "돈"], [/⚔|🗡|🔪/u, "검"], [/🛡/u, "방패"],
  [/🎒|👜|💼/u, "가방"], [/🗺|🧭|📍/u, "지도"], [/🔑|🗝/u, "열쇠"], [/🧪|⚗|❤|💗|💖|🩸|🩹|💊/u, "물약"], [/🍖|🍞|🍎|🍗|🍜/u, "음식"],
  [/💎|✨|⭐|🌟/u, "보석"], [/✉|📨|📩|💌/u, "편지"], [/📡|📱|📞|☎/u, "통신기"], [/👕|🧥/u, "옷"], [/🎩|👑/u, "모자"], [/💍/u, "반지"],
];
const WIDGET_WORDS = [
  [/과업|목표|퀘스트|임무|할\s*일|메모|기록|일지|단서/, "책·문서"], [/돈|자금|골드|코인|재화|예산/, "돈"], [/체력|hp|생명|건강|정신|멘탈/i, "물약"],
  [/소지|인벤|가방|아이템/, "가방"], [/위치|좌표|지도|장소|공간/, "지도"], [/열쇠|키카드/, "열쇠"], [/통신|연락|무전/, "통신기"],
];
function widgetIconKey(emoji, label) {
  for (const [re, k] of WIDGET_EMOJI) if (re.test(emoji)) return k;
  for (const [re, k] of WIDGET_WORDS) if (re.test(label)) return k;
  return "책·문서";
}
function bitsIcon(bits, size) {
  const svg = s("svg", { viewBox: "0 0 9 9", width: size, height: size, "shape-rendering": "crispEdges", class: `${NS}-icon`, "aria-hidden": "true" });
  for (let i = 0; i < 81; i++) if (bits[i] === "1") svg.append(s("rect", { x: i % 9, y: Math.floor(i / 9), width: 1, height: 1, fill: "currentColor" }));
  return svg;
}
function enhanceWidgetIcons(root) {
  for (const head of root.querySelectorAll(".mari-game-panel-surface > [role='button'], .mari-game-panel-surface > div:first-child")) {
    const em = head.querySelector(":scope > span.text-xs:first-child");
    if (!em) continue;
    const emoji = em.getAttribute(`data-${NS}-emoji`) ?? em.textContent.trim();
    if (!emoji || em.getAttribute(`data-${NS}-emoji`) === emoji && em.querySelector("svg")) continue;
    const label = head.querySelector(":scope > span[class*='flex-1']")?.textContent || "";
    em.setAttribute(`data-${NS}-emoji`, emoji);
    em.classList.add(`${NS}-wicon`);
    em.replaceChildren(bitsIcon(ITEM_ICONS[widgetIconKey(emoji, label)] || ITEM_ICONS["책·문서"], 13));
  }
}


// ── 이동 예약: 마리나라의 원래 '스토리 위치' 이동 기능을 그대로 쓴다 ──
// 입력창 위 위치 줄(숨겨 둔 hierarchical-maps 요소)이 쓰는 것과 같은 함수로 목적지를 예약하면,
// 다음 행동을 보낼 때 마리나라가 그 턴에 이동을 반영한다.
function locationRow() {
  return [...document.querySelectorAll("marinara-capability-hierarchical-maps")].find((el) => typeof el.capabilityProps?.onPendingTransitionChange === "function") || null;
}
function pendingMove() {
  const p = locationRow()?.capabilityProps?.pendingTransition;
  return p && typeof p === "object" && p.transition ? p : null;
}
function queueMove(loc) {
  const row = locationRow();
  const sp = state.spatial;
  if (!row || !sp?.definition || !sp.currentLocationId) return false;
  const dest = (sp.destinations || []).find((d) => d.id === loc.id);
  const chain = ancestors(sp.currentLocationId);
  const relation = dest?.relation || (chain.some((a) => a.id === loc.id) ? "leave" : ancestors(loc.id).some((a) => a.id === sp.currentLocationId) ? "enter" : "link");
  const id = (crypto.randomUUID && crypto.randomUUID()) || `mgu-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  row.capabilityProps.onPendingTransitionChange({
    transition: {
      destinationId: loc.id,
      ...(dest ? {} : { travelMode: "travel_now" }),
      expectedDefinitionRevision: sp.definition.revision,
      expectedCurrentLocationId: sp.currentLocationId,
      commandId: id,
    },
    destinationName: loc.name,
    relation,
    ...(dest?.label ? { label: dest.label } : {}),
    status: "ready",
  });
  window.setTimeout(syncMoveChip, 120);
  return true;
}
function cancelMove() {
  locationRow()?.capabilityProps?.onPendingTransitionChange?.(null);
  window.setTimeout(syncMoveChip, 120);
}
let moveChip = null;
function syncMoveChip() {
  const p = pendingMove();
  if (!p || !pillEl || pillEl.hidden) { moveChip?.remove(); moveChip = null; return; }
  if (!moveChip) {
    moveChip = h("div", { class: `${NS}-movechip`, role: "status" },
      h("span", { class: `${NS}-movechip-dot` }),
      h("span", { class: `${NS}-movechip-text` }),
      h("button", { type: "button", class: `${NS}-movechip-x`, "aria-label": "이동 예약 취소", title: "이동 예약 취소", onclick: cancelMove }, "✕"));
    pillEl.after(moveChip);
  }
  const txt = `${p.destinationName} 이동 예약 · 다음 행동 시 반영${p.status === "needs_review" ? " (확인 필요)" : ""}`;
  const t = moveChip.querySelector(`.${NS}-movechip-text`);
  if (t.textContent !== txt) t.textContent = txt;
}
const moveTimer = window.setInterval(() => { try { syncMoveChip(); } catch {} }, 700);
cleanups.push(() => { window.clearInterval(moveTimer); moveChip?.remove(); });


// 사이드 채팅: 표정 스프라이트 대신 캐릭터 프로필 사진
function normCrop(v) {
  let p = v;
  for (let i = 0; i < 2 && typeof p === "string"; i++) { if (!p.trim()) return null; try { p = JSON.parse(p); } catch { return null; } }
  return p && typeof p === "object" && !Array.isArray(p) ? p : null;
}
const libCards = new Map(); // 라이브러리에서 찾은 카드 (채팅에 안 붙은 캐릭터)
// 마리나라가 화면(등장인물 창 등)에 이미 잘라서 보여 준 사진의 자르기를 그대로 베껴 둔다 (브라우저에 저장)
const domCrops = (() => { try { return new Map(Object.entries(JSON.parse(localStorage.getItem("mgu-crops") || "{}"))); } catch { return new Map(); } })();
function harvestCrops() {
  let dirty = false;
  for (const img of document.querySelectorAll("img[alt][style]")) {
    if (img.closest(`[class*="${NS}-"], .experience-side-line`) || img.hasAttribute(`data-${NS}-pfp`)) continue;
    const css = img.getAttribute("style") || "";
    if (!/transform|position:\s*absolute|width:\s*[\d.]+%/.test(css)) continue;
    const k = matchKey(img.alt);
    const src = img.getAttribute("src");
    if (!k || !src) continue;
    const prev = domCrops.get(k);
    if (prev && prev.src === src && prev.css === css) continue;
    domCrops.set(k, { src, css });
    dirty = true;
  }
  if (dirty) {
    try { localStorage.setItem("mgu-crops", JSON.stringify(Object.fromEntries(domCrops))); } catch {}
    try { enhanceWidgets(); } catch {}
  }
}
function cardFor(name) {
  const nk = matchKey(name);
  if (!nk) return null;
  return chatCards.find((c) => c.names.has(nk) && c.src) || libCards.get(nk) || null;
}
// 마리나라 getAvatarCropStyle과 같은 규칙 (카드에 저장된 얼굴 자르기)
function cropCss(crop) {
  const base = "max-width:none;max-height:none;object-fit:cover;";
  if (!crop || typeof crop !== "object") return base + "position:static;width:100%;height:100%;transform:none;";
  if ("zoom" in crop && !("srcWidth" in crop)) {
    const z = Number(crop.zoom) || 1, ox = Number(crop.offsetX) || 0, oy = Number(crop.offsetY) || 0;
    if (crop.fullImage) return base + `position:static;width:100%;height:100%;object-fit:contain;transform:scale(${z}) translate(${ox}%, ${oy}%);`;
    return base + `position:static;width:100%;height:100%;transform:${z > 1 ? `scale(${z}) translate(${ox}%, ${oy}%)` : "none"};`;
  }
  const { srcX = 0, srcY = 0, srcWidth = 1, srcHeight = 1 } = crop;
  if (!(srcWidth > 0 && srcHeight > 0)) return base + "position:static;width:100%;height:100%;transform:none;";
  return "max-width:none;max-height:none;object-fit:fill;" + `position:absolute;transform:none;width:${100 / srcWidth}%;height:${100 / srcHeight}%;left:${(-srcX / srcWidth) * 100}%;top:${(-srcY / srcHeight) * 100}%;`;
}
function enhanceSideLines() {
  for (const line of document.querySelectorAll(".experience-side-line")) {
    const nameEl = line.querySelector(":scope > .min-w-0 > div:first-child > span[class*='font-semibold'], :scope > .min-w-0 > div:first-child > span:nth-child(2)");
    if (nameEl) nameEl.classList.add(`${NS}-sname`);
    const name = nameEl?.textContent.trim() || line.querySelector("img")?.alt || "";
    const first = line.firstElementChild;
    const img = first?.tagName === "IMG" ? first : first?.querySelector("img");
    const dom = domCrops.get(matchKey(name));
    const card = dom ? { src: dom.src, file: fileKey(dom.src), css: dom.css } : cardFor(name);
    if (!img || !card) continue;
    first.classList.add(`${NS}-spic`);
    // 이미 카드 사진(마리나라가 얼굴 자르기까지 적용)이면 손대지 않음. 표정 스프라이트일 때만 카드 사진+자르기로 바꿈
    if (img.getAttribute(`data-${NS}-pfp`) === card.src) continue;
    if (fileKey(img.getAttribute("src")) === card.file) continue;
    img.setAttribute(`data-${NS}-pfp`, card.src);
    img.src = card.src;
    img.style.cssText = card.css ? `width:100%;height:100%;object-fit:cover;${card.css}` : cropCss(card.crop);
    if (first !== img) first.style.position = "relative";
  }
}
// 대사창 이름표 A: 이름 밑줄 = 캐릭터 프로필 사진에서 뽑은 대표색, 이름 옆 직함
const charColorCache = new Map();
function vividColor(img) {
  const src = img.currentSrc || img.src;
  if (!src) return null;
  if (charColorCache.has(src)) return charColorCache.get(src);
  if (!img.complete || !img.naturalWidth) { img.addEventListener("load", () => enhanceNameTags(), { once: true }); return null; }
  let out = null;
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 28;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0, 28, 28);
    const d = x.getImageData(0, 0, 28, 28).data;
    let r = 0, g = 0, b = 0, wsum = 0;
    for (let i = 0; i < d.length; i += 4) {
      const R = d[i], G = d[i + 1], B = d[i + 2], A = d[i + 3];
      if (A < 128) continue;
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      const sat = mx ? (mx - mn) / mx : 0, lum = (mx + mn) / 510;
      if (lum < 0.15 || lum > 0.95) continue;
      const w = sat * sat * (1 - Math.abs(lum - 0.55));
      r += R * w; g += G * w; b += B * w; wsum += w;
    }
    if (wsum > 0.5) {
      [r, g, b] = [r / wsum, g / wsum, b / wsum];
      // 어두운 유리 위에서 잘 보이게 밝기를 끌어올림
      const mx = Math.max(r, g, b), k = mx < 200 ? 200 / mx : 1;
      out = `rgb(${Math.min(255, Math.round(r * k))}, ${Math.min(255, Math.round(g * k))}, ${Math.min(255, Math.round(b * k))})`;
    }
  } catch { out = null; }
  charColorCache.set(src, out);
  return out;
}
function enhanceNameTags() {
  for (const sp of document.querySelectorAll("[data-chat-mode='game'] .experience-dialogue-speaker")) {
    const name = sp.textContent.trim();
    const wrap = sp.closest(".experience-dialogue-bubble")?.parentElement || sp.closest("[data-component='GameNarration.ActivePanel']") || document;
    const img = wrap.querySelector(".experience-dialogue-avatar img");
    const col = img ? vividColor(img) : null;
    if (col) { if (sp.style.getPropertyValue("--mgu-char") !== col) sp.style.setProperty("--mgu-char", col); }
    else sp.style.removeProperty("--mgu-char");
    const title = charTitles.get(matchKey(name)) || "";
    let t = sp.nextElementSibling?.classList.contains(`${NS}-ctitle-tag`) ? sp.nextElementSibling : null;
    if (!title) { t?.remove(); continue; }
    if (!t) { t = h("span", { class: `${NS}-ctitle-tag` }); sp.after(t); }
    if (t.textContent !== title) t.textContent = title;
  }
}


// 지도 글꼴(갈무리 모노): 마리나라는 보안 설정상 외부 글꼴을 막으므로,
// 사용자가 마리나라 글꼴 폴더에 넣어 둔 갈무리 파일을 찾아 'MGU Map' 이름으로 등록한다.
// 1) 마리나라 글꼴 폴더에 갈무리가 있으면 그걸, 2) 없으면 인터넷(jsdelivr)에서 글꼴 파일을 직접 받아 메모리에서 등록
//    (마리나라는 외부 글꼴 '주소'는 막지만, 파일 내려받기(connect)는 허용한다)
const GALMURI_CSS = ["https://cdn.jsdelivr.net/npm/galmuri@latest/dist/galmuri.css", "https://cdn.jsdelivr.net/npm/galmuri/dist/galmuri.css"];
const GALMURI_FILES = [
  "https://cdn.jsdelivr.net/npm/galmuri@latest/dist/GalmuriMono11.woff2",
  "https://cdn.jsdelivr.net/npm/galmuri/dist/GalmuriMono11.woff2",
  "https://cdn.jsdelivr.net/gh/quiple/galmuri@main/dist/GalmuriMono11.woff2",
  "https://cdn.jsdelivr.net/npm/galmuri@latest/dist/Galmuri11.woff2",
];
async function fetchFontBuffer(url) {
  try {
    let res = null;
    try { const cache = await caches.open("mgu-fonts"); res = await cache.match(url); if (!res) { const r = await fetch(url, { mode: "cors" }); if (r.ok) { await cache.put(url, r.clone()); res = r; } } }
    catch { const r = await fetch(url, { mode: "cors" }); if (r.ok) res = r; }
    if (!res || !res.ok) return null;
    const buf = await res.arrayBuffer();
    return buf.byteLength > 1000 ? buf : null;
  } catch { return null; }
}
async function remoteGalmuri() {
  const urls = [];
  for (const cssUrl of GALMURI_CSS) {
    try {
      const css = await (await fetch(cssUrl, { mode: "cors" })).text();
      const m = /font-family:\s*['"]?GalmuriMono11['"]?[^}]*?src:[^;]*?url\(\s*['"]?([^'")]+\.woff2)/i.exec(css);
      if (m) { urls.push(new URL(m[1], cssUrl).href); break; }
    } catch {}
  }
  urls.push(...GALMURI_FILES);
  for (const u of urls) { const buf = await fetchFontBuffer(u); if (buf) return { buf, key: u }; }
  return null;
}
let mapFontDone = false;
async function loadMapFont() {
  if (mapFontDone) return;
  try {
    let face = null, key = null;
    const list = await getJson("/fonts").catch(() => []);
    const fonts = Array.isArray(list) ? list : [];
    const pick = fonts.find((f) => /galmuri\s*-?\s*mono/i.test(`${f.filename} ${f.family}`)) || fonts.find((f) => /galmuri/i.test(`${f.filename} ${f.family}`));
    if (pick?.url) { face = new FontFace("MGU Map", `url("${pick.url}")`); key = pick.url; }
    else {
      const got = await remoteGalmuri();
      if (got) { face = new FontFace("MGU Map", got.buf); key = got.key; }
    }
    if (!face) return;
    await face.load();
    document.fonts.add(face);
    document.documentElement.setAttribute("data-mgu-mapfont", key);
    mapFontDone = true;
    if (state.open) renderMap();
  } catch {}
}
loadMapFont();
const fontTimer = window.setInterval(loadMapFont, 120000);
cleanups.push(() => { window.clearInterval(fontTimer); document.documentElement.removeAttribute("data-mgu-mapfont"); });
try { document.fonts?.ready?.then(() => { if (state.open) renderMap(); }); } catch {}


// 내 차례(입력창이 떠 있을 때) 접기: 마리나라는 입력창 때문에 상자를 못 접게 막아 두므로,
// 접기를 누른 상태(아이콘이 위 화살표)인데 상자가 열려 있으면 글 부분만 숨기고 입력창·버튼 줄은 남긴다.
function enhanceMini() {
  for (const surf of document.querySelectorAll("[data-chat-mode='game'] .mari-game-narration-surface")) {
    const toggle = [...surf.querySelectorAll("button[aria-expanded]")].find((b) => b.querySelector(".lucide-chevron-up, .lucide-chevron-down"));
    const input = surf.querySelector("[data-chat-input-container]");
    const want = !!(toggle && input && toggle.getAttribute("aria-expanded") === "true" && toggle.querySelector(".lucide-chevron-up"));
    const hidden = surf.querySelectorAll(`[data-${NS}-minihide]`);
    if (!want) {
      if (surf.hasAttribute(`data-${NS}-mini`)) { surf.removeAttribute(`data-${NS}-mini`); for (const el of hidden) el.removeAttribute(`data-${NS}-minihide`); }
      continue;
    }
    const keep = [input, toggle.parentElement].filter(Boolean);
    const want2 = new Set();
    const walk = (el) => {
      for (const ch of el.children) {
        if (keep.includes(ch)) continue;
        if (keep.some((k) => ch.contains(k))) walk(ch);
        else want2.add(ch);
      }
    };
    walk(surf);
    for (const el of hidden) if (!want2.has(el)) el.removeAttribute(`data-${NS}-minihide`);
    for (const el of want2) if (!el.hasAttribute(`data-${NS}-minihide`)) el.setAttribute(`data-${NS}-minihide`, "");
    if (!surf.hasAttribute(`data-${NS}-mini`)) surf.setAttribute(`data-${NS}-mini`, "");
  }
}


// 주사위·판정 결과 창: 창 안 아무 데나 누르면 닫힘 (X 버튼을 대신 누름)
function onDiceCardClick(e) {
  const t = e.target;
  if (!(t instanceof Element) || !t.closest("[data-chat-mode='game']")) return;
  const card = t.closest(".skill-check-roll, .dice-roll-card");
  if (!card || t.closest("button, a, input, textarea, select, [role='button']")) return;
  if (window.getSelection && String(window.getSelection()).trim()) return; // 글자를 드래그해서 고르는 중이면 그대로 둠
  const outer = t.closest(".skill-check-roll") || card;
  const x = outer.querySelector(".dice-roll-dismiss") || card.querySelector(".dice-roll-dismiss");
  x?.click();
}
document.addEventListener("click", onDiceCardClick);
cleanups.push(() => document.removeEventListener("click", onDiceCardClick));


// 캐릭터 시트 보기 화면: 칸마다 표시를 붙여 읽기 좋게 꾸민다
function enhanceSheetView() {
  const sheet = document.querySelector('[data-component="GameCharacterSheet"]');
  if (!sheet || sheet.hasAttribute(`data-${NS}-editing`)) return;
  const tag = (sel, name) => {
    for (const ic of sheet.querySelectorAll(sel)) {
      const sec = ic.closest("div.border-b");
      if (sec && sec.getAttribute(`data-${NS}-sec`) !== name && !sec.closest(`[data-${NS}-sec="traits"]`) ) sec.setAttribute(`data-${NS}-sec`, name);
    }
  };
  tag(".lucide-zap", "abilities");
  tag(".lucide-target, .lucide-triangle-alert, .lucide-alert-triangle", "traits");
  tag(".lucide-info", "details");
  // 능력: "이름: 설명" → 이름 굵게
  const ab = sheet.querySelector(`[data-${NS}-sec="abilities"]`);
  if (ab) for (const row of ab.querySelectorAll(".space-y-1 > div")) {
    if (row.hasAttribute(`data-${NS}-ab`)) continue;
    const t = row.textContent;
    const m = /^\s*([^:：]{1,40})[:：]\s*([\s\S]+)$/.exec(t);
    row.setAttribute(`data-${NS}-ab`, "");
    if (m) row.replaceChildren(h("b", { class: `${NS}-abname` }, m[1].trim()), h("span", { class: `${NS}-abdesc` }, m[2].trim()));
  }
  // 강점·약점: 앞의 "• " 글자는 지우고 점은 CSS로
  const tr = sheet.querySelector(`[data-${NS}-sec="traits"]`);
  if (tr) {
    const cols = tr.querySelectorAll(":scope .grid > div");
    cols.forEach((col) => {
      if (col.querySelector(".lucide-target")) col.setAttribute(`data-${NS}-trait`, "good");
      else if (col.querySelector(".lucide-triangle-alert, .lucide-alert-triangle")) col.setAttribute(`data-${NS}-trait`, "bad");
      for (const it of col.querySelectorAll(".space-y-0\\.5 > div")) {
        if (it.hasAttribute(`data-${NS}-li`)) continue;
        it.setAttribute(`data-${NS}-li`, "");
        it.textContent = it.textContent.replace(/^\s*[•·\-]\s*/, "");
      }
    });
  }
}


// ── 전투 화면 ──
const COMBAT_ACT = { attack: ["공격", 1], skills: ["스킬", 2], skill: ["스킬", 2], defend: ["방어", 3], items: ["아이템", 4], item: ["아이템", 4], flee: ["도주", 5] };
const DMG_KO = { pierce: "관통", piercing: "관통", slash: "베기", slashing: "베기", blunt: "타격", bludgeoning: "타격", fire: "화염", ice: "냉기", cold: "냉기", lightning: "번개", poison: "독", psychic: "정신", holy: "신성", dark: "암흑", acid: "산성", force: "역장", physical: "물리" };
function koCombatLine(t) {
  let m;
  const dmg = (w) => DMG_KO[String(w).toLowerCase()] || w;
  if ((m = /^(.+?) (critically hits|crits) (.+?) for (\d+) (\w+)(?: damage)?(?: \(rolled (\d+), needed under (\d+)\))?\.?$/i.exec(t))) return `${m[1]} → ${m[3]} · 치명타 ${dmg(m[5])} ${m[4]} 피해${m[6] ? ` (굴림 ${m[6]} / ${m[7]} 미만)` : ""}`;
  if ((m = /^(.+?) hits (.+?) for (\d+) (\w+)(?: damage)?(?: \(rolled (\d+), needed under (\d+)\))?\.?$/i.exec(t))) return `${m[1]} → ${m[2]} · ${dmg(m[4])} ${m[3]} 피해${m[5] ? ` (굴림 ${m[5]} / ${m[6]} 미만)` : ""}`;
  if ((m = /^(.+?) misses (.+?)(?: \(rolled (\d+), needed under (\d+)\))?\.?$/i.exec(t))) return `${m[1]} → ${m[2]} · 빗나감${m[3] ? ` (굴림 ${m[3]} / ${m[4]} 미만)` : ""}`;
  if ((m = /^(.+?) (?:is defeated|falls|is knocked out)\.?$/i.exec(t))) return `${m[1]} 쓰러짐`;
  if ((m = /^(.+?) defends\.?$/i.exec(t))) return `${m[1]} 방어 자세`;
  if ((m = /^(.+?) (?:flees|fled)\.?$/i.exec(t))) return `${m[1]} 도주`;
  if ((m = /^(.+?) heals (.+?) for (\d+)\.?$/i.exec(t))) return `${m[1]} → ${m[2]} · 회복 ${m[3]}`;
  return null;
}
function enhanceCombat() {
  const root = document.querySelector("[data-chat-mode='game']");
  if (!root) return;
  // 전투원 카드: 적/아군 · 차례 · 대상 표시
  for (const box of root.querySelectorAll('[class*="h-[var(--combat-avatar-size)]"]')) {
    const side = box.className.includes("bg-red-500/10") ? "enemy" : box.className.includes("bg-blue-500/10") ? "player" : null;
    if (!side) continue;
    const state = box.className.includes("border-amber-400/60") ? "target" : box.className.includes("border-white/40") ? "active" : "";
    if (box.getAttribute(`data-${NS}-unit`) !== side) box.setAttribute(`data-${NS}-unit`, side);
    if ((box.getAttribute(`data-${NS}-ustate`) || "") !== state) state ? box.setAttribute(`data-${NS}-ustate`, state) : box.removeAttribute(`data-${NS}-ustate`);
    const card = box.parentElement;
    if (card && card.getAttribute(`data-${NS}-card`) !== side) card.setAttribute(`data-${NS}-card`, side);
  }
  // 행동 버튼: 한글 + 숫자키 표시
  const acts = root.querySelector('[data-game-section="combat-actions"]');
  if (acts) {
    for (const b of acts.querySelectorAll("button")) {
      if (b.hasAttribute(`data-${NS}-act`)) continue;
      const txt = [...b.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join("").trim();
      const hit = COMBAT_ACT[txt.toLowerCase()];
      if (!hit || !b.querySelector("svg")) continue;
      b.setAttribute(`data-${NS}-act`, String(hit[1]));
      for (const n of b.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) n.nodeValue = hit[0];
      b.append(h("em", { class: `${NS}-actkey`, "aria-hidden": "true" }, String(hit[1])));
    }
  }
  // 전투 기록: 자주 나오는 영어 문장을 짧은 한글로
  for (const sec of root.querySelectorAll('[data-game-section="combat-actions"], [data-game-section="combat-director"], [data-game-section="combat-logs"]')) {
    const w = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
    const todo = [];
    while (w.nextNode()) {
      const n = w.currentNode;
      const t = n.nodeValue.trim();
      if (t.length < 8 || !/[a-z]{3}/i.test(t) || n.parentElement.closest("button, input, textarea")) continue;
      const ko = koCombatLine(t);
      if (ko) todo.push([n, ko]);
    }
    for (const [n, ko] of todo) n.nodeValue = ko;
  }
}

// 전투 아래 칸을 '상황 · 행동 · 기록'으로 나눈다. 상황 칸은 확장이 직접 그린다.
function syncCombatZones() {
  const root = document.querySelector("[data-chat-mode='game']");
  const acts = root?.querySelector('[data-game-section="combat-actions"]');
  if (!acts) return;
  acts.setAttribute(`data-${NS}-zoned`, "");
  for (const ch of acts.children) {
    if (ch.classList.contains(`${NS}-sit`)) continue;
    let zone = "main";
    if (ch.matches('[data-game-section="combat-ai"], details')) zone = "ai";
    else if (ch.querySelector(":scope > div > .lucide-scroll-text, :scope > div > svg.lucide-scroll-text")) zone = "log";
    if (ch.getAttribute(`data-${NS}-zone`) !== zone) ch.setAttribute(`data-${NS}-zone`, zone);
  }
  let sit = acts.querySelector(`:scope > .${NS}-sit`);
  if (!sit) { sit = h("div", { class: `${NS}-sit`, role: "group", "aria-label": "전투 상황" }); acts.append(sit); }
  const round = root.querySelector('[data-game-section="combat-round"] .text-lg')?.textContent.trim() || "";
  const order = [...root.querySelectorAll('[data-game-section="combat-turn-order"] > div > div')].map((d) => d.textContent.trim()).filter(Boolean);
  const wx = root.querySelector('[data-game-section="combat-weather"]');
  let chips = [], bad = [];
  if (wx) {
    const muted = wx.querySelector(".text-\\[var\\(--muted-foreground\\)\\]")?.textContent || "";
    const main = wx.textContent.replace(muted, "");
    chips = main.split("·").map((x) => x.trim()).filter(Boolean);
    bad = muted.split("·").map((x) => x.trim()).filter(Boolean);
  }
  const sig = JSON.stringify([round, order, chips, bad]);
  if (sit.dataset.sig === sig) return;
  sit.dataset.sig = sig;
  const kv = (k, v) => [h("dt", {}, k), h("dd", {}, v)];
  sit.replaceChildren(
    h("p", { class: `${NS}-zlabel` }, "상황", round ? h("b", {}, `ROUND ${round}`) : null),
    h("dl", { class: `${NS}-sit-kv` },
      ...kv("차례", order[0] ? h("span", { class: `${NS}-sit-now` }, order[0]) : "—"),
      ...kv("다음", order.length > 1 ? order.slice(1, 4).join(" › ") : "—"),
      ...(chips.length || bad.length ? kv("환경", h("span", { class: `${NS}-sit-chips` }, ...chips.map((c) => h("i", {}, c)), ...bad.map((c) => h("i", { class: "bad" }, c)))) : [])));
}
function onCombatKey(e) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isEditable(document.activeElement)) return;
  if (!/^[1-5]$/.test(e.key)) return;
  const b = document.querySelector(`[data-chat-mode='game'] [data-game-section="combat-actions"] [data-${NS}-act="${e.key}"]`);
  if (!b || b.disabled) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  b.click();
}
document.addEventListener("keydown", onCombatKey, true);
const combatTimer = window.setInterval(() => { if (document.querySelector('[data-game-section^="combat"]')) { try { enhanceCombat(); } catch {} try { syncCombatZones(); } catch {} } }, 400);
cleanups.push(() => { window.clearInterval(combatTimer); for (const el of document.querySelectorAll(`.${NS}-sit`)) el.remove(); });
cleanups.push(() => document.removeEventListener("keydown", onCombatKey, true));


// 게임 창 안 색 맞추기: 테마마다 색 이름이 달라서, 실제로 보이는 색을 재서
// 어두운 유리 위에서 안 보이는 어두운 글씨 · 튀는 밝은 바탕만 골라 표시한다
const contrastSeen = new WeakMap();
function parseRgb(c) {
  const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?/.exec(c || "");
  return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] == null ? 1 : Number(m[4])] : null;
}
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
// 웹 접근성 기준의 밝기·대비 (글자 4.5:1 권장, 여기선 3.6 미만이면 밝힘)
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const relLum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contrast = (a, b) => { const x = relLum(a), y = relLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function fixWindowContrast() {
  if (!document.querySelector("[data-chat-mode='game']")) return;
  for (const win of document.querySelectorAll(".mari-window")) {
    if (win.hidden || !win.getClientRects().length) continue;
    let n = 0;
    for (const el of win.querySelectorAll("p, span, div, label, button, small, h3, h4, li, dt, dd, summary")) {
      if (++n > 1500) break;
      const cs = getComputedStyle(el);
      const key = cs.color + "|" + cs.backgroundColor;
      if (contrastSeen.get(el) === key) continue;
      contrastSeen.set(el, key);
      const bg = parseRgb(cs.backgroundColor);
      const lightBg = bg && bg[3] > 0.5 && lum(bg) > 0.72 && !el.matches("[role='switch'], [role='switch'] *, input, img, [aria-pressed='true'], [aria-selected='true'], [data-state='active'], [data-state='checked'], [class*='mgu-']");
      // 한 번 고친 칸은 그대로 둔다 (고친 뒤 다시 재면 어둡게 나와서 되돌아가며 깜빡이는 것 방지)
      if (lightBg && !el.hasAttribute(`data-${NS}-lightbg`)) el.setAttribute(`data-${NS}-lightbg`, "");
      const hasText = [...el.childNodes].some((c) => c.nodeType === 3 && c.nodeValue.trim());
      if (!hasText) continue;
      const fg = parseRgb(cs.color);
      // 글씨 뒤 실제 바탕이 밝으면(흰 선택 버튼 등) 어두운 글씨가 맞으니 두기
      let back = null;
      for (let p = el; p && p !== win.parentElement; p = p.parentElement) {
        if (p.hasAttribute(`data-${NS}-lightbg`)) { back = [0, 0, 0, 1]; break; }
        const b2 = parseRgb(getComputedStyle(p).backgroundColor);
        if (b2 && b2[3] > 0.5) { back = b2; break; }
      }
      // 바탕을 못 찾으면 어두운 유리(창 바탕)로 본다. 글자색이 반투명이면 바탕과 섞어서 잰다
      const base = back || [22, 30, 46, 1];
      const seen = fg ? [0, 1, 2].map((i) => fg[i] * fg[3] + base[i] * (1 - fg[3])) : null;
      let op = 1;
      for (let p = el; p && p !== win; p = p.parentElement) op *= Number(getComputedStyle(p).opacity) || 1;
      const shown = seen ? seen.map((v, i) => v * op + base[i] * (1 - op)) : null;
      const dark = !!shown && lum(base) < 0.5 && contrast(shown, base) < 3.6;
      if (dark && !el.hasAttribute(`data-${NS}-lowtext`)) el.setAttribute(`data-${NS}-lowtext`, "");
    }
  }
}
let contrastQueued = false;
function queueContrast() {
  if (contrastQueued) return;
  contrastQueued = true;
  window.setTimeout(() => { contrastQueued = false; try { fixWindowContrast(); } catch {} }, 250);
}
const contrastTimer = window.setInterval(queueContrast, 1500);
cleanups.push(() => window.clearInterval(contrastTimer));
cleanups.push(() => document.querySelector(`.${NS}-reveal`)?.remove());

// ── v1.13: 오른쪽 위 버튼 묶음 = 확장이 그리는 알약 하나 ──
// 마리나라 버튼은 그 자리에 투명하게 남겨 두고(창이 버튼 옆에서 열리도록), 그 위에 같은 아이콘을 담은 알약을 올린다.
// 누르면 진짜 버튼을 대신 눌러 주고, 창이 열려 있는 동안에도 알약은 그대로 있어 깜빡이지 않는다.
const barMemo = new Map();
let barEl = null;
const barBtns = new Map();
function syncToolbar() {
  const root = gameRoot();
  const W = window.innerWidth;
  const live = new Map();
  if (root) {
    for (const b of document.querySelectorAll('.mari-window-bubble[data-minimized="true"][data-window]')) {
      if (b.dataset.dragging === "true" || b.dataset.banner === "true") continue;
      const id = b.getAttribute("data-window");
      const r = b.getBoundingClientRect();
      if (!r.width) continue;
      live.set(id, b);
      const icon = b.querySelector(".mari-window-bubble__icon");
      barMemo.set(id, { l: r.left, t: r.top, w: r.width, h: r.height, label: b.getAttribute("aria-label") || b.title || "",
        icon: icon ? icon.cloneNode(true) : null,
        extra: [...b.children].filter((c) => !c.classList.contains("mari-window-bubble__paint") && !c.classList.contains("mari-window-bubble__icon")).map((c) => c.cloneNode(true)) });
    }
  }
  const openIds = new Set();
  if (root) for (const w of document.querySelectorAll('[data-window][role="dialog"]')) if (!w.hidden) openIds.add(w.getAttribute("data-window"));
  const items = [];
  for (const [id, m] of barMemo) {
    if (!live.has(id) && !openIds.has(id)) continue;
    if (m.t < 110 && m.l + m.w / 2 > W * 0.5) items.push({ id, ...m, open: openIds.has(id) });
  }
  items.sort((x, y) => x.l - y.l);
  const groups = [];
  for (const it of items) {
    const g = groups[groups.length - 1];
    const last = g?.[g.length - 1];
    if (last && it.l - (last.l + last.w) < 24 && it.l - (last.l + last.w) > -6 && Math.abs(last.t - it.t) < 12) g.push(it);
    else groups.push([it]);
  }
  const group = groups.filter((g) => g.length >= 2).sort((x, y) => y.length - x.length)[0];
  for (const b of document.querySelectorAll(`[data-${NS}-proxied]`)) if (!group || !group.some((it) => it.id === b.getAttribute("data-window"))) b.removeAttribute(`data-${NS}-proxied`);
  if (!group) {
    barEl?.remove();
    barEl = null;
    barBtns.clear();
    return;
  }
  for (const it of group) live.get(it.id)?.setAttribute(`data-${NS}-proxied`, "");
  if (!barEl) {
    barEl = h("div", { class: `${NS}-bar`, role: "toolbar", "aria-label": "도구" });
    document.body.append(barEl);
  }
  const pad = 4;
  const left = group[0].l, top = Math.min(...group.map((g) => g.t));
  const right = Math.max(...group.map((g) => g.l + g.w)), bottom = Math.max(...group.map((g) => g.t + g.h));
  Object.assign(barEl.style, { left: `${left - pad}px`, top: `${top - pad}px`, width: `${right - left + pad * 2}px`, height: `${bottom - top + pad * 2}px` });
  const keep = new Set(group.map((g) => g.id));
  for (const [id, btn] of barBtns) if (!keep.has(id)) { btn.remove(); barBtns.delete(id); }
  for (const it of group) {
    let btn = barBtns.get(it.id);
    if (!btn) {
      btn = h("button", { type: "button", class: `${NS}-barbtn`, "aria-label": it.label, title: it.label });
      btn.append(h("span", { class: `${NS}-barhi`, "aria-hidden": "true" }));
      const face = h("span", { class: `${NS}-barface` });
      if (it.icon) face.append(it.icon.cloneNode(true));
      for (const x of it.extra) face.append(x.cloneNode(true));
      btn.append(face);
      // 누르는 순간 창이 열려 있었는지 기억해 둔다 (바깥 클릭으로 창이 먼저 닫히면서 다시 열리는 것을 막음)
      btn.addEventListener("pointerdown", () => { btn._wasOpen = btn.classList.contains("is-open"); });
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = it.id;
        const win = [...document.querySelectorAll('[data-window][role="dialog"]')].find((w) => w.getAttribute("data-window") === id && !w.hidden);
        const wasOpen = btn._wasOpen ?? !!win;
        btn._wasOpen = undefined;
        if (wasOpen) {
          win?.querySelector('[data-window-control="close"]')?.click();
          btn.classList.remove("is-open");
        } else {
          btn.classList.add("is-open");
          const real = [...document.querySelectorAll(".mari-window-bubble[data-window]")].find((b) => b.getAttribute("data-window") === id);
          real?.click();
        }
        btn._holdUntil = Date.now() + 450; // 창이 실제로 열리고 닫히는 동안 표시가 되돌아가며 깜빡이지 않게
        btn.classList.add("is-tap");
        window.setTimeout(() => btn.classList.remove("is-tap"), 180);
        window.setTimeout(queueToolbar, 60);
      });
      barEl.append(btn);
      barBtns.set(it.id, btn);
    }
    Object.assign(btn.style, { left: `${it.l - left + pad}px`, top: `${it.t - top + pad}px`, width: `${it.w}px`, height: `${it.h}px` });
    if (!(btn._holdUntil > Date.now())) {
      btn.classList.toggle("is-open", it.open);
      btn.setAttribute("aria-pressed", String(it.open));
    }
  }
}
let toolbarQueued = false;
function queueToolbar() {
  if (toolbarQueued) return;
  toolbarQueued = true;
  requestAnimationFrame(() => { toolbarQueued = false; try { syncToolbar(); } catch {} });
}
const toolbarTimer = window.setInterval(queueToolbar, 500);
window.addEventListener("resize", queueToolbar);
cleanups.push(() => {
  window.clearInterval(toolbarTimer);
  window.removeEventListener("resize", queueToolbar);
  barEl?.remove();
  barEl = null;
  for (const b of document.querySelectorAll(`[data-${NS}-proxied]`)) b.removeAttribute(`data-${NS}-proxied`);
});

// ── 시작 ──
// 예전 버전이 남겨 둔 요소(빈 알약 등)가 화면에 남아 있으면 지운다
for (const old of document.querySelectorAll(`.${NS}-tray, .${NS}-ghost, .${NS}-reveal, .${NS}-bar`)) old.remove();
const onKey = (e) => {
  if (e.key !== "Escape") return;
  if (state.full) closeFull();
  else closePop();
};
const onDocClick = (e) => {
  if (!state.open || !popEl) return;
  if (popEl.contains(e.target) || pillEl?.contains(e.target)) return;
  closePop();
};
document.addEventListener("keydown", onKey);
document.addEventListener("pointerdown", onDocClick, true);
let relabelQueued = false;
const observer = new MutationObserver(() => {
  if (relabelQueued) return;
  relabelQueued = true;
  requestAnimationFrame(() => {
    relabelQueued = false;
    relabel(document.body);
    try { enhanceWidgets(); } catch {}
    try { enhanceInput(); } catch {}
    try { enhanceMore(); } catch {}
    try { enhanceInventory(); } catch {}
    try { enhanceWidgetIcons(document.body); } catch {}
    try { harvestCrops(); } catch {}
    try { enhanceSideLines(); } catch {}
    try { enhanceNameTags(); } catch {}
    try { enhanceMini(); } catch {}
    try { enhanceSheetView(); } catch {}
    try { enhanceCombat(); } catch {}
    queueContrast();
    queuePack();
    queueGhosts();
    queueToolbar();
  });
});
observer.observe(document.body, { childList: true, subtree: true });
relabel(document.body);
try { enhanceInput(); } catch {}
try { enhanceMore(); } catch {}
const poll = window.setInterval(() => refresh().catch(() => {}), POLL_MS);
refresh().catch(() => {});

const stop = () => {
  window.clearInterval(poll);
  observer.disconnect();
  document.removeEventListener("keydown", onKey);
  document.removeEventListener("pointerdown", onDocClick, true);
  for (const fn of cleanups) fn();
  teardownUi();
};
if (typeof marinara !== "undefined" && typeof marinara.onCleanup === "function") marinara.onCleanup(stop);
else window.__mguStop = stop;
