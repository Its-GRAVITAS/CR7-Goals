// The /admin page: one HTML file served by the Worker. __STATE__ is replaced with nopass, out or in.
// Sections: overview, visitors, sources, devices, times, goals and matches, Telegram bot, help.
export const ADMIN_PAGE = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#050505">
<title>لوحة الأدمن | CR7 Goals</title>
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/Assets/Icons/Favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Inter:wght@400;500;600&family=Noto+Sans+Arabic:wght@400;500;600;700&family=Noto+Kufi+Arabic:wght@700;800&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark;--bg:#050505;--ink:#f4f1ec;--mute:#9a958e;--dim:#6d6862;--red:#e01e2b;--red2:#ff4d58;--deep:#7a0c14;--grn:#1f9d5c;--gold:#f0b400;--line:#1f1d1b;--card:#0d0c0b;--card2:#141210}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth;scroll-padding-top:128px}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.65 "Noto Sans Arabic",Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit}
.d,.num{font-family:"Big Shoulders Display","Noto Kufi Arabic",Impact,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:.01em}
.k{font-family:"Noto Kufi Arabic","Noto Sans Arabic",sans-serif}
.wrap{max-width:1240px;margin:0 auto;padding:0 clamp(14px,4vw,40px)}
.ltr{direction:ltr;unicode-bidi:isolate}

