import assert from 'node:assert/strict';
const url="https://tnts-mun.vercel.app";
const requests=[
 ["/",200,["CHAPTER I ARCHIVE // 2026","CHAPTER II // COMING SOON","SECRETARIAT APPLICATIONS OPEN","playingCard"],["eventPrint","ADMIN PREVIEW"]],
 ["/?preview=1",200,["CHAPTER I ARCHIVE // 2026"],["ADMIN PREVIEW","eventPrint"]],
 ["/register",200,["Chapter II Registrations","Opening Soon","/#waitlist"],["chapterForm"]],
 ["/register?preview=1",200,["Chapter II Registrations","Opening Soon"],["chapterForm","ADMIN PREVIEW"]],
 ["/secretariat-apply",200,['class="dossier"'],["launchWall"]],
 ["/api/health",200,['"ok"']],
 ["/admin",307],
 ["/api/admin/delegates/export",403],
 ...["register","register?preview=1","secretariat/apply?preview=1","admin/settings","admin/competitions","admin/delegates"].map(path=>["/api/"+path,403,[],[],true])
];
for(let attempt=0;attempt<26;attempt++){
 const r=await fetch(url+"/register",{redirect:"manual"});
 if((await r.text()).includes("Chapter II Registrations")) break;
 await new Promise(r=>setTimeout(r,5000));
}
let failed=0;
for(const [path,expected,include=[],exclude=[],post] of requests) {
 const r=await fetch(url+path,{redirect:"manual",...(post?{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}:{})});
 const page=(await r.text()).replaceAll("<!-- -->","");
 const ok=r.status===expected && include.every(v=>page.includes(v)) && !exclude.some(v=>page.includes(v)) && (path!=="/admin"||r.headers.get("location")?.endsWith("/login"));
 if(!ok)failed++;
 console.log("TNTS",path,r.status,ok?"PASS":"FAIL",include.filter(v=>!page.includes(v)),exclude.filter(v=>page.includes(v)));
}
assert.equal(failed,0);
