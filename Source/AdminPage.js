// The /admin page: one HTML file served by the Worker. __STATE__ is replaced with nopass, out or in.
export const ADMIN_PAGE = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>لوحة الأدمن | CR7 Goals</title>
<link rel="icon" href="/favicon.ico">
<style>
:root{--bg:#070707;--card:#121212;--line:#262626;--txt:#f4f1ec;--mute:#9b958c;--red:#e01e2b;--red2:#ff4d58}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--txt);font-family:"Noto Sans Arabic",Inter,system-ui,sans-serif}
.wrap{max-width:1180px;margin:0 auto;padding:22px 16px 60px}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px}
h1{margin:0;font-size:24px}h1 b{color:var(--red)}
.tabs{display:flex;gap:6px;flex-wrap:wrap}.tabs button,.btn{background:var(--card);border:1px solid var(--line);color:var(--txt);padding:8px 14px;border-radius:999px;font:inherit;font-size:14px;cursor:pointer;text-decoration:none}
.tabs button.on{background:var(--red);border-color:var(--red)}
.kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px;margin-bottom:14px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}.kpi b{display:block;font-size:30px;font-variant-numeric:tabular-nums}.kpi span{color:var(--mute);font-size:13px}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;margin-bottom:14px}
.card h2{margin:0 0 12px;font-size:17px}.card h2 small{color:var(--mute);font-weight:400;font-size:12px;margin-inline-start:6px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:14px}.grid .card{margin:0}
.chart{display:flex;align-items:flex-end;justify-content:flex-start;gap:3px;height:190px;direction:ltr;overflow-x:auto;padding-top:18px}
.col{flex:1 0 14px;max-width:44px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;position:relative;min-width:14px}
.col i{display:block;width:100%;background:var(--red);border-radius:4px 4px 0 0;min-height:2px}.col u{display:block;width:100%;background:#4a1418;border-radius:4px 4px 0 0;position:absolute;bottom:18px}
.col i{position:relative;z-index:1;margin-bottom:18px;width:60%}
.col em{position:absolute;bottom:0;font-style:normal;font-size:10px;color:var(--mute);white-space:nowrap}
.col:hover::after{content:attr(data-t);position:absolute;top:-16px;font-size:11px;background:#000;padding:2px 6px;border-radius:6px;white-space:nowrap;z-index:2}
.legend{display:flex;gap:14px;font-size:12px;color:var(--mute);margin-top:6px}.legend span::before{content:"";display:inline-block;width:10px;height:10px;border-radius:3px;margin-inline-end:5px;vertical-align:-1px;background:var(--red)}.legend span.v::before{background:#4a1418}
table{width:100%;border-collapse:collapse;font-size:14px}td{padding:6px 0;border-bottom:1px solid #1c1c1c;vertical-align:middle}
td.n{text-align:left;font-variant-numeric:tabular-nums;width:64px;color:var(--mute)}td.p{text-align:left;width:52px;font-size:12px;color:var(--mute)}
.bar{height:6px;border-radius:3px;background:#262626;margin-top:4px}.bar i{display:block;height:100%;border-radius:3px;background:var(--red)}
.empty{color:var(--mute);font-size:14px}
.login{max-width:360px;margin:12vh auto;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:26px;text-align:center}
.login input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:#0b0b0b;color:var(--txt);font:inherit;margin:14px 0}
.login button{width:100%;padding:12px;border:0;border-radius:12px;background:var(--red);color:#fff;font:inherit;font-weight:600;cursor:pointer}
.err{color:var(--red2);font-size:14px}.note{color:var(--mute);font-size:13px;line-height:1.7}
code{background:#1b1b1b;padding:2px 6px;border-radius:6px;direction:ltr;display:inline-block}
.log{font-size:12px;color:var(--mute);direction:ltr;text-align:left;white-space:pre-wrap;max-height:220px;overflow:auto;margin:0}
</style>
</head>
<body>
<div id="app"></div>
<script>
const STATE="__STATE__";
const app=document.getElementById('app');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const f=n=>Number(n||0).toLocaleString('en');
if(STATE==='nopass'){
 app.innerHTML='<div class="login"><h1>CR<b>7</b> أدمن</h1><p class="note">ما فيه كلمة سر للوحة للحين. من لوحة كلاودفلير: Workers ← cr7-goals ← Settings ← Variables and Secrets ← Add، النوع <b>Secret</b> والاسم <code>ADMIN_PASSWORD</code> والقيمة كلمة السر اللي تبيها. بعدها حدّث هالصفحة.</p></div>';
}else if(STATE==='out'){
 const wrong=new URLSearchParams(location.search).has('wrong');
 app.innerHTML='<form class="login" method="post" action="/admin/login"><h1>CR<b>7</b> أدمن</h1>'+(wrong?'<p class="err">كلمة السر غلط</p>':'')+'<input type="password" name="password" placeholder="كلمة السر" autocomplete="current-password" required autofocus><button>دخول</button></form>';
}else{
 const DIMS=[['page','الصفحة'],['country','الدولة'],['city','المدينة'],['os','نظام التشغيل'],['browser','المتصفح'],['device','نوع الجهاز'],['ref','جاي من وين'],['lang','لغة الجهاز'],['hour','ساعة الزيارة (بتوقيت السعودية)'],['viewpage','مشاهدات كل صفحة'],['skipped','زيارات ما انحسبت (بوتات وغيرها)']];
 const CN=new Intl.DisplayNames(['ar'],{type:'region'}),LN=new Intl.DisplayNames(['ar'],{type:'language'});
 const nice=(d,v)=>{try{if(d==='country'&&/^[A-Z]{2}$/.test(v))return CN.of(v)+' '+v;if(d==='lang'&&v!=='?')return LN.of(v)}catch(e){}if(d==='hour')return v+':00';if(v==='Direct')return 'مباشر (بدون رابط)';if(v==='English')return 'الإنجليزية';if(v==='Arabic')return 'العربية';return v};
 let days=30;
 app.innerHTML='<div class="wrap"><header><h1>CR<b>7</b> لوحة الأدمن</h1><div class="tabs" id="tabs"><button data-d="1">اليوم</button><button data-d="7">7 أيام</button><button data-d="30" class="on">30 يوم</button><button data-d="0">الكل</button><a class="btn" href="/admin/logout">خروج</a></div></header><div id="body"><p class="empty">جاري التحميل…</p></div></div>';
 document.getElementById('tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;days=+b.dataset.d;[...document.querySelectorAll('#tabs button')].forEach(x=>x.classList.toggle('on',x===b));load()};
 const table=(d,rows)=>{if(!rows||!rows.length)return '<p class="empty">ما فيه بيانات للحين</p>';const tot=rows.reduce((a,r)=>a+r[1],0);const max=rows[0][1];
  if(d==='hour')rows=[...rows].sort((a,b)=>a[0].localeCompare(b[0]));
  return '<table>'+rows.slice(0,d==='hour'?24:15).map(([v,n])=>'<tr><td>'+esc(nice(d,v))+'<div class="bar"><i style="width:'+(n/max*100)+'%"></i></div></td><td class="n">'+f(n)+'</td><td class="p">'+(n/tot*100).toFixed(1)+'%</td></tr>').join('')+'</table>'};
 async function load(){
  const r=await fetch('/admin/data?days='+days,{cache:'no-store'});if(r.status===401){location.reload();return}
  const {visits:v,bot:b}=await r.json();
  const sumV=v.days.reduce((a,x)=>a+x.visitors,0),sumP=v.days.reduce((a,x)=>a+x.views,0);
  const max=Math.max(1,...v.days.map(x=>Math.max(x.visitors,x.views)));
  const chart=v.days.length?'<div class="chart">'+v.days.map(x=>'<div class="col" data-t="'+x.day+': '+x.visitors+' زائر · '+x.views+' مشاهدة"><u style="height:calc('+(x.views/max*100)+'% - 18px)"></u><i style="height:'+(x.visitors/max*100)+'%"></i><em>'+x.day.slice(5)+'</em></div>').join('')+'</div><div class="legend"><span>زوار</span><span class="v">مشاهدات</span></div>':'<p class="empty">ما فيه بيانات للحين</p>';
  const g=b.goals,subs=b.subscribers;
  document.getElementById('body').innerHTML=
   '<div class="kpis">'+
   '<div class="kpi"><b>'+f(v.todayVisitors)+'</b><span>زوار اليوم</span></div>'+
   '<div class="kpi"><b>'+f(v.todayViews)+'</b><span>مشاهدات اليوم</span></div>'+
   '<div class="kpi"><b>'+f(sumV)+'</b><span>زوار الفترة</span></div>'+
   '<div class="kpi"><b>'+f(sumP)+'</b><span>مشاهدات الفترة</span></div>'+
   '<div class="kpi"><b>'+(v.days.length?f(Math.round(sumV/v.days.length)):'0')+'</b><span>متوسط الزوار باليوم</span></div>'+
   '<div class="kpi"><b>'+f(v.total)+'</b><span>كل الزوار من البداية</span></div>'+
   '<div class="kpi"><b>'+f(g.total)+'</b><span>عدد أهداف الدون (باقي '+g.left+')</span></div>'+
   '<div class="kpi"><b>'+f(subs)+'</b><span>مشتركين بوت تيليجرام ('+f(b.subsByLang.ar||0)+' عربي · '+f(b.subsByLang.en||0)+' إنجليزي)</span></div>'+
   '</div>'+
   '<div class="card"><h2>الزوار والمشاهدات باليوم<small>كل زائر ينحسب مرة وحدة باليوم، والمشاهدات = كل فتحة للصفحة</small></h2>'+chart+'</div>'+
   '<div class="grid">'+DIMS.map(([d,t])=>'<div class="card"><h2>'+t+'</h2>'+table(d,v.dims[d])+'</div>').join('')+
   '<div class="card"><h2>بوت تيليجرام<small>رسائل بالانتظار: '+f(b.queued)+'</small></h2><pre class="log">'+esc(b.log.map(x=>new Date(x.t).toISOString().slice(5,16).replace('T',' ')+'  '+x.msg).join('\\n')||'-')+'</pre></div>'+
   '</div>'+
   '<p class="note">التفاصيل (النظام، المتصفح، الدولة…) تنجمع من '+esc(v.statsSince||'اليوم')+'. ما ينحفظ أي IP، وزياراتك وأنت داخل كأدمن ما تنحسب.</p>';
 }
 load();setInterval(load,60000);
}
</script>
</body>
</html>`;
