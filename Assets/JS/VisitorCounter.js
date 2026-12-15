(function(){
 var el=document.getElementById('visits');if(!el||!window.fetch)return;
 var AR=document.documentElement.lang=='ar',day=new Date(Date.now()+3*36e5).toISOString().slice(0,10),k='cr7-visit',inc;
 try{inc=localStorage.getItem(k)!==day}catch(e){inc=true}
 // Automated browsers (test tools, Playwright, Puppeteer, Selenium) only read the numbers, never add to them.
 if(navigator.webdriver)inc=false;
 fetch('/api/visits',{method:inc?'POST':'GET',cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){
  if(!j||j.total==null)return;try{if(inc)localStorage.setItem(k,day)}catch(e){}
  var f=function(n){return Number(n).toLocaleString('en')};
  const t=j.total,r=t%100,w=AR?(t===2?'زائران':r>=3&&r<=10?'زوار':r<=2?'زائر':'زائراً'):(t===1?'visitor':'visitors');
  el.textContent=AR?f(j.today)+' اليوم · '+f(t)+' '+w+' إجمالاً':f(j.today)+' today · '+f(t)+' '+w+' in total';
 }).catch(function(){});
})();
