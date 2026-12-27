// وشوش الطلاب: رسومات بمساحات لون صريحة، من غير ملامح، والإضاءة دايمًا من الشمال.
// كل طالب ليه شكل (kind) ولون (color)، ولو رفع صورة حقيقية بتظهر مكان الرسمة.
(function(){
"use strict";
const COLORS={
  slate:["#3a5068","#5b7590"],petrol:["#17555b","#33797f"],brick:["#8c402d","#b3614b"],ochre:["#8d6015","#c0903a"],
  indigo:["#3b4179","#616aa8"],pine:["#2a5743","#4c7f68"],steel:["#285f8a","#5289b5"],umber:["#674632","#917058"]
};
const SKIN={a:["#f0c9a4","#dcaa80"],b:["#e0ac7e","#c68e5e"],c:["#bd8453","#a16a3c"],d:["#8a5a3a","#714628"]};
const HAIR={k:["#23201f","#3a3533"],n:["#4a2f20","#67452f"],r:["#8a4a24","#a9653a"],y:["#b98b45","#d3aa64"],g:["#8f9196","#b3b5b9"]};
const HEAD="M66 84C66 57 80 43 100 43S134 57 134 84C134 108 119 128 100 128S66 108 66 84Z";
const EARS='<ellipse cx="65" cy="89" rx="7" ry="10"/><ellipse cx="135" cy="89" rx="7" ry="10"/>';
const BODY="M12 204C13 170 34 158 62 151C74 148 82 145 84 139L100 146 116 139C118 145 126 148 138 151C166 158 187 170 188 204Z";
const p=(d,f,x)=>`<path d="${d}" fill="${f}"${x||""}/>`;
const KINDS={
  short:{name:"شعر قصير",male:1},wavy:{name:"شعر مموّج",male:1},boy:{name:"ولد",male:1},cap:{name:"طاقية",male:1},
  beard:{name:"دقن",male:1},glasses:{name:"نضارة",male:1},ghutra:{name:"غترة",male:1},sheikh:{name:"شيخ",male:1},
  hijab:{name:"حجاب"},hijab2:{name:"حجاب طويل"},girl:{name:"بنت"},long:{name:"شعر طويل"},
};
let uid=0;
function svg(f){
  const kind=KINDS[f.kind]?f.kind:"short",[s0,s1]=SKIN[f.skin]||SKIN.a,[h0,h1]=HAIR[f.hair]||HAIR.k;
  const cl=f.cloth||"#f4efe6",cd=f.clothDark||"#d9d1c2",acc=f.acc||"#e7c984",accD=f.accDark||"#c9a55a",id="fc"+(++uid);
  const neck=p("M83 112H117V142C117 152 109 158 100 158S83 152 83 142Z",s1);
  const head=`<g fill="${s1}">${EARS}</g>`+p(HEAD,s0)+`<clipPath id="${id}"><path d="${HEAD}"/></clipPath><g clip-path="url(#${id})"><path d="M112 36C122 70 118 104 96 132H142V36Z" fill="${s1}" opacity=".62"/></g>`;
  const body=p(BODY,cl)+p("M138 151C166 158 187 170 188 204H132C140 186 142 168 138 151Z",cd);
  const collar=p("M80 143L100 172 74 158ZM120 143L100 172 126 158Z",f.collar||"#fff");
  let back="",front="",under=collar;
  const shortHair=p("M62 86C57 52 73 31 102 31C131 31 144 54 138 86C135 79 133 73 131 67C119 68 97 66 84 57C80 66 72 71 68 72C66 77 64 81 62 86Z",h0)+p("M84 57C90 45 106 38 126 45C118 34 88 32 76 46C68 55 66 64 68 72C74 70 81 64 84 57Z",h1);
  const beard=p("M66 88C70 98 78 101 84 100C92 97 108 97 116 100C122 101 130 98 134 88C136 118 122 142 100 142S64 118 66 88Z",h0)+p("M66 88C70 98 78 101 84 100C80 114 84 130 96 142C76 140 64 116 66 88Z",h1,' opacity=".55"')+p("M88 108C94 104 106 104 112 108C106 113 94 113 88 108Z",s1);
  const capShape=p("M63 72C60 44 78 27 100 27S140 44 137 72C116 63 84 63 63 72Z",acc)+p("M108 27.500C128 30 139 48 137 72C129 68 121 66 113 65C118 52 116 38 108 27.500Z",accD)+p("M63 72C84 63 116 63 137 72L136 78C116 70 84 70 64 78Z",accD);
  const veil=(o,l,d,inner)=>p(o,acc)+p(d,accD)+p(l,"#fff",' opacity=".16"');
  switch(kind){
    case "short":front=shortHair;break;
    case "wavy":front=p("M60 88C52 74 56 60 64 55C62 42 76 32 86 35C94 25 112 25 118 33C132 31 143 42 139 54C148 62 147 78 140 88C138 78 135 72 129 70C122 74 114 72 110 66C102 72 92 71 88 65C82 72 74 73 70 71C65 75 62 81 60 88Z",h0)+p("M64 55C62 42 76 32 86 35C94 25 110 27 114 32C100 32 94 40 92 46C82 42 74 48 72 56C66 58 62 66 60 78C54 70 57 60 64 55Z",h1);break;
    case "boy":front=p("M61 84C56 52 72 34 100 34S144 52 139 84C137 78 134 74 131 71L122 62 114 71 105 62 96 71 87 62 78 71 70 68C66 74 63 79 61 84Z",h0)+p("M61 84C56 52 72 34 98 34C82 40 74 52 74 69L70 68C66 74 63 79 61 84Z",h1);under=p("M80 143C84 158 116 158 120 143L126 150C122 170 78 170 74 150Z",cd);break;
    case "cap":front=p("M64 88C62 80 62 74 64 69H72C71 76 69 82 64 88ZM136 88C138 80 138 74 136 69H128C129 76 131 82 136 88Z",h0)+capShape;break;
    case "beard":front=beard+shortHair;break;
    case "glasses":front=shortHair+`<g fill="#fff" fill-opacity=".28" stroke="#23262b" stroke-width="3.600"><circle cx="84" cy="90" r="12.500"/><circle cx="116" cy="90" r="12.500"/></g><path d="M96.500 88C99 86 101 86 103.500 88M71.500 88L64 86M128.500 88L136 86" fill="none" stroke="#23262b" stroke-width="3.600"/>`;break;
    case "sheikh":front=p("M66 88C70 98 78 101 84 100C92 97 108 97 116 100C122 101 130 98 134 88C137 128 120 164 100 172C80 164 63 128 66 88Z",HAIR.g[0])+p("M66 88C70 98 78 101 84 100C80 124 86 150 100 172C78 162 63 128 66 88Z",HAIR.g[1])+p("M88 108C94 104 106 104 112 108C106 113 94 113 88 108Z",s1)+capShape;break;
    case "ghutra":{
      back=p("M46 158C50 110 52 74 60 56C70 32 130 32 140 56C148 74 150 110 154 158L132 184 100 160 68 184Z","#e9e4da");
      front=beard+p("M58 66C66 28 134 28 142 66C150 96 152 128 160 160C148 172 138 176 130 178C134 140 136 108 130 74C116 62 84 62 70 74C64 108 66 140 70 178C62 176 52 172 40 160C48 128 50 96 58 66Z","#fbf8f2")+p("M118 40C134 46 140 56 142 66C150 96 152 128 160 160C148 172 138 176 130 178C134 140 136 108 130 74C128 60 124 48 118 40Z","#dcd5c8")+p("M59 62C78 48 122 48 141 62L143 70C122 56 78 56 57 70Z","#23262b")+p("M57 72C78 58 122 58 143 72L144 78C122 65 78 65 56 78Z","#3a3f47");under="";break}
    case "hijab":
      back=p("M50 150C48 110 48 76 58 56C70 28 130 28 142 56C152 76 152 110 150 150Z",accD);
      front=`<path fill-rule="evenodd" d="M100 27C68 27 52 50 52 88C52 118 46 138 34 160C54 178 78 184 100 184S146 178 166 160C154 138 148 118 148 88C148 50 132 27 100 27ZM100 50C120 50 129 64 129 86C129 108 116 124 100 124S71 108 71 86C71 64 80 50 100 50Z" fill="${acc}"/>`+p("M129 86C129 108 116 124 100 124C112 134 118 150 116 183C136 181 152 174 166 160C154 138 148 118 148 88C148 58 138 38 120 30C132 46 134 66 129 86Z",accD)+p("M71 92C73 112 84 126 104 132C88 140 64 142 44 142C49 128 52 110 52 92C56 100 64 100 71 92Z","#fff",' opacity=".18"');under="";break;
    case "hijab2":
      back=p("M50 150C48 110 48 76 58 56C70 28 130 28 142 56C152 76 152 110 150 150Z",accD);
      front=`<path fill-rule="evenodd" d="M100 26C66 26 50 50 50 90C50 128 36 158 18 204H182C164 158 150 128 150 90C150 50 134 26 100 26ZM100 52C119 52 128 66 128 87C128 108 116 123 100 123S72 108 72 87C72 66 81 52 100 52Z" fill="${acc}"/>`+p("M128 87C128 108 116 123 100 123C116 146 122 172 122 204H182C164 158 150 128 150 90C150 58 140 38 121 29C132 46 133 68 128 87Z",accD)+p("M72 90C74 110 86 123 100 123C94 150 74 176 52 204H18C36 158 50 128 50 92C56 100 66 100 72 90Z","#fff",' opacity=".15"');under="";break;
    case "girl":
      back=p("M54 128C44 96 48 34 100 32C152 34 156 96 146 128C140 140 126 140 120 132H80C74 140 60 140 54 128Z",h0);
      front=p("M61 92C57 54 74 33 100 33S143 54 139 92C136 80 132 70 124 62C112 70 86 72 74 66C68 74 63 82 61 92Z",h0)+p("M61 92C57 54 74 33 98 33C84 40 76 52 74 66C68 74 63 82 61 92Z",h1)+`<path d="M62 60C74 42 126 42 138 60" fill="none" stroke="${acc}" stroke-width="6" stroke-linecap="round"/>`;break;
    case "long":
      back=p("M44 176C52 130 42 96 54 66C64 26 136 26 146 66C158 96 148 130 156 176C140 184 126 178 120 166H80C74 178 60 184 44 176Z",h0)+p("M44 176C52 130 42 96 54 66C62 42 80 38 90 38C70 60 72 120 76 170C66 180 54 180 44 176Z",h1);
      front=p("M61 94C56 54 74 32 102 32C130 32 145 56 139 94C137 78 130 64 112 54C100 68 78 76 68 78C65 83 62 88 61 94Z",h0)+p("M61 94C56 54 74 32 102 32C112 34 114 44 112 54C100 68 78 76 68 78C65 83 62 88 61 94Z",h1);break;
  }
  return `<svg class="bust" viewBox="0 0 200 200" aria-hidden="true" focusable="false">${back}${kind==="ghutra"||kind==="hijab"||kind==="hijab2"?body+neck:neck+body}${under}${head}${front}</svg>`;
}
const CLOTHS=[["#f4efe6","#d9d1c2"],["#23303f","#17212d"],["#c9d3dc","#a9b6c2"],["#d9b98a","#bd9a68"],["#8fa5b4","#718896"],["#e8dccb","#cbbca6"]];
const VEILS=[["#e7c984","#c9a55a"],["#f1ebe0","#d3cabb"],["#b9cbd8","#93a9b9"],["#d59b7f","#b77b5f"],["#9fc0b5","#7ba193"]];
function hash(s){let h=7;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h}
// شكل ثابت لطالب جديد لحد ما يختار غيره
function suggest(name){
  const h=hash(name),first=String(name||"").trim().split(/\s+/)[0];
  const female=/(ة|اء|ى)$/.test(first)||/^(مريم|زينب|نور|سارة|إيمان|ايمان|هند|سعاد|مروة|شيماء|هبة|رنا|ليلى|سلمى|آية|إيما|ندى|دينا|ياسمين|ريم)$/.test(first);
  const pool=Object.keys(KINDS).filter(k=>!!KINDS[k].male!==female&&k!=="sheikh");
  return make(pool[h%pool.length],Object.keys(COLORS)[(h>>>4)%8],h);
}
function make(kind,color,seed){
  const h=typeof seed==="number"?seed:hash(seed||kind+color),c=CLOTHS[h%CLOTHS.length],v=VEILS[(h>>>3)%VEILS.length];
  return {kind,color,skin:"abca"[(h>>>5)%4],hair:"knkr"[(h>>>7)%4],cloth:c[0],clothDark:c[1],acc:v[0],accDark:v[1]};
}
window.Faces={COLORS,KINDS,svg,suggest,make,hash,color:f=>(COLORS[f&&f.color]||COLORS.slate)};
})();
