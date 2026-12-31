const STORAGE_KEY = "mantel-screens-prototype-v2";
const PAGE_SIZE = 10;
const FIELD_NAMES = ["first", "last", "email", "phone"];
const FIELD_LABELS = { first: "First name", last: "Last name", email: "Email", phone: "Phone" };
const DEFAULT_BUSINESS = { name: "Mike’s Heating & Air, LLC", address: "example, Sample City, CA 90000", phone: "(626) 586-6730", logo: "images (6).png" };
const DEMO_ROWS = [
  ["Andrew", "Robinson", "andrew.robinson@example.com", "(602) 555-0180"],
  ["Jennifer", "Lewis", "jennifer.lewis@example.com", "(212) 555-0182"],
  ["Mary", "Lopez", "mary.lopez@example.com", "(312) 555-0158"],
  ["Michelle", "Chen", "michelle.chen@example.com", "(206) 555-0163"],
  ["Joseph", "Brown", "joseph.brown@example.com", "(303) 555-0162"],
  ["Sam", "Okafor", "sam@example.com", "(555) 555-0112"],
  ["Sam", "Okafor", "sam@example.com", "(555) 555-0112"],
  ["Priya", "Nair", "priya-at-example.com", "(555) 555-0134"],
  ["Luis", "Ortega", "luis@example.com", "(555) 555-0158"],
  ["Mei", "Chen", "mei@example.com", "(555) 555-0171"],
  ["Ava", "Patel", "ava@example.com", "(555) 555-0183"],
  ["Noah", "Kim", "noah@example.com", "(555) 555-0196"],
  ["Elena", "Cruz", "elena@exampl", "(555) 555-0207"],
  ["Marcus", "Bell", "marcus@example.com", "(555) 555-0219"],
  ["Owen", "Park", "owen@example.com", ""],
  ["Grace", "Liu", "grace@example.com", ""],
  ["Theo", "Grant", "theo@example.com", ""],
  ["Ari", "Lopez", "ari@example.com", "(555) 555-0228"],
  ["Ari", "Lopez", "ari@example.com", "(555) 555-0228"],
  ["Maya", "Brooks", "maya@example.com", "(555) 555-0241"],
  ["Maya", "Brooks", "maya@example.com", "(555) 555-0241"],
  ["William", "Sanchez", "william.sanchez@", "(555) 555-0255"],
];

const emptyState = () => ({
  screen: -1,
  business: { ...DEFAULT_BUSINESS },
  businessDone: false,
  verified: false,
  importStarted: false,
  reviewStarted: false,
  finishStarted: false,
  customers: [],
  page: 1,
  filter: "all",
  sort: "none",
  search: "",
  selected: [],
  aiFilter: "",
  reviewComplete: false,
  completed: false,
});
let state = restore();
state.screen = -1;
state.business = Object.fromEntries(Object.entries(DEFAULT_BUSINESS).map(([key, value]) => [key, state.business?.[key] || value]).concat(state.business?.logoData ? [["logoData", state.business.logoData]] : []));
let csvData = null;
let toastTimer;
let logoPreviewUrl = "";
let manualAppendToExisting = false;
const el = (id) => document.getElementById(id);

