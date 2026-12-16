import {forecastCsv} from './reports.js';
import {forecastCharges} from './forecast.js';
import {selectRecords} from './view.js';
import {createBackup,parseBackup,MAX_BACKUP_BYTES} from './backup.js';
import {renderInsights,downloadCsv} from './insights.js';
import { validateSubscription, parseAmount, nextRenewal, localDate, daysBetween } from "./domain.js";
import { readLedger, saveLedger, readOriginalLedger, assertEditUnchanged, STORAGE_KEY } from "./store.js";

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
let editingSource = null;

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
  $("saveButton").disabled = true;
  $("cancelEdit").hidden = editingId === null;
}

function reloadSavedEntries() {
  try {
    storage=window.localStorage;
    const loaded=readLedger(storage);
    records=loaded.records;snapshot=loaded.snapshot;readOnly=Boolean(loaded.error);
    $("saveButton").disabled=readOnly;
    render();
    message(loaded.error || 'Saved entries reloaded. Your editor draft is preserved; changed edit sources must be reopened.',readOnly);
  } catch(error) {setReadOnly();render();message(errorText(error),true);}
}

function resetEditor() {
  form.reset();
  editingId = null;
  editingSource = null;
  $("anchor").value = localDate();
  $("editorTitle").textContent = "Add a subscription";
  $("saveButton").textContent = "Add to ledger";
  $("cancelEdit").hidden = true;
  $("formError").textContent = "";
  editorBaseline = draftSignature();
}

function commit(nextRecords, expectedSnapshot = snapshot) {
  // Persist first: a failed write must not make unsaved changes look successful.
  const saved = saveLedger(storage, nextRecords, expectedSnapshot);
  records = saved.records;
  snapshot = saved.snapshot;
}

function editRecord(record) {
  if (readOnly) return;
  if (editingId === record.id) { $("name").focus(); return; }
  if (editorBaseline !== draftSignature() && !window.confirm("Discard your unsaved draft and edit this subscription?")) return;
  editingId = record.id;
  editingSource = {...record};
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
  renderForecast();
  $("exportCsv").disabled = readOnly;
  $("exportJson").disabled = readOnly;
  $("importJson").disabled = readOnly;
  $("downloadOriginal").hidden = !readOnly;
  const query = $("search").value.trim().toLocaleLowerCase();
  const status = $("statusFilter").value;
  const horizon = $("horizon").value;
  const filtered = selectRecords(records,{query,status,horizon,sort:$("sortOrder").value},today);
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
  return filtered;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (readOnly) return;
  $("formError").textContent = "";
  try {
    if(editingId)assertEditUnchanged(records,editingId,editingSource);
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
    const visible = render().some(record => record.id === candidate.id);
    message((wasEditing ? "Changes saved in this browser." : "Subscription added to your ledger.") + (visible ? "" : " This entry is hidden by your current filters."));
    $("name").focus();
  } catch (error) {
    $("formError").textContent = `${errorText(error)} Your draft is still here. If another tab changed the ledger, copy your draft before reloading.`;
  }
});

$("cancelEdit").addEventListener("click", () => { resetEditor(); $("name").focus(); });
for (const id of ["search", "statusFilter", "horizon", "sortOrder"]) $(id).addEventListener(id === "search" ? "input" : "change", render);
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

const forecastToday=localDate();
$("forecastStart").value=forecastToday;
const forecastEnd=new Date(`${forecastToday}T00:00:00Z`);
forecastEnd.setUTCDate(forecastEnd.getUTCDate()+30);
$("forecastEnd").value=forecastEnd.toISOString().slice(0,10);

