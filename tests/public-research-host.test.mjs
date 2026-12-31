import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import {publicResearchResponse as serve} from '../src/public-research.js';
const host='https://research.fundeddestruction.com';
const preview='https://funded-destruction.fundeddestruction-com.workers.dev';
let assetTouches=0;let dbTouches=0;
const env={PUBLIC_RESEARCH_RELEASE:'true',PUBLIC_SITE_LOCKDOWN:'false',INTAKE_ENABLED:'false',ASSETS:{fetch:async r=>{assetTouches++;return new Response('preview assets')}},FD_DB:{prepare(){dbTouches++;throw Error('public gate must not touch D1')}}};
const p=(path,opts={},e=env)=>worker.fetch(new Request(host+path,opts),e);
const safe=['/research-desk/','/research-starter-kit/','/editorial-policy/','/privacy/'];
for(const path of safe){
 test('allow approved informational route '+path,async()=>{const r=await p(path);assert.equal(r.status,200);assert.equal(r.headers.get('X-Robots-Tag'),'index, follow');assert.equal(r.headers.get('Cache-Control'),'no-store');let h=await r.text();assert.match(h,new RegExp('rel="canonical" href="https://research\\.fundeddestruction\\.com'+path+'"'));assert.doesNotMatch(h,/<form\b|<input\b|<textarea\b|mailto:|checkout|research@fundeddestruction\.com/i);assert.doesNotMatch(h,/noindex,nofollow/);assert.match(h,/AEMS|Research Desk|Research information/);});
 test('release flag off '+path,async()=>{const r=await p(path,{}, {...env,PUBLIC_RESEARCH_RELEASE:'false'});assert.equal(r.status,404);assert.match(r.headers.get('X-Robots-Tag'),/noindex/);assert.doesNotMatch(await r.text(),/pilot/i)});
 test('HEAD no body '+path,async()=>{const r=await p(path,{method:'HEAD'});assert.equal(r.status,200);assert.equal(await r.text(),'')});
}
for(const path of ['/api/health','/api/editor/reports','/editor/','/evidence-desk/','/evidence-desk/submit/','/follow-the-money/','/education/','/public/research-desk/index.html','/src/public-research.js','/research-desk/index.html','/RESEARCH-DESK/','/%72esearch-desk/','/private/','/sitemap.xml','/random'])test('deny unapproved '+path,async()=>{const r=await p(path);assert.equal(r.status,404);assert.match(r.headers.get('X-Robots-Tag'),/noindex/);assert.equal(await r.text(),'Not found')});
for(const method of ['POST','PUT','PATCH','DELETE','OPTIONS'])test('deny '+method,async()=>{const r=await p('/research-desk/',{method});assert.equal(r.status,405);assert.equal(r.headers.get('Allow'),'GET, HEAD');});
test('missing flag fails closed',async()=>assert.equal((await p('/research-desk/',{},{...env,PUBLIC_RESEARCH_RELEASE:undefined})).status,404));
test('lockdown overrides release',async()=>assert.equal((await p('/research-desk/',{},{...env,PUBLIC_SITE_LOCKDOWN:'true'})).status,404));
test('intake switch overrides release',async()=>assert.equal((await p('/research-desk/',{},{...env,INTAKE_ENABLED:'true'})).status,404));
test('missing intake switch denies',async()=>assert.equal((await p('/research-desk/',{},{...env,INTAKE_ENABLED:undefined})).status,404));
test('root redirect only to fixed destination',async()=>{const r=await p('/?next=https://outside.invalid');assert.equal(r.status,302);assert.equal(r.headers.get('Location'),host+'/research-desk/')});
test('https redirect fixed',async()=>{const r=await worker.fetch(new Request('http://research.fundeddestruction.com/'),env);assert.equal(r.status,308);assert.equal(r.headers.get('Location'),host+'/research-desk/')});
test('public robots gates only listed allow paths',async()=>{const r=await p('/robots.txt');const t=await r.text();assert.match(t,/Disallow: \/\n/);for(const path of safe)assert.ok(t.includes('Allow: '+path));assert.ok(!t.includes('Allow: /api/'));});
test('print script allowed and scoped',async()=>{const r=await p('/research-kit-print.js');assert.match(r.headers.get('Content-Type'),/javascript/);assert.match(await r.text(),/window.print/)});
test('public handlers never touch D1 or preview ASSETS',()=>{assert.equal(assetTouches,0);assert.equal(dbTouches,0)});
test('preview host ignored by public handler',()=>assert.equal(serve(new Request(preview+'/research-desk/'),env),null));
test('apex not treated as research host',()=>assert.equal(serve(new Request('https://fundeddestruction.com/'),env),null));
test('preview continues existing static path',async()=>{const r=await worker.fetch(new Request(preview+'/research-desk/'),env);assert.equal(await r.text(),'preview assets');assert.equal(assetTouches,1)});
test('original production safeguard still redirects root',async()=>{const r=await worker.fetch(new Request('https://fundeddestruction.com/'),{...env,PUBLIC_SITE_LOCKDOWN:'true'});assert.equal(r.status,302);assert.equal(r.headers.get('Location'),'https://fundeddestruction.netlify.app/')});