function restore() {
  try { return { ...emptyState(), ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") }; }
  catch { return emptyState(); }
}
function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* Browser storage may be unavailable. */ } }
function idFor(index = 0) { return `${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 7)}`; }
state.customers = (state.customers || []).map((customer, index) => ({ ...customer, id: customer.id || idFor(index) }));
function toast(message, error = false) {
  const node = document.createElement("div"); node.className = `toast${error ? " error" : ""}`; node.textContent = message;
  el("toastRegion").append(node); window.clearTimeout(toastTimer); toastTimer = window.setTimeout(() => node.remove(), 3200);
}
function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function escapeAttr(value) { return escapeHtml(value).replace(/`/g, "&#96;"); }
function digits(value) { return String(value || "").replace(/\D/g, ""); }
function validPhone(value) { const phone = digits(value); return phone.length === 10 || (phone.length === 11 && phone.startsWith("1")); }
function formatPhone(value) {
  let phone = digits(value); if (phone.length === 11 && phone.startsWith("1")) phone = phone.slice(1);
  return phone.length === 10 ? `(${phone.slice(0, 3)}) ${phone.slice(3, 6)}-${phone.slice(6)}` : String(value || "").trim();
}
function validEmail(value) { return /^\S+@\S+\.\S{2,}$/.test(String(value || "").trim()); }
function suggestedEmail(value, customer = null) {
  if (customer?.first?.toLowerCase() === "william" && customer?.last?.toLowerCase() === "sanchez") return "william.sanchez@example.com";
  let email = String(value || "").trim().replace(/-at-/i, "@");
  if (email.includes("@")) {
    const [local, domain] = email.split("@");
    if (domain?.toLowerCase() === "example.com" && local.toLowerCase().endsWith("example.com")) {
      email = `${local.slice(0, -"example.com".length)}@${domain}`;
    }
  } else {
    if (email.toLowerCase().endsWith("example.com")) email = email.slice(0, -"example.com".length);
    email = `${email}@example.com`;
  }
  if (!email.includes(".")) email += ".com";
  return email;
}

const screens = { checklist: -1, business: 0, checking: 1, verified: 2, failed: 3, import: 4, review: 5, final: 6, complete: 7 };
function go(screen) {
  if (screen === 4) state.importStarted = true;
  if (screen === 5) state.reviewStarted = true;
  if (screen === 6) state.finishStarted = true;
  state.screen = screen; save(); render(); window.scrollTo({ top: 0, behavior: "smooth" });
}
function render() {
  syncProfile();
  const names = ["checklist", "business", "checking", "verified", "failed", "import", "review", "final", "complete"];
  names.forEach((name) => {
    const target = el(`${name}Screen`);
    if (target) target.hidden = state.screen !== screens[name];
  });
  const flow = state.screen >= 0;
  el("flowScreen").hidden = !flow;
  document.querySelectorAll(".step").forEach((button) => {
    const step = Number(button.dataset.step);
    button.classList.toggle("active", step === state.screen || (step === 0 && [1, 2, 3].includes(state.screen)));
    button.classList.toggle("done", (step === 0 && state.businessDone && state.screen >= 4) || (step === 4 && state.customers.length && state.screen >= 5) || (step === 5 && state.reviewComplete && state.screen >= 6));
  });
  el("stepTime").textContent = state.screen >= 6 ? "About 1 min left" : state.screen === 5 ? "About 3 min left" : state.screen === 4 ? "About 4 min left" : "About 5 min left";
  if (state.screen === -1) renderChecklist();
  if (state.screen === 0) syncBusiness();
  if (state.screen === 5) renderReview();
  if (state.screen === 6) renderFinal();
  if (state.screen === 7) el("goDashboard").focus({ preventScroll: true });
}

function renderChecklist() {
  const issueCount = getIssues().length;
  const complete = [state.businessDone, state.customers.length > 0, state.reviewComplete && issueCount === 0, state.completed].filter(Boolean).length;
  el("checklistProgress").textContent = `${complete} of 4 sections complete`;
  el("startSetup").textContent = complete > 0 ? "Continue setup" : "Start setup";
  const businessStarted = [state.business.name, state.business.address, state.business.phone, state.business.logo].some(Boolean);
  const businessStatus = state.businessDone ? "Complete" : businessStarted ? "Started" : "Not started";
  const importStatus = state.customers.length ? "Complete" : state.importStarted || state.invitedEmail ? "Started" : "Not started";
  const reviewStatus = state.reviewComplete && issueCount === 0 ? "Complete" : state.customers.length || state.reviewStarted ? "Started" : "Not started";
  const finishStatus = state.completed ? "Complete" : state.finishStarted ? "Started" : "Not started";
  const statuses = [
    ["statusBusiness", businessStatus, businessStatus === "Complete"],
    ["statusImport", importStatus, importStatus === "Complete"],
    ["statusReview", reviewStatus, reviewStatus === "Complete"],
    ["statusFinish", finishStatus, finishStatus === "Complete"],
  ];
  statuses.forEach(([id, text, done]) => { el(id).textContent = text; el(id).classList.toggle("complete", done); });
  document.querySelectorAll(".checklist-row").forEach((row, index) => row.classList.toggle("section-complete", statuses[index][2]));
}
function openStep(step) {
  if (step === 0) { go(0); return; }
  if (!state.businessDone || !state.verified) { toast("Verify your business details first.", true); go(0); return; }
  if (step === 4) { go(4); return; }
  if (!state.customers.length) { toast("Import or invite your customer list first.", true); go(4); return; }
  if (step === 5) { go(5); return; }
  if (step === 6) {
    if (getIssues().length) { toast("Resolve or review the flagged customer details first.", true); go(5); return; }
    state.reviewComplete = true; go(6);
  }
}
document.querySelectorAll("[data-open-step]").forEach((button) => button.addEventListener("click", () => openStep(Number(button.dataset.openStep))));
document.querySelectorAll(".step").forEach((button) => button.addEventListener("click", () => openStep(Number(button.dataset.step))));
el("startSetup").addEventListener("click", () => go(state.businessDone ? (state.customers.length ? 5 : 4) : 0));
el("flowBack").addEventListener("click", () => {
  if (state.screen === 0 || state.screen === 1) go(-1);
  else if (state.screen === 2 || state.screen === 3) go(0);
  else if (state.screen === 4) go(2);
  else if (state.screen === 5) go(4);
  else if (state.screen === 6) go(5);
  else go(-1);
});
document.querySelectorAll("[data-finish-later]").forEach((button) => button.addEventListener("click", () => { save(); go(-1); toast("Progress saved. You’re back at the setup checklist."); }));
document.querySelectorAll("[data-toast]").forEach((button) => button.addEventListener("click", () => toast(button.dataset.toast)));

function syncBusiness() {
  el("businessName").value = state.business.name;
  el("businessAddress").value = state.business.address;
  el("businessPhone").value = state.business.phone;
  el("logoName").textContent = state.business.logo;
  syncProfile();
}
[["businessName", "name"], ["businessAddress", "address"], ["businessPhone", "phone"]].forEach(([id, key]) => el(id).addEventListener("input", (event) => { state.business[key] = event.target.value; save(); }));
el("logoBrowse").addEventListener("click", () => el("logoFile").click());
el("logoFile").addEventListener("change", (event) => {
  const file = event.target.files[0]; if (!file) return;
  if (file.size > 5 * 1024 * 1024) { toast("Choose a logo under 5 MB.", true); return; }
  state.business.logo = file.name; el("logoName").textContent = file.name;
  if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
  logoPreviewUrl = URL.createObjectURL(file); el("profileImage").src = logoPreviewUrl;
  el("profileImage").hidden = false; el("profileInitial").hidden = true; el("profileName").textContent = state.business.name || file.name;
  const reader = new FileReader(); reader.onload = () => { state.business.logoData = reader.result; save(); }; reader.readAsDataURL(file);
  save();
});
function syncProfile() {
  const hasLogo = !!state.business.logoData || (!!state.business.logo && !!logoPreviewUrl);
  el("profileInitial").hidden = hasLogo; el("profileImage").hidden = !hasLogo;
  if (hasLogo) el("profileImage").src = state.business.logoData || logoPreviewUrl;
  el("profileName").textContent = state.business.name || "Your profile";
}
el("profileTrigger").addEventListener("click", () => {
  const open = el("profileMenu").hidden; el("profileMenu").hidden = !open; el("profileTrigger").setAttribute("aria-expanded", String(open));
});
el("logoutButton").addEventListener("click", () => { el("profileMenu").hidden = true; el("profileTrigger").setAttribute("aria-expanded", "false"); save(); go(-1); });
document.addEventListener("click", (event) => { if (!event.target.closest(".profile-menu-wrap")) { el("profileMenu").hidden = true; el("profileTrigger").setAttribute("aria-expanded", "false"); } });
function fieldError(input, message) {
  input.classList.toggle("invalid", !!message);
  const error = input.closest(".field")?.querySelector(".field-error"); if (error) error.textContent = message || "";
}
function suggestedAddress(query) {
  const value = query.trim();
  if (value.includes(",")) return value;
  return `${value}, Sample City, CA 90000`;
}
el("businessAddress").addEventListener("input", (event) => {
  const input = event.currentTarget, query = input.value.trim(), box = el("addressSuggestions");
  if (query.length < 5) { box.hidden = true; box.innerHTML = ""; return; }
  const suggestion = suggestedAddress(query);
  box.innerHTML = `<button type="button" class="suggestion">${escapeHtml(suggestion)} <small>Autofill suggested address</small></button>`;
  box.hidden = false;
  box.querySelector("button").addEventListener("click", () => { input.value = suggestion; state.business.address = suggestion; save(); box.hidden = true; });
});
el("businessAddress").addEventListener("keydown", (event) => { if (event.key === "Enter" && !el("addressSuggestions").hidden) { event.preventDefault(); el("addressSuggestions button")?.click(); } });
el("businessForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = el("businessName"), address = el("businessAddress"), phone = el("businessPhone");
  let valid = true;
  [[name, name.value.trim() ? "" : "Enter your legal business name."], [address, address.value.trim() ? "" : "Enter your business address."], [phone, validPhone(phone.value) ? "" : "Enter a valid 10-digit phone number."]].forEach(([input, error]) => { fieldError(input, error); if (error) valid = false; });
  if (!valid) { toast("Check the highlighted business details.", true); return; }
  state.business = { ...state.business, name: name.value.trim(), address: address.value.trim(), phone: formatPhone(phone.value) };
  state.businessDone = true; state.verified = false; save(); go(1);
  window.setTimeout(() => {
    if (state.screen !== 1) return;
    const combined = `${state.business.name} ${state.business.address}`.toLowerCase();
    if (combined.includes("mismatch") || combined.includes("unverified") || combined.includes("not found")) go(3);
    else { state.verified = true; save(); go(2); }
  }, 1600);
});
el("verificationInfo").addEventListener("click", (event) => { event.preventDefault(); toast("Verification checks your business name and address against registration records."); });
el("verifiedNext").addEventListener("click", () => go(4));
el("editBusiness").addEventListener("click", () => go(0));
el("verificationHelp").addEventListener("click", () => toast("Contact your business registration partner for help verifying the legal name and address."));

// Local CSV import, column repair by select menu or drag-and-drop, and an invite path.
el("importCsv").addEventListener("click", () => csvData ? commitImport() : el("csvFile").click());
el("replaceCsv").addEventListener("click", () => el("csvFile").click());
el("dropZone").addEventListener("click", () => el("csvFile").click());
el("dropZone").addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") el("csvFile").click(); });
el("dropZone").addEventListener("dragover", (event) => { event.preventDefault(); el("dropZone").classList.add("drag-over"); });
el("dropZone").addEventListener("dragleave", () => el("dropZone").classList.remove("drag-over"));
el("dropZone").addEventListener("drop", (event) => { event.preventDefault(); el("dropZone").classList.remove("drag-over"); if (event.dataTransfer.files[0]) loadCsv(event.dataTransfer.files[0]); });
el("csvFile").addEventListener("change", (event) => { if (event.target.files[0]) loadCsv(event.target.files[0]); event.target.value = ""; });
el("sendInvite").addEventListener("click", () => {
  const input = el("inviteEmail"), email = input.value.trim();
  if (!validEmail(email)) { fieldError(input, "Enter a valid email address."); return; }
  fieldError(input, ""); state.invitedEmail = email; save(); toast(`Invite sent to ${email}. You can check progress later.`);
});
function parseCsv(text) {
  const rows = []; let row = [], value = "", quote = false; text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"' && quote && text[i + 1] === '"') { value += '"'; i++; }
    else if (char === '"') quote = !quote;
    else if (char === "," && !quote) { row.push(value.trim()); value = ""; }
    else if ((char === "\n" || char === "\r") && !quote) { if (char === "\r" && text[i + 1] === "\n") i++; row.push(value.trim()); if (row.some(Boolean)) rows.push(row); row = []; value = ""; }
    else value += char;
  }
  row.push(value.trim()); if (row.some(Boolean)) rows.push(row); return rows;
}
async function loadCsv(file) {
  try {
    const rows = parseCsv(await file.text());
    if (rows.length < 2) throw new Error("Choose a CSV with a header and at least one customer row.");
    csvData = { headers: rows[0], rows: rows.slice(1).filter((row) => row.some((cell) => cell.trim())) };
    el("dropLabel").textContent = file.name;
    renderMapping(); el("mappingArea").hidden = false;
    updateAddAllVisibility();
  } catch (error) { toast(error.message || "We couldn’t read that CSV.", true); }
}
function inferredField(header) {
  const key = header.toLowerCase().replace(/[^a-z]/g, "");
  if (/^(first|firstname|givenname)$/.test(key)) return "first";
  if (/^(last|lastname|surname|familyname)$/.test(key)) return "last";
  if (/^(email|emailaddress)$/.test(key)) return "email";
  if (/^(phone|phonenumber|mobile|telephone|cell)$/.test(key)) return "phone";
  return "ignore";
}
function renderMapping() {
  const assignments = csvData.headers.map(inferredField);
  el("mappingGrid").innerHTML = csvData.headers.map((header, index) => `<div class="map-card" draggable="true" data-card="${index}"><span class="source-chip" draggable="true" data-drag="${index}">${escapeHtml(header || `Column ${index + 1}`)}</span><label>Map to<select data-map="${index}"><option value="ignore">Skip column</option>${FIELD_NAMES.map((field) => `<option value="${field}" ${assignments[index] === field ? "selected" : ""}>${FIELD_LABELS[field]}</option>`).join("")}</select></label></div>`).join("");
  el("previewHead").innerHTML = `<tr>${csvData.headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr>`;
  el("previewBody").innerHTML = csvData.rows.slice(0, 3).map((row) => `<tr>${csvData.headers.map((_, i) => `<td>${escapeHtml(row[i] || "—")}</td>`).join("")}</tr>`).join("");
  el("mappingGrid").querySelectorAll("[data-drag]").forEach((chip) => chip.addEventListener("dragstart", (event) => event.dataTransfer.setData("text/plain", chip.dataset.drag)));
  el("mappingGrid").querySelectorAll("[data-card]").forEach((card) => {
    card.addEventListener("dragover", (event) => { event.preventDefault(); card.classList.add("drag-over"); });
    card.addEventListener("dragleave", () => card.classList.remove("drag-over"));
    card.addEventListener("drop", (event) => {
      event.preventDefault(); card.classList.remove("drag-over");
      const from = el("mappingGrid").querySelector(`[data-map="${event.dataTransfer.getData("text/plain")}"]`), to = card.querySelector("select");
      if (from && from !== to) [from.value, to.value] = [to.value, from.value];
    });
  });
}
function mappedCsvCustomers() {
  if (!csvData) return null;
  const map = {}; el("mappingGrid").querySelectorAll("select").forEach((select, index) => { if (select.value !== "ignore") map[select.value] = index; });
  const missing = FIELD_NAMES.filter((field) => map[field] === undefined);
  if (missing.length) { toast(`Map ${missing.map((field) => FIELD_LABELS[field].toLowerCase()).join(", ")} before importing.`, true); el("mappingArea").hidden = false; return null; }
  return csvData.rows.map((row, index) => ({ id: idFor(index), first: row[map.first] || "", last: row[map.last] || "", email: row[map.email] || "", phone: row[map.phone] || "", ackMissing: false, ackDuplicate: false, ackInvalid: false })).filter((customer) => customer.first || customer.last || customer.email || customer.phone);
}
function commitImport() {
  const customers = mappedCsvCustomers();
  if (!customers) return;
  state.customers = customers;
  state.page = 1; state.selected = []; state.reviewComplete = false; save(); go(5);
}
el("importMapped").addEventListener("click", commitImport);
el("sampleList").addEventListener("click", () => {
  state.customers = DEMO_ROWS.map(([first, last, email, phone], index) => ({ id: idFor(index), first, last, email, phone, ackMissing: false, ackDuplicate: false }));
  state.page = 1; state.selected = []; state.reviewComplete = false; save(); go(5);
});

function getIssues() {
  const issues = [];
  const emailGroups = new Map(), phoneGroups = new Map();
  state.customers.forEach((customer) => {
    if (!String(customer.phone || "").trim() && !customer.ackMissing) issues.push({ type: "missing", customer });
    if (String(customer.phone || "").trim() && !validPhone(customer.phone) && !customer.ackInvalid) issues.push({ type: "invalid-phone", customer });
    if (customer.email && !validEmail(customer.email) && !customer.ackInvalid) issues.push({ type: "invalid-email", customer });
    const email = String(customer.email || "").trim().toLowerCase();
    if (email) { if (!emailGroups.has(email)) emailGroups.set(email, []); emailGroups.get(email).push(customer); }
    const phone = digits(customer.phone).replace(/^1(?=\d{10}$)/, "");
    if (phone.length === 10) { if (!phoneGroups.has(phone)) phoneGroups.set(phone, []); phoneGroups.get(phone).push(customer); }
  });
  const duplicateLinks = new Map(state.customers.map((customer) => [customer.id, new Set()]));
  for (let leftIndex = 0; leftIndex < state.customers.length; leftIndex++) {
    for (let rightIndex = leftIndex + 1; rightIndex < state.customers.length; rightIndex++) {
      const left = state.customers[leftIndex], right = state.customers[rightIndex];
      const sameEmail = left.email && right.email && left.email.trim().toLowerCase() === right.email.trim().toLowerCase();
      const leftPhone = digits(left.phone).replace(/^1(?=\d{10}$)/, ""), rightPhone = digits(right.phone).replace(/^1(?=\d{10}$)/, "");
      const samePhone = leftPhone.length === 10 && leftPhone === rightPhone;
      const leftName = `${left.first} ${left.last}`.trim().toLowerCase(), rightName = `${right.first} ${right.last}`.trim().toLowerCase();
      if (sameEmail || samePhone || (leftName && leftName === rightName)) {
        duplicateLinks.get(left.id).add(right.id); duplicateLinks.get(right.id).add(left.id);
      }
    }
  }
  const visitedDuplicates = new Set();
  duplicateLinks.forEach((links, id) => {
    if (!links.size || visitedDuplicates.has(id)) return;
    const cluster = [], queue = [id];
    while (queue.length) {
      const nextId = queue.pop(); if (visitedDuplicates.has(nextId)) continue;
      visitedDuplicates.add(nextId); cluster.push(nextId);
      duplicateLinks.get(nextId)?.forEach((linkedId) => { if (!visitedDuplicates.has(linkedId)) queue.push(linkedId); });
    }
    const members = cluster.map((memberId) => state.customers.find((customer) => customer.id === memberId)).filter(Boolean);
    members.forEach((customer) => {
      const other = members.find((member) => member.id !== customer.id);
      if (!customer.ackDuplicate) issues.push({ type: "duplicate", customer, other });
    });
  });
  return issues;
}
function visibleCustomers() {
  const issues = getIssues(); const search = state.search.trim().toLowerCase();
  let records = state.customers.filter((customer) => {
    const hasIssue = issues.some((issue) => issue.customer.id === customer.id);
    const matchesFilter = state.filter === "all" || (state.filter === "issues" ? hasIssue : !hasIssue);
    const matchesSearch = !search || [customer.first, customer.last, customer.email, customer.phone].join(" ").toLowerCase().includes(search);
    const matchesAI = !state.aiFilter || issues.some((issue) => issue.customer.id === customer.id && (state.aiFilter === "missing" ? issue.type === "missing" : state.aiFilter === "duplicate" ? issue.type === "duplicate" : issue.type.startsWith("invalid")));
    return matchesFilter && matchesSearch && matchesAI;
  });
  if (state.sort !== "none") records.sort((a, b) => String(a[state.sort] || "").localeCompare(String(b[state.sort] || "")));
  return records;
}
function renderReview() {
  const issues = getIssues(), records = visibleCustomers(), pages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  el("reviewScreen").classList.toggle("detailed-review", !!state.aiFilter);
  state.page = Math.min(state.page, pages);
  const offset = (state.page - 1) * PAGE_SIZE, current = records.slice(offset, offset + PAGE_SIZE);
  const duplicateCount = issues.filter((issue) => issue.type === "duplicate").length;
  const missingCount = issues.filter((issue) => issue.type === "missing").length;
  const invalidCount = issues.filter((issue) => issue.type.startsWith("invalid")).length;
  el("customerRows").innerHTML = current.map((customer) => {
    const rowIssues = issues.filter((issue) => issue.customer.id === customer.id);
    const duplicateBad = rowIssues.some((issue) => issue.type === "duplicate");
    const emailBad = duplicateBad || rowIssues.some((issue) => issue.type === "invalid-email");
    const phoneBad = duplicateBad || rowIssues.some((issue) => ["missing", "invalid-phone"].includes(issue.type));
    const selected = state.selected.includes(customer.id);
    const renderCell = (field, value, issue = false) => `<td class="selectable-cell ${issue ? "issue-cell" : ""}" draggable="true" data-cell-field="${field}" data-cell-id="${customer.id}"><span class="cell-value" contenteditable="false" aria-label="${field} for ${escapeAttr(customer.first)} ${escapeAttr(customer.last)}">${escapeHtml(value || "—")}</span></td>`;
    return `<tr class="${selected ? "selected" : ""}"><td class="check-cell"><input type="checkbox" class="row-check" data-id="${customer.id}" ${selected ? "checked" : ""} aria-label="Select ${escapeAttr(customer.first)} ${escapeAttr(customer.last)}" /></td>${renderCell("first", customer.first)}${renderCell("last", customer.last)}${renderCell("email", customer.email, emailBad)}${renderCell("phone", customer.phone, phoneBad)}</tr>`;
  }).join("") || `<tr><td colspan="5" class="empty-state">No customers match this view.</td></tr>`;
  const ready = Math.max(0, state.customers.length - issues.length);
  el("aiSummary").textContent = issues.length ? `${ready} ready, ${issues.length} need a look` : `${state.customers.length} ready`;
  el("aiDescription").textContent = issues.length ? "AI flags issues. You approve changes." : "No issues detected";
  el("rangeLabel").textContent = records.length ? `${offset + 1}–${Math.min(offset + PAGE_SIZE, records.length)} of ${records.length}` : "0 of 0";
  el("prevPage").disabled = state.page <= 1;
  el("nextPage").disabled = state.page >= pages;
  el("headerCheck").checked = current.length > 0 && current.every((customer) => state.selected.includes(customer.id));
  updateBulkSelectionToolbar();
  el("selectAll").hidden = records.length > 0 && records.every((customer) => state.selected.includes(customer.id));
  el("filterSelect").value = state.filter; el("sortSelect").value = state.sort;
  el("aiBack").hidden = !state.aiFilter;
  renderAI(issues, { missingCount, duplicateCount, invalidCount });
  bindTableEvents();
}
function updateBulkSelectionToolbar() {
  const selectedCellCount = el("customerRows").querySelectorAll(".selectable-cell.cell-selected").length;
  const isBulkSelected = state.selected.length > 0 || selectedCellCount > 1;
  el("bulkToolbar").hidden = !isBulkSelected;
  el("selectedCount").textContent = `${state.selected.length || selectedCellCount} selected`;
}
function renderAI(issues, counts) {
  const typeMap = { missing: (issue) => issue.type === "missing", duplicate: (issue) => issue.type === "duplicate", invalid: (issue) => issue.type.startsWith("invalid") };
  const activeIssues = state.aiFilter ? issues.filter(typeMap[state.aiFilter]) : issues;
  el("resolveAll").hidden = activeIssues.length === 0;
  if (!issues.length) {
    el("issueList").innerHTML = "";
    return;
  }
  if (state.aiFilter) {
    const matches = activeIssues;
    const title = state.aiFilter === "missing" ? "Missing phone" : state.aiFilter === "duplicate" ? "Possible duplicates" : "Invalid details";
    el("issueList").innerHTML = `<div class="ai-detail-title">${title} (${matches.length})</div>${matches.map((issue) => {
      const customer = issue.customer;
      const action = issue.type === "missing" ? `<button data-ai-action="ack-missing" data-id="${customer.id}">Add without phone number</button>` : issue.type === "invalid-email" ? `<button data-ai-action="fix-email" data-id="${customer.id}">Accept suggested fix</button>` : issue.type.startsWith("duplicate") ? `<button data-ai-action="keep-duplicate" data-id="${customer.id}">Keep both</button>` : `<button data-ai-action="edit" data-id="${customer.id}">Edit in table</button>`;
      const desc = issue.type === "missing" ? "Needs a phone number" : issue.type === "invalid-email" ? "Email may be misspelled" : issue.type === "duplicate" ? `Matches ${escapeHtml(issue.other?.first || "another customer")} ${escapeHtml(issue.other?.last || "")}` : "Enter a valid 10-digit number";
      const suggestion = issue.type === "invalid-email" ? `<div class="suggested-fix-box"><small>Suggested fix</small><strong>${escapeHtml(suggestedEmail(customer.email, customer))}</strong></div>` : "";
      return `<article class="issue-detail-card"><strong>${escapeHtml(customer.first)} ${escapeHtml(customer.last)}</strong><small>${desc}</small>${suggestion}${action}</article>`;
    }).join("")}`;
  } else {
    const groups = [
      ["missing", "Missing phone", counts.missingCount, "Add a number, or keep as email only."],
      ["duplicate", "Possible duplicates", counts.duplicateCount, "Compare, then merge or keep both."],
      ["invalid", "Invalid details", counts.invalidCount, "Accept a suggested fix or edit."],
    ].filter((group) => group[2] > 0);
    el("issueList").innerHTML = groups.map(([type, title, count, description]) => `<article class="issue-group"><strong>${title} (${count})</strong><p>${description}</p><button data-review-issue="${type}">Review ${count}</button></article>`).join("");
  }
  el("issueList").querySelectorAll("[data-review-issue]").forEach((button) => button.addEventListener("click", () => { state.aiFilter = button.dataset.reviewIssue; renderReview(); }));
  el("issueList").querySelectorAll("[data-ai-action]").forEach((button) => button.addEventListener("click", () => resolveIssue(button.dataset.aiAction, button.dataset.id)));
}
function resolveIssue(action, id) {
  const customer = state.customers.find((row) => row.id === id); if (!customer) return;
  if (action === "ack-missing") customer.ackMissing = true;
  if (action === "keep-duplicate") {
    const duplicate = getIssues().find((issue) => issue.type === "duplicate" && issue.customer.id === id);
    customer.ackDuplicate = true;
    if (duplicate?.other) duplicate.other.ackDuplicate = true;
  }
  if (action === "fix-email") {
    customer.email = suggestedEmail(customer.email, customer);
    customer.ackDuplicate = false;
  }
  if (action === "edit") { renderReview(); openCellEditor(document.querySelector(`[data-cell-field="phone"][data-cell-id="${CSS.escape(id)}"]`)); return; }
  save(); renderReview();
}
function updateAIOnly() {
  const issues = getIssues();
  const counts = { missingCount: issues.filter((issue) => issue.type === "missing").length, duplicateCount: issues.filter((issue) => issue.type === "duplicate").length, invalidCount: issues.filter((issue) => issue.type.startsWith("invalid")).length };
  el("aiSummary").textContent = issues.length ? `${Math.max(0, state.customers.length - issues.length)} ready, ${issues.length} need a look` : `${state.customers.length} ready`;
  el("aiDescription").textContent = issues.length ? "AI flags issues. You approve changes." : "No issues detected";
  renderAI(issues, counts);
}
function commitCell(input, type) {
  const cell = input.closest(".selectable-cell"), customer = state.customers.find((row) => row.id === cell?.dataset.cellId); if (!customer) return;
  const value = input.textContent.trim() === "—" ? "" : input.textContent.trim();
  const changed = value !== String(customer[type] || "").trim();
  if (changed) { customer.ackMissing = false; customer.ackDuplicate = false; customer.ackInvalid = false; }
  if (type === "phone" && value && !validPhone(value)) { customer.phone = value; save(); renderReview(); toast("Enter a valid 10-digit phone number.", true); return; }
  if (type === "email" && value && !validEmail(value)) { customer.email = value; save(); renderReview(); toast("Check the email address format.", true); return; }
  customer[type] = type === "phone" && value ? formatPhone(value) : value;
  customer.ackMissing = false; customer.ackDuplicate = false; customer.ackInvalid = false;
  const fieldName = { first: "First name", last: "Last name", email: "Email", phone: "Phone number" }[type];
  save(); renderReview(); toast(`${fieldName} saved and checked.`);
}
function bindTableEvents() {
  document.querySelectorAll(".row-check").forEach((input) => input.addEventListener("change", () => {
    if (input.checked) state.selected = [input.dataset.id]; else state.selected = state.selected.filter((id) => id !== input.dataset.id);
    save(); renderReview();
  }));
}
function openCellEditor(cell) {
  if (!cell) return;
  const value = cell.querySelector(".cell-value");
  if (!value || value.isContentEditable) return;
  value.dataset.original = value.textContent.trim() === "—" ? "" : value.textContent;
  value.contentEditable = "true";
  value.setAttribute("role", "textbox");
  cell.classList.add("cell-editing");
  cell.draggable = false;
  value.focus();
  const range = document.createRange(); range.selectNodeContents(value); range.collapse(false);
  const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
}
function removeCustomers(ids) {
  if (!window.confirm(`Delete ${ids.length} customer${ids.length === 1 ? "" : "s"}?`)) return;
  state.customers = state.customers.filter((customer) => !ids.includes(customer.id));
  state.selected = state.selected.filter((id) => !ids.includes(id)); state.reviewComplete = false; save(); renderReview(); toast("Customer deleted.");
}
el("filterSelect").addEventListener("change", (event) => { state.filter = event.target.value; state.page = 1; save(); renderReview(); });
el("sortSelect").addEventListener("change", (event) => { state.sort = event.target.value; save(); renderReview(); });
el("headerCheck").addEventListener("change", (event) => {
  const pageRows = visibleCustomers().slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE).map((customer) => customer.id);
  state.selected = event.target.checked ? [...new Set([...state.selected, ...pageRows])] : state.selected.filter((id) => !pageRows.includes(id)); save(); renderReview();
});
el("selectAll").addEventListener("click", () => { state.selected = visibleCustomers().map((customer) => customer.id); save(); renderReview(); });
el("bulkDeselect").addEventListener("click", () => { state.selected = []; save(); renderReview(); });
el("deleteSelected").addEventListener("click", () => {
  const cellIds = [...el("customerRows").querySelectorAll(".selectable-cell.cell-selected")].map((cell) => cell.dataset.cellId);
  const ids = [...new Set(state.selected.length ? state.selected : cellIds)];
  if (ids.length) removeCustomers(ids);
});
el("prevPage").addEventListener("click", () => { state.page = Math.max(1, state.page - 1); save(); renderReview(); });
el("nextPage").addEventListener("click", () => { state.page += 1; save(); renderReview(); });
el("aiBack").addEventListener("click", () => { state.aiFilter = ""; renderReview(); });
el("resolveAll").addEventListener("click", () => {
  const issues = getIssues();
  const matchesFilter = {
    missing: (issue) => issue.type === "missing",
    duplicate: (issue) => issue.type === "duplicate",
    invalid: (issue) => issue.type.startsWith("invalid"),
  };
  const toResolve = state.aiFilter ? issues.filter(matchesFilter[state.aiFilter]) : issues;
  toResolve.forEach((issue) => {
    if (issue.type === "missing") issue.customer.ackMissing = true;
    else if (issue.type === "duplicate") {
      issue.customer.ackDuplicate = true;
      if (issue.other) issue.other.ackDuplicate = true;
    } else issue.customer.ackInvalid = true;
  });
  state.reviewComplete = getIssues().length === 0; save(); renderReview();
});
el("addCustomers").addEventListener("click", () => { state.reviewComplete = getIssues().length === 0; go(6); });
el("manualAdd").addEventListener("click", () => { manualAppendToExisting = false; openManualEntry(); });
el("cancelManualEntry").addEventListener("click", () => { el("manualEntry").hidden = true; el("manualCustomerRows").innerHTML = ""; updateAddAllVisibility(); });
el("addManualRow").addEventListener("click", () => addManualEntryRow());
el("submitManualCustomers").addEventListener("click", () => submitManualCustomers());
el("addAllImports").addEventListener("click", () => submitManualCustomers(true));
el("addCustomerTop").addEventListener("click", () => { manualAppendToExisting = true; go(4); openManualEntry(); });
el("reviewScreen").addEventListener("dblclick", (event) => openCellEditor(event.target.closest(".selectable-cell")));
el("reviewScreen").addEventListener("keydown", (event) => {
  const value = event.target.closest(".cell-value[contenteditable='true']");
  if (value && event.key === "Enter") { event.preventDefault(); value.blur(); return; }
  if (value && event.key === "Escape") {
    event.preventDefault(); const cell = value.closest(".selectable-cell"); value.textContent = value.dataset.original || "—"; value.contentEditable = "false"; value.removeAttribute("role");
    if (cell) { cell.draggable = true; cell.classList.remove("cell-editing"); }
    value.blur(); return;
  }
  if (event.key === "Escape") { state.aiFilter = ""; renderReview(); }
});
el("reviewScreen").addEventListener("change", (event) => { if (event.target.id === "filterSelect" || event.target.id === "sortSelect") save(); });
el("reviewScreen").addEventListener("focusout", (event) => {
  const value = event.target.closest(".cell-value[contenteditable='true']");
  if (value) {
    const cell = value.closest(".selectable-cell"), field = cell?.dataset.cellField;
    value.contentEditable = "false"; value.removeAttribute("role");
    if (cell) { cell.draggable = true; cell.classList.remove("cell-editing"); }
    if (field) commitCell(value, field);
  }
  save();
});
el("reviewScreen").addEventListener("input", (event) => { if (event.target.matches(".cell-value[contenteditable='true']")) save(); });
el("reviewScreen").addEventListener("click", (event) => { if (event.target.closest("[data-review-issue]")) save(); });
let dragCell = null;
let lastSelectedCell = null;
el("reviewScreen").addEventListener("click", (event) => {
  const cell = event.target.closest(".selectable-cell"); if (!cell || (event.target.matches("input") && !event.target.hidden)) return;
  const cells = [...el("customerRows").querySelectorAll(`.selectable-cell[data-cell-field="${cell.dataset.cellField}"]`)];
  if (event.shiftKey && lastSelectedCell && cells.includes(lastSelectedCell)) {
    const start = cells.indexOf(lastSelectedCell), end = cells.indexOf(cell), range = cells.slice(Math.min(start, end), Math.max(start, end) + 1);
    if (!event.ctrlKey && !event.metaKey) cells.forEach((item) => item.classList.remove("cell-selected"));
    range.forEach((item) => item.classList.add("cell-selected"));
  } else if (event.ctrlKey || event.metaKey) {
    cell.classList.toggle("cell-selected");
  } else {
    cells.forEach((item) => item.classList.remove("cell-selected"));
    cell.classList.add("cell-selected");
  }
  lastSelectedCell = cell;
  updateBulkSelectionToolbar();
});
el("reviewScreen").addEventListener("dragstart", (event) => {
  const cell = event.target.closest(".selectable-cell"); if (!cell) return;
  dragCell = cell; event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", `${cell.dataset.cellId}:${cell.dataset.cellField}`); cell.classList.add("cell-dragging");
});
el("reviewScreen").addEventListener("dragend", () => { document.querySelectorAll(".cell-dragging,.cell-drop-target").forEach((cell) => cell.classList.remove("cell-dragging", "cell-drop-target")); dragCell = null; });
el("reviewScreen").addEventListener("dragover", (event) => { const cell = event.target.closest(".selectable-cell"); if (cell && dragCell && cell.dataset.cellField === dragCell.dataset.cellField) { event.preventDefault(); cell.classList.add("cell-drop-target"); } });
el("reviewScreen").addEventListener("dragleave", (event) => event.target.closest(".selectable-cell")?.classList.remove("cell-drop-target"));
el("reviewScreen").addEventListener("drop", (event) => {
  const target = event.target.closest(".selectable-cell"); if (!target || !dragCell || target === dragCell || target.dataset.cellField !== dragCell.dataset.cellField) return;
  event.preventDefault(); const field = target.dataset.cellField, sourceCustomer = state.customers.find((row) => row.id === dragCell.dataset.cellId), targetCustomer = state.customers.find((row) => row.id === target.dataset.cellId);
  if (!sourceCustomer || !targetCustomer) return;
  const value = sourceCustomer[field]; sourceCustomer[field] = targetCustomer[field]; targetCustomer[field] = value;
  state.customers.forEach((row) => { row.ackMissing = false; row.ackDuplicate = false; row.ackInvalid = false; }); save(); renderReview();
});

function renderFinal() {
  el("finalBusinessName").textContent = state.business.name || "—";
  el("finalBusinessAddress").textContent = state.business.address || "—";
  el("finalBusinessPhone").textContent = state.business.phone || "—";
  el("finalBusinessLogo").textContent = state.business.logo || "Not added yet";
  el("finalCustomerCount").textContent = `(${state.customers.length})`;
  el("finalCustomerRows").innerHTML = state.customers.slice(0, 5).map((customer) => `<tr><td>${escapeHtml(customer.first)}</td><td>${escapeHtml(customer.last)}</td><td>${escapeHtml(customer.email)}</td><td>${customer.phone ? escapeHtml(customer.phone) : "Email only"}</td></tr>`).join("");
  el("finalRange").textContent = state.customers.length > 5 ? `Showing 5 of ${state.customers.length} · View all` : `Showing ${state.customers.length} of ${state.customers.length}`;
}
document.querySelectorAll("[data-goto]").forEach((button) => button.addEventListener("click", () => openStep(Number(button.dataset.goto))));
el("completeSetup").addEventListener("click", () => { state.completed = true; save(); go(7); });
el("goDashboard").addEventListener("click", () => { toast("Your dashboard is ready."); go(-1); });

function addManualEntryRow() {
  const row = document.createElement("tr");
  row.innerHTML = [
    ["first", "First name"], ["last", "Last name"], ["phone", "Phone"], ["email", "Email"],
  ].map(([field, label]) => `<td><input type="${field === "email" ? "email" : field === "phone" ? "tel" : "text"}" data-manual-field="${field}" aria-label="${label}" /></td>`).join("");
  el("manualCustomerRows").append(row);
  row.querySelector("input").focus();
}
function openManualEntry() {
  const entry = el("manualEntry");
  entry.hidden = false;
  if (!el("manualCustomerRows").children.length) addManualEntryRow();
  updateAddAllVisibility();
  requestAnimationFrame(() => entry.scrollIntoView({ behavior: "smooth", block: "center" }));
}
function updateAddAllVisibility() {
  el("addAllImports").hidden = el("mappingArea").hidden || el("manualEntry").hidden;
}
function readManualEntryRows() {
  const rows = [...el("manualCustomerRows").querySelectorAll("tr")].map((row) => {
    const value = (field) => row.querySelector(`[data-manual-field="${field}"]`).value.trim();
    return { first: value("first"), last: value("last"), phone: value("phone"), email: value("email") };
  }).filter((row) => row.first || row.last || row.phone || row.email);
  return rows;
}
function validateManualRows(rows) {
  if (!rows.length) return [];
  if (rows.some((row) => !row.first || !row.last)) { toast("Add a first and last name for each customer.", true); return; }
  if (rows.some((row) => row.email && !validEmail(row.email))) { toast("Check the email address format.", true); return; }
  if (rows.some((row) => row.phone && !validPhone(row.phone))) { toast("Enter a valid 10-digit phone number, or leave it blank.", true); return; }
  return rows;
}
function submitManualCustomers(includeCsv = false) {
  const csvRows = includeCsv ? mappedCsvCustomers() : [];
  if (includeCsv && !csvRows) return;
  const manualRows = validateManualRows(readManualEntryRows());
  if (!manualRows) return;
  if (!manualRows.length && !csvRows.length) { toast("Enter at least one customer first.", true); return; }
  const addedRows = manualRows.map((row) => ({ ...row, phone: row.phone ? formatPhone(row.phone) : "", id: idFor(), ackMissing: false, ackDuplicate: false, ackInvalid: false }));
  if (includeCsv) state.customers = [...csvRows, ...addedRows];
  else if (manualAppendToExisting) state.customers.push(...addedRows);
  else state.customers = addedRows;
  state.reviewComplete = false;
  state.page = 1;
  state.selected = [];
  el("manualEntry").hidden = true;
  el("manualCustomerRows").innerHTML = "";
  save();
  go(5);
}
render();
