import assert from "node:assert/strict";
const site="https://tnts-mun.vercel.app";
for (const [path,status] of [["/",200],["/api/health",200],["/secretariat-apply",200],["/images/secretariat/urshita.jpeg",200],["/admin",307],["/api/export",403]]) {
  const r=await fetch(site+path,{redirect:"manual",signal:AbortSignal.timeout(15000)});
  console.log("LIVE",path,r.status);
  assert.equal(r.status,status);
  if(path==="/"){
    const html=await r.text();
    assert(html.includes("CHAPTER I ARCHIVE // 2026"));
    assert(html.includes("Multi-format youth summit"));
    for(const header of ["strict-transport-security","permissions-policy","x-content-type-options","x-frame-options","referrer-policy","content-security-policy"]) {
       assert(r.headers.get(header));console.log("LIVE",header,"present");
    }
  }
  if(path==="/api/health")assert.equal((await r.json()).status,"ok");
  if(path==="/admin")assert.equal(new URL(r.headers.get("location"),site).pathname,"/login");
}
console.log("LIVE production verification passed");