// Additional integration-oriented regressions: actual checked-in variables and disk assets;
// mock only the Worker runtime's static asset binding, not its routing logic.
import {readFile} from 'node:fs/promises';
const rootDir=new URL('../',import.meta.url);
const config=JSON.parse(await readFile(new URL('wrangler.staging.jsonc',rootDir),'utf8'));
const production=JSON.parse(await readFile(new URL('wrangler.jsonc',rootDir),'utf8'));
test('checked-in staging default is closed and requires Worker-first for every path',async()=>{
 assert.equal(config.assets.run_worker_first,true);
 assert.equal(config.vars.PUBLIC_RESEARCH_RELEASE,'false');
 assert.equal(config.vars.INTAKE_ENABLED,'false');
 assert.equal((await p('/research-desk/',{},{...env,...config.vars})).status,404);
 assert.equal(production.vars.PUBLIC_SITE_LOCKDOWN,'true');
 assert.equal(production.vars.INTAKE_ENABLED,'false');
 assert.equal(production.vars.PUBLIC_RESEARCH_RELEASE,undefined);
});
for (const url of ['https://research.fundeddestruction.com./research-desk/','https://research.fundeddestruction.com../api/health','https://research.fundeddestruction.com:8443/editor/']) {
 test('deny DNS-equivalent host or nonstandard port '+url,async()=>{
  const unavailable={...env,ASSETS:{fetch(){throw Error('preview asset leak')}},FD_DB:{prepare(){throw Error('D1 leak')}}};
  const r=await worker.fetch(new Request(url),unavailable);
  assert.equal(r.status,404);assert.equal(r.headers.get('X-Robots-Tag'),'noindex, nofollow');
 });
}
for(const path of ['/research-desk%2f','/research-desk/%2f','//research-desk/','/api%2fhealth','/research-desk/..%2fapi/health','/research-desk/extra','/robots.txt/','/research-kit-print.js/']){
 test('deny ambiguous path '+path,async()=>assert.equal((await p(path)).status,404));
}
test('injected Host and forwarded host cannot unlock closed research URL',async()=>{
 const r=await p('/research-desk/',{headers:{Host:'preview.example.test','X-Forwarded-Host':'preview.example.test'}},{...env,PUBLIC_RESEARCH_RELEASE:'false'});
 assert.equal(r.status,404);
});
test('spoofed research Host header cannot change preview URL to indexable public response',async()=>{
 const r=await worker.fetch(new Request(preview+'/research-desk/',{headers:{Host:'research.fundeddestruction.com'}}),{...env,...config.vars});
 assert.equal(r.headers.get('X-Robots-Tag'),'noindex, nofollow');
 assert.equal(await r.text(),'preview assets');
});
test('malformed environment values fail closed',async()=>{
 for(const flags of [{PUBLIC_RESEARCH_RELEASE:true},{PUBLIC_RESEARCH_RELEASE:'TRUE'},{INTAKE_ENABLED:false},{PUBLIC_SITE_LOCKDOWN:false},{PUBLIC_SITE_LOCKDOWN:'FALSE'}]){
 const r=await p('/research-desk/',{},{...env,...flags});assert.equal(r.status,404);
 }
});
const diskEnv={...config.vars,ASSETS:{fetch:async req=>{
 const path=new URL(req.url).pathname;
 // Map only explicitly listed real files to avoid traversal in test mock.
 const files=new Map([['/','index.html'],['/research-desk/','research-desk/index.html'],['/research-starter-kit/','research-starter-kit/index.html'],['/editorial-policy/','editorial-policy/index.html'],['/privacy/','privacy/index.html'],['/robots.txt','robots.txt']]);
 if(!files.has(path))return new Response('Not found',{status:404});
 const bytes=await readFile(new URL('public/'+files.get(path),rootDir));
 return new Response(req.method==='HEAD'?null:bytes,{headers:{'Content-Type':path.endsWith('.txt')?'text/plain':'text/html'}});
}}};
for(const path of ['/',...safe,'/robots.txt','/missing']) {
 test('real preview disk asset with explicit noindex '+path,async()=>{
 const r=await worker.fetch(new Request(preview+path),diskEnv);
 assert.equal(r.status,path==='/missing'?404:200);assert.equal(r.headers.get('X-Robots-Tag'),'noindex, nofollow');
 if(path==='/robots.txt')assert.match(await r.text(),/Disallow: \/\s*$/);
 else if(path!=='/missing')assert.match(await r.text(),/noindex/i);
 });
}
test('preview API and editor auth response include noindex even without asset headers',async()=>{
 const cfg=await worker.fetch(new Request(preview+'/api/config'),diskEnv);
 assert.equal(cfg.headers.get('X-Robots-Tag'),'noindex, nofollow');assert.equal((await cfg.json()).intake_enabled,false);
 for(const path of ['/editor/','/api/editor/reports']){
 const r=await worker.fetch(new Request(preview+path),diskEnv);assert.equal(r.status,401);assert.equal(r.headers.get('X-Robots-Tag'),'noindex, nofollow');
 }
});
test('preview HEAD real file has no body and retains noindex',async()=>{
 const r=await worker.fetch(new Request(preview+'/research-desk/',{method:'HEAD'}),diskEnv);
 assert.equal(r.status,200);assert.equal(await r.text(),'');assert.equal(r.headers.get('X-Robots-Tag'),'noindex, nofollow');
});
test('release controls stay isolated from preview and public host never calls static binding',async()=>{
 const release={...diskEnv,PUBLIC_RESEARCH_RELEASE:'true'};
 const publicRes=await p('/research-desk/',{},release);
 const previewRes=await worker.fetch(new Request(preview+'/research-desk/'),release);
 assert.equal(publicRes.headers.get('X-Robots-Tag'),'index, follow');
 assert.equal(previewRes.headers.get('X-Robots-Tag'),'noindex, nofollow');
 assert.notEqual(await publicRes.text(),await previewRes.text());
});

