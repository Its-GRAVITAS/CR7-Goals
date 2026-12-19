// The /admin page: one HTML file served by the Worker. __STATE__ is replaced with nopass, out or in.
// Four tabs, one shown at a time: visitor stats, Telegram bot (control, goal + cancel messages, log), goals (numbers, a video + second for each goal, matches), site (banner, visitor counter, ESPN refresh).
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
html{scroll-behavior:smooth;scroll-padding-top:170px}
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
.bar2{height:58px}.bar2 .sp{flex:1}
.tabs{display:flex;gap:6px;flex:none}
.tabs button{display:inline-flex;align-items:center;gap:8px;background:none;border:1px solid var(--line);color:var(--mute);font:inherit;font-size:14px;font-weight:600;padding:8px 16px;border-radius:999px;cursor:pointer;white-space:nowrap;transition:color .2s,background .2s,border-color .2s}
.tabs button svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.tabs button:hover{color:var(--ink);border-color:#3a3430}
.tabs button.on{background:var(--red);border-color:var(--red);color:#fff}
.bar3 .sp{flex:1;min-width:12px}.bar3 .seg button{padding:3px 11px;font-size:12px}.tabs .ts{display:none}
.bar3{display:flex;align-items:center;gap:8px;height:46px;overflow-x:auto;scrollbar-width:none;border-top:1px solid var(--line)}.bar3::-webkit-scrollbar{display:none}
.tab{display:none}.tab.on{display:block}
.hero.one{grid-template-columns:1fr}
@media (max-width:720px){.tabs{flex:1}.tabs button{flex:1;justify-content:center;padding:8px 6px;font-size:13.5px;gap:6px}.tabs button svg{width:15px;height:15px}.tabs .tl{display:none}.tabs .ts{display:inline}.bar3 .seg{order:-1}.bar3 .sp{display:none}}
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

/* goal message editor */
.dseg{flex-wrap:wrap;border-radius:16px}
.dseg button{padding:7px 14px}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}
.chip{background:#141210;border:1px solid var(--line);color:var(--mute);font:inherit;font-size:12px;border-radius:999px;padding:4px 10px 4px 12px;cursor:pointer;display:inline-flex;gap:6px;align-items:center}
.chip:hover{border-color:var(--red);color:var(--ink)}
.chip code{font:600 12px Inter,monospace;color:var(--red2);direction:ltr}
.mgrid{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.mbox{display:flex;flex-direction:column;gap:10px}
.mh{display:flex;justify-content:space-between;align-items:center}
.mh h4{margin:0;font-size:14px}
.lnk{background:none;border:0;color:var(--mute);font:inherit;font-size:12px;cursor:pointer;text-decoration:underline}
.lnk:hover{color:var(--ink)}
textarea{width:100%;min-height:170px;resize:vertical;background:#080707;border:1px solid #2a2522;border-radius:14px;color:var(--ink);font:14px/1.7 "Noto Sans Arabic",Inter,sans-serif;padding:12px 14px}
textarea:focus{outline:none;border-color:var(--red)}
.pv{background:#0e1621;border-radius:14px;padding:12px}
.pvl{display:block;font-size:11px;color:#6b7c8f;margin-bottom:8px}
.bub{background:#182533;color:#f5f5f5;border-radius:12px 12px 12px 4px;padding:9px 12px;font-size:14px;line-height:1.55;white-space:pre-wrap;word-break:break-word;max-width:420px}
.bub[dir=rtl]{border-radius:12px 12px 4px 12px;margin-inline-start:auto;margin-inline-end:0}
.mact{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:16px}
.btn.pri{background:var(--red);border-color:var(--red);color:#fff;font-weight:700;padding:9px 22px}
.mst{font-size:13px}.mst.ok{color:#57d68d}.mst.bad{color:var(--gold)}
.ctl .ch h3{display:flex;align-items:center;gap:8px}.ctl .ch h3 svg{width:17px;height:17px;flex:none;fill:none;stroke:var(--red2);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.now{font-size:13px;color:var(--mute);background:#100e0d;border:1px solid var(--line);border-radius:12px;padding:9px 12px;margin-bottom:12px;line-height:1.8}.now b{color:var(--ink);font-size:15px}
.fgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.fgrid.two{grid-template-columns:2fr 1fr}.fgrid.one{grid-template-columns:1fr}
.fld{display:flex;flex-direction:column;gap:5px;min-width:0}.fld span{font-size:12px;color:var(--mute)}
.fld input{width:100%;min-width:0;background:#080707;border:1px solid #2a2522;border-radius:12px;color:var(--ink);font:15px Inter,"Noto Sans Arabic",sans-serif;padding:9px 11px;color-scheme:dark}
.fld input:focus,textarea:focus{outline:none;border-color:var(--red)}
.tseg{align-self:flex-start;margin-bottom:12px}
.ctl .mact{margin-top:auto;padding-top:14px;flex-wrap:wrap}
.btn.ghost{background:none}.btn:disabled{opacity:.5;cursor:wait}
.cnt{font-size:12px;color:var(--dim)}
.ctl .tag.on{color:#fff;background:var(--red);border-color:var(--red)}
.clist{margin-top:6px}
.msel{width:100%;min-width:0;background:#080707;border:1px solid #2a2522;border-radius:12px;color:var(--ink);font:15px Inter,"Noto Sans Arabic",sans-serif;padding:9px 11px;color-scheme:dark}
.crow{display:grid;grid-template-columns:62px minmax(110px,1fr) minmax(190px,2.4fr) 150px auto auto;gap:8px;align-items:center;padding:10px 0;border-top:1px solid var(--line)}
.crow .cn{font-size:20px;font-weight:800;color:var(--ink)}.crow.has .cn{color:var(--red)}
.crow .cm{font-size:12.5px;color:var(--mute);line-height:1.5;min-width:0}.crow .cm b{display:block;color:var(--ink);font-weight:600}
.crow input{width:100%;min-width:0;background:#080707;border:1px solid #2a2522;border-radius:12px;color:var(--ink);font:14px Inter,"Noto Sans Arabic",sans-serif;padding:8px 10px;color-scheme:dark}
.crow input:focus{outline:none;border-color:var(--red)}
.crow .btn{white-space:nowrap;justify-content:center}.crow .ctry[hidden]{display:inline-flex;visibility:hidden}
.crow .mst{grid-column:3/-1;grid-row:2;font-size:12.5px}.crow .mst:empty{display:none}
.clips .mact{margin-top:12px}
@media (max-width:720px){.crow{grid-template-columns:54px 1fr auto auto}.crow .cm{grid-column:2/-1}.crow .cu{grid-column:1/-1}.crow .cs{grid-column:1/3}.crow .mst{grid-column:1/-1;grid-row:auto}}
.links{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)}
@media (max-width:720px){.fgrid{grid-template-columns:repeat(2,1fr)}.fgrid.two{grid-template-columns:1fr}}
@media (max-width:720px){.mgrid{grid-template-columns:1fr}}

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
 out:'<svg viewBox="0 0 24 24"><path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10"/></svg>',
 num:'<svg viewBox="0 0 24 24"><path d="M9 4 7 20M17 4l-2 16M4 9h16M3 15h16"/></svg>',
 bell:'<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/></svg>',
 send:'<svg viewBox="0 0 24 24"><path d="M21 4 3 11l6 2 2 6 3-4 5 4z"/></svg>',
 flag:'<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
 globe:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>'};

/* ---------- layout ---------- */
const TABS=[
 ['visits','إحصائيات الزوار','user','الزوار',[['vtop','الملخص'],['vis','كل يوم'],['src','من وين يجون'],['dev','أجهزتهم'],['time','متى يزورون'],['help','شرح الأرقام']]],
 ['bot','بوت التلقرام','tg','البوت',[['btop','المشتركين'],['bctl','التحكم بالبوت'],['msg','رسالة الهدف والإلغاء'],['bcmd','الأوامر والسجل']]],
 ['goals','الأهداف','ball','الأهداف',[['stop','العداد'],['snum','التحكم بالأرقام'],['clips','فيديو الأهداف'],['goals','المباريات']]],
 ['site','الموقع','globe','الموقع',[['sweb','الموقع والإعلانات']]]];
let tab=(TABS.find(t=>'#'+t[0]===location.hash)||TABS.find(t=>t[0]===localStorage.getItem('cr7tab'))||TABS[0])[0];
let days=30,data=null;
app.innerHTML='<div class="top"><div class="wrap"><div class="bar1">'+LOGO+'<span class="ttl">لوحة الأدمن</span><span class="sp"></span><span class="upd" id="upd"></span><a class="btn" href="/" target="_blank" rel="noopener">'+I.ext+'الموقع</a><a class="btn" href="/admin/logout">'+I.out+'خروج</a></div>'+
 '<div class="bar2"><nav class="tabs" id="tabs">'+TABS.map(([id,t,ic,sh])=>'<button data-tab="'+id+'">'+I[ic]+'<span class="tl">'+t+'</span><span class="ts">'+sh+'</span></button>').join('')+'</nav></div>'+
 '<div class="bar3"><nav class="nav" id="nav"></nav><span class="sp"></span><div class="seg" id="seg"><button data-d="1">اليوم</button><button data-d="7">7 أيام</button><button data-d="30" class="on">30 يوم</button><button data-d="0">من البداية</button></div></div></div></div>'+
 '<main class="wrap" id="body"><div class="hero"><div class="skel"></div><div class="skel"></div></div></main>';
document.getElementById('seg').onclick=e=>{const b=e.target.closest('button');if(!b)return;days=+b.dataset.d;[...document.querySelectorAll('#seg button')].forEach(x=>x.classList.toggle('on',x===b));load()};
function setTab(t,scroll){
 tab=t;localStorage.setItem('cr7tab',t);history.replaceState(null,'','#'+t);
 document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
 document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('on',x.dataset.tab===t));
 document.getElementById('seg').style.display=t==='visits'?'':'none';
 document.getElementById('nav').innerHTML=TABS.find(x=>x[0]===t)[4].map(([id,n])=>'<a href="#" data-go="'+id+'">'+n+'</a>').join('');
 if(scroll)scrollTo({top:0,behavior:'instant'});
 spy();
}
document.getElementById('tabs').onclick=e=>{const b=e.target.closest('button');if(b)setTab(b.dataset.tab,true)};
document.getElementById('nav').onclick=e=>{const a=e.target.closest('[data-go]');if(!a)return;e.preventDefault();const el=document.getElementById(a.dataset.go);if(el)el.scrollIntoView({behavior:'smooth'})};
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
 let h='',hv='',hb='',hs='',hg='';
 /* heroes: one big panel at the top of each tab */
 hv+='<div class="hero one" id="vtop">'+
  '<div class="panel red"><span class="eyebrow">زوار اليوم</span><span class="big num">'+f(today.visitors)+'<small>زائر</small></span>'+
  '<div class="lbl"><b>'+f(today.views)+'</b> مشاهدة اليوم · كل زائر ينحسب مرة وحدة في اليوم</div>'+
  (diff!==null?'<span class="trend '+(diff>=0?'up':'down')+'">'+(diff>=0?'▲ ':'▼ ')+f(Math.abs(diff))+' عن أمس ('+f(yest.visitors)+')</span>':'')+
  '<div class="mini"><div><b class="num">'+f(sumV)+'</b><span>زوار '+periodTxt()+'</span></div><div><b class="num">'+f(avg)+'</b><span>متوسط باليوم</span></div><div><b class="num">'+f(v.total)+'</b><span>كل الزوار من البداية</span></div></div></div></div>';
 hg+='<div class="hero one" id="stop">'+
  '<div class="panel road"><span class="eyebrow">الطريق إلى 1000</span><span class="big num">'+f(g.total)+'<small>هدف</small></span>'+
  '<div class="meter"><i style="width:'+pct+'%"></i></div><div class="mrow"><span>0</span><span>'+pct.toFixed(1)+'%</span><span>1000</span></div>'+
  '<div class="lbl">باقي <b>'+f(left)+'</b> '+(left===1?'هدف':left===2?'هدفين':left<=10?'أهداف':'هدف')+' · آخر تحديث للعدد '+esc(g.asof?isoDay(g.asof):'-')+'</div>'+
  '<div class="mini"><div><b class="num">'+f(g.por)+'</b><span>مع البرتغال</span></div><div><b class="num">'+f(g.nas)+'</b><span>مع النصر</span></div><div><b class="num">'+f(g.total-g.por)+'</b><span>مع الأندية</span></div></div></div></div>';
 hb+='<div class="hero one" id="btop">'+
  '<div class="panel red"><span class="eyebrow">مشتركين البوت</span><span class="big num">'+f(subs)+'<small>مشترك</small></span>'+
  '<div class="split" style="margin:14px 0 10px">'+(subs?'<i style="width:'+(ar/subs*100)+'%;background:#fff"></i><i style="width:'+(en/subs*100)+'%;background:rgba(255,255,255,.35)"></i>':'')+'</div>'+
  '<div class="lbl">@CR7roadto1000Bot يرسل رسالة خاصة لكل مشترك أول ما يثبت هدف للدون. اللي يحظر البوت ينشال تلقائياً.</div>'+
  '<div class="mini"><div><b class="num">'+f(ar)+'</b><span>بالعربي</span></div><div><b class="num">'+f(en)+'</b><span>بالإنجليزي</span></div><div><b class="num">'+f(b.queued)+'</b><span>رسالة بالانتظار</span></div></div></div></div>';
 /* kpis */
 hv+='<section style="padding-top:16px"><div class="kpis">'+
  kpi(I.user,'زوار '+periodTxt(),f(sumV),'عدد الأشخاص اللي فتحوا الموقع. الشخص ينحسب مرة وحدة في اليوم حتى لو فتحه كذا مرة.')+
  kpi(I.eye,'مشاهدات '+periodTxt(),f(sumP),'كل مرة تنفتح فيها صفحة (عربي أو إنجليزي)، حتى لو نفس الشخص رجع.')+
  kpi(I.rep,'مشاهدات لكل زائر',sumV?(sumP/sumV).toFixed(1):'0','متوسط كم مرة يفتح الزائر الموقع. فوق 1.5 يعني الناس ترجع للموقع.')+
  kpi(I.cal,'أفضل يوم',best?f(best.visitors):'0',best?'كان يوم '+esc(isoDay(best.day))+'. غالباً يكون يوم مباراة أو هدف.':'ما فيه بيانات للحين.')+
  '</div></section>';
 /* control panel + goal message editor (kept across refreshes) */
 hg+=head('snum','التحكم','الأرقام <em>والأهداف</em>','العدد اللي يطلع للناس في الموقع، وإضافة أو إلغاء هدف بنفسك. أي زر يرسل رسائل للمشتركين يسألك قبل.')+'<div id="slotA"></div></section>';
 hg+=head('clips','الفيديو','فيديو <em>كل هدف</em>','لكل هدف خانة: رابط اليوتيوب والثانية اللي فيها الهدف. أول ما يسجل الدون هدف جديد تنضاف خانته هنا لحالها، والروابط اللي حفظتها قبل تبقى زي ما هي.')+'<div id="slotD"></div></section>';
 hs+=head('sweb','الموقع','الموقع <em>والإعلانات</em>','الشريط الأحمر اللي فوق الموقع، وإظهار أو إخفاء عداد الزوار، وتحديث المباريات من ESPN، وروابط سريعة.')+'<div id="slotB"></div></section>';
 hb+=head('bctl','التحكم','التحكم <em>بالبوت</em>','إيقاف التنبيهات مؤقتاً، والرسائل المعلّقة، ورسالة جماعية لكل المشتركين.')+'<div id="slotC"></div></section>';
 hb+=head('msg','التحكم','رسالة <em>الهدف</em>','عدّل نص رسالة الهدف ورسالة إلغاء الهدف اللي تنرسل للمشتركين، وكم ينتظر السيرفر قبل ما يرسل. التغيير يمشي على الهدف الجاي مباشرة.')+'<div id="msgslot"></div></section>';
 /* visitors */
 hv+=head('vis','الزوار','الزوار والمشاهدات <em>كل يوم</em>','الأعمدة الحمراء = الزوار، والخط الأبيض = المشاهدات. مرّر الماوس (أو اضغط) على أي يوم عشان تشوف أرقامه.')+
  '<div class="grid two"><div class="card wide">'+dailyChart(ds)+'</div>'+
  card('الصفحات','أي نسخة من الموقع يفتحون أكثر، العربية ولا الإنجليزية (بالزوار).',ranked('page',v.dims.page),periodTxt())+
  card('المشاهدات لكل صفحة','نفس اللي فوق بس بعدد المشاهدات، يعني لو الزائر فتح الصفحة كذا مرة تنحسب كلها.',ranked('viewpage',v.dims.viewpage),periodTxt())+
  '</div></section>';
 /* sources */
 hv+=head('src','المصادر','من وين <em>يجون</em> الزوار','الدولة والمدينة من Cloudflare، و"جاي من وين" هو الموقع أو التطبيق اللي ضغطوا فيه رابطك.')+
  '<div class="grid two">'+
  card('جاي من وين','"مباشر" يعني كتب الرابط بنفسه، أو فتحه من واتساب أو تلقرام (هذي التطبيقات ما تقول إنها المصدر).',ranked('ref',v.dims.ref),periodTxt())+
  card('الدولة','من أي دولة يفتحون الموقع، حسب مكان الاتصال بالإنترنت.',ranked('country',v.dims.country),periodTxt())+
  card('المدينة','تقريبية، لأنها مأخوذة من مزوّد الإنترنت مو من GPS.',ranked('city',v.dims.city),periodTxt())+
  card('لغة الجهاز','لغة جوال أو كمبيوتر الزائر. تساعدك تعرف إذا تركز على العربي ولا الإنجليزي.',ranked('lang',v.dims.lang),periodTxt())+
  '</div></section>';
 /* devices */
 hv+=head('dev','الأجهزة','وش <em>يستخدمون</em>','عشان تعرف وين تجرّب الموقع أكثر شي.')+
  '<div class="grid">'+
  card('نوع الجهاز','جوال أو تابلت أو كمبيوتر.',ranked('device',v.dims.device),periodTxt())+
  card('نظام التشغيل','آيفون، أندرويد، ويندوز…',ranked('os',v.dims.os),periodTxt())+
  card('المتصفح','"داخل تطبيق" يعني فتح الرابط من داخل إنستقرام أو سناب أو غيرها بدون ما يطلع للمتصفح.',ranked('browser',v.dims.browser),periodTxt())+
  '</div></section>';
 /* time */
 hv+=head('time','الأوقات','متى <em>يزورون</em>','كل الأوقات بتوقيت السعودية. أفضل وقت تنشر فيه رابط الموقع هو قبل أكثر ساعة زحمة بشوي.')+
  '<div class="grid two"><div class="card wide">'+hourChart(v.dims.hour)+'</div>'+
  card('زيارات ما انحسبت','طلبات وصلت للعداد بس ما انحسبت لأنها مو من شخص حقيقي (بوتات قوقل وواتساب لما تسوي معاينة للرابط وغيرها). وجودها طبيعي.',ranked('skipped',v.dims.skipped),periodTxt(),'wide')+
  '</div></section>';
 /* goals & matches */
 const mrow=(m,past)=>{const d=rd(m.date);return '<div class="m"><div class="dt"><b class="num">'+d.getUTCDate()+'</b><span>'+MON[d.getUTCMonth()]+'</span></div><div class="vs">'+(m.team==='por'?'البرتغال':'النصر')+' ضد '+esc(tn(m.opp))+'<small>'+esc(LG[m.league]||m.leagueName||'')+' · '+WD[d.getUTCDay()]+' '+hm(m.date)+' · '+(m.home==1?'على أرضه':m.home==2?'أرض محايدة':'خارج أرضه')+'</small></div>'+
  (past?'<div style="text-align:center"><div class="sc num">'+m.us+'–'+m.them+'</div>'+(m.nums&&m.nums.length?'<span class="pill g">الهدف '+m.nums.join('، ')+'</span>':'<span class="pill">ما سجل</span>')+'</div>':'<span class="pill'+(m.home==1?' h':'')+'">'+(m.home==1?'على أرضه':m.home==2?'محايد':'خارج أرضه')+'</span>')+'</div>'};
 const lastG=g.last;
 hg+=head('goals','الأهداف','الأهداف <em>والمباريات</em>','كل شي هنا يتحدث تلقائياً من ESPN. السيرفر يشيك كل دقيقة وقت المباريات، والهدف ينحسب بعد ما يثبت 3 دقايق (عشان الـ VAR).')+
  '<div class="grid two">'+
  card('المباراة الحين',live?'فيه مباراة شغالة أو قريبة، والسيرفر يتابعها كل دقيقة.':'ما فيه مباراة الحين. السيرفر يبدأ يتابع قبل كل مباراة بـ 5 دقايق.',
   '<div class="status'+(live?'':' off')+'"><i></i>'+(live?'يتابع مباراة الحين':'بانتظار المباراة الجاية')+'</div>'+
   (lastG&&lastG.total?'<div class="facts"><div><b class="num">'+f(lastG.total)+'</b><span>آخر هدف انحسب</span></div><div><b class="num">'+esc(lastG.minute||'-')+'</b><span>الدقيقة</span></div><div><b style="font-size:15px">'+(lastG.at?esc(dayName(lastG.at)):'-')+'</b><span>متى انحسب</span></div></div>'+(lastG.score?'<p class="hint" style="margin:10px 0 0">'+esc(lastG.score)+'</p>':''):'<p class="hint" style="margin:12px 0 0">ما انحسب أي هدف تلقائي للحين.</p>'))+
  card('المباريات الجاية','آخر 5 مباريات بالجدول (النصر والبرتغال)، والوقت بتوقيت السعودية.',M.next&&M.next.length?'<div class="mt">'+M.next.map(m=>mrow(m,false)).join('')+'</div>':'<div class="empty">ما وصل جدول من ESPN للحين</div>')+
  card('آخر النتائج','آخر 5 مباريات انلعبت، ورقم كل هدف سجله الدون فيها.',M.past&&M.past.length?'<div class="mt">'+M.past.map(m=>mrow(m,true)).join('')+'</div>':'<div class="empty">ما وصلت نتائج من ESPN للحين</div>','','wide')+
  '</div><div id="slotE" style="margin-top:16px"></div></section>';
 /* bot */
 hb+=head('bcmd','التلقرام','الأوامر <em>والسجل</em>','أوامر تكتبها للبوت من حسابك، وآخر الأحداث اللي صارت في السيرفر.')+
  '<div class="grid two">'+
  card('أوامر الأدمن في البوت','تكتبها في محادثتك مع البوت. تشتغل لحسابك بس.',
   '<div class="cmds">'+
   [['/stats','يعرض عدد المشتركين والعدد الحالي.'],['/test','يرسل لك أنت بس رسالة تجربة بشكل التنبيه.'],['/set 990','يغيّر العدد الكلي يدوي (بدون ما يرسل لأحد).'],['/asof 2026-12-16','يغيّر تاريخ "آخر تحديث" اللي تحت بالموقع.'],['/undo','يرجّع آخر هدف انضاف (لو انحسب غلط).'],['/delay 3','يغيّر مدة الانتظار قبل إرسال الهدف بالدقايق (نفس اللي في قسم رسالة الهدف).'],['/goal','يضيف هدف ويرسل تنبيه <b>لكل المشتركين</b>. لا تستخدمه للتجربة.',1]]
    .map(([c,p,w])=>'<div class="cmd'+(w?' warn':'')+'"><code>'+c+'</code><p>'+p+'</p></div>').join('')+'</div>')+
  card('سجل السيرفر','آخر الأحداث: تحديث الجداول، الأهداف، أخطاء ESPN أو التلقرام. الوقت بتوقيت السعودية.',
   b.log&&b.log.length?'<ul class="log">'+b.log.map(x=>'<li><time>'+esc(rd(x.t).toISOString().slice(5,16).replace('T',' '))+'</time><span>'+esc(x.msg)+'</span></li>').join('')+'</ul>':'<div class="empty">السجل فاضي، يعني ما صار شي غريب</div>','','wide')+
  '</div></section>';
 /* help */
 hv+=head('help','مساعدة','وش تعني <em>الأرقام</em>','')+
  '<div class="help">'+
  [['زائر','شخص فتح الموقع في يوم. لو رجع نفس اليوم ما ينحسب مرة ثانية، وبكرة ينحسب من جديد. ما نحفظ أي IP، بس بصمة مشفّرة تنمسح آخر اليوم.'],
   ['مشاهدة','كل فتحة لصفحة من الموقع. دايماً أكثر أو تساوي الزوار.'],
   ['كل الزوار من البداية','مجموع الزوار من أول يوم اشتغل فيه العداد.'],
   ['الفترة','الأزرار فوق (اليوم، 7 أيام، 30 يوم، من البداية) تغيّر كل الأرقام والقوائم في الصفحة.'],
   ['زياراتك أنت','وأنت مسجل دخول في اللوحة، زياراتك للموقع ما تنحسب عشان ما تخرب الأرقام.'],
   ['التحديث','الصفحة تحدّث نفسها كل دقيقة. التفاصيل (الدولة، الجهاز…) تنجمع من '+esc(v.statsSince?isoDay(v.statsSince):'اليوم')+'.']]
   .map(([t,p])=>'<div><h4>'+t+'</h4><p>'+p+'</p></div>').join('')+'</div></section>';
 h='<div class="tab" data-tab="visits">'+hv+'</div><div class="tab" data-tab="bot">'+hb+'</div><div class="tab" data-tab="goals">'+hg+'</div><div class="tab" data-tab="site">'+hs+'</div>'+
  '<footer>لوحة خاصة، محركات البحث ما تشوفها · CR7 Goals</footer>';
 document.getElementById('body').innerHTML=h;
 hookDaily(ds);
 mountCtl(b,g);
 mountClips(b,g);
 mountManual(b);
 mountMsg(b.settings,g);
 document.getElementById('upd').textContent='آخر تحديث '+hm(Date.now());
 setTab(tab,false);
}
/* ---------- control panel ---------- */
let ctlEl=null;
const today=()=>rd(Date.now()).toISOString().slice(0,10);
function mountCtl(b,g){
 if(!document.getElementById('slotA'))return;
 const put=()=>{for(const k in ctlEl._grids)document.getElementById(k).appendChild(ctlEl._grids[k])};
 if(!ctlEl){
  ctlEl=document.createElement('div');
  const fld=(id,lbl,type,extra='')=>'<label class="fld"><span>'+lbl+'</span><input id="'+id+'" type="'+type+'" '+extra+'></label>';
  ctlEl.innerHTML=
   /* numbers */
   '<div class="card"><div class="ch"><h3>'+I.num+'الأرقام في الموقع</h3><span class="tag">ما يرسل أي رسالة</span></div><p class="hint">العدد اللي يطلع للناس في الموقع. غيّره لو ESPN غلط أو فات هدف. أهداف الأندية تنحسب تلقائياً (الكل ناقص البرتغال).</p>'+
   '<div class="now" id="cnow"></div>'+
   '<div class="fgrid">'+fld('ctot','المجموع','number','min="0" max="2000" inputmode="numeric"')+fld('cpor','مع البرتغال','number','min="0" inputmode="numeric"')+fld('cnas','مع النصر','number','min="0" inputmode="numeric"')+fld('casof','تاريخ آخر تحديث','date')+'</div>'+
   '<div class="mact"><button class="btn pri" data-a="set">احفظ الأرقام</button><button class="lnk" data-a="fillnow">رجّع الأرقام الحالية</button><span class="mst" data-st></span></div></div>'+
   /* manual goal */
   '<div class="card"><div class="ch"><h3>'+I.ball+'هدف يدوي</h3><span class="tag">لو ESPN ما حسبه</span></div><p class="hint">يزيد العداد واحد. تقدر تضيفه بصمت، أو ترسله للمشتركين بنفس نص رسالة الهدف. «تراجع» يرجّع آخر هدف انضاف (يدوي أو تلقائي)، بصمت أو مع رسالة إلغاء للمشتركين.</p>'+
   '<div class="seg tseg" id="cteam"><button data-t="nas" class="on">النصر</button><button data-t="por">البرتغال</button></div>'+
   '<div class="fgrid two">'+fld('cscore','النتيجة (اختياري)','text','placeholder="Al Nassr 2–1 Al Fayha" dir="ltr" maxlength="80"')+fld('cmin','الدقيقة (اختياري)','text','placeholder="67\\'" dir="ltr" maxlength="10"')+'</div>'+
   '<div class="mact"><button class="btn" data-a="goal0">أضف بدون رسالة</button><button class="btn pri" data-a="goal1">أضف وأرسل للمشتركين</button><button class="btn ghost" data-a="undo">تراجع عن آخر هدف</button><button class="btn ghost" data-a="undo1">تراجع وأرسل رسالة إلغاء</button><span class="mst" data-st></span></div></div>'+
   /* bot */
   '<div class="card"><div class="ch"><h3>'+I.bell+'التنبيهات التلقائية</h3><span class="tag" id="cpst"></span></div><p class="hint">لو أوقفتها، السيرفر يكمل يحسب الأهداف ويحدث الموقع، بس ما يرسل رسائل للمشتركين لين ترجّعها.</p>'+
   '<div class="status" id="cpaused"><i></i><span></span></div>'+
   '<div class="facts"><div><b class="num" id="csubs">0</b><span>مشترك</span></div><div><b class="num" id="cq">0</b><span>رسالة بالانتظار</span></div><div><b class="num" id="cdel">-</b><span>التأخير</span></div></div>'+
   '<div class="mact"><button class="btn" data-a="pause" id="cpbtn"></button><button class="btn ghost" data-a="clearQueue">امسح الرسائل المعلّقة</button><span class="mst" data-st></span></div></div>'+
   /* broadcast */
   '<div class="card"><div class="ch"><h3>'+I.send+'رسالة لكل المشتركين</h3><span class="tag">تنرسل خاص من البوت</span></div><p class="hint">لأي إعلان: مباراة مهمة، تحديث بالموقع، أي شي. اختر مين يستلمها. الرسالة توصل مثل ما تكتبها بالضبط.</p>'+
   '<div class="seg tseg" id="clang"><button data-l="all" class="on">الكل</button><button data-l="ar">العربي</button><button data-l="en">الإنجليزي</button></div>'+
   '<textarea id="cbtext" maxlength="3500" placeholder="اكتب الرسالة هنا…" style="min-height:110px"></textarea>'+
   '<div class="mact"><button class="btn pri" data-a="broadcast">أرسل</button><span class="cnt" id="cbcnt"></span><span class="mst" data-st></span></div></div>'+
   /* site banner */
   '<div class="card"><div class="ch"><h3>'+I.flag+'إعلان أعلى الموقع</h3><span class="tag" id="cbst"></span></div><p class="hint">شريط أحمر صغير يطلع فوق كل صفحات الموقع، مثل «مباراة النصر الليلة 8:00». العربي يطلع بالصفحة العربية والإنجليزي بالإنجليزية.</p>'+
   '<div class="fgrid one">'+fld('cbar','النص العربي','text','maxlength="200" dir="rtl"')+fld('cben','النص الإنجليزي','text','maxlength="200" dir="ltr"')+'</div>'+
   '<div class="mact"><button class="btn pri" data-a="banner1">اعرضه بالموقع</button><button class="btn ghost" data-a="banner0">أخفِه</button><span class="mst" data-st></span></div></div>'+
   /* visitor counter */
   '<div class="card"><div class="ch"><h3>'+I.globe+'عداد الزوار بالموقع</h3><span class="tag" id="cvst"></span></div><p class="hint">السطر الصغير تحت بالموقع اللي يقول كم زائر اليوم وكم زائر إجمالاً. لو أخفيته، الزيارات تنحسب عادي وتشوفها هنا في تبويب الزيارات، بس ما تطلع للناس.</p>'+
   '<div class="mact"><button class="btn pri" data-a="visits1">أظهره بالموقع</button><button class="btn ghost" data-a="visits0">أخفِه</button><span class="mst" data-st></span></div></div>'+
   /* site / espn */
   '<div class="card"><div class="ch"><h3>'+I.globe+'الموقع والمباريات</h3><span class="tag">ESPN</span></div><p class="hint">جدول المباريات والنتائج يتحدث لحاله كل 3 ساعات وبعد كل مباراة. لو تبغاه يتحدث الحين اضغط الزر.</p>'+
   '<div class="facts"><div><b id="csched" style="font-size:15px">-</b><span>آخر تحديث للجدول</span></div><div><b id="clive" style="font-size:15px">-</b><span>مباراة مباشرة</span></div><div><b id="cnext" style="font-size:15px">-</b><span>المباراة الجاية</span></div></div>'+
   '<div class="mact"><button class="btn" data-a="refresh">حدّث المباريات الحين</button><span class="mst" data-st></span></div>'+
   '<div class="links"><a class="btn" href="/" target="_blank" rel="noopener">الموقع الإنجليزي ↗</a><a class="btn" href="/ar" target="_blank" rel="noopener">الموقع العربي ↗</a><a class="btn" href="https://v2.cr7-goals.com/ar" target="_blank" rel="noopener">نسخة v2 ↗</a><a class="btn" href="https://t.me/CR7roadto1000Bot" target="_blank" rel="noopener">البوت ↗</a></div></div>';
  const cards=[...ctlEl.children],mk=ix=>{const d=document.createElement('div');d.className='grid two ctl';ix.forEach(i=>d.appendChild(cards[i]));return d};
  ctlEl._grids={slotA:mk([0,1]),slotB:mk([4,5,6]),slotC:mk([2,3])};put();
  const $=id=>document.getElementById(id);
  let team='nas',lang='all';
  ctlEl._fill=()=>{const G=ctlEl._g;$('ctot').value=G.total;$('cpor').value=G.por;$('cnas').value=G.nas;$('casof').value=G.asof||today()};
  ctlEl._fillBanner=()=>{const B=ctlEl._b.banner||{};$('cbar').value=B.ar||'';$('cben').value=B.en||''};
  const cnt=()=>{const B=ctlEl._b,n=lang==='all'?B.subscribers||0:(B.subsByLang[lang]||0);$('cbcnt').textContent='بتوصل لـ '+f(n)+' مشترك';return n};
  ctlEl._cnt=cnt;
  $('cteam').onclick=e=>{const x=e.target.closest('button');if(!x)return;team=x.dataset.t;$('cteam').querySelectorAll('button').forEach(y=>y.classList.toggle('on',y===x))};
  $('clang').onclick=e=>{const x=e.target.closest('button');if(!x)return;lang=x.dataset.l;$('clang').querySelectorAll('button').forEach(y=>y.classList.toggle('on',y===x));cnt()};
  const act=(btn,body,ask,after)=>{
   const st=btn.closest('.card').querySelector('[data-st]');
   if(ask&&!confirm(ask))return;
   st.textContent='لحظة…';st.className='mst ok';btn.disabled=true;
   fetch('/admin/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
    .then(r=>{if(r.status===401){location.reload();throw 0}if(!r.ok)throw 0;return r.json()})
    .then(r=>{st.textContent=(r.ok?'✓ ':'')+r.msg;st.className='mst '+(r.ok?'ok':'bad');if(r.ok){after&&after();load()}})
    .catch(()=>{st.textContent='ما مشى، جرّب مرة ثانية';st.className='mst bad'})
    .finally(()=>{btn.disabled=false});
  };
  const onC=e=>{
   const btn=e.target.closest('[data-a]');if(!btn)return;const a=btn.dataset.a,B=ctlEl._b,G=ctlEl._g;
   if(a==='fillnow')return ctlEl._fill();
   if(a==='set'){const t=+$('ctot').value,p=+$('cpor').value,n=+$('cnas').value;
    return act(btn,{type:'set',total:t,por:p,nas:n,asof:$('casof').value},'تغيّر العدد في الموقع إلى '+t+' (البرتغال '+p+'، النصر '+n+')؟\\nما بتنرسل أي رسالة.')}
   if(a==='goal0'||a==='goal1'){const send=a==='goal1';
    return act(btn,{type:'goal',team,score:$('cscore').value.trim(),minute:$('cmin').value.trim(),send},
     send?'تضيف الهدف '+(G.total+1)+' وترسل رسالة الهدف لـ '+f(B.subscribers)+' مشترك؟\\nما تقدر ترجّع الرسائل بعد ما تنرسل.':'تضيف الهدف '+(G.total+1)+' ('+(team==='por'?'البرتغال':'النصر')+') بدون ما ترسل لأحد؟',
     ()=>{$('cscore').value='';$('cmin').value=''})}
   if(a==='undo1')return act(btn,{type:'undo',send:true},'ترجّع آخر هدف (العدد يصير '+(G.total-1)+') وترسل رسالة «الهدف انلغى» لـ '+f(B.subscribers)+' مشترك؟\\nما تقدر ترجّع الرسائل بعد ما تنرسل.');
   if(a==='undo')return act(btn,{type:'undo'},'ترجّع آخر هدف انضاف؟ العدد بيصير '+(G.total-1)+'.\\n(الرسائل اللي انرسلت ما ترجع)');
   if(a==='pause'){const on=!B.settings.paused;return act(btn,{type:'pause',on},on?'توقف التنبيهات التلقائية؟ الأهداف تنحسب بس ما ينرسل شي للمشتركين.':null)}
   if(a==='clearQueue')return act(btn,{type:'clearQueue'},'تمسح '+f(B.queued)+' رسالة لسا ما انرسلت؟');
   if(a==='broadcast'){const text=$('cbtext').value.trim();if(!text){btn.closest('.card').querySelector('[data-st]').textContent='اكتب الرسالة أول';return}
    return act(btn,{type:'broadcast',text,lang},'ترسل هالرسالة لـ '+f(cnt())+' مشترك؟\\nما تقدر ترجّعها بعد ما تنرسل.',()=>{$('cbtext').value=''})}
   if(a==='banner1')return act(btn,{type:'banner',on:true,ar:$('cbar').value,en:$('cben').value});
   if(a==='banner0')return act(btn,{type:'banner',on:false,ar:$('cbar').value,en:$('cben').value});
   if(a==='visits1')return act(btn,{type:'visits',on:true});
   if(a==='visits0')return act(btn,{type:'visits',on:false});
   if(a==='refresh')return act(btn,{type:'refresh'});
  };
  Object.values(ctlEl._grids).forEach(x=>x.addEventListener('click',onC));
  ctlEl._g=g;ctlEl._b=b;ctlEl._fill();ctlEl._fillBanner();
 }else put();
 ctlEl._g=g;ctlEl._b=b;
 const $=id=>document.getElementById(id),S=b.settings||{},B=b.banner||{};
 $('cnow').innerHTML='<span>الحين بالموقع:</span> <b class="num">'+f(g.total)+'</b> هدف · البرتغال <b class="num">'+f(g.por)+'</b> · النصر <b class="num">'+f(g.nas)+'</b> · الأندية <b class="num">'+f(g.total-g.por)+'</b>';
 const ps=$('cpaused');ps.classList.toggle('off',!!S.paused);ps.querySelector('span').textContent=S.paused?'موقفة: الأهداف تنحسب بدون رسائل':'شغالة: أي هدف يثبت ينرسل للمشتركين';
 $('cpst').textContent=S.paused?'موقفة':'شغالة';
 $('cpbtn').textContent=S.paused?'شغّل التنبيهات':'أوقف التنبيهات مؤقتاً';
 $('csubs').textContent=f(b.subscribers);$('cq').textContent=f(b.queued);
 const ds=S.delaySec??180,dl=DELAYS.find(d=>d[0]===ds);$('cdel').textContent=dl?dl[1]:ds+' ثانية';
 $('cbst').textContent=B.on?'ظاهر الحين':'مخفي';$('cbst').classList.toggle('on',!!B.on);
 const sv=b.showVisits!==false;$('cvst').textContent=sv?'ظاهر الحين':'مخفي';$('cvst').classList.toggle('on',sv);
 const M=b.matches||{},lv=(M.live||[])[0],nx=(M.next||[])[0];
 $('csched').textContent=b.scheduleAt?dayName(b.scheduleAt)+' '+hm(b.scheduleAt):'-';
 $('clive').textContent=lv?(lv.us+'–'+lv.them+' '+(lv.clock||'')):'لا';
 $('cnext').textContent=nx&&nx.date?dayName(nx.date)+' '+hm(nx.date):'-';
 ctlEl._cnt();
}
/* ---------- matches added by hand ---------- */
let manEl=null;
function mountManual(b){
 const slot=document.getElementById('slotE');if(!slot)return;
 if(!manEl){
  manEl=document.createElement('div');manEl.className='grid ctl';
  const opt=(v,t,on)=>'<option value="'+v+'"'+(on?' selected':'')+'>'+t+'</option>';
  const sel=(id,lbl,o)=>'<label class="fld"><span>'+lbl+'</span><select id="'+id+'" class="msel">'+o+'</select></label>';
  const fld=(id,lbl,type,extra)=>'<label class="fld"><span>'+lbl+'</span><input id="'+id+'" type="'+type+'" '+(extra||'')+'></label>';
  manEl.innerHTML='<div class="card wide"><div class="ch"><h3>'+I.ball+'أضف مباراة يدوي</h3><span class="tag">لو ESPN ما ضافها</span></div>'+
   '<p class="hint">بعض المباريات (مثل كأس السوبر) ما تجي من ESPN. أضفها هنا وتطلع في «المباريات الجاية» بالموقع، والبوت يرسل تذكير قبلها بساعتين. أهدافها ما تنحسب لحالها، أضفها من «هدف يدوي» فوق. المباراة تختفي لحالها بعد ما تبدأ بساعتين.</p>'+
   '<div class="fgrid">'+sel('mteam','الفريق',opt('nas','النصر',1)+opt('por','البرتغال'))+fld('mopp','الخصم (بالإنجليزي)','text','placeholder="Al Kholood" dir="ltr" maxlength="60"')+
   fld('mday','التاريخ','date')+fld('mtime','الوقت (السعودية)','time','value="19:00"')+
   sel('mlg','البطولة',Object.keys(LG).map(k=>opt(k,LG[k],k==='ksa.super_cup')).join(''))+
   sel('mhome','الملعب',opt('1','على أرضه')+opt('0','خارج أرضه')+opt('2','أرض محايدة',1))+'</div>'+
   '<div class="mact"><button class="btn pri" data-m="add">أضف المباراة</button><span class="mst" data-st></span></div>'+
   '<div class="mt" id="mlist" style="margin-top:14px"></div></div>';
  const $=id=>manEl.querySelector('#'+id);
  const post=(btn,body)=>{const st=manEl.querySelector('[data-st]');st.textContent='لحظة…';st.className='mst ok';btn.disabled=true;
   return fetch('/admin/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
    .then(r=>{if(r.status===401){location.reload();throw 0}if(!r.ok)throw 0;return r.json()})
    .then(r=>{st.textContent=(r.ok?'✓ ':'')+r.msg;st.className='mst '+(r.ok?'ok':'bad');if(r.ok){if(body.op!=='del')$('mopp').value='';load()}})
    .catch(()=>{st.textContent='ما مشى، جرّب مرة ثانية';st.className='mst bad'})
    .finally(()=>{btn.disabled=false})};
  manEl.addEventListener('click',e=>{const btn=e.target.closest('[data-m]');if(!btn)return;
   if(btn.dataset.m==='add'){const d=$('mday').value,t=$('mtime').value;
    return post(btn,{type:'match',op:'add',team:$('mteam').value,opp:$('mopp').value,date:d&&t?d+'T'+t+':00+03:00':'',league:$('mlg').value,home:$('mhome').value})}
   if(btn.dataset.m==='del'){if(!confirm('تشيل هالمباراة من الموقع؟'))return;return post(btn,{type:'match',op:'del',id:btn.dataset.id})}});
 }
 const L=b.manual||[];
 manEl.querySelector('#mlist').innerHTML=L.length?L.map(m=>{const d=rd(m.date);return '<div class="m"><div class="dt"><b class="num">'+d.getUTCDate()+'</b><span>'+MON[d.getUTCMonth()]+'</span></div><div class="vs">'+(m.team==='por'?'البرتغال':'النصر')+' ضد '+esc(tn(m.opp))+'<small>'+esc(LG[m.league]||m.leagueName||'')+' · '+WD[d.getUTCDay()]+' '+hm(m.date)+'</small></div><button class="btn ghost" data-m="del" data-id="'+esc(m.id)+'">شيل</button></div>'}).join(''):'<div class="empty">ما أضفت أي مباراة</div>';
 slot.appendChild(manEl);
}
/* ---------- goal videos ---------- */
let clipEl=null,clipLo=982;
function mountClips(b,g){
 const slot=document.getElementById('slotD');if(!slot)return;
 const C=b.clips||{},M=b.matches||{},info={};
 (M.past||[]).concat(M.live||[]).forEach(m=>(m.nums||[]).forEach(n=>{info[n]=m}));
 if(!clipEl){
  clipEl=document.createElement('div');clipEl.className='card wide clips';
  clipEl.innerHTML='<div class="ch"><h3>'+I.ball+'رابط اليوتيوب والثانية</h3><span class="tag" id="clcnt"></span></div>'+
   '<p class="hint">الصق رابط الفيديو، واكتب الثانية اللي يبدأ فيها الهدف (مثل 83 أو 1:23). لو الرابط فيه ‎?t=‎ وخليت الثانية فاضية، آخذها من الرابط. امسح الرابط واحفظ عشان تشيل فيديو هدف. بالموقع، كرت الهدف في «آخر عشرة أهداف» يفتح الفيديو على الثانية هذي.</p>'+
   '<div class="clist"></div><div class="mact"><button class="btn ghost" data-c="more">أضف خانة لهدف أقدم</button></div>';
  clipEl.addEventListener('input',e=>{const r=e.target.closest('.crow');if(r){r.dataset.dirty='1';r.querySelector('.mst').textContent=''}});
  clipEl.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.closest('.crow input')){e.preventDefault();e.target.closest('.crow').querySelector('[data-c=save]').click()}});
  clipEl.addEventListener('click',e=>{
   const btn=e.target.closest('[data-c]');if(!btn)return;
   if(btn.dataset.c==='more'){clipLo--;drawClips();const l=clipEl.querySelector('.clist').lastElementChild;l&&l.querySelector('.cu').focus();return}
   if(btn.dataset.c!=='save')return;
   const r=btn.closest('.crow'),n=+r.dataset.n,st=r.querySelector('.mst');
   st.textContent='لحظة…';st.className='mst ok';btn.disabled=true;
   fetch('/admin/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'clip',n,url:r.querySelector('.cu').value,sec:r.querySelector('.cs').value})})
    .then(x=>{if(x.status===401){location.reload();throw 0}if(!x.ok)throw 0;return x.json()})
    .then(x=>{st.textContent=(x.ok?'✓ ':'')+x.msg;st.className='mst '+(x.ok?'ok':'bad');
     if(x.ok){if(x.clip)clipEl._C[n]=x.clip;else delete clipEl._C[n];delete r.dataset.dirty;fillRow(r,true)}})
    .catch(()=>{st.textContent='ما مشى، جرّب مرة ثانية';st.className='mst bad'})
    .finally(()=>{btn.disabled=false});
  });
 }
 clipEl._C=Object.assign({},C);clipEl._info=info;clipEl._g=g;
 drawClips();
 if(!clipEl._w){clipEl._w=document.createElement('div');clipEl._w.className='grid ctl';clipEl._w.appendChild(clipEl)}
 slot.appendChild(clipEl._w);
}
function fillRow(r,force){
 const n=+r.dataset.n,c=clipEl._C[n],m=clipEl._info[n],g=clipEl._g;
 if(force||!r.dataset.dirty){r.querySelector('.cu').value=c?'https://youtu.be/'+c[0]:'';r.querySelector('.cs').value=c?String(c[1]):''}
 r.classList.toggle('has',!!c);
 const a=r.querySelector('.ctry');a.hidden=!c;if(c)a.href='https://www.youtube.com/watch?v='+c[0]+'&t='+c[1]+'s';
 r.querySelector('.cm').innerHTML=m?'<b>'+(m.team==='por'?'البرتغال':'النصر')+' ضد '+esc(m.opp)+'</b>'+esc(dayName(m.date)):(n===g.total?'<b>آخر هدف</b>':n>g.total?'<b>بعد العدد الحالي</b>':'');
}
function drawClips(){
 const C=clipEl._C,g=clipEl._g,list=clipEl.querySelector('.clist'),keys=Object.keys(C).map(Number);
 const hi=Math.max(g.total,...keys),lo=Math.min(clipLo,hi,...keys),want=[];
 for(let n=hi;n>=lo;n--)want.push(n);
 const have=new Map([...list.children].map(r=>[+r.dataset.n,r]));
 have.forEach((r,n)=>{if(n>hi||n<lo)r.remove()});
 let prev=null;
 want.forEach(n=>{let r=have.get(n);
  if(!r){r=document.createElement('div');r.className='crow';r.dataset.n=n;
   r.innerHTML='<div class="cn num">'+n+'</div><div class="cm"></div>'+
    '<input class="cu" type="url" dir="ltr" maxlength="300" placeholder="https://youtu.be/…" aria-label="رابط فيديو الهدف '+n+'">'+
    '<input class="cs" type="text" dir="ltr" inputmode="numeric" maxlength="10" placeholder="الثانية: 83 أو 1:23" aria-label="ثانية الهدف '+n+'">'+
    '<button class="btn pri" data-c="save">احفظ</button><a class="btn ghost ctry" target="_blank" rel="noopener" hidden>جرّب ▶</a><span class="mst"></span>';
   if(prev)prev.after(r);else list.prepend(r)}
  fillRow(r,false);prev=r});
 const done=want.filter(n=>C[n]).length;
 clipEl.querySelector('#clcnt').textContent=done+' من '+want.length+' فيها فيديو';
}
/* ---------- goal message editor ---------- */
let msgEl=null;
const AR_N=n=>{const r=n%100;return n===2?'هدفان':r>=3&&r<=10?'أهداف':r<=2?'هدف':'هدفاً'};
const DELAYS=[[0,'فوري'],[30,'30 ثانية'],[60,'دقيقة'],[120,'دقيقتين'],[180,'3 دقايق'],[300,'5 دقايق'],[600,'10 دقايق']];
const VARS=[['{total}','رقم الهدف'],['{left}','كم باقي على الألف'],['{goals_word}','كلمة "هدف/أهداف" حسب العدد'],['{match}','سطر المباراة والدقيقة'],['{score}','النتيجة بس'],['{minute}','الدقيقة بس'],['{link}','رابط الموقع']];
function sampleText(t,key,g){const lang=key.slice(-2),cx=key.length>2,total=(g.total||989)+(cx?0:1),left=1000-total,f2=n=>Number(n).toLocaleString('en'),sc=cx?'Al Nassr 1–1 Al Fayha':'Al Nassr 2–1 Al Fayha';
 const v={total:f2(total),left:String(left),goals_word:lang==='ar'?AR_N(left):(left===1?'goal':'goals'),match:"\\n🆚 "+sc+" · 67'",score:sc,minute:"67'",link:lang==='ar'?'https://cr7-goals.com/ar':'https://cr7-goals.com'};
 return t.replace(/\\{(\\w+)\\}/g,(m,k)=>k in v?v[k]:m)}
function mountMsg(S,g){
 const slot=document.getElementById('msgslot');if(!slot||!S)return;
 if(!msgEl){
  msgEl=document.createElement('div');
  const KEYS=['ar','en','car','cen'],cur={delay:S.delaySec};KEYS.forEach(k=>cur[k]=S.tpl[k]||S.defaults[k]);
  const rtl=l=>l.slice(-2)==='ar'?'rtl':'ltr';
  const box=(l,t)=>'<div class="mbox"><div class="mh"><h4>'+t+'</h4><button class="lnk" data-reset="'+l+'">رجّع النص الافتراضي</button></div><textarea id="t'+l+'" data-k="'+l+'" dir="'+rtl(l)+'" spellcheck="false">'+esc(cur[l])+'</textarea><div class="pv"><span class="pvl">معاينة بشكل رسالة التلقرام</span><div class="bub" id="p'+l+'" dir="'+rtl(l)+'"></div></div></div>';
  const chips='<div class="chips">'+VARS.map(([k,t])=>'<button class="chip" data-v="'+k+'"><code>'+k+'</code>'+t+'</button>').join('')+'</div>';
  msgEl.innerHTML='<div class="card"><div class="ch"><h3>مدة الانتظار قبل الإرسال</h3><span class="tag" id="dcur"></span></div><p class="hint">بعد ما يسجّل الدون، السيرفر ينتظر هالمدة ويتأكد إن الهدف لسا محسوب في ESPN قبل ما يزيد العداد ويرسل. كل ما قصّرتها توصل الرسالة أسرع، بس يزيد احتمال إن الـ VAR يلغي هدف بعد ما انرسل. الافتراضي 3 دقايق.</p><div class="seg dseg" id="dseg">'+DELAYS.map(([s,t])=>'<button data-s="'+s+'">'+t+'</button>').join('')+'</div></div>'+
   '<div class="card" style="margin-top:14px"><div class="ch"><h3>نص الرسالة</h3><span class="tag">عربي للمشتركين بالعربي، وإنجليزي للباقين</span></div><p class="hint">اضغط على أي متغيّر تحت عشان تضيفه مكان المؤشر. المتغيرات تتعبّى تلقائياً لكل هدف. رسالة الهدف رقم 1000 لها نص خاص ما يتغيّر.</p>'+
   chips+'<div class="mgrid">'+box('ar','العربي')+box('en','الإنجليزي')+'</div>'+
   '<div class="mact"><button class="btn pri" data-save>حفظ</button><button class="btn" data-test="goal">أرسل لي تجربة على التلقرام</button><span class="mst"></span></div></div>'+
   '<div class="card" style="margin-top:14px"><div class="ch"><h3>رسالة إلغاء الهدف</h3><span class="tag">تنرسل لو انلغى هدف بعد ما انرسل</span></div><p class="hint">لو ESPN شال هدف بعد ما انحسب وانرسل (غالباً VAR متأخر)، السيرفر ينتظر نفس مدة الانتظار فوق (دقيقتين على الأقل) عشان يتأكد، بعدين يرجّع العداد ويرسل هالرسالة. {total} هنا = العدد بعد الإلغاء، و{match} = النتيجة بعد الإلغاء ودقيقة الهدف الملغي. وتقدر ترسلها يدوي من «تراجع وأرسل رسالة إلغاء» في قسم التحكم.</p>'+
   chips+'<div class="mgrid">'+box('car','العربي')+box('cen','الإنجليزي')+'</div>'+
   '<div class="mact"><button class="btn pri" data-save>حفظ</button><button class="btn" data-test="cancel">أرسل لي تجربة على التلقرام</button><span class="mst"></span></div></div>';
  slot.appendChild(msgEl);
  let delay=cur.delay,lastTa=null;
  const ta={};KEYS.forEach(k=>ta[k]=msgEl.querySelector('#t'+k));
  const setD=s=>{delay=s;msgEl.querySelectorAll('#dseg button').forEach(b=>b.classList.toggle('on',+b.dataset.s===s));const o=DELAYS.find(d=>d[0]===s);msgEl.querySelector('#dcur').textContent='الحالي: '+(o?o[1]:s+' ثانية')};
  const pv=()=>{for(const l of KEYS)msgEl.querySelector('#p'+l).textContent=sampleText(ta[l].value,l,msgEl._g||g)};
  let stEl=null;const st=(t,ok,el)=>{const e=(el&&el.closest('.card').querySelector('.mst'))||stEl||msgEl.querySelector('.mst');stEl=e;e.textContent=t;e.className='mst '+(ok?'ok':'bad')};
  setD(delay);pv();
  for(const l of KEYS){ta[l].addEventListener('input',()=>{pv();st('فيه تغييرات ما انحفظت',false,ta[l])});ta[l].addEventListener('focus',()=>lastTa=ta[l])}
  msgEl.querySelector('#dseg').onclick=e=>{const b=e.target.closest('button');if(!b)return;setD(+b.dataset.s);st('فيه تغييرات ما انحفظت',false,msgEl.querySelector('[data-save]'))};
  msgEl.addEventListener('click',e=>{
   const c=e.target.closest('.chip');if(c){const card=c.closest('.card'),t=lastTa&&card.contains(lastTa)?lastTa:card.querySelector('textarea'),a=t.selectionStart??t.value.length;t.value=t.value.slice(0,a)+c.dataset.v+t.value.slice(t.selectionEnd??a);t.focus();t.selectionStart=t.selectionEnd=a+c.dataset.v.length;pv();st('فيه تغييرات ما انحفظت',false,c);return}
   const r=e.target.closest('[data-reset]');if(r){ta[r.dataset.reset].value=S.defaults[r.dataset.reset];pv();st('رجع النص الافتراضي، اضغط حفظ',false,r);return}
   const sv=e.target.closest('[data-save]');if(sv){st('يحفظ…',true,sv);const tpl={};KEYS.forEach(k=>tpl[k]=ta[k].value);post('/admin/settings',{delaySec:delay,tpl}).then(s=>{setD(s.delaySec);st('انحفظ ✓ ويمشي على الهدف الجاي',true,sv)}).catch(()=>st('ما انحفظ، جرّب مرة ثانية',false,sv));return}
   const tb=e.target.closest('[data-test]');if(tb){st('يرسل…',true,tb);const tpl={};KEYS.forEach(k=>tpl[k]=ta[k].value);post('/admin/test',{tpl,kind:tb.dataset.test}).then(r=>st(r.sent?'انرسلت التجربة لحسابك في التلقرام ✓':'ما فيه حساب أدمن مربوط بالبوت',!!r.sent,tb)).catch(()=>st('ما انرسلت، جرّب مرة ثانية',false,tb))}});
  const post=(u,b)=>fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)}).then(r=>{if(r.status===401){location.reload();throw 0}if(!r.ok)throw 0;return r.json()});
  msgEl._g=g;
 }else{msgEl._g=g;slot.appendChild(msgEl)}
}
/* highlight the section in view */
let obs;
function spy(){
 if(obs)obs.disconnect();const links=[...document.querySelectorAll('#nav a')];
 obs=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)links.forEach(a=>a.classList.toggle('on',a.dataset.go===e.target.id))}),{rootMargin:'-45% 0px -50% 0px'});
 TABS.find(t=>t[0]===tab)[4].forEach(([id])=>{const el=document.getElementById(id);if(el)obs.observe(el)});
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
