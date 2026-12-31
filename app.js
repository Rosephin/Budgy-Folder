/* =====================================================================
   Budget Folder – app logic
   1 Helpers · 2 State · 3 Rendering · 4 Forms · 5 Page-turn · 6 Start-up
   ===================================================================== */

/* ---------- 1. Helpers & constants ---------- */
const $ = (id) => document.getElementById(id);

const STORAGE_KEY = "budgetFolder.v2";
const THEME_KEY = "budgetFolder.theme";
const TAB_ORDER = ["budget", "tobuy", "cart"];
const PERIOD_LABELS = {
  day: "Daily",
  trip: "Single-trip",
  week: "Weekly",
  month: "Monthly",
};
const REDUCED_MOTION = matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const newId = () => Date.now() + Math.random();

const money = (n) =>
  "$" +
  (Math.round(n * 100) / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const escapeHtml = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

/* ---------- 2. State (saved in the phone's localStorage) ---------- */
let state = { budget: null, toBuy: [], cart: [], history: [] };
let currentTab = "budget";
let selectedPeriod = "week"; // period chosen on the "set your budget" form

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (saved && typeof saved === "object") Object.assign(state, saved);
} catch {
  /* storage unavailable or corrupted: start empty */
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

/** Cart total: every line is quantity × price each. */
const totalSpent = () =>
  state.cart.reduce((sum, item) => sum + item.qty * item.price, 0);

/** Estimated cost of the to-buy items that are not ticked yet. */
const totalPlanned = () =>
  state.toBuy
    .filter((item) => !item.done)
    .reduce((sum, item) => sum + (item.est || 0), 0);

/* ---------- 3. Rendering ---------- */
function showTab(tab) {
  currentTab = tab;
  document
    .querySelectorAll(".tab")
    .forEach((button) =>
      button.setAttribute("aria-selected", button.dataset.t === tab),
    );
  TAB_ORDER.forEach((name) => ($("p-" + name).hidden = name !== tab));
  $("sheet").dataset.tab = tab; // CSS picks the page colours from this
  render();
}

function renderBudget() {
  const budget = state.budget;
  $("setup").hidden = !!budget;
  $("gaugeView").hidden = !budget;
  document
    .querySelectorAll("#seg button")
    .forEach((button) =>
      button.setAttribute("aria-pressed", button.dataset.p === selectedPeriod),
    );
  if (!budget) return;

  const spent = totalSpent();
  const planned = totalPlanned();
  const left = budget.amt - spent;
  const percent = (value) => clamp((value / budget.amt) * 100, 0, 100);
  const periodLabel = PERIOD_LABELS[budget.period];

  $("gTitle").textContent = periodLabel + " budget";
  $("gSpent").setAttribute("stroke-dasharray", percent(spent) + " 100");
  $("gSpent").setAttribute(
    "stroke",
    spent > budget.amt ? "var(--bad)" : "var(--c1)",
  );
  $("gPlan").setAttribute(
    "stroke-dasharray",
    percent(spent + planned) + " 100",
  );
  $("gBig").textContent = money(budget.amt);
  $("gPer").textContent = "your " + periodLabel.toLowerCase() + " budget";
  $("sSpent").textContent = money(spent);
  $("sPlan").textContent = money(planned);
  $("sLeft").textContent = money(left);
  $("sLeft").style.color = left < 0 ? "var(--bad)" : "";
}

function renderToBuy() {
  $("tbList").innerHTML = state.toBuy.length
    ? state.toBuy
        .map(
          (item) => `
        <li class="item ${item.done ? "done" : ""}">
          <button class="chk ${item.done ? "on" : ""}" data-id="${item.id}" aria-label="Tick ${escapeHtml(item.name)}">${item.done ? "✓" : ""}</button>
          <span class="t">${escapeHtml(item.name)}</span>
          ${item.est ? `<span class="e">${money(item.est)}</span>` : ""}
          <button class="x" data-del="${item.id}" aria-label="Remove">×</button>
        </li>`,
        )
        .join("")
    : '<li class="empty">Nothing yet. Add what you need above.</li>';
}

function renderCart() {
  $("cList").innerHTML = state.cart
    .map(
      (item, index) => `
      <div class="itm">
        <div class="ln">
          <span class="n">${index + 1}.</span>
          <span>${escapeHtml(item.name)}</span>
          <span class="q">${item.qty}</span>
          <span class="p">${item.price.toFixed(2)}</span>
          <button class="x" data-cdel="${item.id}" aria-label="Remove line">×</button>
        </div>
        <div class="lt">= ${money(item.qty * item.price)}</div>
      </div>`,
    )
    .join("");
  $("eNum").textContent = state.cart.length + 1 + ".";
  $("rCount").textContent = state.cart.length;
  $("rTotal").textContent = money(totalSpent());
  updateSaveButtons();
}

/** Red banner shown on every tab while the cart is over budget. */
function renderWarning() {
  const budget = state.budget;
  const spent = totalSpent();
  const isOver = !!budget && spent > budget.amt;

  $("warn").hidden = !isOver;
  if (isOver) {
    $("warn").textContent =
      `Warning: you are ${money(spent - budget.amt)} over your ${PERIOD_LABELS[budget.period].toLowerCase()} budget of ${money(budget.amt)}.`;
  }
  $("rTotal").style.color = isOver ? "var(--bad)" : "";
}

function render() {
  if (currentTab === "budget") renderBudget();
  if (currentTab === "tobuy") renderToBuy();
  if (currentTab === "cart") renderCart();
  renderWarning();
}

/* ---------- 4. Forms & buttons ---------- */
/** Run `action` when Enter is pressed in any of the given inputs. */
function onEnter(inputIds, action) {
  inputIds.forEach((id) =>
    $(id).addEventListener("keydown", (e) => {
      if (e.key === "Enter") action();
    }),
  );
}

// Budget page
document.querySelectorAll("#seg button").forEach((button) => {
  button.onclick = () => {
    selectedPeriod = button.dataset.p;
    renderBudget();
  };
});

$("save").onclick = () => {
  const amount = parseFloat($("amt").value);
  if (!(amount > 0)) return $("amt").focus();
  state.budget = { amt: amount, period: selectedPeriod };
  saveState();
  render();
};

$("edit").onclick = () => {
  state.budget = null;
  $("amt").value = "";
  render();
};

// To-Buy page
function addToBuyItem() {
  const name = $("tbName").value.trim();
  if (!name) return $("tbName").focus();
  state.toBuy.push({
    id: newId(),
    name,
    est: parseFloat($("tbEst").value) || 0,
    done: false,
  });
  $("tbName").value = "";
  $("tbEst").value = "";
  saveState();
  render();
  $("tbName").focus();
}
$("tbAdd").onclick = addToBuyItem;
onEnter(["tbName", "tbEst"], addToBuyItem);

$("tbList").onclick = (e) => {
  const tick = e.target.closest("[data-id]");
  const remove = e.target.closest("[data-del]");
  if (tick) {
    const item = state.toBuy.find((i) => String(i.id) === tick.dataset.id);
    if (item) item.done = !item.done;
  }
  if (remove)
    state.toBuy = state.toBuy.filter(
      (i) => String(i.id) !== remove.dataset.del,
    );
  if (tick || remove) {
    saveState();
    render();
  }
};

// Cart page
function addCartItem() {
  const name = $("eName").value.trim();
  if (!name) return $("eName").focus();
  state.cart.push({
    id: newId(),
    name,
    qty: parseInt($("eQty").value) || 1,
    price: parseFloat($("ePrice").value) || 0, // price for ONE item
  });
  ["eName", "eQty", "ePrice"].forEach((id) => ($(id).value = ""));
  saveState();
  render();
  $("eName").focus();
}
$("cAdd").onclick = addCartItem;
onEnter(["eName", "eQty", "ePrice"], addCartItem);

$("cList").onclick = (e) => {
  const remove = e.target.closest("[data-cdel]");
  if (!remove) return;
  state.cart = state.cart.filter((i) => String(i.id) !== remove.dataset.cdel);
  saveState();
  render();
};

// "Clear receipt" needs a second tap within 3 seconds to confirm
const clearButton = $("clear");
function resetClearButton() {
  delete clearButton.dataset.sure;
  clearButton.textContent = "Clear receipt";
}
clearButton.onclick = () => {
  if (clearButton.dataset.sure) {
    state.cart = [];
    resetClearButton();
    saveState();
    render();
  } else {
    clearButton.dataset.sure = 1;
    clearButton.textContent = "Tap again to clear";
    setTimeout(resetClearButton, 3000);
  }
};

/* ---------- 5. Page-turn (curl) effect ----------
   Dragging the page sideways builds a few temporary elements:
     • otherPage  – a copy of the sheet showing the next/previous tab
     • flap       – a blank copy of the curled page, reflected across the fold
     • shadows    – one on the flap, one on the page underneath
   The fold is a slanted line; progress goes 0 → 1 as the page turns. */
let turn = null; // the page turn in progress, or null
let drag = null; // the finger drag in progress, or null
let justDragged = false; // stops the tap that ends a drag from clicking a button

const makeDiv = (className, styles = {}) => {
  const div = document.createElement("div");
  div.className = className;
  Object.assign(div.style, styles);
  return div;
};

/** Tabs buttons jump straight to a page (no animation). */
function goToTab(tab) {
  if (!turn && tab !== currentTab) showTab(tab);
}

/** Build the turn. direction: +1 = next tab (page lifts), -1 = previous tab (page lands). */
function beginTurn(direction) {
  const sheet = $("sheet");
  const nextTab = TAB_ORDER[TAB_ORDER.indexOf(currentTab) + direction];
  if (turn || !nextTab) return false;

  // Make sure every page is up to date before copying it
  renderBudget();
  renderToBuy();
  renderCart();

  const {
    offsetLeft: left,
    offsetTop: top,
    offsetWidth: width,
    offsetHeight: height,
  } = sheet;
  const slant = Math.min(44, height * 0.06); // how far the fold leans (px)
  const slantDeg = (Math.atan2(2 * slant, height) * 180) / Math.PI;
  const stripHeight = height * 1.6;
  const stripStyle = {
    top: (height - stripHeight) / 2 + "px",
    height: stripHeight + "px",
    transform: `rotate(${slantDeg}deg)`,
  };
  const box = {
    left: left + "px",
    top: top + "px",
    width: width + "px",
    height: height + "px",
  };

  // Copy of the sheet that shows the other tab
  const otherPage = sheet.cloneNode(true);
  otherPage.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  otherPage.removeAttribute("id");
  otherPage.className = "sheet";
  otherPage.setAttribute("aria-hidden", "true");
  otherPage.dataset.tab = nextTab;
  [...otherPage.children].forEach(
    (section, i) => (section.hidden = TAB_ORDER[i] !== nextTab),
  );
  Object.assign(otherPage.style, {
    position: "absolute",
    left: box.left,
    top: box.top,
    width: box.width,
    pointerEvents: "none",
    transformOrigin: "left center",
  });

  // Flap (blank back of whichever page is curling) and its two shadows
  const curlingTab = direction > 0 ? currentTab : nextTab;
  const wrap = makeDiv("curlW", box); // clips everything to the page area
  const underShadow = makeDiv("curlS", stripStyle);
  const flapWrap = makeDiv("curlFW");
  const flap = makeDiv("sheet curlF", { width: box.width, height: box.height });
  const flapShade = makeDiv("curlG", stripStyle);
  flap.dataset.tab = curlingTab;
  flap.setAttribute("aria-hidden", "true");
  flap.append(flapShade);
  flapWrap.append(flap);
  wrap.append(underShadow, flapWrap);

  sheet.after(otherPage);
  otherPage.after(wrap);

  turn = {
    direction,
    nextTab,
    otherPage,
    wrap,
    underShadow,
    flap,
    flapShade,
    width,
    height,
    slant,
    progress: 0,
    page: direction > 0 ? sheet : otherPage, // the page that is clipped by the fold
  };
  sheet.style.zIndex = direction > 0 ? 2 : 1;
  otherPage.style.zIndex = direction > 0 ? 1 : 3;
  setTurnProgress(0);
  return true;
}

/** Position the fold for a progress value between 0 (flat) and 1 (turned). */
function setTurnProgress(progress) {
  if (!turn) return;
  turn.progress = progress;
  const { width, height, slant, page, wrap, flap, flapShade, underShadow } =
    turn;

  // x of the fold at mid-height; the page edge is fully clear at 0 and fully gone at 1
  const amount = turn.direction > 0 ? progress : 1 - progress;
  const foldX = width + slant - amount * (width + 2 * slant);
  const foldXAt = (y) => foldX + slant - (2 * slant * y) / height; // slanted fold line

  if (foldX - slant >= width) {
    // not started: page fully visible
    page.style.clipPath = "";
    wrap.style.display = "none";
    return;
  }
  if (foldX + slant <= 0) {
    // finished: page fully hidden
    page.style.clipPath = "inset(0 100% 0 0)";
    wrap.style.display = "none";
    return;
  }

  // Keep only the part of the page left of the fold
  page.style.clipPath = `polygon(-30px -30px, ${foldXAt(-30)}px -30px, ${foldXAt(height + 30)}px ${height + 30}px, -30px ${height + 30}px)`;
  wrap.style.display = "block";

  // Reflect a copy of the page across the fold line to make the flap
  const length = Math.hypot(2 * slant, height);
  const ux = (-2 * slant) / length; // unit vector along the fold
  const uy = height / length;
  const [r11, r12, r22] = [2 * ux * ux - 1, 2 * ux * uy, 2 * uy * uy - 1]; // reflection matrix
  const midY = height / 2;
  flap.style.transform = `matrix(${r11}, ${r12}, ${r12}, ${r22}, ${foldX - (r11 * foldX + r12 * midY)}, ${midY - (r12 * foldX + r22 * midY)})`;
  flap.style.clipPath = `polygon(${foldXAt(-40)}px -40px, ${width + 80}px -40px, ${width + 80}px ${height + 40}px, ${foldXAt(height + 40)}px ${height + 40}px)`;

  flapShade.style.left = foldX + "px";
  underShadow.style.left = foldX + "px";
}

/** Ease the turn to `target` (0 or 1), then call `done`. */
function animateTurn(target, done) {
  const from = turn.progress;
  const duration = REDUCED_MOTION ? 1 : Math.abs(target - from) * 420 + 60;
  const startTime = performance.now();

  (function frame(now) {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2;
    setTurnProgress(from + (target - from) * eased);
    if (t < 1) requestAnimationFrame(frame);
    else done();
  })(startTime);
}

/** Finish the turn: commit = go to the other tab, otherwise drop the page back. */
function finishTurn(commit) {
  animateTurn(commit ? 1 : 0, () => {
    const sheet = $("sheet");
    const nextTab = turn.nextTab;
    turn.otherPage.remove();
    turn.wrap.remove();
    turn = null;
    if (commit) showTab(nextTab);
    sheet.style.clipPath = sheet.style.zIndex = "";
  });
}

// --- Finger / mouse drag on the page ---
const sheetEl = $("sheet");

sheetEl.addEventListener("pointerdown", (e) => {
  const ignore =
    turn ||
    e.target.closest("input") ||
    (e.pointerType === "mouse" && e.button);
  if (ignore) return;
  drag = {
    startX: e.clientX,
    startY: e.clientY,
    pointerId: e.pointerId,
    active: false,
  };
});

sheetEl.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const dx = e.clientX - drag.startX;
  const dy = e.clientY - drag.startY;

  // Decide whether this gesture is a page turn (mostly horizontal) or a scroll
  if (!drag.active) {
    if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.4) {
      if (Math.abs(dy) > 14) drag = null;
      return;
    }
    drag.direction = dx < 0 ? 1 : -1; // swipe left = next page
    if (!beginTurn(drag.direction)) {
      drag = null;
      return;
    }
    drag.active = true;
    drag.originX = e.clientX;
    sheetEl.setPointerCapture(e.pointerId);
  }

  // Track speed so a quick flick also turns the page
  const now = performance.now();
  drag.velocity =
    (e.clientX - (drag.lastX ?? e.clientX)) /
    Math.max(1, now - (drag.lastTime ?? now));
  drag.lastX = e.clientX;
  drag.lastTime = now;

  const travelled =
    ((drag.originX - e.clientX) * drag.direction) / (sheetEl.offsetWidth * 0.7);
  setTurnProgress(clamp(travelled, 0, 1));
});

