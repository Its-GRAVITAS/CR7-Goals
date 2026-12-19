{
const G=Object.assign({total:989,por:146,nas:142},window.CR7G),PCT=Math.min(1000,G.total)/10+'%';
const data=[
 ["ريال مدريد","2009 – 2018",450,"linear-gradient(140deg,#ffffff,#e7e1d2)","#121418","rgba(18,20,24,.12)"],
 ["البرتغال","المنتخب الوطني · 2003 – الآن",G.por,"linear-gradient(140deg,#0a6b3b,#046a38 30%,#b3201a 75%,#da291c)","#ffffff","rgba(255,255,255,.22)"],
 ["مانشستر يونايتد","2003 – 2009 · 2021 – 2022",145,"linear-gradient(140deg,#e0262b,#a4141a)","#ffffff","rgba(255,255,255,.22)"],
 ["النصر","2023 – الآن",G.nas,"linear-gradient(140deg,#fcd116,#f0b400)","#10246b","rgba(16,36,107,.15)"],
 ["يوفنتوس","2018 – 2021",101,"repeating-linear-gradient(90deg,#141414 0 34px,#1d1d1d 34px 68px)","#ffffff","rgba(255,255,255,.18)"],
 ["سبورتينغ لشبونة","2002 – 2003",5,"linear-gradient(140deg,#0a8a5e,#00593c)","#ffffff","rgba(255,255,255,.22)"]
];
const fx=[
 ["16","ديسمبر · الأربعاء","الفيحاء","دوري روشن السعودي",0],
 ["27","ديسمبر · الأحد","الوصل","دوري أبطال آسيا للنخبة",1],
 ["1","يناير · الجمعة","الهلال","دوري روشن · ديربي الرياض",1],
 ["7","يناير · الخميس","الفتح","دوري روشن السعودي",0],
 ["11","يناير · الاثنين","الخلود","كأس خادم الحرمين الشريفين",1]
];
const drawFx=a=>{document.getElementById('fx').innerHTML=a.map(([d,m,o,c,h])=>`<li><div class="dt"><b class="d">${d}</b><span>${m}</span></div><div class="vs">ضد ${o}<small>${c}</small></div>${h==2?'<span></span>':`<span class="ha${h?' h':''}">${h?'على أرضه':'خارج أرضه'}</span>`}</li>`).join('');};
const past=[
 ["12","ديسمبر · السبت","الشباب","دوري روشن · ديربي الرياض","2–1",1,"الهدف 989"],
 ["8","ديسمبر · الثلاثاء","الغرافة","دوري أبطال آسيا للنخبة","3–1",0,""],
 ["4","ديسمبر · الجمعة","القادسية","دوري روشن السعودي","1–0",1,"الهدف 988"],
 ["28","نوفمبر · السبت","الحزم","دوري روشن السعودي","1–0",0,""],
 ["24","نوفمبر · الثلاثاء","السد","دوري أبطال آسيا للنخبة","2–1",1,"الهدف 987"]
];
const drawPast=a=>{document.getElementById('past').innerHTML=a.map(([d,m,o,c,r,h,g,w],i)=>`<li class="${i?'':'hl'}"><div class="dt"><b class="d">${d}</b><span>${m}</span></div><div class="vs">ضد ${o}<small>${c} · ${h?'على أرضه':'خارج أرضه'} · ${w||'فوز'}</small></div><div class="sc"><b class="d">${r}</b>${g?`<span class="gl">${g}</span>`:''}</div></li>`).join('');};
drawFx(fx);drawPast(past);
// Live lists from ESPN (the worker puts them in window.CR7M; other hosts fetch them)
const MON=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'],WD=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const LG={'ksa.1':'دوري روشن السعودي','afc.champions':'دوري أبطال آسيا للنخبة','afc.cl':'دوري أبطال آسيا للنخبة','ksa.kings.cup':'كأس خادم الحرمين الشريفين','ksa.super_cup':'كأس السوبر السعودي','uefa.nations':'دوري الأمم الأوروبية','fifa.worldq.uefa':'تصفيات كأس العالم','fifa.world':'كأس العالم','uefa.euroq':'تصفيات كأس أمم أوروبا','uefa.euro':'كأس أمم أوروبا','fifa.friendly':'مباراة دولية ودية','club.friendly':'مباراة ودية'};
const TN={hilal:'الهلال',nassr:'النصر',ittihad:'الاتحاد',ahli:'الأهلي',shabab:'الشباب',ettifaq:'الاتفاق',taawoun:'التعاون',taawon:'التعاون',fateh:'الفتح',fayha:'الفيحاء',khaleej:'الخليج',riyadh:'الرياض',okhdood:'الأخدود',akhdoud:'الأخدود',qadsiah:'القادسية',qadisiyah:'القادسية',kholood:'الخلود',hazem:'الحزم',hazm:'الحزم',damac:'ضمك',najma:'النجمة',neom:'نيوم',orobah:'العروبة',wehda:'الوحدة',raed:'الرائد',abha:'أبها',tai:'الطائي',wasl:'الوصل',gharafa:'الغرافة',sadd:'السد',duhail:'الدحيل',rayyan:'الريان',ain:'العين',sharjah:'الشارقة',shababalahli:'شباب الأهلي',wahda:'الوحدة',esteghlal:'استقلال طهران',persepolis:'بيرسبوليس',tractor:'تراكتور',sepahan:'سباهان',pakhtakor:'باختاكور',goa:'غوا',istiklol:'استقلول',portugal:'البرتغال',spain:'إسبانيا',france:'فرنسا',germany:'ألمانيا',italy:'إيطاليا',england:'إنجلترا',netherlands:'هولندا',belgium:'بلجيكا',croatia:'كرواتيا',denmark:'الدنمارك',poland:'بولندا',scotland:'اسكتلندا',ireland:'أيرلندا',republicofireland:'أيرلندا',hungary:'المجر',armenia:'أرمينيا',slovakia:'سلوفاكيا',slovenia:'سلوفينيا',sweden:'السويد',norway:'النرويج',switzerland:'سويسرا',austria:'النمسا',czechia:'التشيك',czechrepublic:'التشيك',turkey:'تركيا',turkiye:'تركيا',greece:'اليونان',serbia:'صربيا',georgia:'جورجيا',luxembourg:'لوكسمبورغ',iceland:'آيسلندا',finland:'فنلندا',wales:'ويلز',ukraine:'أوكرانيا',romania:'رومانيا',bosniaandherzegovina:'البوسنة والهرسك',liechtenstein:'ليختنشتاين',brazil:'البرازيل',argentina:'الأرجنتين',mexico:'المكسيك',usa:'أمريكا',unitedstates:'أمريكا',uruguay:'الأوروغواي',colombia:'كولومبيا',morocco:'المغرب',saudiarabia:'السعودية',japan:'اليابان',southkorea:'كوريا الجنوبية',ghana:'غانا',nigeria:'نيجيريا'};
const tn=o=>{const k=o.toLowerCase().normalize('NFD').replace(/[^a-z]/g,'');return TN[k]||TN[k.replace(/^al/,'')]||o};
const DERBY=/hilal|shabab$/i;
const rd=t=>{const d=new Date(Date.parse(t)+108e5);return[String(d.getUTCDate()),MON[d.getUTCMonth()]+' · '+WD[d.getUTCDay()]]};
const comp=m=>(LG[m.league]||m.leagueName)+(m.team=='nas'&&DERBY.test(m.opp.replace(/^al[- ]?/i,''))?' · ديربي الرياض':'');
const tag=n=>!n||!n.length?'':n.length==1?'الهدف '+n[0]:(n.length==2?'الهدفان ':'الأهداف ')+n[0]+'–'+n[n.length-1];
const LIC={goal:'⚽',pen:'⚽',og:'⚽',yellow:'🟨',red:'🟥'};
const liveCard=m=>{const me=m.team=='por'?'البرتغال':'النصر',o=tn(m.opp),ht=/HT|Half/i.test(m.clock),ft=m.state=='post',clk=ft?'انتهت':ht?'استراحة':m.state=='pre'?'تبدأ قريباً':(m.clock||'').replace(/'.*$/,"'");
 const ev=(m.events||[]).slice(-3).reverse().map(e=>`<span class="lev${e.cr7?' cr7':''}"><i>${LIC[e.kind]||''}</i>${e.cr7?'رونالدو':e.who||(e.kind=='yellow'?'بطاقة صفراء':e.kind=='red'?'بطاقة حمراء':'هدف')}${e.kind=='pen'?' (ركلة جزاء)':e.kind=='og'?' (عكسي)':''}<b>${e.min}</b></span>`).join('');
 return `<li class="live"><div class="lhd"><span class="ldot">${ft?'النتيجة النهائية':'مباشر'}</span><span class="lclk">${clk}</span></div><div class="lsc"><span>${me}</span><b class="d">${m.them}–${m.us}</b><span>${o}</span></div><div class="levs">${ev||'<span class="lev none">ما فيه أهداف للحين</span>'}</div><small class="lcp">${comp(m)}</small></li>`};
var ltDraw=null;
const useM=M=>{if(!M)return;ltDraw&&ltDraw(M);
 if(M.next&&M.next.length){drawFx(M.next.map(m=>[...rd(m.date),tn(m.opp),comp(m),m.home]));
  if(M.next.some(m=>m.team=='por'))document.getElementById('fxs').textContent='مباريات النصر والبرتغال القادمة';
  document.getElementById('fxn1').textContent='المواعيد تتحدث تلقائياً من ESPN، وقد تتغيّر.'}
 if(M.live&&M.live.length){if(!(M.next&&M.next.length))document.getElementById('fx').innerHTML='';document.getElementById('fx').insertAdjacentHTML('afterbegin',M.live.map(liveCard).join(''))}
 if(M.past&&M.past.length){drawPast(M.past.map(m=>[...rd(m.date),tn(m.opp),comp(m),m.us+'–'+m.them,m.home,tag(m.nums),m.us>m.them?'فوز':m.us<m.them?'خسارة':'تعادل']));
  document.getElementById('fxn2').textContent='النتائج تتحدث تلقائياً من ESPN.';
  const L=M.past.find(m=>m.nums&&m.nums.length),h=document.getElementById('lgh');
  if(L&&h&&L.nums[L.nums.length-1]!=+h.dataset.n){const k=L.nums.length,o=tn(L.opp),me=L.team=='por'?'البرتغال':'النصر',d=rd(L.date)[0]+' '+rd(L.date)[1].split(' · ')[0];
   h.textContent=(k>1?tag(L.nums)+(k==2?' جاءا':' جاءت'):'الهدف '+L.nums[0]+' جاء')+(comp(L).includes('ديربي')?' في ديربي الرياض':' أمام '+o);
   document.getElementById('lgl').textContent=(L.us>L.them?`فاز ${me} على ${o}`:L.us<L.them?`خسر ${me} أمام ${o}`:`تعادل ${me} مع ${o}`)+` ${L.us}–${L.them} في ${LG[L.league]||L.leagueName} يوم ${d}`+(k>1?`، وسجّل رونالدو ${k==2?'هدفين':k+' أهداف'}.`:'.')}}};
const MURL=location.hostname=='cr7-goals.com'?'/api/matches':'https://cr7-goals.com/api/matches';
const soon=M=>M&&((M.live&&M.live.some(l=>l.state!='post'))||(M.next||[]).some(m=>{const t=Date.parse(m.date)-Date.now();return t<15*6e4&&t>-3*36e5}));
let lastM=window.CR7M;const poll=()=>fetch(MURL,{cache:'no-store'}).then(r=>r.json()).then(M=>{lastM=M;useM(M)}).catch(()=>{});
if(window.CR7M)useM(window.CR7M);else poll();
setInterval(()=>{if(!document.hidden&&soon(lastM))poll()},30000);
const rows=document.getElementById('rows');
rows.innerHTML=data.map(([n,s,v,bg,fg,tr])=>`<div class="card" style="--bg1:${bg};--fg:${fg};--tr:${tr}"><div class="n">${n}<small>${s}</small></div><div class="v d">${v}<span>${(r=>r>=3&&r<=10?'أهداف':r<=2?'هدف':'هدفاً')(v%100)} · ${(v/G.total*100).toFixed(1)}%</span></div><div class="track"><div class="fill" data-w="${v/G.total*100}"></div></div></div>`).join('');

const copy=document.querySelector('.copy'),cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
cv.width=2400;cv.height=500;
const scan=(t,font)=>{cx.clearRect(0,0,2400,500);cx.font=font;cx.textBaseline='alphabetic';cx.fillStyle='#000';cx.fillText(t,200,360);
 const d=cx.getImageData(0,0,2400,500).data;let x0=2400,x1=-1,y0=500,y1=-1;
 for(let y=0;y<500;y++)for(let x=0;x<2400;x++)if(d[(y*2400+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
 return{l:(x0-200)/2,w:(x1+1-x0)/2,a:(360-y0)/2,d:(y1+1-360)/2}};
const AR=document.documentElement.lang=='ar';
const LINES=AR?[['.l1','الدون سجّ','ـ','ل'],['.goal','ه','ـ','دف']]:[['.l1','CR7 Sc','o','red'],['.goal','G','o','al']];
const fit=()=>{const W=copy.clientWidth;if(!W)return;
 const G=W*.06;copy.style.setProperty('--g',G+'px');let nf=0;const met=new Map;
 {const l=copy.querySelector('.num'),cs=getComputedStyle(l),t=l.dataset.t;
  const m=scan(t,`${cs.fontWeight} 200px ${cs.fontFamily}`),fs=100*W/m.w,k=fs/100;nf=fs;
  Object.assign(l.style,{fontSize:fs+'px',lineHeight:'1',marginLeft:-m.l*k+'px',marginTop:'0',marginBottom:'0'});
  met.set(l,[m.a*k,m.d*k]);}
 for(const [q,pre,ch,suf] of LINES){
  const l=copy.querySelector(q),cs=getComputedStyle(l);let fs=nf*(AR?.25:.335),k=fs/100;const f=`${cs.fontWeight} 200px ${cs.fontFamily}`;
  let best;for(let n=AR?0:1;n<24;n++){const t=pre+ch.repeat(n)+suf,m=scan(t,f),d=W-m.w*k;if(!best||Math.abs(d)<Math.abs(best.d))best={t,m,d}}
  let {t,m,d}=best,ws=0;if(AR){fs*=W/(m.w*k);k=fs/100;d=0}if(q=='.l1'){const c=t.indexOf(' ');l.innerHTML=t.slice(0,c)+'<span class="dim">'+t.slice(c)+'</span>'}else l.textContent=t;
  Object.assign(l.style,{fontSize:fs+'px',wordSpacing:ws+'px',letterSpacing:d/(t.length-1)+'px',lineHeight:'1',marginLeft:-m.l*k+'px',marginTop:'0',marginBottom:'0'});
  met.set(l,[m.a*k,m.d*k]);}
 const order=['.l1','.num','.goal'].map(q=>copy.querySelector(q));
 const box=order.map(l=>{const mk=document.createElement('i');mk.style.cssText='display:inline-block;width:0;height:0;vertical-align:baseline';l.append(mk);const b=mk.getBoundingClientRect().top,r=l.getBoundingClientRect();mk.remove();const [A,D]=met.get(l);return{t:b-A,b:b+D,bt:r.top,bb:r.bottom}});
 let prev=0;order.forEach((l,i)=>{const x=box[i];const s=i?box[i-1].b+box[i-1].s+G-x.t:x.bt-x.t;x.s=s;l.style.marginTop=(s-prev)+'px';prev=s});
 const last=box[2];order[2].style.marginBottom=-(last.bb-last.b)+'px';
};
const ro=new ResizeObserver(fit);ro.observe(copy);
Promise.all([...['500','800','900'].map(w=>document.fonts.load(`${w} 100px "Big Shoulders Display"`)),...(AR?['600','900'].map(w=>document.fonts.load(`${w} 100px "Noto Kufi Arabic"`,'الدون سجّـل هـدف')):[])]).then(fit,fit);
document.fonts.ready.then(fit);
requestAnimationFrame(()=>requestAnimationFrame(()=>copy.querySelector('.prog .bar i').style.width=PCT));
const onScroll=()=>document.documentElement.classList.toggle('top',scrollY<8);onScroll();addEventListener('scroll',onScroll,{passive:true});
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const el=document.getElementById('count'),to=+el.dataset.to;
if(!reduce){
 const t0=performance.now(),dur=2200;
 const tick=t=>{const p=Math.min(1,(t-t0)/dur),e=1-(1-p)**4;el.textContent=Math.round(to*e);if(p<1)requestAnimationFrame(tick)};
 el.textContent='0';requestAnimationFrame(tick);
}


const IC=[
["y3GF8fzegGE","2018","المقصّية","يوفنتوس 0–3 ريال مدريد","ربع نهائي دوري أبطال أوروبا · 3 أبريل 2018 · تورينو","رفع النتيجة إلى 2–0 وأسكت ملعب تورينو، فوقفت جماهير يوفنتوس تصفّق له، ثم أكمل ريال مدريد طريقه إلى اللقب."],
["7H56QszsqsI","2009","صاروخية الـ40 ياردة","بورتو 0–1 مانشستر يونايتد","ربع نهائي دوري أبطال أوروبا · 15 أبريل 2009 · بورتو","الهدف الوحيد في المباراة، أهّل مانشستر يونايتد إلى نصف النهائي، ونال أول جائزة بوشكاش في التاريخ."],
["tyOAI39mnvg","2018","ركلة حرة في شباك إسبانيا","البرتغال 3–3 إسبانيا","دور المجموعات بكأس العالم · 15 يونيو 2018 · سوتشي","هدف التعادل في الدقيقة 88، أكمل به الهاتريك وانتزع نقطة من إسبانيا بطلة العالم 2010."],
["khE3qBpFWEQ","2016","طار فوق ويلز","البرتغال 2–0 ويلز","نصف نهائي كأس أمم أوروبا · 6 يوليو 2016 · ليون","رأسية من علوٍّ شاهق افتتحت التسجيل، عادل بها رقم بلاتيني في اليورو، وقاد البرتغال إلى النهائي الذي توّجت بلقبه."],
["fWiXrWh2eOI","2008","ركلة بورتسموث الحرة","مانشستر يونايتد 2–0 بورتسموث","الدوري الإنجليزي · 30 يناير 2008 · أولد ترافورد","هدفه الثاني في المباراة حسم الفوز، وعرّف العالم بالركلة الحرة المتراقصة."],
["MgMlnuWX794","2019","هاتريك أتلتيكو","يوفنتوس 3–0 أتلتيكو مدريد","ثمن نهائي دوري أبطال أوروبا · 12 مارس 2019 · تورينو","خسر يوفنتوس الذهاب بهدفين دون رد، فسجّل رونالدو الأهداف الثلاثة وحده وقلب المواجهة."],
["Rtsp6KrRE8I","2017","ثنائية كارديف","يوفنتوس 1–4 ريال مدريد","نهائي دوري أبطال أوروبا · 3 يونيو 2017 · كارديف","افتتح التسجيل وأضاف الهدف الثالث، ليصبح ريال مدريد أول فريق يحتفظ بلقب دوري الأبطال."],
["m47Wd-U4Br8","2008","رأسية موسكو","مانشستر يونايتد 1–1 تشيلسي","نهائي دوري أبطال أوروبا · 21 مايو 2008 · موسكو","افتتح التسجيل في النهائي، ثم فاز يونايتد بركلات الترجيح ورفع كأس أوروبا للمرة الثالثة."],
["saf6aPhUMIk","2024","الهدف 900","البرتغال 2–1 كرواتيا","دوري الأمم الأوروبية · 5 سبتمبر 2024 · لشبونة","رفع النتيجة إلى 2–0 وكان هدف الفوز، وأصبح به أول لاعب في التاريخ يبلغ 900 هدف رسمي."],
["Ji021RYgGXQ","2014","العاشرة","ريال مدريد 4–1 أتلتيكو مدريد","نهائي دوري أبطال أوروبا · 24 مايو 2014 · لشبونة","ركلة جزاء في الوقت الإضافي ختمت لقب ريال مدريد العاشر، ورفعت رصيده إلى رقم قياسي: 17 هدفاً في نسخة واحدة."]];
// Second where each goal happens in its video. When set, the card loops only the goal and the player opens on it.
const START={};
const icUl=document.getElementById('ic');
icUl.innerHTML=IC.map((g,i)=>`<li><div class="vid" role="button" tabindex="0" data-i="${i}" aria-label="شاهد ${g[2]}"><span class="rec">إعادة</span><span class="rk">${String(i+1).padStart(2,'0')}</span><span class="pl"></span><span class="yr">${g[1]}</span></div><div class="icb"><h4>${g[2]}</h4><div class="m"><b>${g[3]}</b></div><div class="c">${g[4]}</div><div class="fx2"><i>أثر الهدف</i>${g[5]}</div></div></li>`).join('');
const vids=[...icUl.querySelectorAll('.vid')];
vids.forEach((v,i)=>{const id=IC[i][0];['mq3','mq2','mq1','mqdefault'].forEach((f,k)=>{const im=new Image();im.alt='';im.loading='lazy';im.decoding='async';im.src=`https://i.ytimg.com/vi/${id}/${f}.jpg`;im.onload=()=>{if(im.naturalWidth<=120)im.remove();else if(k===3)im.classList.add('on')};im.onerror=()=>im.remove();v.prepend(im)})});
const live=new Set();
const clip=(v,on)=>{const i=+v.dataset.i,id=IC[i][0],t=START[id];if(t==null)return;let f=v.querySelector('iframe');
 if(!on){if(f){clearInterval(f._t);f.remove()}return}if(f)return;
 const src=`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&disablekb=1&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&start=${t}&end=${t+8}`;
 f=document.createElement('iframe');f.src=src;f.tabIndex=-1;f.title='';f.allow='autoplay';f.setAttribute('aria-hidden','true');v.prepend(f);f._t=setInterval(()=>{f.src=src},8600)};
if(!reduce){const vio=new IntersectionObserver(es=>es.forEach(e=>{e.isIntersecting?live.add(e.target):live.delete(e.target);clip(e.target,e.isIntersecting)}),{threshold:.4});vids.forEach(v=>vio.observe(v));
 setInterval(()=>live.forEach(v=>{const ims=[...v.querySelectorAll('img')];if(ims.length<2)return;const c=ims.findIndex(x=>x.classList.contains('on'));ims.forEach(x=>x.classList.remove('on'));ims[(c+1)%ims.length].classList.add('on')}),340);}
const icp=document.getElementById('icp'),icn=document.getElementById('icn');
const RTL=document.documentElement.dir=='rtl',sg=RTL?-1:1;
const step=()=>sg*(icUl.querySelector('li').getBoundingClientRect().width+16);
icp.onclick=()=>icUl.scrollBy({left:-step(),behavior:'smooth'});icn.onclick=()=>icUl.scrollBy({left:step(),behavior:'smooth'});
const icUpd=()=>{const m=icUl.scrollWidth-icUl.clientWidth,x=Math.abs(icUl.scrollLeft);icp.disabled=x<4;icn.disabled=x>m-4;icUl.classList.toggle('end',x>m-4)};
icUl.addEventListener('scroll',icUpd,{passive:true});addEventListener('resize',icUpd);icUpd();

// Trophies. img: optional own photo path (e.g. 'Assets/Images/Trophies/ChampionsLeague.jpg') with credit; without it the card shows an emblem.
const CUP='<svg viewBox="0 0 64 80" aria-hidden="true"><defs><linearGradient id="g~" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="#e9e2d0"/><stop offset="1" stop-color="#b9b09a"/></linearGradient></defs><path fill="url(#g~)" d="M16 4h32v6h10c0 12-6 20-15 22-2 6-6 10-9 11v10h8l3 9H19l3-9h8V43c-3-1-7-5-9-11C12 30 6 22 6 10h10zm-5 11c1 6 4 10 8 12-1-4-2-8-3-12zm42 0h-5c-1 4-2 8-3 12 4-2 7-6 8-12zM14 66h36v10H14z"/></svg>';
const BALL='<svg viewBox="0 0 64 80" aria-hidden="true"><defs><radialGradient id="g~" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6d6"/><stop offset=".45" stop-color="#e6bf5c"/><stop offset="1" stop-color="#8a6417"/></radialGradient></defs><circle cx="32" cy="30" r="24" fill="url(#g~)"/><path fill="#c79a3a" d="M22 56h20l4 10H18zM14 68h36v10H14z"/></svg>';
const TR=[
["ucl",CUP,"linear-gradient(150deg,#0b1d5c,#06102e)",5,[2008,2014,2016,2017,2018],["Champions League","دوري أبطال أوروبا"],["The competition's all-time top scorer and a winner with two clubs, including three in a row with Real Madrid.","الهداف التاريخي للبطولة، توّج بها مع ناديين، منها ثلاثة ألقاب متتالية مع ريال مدريد."]],
["bdo",BALL,"linear-gradient(150deg,#3a2a08,#120c02)",5,[2008,2013,2014,2016,2017],["Ballon d'Or","الكرة الذهبية"],["Football's highest individual prize. He first won it at Manchester United, then four more times in Madrid.","أرفع جائزة فردية في كرة القدم. نالها أول مرة مع مانشستر يونايتد، ثم أربع مرات في مدريد."]],
["euro",CUP,"linear-gradient(150deg,#0a6b3b,#046a38 35%,#b3201a 80%)",1,[2016],["European Championship","كأس أمم أوروبا"],["Portugal's first major title. He went off injured in the final and drove the team on from the touchline.","أول لقب كبير في تاريخ البرتغال. خرج مصاباً في النهائي وظل يقود زملاءه من خط الملعب."]],
["unl",CUP,"linear-gradient(150deg,#123d2a,#071a12)",2,[2019,2025],["Nations League","دوري الأمم الأوروبية"],["Won at home in 2019, then again in 2025, when he scored the equaliser in the final against Spain.","توّج به على أرضه عام 2019، ثم عاد في 2025 وسجّل هدف التعادل في النهائي أمام إسبانيا."]],
["cwc",CUP,"linear-gradient(150deg,#5a4512,#1a1405)",4,[2008,2014,2016,2017],["Club World Cup","كأس العالم للأندية"],["One with United and three with Real Madrid. He scored a hat-trick in the 2016 final.","واحدة مع يونايتد وثلاث مع ريال مدريد، وسجّل هاتريك في نهائي 2016."]],
["epl",CUP,"linear-gradient(150deg,#3d0d4a,#170419)",3,[2007,2008,2009],["Premier League","الدوري الإنجليزي"],["Three titles in a row at Old Trafford, including 31 league goals in 2007–08.","ثلاثة ألقاب متتالية في أولد ترافورد، منها موسم 2007–08 الذي سجّل فيه 31 هدفاً في الدوري."]],
["liga",CUP,"linear-gradient(150deg,#2b2b33,#0d0d10)",2,[2012,2017],["La Liga","الدوري الإسباني"],["The 2012 title came with a record 100 points and 46 league goals from him.","لقب 2012 جاء برقم قياسي بلغ 100 نقطة، وسجّل فيه 46 هدفاً في الدوري."]],
["sa",CUP,"linear-gradient(150deg,#0d2f6b,#05122b)",2,[2019,2020],["Serie A","الدوري الإيطالي"],["Champion in his first two seasons in Italy, with 31 league goals in 2019–20.","بطل في أول موسمين له في إيطاليا، وسجّل 31 هدفاً في دوري 2019–20."]],
["spl",CUP,"linear-gradient(150deg,#e8b400,#8a6a00 55%,#10246b)",1,[2026],["Saudi Pro League","دوري روشن السعودي"],["His first league title with Al Nassr, won at the age of 41.","أول لقب دوري له مع النصر، حققه وهو في الحادية والأربعين."]],
["usc",CUP,"linear-gradient(150deg,#1d2a44,#0a0f1a)",3,[2014,2016,2017],["UEFA Super Cup","كأس السوبر الأوروبي"],["Three with Real Madrid, including both goals against Sevilla in 2014.","ثلاثة ألقاب مع ريال مدريد، منها ثنائيته أمام إشبيلية عام 2014."]]];
const TIMG={
 ucl:['Assets/Images/Trophies/ChampionsLeague.jpg','Антон Зайцев · CC BY-SA 3.0','https://commons.wikimedia.org/wiki/File:Real_Madrid_C.F._the_Winner_Of_The_Champions_League_in_2018_(1).jpg'],
 bdo:['Assets/Images/Trophies/BallonDor.jpg','Anish Morarji · CC BY 2.0','https://commons.wikimedia.org/wiki/File:C._Ronaldo_-_Ballon_d%27Or_2014.jpg']};
const L=AR?1:0,tUl=document.getElementById('tr');
tUl.innerHTML=TR.map(([k,svg,bg,n,yrs,nm,bl])=>{const im=TIMG[k];return `<li><div class="tm" style="--tb:${bg}">${im?`<img src="${im[0]}" alt="" loading="lazy"><a class="cr" href="${im[2]}" target="_blank" rel="noopener">${im[1]}</a>`:svg.replaceAll('g~','g'+k)}<div class="ct"><b>${n}</b><span>${AR?(n==1?'لقب':n==2?'لقبان':'ألقاب'):(n==1?'title':'titles')}</span></div></div><div class="icb"><h4>${nm[L]}</h4><div class="yrs">${yrs.map(y=>`<span>${y}</span>`).join('')}</div><div class="fx2">${bl[L]}</div></div></li>`}).join('');
const car=(ul,pv,nx)=>{const st=()=>sg*(ul.querySelector('li').getBoundingClientRect().width+16);
 pv.onclick=()=>ul.scrollBy({left:-st(),behavior:'smooth'});nx.onclick=()=>ul.scrollBy({left:st(),behavior:'smooth'});
 const up=()=>{const m=ul.scrollWidth-ul.clientWidth,x=Math.abs(ul.scrollLeft);pv.disabled=x<4;nx.disabled=x>m-4;ul.classList.toggle('end',x>m-4)};
 ul.addEventListener('scroll',up,{passive:true});addEventListener('resize',up);up()};
car(tUl,document.getElementById('trp'),document.getElementById('trn'));
// آخر عشرة أهداف: [رقم الهدف، التاريخ، الخصم، أرض النصر، له، عليه، الدقيقة، الطريقة، البطولة، الصانع]. الأهداف الأحدث من ESPN تضاف فوقها تلقائياً.
const GL=[
[991,'2026-12-16','Al Fayha',0,4,2,82,'lf','ksa.1','Samú Costa'],
[990,'2026-12-16','Al Fayha',0,4,2,66,'hd','ksa.1','Nawaf Boushal'],
[989,'2026-12-12','Al Shabab',1,2,1,58,'rf','ksa.1','João Félix'],
[988,'2026-12-04','Al Qadsiah',1,1,0,61,'hd','ksa.1','João Félix'],
[987,'2026-11-24','Al Sadd',1,2,1,13,'pen','afc.champions',''],
[986,'2026-11-20','Al Ahli',0,1,3,14,'rf','ksa.1','Samú Costa'],
[985,'2026-10-29','Al Kholood',1,5,3,81,'rf','ksa.1','Sadio Mané'],
[984,'2026-10-29','Al Kholood',1,5,3,72,'hd','ksa.1','João Félix'],
[983,'2026-10-29','Al Kholood',1,5,3,66,'lf','ksa.1','João Félix'],
[982,'2026-10-23','Al Faisaly',0,3,1,49,'hd','ksa.1','João Félix']];
const GH={rf:'تسديدة بالقدم اليمنى',lf:'تسديدة بالقدم اليسرى',hd:'ضربة رأس',pen:'ركلة جزاء'},ltUl=document.getElementById('lt');
ltDraw=M=>{const k=new Set(GL.map(g=>g[0])),add=[];((M&&M.past)||[]).forEach(m=>(m.nums||[]).forEach(n=>{if(!k.has(n)&&n>GL[0][0]){k.add(n);add.push([n,m.date.slice(0,10),m.opp,m.home,m.us,m.them,0,'',m.league,null,m.team])}}));
 const all=[...add,...GL].sort((a,b)=>b[0]-a[0]).slice(0,10);
 const CV=(M&&M.clips)||{};
 ltUl.innerHTML=all.map((g,i)=>{const[n,dt,oe,h,us,th,mn,hw,lg,as,tm]=g,o=tn(oe),me=tm=='por'?'البرتغال':'النصر',d=new Date(dt+'T12:00Z'),ds=d.getUTCDate()+' '+MON[d.getUTCMonth()]+' '+d.getUTCFullYear();
  const q=encodeURIComponent(`هدف رونالدو ${me} ${o} ${ds}`);
  const ft=as==null?`<i>النتيجة</i>${us>th?'فوز':us<th?'خسارة':'تعادل'} ${us}–${th}`:hw=='pen'?'<i>الصناعة</i>من نقطة الجزاء':as?`<i>صناعة</i>${as}`:'<i>الصناعة</i>مجهود فردي';
  const cv=CV[n];
  return `<li><a class="vid lg" href="${cv?`https://www.youtube.com/watch?v=${cv[0]}&t=${cv[1]}s`:`https://www.youtube.com/results?search_query=${q}`}" target="_blank" rel="noopener"${cv?` data-v="${cv[0]}" data-s="${cv[1]}" aria-label="شاهد الهدف ${n}"`:` aria-label="ابحث عن الهدف ${n} في يوتيوب"`}>${cv?`<img class="on" src="https://i.ytimg.com/vi/${cv[0]}/mqdefault.jpg" alt="" loading="lazy" decoding="async">`:''}<span class="rec">${i?ds.replace(/ \d{4}$/,''):'الأحدث'}</span><span class="rk">${String(i+1).padStart(2,'0')}</span><span class="pl"></span><span class="yr">${n}</span></a><div class="icb"><h4>${GH[hw]||'الهدف '+n}</h4><div class="m"><b>${h==0?`${o} ${th}–${us} ${me}`:`${me} ${us}–${th} ${o}`}</b></div><div class="c">${LG[lg]||lg} · ${ds}${mn?` · الدقيقة ${mn}`:''}</div><div class="fx2">${ft}</div></div></li>`}).join('');
 // A goal with a saved video (set in admin) opens it in the player at the goal's second.
 ltUl.querySelectorAll('a[data-v]').forEach(v=>v.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();lastV=v;const id=v.dataset.v,st=+v.dataset.s||0,li=v.closest('li'),t=li.querySelector('h4').textContent;
  lbf.innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1&start=${st}" title="${t}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
  document.getElementById('lbt').textContent=t;document.getElementById('lbm').textContent=li.querySelector('.m').textContent+' · '+li.querySelector('.c').textContent;document.getElementById('lba').href=v.href;
  lb.classList.add('open');document.body.style.overflow='hidden';lb.querySelector('.x').focus()});
 ltUl.dispatchEvent(new Event('scroll'))};
ltDraw(lastM);car(ltUl,document.getElementById('ltp'),document.getElementById('ltn'));
const lb=document.getElementById('lb'),lbf=document.getElementById('lbf');let lastV=null;
const lbClose=()=>{lb.classList.remove('open');lbf.innerHTML='';document.body.style.overflow='';lastV&&lastV.focus()};
vids.forEach((v,i)=>v.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();v.click()}});
vids.forEach((v,i)=>v.onclick=()=>{const g=IC[i];lastV=v;const st=START[g[0]];lbf.innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${g[0]}?autoplay=1&rel=0&modestbranding=1&playsinline=1${st!=null?'&start='+st:''}" title="${g[2]}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
 document.getElementById('lbt').textContent=g[2];document.getElementById('lbm').textContent=g[3]+' · '+g[4];document.getElementById('lba').href='https://www.youtube.com/watch?v='+g[0]+(st!=null?'&t='+st+'s':'');
 lb.classList.add('open');document.body.style.overflow='hidden';lb.querySelector('.x').focus()});
lb.addEventListener('click',e=>{if(e.target===lb||e.target.closest('.x'))lbClose()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&lb.classList.contains('open'))lbClose()});
const io=new IntersectionObserver(es=>{for(const e of es){if(!e.isIntersecting)continue;
 e.target.querySelectorAll('.fill').forEach(f=>f.style.width=f.dataset.w+'%');
 const m=e.target.querySelector('#meter');if(m){m.style.width=PCT;document.getElementById('pin').classList.add('on')}
 io.unobserve(e.target)}},{threshold:.25});
io.observe(document.getElementById('clubs'));io.observe(document.getElementById('road'));
}

// Small goals counter pinned top right once the big hero number scrolls out of view
{const gp=document.getElementById('gpin'),cn=document.getElementById('count');if(gp&&cn)new IntersectionObserver(([e])=>gp.classList.toggle('on',!e.isIntersecting&&e.boundingClientRect.top<0)).observe(cn)}
