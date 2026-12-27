// تقرير الحضور PDF: بنرسم الصفحات بخطوط الموقع، وبعدين نحطها في ملف PDF حقيقي A4.
{
const W=1240,H=1754,M=84,{esc}=UI;
const css=k=>{const t=MW_THEMES.find(x=>x.id===D.s.settings.theme)||MW_THEMES[0];return t.L[k]};
const imgs={};
const load=(key,src)=>imgs[key]||(imgs[key]=new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=src}));
const bust=f=>f.photo?load("p"+f.photo.length+f.photo.slice(-40),f.photo):load(JSON.stringify(f),"data:image/svg+xml,"+encodeURIComponent(Faces.svg(f).replace("<svg ",'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" ')));
const rr=(c,x,y,w,h,r)=>{c.beginPath();c.roundRect(x,y,w,h,r)};
async function faceAt(c,f,x,y,s){const im=await bust(f);c.save();rr(c,x,y,s,s,s*.28);c.fillStyle=Faces.color(f)[0];c.fill();c.clip();if(im)f.photo?c.drawImage(im,x,y,s,s):c.drawImage(im,x-s*.02,y+s*.02,s*1.04,s*1.04);c.restore()}
function page(){const v=document.createElement("canvas");v.width=W;v.height=H;const c=v.getContext("2d");c.fillStyle="#fff";c.fillRect(0,0,W,H);c.direction="rtl";c.textAlign="right";c.textBaseline="alphabetic";return {v,c}}
const T=(c,s,x,y,font,col,al)=>{c.font=font;c.fillStyle=col;c.textAlign=al||"right";c.fillText(s,x,y)};
const P=(w,s)=>`${w} ${s}px Plex`,R=s=>`700 ${s}px Reem`;
function wrap(c,s,font,w){c.font=font;const out=[];let l="";for(const x of s.split(/\s+/)){const n=l?l+" "+x:x;if(c.measureText(n).width>w&&l){out.push(l);l=x}else l=n}if(l)out.push(l);return out}
// o: {title, sub, who(face أو null), rows:[{s,x:[{o,k}]}], M:{held,minutes,miss}, notes:[]}
UI.reportPages=async o=>{
  await Promise.all(["700 40px Reem","700 20px Plex","600 20px Plex","500 20px Plex"].map(f=>document.fonts.load(f,"حضور 12")));
  const ink=css("ink"),deep=css("ink2"),gold="#E7C984",g2="#8a5f14",mut="#5a616b",pages=[];let c,y;
  const next=()=>{const p=page();pages.push(p);c=p.c;y=M+20;if(pages.length>1){T(c,o.title,W-M,y,R(30),deep);c.fillStyle="#d9dce1";c.fillRect(M,y+22,W-2*M,2);y+=74}};
  const need=h=>{if(y+h>H-120)next()};
  next();
  // الغلاف: شريط لون، والاسم، والوش لو التقرير لطالب واحد
  const hh=o.faces.length?470:380;c.fillStyle=o.faces.length===1?Faces.color(o.faces[0])[0]:deep;c.fillRect(0,0,W,hh);
  c.save();c.beginPath();c.rect(0,0,W,hh);c.clip();c.globalAlpha=.45;c.fillStyle=o.faces.length===1?Faces.color(o.faces[0])[1]:ink;c.beginPath();c.arc(230,hh+110,400,0,7);c.fill();c.globalAlpha=1;
  const fs=o.faces.slice(0,5),z=fs.length===1?400:210,step=fs.length>3?120:150;for(let i=fs.length-1;i>=0;i--){const im=await bust(fs[i]);if(im)c.drawImage(im,fs.length===1?50:10+i*step,hh-z*.98,z,z)}c.restore();
  T(c,"مواعيدي",W-M,96,R(38),"#fff");T(c,"تقرير الحضور",W-M,190,P(600,30),gold);
  let ts=74;c.font=R(ts);while(c.measureText(o.title).width>W-2*M-(fs.length===1?340:fs.length?120:0)&&ts>40)c.font=R(--ts);T(c,o.title,W-M,276,R(ts),"#fff");T(c,o.sub,W-M,330,P(500,28),"#fff");
  y=hh+86;
  const st=[[String(o.M.held),"حصة اتدرست"],[o.M.hours,"تدريس"],[String(o.absent),"غياب"],[String(o.M.miss),"ماحصلتش"]];
  st.forEach(([a,b],i)=>{const x=W-M-i*((W-2*M)/4);T(c,a,x,y+10,P(700,a.length>9?34:56),deep);T(c,b,x,y+52,P(600,24),mut)});y+=118;
  // مفتاح الألوان
  const keyIt=[["حضر",ink,"#fff"],["غاب","#ffdad6","#ba1a1a"],["بعذر",gold,"#1e242c"],["ماحصلتش","#eceef1","#7b828c"],["لسه متسجلتش","#fff",""]];let kx=W-M;for(const[t,b]of keyIt){rr(c,kx-26,y-20,26,26,8);c.fillStyle=b;c.fill();if(b==="#fff"){c.strokeStyle="#b7862f";c.lineWidth=3;c.stroke()}c.font=P(600,22);T(c,t,kx-38,y,P(600,22),mut);kx-=70+c.measureText(t).width}y+=44;
  for(const r of o.rows){
    const per=17,lines=Math.ceil(r.x.length/per),h=100+lines*58+22;need(h);
    if(y>M+100){c.fillStyle="#e3e6ea";c.fillRect(M,y-8,W-2*M,2)}
    await faceAt(c,r.s.face,W-M-76,y+14,76);T(c,r.s.name,W-M-98,y+48,P(700,30),"#1b1b1d");T(c,[r.s.country,r.s.level].filter(Boolean).join(" · "),W-M-98,y+82,P(500,21),mut);
    const ok=r.x.filter(i=>i.k==="p").length;T(c,`${ok} من ${r.x.length}`,M,y+56,P(700,34),deep,"left");
    r.x.forEach((i,n)=>{const x=W-M-54-(n%per)*62,yy=y+108+Math.floor(n/per)*58,k=i.k,bg=k==="p"?Faces.color(r.s.face)[0]:k==="a"?"#ffdad6":k==="e"?gold:k?"#eceef1":"#fff",fg=k==="p"?"#fff":k==="a"?"#ba1a1a":k==="e"?"#1e242c":"#7b828c";
      rr(c,x,yy,54,48,14);c.fillStyle=bg;c.fill();if(!k){c.strokeStyle="#b7862f";c.lineWidth=3;c.stroke()}T(c,i.t,x+27,yy+33,P(700,22),fg,"center")});
    y+=h;
  }
  if(!o.rows.length){T(c,"مفيش حصص في الفترة دي.",W-M,y+40,P(600,28),mut);y+=80}
  if(o.notes.length){need(180);y+=30;T(c,"وقفتوا فين؟",W-M,y+20,P(700,36),deep);y+=64;
    for(const n of o.notes){const ls=wrap(c,n.text,P(500,25),W-2*M-330);need(ls.length*38+36);T(c,n.date,W-M,y+22,P(700,24),"#1b1b1d");T(c,n.who,W-M,y+54,P(500,21),mut);ls.forEach((l,i)=>T(c,l,W-M-330,y+22+i*38,P(500,25),"#1b1b1d"));y+=Math.max(72,ls.length*38+20)+12;c.fillStyle="#eceef1";c.fillRect(M,y-14,W-2*M,2);y+=14}}
  pages.forEach((p,i)=>{T(p.c,`${D.s.settings.name} · طلع يوم ${D.dateLabel(D.today(),1)}`,W-M,H-56,P(500,21),mut);T(p.c,`${i+1} من ${pages.length}`,M,H-56,P(600,21),mut,"left")});
  return pages.map(p=>p.v);
};
// ملف PDF: كل صفحة صورة JPEG بعرض الورقة
UI.toPdf=canv=>{
  const enc=new TextEncoder(),parts=[],off=[];let n=0;const put=x=>{const b=typeof x==="string"?enc.encode(x):x;parts.push(b);n+=b.length},obj=(i,s)=>{off[i]=n;put(`${i} 0 obj\n${s}\nendobj\n`)};
  put("%PDF-1.4\n");const N=canv.length;obj(1,"<</Type/Catalog/Pages 2 0 R/Lang(ar)>>");obj(2,`<</Type/Pages/Count ${N}/Kids[${canv.map((_,i)=>`${3+i*3} 0 R`).join(" ")}]>>`);
  canv.forEach((v,i)=>{const a=3+i*3,bin=atob(v.toDataURL("image/jpeg",.9).split(",")[1]),u=Uint8Array.from(bin,c=>c.charCodeAt(0)),s="q 595.28 0 0 841.89 0 0 cm /I Do Q";
    obj(a,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${a+2} 0 R>>>>/Contents ${a+1} 0 R>>`);obj(a+1,`<</Length ${s.length}>>\nstream\n${s}\nendstream`);
    off[a+2]=n;put(`${a+2} 0 obj\n<</Type/XObject/Subtype/Image/Width ${v.width}/Height ${v.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${u.length}>>\nstream\n`);put(u);put("\nendstream\nendobj\n")});
  const x=n,c=3+N*3;put(`xref\n0 ${c}\n0000000000 65535 f \n${Array.from({length:c-1},(_,i)=>String(off[i+1]).padStart(10,"0")+" 00000 n \n").join("")}trailer\n<</Size ${c}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts,{type:"application/pdf"});
};
}