function endDrag(e) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const finished = drag;
  drag = null;
  if (!finished.active) return;

  justDragged = true;
  setTimeout(() => (justDragged = false), 80);

  const farEnough = turn.progress > 0.4;
  const flicked =
    turn.progress > 0.06 && finished.velocity * finished.direction < -0.4;
  finishTurn(farEnough || flicked);
}
sheetEl.addEventListener("pointerup", endDrag);
sheetEl.addEventListener("pointercancel", endDrag);
sheetEl.addEventListener(
  "click",
  (e) => {
    if (justDragged) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true,
);

/* ---------- 6. Theme & start-up ---------- */
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("theme").textContent = theme === "dark" ? "☀ Light" : "☾ Dark";
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
}

let savedTheme = "dark";
try {
  savedTheme = localStorage.getItem(THEME_KEY) || "dark";
} catch {
  /* ignore */
}
$("theme").onclick = () =>
  setTheme(
    document.documentElement.dataset.theme === "dark" ? "light" : "dark",
  );
setTheme(savedTheme);

document.querySelectorAll(".tab").forEach((button) => {
  button.onclick = () => goToTab(button.dataset.t);
});

// Receipt header: today's date and a "No. MMDDYY" number
const today = new Date();
const twoDigits = (n) => String(n).padStart(2, "0");
$("rDate").textContent = today.toLocaleDateString("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});
$("rNo").textContent =
  "No. " +
  twoDigits(today.getMonth() + 1) +
  twoDigits(today.getDate()) +
  String(today.getFullYear()).slice(2);

/* ---------- 7. Old receipts ---------- */
const cartSignature = () => state.cart.map((item) => item.id).join();
const receiptTotal = (items) => items.reduce((sum, i) => sum + i.qty * i.price, 0);
const longDate = (iso) =>
  new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

/** A snapshot of the cart as it is right now. */
const currentReceipt = () => ({
  id: newId(),
  date: new Date().toISOString(),
  signature: cartSignature(),
  items: state.cart.map(({ name, qty, price }) => ({ name, qty, price })),
});

/** The save buttons only appear once the cart has something in it. */
function updateSaveButtons() {
  const saved = state.history.some((r) => r.signature === cartSignature());
  $("keep").hidden = $("picture").hidden = state.cart.length === 0;
  $("keep").disabled = saved;
  $("keep").textContent = saved ? "Saved ✓" : "Save receipt";
}

function renderHistory() {
  const line = (item, index) => `
    <div class="ln">
      <span class="n">${index + 1}.</span>
      <span>${escapeHtml(item.name)} (${item.qty} × ${money(item.price)})</span>
      <span class="p">${money(item.qty * item.price)}</span>
    </div>`;
  $("historyList").innerHTML = state.history.length
    ? state.history
        .map(
          (r) => `
    <div class="receipt">
      <button class="del" data-remove="${r.id}" aria-label="Delete receipt">×</button>
      <h2>My Groceries</h2>
      <div class="d">${longDate(r.date)}</div>
      <div class="dash"></div>
      ${r.items.map(line).join("")}
      <div class="dash"></div>
      <div class="tot"><span>TOTAL</span><span>${money(receiptTotal(r.items))}</span></div>
      <button class="pic" data-pic="${r.id}">Save as picture</button>
    </div>`,
        )
        .join("")
    : "<p>No saved receipts yet. Fill your cart, then tap Save receipt.</p>";
}

/** Draw a receipt on a canvas and hand it over as a PNG picture. */
function saveAsPicture(receipt) {
  const width = 720;
  const rowHeight = 74;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = 460 + receipt.items.length * rowHeight;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fbf8ee";
  ctx.fillRect(0, 0, width, canvas.height);

  const write = (text, x, y, size, { color = "#2b2b2b", align = "left", font = "Walter Turncoat" } = {}) => {
    ctx.font = `${size}px "${font}", cursive`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  };
  const dashedLine = (y) => {
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle = "#9a9a9a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(width - 40, y);
    ctx.stroke();
  };
  const red = { color: "#d62b2b", align: "center", font: "Gloria Hallelujah" };

  write("My Groceries", width / 2, 100, 56, red);
  write(longDate(receipt.date), width / 2, 160, 28, { color: "#6b6b6b", align: "center" });
  dashedLine(200);

  let y = 260;
  receipt.items.forEach((item, index) => {
    const full = `${index + 1}. ${item.name}`;
    let name = full;
    ctx.font = '32px "Walter Turncoat", cursive';
    while (name.length > 4 && ctx.measureText(name + "…").width > 460) name = name.slice(0, -1);
    write(name === full ? full : name + "…", 40, y, 32);
    write(money(item.qty * item.price), width - 40, y, 32, { align: "right" });
    write(`${item.qty} × ${money(item.price)}`, 80, y + 32, 24, { color: "#6b6b6b" });
    y += rowHeight;
  });

  dashedLine(y);
  write("TOTAL", 40, y + 60, 44);
  write(money(receiptTotal(receipt.items)), width - 40, y + 60, 44, { align: "right" });
  write("Thank you!", width / 2, y + 150, 48, red);

  const fileName = `groceries-${new Date(receipt.date).toLocaleDateString("en-CA")}.png`;
  const base64 = canvas.toDataURL("image/png").split(",")[1];
  const file = new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], fileName, { type: "image/png" });

  // Phones: share sheet (has "Save Image"). Computers: normal download.
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    navigator.share({ files: [file] }).catch(() => {});
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

