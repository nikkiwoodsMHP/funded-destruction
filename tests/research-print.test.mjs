import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/follow-the-money/index.html',import.meta.url),'utf8');
test('each horizontal evidence table is an explicitly named focusable region',()=>{
  assert.match(html,/class="trace-table-wrap" role="region" aria-label="Approved records table, scroll horizontally if needed" tabindex="0"/);
  assert.match(html,/class="trace-table-wrap" role="region" aria-label="Documented relationships table, scroll horizontally if needed" tabindex="0"/);
  assert.match(html,/\.trace-table-wrap:focus-visible\{outline:3px/);
});
test('Trace labels distinguish source-linked records from documented relationships and preserve the separate profile category',()=>{
  assert.match(html,/All approved records and relationships/);
  assert.match(html,/option value="disclosures">Approved source-linked records/);
  assert.match(html,/Approved source-linked records \('/);
  assert.match(html,/APPROVED SOURCE-LINKED RECORD\(S\)/);
  assert.match(html,/data-tab="Financial disclosures"/);
});
test('print stylesheet preserves only active view and makes evidence tables fit printable width',()=>{
  const css=html.slice(html.indexOf('@media print'),html.indexOf('</style>',html.indexOf('@media print')));
  assert.match(css,/\.view:not\(\.active\)\s*\{\s*display:none !important/);
  assert.match(css,/\.view\.active\s*\{\s*display:block !important/);
  assert.match(css,/\.trace-table-wrap\s*\{\s*overflow:visible !important/);
  assert.match(css,/\.trace-table\s*\{[^}]*table-layout:fixed/);
  assert.match(css,/\.trace-table thead\s*\{\s*display:table-header-group/);
});
test('printed profile and trace links include original HTTPS URLs, without hiding evidence or footer',()=>{
  const css=html.slice(html.indexOf('@media print'),html.indexOf('</style>',html.indexOf('@media print')));
  assert.match(css,/#trace-evidence a\[href\^="https:\/\/"\]::after,#profile-panel a\[href\^="https:\/\/"\]::after\s*\{[^}]*attr\(href\)/);
  assert.match(css,/overflow-wrap:anywhere/);
  assert.doesNotMatch(css,/#(?:profile-panel|trace-evidence)[^{}]*\{[^}]*display:none/);
});

test('printed trace names the selected evidence filter instead of implying complete coverage',()=>{
 assert.match(html,/\.print-scope\{display:none\}/);
 assert.match(html,/Printed evidence selection: /);
 assert.match(html,/Approved source-linked records only/);
 assert.match(html,/Documented relationships only/);
});