function renderForecast() {
  const target=$("forecastResults");target.replaceChildren();
  $("exportForecast").disabled=true;
  try {
    const result=forecastCharges(records,$("forecastStart").value,$("forecastEnd").value);
    $("exportForecast").disabled=readOnly;
    const intro=element('p',`${result.charges.length} scheduled charges in this inclusive date range. ${result.charges.length>50?'Showing the first 50 below; totals include every charge.':''}`);
    target.append(intro);
    for(const total of result.totals){
      const money=new Intl.NumberFormat('en',{style:'currency',currency:total.currency,currencyDisplay:'code'}).format(total.amountCents/100);
      target.append(element('p',`${money} across ${total.count} charges`,'currency-summary'));
    }
    if(!result.charges.length){target.append(element('p','No active subscription charges fall in this range.'));return;}
    const scroll=element('div',undefined,'table-scroll');scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','Forecast charges, scroll horizontally on small screens');
    const table=element('table');table.append(element('caption','Scheduled charges · active subscriptions only'));
    const head=element('thead');const header=element('tr');
    for(const title of ['Date','Subscription','Charge']){const cell=element('th',title);cell.scope='col';header.append(cell);}
    head.append(header);table.append(head);const body=element('tbody');
    for(const charge of result.charges.slice(0,50)){
      const row=element('tr');const cost=new Intl.NumberFormat('en',{style:'currency',currency:charge.currency,currencyDisplay:'code'}).format(charge.amountCents/100);
      row.append(element('td',charge.date),element('td',charge.name),element('td',cost));body.append(row);
    }
    table.append(body);scroll.append(table);target.append(scroll);
  } catch(error){target.append(element('p',errorText(error),'form-error'));}
}
$("forecastForm").addEventListener('submit',event=>{event.preventDefault();renderForecast();});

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

$("exportJson").addEventListener("click", () => {
  if (readOnly) return;
  try {
    const latest = readLedger(storage);
    if (latest.error) throw new Error(latest.error);
    if (latest.snapshot !== snapshot) throw new Error('The ledger changed in another tab. Reload before exporting a current backup.');
    const url=URL.createObjectURL(new Blob([createBackup(records)],{type:'application/json;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=`subscription-ledger-${localDate()}.json`;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    message('Restorable JSON backup downloaded. Keep it private and safe.');
  } catch (error) { message(errorText(error),true); }
});
$("importJson").addEventListener("change", async event => {
  const file=event.target.files?.[0];
  if(!file) return;
  try {
    if(readOnly) throw new Error('Storage is read-only; no import was performed.');
    if(file.size>MAX_BACKUP_BYTES)throw new Error('Backup exceeds the 1 MiB limit.');
    const text=await file.text();
    const importSnapshot=snapshot;
    const result=parseBackup(text,records);
    if(!window.confirm(`Import ${result.added} new records? ${result.skipped} existing IDs will be kept (${result.conflicts} conflicting versions). Your saved records and editor draft are preserved.`))return;
    commit(result.records,importSnapshot);
    render();
    message(`Import complete: ${result.added} added, ${result.skipped} skipped, ${result.conflicts} conflicts kept unchanged. Your editor draft is preserved.`);
  } catch(error) { message(`Nothing imported. ${errorText(error)}`,true); }
  finally {event.target.value='';}
});

$("reloadSaved").addEventListener('click',reloadSavedEntries);
$("downloadOriginal").addEventListener('click',()=>{
  try {
    const raw=readOriginalLedger(storage);
    if(raw===null)throw new Error('There is no saved source text to download.');
    const url=URL.createObjectURL(new Blob([raw],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='subscription-ledger-original.txt';
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    message('Original saved text downloaded unchanged. It may contain private information.');
  } catch(error){message(errorText(error),true);}
});
window.addEventListener('storage',event=>{
  if(event.storageArea===storage&&(event.key===STORAGE_KEY||event.key===null)) {
    message('Saved entries changed in another tab. Reload saved entries to review them; your editor draft will be kept.');
  }
});

$("exportForecast").addEventListener('click',()=>{
  if(readOnly)return;
  try{
    const latest=readLedger(storage);
    if(latest.error)throw new Error(latest.error);
    if(latest.snapshot!==snapshot)throw new Error('Saved entries changed. Reload before exporting the current forecast.');
    const start=$("forecastStart").value,end=$("forecastEnd").value;
    const csv=forecastCsv(records,start,end);
    const url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=`subscription-charges-${start}-through-${end}.csv`;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    message('Forecast CSV exported with every charge in the selected range, including rows beyond the preview.');
  }catch(error){message(errorText(error),true);}
});
for(const id of ['forecastStart','forecastEnd'])$(id).addEventListener('input',()=>{$("exportForecast").disabled=true;});
