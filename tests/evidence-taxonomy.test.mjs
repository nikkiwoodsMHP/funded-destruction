import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import worker from '../src/worker.js';

const html=readFileSync(new URL('../public/follow-the-money/index.html',import.meta.url),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j)};
const helpers=cut('const evidenceGroupLabels=', 'function matchingCompanies(');
const fixtures=[
 ['Environmental enforcement','Civil penalty / EPA settlement',1,'epa_enforcement'],
 ['Environmental enforcement','Civil penalty / consent decree',2,'other_enforcement'],
 ['Environmental enforcement','Civil penalty / EPA settlement',3,'other_enforcement'],
 ['Environmental settlement / monetary relief','Settlement proceeds received',2,'settlement_relief'],
 ['Environmental accounting','Incident net operating cash outflow',2,'environmental_cash'],
 ['Environmental accounting','Reclamation and remediation payments net',2,'environmental_cash'],
 ['Environmental accounting','Environmental provisions (year-end balance)',2,'environmental_liability'],
 ['Environmental accounting','Incident discounted payable',2,'environmental_liability'],
 ['Environmental accounting','Amounts charged against decommissioning and restoration provisions',2,'environmental_movement'],
 ['Disclosed commercial relationships','Investor cash received (stock and premium)',2,'investment'],
 ['Disclosed commercial relationships','2025 sales attributable to Counterparty',2,'commercial_revenue'],
 ['Disclosed commercial relationships','Related-party revenue from Counterparty',2,'commercial_revenue'],
 ['Disclosed commercial relationships','Customer-related revenue uncollected at year end',2,'receivable'],
 ['Company financial context','Revenue',2,'company_context'],
 ['Political finance','Committee receipts',2,'political_finance'],
 ['Environmental accounting','Unspecified environmental number',2,'other'],
 ['Disclosed commercial relationships','Unknown spending',2,'other'],
];
test('real Worker queries distinguish all 12 evidence groups and never trust an EPA-like URL on another host',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
  db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
  db.exec(`INSERT INTO companies(id,slug,name) VALUES (1,'fixture','Fixture'),(2,'draft-fixture','Draft fixture');
  INSERT INTO sources(id,title,publisher,url,status) VALUES
  (1,'Synthetic EPA','U.S. Environmental Protection Agency','https://www.epa.gov/test-fixture','approved'),
  (2,'Synthetic other','Fixture','https://example.test/source','approved'),
  (3,'Synthetic spoof','U.S. Environmental Protection Agency','https://www.epa.gov.example.test/test','approved'),
  (4,'Draft source','Fixture','https://example.test/private','draft');`);
  const stmt=db.prepare("INSERT INTO financial_records(company_id,source_id,category,record_type,description,review_status) VALUES(?,?,?,?,?,?)");
  for(const [category,type,source] of fixtures)stmt.run(1,source,category,type,'Synthetic evidence','approved');
  stmt.run(1,4,'Environmental accounting','Reclamation and remediation payments net','Hidden draft source','approved');
  stmt.run(2,2,'Environmental accounting','Reclamation and remediation payments net','Hidden draft record','draft');
  const FD_DB={prepare(sql){const q=db.prepare(sql);const result=args=>({all:async()=>({results:q.all(...args)}),first:async()=>q.get(...args)});return {...result([]),bind:(...args)=>result(args)}}};
  const request=path=>worker.fetch(new Request('https://preview.example.test'+path),{FD_DB});
  const {records}=await(await request('/api/companies/fixture')).json();
  assert.equal(records.length,fixtures.length);
  for(const [category,type,source,group] of fixtures){
   const url=db.prepare('SELECT url FROM sources WHERE id=?').get(source).url;
   assert.equal(records.find(r=>r.category===category&&r.record_type===type&&r.source_url===url)?.evidence_group,group);
  }
  const {companies}=await(await request('/api/companies')).json();
  assert.equal(companies.length,1);assert.equal(companies[0].approved_enforcement_records,3);
  assert.deepEqual(companies[0].evidence_groups.split(',').sort(),[...new Set(fixtures.map(x=>x[3]))].sort());
  assert.equal((await request('/api/companies/draft-fixture')).status,404);
  const {counts}=await(await request('/api/research/overview')).json();
  assert.equal(counts.approved_financial_records,fixtures.length);assert.equal(counts.approved_enforcement_records,3);
 }finally{db.close()}
});
function harness(){
 const fields={'trace-filter':{value:'all',addEventListener(){}},'trace-export':{addEventListener(_,fn){this.click=fn}},'trace-evidence':{},'trace-graph':{},'company-research-filter':{value:'all'},'profile-panel':{}};
 const records=fixtures.map(([category,record_type,,evidence_group],i)=>({category,record_type,evidence_group,description:'Fixture '+i,amount:i+1,currency:'USD',period_start:'2025',source_url:'https://example.test/'+i,recipient_name:i===3?'Relief recipient':''}));
 const relationships=[{target_name:'Related fixture',relationship_type:'Documented association',description:'No inferred transfer',source_url:'https://example.test/related'}];
 const data={company:{slug:'fixture'},records,relationships};
 let exported;
 const context=vm.createContext({$:id=>fields[id],activeCompany:{slug:'fixture',name:'Fixture'},companies:[{name:'Fixture',evidence_groups:['environmental_cash']},{name:'Other fixture',evidence_groups:['investment']}],window:{fdCatalogLoaded:true},
  profileStatus:'ready',traceData:()=>data,safeSourceUrl:x=>x,traceCurrency:x=>String(x),toMoney:x=>String(x),escapeHtml:x=>String(x),renderTrace(){},originalTraceRender(){},notify(){},URL:{createObjectURL:b=>{exported=b.parts[0];return 'blob:fixture'},revokeObjectURL(){}},Blob:class {constructor(parts){this.parts=parts}},document:{createElement:()=>({click(){},remove(){}}),body:{append(){}}},currentTab:'Sources & methodology'});
 vm.runInContext(helpers+cut('function matchingCompanies(', 'function renderCompanies(')+cut('function displayVerifiedRecords(data){','async function loadVerifiedProfile')+cut('function approvedConnections(data){',"document.querySelectorAll('.review-check')"),context);
 return {context,fields,data,exported:()=>exported,eval:code=>vm.runInContext(code,context)};
}
test('directory filter searches the approved classification groups only',()=>{
 const h=harness();h.fields['company-research-filter'].value='group:investment';
 assert.equal(h.eval("matchingCompanies('Fixture')")[0].name,'Other fixture');
 h.context.companies[0].evidence_groups=null;assert.equal(h.eval("matchingCompanies('Fixture')").length,0);
});
test('trace grouping separates cash from liabilities, movements, settlements and investments',()=>{
 const h=harness();
 for(const group of ['environmental_cash','environmental_liability','environmental_movement','settlement_relief','investment','receivable','commercial_revenue','epa_enforcement','other_enforcement']){
  h.fields['trace-filter'].value='group:'+group;h.eval('renderTrace()');
  const selected=h.eval('selectTraceEvidence(traceData(),$("trace-filter").value)');
  assert(selected.disclosures.length>0);assert(selected.disclosures.every(r=>r.evidence_group===group));assert.equal(selected.links.length,0);
  assert.match(h.fields['trace-graph'].innerHTML,/This selection shows records only/);
  assert(h.fields['trace-evidence'].innerHTML.includes(h.eval('traceSelectionLabel($("trace-filter").value)')));
 }
});
test('trace export, table and print share the selection; CSV preserves source/type/recipient and appends taxonomy',()=>{
 const h=harness();h.fields['trace-filter'].value='group:settlement_relief';h.eval('renderTrace()');h.fields['trace-export'].click();
 const csv=h.exported();assert.equal(csv.split('\r\n').length,2);assert.match(csv,/"source_url","evidence_group","source_category"/);
 assert.match(csv,/"Settlement proceeds received","Relief recipient"/);assert.match(csv,/"settlement_relief","Environmental settlement \/ monetary relief"/);
 assert.match(h.fields['trace-evidence'].innerHTML,/Relief recipient/);assert.doesNotMatch(h.fields['trace-evidence'].innerHTML,/discounted payable/);
});
test('unknown filter disables export and never falls back to the full evidence dataset',()=>{
 const h=harness();h.fields['trace-filter'].value='group:unknown';h.eval('renderTrace()');
 assert.equal(h.fields['trace-export'].disabled,true);assert.match(h.fields['trace-evidence'].innerHTML,/no approved records in this category/i);
});
test('profile tabs do not conflate settlement with enforcement or accounting with commercial records',()=>{
 const h=harness();
 for(const [tab,match,omit] of [['Settlement relief','Settlement proceeds received','Civil penalty'],['Environmental accounting','discounted payable','Investor cash received'],['Commercial records','Investor cash received','discounted payable'],['Environmental records','Civil penalty','Settlement proceeds received']]){
  h.context.currentTab=tab;h.eval('displayVerifiedRecords(traceData())');assert(h.fields['profile-panel'].innerHTML.includes(match));assert(!h.fields['profile-panel'].innerHTML.includes(omit));
 }
});
test('relationship-only register and CSV contain no disclosure data',()=>{
 const h=harness();h.fields['trace-filter'].value='relationships';h.eval('renderTrace()');h.fields['trace-export'].click();
 assert.match(h.exported(),/documented_relationship/);assert.doesNotMatch(h.exported(),/financial_disclosure/);
 assert.match(h.fields['trace-evidence'].innerHTML,/Related fixture/);assert.doesNotMatch(h.fields['trace-evidence'].innerHTML,/Fixture 0/);
});

