(function(){
 var el=document.getElementById('visits');if(!el||!window.fetch)return;
 var AR=document.documentElement.lang=='ar';
 // Every page view is sent; the server counts each person once a day and leaves out bots.
 // Automated browsers (test tools, Playwright, Puppeteer, Selenium) only read the numbers.
 var add=!navigator.webdriver;
 fetch('/api/visits',add?{method:'POST',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({p:AR?'ar':'en',r:document.referrer||''})}:{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){
  if(!j||j.total==null)return;
  var f=function(n){return Number(n).toLocaleString('en')};
  const t=j.total,r=t%100,w=AR?(t===2?'زائران':r>=3&&r<=10?'زوار':r<=2?'زائر':'زائراً'):(t===1?'visitor':'visitors');
  el.textContent=AR?f(j.today)+' اليوم · '+f(t)+' '+w+' إجمالاً':f(j.today)+' today · '+f(t)+' '+w+' in total';
 }).catch(function(){});
})();