/* top bar */
.top{position:sticky;top:0;z-index:20;background:rgba(5,5,5,.82);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
.bar1{display:flex;align-items:center;gap:14px;height:60px}
.logo{font-family:"Big Shoulders Display",Impact,sans-serif;font-weight:900;font-size:30px;text-decoration:none;direction:ltr;line-height:1}
.logo b{color:var(--red)}
.ttl{font-weight:700;font-size:15px;color:var(--mute);border-inline-start:1px solid var(--line);padding-inline-start:14px}
.sp{flex:1}
.upd{font-size:12px;color:var(--dim);white-space:nowrap}
.btn{display:inline-flex;align-items:center;gap:6px;background:var(--card2);border:1px solid var(--line);color:var(--ink);padding:7px 14px;border-radius:999px;font:inherit;font-size:13px;cursor:pointer;text-decoration:none;white-space:nowrap;transition:border-color .2s,background .2s}
.btn:hover{border-color:#3a3632}
.btn svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2}
.bar2{display:flex;align-items:center;gap:12px;height:52px;overflow-x:auto;scrollbar-width:none}
.bar2::-webkit-scrollbar{display:none}
.seg{display:flex;background:var(--card2);border:1px solid var(--line);border-radius:999px;padding:3px;flex:none}
.seg button{background:none;border:0;color:var(--mute);font:inherit;font-size:13px;padding:5px 13px;border-radius:999px;cursor:pointer;white-space:nowrap}
.seg button.on{background:var(--red);color:#fff}
.nav{display:flex;gap:4px;flex:none}
.nav a{font-size:13px;color:var(--mute);text-decoration:none;padding:6px 11px;border-radius:999px;white-space:nowrap;transition:color .2s,background .2s}
.nav a:hover,.nav a.on{color:var(--ink);background:var(--card2)}

/* sections */
section{padding:44px 0 8px}
.sh{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:18px}
.sh h2{margin:0;font-family:"Noto Kufi Arabic","Noto Sans Arabic",sans-serif;font-weight:800;font-size:clamp(24px,3.2vw,34px);line-height:1.2}
.sh h2 em{font-style:normal;color:var(--red)}
.sh p{margin:6px 0 0;color:var(--mute);font-size:14px;max-width:640px}
.eyebrow{display:inline-block;font-size:12px;letter-spacing:.08em;color:var(--red2);font-weight:700;margin-bottom:6px}

/* hero */
.hero{display:grid;grid-template-columns:1.3fr 1fr;gap:16px;padding-top:28px}
.panel{background:linear-gradient(160deg,#120a0a,#0b0a09 55%);border:1px solid var(--line);border-radius:22px;padding:clamp(18px,3vw,30px);position:relative;overflow:hidden}
.panel.red{background:radial-gradient(120% 140% at 100% 0%,rgba(224,30,43,.32),transparent 55%),linear-gradient(160deg,#160909,#0b0a09 60%)}
.big{font-size:clamp(84px,12vw,150px);line-height:.85;font-weight:900;display:block}
.big small{font-size:.32em;color:var(--mute);font-weight:700;margin-inline-start:8px}
.lbl{color:var(--mute);font-size:14px;margin-top:10px}
.lbl b{color:var(--ink)}
.trend{display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:600;padding:3px 10px;border-radius:999px;background:#1a1716;margin-top:14px}
.trend.up{color:#57d68d}.trend.down{color:var(--red2)}
.mini{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:22px}
.mini div{border-top:1px solid #2a2522;padding-top:10px}
.mini b{display:block;font-size:30px;line-height:1;font-weight:800}
.mini span{font-size:12px;color:var(--mute)}
.road .big{color:var(--ink)}
.meter{height:14px;border-radius:999px;background:#1c1917;overflow:hidden;margin:18px 0 8px;direction:ltr}
.meter i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--deep),var(--red))}
.mrow{display:flex;justify-content:space-between;font-size:12px;color:var(--mute);direction:ltr}

/* kpis */
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px 18px 14px;display:flex;flex-direction:column}
.kpi .h{display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--mute);font-size:13px;font-weight:600}
.kpi .ic{width:30px;height:30px;border-radius:10px;background:#1a1414;display:grid;place-items:center;flex:none}
.kpi .ic svg{width:16px;height:16px;fill:none;stroke:var(--red2);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.kpi b{font-size:44px;line-height:1;font-weight:800;margin:12px 0 8px}
.kpi p{margin:auto 0 0;font-size:12px;color:var(--dim);line-height:1.55}

/* cards */
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.grid.two{grid-template-columns:repeat(2,1fr)}
.card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:18px 18px 14px;display:flex;flex-direction:column}
.card.wide{grid-column:1/-1}
.ch{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:4px}
.ch h3{margin:0;font-size:16px;font-weight:700}
.ch .tag{font-size:11px;color:var(--mute);background:#181514;border:1px solid var(--line);padding:2px 9px;border-radius:999px;white-space:nowrap}
.hint{margin:0 0 14px;font-size:12.5px;color:var(--dim);line-height:1.6}
.top1{display:flex;align-items:baseline;gap:10px;margin:2px 0 12px;padding:12px 14px;border-radius:14px;background:linear-gradient(90deg,rgba(224,30,43,.16),rgba(224,30,43,.02))}
.top1 b{font-size:30px;line-height:1;font-weight:800}
.top1 span{font-size:14px;font-weight:600}
.top1 small{color:var(--mute);font-size:12px;margin-inline-start:auto}
.rows{display:flex;flex-direction:column;gap:9px}
.row{display:grid;grid-template-columns:22px 1fr auto auto;align-items:center;gap:8px;font-size:13.5px}
.row .ix{color:var(--dim);font-size:12px;font-variant-numeric:tabular-nums}
.row .nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row .n{font-variant-numeric:tabular-nums;font-weight:600}
.row .pc{color:var(--mute);font-size:12px;width:46px;text-align:left;font-variant-numeric:tabular-nums}
.row .bb{grid-column:2/-1;height:5px;border-radius:3px;background:#1c1917;margin-top:-4px;overflow:hidden}
.row .bb i{display:block;height:100%;border-radius:3px;background:var(--red)}
.row:nth-child(n+2) .bb i{background:#8f1d25}
.more{background:none;border:0;color:var(--mute);font:inherit;font-size:12.5px;cursor:pointer;padding:10px 0 0;text-align:start}
.more:hover{color:var(--ink)}
.empty{color:var(--dim);font-size:13.5px;padding:18px 0;text-align:center;border:1px dashed #262220;border-radius:14px}

/* charts */
.chart{position:relative;direction:ltr}
.chart svg{display:block;width:100%;height:auto;overflow:visible}
.chart .ax{fill:var(--dim);font:11px Inter,sans-serif}
.chart .gl{stroke:#1c1917}
.tip{position:absolute;pointer-events:none;background:#000;border:1px solid #2c2724;border-radius:12px;padding:8px 11px;font-size:12px;line-height:1.5;white-space:nowrap;transform:translate(-50%,-110%);opacity:0;transition:opacity .12s;direction:rtl;z-index:3}
.tip b{font-family:Inter,sans-serif}
.legend{display:flex;gap:16px;font-size:12px;color:var(--mute);margin-top:10px;flex-wrap:wrap}
.legend span{display:inline-flex;align-items:center;gap:6px}
.legend i{width:12px;height:12px;border-radius:4px;display:inline-block}
.split{display:flex;height:12px;border-radius:999px;overflow:hidden;background:#1c1917;margin:10px 0 8px;direction:rtl}
.split i{display:block;height:100%}
.facts{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px}
.facts div{background:#100e0d;border:1px solid var(--line);border-radius:14px;padding:10px 12px}
.facts b{display:block;font-size:24px;line-height:1.1;font-weight:800}
.facts span{font-size:12px;color:var(--mute)}

/* matches */
.mt{display:flex;flex-direction:column;gap:8px}
.m{display:grid;grid-template-columns:54px 1fr auto;gap:12px;align-items:center;background:#100e0d;border:1px solid var(--line);border-radius:14px;padding:10px 12px}
.m .dt{text-align:center;line-height:1}
.m .dt b{display:block;font-size:30px;font-weight:800}
.m .dt span{font-size:11px;color:var(--mute)}
.m .vs{font-weight:600;font-size:14px}
.m .vs small{display:block;font-weight:400;color:var(--mute);font-size:12px}
.pill{font-size:11.5px;padding:3px 10px;border-radius:999px;border:1px solid #2c2724;color:var(--mute);white-space:nowrap}
.pill.h{background:var(--red);border-color:var(--red);color:#fff}
.pill.g{background:#0f2a1b;border-color:#1d5a37;color:#7fe0a6}
.sc{font-size:26px;font-weight:800;direction:ltr}

/* bot */
.cmds{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
.cmd{background:#100e0d;border:1px solid var(--line);border-radius:14px;padding:10px 12px}
.cmd code{font:600 13px Inter,monospace;color:var(--red2);direction:ltr;display:inline-block}
.cmd p{margin:2px 0 0;font-size:12.5px;color:var(--mute);line-height:1.55}
.cmd.warn{border-color:#4a1d20}
.cmd.warn p b{color:var(--red2);font-weight:600}
.log{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:330px;overflow:auto}
.log li{display:grid;grid-template-columns:auto 1fr;gap:10px;font-size:12px;background:#100e0d;border-radius:10px;padding:7px 10px;direction:ltr;text-align:left}
.log time{color:var(--dim);font-family:Inter,monospace;white-space:nowrap}
.log span{color:#cfc9c1;word-break:break-word}
.status{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600}
.status i{width:9px;height:9px;border-radius:50%;background:var(--grn);box-shadow:0 0 0 4px rgba(31,157,92,.18)}
.status.off i{background:var(--gold);box-shadow:0 0 0 4px rgba(240,180,0,.16)}

/* help */
.help{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.help div{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px 16px}
.help h4{margin:0 0 4px;font-size:14px}
.help p{margin:0;font-size:13px;color:var(--mute);line-height:1.7}
footer{color:var(--dim);font-size:12px;padding:40px 0 50px;text-align:center}

/* login */
.login{max-width:400px;margin:14vh auto 0;background:radial-gradient(120% 120% at 100% 0%,rgba(224,30,43,.25),transparent 55%),var(--card);border:1px solid var(--line);border-radius:24px;padding:30px 26px;text-align:center}
.login .logo{font-size:52px}
.login h1{margin:8px 0 4px;font-size:20px}
.login p{color:var(--mute);font-size:13.5px;line-height:1.8;margin:6px 0 0}
.login input{width:100%;padding:13px 15px;border-radius:14px;border:1px solid #2a2522;background:#080707;color:var(--ink);font:inherit;margin:18px 0 10px;text-align:center}
.login input:focus{outline:none;border-color:var(--red)}
.login button{width:100%;padding:13px;border:0;border-radius:14px;background:var(--red);color:#fff;font:inherit;font-weight:700;cursor:pointer}
.err{color:var(--red2);font-size:13.5px;margin-top:10px}
code.inl{background:#1b1817;padding:1px 7px;border-radius:6px;direction:ltr;display:inline-block;font:12.5px Inter,monospace}
.skel{height:120px;border-radius:20px;background:linear-gradient(90deg,#0d0c0b,#161312,#0d0c0b);background-size:200% 100%;animation:sk 1.2s infinite}
@keyframes sk{to{background-position:-200% 0}}

@media (max-width:1000px){.kpis{grid-template-columns:repeat(2,1fr)}.grid{grid-template-columns:repeat(2,1fr)}.help{grid-template-columns:repeat(2,1fr)}}
@media (max-width:720px){.hero{grid-template-columns:1fr}.grid,.grid.two,.help,.cmds{grid-template-columns:1fr}.ttl,.upd{display:none}.kpi b{font-size:38px}.facts{grid-template-columns:repeat(3,1fr)}section{padding-top:34px}}
@media (max-width:420px){.kpis{grid-template-columns:1fr 1fr;gap:10px}.kpi{padding:14px}.kpi b{font-size:34px}.mini b{font-size:24px}}
</style>
</head>
<body>
<div id="app"></div>
<script>
const STATE="__STATE__";
const app=document.getElementById('app');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const f=n=>Number(n||0).toLocaleString('en');
const LOGO='<a class="logo" href="/" target="_blank" rel="noopener">CR<b>7</b></a>';

if(STATE==='nopass'){
 app.innerHTML='<div class="wrap"><div class="login">'+LOGO+'<h1>لوحة الأدمن</h1><p>ما فيه كلمة سر للوحة للحين. من لوحة Cloudflare افتح:<br>Workers ← cr7-goals ← Settings ← Variables and Secrets ← Add<br>النوع <b>Secret</b> والاسم <code class="inl">ADMIN_PASSWORD</code> والقيمة كلمة السر اللي تبيها، وبعدها حدّث الصفحة.</p></div></div>';
}else if(STATE==='out'){
 const wrong=new URLSearchParams(location.search).has('wrong');
 app.innerHTML='<div class="wrap"><form class="login" method="post" action="/admin/login">'+LOGO+'<h1>لوحة الأدمن</h1><p>أرقام الزوار والأهداف وبوت التلقرام في مكان واحد.</p><input type="password" name="password" placeholder="كلمة السر" autocomplete="current-password" required autofocus><button>دخول</button>'+(wrong?'<p class="err">كلمة السر غلط، جرّب مرة ثانية.</p>':'')+'</form></div>';
}else{
/* ---------- labels ---------- */
const MON=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'],WD=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const CN=(()=>{try{return new Intl.DisplayNames(['ar'],{type:'region'})}catch(e){return null}})(),LN=(()=>{try{return new Intl.DisplayNames(['ar'],{type:'language'})}catch(e){return null}})();
const flag=c=>/^[A-Z]{2}$/.test(c)?String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0))):'🌐';
const OS={iOS:'آيفون (iOS)',iPadOS:'آيباد (iPadOS)',Android:'أندرويد',Windows:'ويندوز',macOS:'ماك',Linux:'لينكس',ChromeOS:'كروم بوك',Other:'غير معروف'};
const DEV={Mobile:'📱 جوال',Tablet:'📲 تابلت',Desktop:'💻 كمبيوتر'};
const BR={'Instagram app':'داخل تطبيق إنستقرام','Facebook app':'داخل تطبيق فيسبوك','Snapchat app':'داخل تطبيق سناب','TikTok app':'داخل تطبيق تيك توك','Telegram app':'داخل تطبيق تلقرام','WhatsApp app':'داخل تطبيق واتساب','X app':'داخل تطبيق X','Samsung Internet':'سامسونج إنترنت',Other:'غير معروف'};
const SK={'no browser':'طلب بدون متصفح','script / app':'سكربت أو برنامج (مو متصفح)','cloudflare bot':'بوت معروف عند Cloudflare','other site':'طلب من موقع ثاني'};
const nice=(d,v)=>{
 if(v==='?')return 'غير معروف';
 if(d==='country'){const n=CN&&/^[A-Z]{2}$/.test(v)?CN.of(v):v;return flag(v)+' '+n}
 if(d==='city'){const m=v.match(/^(.*), ([A-Z]{2})$/);return m?flag(m[2])+' '+m[1]:v}
 if(d==='lang'){try{return LN?LN.of(v):v}catch(e){return v}}
 if(d==='hour'){const h=+v;return (h%12||12)+':00 '+(h<12?'ص':'م')}
 if(d==='os')return OS[v]||v;
 if(d==='device')return DEV[v]||v;
 if(d==='browser')return BR[v]||v;
 if(d==='page'||d==='viewpage')return v==='Arabic'?'🇸🇦 الصفحة العربية':v==='English'?'🇬🇧 الصفحة الإنجليزية':v;
 if(d==='ref')return v==='Direct'?'↩︎ مباشر (كتب الرابط أو من تطبيق)':v;
 if(d==='skipped')return SK[v]||('🤖 بوت: '+v);
 return v};
const LG={'ksa.1':'دوري روشن','afc.champions':'أبطال آسيا للنخبة','ksa.kings.cup':'كأس الملك','ksa.super_cup':'السوبر السعودي','uefa.nations':'دوري الأمم الأوروبية','fifa.worldq.uefa':'تصفيات كأس العالم','fifa.world':'كأس العالم','uefa.euroq':'تصفيات اليورو','uefa.euro':'اليورو','fifa.friendly':'ودية دولية','club.friendly':'ودية'};
const TN={hilal:'الهلال',nassr:'النصر',ittihad:'الاتحاد',ahli:'الأهلي',shabab:'الشباب',ettifaq:'الاتفاق',taawoun:'التعاون',taawon:'التعاون',fateh:'الفتح',fayha:'الفيحاء',khaleej:'الخليج',riyadh:'الرياض',okhdood:'الأخدود',akhdoud:'الأخدود',qadsiah:'القادسية',qadisiyah:'القادسية',kholood:'الخلود',hazem:'الحزم',hazm:'الحزم',damac:'ضمك',najma:'النجمة',neom:'نيوم',orobah:'العروبة',wehda:'الوحدة',raed:'الرائد',abha:'أبها',tai:'الطائي',wasl:'الوصل',gharafa:'الغرافة',sadd:'السد',duhail:'الدحيل',rayyan:'الريان',ain:'العين',sharjah:'الشارقة',shababalahli:'شباب الأهلي',wahda:'الوحدة',esteghlal:'استقلال طهران',persepolis:'بيرسبوليس',tractor:'تراكتور',sepahan:'سباهان',pakhtakor:'باختاكور',goa:'غوا',istiklol:'استقلول',portugal:'البرتغال',spain:'إسبانيا',france:'فرنسا',germany:'ألمانيا',italy:'إيطاليا',england:'إنجلترا',netherlands:'هولندا',belgium:'بلجيكا',croatia:'كرواتيا',denmark:'الدنمارك',poland:'بولندا',scotland:'اسكتلندا',ireland:'أيرلندا',republicofireland:'أيرلندا',hungary:'المجر',armenia:'أرمينيا',slovakia:'سلوفاكيا',slovenia:'سلوفينيا',sweden:'السويد',norway:'النرويج',switzerland:'سويسرا',austria:'النمسا',czechia:'التشيك',czechrepublic:'التشيك',turkey:'تركيا',turkiye:'تركيا',greece:'اليونان',serbia:'صربيا',georgia:'جورجيا',luxembourg:'لوكسمبورغ',iceland:'آيسلندا',finland:'فنلندا',wales:'ويلز',ukraine:'أوكرانيا',romania:'رومانيا',bosniaandherzegovina:'البوسنة والهرسك',liechtenstein:'ليختنشتاين',brazil:'البرازيل',argentina:'الأرجنتين',mexico:'المكسيك',usa:'أمريكا',unitedstates:'أمريكا',uruguay:'الأوروغواي',colombia:'كولومبيا',morocco:'المغرب',saudiarabia:'السعودية',japan:'اليابان',southkorea:'كوريا الجنوبية',ghana:'غانا',nigeria:'نيجيريا'};
const tn=o=>{const k=o.toLowerCase().normalize('NFD').replace(/[^a-z]/g,'');return TN[k]||TN[k.replace(/^al/,'')]||o};
const rd=t=>new Date((typeof t==='number'?t:Date.parse(t))+108e5);
const dayName=t=>{const d=rd(t);return WD[d.getUTCDay()]+' '+d.getUTCDate()+' '+MON[d.getUTCMonth()]};
const hm=t=>{const d=rd(t),h=d.getUTCHours();return (h%12||12)+':'+String(d.getUTCMinutes()).padStart(2,'0')+(h<12?' ص':' م')};
const isoDay=s=>{const [y,m,d]=s.split('-').map(Number);return d+' '+MON[m-1]};

/* ---------- icons ---------- */
const I={
 user:'<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg>',
 eye:'<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
 cal:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 sum:'<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
 ball:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 5h-5L8 10z"/></svg>',
 tg:'<svg viewBox="0 0 24 24"><path d="M21 4 3 11l6 2 2 6 3-4 5 4z"/></svg>',
 rep:'<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5"/></svg>',
 pages:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
 ext:'<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
 out:'<svg viewBox="0 0 24 24"><path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10"/></svg>'};

/* ---------- layout ---------- */
const SECTIONS=[['ov','نظرة عامة'],['vis','الزوار'],['src','من وين يجون'],['dev','أجهزتهم'],['time','متى يزورون'],['goals','الأهداف والمباريات'],['bot','بوت التلقرام'],['help','شرح الأرقام']];
let days=30,data=null;
app.innerHTML='<div class="top"><div class="wrap"><div class="bar1">'+LOGO+'<span class="ttl">لوحة الأدمن</span><span class="sp"></span><span class="upd" id="upd"></span><a class="btn" href="/" target="_blank" rel="noopener">'+I.ext+'الموقع</a><a class="btn" href="/admin/logout">'+I.out+'خروج</a></div>'+
 '<div class="bar2"><div class="seg" id="seg"><button data-d="1">اليوم</button><button data-d="7">7 أيام</button><button data-d="30" class="on">30 يوم</button><button data-d="0">من البداية</button></div><nav class="nav" id="nav">'+SECTIONS.map(([id,t])=>'<a href="#'+id+'">'+t+'</a>').join('')+'</nav></div></div></div>'+
 '<main class="wrap" id="body"><div class="hero"><div class="skel"></div><div class="skel"></div></div></main>';
document.getElementById('seg').onclick=e=>{const b=e.target.closest('button');if(!b)return;days=+b.dataset.d;[...document.querySelectorAll('#seg button')].forEach(x=>x.classList.toggle('on',x===b));load()};
const periodTxt=()=>days===1?'اليوم':days===0?'من بداية العدّ':'آخر '+days+' يوم';

/* ranked list card */
const LIMIT=6;
function ranked(d,rows,opt={}){
 rows=(rows||[]).filter(r=>r[1]>0);
 if(!rows.length)return '<div class="empty">ما فيه بيانات في هالفترة</div>';
 const tot=rows.reduce((a,r)=>a+r[1],0),max=rows[0][1],[tv,tn]=rows[0];
 const line=(r,i)=>'<div class="row"><span class="ix">'+(i+1)+'</span><span class="nm" title="'+esc(nice(d,r[0]))+'">'+esc(nice(d,r[0]))+'</span><span class="n">'+f(r[1])+'</span><span class="pc">'+(r[1]/tot*100).toFixed(r[1]/tot<.1?1:0)+'%</span><div class="bb"><i style="width:'+(r[1]/max*100)+'%"></i></div></div>';
 const id='r'+d;
 return '<div class="top1"><b class="num">'+(tn/tot*100).toFixed(0)+'%</b><span>'+esc(nice(d,tv))+'</span><small>الأكثر</small></div><div class="rows" id="'+id+'">'+rows.slice(0,LIMIT).map(line).join('')+'</div>'+
  (rows.length>LIMIT?'<button class="more" data-more="'+id+'" data-d="'+d+'">عرض الكل ('+rows.length+') ↓</button>':'')+
  '<template id="t'+id+'">'+rows.map(line).join('')+'</template>';
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-more]');if(!b)return;const id=b.dataset.more;document.getElementById(id).innerHTML=document.getElementById('t'+id).innerHTML;b.remove()});
const card=(t,hint,body,tag,cls='')=>'<div class="card '+cls+'"><div class="ch"><h3>'+t+'</h3>'+(tag?'<span class="tag">'+tag+'</span>':'')+'</div><p class="hint">'+hint+'</p>'+body+'</div>';
const kpi=(ic,t,v,p)=>'<div class="kpi"><div class="h">'+t+'<span class="ic">'+ic+'</span></div><b class="num">'+v+'</b><p>'+p+'</p></div>';
const head=(id,eb,t,p)=>'<section id="'+id+'"><div class="sh"><div><span class="eyebrow">'+eb+'</span><h2>'+t+'</h2>'+(p?'<p>'+p+'</p>':'')+'</div></div>';

/* daily chart (svg) */
function dailyChart(ds){
 if(!ds.length)return '<div class="empty">ما فيه بيانات في هالفترة</div>';
 const W=chartW(),H=W<600?220:280,pl=34,pr=8,pt=14,pb=28,n=ds.length;
 const max=Math.max(4,...ds.map(x=>Math.max(x.visitors,x.views)));
 const step=Math.pow(10,Math.floor(Math.log10(max))),top=Math.ceil(max/step)*step;
 const y=v=>pt+(H-pt-pb)*(1-v/top),bw=(W-pl-pr)/n,x=i=>pl+bw*i+bw/2;
 let g='';
 for(let k=0;k<=4;k++){const v=top*k/4,yy=y(v);g+='<line class="gl" x1="'+pl+'" x2="'+(W-pr)+'" y1="'+yy+'" y2="'+yy+'"/><text class="ax" x="'+(pl-6)+'" y="'+(yy+4)+'" text-anchor="end">'+f(Math.round(v))+'</text>'}
 const w=Math.max(3,Math.min(26,bw*.62));
 ds.forEach((d,i)=>{g+='<rect x="'+(x(i)-w/2)+'" y="'+y(d.visitors)+'" width="'+w+'" height="'+Math.max(1,y(0)-y(d.visitors))+'" rx="'+Math.min(5,w/3)+'" fill="url(#gr)"/>'});
 const pts=ds.map((d,i)=>x(i)+','+y(d.views)).join(' ');
 g+='<polyline points="'+pts+'" fill="none" stroke="#f4f1ec" stroke-opacity=".55" stroke-width="2" stroke-linejoin="round"/>';
 if(n<=45)ds.forEach((d,i)=>{g+='<circle cx="'+x(i)+'" cy="'+y(d.views)+'" r="3" fill="#050505" stroke="#f4f1ec" stroke-opacity=".7" stroke-width="1.5"/>'});
 const every=Math.ceil(n/Math.max(3,Math.floor(W/90)));
 ds.forEach((d,i)=>{if(i%every===0||i===n-1)g+='<text class="ax" x="'+x(i)+'" y="'+(H-8)+'" text-anchor="middle">'+d.day.slice(8)+'/'+d.day.slice(5,7)+'</text>'});
 ds.forEach((d,i)=>{g+='<rect class="hit" data-i="'+i+'" x="'+(pl+bw*i)+'" y="'+pt+'" width="'+bw+'" height="'+(H-pt-pb)+'" fill="transparent"/>'});
 return '<div class="chart" id="dch"><svg viewBox="0 0 '+W+' '+H+'"><defs><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4d58"/><stop offset="1" stop-color="#7a0c14"/></linearGradient></defs>'+g+'</svg><div class="tip" id="dtip"></div></div><div class="legend"><span><i style="background:linear-gradient(#ff4d58,#7a0c14)"></i>زوار (كل شخص مرة باليوم)</span><span><i style="background:transparent;border:2px solid #b9b3ab;border-radius:50%"></i>مشاهدات (كل فتحة صفحة)</span></div>';
}
function hookDaily(ds){
 const c=document.getElementById('dch');if(!c)return;const tip=document.getElementById('dtip'),svg=c.querySelector('svg');
 const show=e=>{const r=e.target.closest('.hit');if(!r){tip.style.opacity=0;return}const d=ds[+r.dataset.i],b=svg.getBoundingClientRect(),cb=c.getBoundingClientRect();
  const bx=r.getBoundingClientRect();tip.innerHTML=esc(isoDay(d.day))+'<br><b>'+f(d.visitors)+'</b> زائر · <b>'+f(d.views)+'</b> مشاهدة';tip.style.left=(bx.left+bx.width/2-cb.left)+'px';tip.style.top=(e.clientY-cb.top)+'px';tip.style.opacity=1};
 c.addEventListener('mousemove',show);c.addEventListener('click',show);
 c.addEventListener('mouseleave',()=>tip.style.opacity=0);
}
const chartW=()=>Math.max(300,(document.getElementById('body').clientWidth||1000)-40);
/* hours chart */
function hourChart(rows){
 const m=Object.fromEntries((rows||[]).map(r=>[+r[0],r[1]]));const vals=[...Array(24)].map((_,h)=>m[h]||0),max=Math.max(1,...vals);
 if(!vals.some(Boolean))return '<div class="empty">ما فيه بيانات في هالفترة</div>';
 const W=chartW(),H=W<600?170:210,pb=26,bw=W/24,lab=W<600?6:3;let g='';
 vals.forEach((v,h)=>{const hh=(H-pb-8)*v/max,on=v===max;g+='<rect x="'+(h*bw+bw*.18)+'" y="'+(H-pb-hh)+'" width="'+(bw*.64)+'" height="'+Math.max(2,hh)+'" rx="4" fill="'+(on?'#ff4d58':'#5a141a')+'"><title>'+(h%12||12)+':00 '+(h<12?'ص':'م')+' — '+v+'</title></rect>';if(h%lab===0)g+='<text class="ax" x="'+(h*bw+bw/2)+'" y="'+(H-6)+'" text-anchor="middle">'+(h%12||12)+(h<12?'ص':'م')+'</text>'});
 const peak=vals.indexOf(max);
 return '<div class="top1"><b class="num">'+(peak%12||12)+':00</b><span>'+(peak<12?'الصبح':'المساء')+' هو أكثر وقت</span><small>بتوقيت السعودية</small></div><div class="chart"><svg viewBox="0 0 '+W+' '+H+'">'+g+'</svg></div>';
}

/* ---------- render ---------- */
function render(){
 const {visits:v,bot:b}=data,g=b.goals,ds=v.days;
 const sumV=ds.reduce((a,x)=>a+x.visitors,0),sumP=ds.reduce((a,x)=>a+x.views,0),avg=ds.length?Math.round(sumV/ds.length):0;
 const best=ds.reduce((a,x)=>!a||x.visitors>a.visitors?x:a,null);
 const yest=ds.length>1?ds[ds.length-2]:null,today=ds.find(x=>x.day===v.today)||{visitors:v.todayVisitors,views:v.todayViews};
 const diff=yest?today.visitors-yest.visitors:null;
 const left=Math.max(0,1000-g.total),pct=Math.min(100,g.total/10);
 const ar=b.subsByLang.ar||0,en=b.subsByLang.en||0,subs=b.subscribers||0;
 const live=(b.next||[]).find(m=>m.kickoff<=Date.now()+5*60e3&&m.kickoff>=Date.now()-3*3600e3);
 const M=b.matches||{next:[],past:[]};
 let h='';
 /* hero */
 h+='<div class="hero" id="ov">'+
  '<div class="panel red"><span class="eyebrow">زوار اليوم</span><span class="big num">'+f(today.visitors)+'<small>زائر</small></span>'+
  '<div class="lbl"><b>'+f(today.views)+'</b> مشاهدة اليوم · كل زائر ينحسب مرة وحدة في اليوم</div>'+
  (diff!==null?'<span class="trend '+(diff>=0?'up':'down')+'">'+(diff>=0?'▲ ':'▼ ')+f(Math.abs(diff))+' عن أمس ('+f(yest.visitors)+')</span>':'')+
  '<div class="mini"><div><b class="num">'+f(sumV)+'</b><span>زوار '+periodTxt()+'</span></div><div><b class="num">'+f(avg)+'</b><span>متوسط باليوم</span></div><div><b class="num">'+f(v.total)+'</b><span>كل الزوار من البداية</span></div></div></div>'+
  '<div class="panel road"><span class="eyebrow">الطريق إلى 1000</span><span class="big num">'+f(g.total)+'<small>هدف</small></span>'+
  '<div class="meter"><i style="width:'+pct+'%"></i></div><div class="mrow"><span>0</span><span>'+pct.toFixed(1)+'%</span><span>1000</span></div>'+
  '<div class="lbl">باقي <b>'+f(left)+'</b> '+(left===1?'هدف':left===2?'هدفين':left<=10?'أهداف':'هدف')+' · آخر تحديث للعدد '+esc(g.asof?isoDay(g.asof):'-')+'</div>'+
  '<div class="mini"><div><b class="num">'+f(g.por)+'</b><span>مع البرتغال</span></div><div><b class="num">'+f(g.nas)+'</b><span>مع النصر</span></div><div><b class="num">'+f(subs)+'</b><span>مشترك بالبوت</span></div></div></div></div>';
 /* kpis */
 h+='<section style="padding-top:16px"><div class="kpis">'+
  kpi(I.user,'زوار '+periodTxt(),f(sumV),'عدد الأشخاص اللي فتحوا الموقع. الشخص ينحسب مرة وحدة في اليوم حتى لو فتحه كذا مرة.')+
  kpi(I.eye,'مشاهدات '+periodTxt(),f(sumP),'كل مرة تنفتح فيها صفحة (عربي أو إنجليزي)، حتى لو نفس الشخص رجع.')+
  kpi(I.rep,'مشاهدات لكل زائر',sumV?(sumP/sumV).toFixed(1):'0','متوسط كم مرة يفتح الزائر الموقع. فوق 1.5 يعني الناس ترجع للموقع.')+
  kpi(I.cal,'أفضل يوم',best?f(best.visitors):'0',best?'كان يوم '+esc(isoDay(best.day))+'. غالباً يكون يوم مباراة أو هدف.':'ما فيه بيانات للحين.')+
  '</div></section>';
 /* visitors */
 h+=head('vis','الزوار','الزوار والمشاهدات <em>كل يوم</em>','الأعمدة الحمراء = الزوار، والخط الأبيض = المشاهدات. مرّر الماوس (أو اضغط) على أي يوم عشان تشوف أرقامه.')+
  '<div class="grid two"><div class="card wide">'+dailyChart(ds)+'</div>'+
  card('الصفحات','أي نسخة من الموقع يفتحون أكثر، العربية ولا الإنجليزية (بالزوار).',ranked('page',v.dims.page),periodTxt())+
  card('المشاهدات لكل صفحة','نفس اللي فوق بس بعدد المشاهدات، يعني لو الزائر فتح الصفحة كذا مرة تنحسب كلها.',ranked('viewpage',v.dims.viewpage),periodTxt())+
  '</div></section>';
 /* sources */
 h+=head('src','المصادر','من وين <em>يجون</em> الزوار','الدولة والمدينة من Cloudflare، و"جاي من وين" هو الموقع أو التطبيق اللي ضغطوا فيه رابطك.')+
  '<div class="grid two">'+
  card('جاي من وين','"مباشر" يعني كتب الرابط بنفسه، أو فتحه من واتساب أو تلقرام (هذي التطبيقات ما تقول إنها المصدر).',ranked('ref',v.dims.ref),periodTxt())+
  card('الدولة','من أي دولة يفتحون الموقع، حسب مكان الاتصال بالإنترنت.',ranked('country',v.dims.country),periodTxt())+
  card('المدينة','تقريبية، لأنها مأخوذة من مزوّد الإنترنت مو من GPS.',ranked('city',v.dims.city),periodTxt())+
  card('لغة الجهاز','لغة جوال أو كمبيوتر الزائر. تساعدك تعرف إذا تركز على العربي ولا الإنجليزي.',ranked('lang',v.dims.lang),periodTxt())+
  '</div></section>';
 /* devices */
 h+=head('dev','الأجهزة','وش <em>يستخدمون</em>','عشان تعرف وين تجرّب الموقع أكثر شي.')+
  '<div class="grid">'+
  card('نوع الجهاز','جوال أو تابلت أو كمبيوتر.',ranked('device',v.dims.device),periodTxt())+
  card('نظام التشغيل','آيفون، أندرويد، ويندوز…',ranked('os',v.dims.os),periodTxt())+
  card('المتصفح','"داخل تطبيق" يعني فتح الرابط من داخل إنستقرام أو سناب أو غيرها بدون ما يطلع للمتصفح.',ranked('browser',v.dims.browser),periodTxt())+
  '</div></section>';
 /* time */
 h+=head('time','الأوقات','متى <em>يزورون</em>','كل الأوقات بتوقيت السعودية. أفضل وقت تنشر فيه رابط الموقع هو قبل أكثر ساعة زحمة بشوي.')+
  '<div class="grid two"><div class="card wide">'+hourChart(v.dims.hour)+'</div>'+
  card('زيارات ما انحسبت','طلبات وصلت للعداد بس ما انحسبت لأنها مو من شخص حقيقي (بوتات قوقل وواتساب لما تسوي معاينة للرابط وغيرها). وجودها طبيعي.',ranked('skipped',v.dims.skipped),periodTxt(),'wide')+
  '</div></section>';
 /* goals & matches */
 const mrow=(m,past)=>{const d=rd(m.date);return '<div class="m"><div class="dt"><b class="num">'+d.getUTCDate()+'</b><span>'+MON[d.getUTCMonth()]+'</span></div><div class="vs">'+(m.team==='por'?'البرتغال':'النصر')+' ضد '+esc(tn(m.opp))+'<small>'+esc(LG[m.league]||m.leagueName||'')+' · '+WD[d.getUTCDay()]+' '+hm(m.date)+' · '+(m.home==1?'على أرضه':m.home==2?'أرض محايدة':'خارج أرضه')+'</small></div>'+
  (past?'<div style="text-align:center"><div class="sc num">'+m.us+'–'+m.them+'</div>'+(m.nums&&m.nums.length?'<span class="pill g">الهدف '+m.nums.join('، ')+'</span>':'<span class="pill">ما سجل</span>')+'</div>':'<span class="pill'+(m.home==1?' h':'')+'">'+(m.home==1?'على أرضه':m.home==2?'محايد':'خارج أرضه')+'</span>')+'</div>'};
 const lastG=g.last;
 h+=head('goals','الأهداف','الأهداف <em>والمباريات</em>','كل شي هنا يتحدث تلقائياً من ESPN. السيرفر يشيك كل دقيقة وقت المباريات، والهدف ينحسب بعد ما يثبت 3 دقايق (عشان الـ VAR).')+
  '<div class="grid two">'+
  card('المباراة الحين',live?'فيه مباراة شغالة أو قريبة، والسيرفر يتابعها كل دقيقة.':'ما فيه مباراة الحين. السيرفر يبدأ يتابع قبل كل مباراة بـ 5 دقايق.',
   '<div class="status'+(live?'':' off')+'"><i></i>'+(live?'يتابع مباراة الحين':'بانتظار المباراة الجاية')+'</div>'+
   (lastG&&lastG.total?'<div class="facts"><div><b class="num">'+f(lastG.total)+'</b><span>آخر هدف انحسب</span></div><div><b class="num">'+esc(lastG.minute||'-')+'</b><span>الدقيقة</span></div><div><b style="font-size:15px">'+(lastG.at?esc(dayName(lastG.at)):'-')+'</b><span>متى انحسب</span></div></div>'+(lastG.score?'<p class="hint" style="margin:10px 0 0">'+esc(lastG.score)+'</p>':''):'<p class="hint" style="margin:12px 0 0">ما انحسب أي هدف تلقائي للحين.</p>'))+
  card('المباريات الجاية','آخر 5 مباريات بالجدول (النصر والبرتغال)، والوقت بتوقيت السعودية.',M.next&&M.next.length?'<div class="mt">'+M.next.map(m=>mrow(m,false)).join('')+'</div>':'<div class="empty">ما وصل جدول من ESPN للحين</div>')+
  card('آخر النتائج','آخر 5 مباريات انلعبت، ورقم كل هدف سجله الدون فيها.',M.past&&M.past.length?'<div class="mt">'+M.past.map(m=>mrow(m,true)).join('')+'</div>':'<div class="empty">ما وصلت نتائج من ESPN للحين</div>','','wide')+
  '</div></section>';
 /* bot */
 h+=head('bot','التلقرام','بوت <em>التنبيهات</em>','@CR7roadto1000Bot يرسل رسالة خاصة لكل مشترك أول ما يثبت هدف للدون.')+
  '<div class="grid two">'+
  card('المشتركين','كل اللي ضغطوا Start في البوت ولسا ما وقفوه. اللي يحظر البوت ينشال تلقائياً.',
   '<div class="top1"><b class="num">'+f(subs)+'</b><span>مشترك</span><small>'+(b.queued?f(b.queued)+' رسالة بالانتظار':'ما فيه رسائل معلّقة')+'</small></div>'+
   '<div class="split">'+(subs?'<i style="width:'+(ar/subs*100)+'%;background:var(--red)"></i><i style="width:'+(en/subs*100)+'%;background:#5c5650"></i>':'')+'</div>'+
   '<div class="legend"><span><i style="background:var(--red)"></i>عربي '+f(ar)+'</span><span><i style="background:#5c5650"></i>إنجليزي '+f(en)+'</span></div>')+
  card('أوامر الأدمن في البوت','تكتبها في محادثتك مع البوت. تشتغل لحسابك بس.',
   '<div class="cmds">'+
   [['/stats','يعرض عدد المشتركين والعدد الحالي.'],['/test','يرسل لك أنت بس رسالة تجربة بشكل التنبيه.'],['/set 990','يغيّر العدد الكلي يدوي (بدون ما يرسل لأحد).'],['/asof 2026-12-16','يغيّر تاريخ "آخر تحديث" اللي تحت بالموقع.'],['/undo','يرجّع آخر هدف انضاف (لو انحسب غلط).'],['/goal','يضيف هدف ويرسل تنبيه <b>لكل المشتركين</b>. لا تستخدمه للتجربة.',1]]
    .map(([c,p,w])=>'<div class="cmd'+(w?' warn':'')+'"><code>'+c+'</code><p>'+p+'</p></div>').join('')+'</div>')+
  card('سجل السيرفر','آخر الأحداث: تحديث الجداول، الأهداف، أخطاء ESPN أو التلقرام. الوقت بتوقيت السعودية.',
   b.log&&b.log.length?'<ul class="log">'+b.log.map(x=>'<li><time>'+esc(rd(x.t).toISOString().slice(5,16).replace('T',' '))+'</time><span>'+esc(x.msg)+'</span></li>').join('')+'</ul>':'<div class="empty">السجل فاضي، يعني ما صار شي غريب</div>','','wide')+
  '</div></section>';
 /* help */
 h+=head('help','مساعدة','وش تعني <em>الأرقام</em>','')+
  '<div class="help">'+
  [['زائر','شخص فتح الموقع في يوم. لو رجع نفس اليوم ما ينحسب مرة ثانية، وبكرة ينحسب من جديد. ما نحفظ أي IP، بس بصمة مشفّرة تنمسح آخر اليوم.'],
   ['مشاهدة','كل فتحة لصفحة من الموقع. دايماً أكثر أو تساوي الزوار.'],
   ['كل الزوار من البداية','مجموع الزوار من أول يوم اشتغل فيه العداد.'],
   ['الفترة','الأزرار فوق (اليوم، 7 أيام، 30 يوم، من البداية) تغيّر كل الأرقام والقوائم في الصفحة.'],
   ['زياراتك أنت','وأنت مسجل دخول في اللوحة، زياراتك للموقع ما تنحسب عشان ما تخرب الأرقام.'],
   ['التحديث','الصفحة تحدّث نفسها كل دقيقة. التفاصيل (الدولة، الجهاز…) تنجمع من '+esc(v.statsSince?isoDay(v.statsSince):'اليوم')+'.']]
   .map(([t,p])=>'<div><h4>'+t+'</h4><p>'+p+'</p></div>').join('')+'</div></section>'+
  '<footer>لوحة خاصة، محركات البحث ما تشوفها · CR7 Goals</footer>';
 document.getElementById('body').innerHTML=h;
 hookDaily(ds);
 document.getElementById('upd').textContent='آخر تحديث '+hm(Date.now());
 spy();
}
/* highlight the section in view */
let obs;
function spy(){
 if(obs)obs.disconnect();const links=[...document.querySelectorAll('#nav a')];
 obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+e.target.id))}),{rootMargin:'-45% 0px -50% 0px'});
 SECTIONS.forEach(([id])=>{const el=document.getElementById(id);if(el)obs.observe(el)});
}
async function load(){
 try{
  const r=await fetch('/admin/data?days='+days,{cache:'no-store'});if(r.status===401){location.reload();return}
  data=await r.json();render();
 }catch(e){document.getElementById('upd').textContent='تعذّر التحديث، بيحاول مرة ثانية'}
}
let rw=innerWidth;addEventListener('resize',()=>{if(data&&Math.abs(innerWidth-rw)>40){rw=innerWidth;clearTimeout(window._rt);window._rt=setTimeout(render,200)}});
load();setInterval(()=>{if(!document.hidden)load()},60000);
}
</script>
</body>
</html>
`;
