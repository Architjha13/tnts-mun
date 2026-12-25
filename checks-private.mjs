import fs from "node:fs";
for(const path of fs.readdirSync(".next/static",{recursive:true}).filter(s=>s.endsWith(".js"))) {
  const code=fs.readFileSync(".next/static/"+path,"utf8");
  if(code.includes("SECRETARIAT_WHATSAPP_URL")) throw Error("Private key reference in browser bundle");
}
console.log("Client bundle isolation checked");
