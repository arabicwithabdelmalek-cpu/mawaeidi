"use strict";
// Gives tests the main application source regardless of how it is laid out:
// - web (main): the ordered parts in app/*.js, joined in load order;
// - older layout / android-app branch: a single app-main.js.
// The same test file can therefore stay byte-identical on both branches.
const fs=require("node:fs"),path=require("node:path");

const ROOT=path.join(__dirname,"..","..");

function appParts(root=ROOT){
  const dir=path.join(root,"app");
  if(!fs.existsSync(dir))return [];
  return fs.readdirSync(dir).filter(name=>/^\d+-.+\.js$/.test(name)).sort().map(name=>"app/"+name);
}

function appSource(root=ROOT){
  const single=path.join(root,"app-main.js");
  if(fs.existsSync(single))return fs.readFileSync(single,"utf8");
  const parts=appParts(root);
  if(!parts.length)throw new Error("Neither app-main.js nor app/*.js was found in "+root);
  return parts.map(name=>fs.readFileSync(path.join(root,name),"utf8")).join("\n");
}

// index.html followed by the local stylesheets it links from styles/, so checks
// written against the formerly inline <style> blocks keep working in either layout.
function pageSource(root=ROOT){
  const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
  const sheets=[...html.matchAll(/href="\.\/(styles\/[^"?]+\.css)(?:\?[^"]*)?"/g)].map(match=>match[1]);
  return [html,...sheets.map(name=>fs.readFileSync(path.join(root,name),"utf8"))].join("\n");
}

// Position of the first main-application <script> in index.html (or -1).
function appScriptIndex(html){
  const single=html.indexOf("app-main.js?v=");
  if(single>=0)return single;
  return html.indexOf("./app/01-");
}

// Matches the service-worker / script URL of the main application in either layout.
const APP_ASSET_PATTERN=/(?:app-main\.js|app\/\d+-[a-z-]+\.js)\?v=\d+/;

module.exports={ROOT,appParts,appSource,pageSource,appScriptIndex,APP_ASSET_PATTERN};
