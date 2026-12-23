import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../src/worker.js';

// A real in-memory SQLite database executes the exact production Worker queries.
// All names, sources and records below are synthetic.
test('draft, mismatched, rejected and withdrawn companies are excluded from every public route', async()=>{
 const db=new DatabaseSync(':memory:');
 try {
  db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
  db.exec(`
   INSERT INTO companies(id,slug,name) VALUES
   (1,'approved-financial','Fixture 1'),(2,'approved-relationship','Fixture 2'),
   (3,'draft-only','Fixture 3'),(4,'draft-source','Fixture 4'),
   (5,'rejected-source','Fixture 5'),(6,'no-records','Fixture 6'),(7,'rejected-record','Fixture 7');
   INSERT INTO sources(id,title,publisher,url,status) VALUES
   (1,'Synthetic approved','Fixture','https://example.org/approved','approved'),
   (2,'Synthetic draft','Fixture','https://example.org/draft','draft'),
   (3,'Synthetic rejected','Fixture','https://example.org/rejected','rejected');
   INSERT INTO financial_records(company_id,source_id,category,record_type,description,review_status)
   VALUES(1,1,'Environmental enforcement','Fixture','Approved fixture','approved'),
         (1,1,'Fixture','Fixture','Hidden fixture','draft'),
         (3,1,'Fixture','Fixture','Draft record','draft'),
         (4,2,'Fixture','Fixture','Draft source','approved'),
         (5,3,'Fixture','Fixture','Rejected source','approved'),
         (7,1,'Fixture','Fixture','Rejected record','rejected');
   INSERT INTO relationships(company_id,source_id,target_name,relationship_type,description,review_status)
   VALUES(2,1,'Fixture target','Fixture','Approved link','approved'),
         (3,2,'Private target','Fixture','Draft link','draft');`);
  const FD_DB={prepare(sql){
   const stmt=db.prepare(sql);
   function result(args){return {all:async()=>({results:stmt.all(...args)}),first:async()=>stmt.get(...args)}}
   return {...result([]),bind:(...args)=>result(args)};
  }};
  const call=path=>worker.fetch(new Request('https://preview.example.test'+path),{FD_DB});
  const catalog=async(path='/api/companies')=>(await (await call(path)).json()).companies;
  const names=async()=> (await catalog()).map(x=>x.slug);
  assert.deepEqual(await names(),['approved-financial','approved-relationship']);
  assert.equal((await catalog('/api/companies?q=Fixture%203')).length,0);
  assert.equal((await catalog('/api/companies?q=Fixture%202')).length,1);
  const counts=(await (await call('/api/research/overview')).json()).counts;
  assert.deepEqual(counts,{companies:2,approved_financial_records:1,approved_enforcement_records:1,approved_relationships:1});
  for(const slug of ['draft-only','draft-source','rejected-source','no-records','rejected-record']){
   assert.equal((await call('/api/companies/'+slug)).status,404,slug);
  }
  const financial=await(await call('/api/companies/approved-financial')).json();
  assert.equal(financial.records.length,1);
  assert.equal(financial.records[0].description,'Approved fixture');
  const relationship=await(await call('/api/companies/approved-relationship')).json();
  assert.equal(relationship.relationships.length,1);
  assert.equal(relationship.records.length,0);
  // Both independent approvals are needed; withdrawal takes effect on next API request.
  db.exec("UPDATE financial_records SET review_status='approved' WHERE company_id=3");
  assert((await names()).includes('draft-only'));
  db.exec("UPDATE sources SET status='rejected' WHERE id=1");
  assert.deepEqual(await names(),[]);
  assert.equal((await call('/api/companies/approved-financial')).status,404);
  assert.equal((await (await call('/api/research/overview')).json()).counts.companies,0);
 } finally {db.close()}
});
