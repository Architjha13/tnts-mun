import assert from "node:assert/strict";
const url="https://tnts-mun.vercel.app";
const requests=[
 ["/",200,["CHAPTER I ARCHIVE // 2026","CHAPTER II // COMING SOON","SECRETARIAT APPLICATIONS CLOSED","playingCard"],['href="/hq"']],
 ["/register",200,["THE FLOOR","SOON.","/#waitlist","DOSSIER 03"],["chapterForm","sealPreview"]],
 ["/secretariat-apply",200,["APPLICATIONS","SEALED.","DOSSIER 02"],["sealPreview",'class="dossier"']],
 ["/register?preview=1",200,["THE FLOOR"],["chapterForm","sealPreview"]],
 ["/secretariat-apply?preview=1",200,["SEALED."],["sealPreview",'class="dossier"']],
 ["/api/health",200,['"ok"']],
 ["/hq",307],["/admin?tab=hq",307],
 ["/login?next=/hq",200],["/check-ui",404],
 ...["register","secretariat/apply","admin/tasks","admin/notices","admin/roster","hq/tasks","admin/settings"].map(path=>["/api/"+path,403,[],[],true])
];
for(let attempt=0;attempt<30;attempt++) {
 const r=await fetch(url+"/register",{redirect:"manual"});
 if((await r.text()).includes("THE FLOOR"))break;
 await new Promise(r=>setTimeout(r,5000));
}
let failed=0;
for(const [path,expected,include=[],exclude=[],post] of requests) {
 const r=await fetch(url+path,{redirect:"manual",...(post?{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}:{})});
 const page=(await r.text()).replaceAll("<!-- -->","");
 const dest=decodeURIComponent(r.headers.get("location")||"");
 const ok=r.status===expected && include.every(v=>page.includes(v)) && !exclude.some(v=>page.includes(v)) && (path!=="/hq"||dest.endsWith("/login?next=/hq")) && (path!=="/admin?tab=hq"||dest.endsWith("/login"));
 if(!ok)failed++;
 console.log("TNTS",path,r.status,ok?"PASS":"FAIL",include.filter(v=>!page.includes(v)),exclude.filter(v=>page.includes(v)),dest.slice(-45));
}
assert.equal(failed,0);