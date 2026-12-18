import { STATUSES, PRIORITIES, CATEGORIES, createTicket, changeStatus, addNote, filterTickets,
  summarize, parseBackup, serializeBackup, readTickets, saveTickets, demoTickets } from './tickets.js';

const $ = selector => document.querySelector(selector);
const paths = {
  inbox: '<path d="M4 4h16v16H4zM4 14h5l2 3h2l2-3h5"/>',
  book: '<path d="M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-2H4zM13 7a3 3 0 0 1 3-3h5v15h-4a4 4 0 0 0-4 2"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  flag: '<path d="M5 21V3c5-4 9 4 14 0v11c-5 4-9-4-14 0"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  spark: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>'
};
// Only these constant, developer-owned SVG paths use innerHTML. User content uses textContent.
document.querySelectorAll('[data-icon]').forEach(node => {
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[node.dataset.icon] || ''}</svg>`;
});

const storage = { getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) };
const initial = readTickets(storage, demoTickets());
let tickets = initial.tickets;
let filters = { status: '', query: '', priority: '', category: '', sort: 'recent' };
let selectedId = null;
let toastTimer;
const dates = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: 'short' });
const fullDates = new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
const createDialog = $('#create-dialog');
const detailDialog = $('#detail-dialog');

function node(tag, className = '', text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function notify(message, error = false) {
  clearTimeout(toastTimer);
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.toggle('error', error);
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 5000);
}
function warn(message) {
  $('#storage-warning').textContent = message;
  $('#storage-warning').hidden = !message;
}
function persist(next) {
  tickets = next;
  const saved = saveTickets(storage, tickets);
  warn(saved ? '' : 'El navegador no permite guardar los cambios. Siguen disponibles en esta pestaña: exporta una copia antes de cerrarla.');
  render();
  return saved;
}
function badge(kind, value) {
  return node('span', `${kind}-badge ${kind}-${value}`, kind === 'status' ? STATUSES[value] : PRIORITIES[value]);
}
function render() {
  const summary = summarize(tickets);
  $('#stat-open').textContent = summary.open;
  $('#stat-active').textContent = summary.active;
  $('#stat-resolved').textContent = summary.resolved;
  $('#stat-urgent').textContent = summary.urgent;
  $('#total-count').textContent = summary.total;
  $('#nav-count').textContent = summary.total;
  const visible = filterTickets(tickets, filters);
  $('#result-count').textContent = `${visible.length} de ${tickets.length} consultas`;
  const fragment = document.createDocumentFragment();
  visible.forEach(ticket => {
    const row = node('tr');
    const first = node('td');
    const title = node('button', 'ticket-title', ticket.title);
    title.type = 'button';
    title.addEventListener('click', () => openDetail(ticket.id));
    first.append(node('span', 'ticket-id', ticket.id), title, node('div', 'requester', ticket.requester));
    const category = node('td', '', ticket.category);
    const priority = node('td'); priority.append(badge('priority', ticket.priority));
    const status = node('td'); status.append(badge('status', ticket.status));
    const date = node('td');
    const time = node('time', '', dates.format(new Date(ticket.createdAt)));
    time.dateTime = ticket.createdAt;
    time.title = fullDates.format(new Date(ticket.createdAt));
    date.append(time);
    const last = node('td');
    const arrow = node('button', 'row-arrow', '›');
    arrow.setAttribute('aria-label', `Abrir ${ticket.id}`);
    arrow.addEventListener('click', () => openDetail(ticket.id));
    last.append(arrow);
    row.append(first, category, priority, status, date, last);
    fragment.append(row);
  });
  $('#ticket-rows').replaceChildren(fragment);
  $('#empty-state').hidden = visible.length > 0;
  $('.table-scroll').hidden = visible.length === 0;
  $('#export-backup').disabled = tickets.length === 0;
}

function openDetail(id) {
  const ticket = tickets.find(item => item.id === id);
  if (!ticket) return;
  selectedId = id;
  $('#detail-id').textContent = ticket.id;
  $('#detail-title').textContent = ticket.title;
  $('#detail-description').textContent = ticket.description;
  $('#detail-status').value = ticket.status;
  $('#detail-meta').replaceChildren(node('span', '', ticket.requester), node('span', '', ticket.category), badge('priority', ticket.priority));
  $('#detail-error').textContent = '';
  const entries = ticket.history.map(entry => {
    const item = node('li', '', entry.text);
    const time = node('time', '', fullDates.format(new Date(entry.at)));
    time.dateTime = entry.at;
    item.append(time);
    return item;
  });
  $('#history').replaceChildren(...entries);
  if (!detailDialog.open) {
    $('#new-note').value = '';
    detailDialog.showModal();
  }
}

function updateSelected(callback, message) {
  try {
    const index = tickets.findIndex(ticket => ticket.id === selectedId);
    if (index < 0) throw new Error('La consulta ya no está disponible.');
    const next = [...tickets];
    next[index] = callback(tickets[index]);
    const saved = persist(next);
    openDetail(selectedId);
    notify(saved ? message : `${message} Exporta una copia para conservarlo.`);
    return true;
  } catch (error) { $('#detail-error').textContent = error.message; return false; }
}

function confirmAction(title, description) {
  return new Promise(resolve => {
    const dialog = $('#confirm-dialog');
    $('#confirm-title').textContent = title;
    $('#confirm-description').textContent = description;
    const clean = result => { dialog.close(); $('#confirm-accept').onclick = null; $('#confirm-cancel').onclick = null; dialog.oncancel = null; resolve(result); };
    $('#confirm-accept').onclick = () => clean(true);
    $('#confirm-cancel').onclick = () => clean(false);
    dialog.oncancel = event => { event.preventDefault(); clean(false); };
    dialog.showModal();
    $('#confirm-cancel').focus();
  });
}

CATEGORIES.forEach(category => {
  $('#category-filter').append(new Option(category, category));
  $('#new-category').append(new Option(category, category));
});
document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
$('#new-ticket').addEventListener('click', () => {
  if (tickets.length >= 500) return notify('Límite de 500 consultas. Exporta una copia antes de restablecer la demo.', true);
  $('#create-form').reset();
  $('#create-error').textContent = '';
  createDialog.showModal();
});
$('#create-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const input = Object.fromEntries(new FormData(event.currentTarget));
    const ticket = createTicket(input);
    const saved = persist([ticket, ...tickets]);
    createDialog.close();
    notify(saved ? `${ticket.id} registrada correctamente.` : 'Consulta registrada en esta pestaña. Exporta una copia para conservarla.');
  } catch (error) { $('#create-error').textContent = error.message; }
});
$('#status-form').addEventListener('submit', event => {
  event.preventDefault();
  updateSelected(ticket => changeStatus(ticket, $('#detail-status').value), 'Estado actualizado.');
});
$('#note-form').addEventListener('submit', event => {
  event.preventDefault();
  if (updateSelected(ticket => addNote(ticket, $('#new-note').value), 'Nota añadida al historial.')) $('#new-note').value = '';
});
document.querySelectorAll('[data-status]').forEach(button => button.addEventListener('click', () => {
  filters.status = button.dataset.status;
  document.querySelectorAll('[data-status]').forEach(tab => {
    const active = tab === button;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-pressed', String(active));
  });
  render();
}));
$('#search').addEventListener('input', event => { filters.query = event.target.value; render(); });
for (const [selector, key] of [['#priority-filter', 'priority'], ['#category-filter', 'category'], ['#sort', 'sort']]) {
  $(selector).addEventListener('change', event => { filters[key] = event.target.value; render(); });
}
function clearFilters() {
  filters = { status: '', query: '', priority: '', category: '', sort: 'recent' };
  $('#search').value = ''; $('#priority-filter').value = ''; $('#category-filter').value = ''; $('#sort').value = 'recent';
  document.querySelector('[data-status=""]').click();
}
$('#clear-filters').addEventListener('click', clearFilters);
$('#export-backup').addEventListener('click', () => {
  const blob = new Blob([serializeBackup(tickets)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = node('a'); link.href = url; link.download = `clara-desk-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify('Copia JSON exportada.');
});
$('#import-backup').addEventListener('click', () => $('#backup-file').click());
$('#backup-file').addEventListener('change', async event => {
  const file = event.target.files[0];
  try {
    if (!file) return;
    if (file.size > 3_000_000) throw new Error('El archivo supera el límite de 3 MB.');
    const incoming = parseBackup(await file.text());
    const accepted = await confirmAction('¿Restaurar esta copia?', `Se sustituirán las ${tickets.length} consultas actuales por ${incoming.length} de la copia. Exporta tus datos actuales si quieres conservarlos.`);
    if (!accepted) return;
    const saved = persist(incoming); clearFilters();
    notify(saved ? 'Copia restaurada.' : 'Copia cargada en esta pestaña. El navegador no ha permitido guardarla.');
  } catch (error) { notify(error.message, true); }
  finally { event.target.value = ''; }
});
$('#reset-demo').addEventListener('click', async () => {
  if (await confirmAction('¿Restablecer la demo?', 'Se sustituirán las consultas actuales por los seis ejemplos iniciales. Exporta una copia antes si quieres conservar tu trabajo.')) {
    const saved = persist(demoTickets()); clearFilters();
    notify(saved ? 'Demo restablecida.' : 'Demo restablecida en esta pestaña. No se ha podido guardar.');
  }
});
warn(initial.warning);
render();
