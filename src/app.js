import {renderInsights,downloadCsv} from './insights.js';
import { validateSubscription, parseAmount, nextRenewal, localDate, daysBetween } from "./domain.js";
import { readLedger, saveLedger } from "./store.js";

const $ = (id) => document.getElementById(id);
const form = $("subscriptionForm");
const controls = ["name", "amount", "currency", "cycle", "anchor", "status"];
let storage;
let records = [];
let snapshot;
let readOnly = false;
let editingId = null;
let deletingId = null;
let editorBaseline = null;

function draftSignature() {
  return JSON.stringify(controls.map((id) => $(id).value));
}

function message(text, error = false) {
  $("message").textContent = text;
  $("message").classList.toggle("is-error", error);
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error || "The entry could not be saved.");
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function setReadOnly() {
  readOnly = true;
  for (const id of [...controls, "saveButton"]) $(id).disabled = true;
  $("cancelEdit").hidden = true;
}

function resetEditor() {
  form.reset();
  editingId = null;
  $("anchor").value = localDate();
  $("editorTitle").textContent = "Add a subscription";
  $("saveButton").textContent = "Add to ledger";
  $("cancelEdit").hidden = true;
  $("formError").textContent = "";
  editorBaseline = draftSignature();
}

function commit(nextRecords) {
  // Persist first: a failed write must not make unsaved changes look successful.
  const saved = saveLedger(storage, nextRecords, snapshot);
  records = saved.records;
  snapshot = saved.snapshot;
}

function editRecord(record) {
  if (readOnly) return;
  if (editingId === record.id) { $("name").focus(); return; }
  if (editorBaseline !== draftSignature() && !window.confirm("Discard your unsaved draft and edit this subscription?")) return;
  editingId = record.id;
  $("name").value = record.name;
  $("amount").value = (record.amountCents / 100).toFixed(2);
  for (const key of ["currency", "cycle", "anchor", "status"]) $(key).value = record[key];
  $("editorTitle").textContent = "Edit subscription";
  $("saveButton").textContent = "Save changes";
  $("cancelEdit").hidden = false;
  $("formError").textContent = "";
  editorBaseline = draftSignature();
  $("name").focus();
}

function requestDelete(record) {
  if (readOnly) return;
  deletingId = record.id;
  $("deleteDescription").textContent = `Remove “${record.name}” from your ledger? This cannot be undone.`;
  $("deleteDialog").showModal();
}

