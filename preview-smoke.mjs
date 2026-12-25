import {spawn} from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3137","-H","127.0.0.1"],{stdio:"inherit"});
const base="http://127.0.0.1:3137";
let browser;
try {
 for(let i=0;i<30;i++){
   await new Promise(r=>setTimeout(r,350));
   if(await fetch(base).then(r=>r.ok).catch(()=>false)) break;
 }
 for(const [path,status] of [["/admin",307],["/api/export",403],["/api/admin/announcements",403],["/api/admin/secretariat/status",403],["/api/waitlist",400],["/api/secretariat/apply",400],["/api/waitlist/unsubscribe?token=invalid",400]]) {
    const post=path.includes("/api/admin/")||path.endsWith("apply")||path.endsWith("waitlist");
    const r=await fetch(base+path,{redirect:"manual",...(post?{headers:{"Content-Type":"application/json"},method:"POST",body:"{}"}:{})});
    console.log("SMOKE",path,r.status);assert.equal(r.status,status); if(path==="/admin") assert(r.headers.get("location").endsWith("/login"));
 }
 for(const path of ["/api/waitlist","/api/secretariat/apply"]) {
  const res=await fetch(base+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fields:{},website:"spam"})});
  assert.equal(res.status,200);
 }
 for(const path of fs.readdirSync(".next/static",{recursive:true}).filter(s=>s.endsWith(".js"))) {
   const code=fs.readFileSync(".next/static/"+path,"utf8");
   assert(!/GMAIL_APP_PASSWORD|SECRETARIAT_WHATSAPP_URL|EMAIL_UNSUBSCRIBE_SECRET|SUPABASE_SERVICE_ROLE_KEY|TNTS_MAIL_KEY/.test(code));
 }
 console.log("SMOKE private variable scan passed");
 const chrome=(await import("@sparticuz/chromium")).default;
 const {chromium}=await import("playwright-core");
 browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath(),headless:true});
 
   const page=await browser.newPage();
 const errs=[];
 page.on("pageerror",e=>{errs.push(e.name);console.log("browser error", e.message.slice(0,700),e.stack?.slice(0,750));});
 for(const width of [390,320,1440]){
   await page.setViewportSize({width,height:900});
   await page.emulateMedia({reducedMotion:width===1440?"no-preference":"reduce"});
   page.setDefaultTimeout(25000);

   await page.goto(base,{waitUntil:"domcontentloaded"});
   console.log("SMOKE loaded DOM",width); await page.waitForFunction(()=>document.querySelector('.delhiTime time')?.textContent.match(/\d/));
   if(width===1440 && await page.locator(".skipIntro").isVisible()) await page.locator(".skipIntro").click();
   assert.equal(await page.locator(".playingCard").count(),16);
   assert(await page.locator("#committees").innerText().then(t=>t.toUpperCase().includes("CHAPTER I ARCHIVE")));
   for(const theme of ["dark","light"]){
     if(theme==="light") await page.locator(".theme:visible").first().click();
     const sizes=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.dataset.theme||"dark"]);
     console.log("SMOKE viewport",width,theme,sizes,errs);
     assert.equal(sizes[1],theme);assert(sizes[0]<=width+2);
     await page.locator('#committees .viewAll').scrollIntoViewIfNeeded();await page.waitForTimeout(700);await page.locator('#committees .viewAll').click();
     await page.locator(".agendaDialog[open]").waitFor();
     assert((await page.locator(".agendaDialog").innerText()).includes("CHAPTER I // 2026 AGENDA"));
     await page.locator('button[aria-label="Close agenda"]').click();
     await page.locator(".agendaDialog").waitFor({state:"hidden"});
   }
   await page.goto(base+"/secretariat-apply",{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.querySelector('.delhiTime time')?.textContent.match(/\d/)); assert.equal(await page.locator("input.intakeTrap").count(),1);

   await page.evaluate(()=>{localStorage.clear();sessionStorage.clear()});
 }
 assert.equal(errs.length,0); console.log("SMOKE browser checks passed");
} finally {await browser?.close();server.kill();}
