export const STATUSES = { abierta: 'Abierta', en_curso: 'En curso', resuelta: 'Resuelta' };
export const PRIORITIES = { alta: 'Alta', media: 'Media', baja: 'Baja' };
export const CATEGORIES = ['Cuenta y acceso', 'Conectividad', 'Software', 'Información', 'Facturación'];
export const STORAGE_KEY = 'clara-desk:v1';
const MAX_TICKETS = 500;
const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const isDate = value => typeof value === 'string' && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString() === value;

function required(value, label, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw new Error(`${label}: escribe entre 1 y ${max} caracteres.`);
  }
  return value.trim();
}

export function validateInput(input) {
  const title = required(input.title, 'Asunto', 120);
  const requester = required(input.requester, 'Persona solicitante', 80);
  const description = required(input.description, 'Descripción', 2000);
  if (!Object.hasOwn(PRIORITIES, input.priority)) throw new Error('Selecciona una prioridad válida.');
  if (!CATEGORIES.includes(input.category)) throw new Error('Selecciona una categoría válida.');
  return { title, requester, description, priority: input.priority, category: input.category };
}

export function createTicket(input, { id = `INC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, now = new Date().toISOString() } = {}) {
  const data = validateInput(input);
  if (!/^[A-Z0-9-]{3,30}$/.test(id) || !isDate(now)) throw new Error('Identificador o fecha no válidos.');
  return { ...data, id, status: 'abierta', createdAt: now, updatedAt: now,
    history: [{ type: 'created', text: 'Consulta registrada', at: now }] };
}

export function changeStatus(ticket, status, now = new Date().toISOString()) {
  if (!Object.hasOwn(STATUSES, status)) throw new Error('Estado no válido.');
  if (!isDate(now) || Date.parse(now) < Date.parse(ticket.updatedAt)) throw new Error('Fecha de actualización no válida.');
  if (ticket.status === status) return ticket;
  if (ticket.history.length >= 100) throw new Error('Esta consulta ha alcanzado el límite de historial.');
  return { ...ticket, status, updatedAt: now,
    history: [...ticket.history, { type: 'status', text: `${STATUSES[ticket.status]} → ${STATUSES[status]}`, at: now }] };
}

export function addNote(ticket, text, now = new Date().toISOString()) {
  const clean = required(text, 'Nota', 1000);
  if (!isDate(now) || Date.parse(now) < Date.parse(ticket.updatedAt)) throw new Error('Fecha de actualización no válida.');
  if (ticket.history.length >= 100) throw new Error('Esta consulta ha alcanzado el límite de historial.');
  return { ...ticket, updatedAt: now, history: [...ticket.history, { type: 'note', text: clean, at: now }] };
}

export function filterTickets(tickets, { query = '', status = '', priority = '', category = '', sort = 'recent' } = {}) {
  const term = normalize(query.trim());
  const weights = { alta: 0, media: 1, baja: 2 };
  return tickets.filter(ticket => (!status || ticket.status === status)
    && (!priority || ticket.priority === priority) && (!category || ticket.category === category)
    && (!term || normalize(`${ticket.id} ${ticket.title} ${ticket.requester} ${ticket.description}`).includes(term)))
    .sort((a, b) => sort === 'priority'
      ? weights[a.priority] - weights[b.priority] || Date.parse(b.createdAt) - Date.parse(a.createdAt)
      : Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function summarize(tickets) {
  return { total: tickets.length, open: tickets.filter(t => t.status === 'abierta').length,
    active: tickets.filter(t => t.status === 'en_curso').length,
    resolved: tickets.filter(t => t.status === 'resuelta').length,
    urgent: tickets.filter(t => t.priority === 'alta' && t.status !== 'resuelta').length };
}

export function parseBackup(raw) {
  if (typeof raw !== 'string' || raw.length > 3_000_000) throw new Error('El archivo es demasiado grande.');
  let data;
  try { data = JSON.parse(raw); } catch { throw new Error('El archivo no contiene un JSON válido.'); }
  if (data?.version !== 1 || !Array.isArray(data.tickets) || data.tickets.length > MAX_TICKETS) {
    throw new Error('Copia no compatible. Se admite la versión 1 y hasta 500 consultas.');
  }
  const ids = new Set();
  const tickets = data.tickets.map(ticket => {
    if (!ticket || typeof ticket !== 'object') throw new Error('Consulta no válida en la copia.');
    const clean = validateInput(ticket);
    if (typeof ticket.id !== 'string' || !/^[A-Z0-9-]{3,30}$/.test(ticket.id) || ids.has(ticket.id)) {
      throw new Error('La copia contiene identificadores no válidos o repetidos.');
    }
    ids.add(ticket.id);
    if (!Object.hasOwn(STATUSES, ticket.status) || !isDate(ticket.createdAt) || !isDate(ticket.updatedAt)
      || Date.parse(ticket.updatedAt) < Date.parse(ticket.createdAt)) throw new Error('Estado o fechas no válidos.');
    if (!Array.isArray(ticket.history) || !ticket.history.length || ticket.history.length > 100) {
      throw new Error('Historial no válido.');
    }
    let previousAt = ticket.createdAt;
    const history = ticket.history.map((entry, index) => {
      if (!entry || !['created', 'status', 'note'].includes(entry.type) || !isDate(entry.at)
        || entry.at < previousAt || entry.at > ticket.updatedAt || (index === 0 && (entry.type !== 'created' || entry.at !== ticket.createdAt))
        || (index > 0 && entry.type === 'created')) throw new Error('El historial contiene una entrada no válida.');
      previousAt = entry.at;
      return { type: entry.type, text: required(entry.text, 'Texto del historial', 1000), at: entry.at };
    });
    return { ...clean, id: ticket.id, status: ticket.status, createdAt: ticket.createdAt, updatedAt: ticket.updatedAt, history };
  });
  return tickets;
}

export function serializeBackup(tickets) {
  return JSON.stringify({ version: 1, tickets }, null, 2);
}

export function readTickets(storage, fallback) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return { tickets: raw === null ? fallback : parseBackup(raw), warning: '' };
  } catch {
    return { tickets: fallback, warning: 'No se han podido recuperar los datos guardados. La demo se abre con ejemplos; exporta tu trabajo antes de cerrar.' };
  }
}

export function saveTickets(storage, tickets) {
  try { storage.setItem(STORAGE_KEY, serializeBackup(tickets)); return true; }
  catch { return false; }
}

export function demoTickets(reference = new Date()) {
  const ago = hours => new Date(reference.getTime() - hours * 3600000).toISOString();
  const examples = [
    ['INC-1048', 'No puedo acceder a mi cuenta', 'Lucía Torres', 'Cuenta y acceso', 'alta', 'abierta', 2, 'El enlace de recuperación no llega al correo. Necesita recuperar el acceso a su cuenta.'],
    ['INC-1047', 'La conexión se interrumpe al trabajar', 'Marcos Ruiz', 'Conectividad', 'alta', 'en_curso', 5, 'La conexión wifi se corta durante las videollamadas. El problema empezó esta mañana.'],
    ['INC-1046', 'Cómo descargar una copia de la factura', 'Ana Martín', 'Facturación', 'media', 'abierta', 9, 'Solicita orientación para encontrar y descargar una factura desde su área de cliente.'],
    ['INC-1045', 'La aplicación no se abre', 'Diego Santos', 'Software', 'media', 'en_curso', 18, 'Al intentar iniciar la aplicación aparece un mensaje de error. Pendiente de confirmar la versión.'],
    ['INC-1044', 'Consulta sobre el horario de asistencia', 'Elena Vega', 'Información', 'baja', 'resuelta', 26, 'Necesitaba conocer los canales y el horario de asistencia disponibles.'],
    ['INC-1043', 'Actualizar los datos del perfil', 'Pablo León', 'Cuenta y acceso', 'baja', 'resuelta', 42, 'Solicita ayuda para localizar el apartado de datos personales en su perfil.']
  ];
  return examples.map(([id, title, requester, category, priority, status, hours, description]) => {
    let ticket = createTicket({ title, requester, category, priority, description }, { id, now: ago(hours) });
    if (status !== 'abierta') ticket = changeStatus(ticket, status, ago(hours - 1));
    return ticket;
  });
}
