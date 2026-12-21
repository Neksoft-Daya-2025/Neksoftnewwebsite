import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createBackend} from '../app.mjs';
import {enquiryReviewFlags,enquiryAnalyticsStatus,enquirySource,enquiryClientIP} from '../enquiry-protection.mjs';

test('proxy IP isolates visitors over trusted Unix socket and ignores untrusted forwarding',()=>{
 const req=(direct,forwarded)=>({socket:{remoteAddress:direct},headers:{'x-forwarded-for':forwarded}});
 assert.equal(enquiryClientIP(req(undefined,'203.0.113.10'),{trustProxy:true,unixSocket:true}),'203.0.113.10');
 assert.equal(enquiryClientIP(req(undefined,'203.0.113.11'),{trustProxy:true,unixSocket:true}),'203.0.113.11');
 assert.equal(enquiryClientIP(req('198.51.100.1','203.0.113.10'),{trustProxy:true,unixSocket:true}),'198.51.100.1');
 assert.equal(enquiryClientIP(req(undefined,'203.0.113.10'),{trustProxy:false,unixSocket:true}),'unknown');
 assert.equal(enquiryClientIP(req(undefined,'invalid'),{trustProxy:true,unixSocket:true}),'unknown');
});

test('source attribution strips query/fragment and rejects foreign referrer declarations',()=>{
 assert.equal(enquirySource({headers:{referer:'https://example.com/contact?email=private#x'}},'https://example.com').page,'/contact');
 assert.equal(enquirySource({headers:{referer:'https://foreign.test/contact'}},'https://example.com').page,'');
 assert.deepEqual(enquiryReviewFlags({email:'buyer@gmail.com',message:'Need a software MVP for our school.'}),[]);
});

test('public enquiries: genuine accepted, suspicious retained, source recorded, duplicates suppressed and abuse rejected',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'neksoft-enquiries-'));
 const backend=await createBackend({dataDirectory:directory,origin:'http://127.0.0.1',serveFrontend:false});
 await new Promise(r=>backend.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+backend.server.address().port;
 const body={name:'Genuine buyer',email:'buyer@gmail.com',company:'',message:'हमें स्कूल के लिए software चाहिए। Please discuss an MVP.',website:''};
 const call=(b,origin='http://127.0.0.1')=>fetch(base+'/api/contact',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Referer:'http://127.0.0.1/contact?service=Software','User-Agent':'Local integration test'},body:JSON.stringify(b)});
 try {
  let r=await call(body);assert.equal(r.status,201);const first=await r.json();assert.equal(first.analytics_status,'unverified');
  let meta=backend.db.prepare('SELECT * FROM enquiry_submissions WHERE lead_id=?').get(first.id);
  assert.equal(meta.endpoint,'/api/contact');assert.equal(meta.page,'/contact');assert.equal(meta.review_flags,'[]');
  assert.equal(backend.db.prepare('SELECT count(*) n FROM notes WHERE lead_id=?').get(first.id).n,1);
  r=await call({...body,message:'  '+body.message.replaceAll(' ','  ')+'  '});assert.equal(r.status,200);assert.equal((await r.json()).id,first.id);
  r=await call({...body,email:'unverified@cocopat.us'});assert.equal(r.status,201);const suspicious=await r.json();assert.equal(suspicious.analytics_status,'review_required');
  assert.equal(backend.db.prepare('SELECT archived FROM leads WHERE id=?').get(suspicious.id).archived,0);
  assert.ok(JSON.parse(backend.db.prepare('SELECT review_flags FROM enquiry_submissions WHERE lead_id=?').get(suspicious.id).review_flags).length);
  r=await call({...body,website:'bot.example'});assert.equal(r.status,400);
  r=await call(body,'https://foreign.test');assert.equal(r.status,403);
  assert.equal(backend.db.prepare('SELECT count(*) n FROM leads').get().n,2);
  // Existing per-IP limit remains in effect; blocked requests create no enquiry.
  await call({...body,email:'other@example.com'});
  await call({...body,email:'another@example.com'});
  r=await call({...body,email:'third@example.com'});assert.equal(r.status,429);
  assert.equal(backend.db.prepare('SELECT count(*) n FROM leads').get().n,4);
  assert.equal(backend.db.prepare('SELECT count(*) n FROM email_events').get().n,0);
 } finally {await backend.close();await rm(directory,{recursive:true,force:true});}
});

test('explicit QA excluded without rejecting ordinary customer testing language',()=>{
 assert.equal(enquiryAnalyticsStatus({name:'SEO verification test',message:'INTERNAL SEO TEST 27 Nov 2026. Not a customer.'}),'test');
 assert.equal(enquiryAnalyticsStatus({name:'Buyer',message:'Need testing and verification of an MVP.'}),'unverified');
 assert.equal(enquiryAnalyticsStatus({name:'Buyer',message:'Need software.'},['Review identity']),'review_required');
});