$("keep").onclick = () => {
  state.history.unshift(currentReceipt()); // newest first
  saveState();
  updateSaveButtons();
};
$("picture").onclick = () => saveAsPicture(currentReceipt());
$("oldReceipts").onclick = () => {
  renderHistory();
  $("history").hidden = false;
};
$("closeHistory").onclick = () => ($("history").hidden = true);
$("historyList").onclick = (e) => {
  const remove = e.target.closest("[data-remove]");
  const picture = e.target.closest("[data-pic]");
  if (remove && confirm("Delete this receipt?")) {
    state.history = state.history.filter((r) => String(r.id) !== remove.dataset.remove);
    saveState();
    renderHistory();
    render();
  }
  if (picture) saveAsPicture(state.history.find((r) => String(r.id) === picture.dataset.pic));
};

/* ---------- 8. Tab hop (mouse hover and click) ----------
   The tab grows upward while its bottom edge stays glued to the page,
   so no gap opens underneath it. Hover hops a little, click hops higher. */
const HOVER_LIFT = 6; // px
const CLICK_LIFT = 16; // px

function hop(button, lift, restart = false) {
  if (REDUCED_MOTION || !button.animate) return;
  if (button.getAnimations().length) {
    if (!restart) return; // already hopping
    button.getAnimations().forEach((animation) => animation.cancel());
  }
  const height = button.offsetHeight;
  const frame = (up) => ({ height: `${height + up}px`, marginTop: `${-up}px` }); // taller by `up`, sticking up out of the row
  button.animate(
    [frame(0), { ...frame(lift), offset: 0.4 }, { ...frame(lift * 0.2), offset: 0.7 }, frame(0)],
    { duration: 420, easing: "ease-out" },
  );
}
document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && hop(button, HOVER_LIFT));
  button.addEventListener("click", () => hop(button, CLICK_LIFT, true));
});

showTab("budget");
