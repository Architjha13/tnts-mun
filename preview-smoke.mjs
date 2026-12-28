import {spawn} from "node:child_process";import assert from "node:assert/strict";
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3137","-H","127.0.0.1"],{stdio:"inherit"});
const base="http://127.0.0.1:3137";let browser;
try{await new Promise(r=>setTimeout(r,1200));const chrome=(await import("@sparticuz/chromium")).default; const {chromium}=await import("playwright-core");
browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath(),headless:true});
const page=await browser.newPage(); const errs=[];page.on('pageerror',e=>{errs.push(e.name);console.log(e.message.slice(0,250))});
page.setDefaultTimeout(40000);
const loc=s=>page.locator(s), click=s=>loc(s).click(),count=async(s,n)=>assert.equal(await loc(s).count(),n,s);
for(const width of [390,1440]){
 const fit=async()=>{const w=await page.evaluate(()=>document.documentElement.scrollWidth);console.log("layout",width,w);assert(w<=width+2)};
 await page.setViewportSize({width,height:900});await page.emulateMedia({reducedMotion:width===1440?"no-preference":"reduce"});await page.goto(base,{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.querySelector('.delhiTime time')?.textContent.match(/\d/)); if(width===1440) await loc(".titleCurtain").waitFor({state:"hidden"});
 await count(".playingCard",16);await fit();
 await loc(".theme:visible").first().click();assert.equal(await page.getAttribute('html','data-theme'),'light');
 await page.goto(base+"/register",{waitUntil:'domcontentloaded'});await count(".launchWall",1);await fit();
 await page.goto(base+"/check-ui",{waitUntil:'domcontentloaded'});await page.waitForTimeout(750);await fit();
 await count(".lever",4);await loc(".theme:visible").first().click();assert.equal(await page.getAttribute('html','data-theme'),'dark');await loc(".lever").first().click();await count("dialog[open]",1);await click("dialog[open] button:has-text('Cancel')");
 await click("button:has-text('Add competition')");await loc('dialog[open] input[name=name]').fill("Draft");await click("dialog[open] button:has-text('Close')");
 await click("button:has-text('Add competition')");assert.equal(await loc('dialog[open] input[name=name]').inputValue(),"");await page.keyboard.press("Escape");
 await count("[name=p2],[name=p3]",2);
 const form=loc(".chapterForm select");await form.first().selectOption("bp_debate");await count("[name=p2]",0);await count("[name='0_email']",1);
 await form.first().selectOption("moot_court");await form.nth(2).selectOption("3");await count("[name='1_email']",1);await fit();
 await form.first().selectOption("mun");
 await page.route("**/api/register?preview=1",route=>route.fulfill({json:{code:"TNTS-DEL-PREVIEW"}}));
 for(const [k,v] of Object.entries({full_name:"Test Only",email:"test@example.org",phone_whatsapp:"919000000000",city:"Delhi",institution:"School",experience:"No experience"})) await loc(".chapterForm [name="+k+"]").fill(v);
 await click(".chapterForm button");await loc("text=TNTS-DEL-PREVIEW").waitFor();
 await click(".launchPills button:has-text('BP DEBATE')");await count(".eventPrint",1);
 await click("button:has-text('VIEW CHAPTER I ARCHIVE')");await count(".playingCard",16);await click("button:has-text('BACK TO CHAPTER II')");await count(".eventPrint",1);
 console.log("UI passed",width);
 await page.evaluate(()=>{localStorage.clear();sessionStorage.clear()});
}
assert.equal(errs.length,0);
}finally{await browser?.close();server.kill();}