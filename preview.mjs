import {spawn} from "node:child_process";
import assert from "node:assert/strict";
import chrome from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3137","-H","127.0.0.1"],{stdio:"inherit",env:{...process.env,SUPABASE_SERVICE_ROLE_KEY:"fixture"}});
let browser;
try{
 browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath(),headless:true});
 const page=await browser.newPage({reducedMotion:"reduce"});page.setDefaultTimeout(15000);
 await page.route("**/api/auth/**",route=>route.fulfill({json:{message:"Test only"}}));
 for(const width of [390,1440]){
  await page.setViewportSize({width,height:860});
  await page.goto("http://127.0.0.1:3137/forgot-password",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector('.delhiTime time')?.textContent.match(/\d/));
  await page.locator(".theme:visible").first().click();
  await page.fill(".resetCard input[type=email]","test@example.invalid");
  await page.click(".resetCard .btn");
  await page.fill("[name=otp]","123456");
  assert(await page.locator("button:has-text('Resend Code')").isDisabled());
  await page.fill("[name=newPassword]","samplePassword!");
  await page.fill("[name=confirm]","differentSample!");
  await page.click(".resetCard .btn");
  await page.getByText("Passwords do not match.").waitFor();
  await page.fill("[name=confirm]","samplePassword!");
  await page.locator(".resetSecret button").first().click();
  assert.equal(await page.getAttribute("[name=newPassword]","type"),"text");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await page.click(".resetCard .btn");
  await page.waitForURL("**/login?notice=changed",{waitUntil:"domcontentloaded"});
  await page.getByText("Password updated. Sign in with your new password.").waitFor();
  console.log("Recovery browser PASS",width);
 }
}finally{await browser?.close();server.kill()}