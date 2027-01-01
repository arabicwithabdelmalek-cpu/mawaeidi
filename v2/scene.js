// خلفية الصفحات: منظر واحد على النيل ماشي مع وقت اليوم، وكل صفحة ليها معلم خاص بيها.
// مرسومة بألوان التطبيق نفسها، فبتتغير لوحدها مع لون الواجهة والوضع الداكن. من غير صور ولا فيديو.
(function(){
  const PLACE={students:"town",profile:"garden","student-profile":"garden","student-account":"garden","student-followups":"garden",
    "att-groups":"boats","att-group":"boats",packages:"harbor",reminders:"bridge",account:"pyramids","account-m":"pyramids",
    "account-security":"pyramids",trash:"reeds",backup:"lighthouse","att-report":"temple",report:"temple","att-export":"temple"};
  const place=PLACE[String(window.V2_SCREEN||"").replace(/^desk-/,"")];
  if(!place||!window.H||/[?&]sheet=1(&|$)/.test(location.search)||!document.documentElement?.classList)return;
  const root=document.documentElement;
  root.classList.add("has-scene");

  const palm=(x,y,s,flip=1)=>`<use href="#sc-palm" transform="translate(${x} ${y}) scale(${s*flip} ${s})"/>`;
  const boat=(x,y,s,cls="")=>`<g transform="translate(${x} ${y}) scale(${s})"><g class="sc-bob ${cls}"><path d="M-22-1h46l-8 7h-29Z" fill="currentColor"/><path d="M0 0-1-38" stroke="currentColor" stroke-width="1.5"/><path class="sc-sail" d="M-3-37q-3 16-19 32h20Z"/><path class="sc-sail" d="M1-33q13 10 18 28H2Z"/></g><path d="M-17 10h32m-26 4h19" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity=".35"/></g>`;
  const lamp=(x,y,w=5,h=8,i=0)=>`<rect class="sc-lamp" style="animation-delay:${-i*1.75}s" x="${x}" y="${y}" width="${w}" height="${h}" rx="${w/2}"/>`;
  function town(){
    const houses=[[470,44,34,1],[510,34,52,0],[540,50,40,2],[586,30,66,0],[612,56,44,2],[664,36,58,0],[696,48,36,1],[740,40,26,0]];
    let n=0;
    return houses.map(([x,w,h,top],k)=>{
      const y=152-h,back=k%2?' opacity=".82"':"";
      const roof=top===2?`<path d="M${x+6} ${y}a${w/2-6} ${w/2-8} 0 0 1 ${w-12} 0Z"/>`:top===1?`<path d="M${x} ${y}v-5h7v5h${(w-21)/2}v-5h7v5h${(w-21)/2}v-5h7v5Z"/>`:"";
      let win="";
      for(let yy=y+9;yy<138;yy+=17)for(let xx=x+8;xx<x+w-9;xx+=13)if(n++%4!==2)win+=lamp(xx,yy,5,8,n);
      return `<g${back}><rect x="${x}" y="${y}" width="${w}" height="${h}"/>${roof}</g>${win}`;
    }).join("")+`<path d="M598 86v-26l4-8 4 8v26Zm-3-14h14v3h-14Z"/>`+palm(458,153,.95)+palm(792,153,1.05,-1)+palm(806,153,.7);
  }
  const garden=()=>`<path opacity=".8" d="M560 152v-44h76v44h-9v-32q-14-16-29 0-14-16-29 0v32Z"/><path d="M552 108q46-34 92 0Zm43-20v-9h5v9Z"/>`+lamp(595,124,6,11)+
    `<path opacity=".72" d="M470 152q-4-22 14-24 4-18 20-10 18-6 20 12 14 4 10 22Zm190 0q0-18 16-18 4-20 24-14 16-6 20 12 16 2 14 20Z"/>`+palm(534,153,1.25)+palm(664,153,1.05,-1)+palm(744,153,.9);
  const bridge=()=>{
    let a="",l="";
    for(let x=440;x<860;x+=70){a+=`<path d="M${x} 158v-38h70v38h-9q0-26-26-26t-26 26Z"/>`;l+=`<path d="M${x+33} 114v-20h4v20Z"/><circle class="sc-lamp" style="animation-delay:${-x/40}s" cx="${x+35}" cy="91" r="4"/>`}
    return `<path d="M250 156Q330 116 380 113H920Q970 116 1050 156H920V122H380V156Z"/>${a}<path opacity=".8" d="M380 158v-38h60v38Zm480 0v-38h60v38Z"/>${l}`;
  };
  const pyramids=()=>`<g opacity=".74"><path d="M640 152 712 84l72 68Z"/><path class="sc-shade" d="M712 84l72 68h-44Z"/></g><path d="M470 152 574 50l104 102Z"/><path class="sc-shade" d="M574 50l104 102h-66Z"/><path opacity=".86" d="M748 152l40-38 40 38Z"/><path class="sc-shade" d="M788 114l40 38h-25Z"/>`+palm(458,154,.9)+palm(442,154,.65,-1);
  const reeds=()=>{
    const clump=(cx,n,tall)=>{let out="";for(let i=0;i<n;i++){const t=(i-(n-1)/2),x=cx+t*5,lean=t*6.5,h=tall-Math.abs(t)*7-(i%2)*8,hx=x+lean,hy=156-h;
      let tuft="";for(let k=-4;k<=4;k++)tuft+=`M${hx} ${hy}q${k*1.6} -7 ${k*3.1} ${-10+Math.abs(k)*2.1}`;
      out+=`<path d="M${x} 157Q${x+lean*.25} ${156-h*.6} ${hx} ${hy}" stroke-width="2"/><path d="${tuft}" stroke-width="1.5"/>`}
      return `<g class="sc-reed" style="transform-origin:${cx}px 157px;animation-delay:${-cx%7}s" fill="none" stroke="currentColor" stroke-linecap="round">${out}</g>`};
    return clump(540,7,78)+clump(628,5,54)+clump(700,7,68)+`<path opacity=".85" d="M480 159q46-13 92-7t96-2 116 9Z"/>`+palm(484,156,1)+palm(470,156,.7,-1);
  };
  const lighthouse=()=>`<path class="sc-beam" d="M622 66 430 40v46Z"/><path opacity=".82" d="M520 152q30-18 70-16h70q46 0 82 16Z"/><path d="M606 138l7-62h20l7 62Z"/><path d="M609 76v-4h28v4Zm4-6v-12h20v12Z"/><path d="M611 58q12-15 24 0Z"/><path class="sc-shade" d="M610 104h26l1 10h-28Z"/><rect class="sc-lamp" x="617" y="60" width="12" height="9" rx="2"/>`+boat(736,148,.8)+palm(534,150,.8);
  const temple=()=>{
    let c="";
    for(let x=506;x<740;x+=32)c+=`<path d="M${x} 152v-52q-5-4-5-9h22q0 5-5 9v52Z"/>`;
    return `<path d="M492 91V79h262v12Zm8-15V69h246v7Z"/>${c}<path opacity=".8" d="M484 156v-6h278v6Z"/>`+palm(470,154,1.1)+palm(782,154,1,-1)+palm(798,154,.7);
  };
  const art={town,garden,bridge,pyramids,reeds,lighthouse,temple,
    boats:()=>boat(566,148,1.35)+boat(664,146,1.05,"b")+boat(740,146,.75)+palm(470,153,1)+palm(486,153,.72,-1)+
      `<path class="sc-birds" d="M600 66q7-6 11 2 5-8 12-3m14 14q6-5 9 2 4-7 10-3m-66 12q5-4 8 1 3-6 9-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
    harbor:()=>`<path d="M470 144h150v5H470Zm16 5h5v16h-5Zm50 0h5v16h-5Zm50 0h5v16h-5Z"/>`+boat(652,149,1.2)+boat(724,147,1,"b")+boat(790,146,.8)+palm(478,145,1.1)+palm(500,145,.8,-1)};

  const svg=`<svg viewBox="0 0 1440 200" preserveAspectRatio="xMidYMax slice"><defs><path id="sc-palm" d="M-2 1q5-20 0-36Q5-21 2 1ZM-1-34q-7-12-17-3 7-2 16 5-15-5-17 6 12-7 17-6-11 2-9 14 3-9 10-14-6 8-1 13 0-7 2-13 9 5 9 12 5-10-8-13 10-2 17 4-2-11-17-6 6-6 12-7Q3-46-1-35q4-10-6-12 5 5 6 13Z"/></defs>
<g class="sc-sun"><circle class="sc-glow" cx="466" cy="58" r="44"/><circle cx="466" cy="58" r="20"/></g>
<g class="sc-moon"><path d="M464 34a21 21 0 1 0 24 28q-31 2-24-28Z"/>${[[330,30],[352,84],[420,70],[520,52],[540,22],[610,34],[690,18],[772,40],[846,24],[930,52],[250,46],[150,28],[1010,20]].map(([x,y],i)=>`<circle class="sc-star" style="animation-delay:${-i*.75}s" cx="${x}" cy="${y}" r="${1.3+i%3*.5}"/>`).join("")}</g>
<g class="sc-cloud a"><path d="M500 42q4-12 18-9 8-12 24-4 16-2 18 13Z"/></g><g class="sc-cloud b"><path d="M860 58q4-10 15-8 8-11 22-3 13-1 15 11Z"/></g><g class="sc-cloud a"><path d="M180 50q5-13 20-9 9-12 26-4 17-2 20 13Z"/></g>
<path class="sc-far" d="M0 122Q60 104 130 118T300 106 470 120 640 104 820 116 1000 100 1170 118 1330 102 1440 112V152H0Z"/>
<path class="sc-near" d="M0 138Q90 122 190 136T390 132 600 142 800 130 990 140 1180 128 1440 136V154H0Z"/>
<rect class="sc-water" y="150" width="1440" height="50"/>
<path class="sc-ripple" d="M60 164h40m90 8h60m70-10h32m70 14h54m80-12h30m60 10h70m90-14h40m50 12h64m70-8h34m60 10h50m90-14h44m50 12h60"/>
<g class="sc-place" data-place="${place}">${art[place]()}</g>
<g class="sc-sailor">${boat(0,164,.8)}</g></svg>`;

  const scene=document.createElement("div");
  scene.className="scene";scene.setAttribute("aria-hidden","true");scene.innerHTML=svg;
  function light(){
    const d=new Date(),h=d.getHours()+d.getMinutes()/60;
    scene.dataset.sky=h<5||h>=19?"night":h<7.5?"dawn":h<16?"day":"dusk";
  }
  light();setInterval(light,300000);
  // المركب والسحاب ماشيين بساعة واحدة، فلما الصفحة تتغير بيكملوا من نفس المكان
  scene.style.setProperty("--clock",-(Math.floor(Date.now()/250)%400000)/4+"s");
  (document.body||root).append(scene);
  // الصفحة بتطلع فوق المنظر، والمنظر بيهدى معاها
  let queued=false,source=null;
  document.addEventListener("scroll",e=>{
    source=e.target;if(queued)return;queued=true;
    requestAnimationFrame(()=>{queued=false;
      const el=source===document?document.scrollingElement:source;
      if(!el||el.clientHeight<innerHeight*.5)return;
      const y=Math.max(0,el.scrollTop);
      scene.style.transform=y?`translateY(${-Math.round(Math.min(y,400)*.5)}px)`:"";
      scene.style.opacity=Math.max(0,1-y/170);scene.classList.toggle("rest",y>=170);
    });
  },{capture:true,passive:true});
})();
