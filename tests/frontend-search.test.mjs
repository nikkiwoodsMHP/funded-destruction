import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const homepage = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const money = readFileSync(new URL('../public/follow-the-money/index.html', import.meta.url), 'utf8');
const slice = (text, start, end) => {
  const a = text.indexOf(start), b = text.indexOf(end, a);
  assert(a >= 0 && b > a, 'Expected frontend handler not found');
  return text.slice(a,b);
};

function companySearch() {
  const actions = [], fields = {
    'company-search': { value: '', focus() { actions.push('focus'); } },
    'company-research-filter': { value: 'all' },
    'searchform': { addEventListener(event, fn) { fields.submit = fn; } },
  };
  const companies = [
    {name:'Amazon',approved_enforcement_records:1,approved_relationships:2},
    {name:'Apple',approved_enforcement_records:1},
    {name:'Coca-Cola',approved_relationships:1},
    {name:"McDonald's"}, {name:'Nike'}, {name:'Walmart',approved_enforcement_records:1,approved_relationships:2},
  ];
  const context = vm.createContext({
    companies, window:{fdCatalogLoaded:true}, $: id => fields[id], renderCompanies: value => actions.push(['render', value]),
    notify: text => actions.push(['notify',text]), openCompany: name => actions.push(['open',name]),
  });
  vm.runInContext(slice(money,'function matchingCompanies(', 'function renderCompanies('), context);
  vm.runInContext(slice(money, "$('searchform').addEventListener('submit'", "$('company-search').addEventListener('input'"),context);
  return {
    run(value, mode='all') {
      fields['company-search'].value=value; fields['company-research-filter'].value=mode;
      actions.length=0; fields.submit({preventDefault(){}});
      return Array.from(actions);
    },
  };
}

test('blank and whitespace queries preserve the directory and restore input focus', () => {
  for(const input of ['', '   ']) {
    const results=companySearch().run(input);
    assert.deepEqual(results,[['render',''],['notify','Enter a company name to search.'],'focus']);
  }
});
test('exact and unique partial names open only the requested matching company', () => {
  assert.deepEqual(companySearch().run('APPLE'),[['open','Apple']]);
  assert.deepEqual(companySearch().run(' Walm '),[['open','Walmart']]);
});
test('ambiguous or unknown queries never silently open a different company', () => {
  for(const input of ['a','z-no-match']) {
    const results=companySearch().run(input);
    assert(!results.some(x=>x[0]==='open'));
    assert.equal(results[0][0],'render');
    assert.equal(results[1][0],'notify');
  }
});
test('search submission respects the selected research filter', () => {
  assert.deepEqual(companySearch().run('Amazon','relationships'),[['open','Amazon']]);
  assert(!companySearch().run('Nike','enforcement').some(x=>x[0]==='open'));
  assert.deepEqual(companySearch().run('Apple','enforcement'),[['open','Apple']]);
});

function caseSearch(value,category='all') {
  const elements={caseSearch:{value},caseCategory:{value:category},caseList:{innerHTML:''}};
  const context=vm.createContext({ document:{getElementById:id=>elements[id]} });
  vm.runInContext(slice(homepage,'const cases=[','function openModal(')+'\nrenderCases();',context);
  return elements.caseList.innerHTML;
}
test('Ogoniland aliases locate the Niger Delta case, not unrelated cases', () => {
  const result=caseSearch(' OGONILAND ');
  assert.match(result,/Niger Delta oil contamination/);
  assert.doesNotMatch(result,/Deepwater Horizon/);
  assert.equal((result.match(/class="case-item"/g)||[]).length,1);
});
test('case library preserves all 11 items and existing category controls', () => {
  assert.equal((caseSearch('').match(/class="case-item"/g)||[]).length,11);
  assert.equal((caseSearch('oil').match(/class="case-item"/g)||[]).length,3);
  assert.match(caseSearch('Ogoniland','Military & conflict'),/No matches found/);
});

test('live catalog replaces static defaults even when every row is unpublished',async()=>{
 const code=slice(money,'(async function loadFundedDestructionCatalog()', '/* Read-only dashboard');
 const loader=code.slice(0,code.indexOf('</script>'));
 const companies=[{name:'Static fixture',slug:'static'}];
 const context=vm.createContext({
  companies,activeCompany:companies[0],remoteProfile:null,profileRequest:0,AbortSignal,
  fetch:async()=>({ok:true,json:async()=>({companies:[
   {name:'Unapproved fixture',slug:'unapproved',approved_records:0,approved_relationships:0}
  ]})}),
  document:{getElementById:()=>null},window:{}, renderCompanies(){},renderWatch(){},navigate(){},renderProfile(){}
 });
 await vm.runInContext(loader,context);
 assert.equal(companies.length,0);
 assert.equal(context.window.fdCatalogLoaded,true);
 assert.equal(context.activeCompany.slug,'');
});

test('live catalog permits a relationship-only company and hides unapproved rows',async()=>{
 const code=slice(money,'(async function loadFundedDestructionCatalog()', '/* Read-only dashboard');
 const loader=code.slice(0,code.indexOf('</script>'));
 const companies=[{name:'Static fixture',slug:'static'}];
 const context=vm.createContext({
  companies,activeCompany:companies[0],remoteProfile:null,profileRequest:0,AbortSignal,
  fetch:async()=>({ok:true,json:async()=>({companies:[
   {name:'Relationship fixture',slug:'relationship',approved_records:0,approved_relationships:1},
   {name:'Unapproved fixture',slug:'draft',approved_records:0,approved_relationships:0}
  ]})}),
  document:{getElementById:()=>null},window:{}, renderCompanies(){},renderWatch(){},navigate(){},renderProfile(){}
 });
 await vm.runInContext(loader,context);
 assert.equal(companies.length,1);
 assert.equal(companies[0].slug,'relationship');
 assert.equal(context.activeCompany.slug,'relationship');
});
