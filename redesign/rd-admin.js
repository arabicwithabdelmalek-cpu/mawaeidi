/* مواعيدي — لوحة الإدارة بألوان وخطوط الشكل الجديد، على الأجهزة اللي شغّالة بالشكل الجديد بس. */
(function(){
"use strict";
let on=false;try{on=localStorage.getItem("mawaeidi.rd.device")==="1"}catch{}
if(!on)return;
const list=window.MAWAEIDI_THEMES||[];
let p={};try{p=JSON.parse(localStorage.getItem("mawaeidi.theme")||"{}")||{}}catch{}
const t=list.find(x=>x.id===p.id)||list.find(x=>x.id==="slate")||list[0];
if(!t)return;
const dark=p.mode==="dark"||(p.mode==="auto"&&window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches);
const v=dark?t.D:t.L;
const style=document.createElement("style");
style.textContent="html.rd-admin{"+Object.entries(v).map(([k,x])=>"--rd-"+k+":"+x).join(";")+"}";
document.head.append(style);
const font=document.createElement("link");font.rel="stylesheet";font.href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Reem+Kufi:wght@500;600;700&display=swap";document.head.append(font);
document.documentElement.classList.add("rd-admin");if(dark)document.documentElement.classList.add("rd-admin-dark");
const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute("content",v.paper);
})();