// Exact target verified in the Funded Destruction Cloudflare account.
// Keep the independent production Worker configuration out of preview deployment.
test('staging configuration uses the existing funded-destruction Worker without custom routes',()=>{
 assert.equal(config.name,'funded-destruction');
 assert.equal(config.main,'src/worker.js');
 assert.equal(config.assets.binding,'ASSETS');
 assert.equal(config.assets.directory,'./public');
 assert.equal(config.routes,undefined);
 assert.equal(config.route,undefined);
 assert.equal(config.vars.PUBLIC_SITE_LOCKDOWN,'false');
 assert.equal(production.name,'holy-resonance-a508');
 assert.notEqual(config.name,production.name);
});
test('staging retains the verified FD_DB preview database binding while release and intake remain closed',()=>{
 assert.equal(config.d1_databases.length,1);
 assert.equal(config.d1_databases[0].binding,'FD_DB');
 assert.equal(config.d1_databases[0].database_name,'funded-destruction-preview');
 assert.equal(config.d1_databases[0].database_id,production.d1_databases[0].database_id);
 assert.equal(config.vars.PUBLIC_RESEARCH_RELEASE,'false');
 assert.equal(config.vars.INTAKE_ENABLED,'false');
});

// Branch previews have their own configuration and no persistent database.
// Do not inherit the main preview's database or enable a public release.
test('branch-preview configuration disables public release and intake and has no D1 bindings',()=>{
 assert.deepEqual(config.previews.vars,{INTAKE_ENABLED:'false',PUBLIC_SITE_LOCKDOWN:'false',PUBLIC_RESEARCH_RELEASE:'false'});
 assert.deepEqual(config.previews.d1_databases,[]);
 assert.equal(config.previews.routes,undefined);
 assert.equal(config.assets.run_worker_first,true);
});
test('database-free branch preview is noindex, read-only and fail-closed',async()=>{
 const branch={...diskEnv,...config.previews.vars,FD_DB:undefined};
 const host='https://branch-preview.funded-destruction.fundeddestruction-com.workers.dev';
 const health=await worker.fetch(new Request(host+'/api/health'),branch);
 assert.equal(health.headers.get('x-robots-tag'),'noindex, nofollow');
 const h=await health.json();
 assert.equal(h.database_connected,false);
 assert.equal(h.intake_enabled,false);
 const page=await worker.fetch(new Request(host+'/research-desk/'),branch);
 assert.equal(page.status,200);
 assert.equal(page.headers.get('x-robots-tag'),'noindex, nofollow');
 assert.equal((await p('/research-desk/',{},branch)).status,404);
});

test('database-free branch previews expose no public intake form and require editor authentication',async()=>{
 const branch={...diskEnv,...config.previews.vars,FD_DB:undefined};
 const host='https://branch-preview.funded-destruction.fundeddestruction-com.workers.dev';
 const page=await worker.fetch(new Request(host+'/research-desk/'),branch);
 assert.equal(page.status,200);
 assert.doesNotMatch(await page.text(),/<form\b/i);
 for(const path of ['/editor/','/api/editor/reports']){
  const response=await worker.fetch(new Request(host+path),branch);
  assert.equal(response.status,401);
  assert.equal(response.headers.get('X-Robots-Tag'),'noindex, nofollow');
 }
});
