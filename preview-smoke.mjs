import {spawn} from "node:child_process";import assert from "node:assert/strict";
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3137","-H","127.0.0.1"],{stdio:"inherit",env:{...process.env,HQ_FIXTURE:"1"}});
const base="http://127.0.0.1:3137";let browser;
try{await new Promise(r=>setTimeout(r,1300));const chrome=(await import("@sparticuz/chromium")).default;const {chromium}=await import("playwright-core");
browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath(),headless:true});
const page=await browser.newPage({reducedMotion:"reduce"});const errs=[];page.on('pageerror',e=>{errs.push(e.name);console.log(e.message.slice(0,230))});
page.setDefaultTimeout(22000);
const loc=s=>page.locator(s),click=s=>loc(s).click(),count=async(s,n)=>assert.equal(await loc(s).count(),n,s);
await page.route('**/api/**',r=>r.fulfill({json:{ok:true,code:"TNTS-DEL-PREVIEW"}}));
for(const width of [390,1440]){
 const fit=async()=>{const w=await page.evaluate(()=>document.documentElement.scrollWidth);console.log("layout",width,w);assert(w<=width+2)};
 await page.setViewportSize({width,height:900});
 for(const route of ["/register","/secretariat-apply"]){
   await page.goto(base+route,{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.querySelector('.delhiTime time')?.textContent.match(/\d/));
   await count(".sealed",1);await count(".sealPreview",0);await count(".sealed li",5);await fit();
   const over=await loc('.sealBody h1').evaluate(el=>el.scrollWidth-el.clientWidth);console.log("headline excess",over);assert(over<4);
   await loc(".theme:visible").first().click();await fit();
 }
 await page.goto(base+"/check-ui",{waitUntil:"domcontentloaded"});await page.waitForTimeout(900);await fit();
 await count(".lever",4);await loc(".lever").first().click();await count("dialog[open]",1);await click("dialog[open] button:has-text('Cancel')");
 await click("button:has-text('Add Member Manually')");await count("dialog[open]",1);await click("dialog[open] button:has-text('Cancel')");
 await click("button:has-text('Entire Department')");await count('.deskCard input[name=notify]:checked',1);
 await click("button:has-text('HQ Notice')");await count('input[name=pinned]',1);
 await click("summary:has-text('Update task')");await loc("[name=link]").fill("https://example.org/review");await click("button:has-text('Submit for Review')");await loc(".deskCard [role=status]").waitFor();
 await count(".formatKeys button",5);await click(".formatKeys button:has-text('BP Debate')");await count("[name='0_email']",1);
 await click(".formatKeys button:has-text('Moot Court')");await loc(".chapterForm select").nth(1).selectOption("3");await count("[name='1_email']",1);await fit();
 await click(".formatKeys button:has-text('MUN')");
 for(const [k,v] of Object.entries({full_name:"Test Only",email:"test@example.org",phone_whatsapp:"919000000000",city:"Delhi",institution:"School",experience:"No experience"})) await loc(".chapterForm [name="+k+"]").fill(v);
 await click(".chapterForm .btn");await loc("text=TNTS-DEL-PREVIEW").waitFor();
 await click(".launchPills button:has-text('BP DEBATE')");await count(".eventPrint",1);
 await click(".archiveKey");await count(".playingCard",16);await click(".archiveKey");await count(".eventPrint",1);
 console.log("UI passed",width);
}
assert.equal(errs.length,0);
}finally{await browser?.close();server.kill();}