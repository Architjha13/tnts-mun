import { ESLint } from "eslint";
import ts from "typescript-eslint";
const eslint = new ESLint({overrideConfigFile:true,overrideConfig:[...ts.configs.recommended,{files:["**/*.ts","**/*.tsx"],rules:{"no-control-regex":"off","@typescript-eslint/no-unused-vars":["error",{argsIgnorePattern:"^_"}]}}]});
const results=await eslint.lintFiles(JSON.parse(process.argv[2]));
console.log("Lint checked",results.length,"files");
console.log((await eslint.loadFormatter("stylish")).format(results));if(results.some(r=>r.errorCount>0))process.exitCode=1;