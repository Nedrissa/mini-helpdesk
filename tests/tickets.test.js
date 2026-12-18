import test from 'node:test';
import assert from 'node:assert/strict';
import { createTicket, validateInput, changeStatus, addNote, filterTickets, summarize,
  parseBackup, serializeBackup, readTickets, saveTickets, demoTickets, STORAGE_KEY } from '../src/tickets.js';

const now = '2026-12-18T10:00:00.000Z';
const later = '2026-12-18T11:00:00.000Z';
const input = { title: ' Recuperar contraseña ', requester: ' Lucía ', description: 'No llega el enlace.', category: 'Cuenta y acceso', priority: 'alta' };
const sample = () => createTicket(input, { id: 'INC-TEST', now });

test('registra una consulta abierta, recorta espacios y crea su historial', () => {
  const ticket = sample();
  assert.equal(ticket.title, 'Recuperar contraseña');
  assert.equal(ticket.requester, 'Lucía');
  assert.equal(ticket.status, 'abierta');
  assert.deepEqual(ticket.history, [{ type: 'created', text: 'Consulta registrada', at: now }]);
});
test('rechaza campos vacíos, demasiado largos y categorías o prioridades desconocidas', () => {
  for (const patch of [{ title: ' ' }, { title: 'a'.repeat(121) }, { requester: '' }, { description: '' }, { category: 'Otra' }, { priority: 'urgente' }]) {
    assert.throws(() => validateInput({ ...input, ...patch }));
  }
});
test('busca sin distinguir tildes o mayúsculas y combina todos los filtros', () => {
  const data = demoTickets(new Date(now));
  assert.equal(filterTickets(data, { query: 'LUCIA', priority: 'alta', status: 'abierta', category: 'Cuenta y acceso' })[0].id, 'INC-1048');
  assert.equal(filterTickets(data, { query: 'LUCIA', status: 'resuelta' }).length, 0);
  assert.equal(filterTickets(data, { query: 'INC-1047' }).length, 1);
});
test('ordena sin modificar el array original', () => {
  const data = demoTickets(new Date(now)).reverse();
  const original = data.map(t => t.id);
  const ordered = filterTickets(data, { sort: 'priority' });
  assert.equal(ordered[0].priority, 'alta');
  assert.deepEqual(data.map(t => t.id), original);
});
test('los indicadores cuentan prioridades altas sin incluir las ya resueltas', () => {
  const data = demoTickets(new Date(now));
  assert.deepEqual(summarize(data), { total: 6, open: 2, active: 2, resolved: 2, urgent: 2 });
  assert.equal(summarize([changeStatus(sample(), 'resuelta', later)]).urgent, 0);
});
test('cada cambio real de estado añade historial sin mutar el original', () => {
  const original = sample();
  const changed = changeStatus(original, 'en_curso', later);
  assert.equal(changed.history.length, 2);
  assert.equal(changed.history[1].text, 'Abierta → En curso');
  assert.equal(original.status, 'abierta');
  assert.equal(changeStatus(changed, 'en_curso', later), changed);
  assert.throws(() => changeStatus(original, 'desconocido', later));
  assert.throws(() => changeStatus(original, 'resuelta', '2020-01-01T00:00:00.000Z'));
});
test('admite notas de seguimiento y conserva texto potencialmente HTML como texto', () => {
  const ticket = addNote(sample(), '<img src=x onerror=alert(1)>', later);
  assert.equal(ticket.history.at(-1).text, '<img src=x onerror=alert(1)>');
  assert.throws(() => addNote(ticket, ' '));
  assert.throws(() => addNote(ticket, 'a'.repeat(1001)));
});
test('exportación e importación conservan las consultas y eliminan propiedades ajenas', () => {
  const ticket = { ...sample(), unexpected: 'no importar' };
  const result = parseBackup(serializeBackup([ticket]));
  assert.deepEqual(result, [sample()]);
});
test('rechaza copia inválida, duplicados, fechas incoherentes e historial manipulado', () => {
  const ticket = sample();
  for (const data of [{}, { version: 2, tickets: [] }, { version: 1, tickets: [ticket, ticket] },
    { version: 1, tickets: [{ ...ticket, updatedAt: '2020-01-01T00:00:00.000Z' }] },
    { version: 1, tickets: [{ ...ticket, history: [{ type: 'note', text: 'x', at: now }] }] }]) {
    assert.throws(() => parseBackup(JSON.stringify(data)));
  }
  assert.throws(() => parseBackup('{ roto'));
  assert.throws(() => parseBackup('x'.repeat(3_000_001)));
});
test('rechaza más de 500 consultas y más de 100 entradas de historial', () => {
  assert.throws(() => parseBackup(serializeBackup(Array.from({ length: 501 }, (_, i) => ({ ...sample(), id: `INC-${i}` })))));
  const history = Array.from({ length: 100 }, (_, i) => ({ type: i === 0 ? 'created' : 'note', text: 'Nota', at: now }));
  assert.throws(() => addNote({ ...sample(), history }, 'Nota adicional', later));
});
test('si el almacenamiento está bloqueado o corrupto se recuperan ejemplos y un aviso', () => {
  const fallback = [sample()];
  assert.equal(readTickets({ getItem: () => 'no-json' }, fallback).tickets, fallback);
  assert.ok(readTickets({ getItem() { throw new Error('Bloqueado'); } }, fallback).warning);
  assert.equal(saveTickets({ setItem() { throw new Error('Sin espacio'); } }, fallback), false);
});
test('persistencia: una segunda lectura recupera los cambios', () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.equal(saveTickets(storage, [sample()]), true);
  assert.ok(values.has(STORAGE_KEY));
  assert.deepEqual(readTickets(storage, []).tickets, [sample()]);
  assert.equal(readTickets(storage, []).warning, '');
});
