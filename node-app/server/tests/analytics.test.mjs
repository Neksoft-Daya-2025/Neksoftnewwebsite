import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const script=readFileSync(new URL('../../dist/assets/neksoft-analytics-20261119b.js',import.meta.url),'utf8');
function setup(choice='granted',status='unverified',responseStatus=201){
 const nodes=[];const element=()=>({appendChild(){},setAttribute(){},querySelector(){return {focus(){}}}});
 const document={title:'Contact',referrer:'',cookie:'',createElement:element,head:{appendChild(n){nodes.push(n);}},body:{appendChild(){}},addEventListener(){}};
 const calls=[];const response=new Response(JSON.stringify({id:'opaque-enquiry-id',analytics_status:status}),{status:responseStatus});
 const window={dataLayer:[],addEventListener(){},fetch:async(...args)=>{calls.push(args);return response;}};
 const context={window,document,location:new URL('https://www.neksoftconsultancy.com/contact'),localStorage:{getItem(){return choice},setItem(){}},history:{pushState(){},replaceState(){}},URL,Headers,Request,Set,setTimeout};
 vm.runInNewContext(script,context);return {window,calls,response};
}
const settle=()=>new Promise(r=>setTimeout(r,15));
const leadEvents=w=>w.dataLayer.filter(e=>e[0]==='event'&&['generate_lead','test_enquiry'].includes(e[1]));
test('201 records ID and page without personal details; original response remains consumable',async()=>{
 const x=setup();const r=await x.window.fetch(new URL('https://www.neksoftconsultancy.com/api/contact'),{method:'POST',body:'{}'});await settle();
 assert.equal((await r.json()).id,'opaque-enquiry-id');const events=leadEvents(x.window);assert.equal(events.length,1);assert.equal(events[0][1],'generate_lead');assert.equal(events[0][2].lead_status,'unverified');assert.equal(events[0][2].form_name,'contact');assert.equal(events[0][2].enquiry_id,'opaque-enquiry-id');assert.equal(x.calls[0][1].headers.get('X-Neksoft-Analytics-Consent'),'granted');
});
test('denied or unset consent sends no lead event but preserves enquiry',async()=>{
 for(const choice of ['denied',null]){const x=setup(choice);const r=await x.window.fetch('/api/contact',{method:'POST'});await settle();assert.equal(r.status,201);assert.equal(leadEvents(x.window).length,0);}
});
test('explicit internal QA never generates a lead event',async()=>{
 const x=setup('granted','test');await x.window.fetch(new Request('https://www.neksoftconsultancy.com/api/contact',{method:'POST'}));await settle();assert.equal(leadEvents(x.window)[0][1],'test_enquiry');
});
test('duplicates and rejected forms do not generate leads',async()=>{
 for(const status of [200,400,429]){const x=setup('granted','unverified',status);await x.window.fetch('/api/contact',{method:'POST'});await settle();assert.equal(leadEvents(x.window).length,0);}
});
test('review flags remain unqualified and do not block form saving',async()=>{
 const x=setup('granted','review_required');assert.equal((await x.window.fetch('/api/contact',{method:'POST'})).status,201);await settle();assert.equal(leadEvents(x.window)[0][2].lead_status,'review_required');
});