function renewalLabel(record, today) {
  if (record.status === "paused") return { date: null, text: "Paused", detail: "Renewals excluded" };
  const date = nextRenewal(record, today);
  const days = daysBetween(today, date);
  const parsed = new Date(`${date}T12:00:00`);
  return {
    date,
    text: new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(parsed),
    detail: days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`
  };
}

function render() {
  const today = localDate();
  renderInsights($("insights"),records,today);
  $("exportCsv").disabled = readOnly;
  const query = $("search").value.trim().toLocaleLowerCase();
  const status = $("statusFilter").value;
  const horizon = $("horizon").value;
  const filtered = records.filter((record) => {
    if (!record.name.toLocaleLowerCase().includes(query)) return false;
    if (status !== "all" && record.status !== status) return false;
    if (horizon !== "all") {
      if (record.status !== "active") return false;
      const distance = daysBetween(today, nextRenewal(record, today));
      if (distance < 0 || distance > Number(horizon)) return false;
    }
    return true;
  });
  const rows = $("ledgerRows");
  rows.replaceChildren();
  for (const record of filtered) {
    const row = element("tr");
    const name = element("th");
    name.scope = "row";
    name.append(element("span", record.name, "entry-name"), element("span", record.cycle === "monthly" ? "Monthly billing" : "Yearly billing", "entry-detail"));
    const cost = element("td");
    cost.append(element("span", new Intl.NumberFormat("en", { style: "currency", currency: record.currency, currencyDisplay: "code" }).format(record.amountCents / 100), "entry-cost"));
    const renewal = element("td");
    const label = renewalLabel(record, today);
    const date = element(label.date ? "time" : "span", label.text);
    if (label.date) date.dateTime = label.date;
    renewal.append(date, element("span", label.detail, "entry-detail"));
    const state = element("td");
    state.append(element("span", record.status === "active" ? "Active" : "Paused", `status-label ${record.status}`));
    const actions = element("td");
    const actionGroup = element("div", undefined, "row-actions");
    const edit = element("button", "Edit", "text-button");
    edit.type = "button";
    edit.setAttribute("aria-label", `Edit ${record.name}`);
    edit.disabled = readOnly;
    edit.addEventListener("click", () => editRecord(record));
    const remove = element("button", "Remove", "text-button remove");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${record.name}`);
    remove.disabled = readOnly;
    remove.addEventListener("click", () => requestDelete(record));
    actionGroup.append(edit, remove);
    actions.append(actionGroup);
    row.append(name, cost, renewal, state, actions);
    rows.append(row);
  }
  $("resultCount").textContent = `${filtered.length} of ${records.length} ${records.length === 1 ? "entry" : "entries"}`;
  $("emptyState").hidden = filtered.length !== 0;
  $("emptyState").querySelector("h3").textContent = records.length ? "Nothing on this page matches." : "A clean page, ready to begin.";
  $("emptyState").querySelector("p").textContent = records.length ? "Try another name, status, or renewal window." : "Add your first subscription at the entry desk.";
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (readOnly) return;
  $("formError").textContent = "";
  try {
    const candidate = validateSubscription({
      id: editingId || crypto.randomUUID(),
      name: $("name").value,
      amountCents: parseAmount($("amount").value),
      currency: $("currency").value,
      cycle: $("cycle").value,
      anchor: $("anchor").value,
      status: $("status").value
    });
    const nextRecords = editingId ? records.map((record) => record.id === editingId ? candidate : record) : [...records, candidate];
    const wasEditing = Boolean(editingId);
    commit(nextRecords);
    resetEditor();
    render();
    message(wasEditing ? "Changes saved in this browser." : "Subscription added to your ledger.");
    $("name").focus();
  } catch (error) {
    $("formError").textContent = `${errorText(error)} Your draft is still here. If another tab changed the ledger, copy your draft before reloading.`;
  }
});

$("cancelEdit").addEventListener("click", () => { resetEditor(); $("name").focus(); });
for (const id of ["search", "statusFilter", "horizon"]) $(id).addEventListener(id === "search" ? "input" : "change", render);
$("deleteDialog").addEventListener("close", () => { deletingId = null; });
$("confirmDelete").addEventListener("click", () => {
  if (readOnly || !deletingId) return;
  const id = deletingId;
  try {
    commit(records.filter((record) => record.id !== id));
    if (editingId === id) resetEditor();
    $("deleteDialog").close();
    render();
    message("Subscription removed from this browser. Your provider subscription has not been cancelled.");
    $("search").focus();
  } catch (error) {
    $("deleteDialog").close();
    message(`${errorText(error)} Nothing was removed. Reload to review changes from other tabs.`, true);
  }
});

resetEditor();
try {
  storage = window.localStorage;
  const loaded = readLedger(storage);
  records = loaded.records;
  snapshot = loaded.snapshot;
  if (loaded.error) {
    setReadOnly();
    message(`${errorText(loaded.error)} The ledger is read-only to protect existing storage.`, true);
  }
} catch (error) {
  setReadOnly();
  message(`Browser storage is unavailable. ${errorText(error)} Saving is disabled.`, true);
}
render();

$("exportCsv").addEventListener("click", () => {
  if (readOnly) return;
  try { downloadCsv(records,localDate());message('CSV exported. It includes all saved records, regardless of filters.'); }
  catch (error) { message(errorText(error),true); }
});
