import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createBackend} from '../app.mjs';
import {productRoutes} from '../products.mjs';

test('product routes are crawlable, share the header, preserve product limitations and enter the sitemap once',async()=>{
 const directory=await mkdtemp(path.join(tmpdir(),'neksoft-products-'));
 const backend=await createBackend({dataDirectory:directory,origin:'http://127.0.0.1',serveFrontend:true});
 await new Promise(r=>backend.server.listen(0,'127.0.0.1',r));
 const origin=`http://127.0.0.1:${backend.server.address().port}`;
 try{
  const sitemap=await (await fetch(origin+'/sitemap.xml')).text();
  for(const route of productRoutes){
   const response=await fetch(origin+route);assert.equal(response.status,200);
   const html=await response.text();
   assert.equal((html.match(/<h1>/g)||[]).length,1);
   assert.ok(html.includes(`rel="canonical" href="http://127.0.0.1${route}"`));
   assert.ok(html.includes('site-header'));assert.ok(html.includes('index-seo-20261211.js'));
   assert.equal(sitemap.split(`<loc>http://127.0.0.1${route}</loc>`).length-1,1);
   if(route!=='/products'){
    const product=route.endsWith('classmentor360')?'ClassMentor360':'Fisheries360';
    assert.ok(html.includes(`href="/contact?service=${product}"`));
    const graph=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
    const software=graph.find(x=>x['@type']==='SoftwareApplication');
    assert.equal(software.name,product);assert.ok(!software.offers&&!software.aggregateRating);
   }
   if(route.endsWith('fisheries360'))assert.ok(html.includes('not a live sensor installation'));
  }
  assert.equal((await fetch(origin+'/products/missing')).status,404);
  const trailing=await fetch(origin+'/products/fisheries360/',{redirect:'manual'});assert.equal(trailing.status,301);
  assert.equal(trailing.headers.get('location'),'/products/fisheries360');
 }finally{await backend.close();await rm(directory,{recursive:true,force:true});}
});
