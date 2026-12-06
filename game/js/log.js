/* log.js — the discovery log. Every scan, find, trade and warning is
   written here with the mission clock, and shown in the side panel. */
'use strict';

const LOG_MAX = 9;

/* Create a fresh log. */
function createLog() {
  return { entries: [] };
}

/* Add an entry. kind: 'info' | 'found' | 'warn' | 'good'. */
function logAdd(log, clock, text, kind) {
  log.entries.unshift({ t: formatClock(clock), text: text, kind: kind || 'info' });
  if (log.entries.length > LOG_MAX) log.entries.length = LOG_MAX;
}

/* Render the log into the #log-list element. */
function logRender(log) {
  const list = document.getElementById('log-list');
  if (!list) return;
  list.innerHTML = '';
  for (const e of log.entries) {
    const li = document.createElement('li');
    if (e.kind && e.kind !== 'info') li.className = e.kind;
    const stamp = document.createElement('span');
    stamp.className = 'lt';
    stamp.textContent = e.t;
    li.appendChild(stamp);
    li.appendChild(document.createTextNode(e.text));
    list.appendChild(li);
  }
}
