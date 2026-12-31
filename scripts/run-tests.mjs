#!/usr/bin/env node
// Runs every test file named *.test.cjs / *.test.mjs / *.test.js under the
// test folders below, one after another, and fails if any of them fails.
// A new test is picked up automatically: just name it *.test.cjs.
//
//   node scripts/run-tests.mjs            run everything
//   node scripts/run-tests.mjs clock      run only files whose path contains "clock"
import {readdirSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {join,relative,dirname} from "node:path";
import {fileURLToPath} from "node:url";

const root=join(dirname(fileURLToPath(import.meta.url)),"..");
const TEST_DIRS=["tests","students/tests"];
const TEST_FILE=/\.test\.(c|m)?js$/;

function findTests(dir){
  const out=[];
  for(const entry of readdirSync(join(root,dir),{withFileTypes:true})){
    const path=join(dir,entry.name);
    if(entry.isDirectory()&&entry.name!=="helpers"&&entry.name!=="node_modules")out.push(...findTests(path));
    else if(entry.isFile()&&TEST_FILE.test(entry.name))out.push(path);
  }
  return out;
}

const filter=process.argv[2]||"";
const files=TEST_DIRS.flatMap(findTests).sort().filter(file=>file.includes(filter));
if(!files.length){console.error(`No test files found${filter?` matching "${filter}"`:""}.`);process.exit(1)}

const failed=[];
for(const file of files){
  const result=spawnSync(process.execPath,[file],{cwd:root,encoding:"utf8"});
  const output=(result.stdout+result.stderr).trim();
  if(result.status===0){
    console.log(`✓ ${file}${output?`\n  ${output.split("\n").join("\n  ")}`:""}`);
  }else{
    failed.push(file);
    console.log(`✗ ${file}\n${output}`);
  }
}
console.log(`\n${files.length-failed.length}/${files.length} test files passed.`);
if(failed.length){
  console.log("Failed:\n"+failed.map(file=>"  "+relative(root,join(root,file))).join("\n"));
  process.exit(1);
}