test('profile and trace show identical classification and source category only once per record',()=>{
 const h=harness();
 const cases=[
  ['company_context','Company financial context'],
  ['political_finance','Political finance'],
  ['settlement_relief','Environmental settlement / monetary relief'],
 ];
 for(const [group,label] of cases){
  h.fields['trace-filter'].value='group:'+group;h.eval('renderTrace()');
  const trace=h.fields['trace-evidence'].innerHTML;
  assert(!trace.includes(label+'</b> · '+label));
  assert(trace.includes('<b>'+label+'</b>'));
  h.context.currentTab='Sources & methodology';h.eval('displayVerifiedRecords(traceData())');
  assert(!h.fields['profile-panel'].innerHTML.includes(label+' · '+label));
  assert(h.fields['profile-panel'].innerHTML.includes(label+' · 2025'));
  h.fields['trace-export'].click();
  assert(h.exported().includes('"'+group+'","'+label+'"'),'original CSV source category must remain present');
 }
});

test('distinct source categories remain visible, including unclassified records',()=>{
 const h=harness();
 h.fields['trace-filter'].value='group:epa_enforcement';h.eval('renderTrace()');
 assert.match(h.fields['trace-evidence'].innerHTML,/<b>U.S. EPA enforcement<\/b> · Environmental enforcement/);
 assert.match(h.fields['trace-evidence'].innerHTML,/https:\/\/example\.test\/0/);
 h.fields['trace-filter'].value='group:other';h.eval('renderTrace()');
 assert.match(h.fields['trace-evidence'].innerHTML,/Other approved records \(unclassified\)<\/b> · Environmental accounting/);
 assert.match(h.fields['trace-evidence'].innerHTML,/Other approved records \(unclassified\)<\/b> · Disclosed commercial relationships/);
 h.context.currentTab='Sources & methodology';h.eval('displayVerifiedRecords(traceData())');
 assert.match(h.fields['profile-panel'].innerHTML,/U.S. EPA enforcement · Environmental enforcement/);
});

test('category display handles whitespace, case and missing categories without inventing a source category',()=>{
 const h=harness();
 assert.equal(h.eval("evidenceCategoryDetail({evidence_group:'company_context',category:' company FINANCIAL context '})"),'');
 assert.equal(h.eval("evidenceCategoryDetail({evidence_group:'other'})"),'');
 assert.equal(h.eval("evidenceCategoryDetail({evidence_group:'other',category:'  Environmental accounting '})"),' · Environmental accounting');
});
