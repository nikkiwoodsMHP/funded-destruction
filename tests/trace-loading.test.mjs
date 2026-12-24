import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../public/follow-the-money/index.html',import.meta.url),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert(i>=0&&j>i);return html.slice(i,j)};
const code=cut('const evidenceGroupLabels=', 'function matchingCompanies(')+cut('function approvedConnections(data){',"$('trace-filter').addEventListener");
function harness(status='loading'){
 const children=[]; let value=''; const evidence={
  replaceChildren(...nodes){children.splice(0,children.length,...nodes);value=''},
  // Element.append() returns undefined in the actual DOM.
  append(...nodes){children.push(...nodes)},
  set innerHTML(s){value=s;children.splice(0);},get innerHTML(){return value}
 };
 const fields={'trace-evidence':evidence,'trace-graph':{innerHTML:''},'trace-filter':{value:'all'},'trace-export':{disabled:false}};
 const context=vm.createContext({$:id=>fields[id],document:{createElement:tag=>({tagName:tag.toUpperCase(),textContent:''})}, profileStatus:status, activeCompany:{slug:'fixture',name:'Fixture'}, originalTraceRender(){}, renderTrace(){}, traceData:()=>context.data??null, profileUnavailableMessage:()=>context.profileStatus==='withdrawn'?'Profile withdrawn.':'Live research temporarily unavailable.',escapeHtml:s=>String(s),safeSourceUrl:x=>x,traceCurrency:amount=>String(amount),loadVerifiedProfile(){context.requested=true}});
 vm.runInContext(code,context);
 return {context,children,fields,render:()=>vm.runInContext('renderTrace()',context)};
}
test('loading trace renders a real paragraph, clears old evidence and disables export even before data arrives',()=>{
 const h=harness();h.children.push({textContent:'stale record'});assert.doesNotThrow(h.render);
 assert.equal(h.children.length,1);assert.equal(h.children[0].tagName,'P');assert.equal(h.children[0].textContent,'Loading approved research…');
 assert.equal(h.fields['trace-export'].disabled,true);assert.match(h.fields['trace-graph'].innerHTML,/Loading/);
});
test('opening a trace while profile is idle starts the verified request without throwing',()=>{
 const h=harness('idle');assert.doesNotThrow(h.render);assert.equal(h.context.requested,true);assert.equal(h.fields['trace-export'].disabled,true);
});
for(const [status,expected] of [['error','Live research temporarily unavailable.'],['withdrawn','Profile withdrawn.']]){
 test('trace '+status+' clears stale evidence and displays the appropriate failure without throwing',()=>{
  const h=harness(status);h.children.push({textContent:'stale record'});assert.doesNotThrow(h.render);
  assert.deepEqual(h.children.map(n=>n.textContent),[expected]);assert.equal(h.fields['trace-export'].disabled,true);assert.equal(h.context.requested,undefined);
 });
}
test('the same trace can move from loading to approved source-linked evidence without stale placeholders',()=>{
 const h=harness();h.render();h.context.data={records:[{record_type:'Fixture revenue',source_url:'https://example.test/approved',amount:1}],relationships:[]};h.context.profileStatus='ready';h.render();
 assert.equal(h.children.length,0);assert.match(h.fields['trace-evidence'].innerHTML,/Fixture revenue/);assert.match(h.fields['trace-evidence'].innerHTML,/https:\/\/example.test\/approved/);assert.equal(h.fields['trace-export'].disabled,false);
});
test('successful catalog and shared trace survive deferred profile response',async()=>{
 const h=harness('loading'),ctx=h.context,initial='https://preview.example.test/follow-the-money/?company=fixture&view=trace';
 let active='home',url=new URL(initial);const history=[];
 Object.assign(ctx,{URL,AbortSignal,companies:[],activeCompany:{slug:'',name:'No approved company'},remoteProfile:null,profileRequest:0,currentTab:'Financial disclosures',
  fetch:async()=>({ok:true,json:async()=>({companies:[{slug:'fixture',name:'Fixture',approved_records:1}]})}),
  navigate(view){active=view;if(view==='trace')h.render();return true},resetVerifiedProfile(){ctx.profileStatus='idle'},renderProfile(){ctx.profileStatus='loading'},syncProfileControls(){},renderCompanies(){},renderWatch(){},notify(){}});
 ctx.document.getElementById=id=>({classList:{contains:x=>x==='active'&&active===id},addEventListener(){},textContent:''});
 ctx.window={get location(){return url},history:{pushState(_state,_title,path){history.push(path);url=new URL(path,url)}},addEventListener(){},fdCatalogLoaded:false};
 vm.runInContext(cut('/* Shareable, navigable investigations.', '</script>'),ctx);
 await vm.runInContext(cut('(async function loadFundedDestructionCatalog()', '</script>'),ctx);
 assert.equal(active,'trace');assert.equal(ctx.window.fdCatalogLoaded,true);assert.equal(ctx.window.fdCatalogUnavailable,false);
 assert.equal(ctx.activeCompany.slug,'fixture');assert.equal(url.href,initial);assert.equal(history.length,0);
 assert.match(h.children[0].textContent,/Loading approved research/);assert.equal(h.fields['trace-export'].disabled,true);
});
