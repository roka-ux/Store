(function(){
'use strict';
var CFG=window.APP_CONFIG||{};
var DEMO=!CFG.API_URL||/[?&]demo=1/.test(location.search);
var $app=document.getElementById('app');

/* ---------- ثوابت الشاشات ---------- */
var SCREENS={
  dashboard:{t:'لوحة المتابعة',ic:'📊'},
  yarn:{t:'الغزل',ic:'🧶'},
  batches:{t:'النسيج والصباغة',ic:'🏭'},
  cuts:{t:'القص',ic:'✂️'},
  hall:{t:'الصالة',ic:'🧵'},
  deliv:{t:'سجل التسليمات',ic:'🚚'},
  fg:{t:'المخزن التام',ic:'📦'},
  trace:{t:'تتبع التوريدة',ic:'🔎'},
  users:{t:'المستخدمون',ic:'👥'}
};
var SUMMARY={
  yarn:['كود التوريدة','تاريخ التوريد','المورد','نوع الخامة','وزن الغزل (كجم)','رصيد مخزن القص','المقصوص في القص (كجم)','مطابقة التوريدة'],
  batches:['كود الدفعة','كود التوريدة (N)','وزن القماش بعد النسيج','وزن القماش بعد الصباغة (دخول مخزن القص)','تنبيه النسيج','تنبيه الصباغة','تنبيه الرصيد'],
  cuts:['تاريخ القص','رقم القص','رقم التوريدة','الصنف','الموديل','اللون','المقاس','عدد الراقات','عدد الخرط','إجمالي القطع','الوزن (كجم)','نسبة الهالك','نسبة الشريط','فرق حساب القطع','تنبيه الهالك','تنبيه الشريط','تنبيه الكمية'],
  hall:['تاريخ الدخول','رقم القص','الصنف','اللون','المقاس','الموديل','كمية القص (قطعة)','المستلم للصالة','لوكس','إجمالي الدرجة','متبقي للتسليم','الحالة','تنبيه'],
  deliv:['التاريخ','رقم القص','الصنف','اللون','المقاس','لوكس','عيب تشغيل','هالك','ريجا','صباغة','نسيج','إجمالي','تحقق'],
  fg:['التاريخ','رقم القص','الصنف','المقاس','الدرجة','عدد الكراتين','قطع سايبة','إجمالي القطع','تحقق']
};
function scr(k){return SCREENS[k]||{t:String(k==null?'':k),ic:'•'}}
var LEVELS=['','عرض','إدخال','تعديل'];
var S={me:null,pw:'',data:{},lists:{},screen:null,q:'',onlyAlerts:false,loading:false,limit:50};
window.ERP={S:S,SCREENS:SCREENS,alertsOf:alertsOf,render:function(){render()},go:function(k,q){S.screen=k;S.q=q||'';S.onlyAlerts=false;S.limit=50;render();window.scrollTo(0,0)}};

/* ---------- أدوات ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function el(html){var d=document.createElement('div');d.innerHTML=html.trim();return d.firstChild}
function today(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function isPct(h){return /%|نسبة|المتوقع|\(نقطة\)|نصيب/.test(h)}
function fmtNum(n,max){return Number(n).toLocaleString('en-US',{maximumFractionDigits:max==null?2:max})}
function fmt(h,v){
  if(v===''||v==null)return '';
  if(typeof v==='number'){return isPct(h)?fmtNum(v*100,1)+'%':fmtNum(v)}
  if(/^\d{4}-\d\d-\d\d$/.test(v)){return v.slice(8)+'/'+v.slice(5,7)+'/'+v.slice(0,4)}
  return v;
}
function toast(m,bad){var t=el('<div class="toast'+(bad?' bad':'')+'">'+esc(m)+'</div>');document.getElementById('toasts').appendChild(t);setTimeout(function(){t.remove()},3200)}
function ci(tab,h){return tab.headers.indexOf(h)}
function gv(tab,r,h){if(!tab)return '';var i=ci(tab,h);return i<0?'':r.v[i]}
function num(x){x=String(x==null?'':x).replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)}).replace(/٫/g,'.').replace(/,/g,'');var n=Number(x);return isNaN(n)?0:n}
function norm(x){return String(x==null?'':x).toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim()}
function pctTxt(x){return (x*100).toFixed(1).replace(/\.0$/,'')+'%'}
function sum(tab,h){if(!tab)return 0;var i=ci(tab,h);if(i<0)return 0;return tab.rows.reduce(function(a,r){return a+(Number(r.v[i])||0)},0)}
function statusOf(tab,r){
  var worst=null,txt='';
  tab.headers.forEach(function(h,i){if(!tab.calc[i])return;var v=r.v[i];if(typeof v!=='string')return;
    if(v.charAt(0)==='⚠'){worst='bad';txt=txt||v}else if(v.charAt(0)==='ℹ'&&worst!=='bad'){worst='warn';txt=v}});
  return worst?{k:worst,t:txt}:{k:'ok',t:'✓'};
}
function alertsOf(){
  var out=[],info=0;
  Object.keys(S.data).forEach(function(k){var tab=S.data[k];
    tab.rows.forEach(function(r){var key=r.v[ci(tab,tab.key)];
      tab.headers.forEach(function(h,i){if(!tab.calc[i])return;var v=r.v[i];if(typeof v!=='string')return;
        if(v.charAt(0)==='⚠')out.push({tab:k,key:key,h:h,t:v});else if(v.charAt(0)==='ℹ')info++})})});
  return {list:out,info:info};
}

/* ---------- الاتصال ---------- */
function api(action,p){
  p=p||{};p.action=action;
  if(DEMO)return demoApi(p);
  if(S.me){p.user=S.me.name;p.pin=S.pw}
  return fetch(CFG.API_URL,{method:'POST',body:JSON.stringify(p)}).then(function(r){return r.json()}).then(function(j){if(!j.ok)throw new Error(j.error||'خطأ');return j});
}
function cacheKey(){return 'erp_cache_'+(S.me&&S.me.name||'')}
function loadAll(){
  var hit=null;
  if(!DEMO){try{hit=JSON.parse(localStorage.getItem(cacheKey())||'null')}catch(e){}}
  if(hit&&hit.data&&hit.me){S.data=hit.data;S.lists=hit.lists||{};S.me=hit.me;S.loading=false;S.refreshing=true}
  else{S.loading=true}
  var t0=performance.now();document.body.classList.add('refreshing');render();
  return api('all',{user:S.me.name,pin:S.pw}).then(function(j){
    S.me=j.me||S.me;S.lists=j.lists||{};S.ms=j.ms;S.rt=Math.round(performance.now()-t0);
    var data=j.data||{},unknown=[];
    Object.keys(data).forEach(function(k){if(!SCREENS[k]){unknown.push(k);delete data[k]}});
    S.data=data;
    var missing=['hall','deliv'].filter(function(k){return !data[k]});
    S.warn='';
    if(j.v==null||Number(j.v)<9){
      S.warn='نسخة Apps Script اللي على السيرفر قديمة (مش النسخة 9). اعملي Deploy لنسخة جديدة من Code.gs الجديد وبعدها حدّثي الصفحة. لحد ساعتها بعض الشاشات ممكن تبان فاضية.';
    }else if(unknown.length){
      S.warn='السيرفر بيرجع شاشات مش موجودة في الموقع ('+unknown.join('، ')+'). اتأكدي إن ملفات الموقع كلها اترفعت مع بعض.';
    }else if(missing.length&&(S.me.screens||[]).indexOf('hall')>=0){
      S.warn='السيرفر مش بيرجع شاشة '+missing.join(' و ')+'. غالباً تبويبات النسخة 9 مش متعملها تركيب (installV9).';
    }
    S.loading=false;S.refreshing=false;document.body.classList.remove('refreshing');
    if(!DEMO){try{localStorage.setItem(cacheKey(),JSON.stringify({data:j.data,lists:j.lists,me:j.me}))}catch(e){}}render()}).catch(function(e){document.body.classList.remove('refreshing');S.loading=false;S.refreshing=false;
    var msg=String(e&&e.message||e);
    if(msg.indexOf('التبويب غير موجود')>=0){S.warn='تبويبات النسخة 9 لسه مش موجودة في الشيت ('+msg+'). شغلي installV9 من ملف Install.gs الأول، وبعدها حدّثي الصفحة.'}
    else if(msg.indexOf('غير مسجل')<0){S.warn=S.warn||('مشكلة في الاتصال بالسيرفر: '+msg)}
    toast(msg,1);render()});
}
function applyResult(j){
  if(j.data){if(j.data.headers)S.data[S.cur]=j.data;else Object.keys(j.data).forEach(function(k){S.data[k]=j.data[k]})}
  if(j.lists)S.lists=j.lists;
  if(!DEMO){try{localStorage.setItem(cacheKey(),JSON.stringify({data:S.data,lists:S.lists,me:S.me}))}catch(e){}}
}

/* ---------- الدخول ---------- */
function loginView(msg,needPw,name){
  $app.innerHTML='<div class="login"><div class="login-card"><img class="logo-img" src="logo.png" alt="Roka Cotton"><h1 style="margin-bottom:24px">'+esc(CFG.APP_NAME||'نظام متابعة التشغيل')+'</h1>'
  +'<form id="lf"><div class="field"><label>الاسم</label><input class="inp" id="ln" autocomplete="off" placeholder="مثال: أحمد" value="'+esc(name||localStorage.getItem('erp_name')||'')+'"></div>'
  +(needPw?'<div class="field" style="margin-top:14px"><label>كلمة سر الأدمن</label><input class="inp" id="lp" type="password" autocomplete="current-password" autofocus></div>':'')
  +(msg?'<div class="err">'+esc(msg)+'</div>':'')
  +'<div style="margin-top:20px"><button class="btn pri" style="width:100%" id="lb">دخول</button></div></form>'
  +(DEMO?'<span class="demo-tag">وضع تجريبي: بيانات محلية ومش بتتكتب في الشيت</span>':'')+'</div></div>';
  var f=document.getElementById('lf');
  f.onsubmit=function(e){e.preventDefault();
    var n=document.getElementById('ln').value.trim();if(!n){return loginView('اكتبي الاسم',false,'')}
    var b=document.getElementById('lb');b.disabled=true;b.textContent='...';
    var pwEl=document.getElementById('lp');
    if(needPw&&pwEl){S.pw=pwEl.value;S.me={name:n};api('login').then(function(j){S.me=j.me;localStorage.setItem('erp_name',n);start()}).catch(function(er){S.me=null;loginView(er.message,true,n)});return}
    api('check',{user:n}).then(function(j){
      if(!j.ok)return loginView(j.error,false,n);
      if(j.needsPassword)return loginView('',true,j.name);
      S.pw='';S.me={name:j.name};localStorage.setItem('erp_name',j.name);return api('login').then(function(r){S.me=r.me;start()});
    }).catch(function(er){S.me=null;loginView(er.message,false,n)});
  };
}
function start(){
  var sc=S.me.screens.filter(function(s){return SCREENS[s]});
  S.screen=sc[0]||'dashboard';
  loadAll();
}
function logout(){try{localStorage.removeItem(cacheKey())}catch(e){}S.me=null;S.pw='';S.data={};loginView('',false,'')}

/* ---------- الهيكل ---------- */
function navItems(){
  var l=S.me.screens.filter(function(s){return SCREENS[s]});
  if(S.me.admin)l.push('users');
  return l;
}
function render(){
  if(!S.me)return;
  var items=navItems(),al=window.ERPX?ERPX.unread(alertsOf().list):alertsOf().list.length;
  var nav=items.map(function(k){return '<button data-s="'+k+'" class="'+(S.screen===k?'on':'')+'"><span class="ic">'+scr(k).ic+'</span><span>'+scr(k).t+'</span>'+(k==='dashboard'&&al?'<span class="badge">'+al+'</span>':'')+'</button>'}).join('');
  var mnav=items.map(function(k){return '<button data-s="'+k+'" class="'+(S.screen===k?'on':'')+'"><span class="ic">'+scr(k).ic+'</span>'+scr(k).t+'</button>'}).join('');
  $app.innerHTML='<div class="shell"><aside class="side"><div class="brand"><img class="brand-img" src="logo-white.png" alt="Roka Cotton">'+esc(CFG.APP_NAME||'نظام متابعة التشغيل')+'</div><nav class="nav">'+nav+'</nav>'
   +'<div class="me"><div class="avatar grad">'+esc(S.me.name.charAt(0))+'</div><div><div class="n">'+esc(S.me.name)+'</div><div class="r">'+esc(S.me.role||'')+'</div></div><button class="out" id="lo" title="خروج">⏻</button></div></aside>'
   +'<main class="main"><div class="mtop"><img class="mtop-img" src="logo.png" alt="Roka Cotton"><b>'+esc(S.me.name)+'</b><button class="out" id="lo2">⏻</button></div><div id="view"></div></main></div><nav class="mnav">'+mnav+'</nav>';
  Array.prototype.forEach.call($app.querySelectorAll('[data-s]'),function(b){b.onclick=function(){S.screen=b.getAttribute('data-s');S.q='';S.onlyAlerts=false;S.limit=50;render();window.scrollTo(0,0)}});
  document.getElementById('lo').onclick=logout;document.getElementById('lo2').onclick=logout;
  var v=document.getElementById('view');
  var wb=S.warn?'<div class="card" style="border-right:4px solid #f59e0b;background:#fffbeb;margin-bottom:14px"><b>⚠ '+esc(S.warn)+'</b></div>':'';
  if(S.loading){v.innerHTML=wb+'<div class="spin">جاري التحميل...</div>';return}
  try{
    if(S.screen==='dashboard')dashView(v);else if(S.screen==='users')usersView(v);else if(S.screen==='trace')traceView(v);else if(S.screen==='hall')hallView(v);else tableView(v,S.screen);
    if(wb)v.insertAdjacentHTML('afterbegin',wb);
  }catch(err){
    v.innerHTML=wb+'<div class="card"><h3>حصل خطأ في عرض الشاشة</h3><div class="err">'+esc(err&&err.message||err)+'</div>'
      +'<div class="hint" style="margin-top:10px">أغلب السبب إن نسخة Apps Script اللي على السيرفر قديمة أو مش متعمولها Deploy. الخطوات: الشيت &gt; Extensions &gt; Apps Script &gt; امسحي الكود والصقي Code.gs الجديد &gt; احفظي &gt; Deploy &gt; Manage deployments &gt; Edit &gt; Version: New version &gt; Deploy. وبعدين تحديث الصفحة (Ctrl+F5).</div></div>';
  }
}

/* ---------- لوحة المتابعة ---------- */
function kpi(l,v,u,ico,cls){return '<div class="card kpi '+(cls||'')+'"><div class="ico">'+ico+'</div><div class="l">'+l+'</div><div class="v">'+v+(u?'<small>'+u+'</small>':'')+'</div></div>'}
function dashView(v){
  var Y=S.data.yarn,B=S.data.batches,C=S.data.cuts;
  if(!Y){v.innerHTML='<div class="empty">مفيش بيانات</div>';return}
  var A=alertsOf();
  var yarn=sum(Y,'وزن الغزل (كجم)'),sent=sum(B,'وزن الغزل المرسل'),knit=sum(B,'وزن القماش بعد النسيج'),dye=sum(B,'وزن القماش بعد الصباغة (دخول مخزن القص)'),cutw=sum(C,'الوزن (كجم)');
  var html='<div class="top"><div><h2>لوحة متابعة المصنع</h2><div class="sub">أهلاً '+esc(S.me.name)+'، دي صورة لحظية من الشيت'+(S.rt?' <small style="color:#9aa6bd">· التحميل '+(S.rt/1000).toFixed(1)+' ث'+(S.ms!=null?' (منها '+(S.ms/1000).toFixed(1)+' ث قراءة الشيت)':'')+'</small>':'')+'</div></div><div class="sp"></div><button class="btn sec sm" id="rf">↻ تحديث</button></div>';
  html+='<div class="kpis">'
   +kpi('إجمالي الغزل المورد',fmtNum(yarn,0),'كجم','🧶','hero')
   +kpi('قيمة الغزل',fmtNum(sum(Y,'الإجمالي (جنيه)'),0),'ج.م','💰')
   +kpi('القماش بعد الصباغة',fmtNum(dye,0),'كجم','🎨')
   +kpi('رصيد مخزن القص',fmtNum(sum(B,'رصيد مخزن القص'),0),'كجم','📦')
   +kpi('تحت التشغيل',fmtNum(sum(B,'تحت التشغيل (كجم)'),0),'كجم','⏳')
   +kpi('وزن الفرشة الكلي',fmtNum(cutw,0),'كجم','✂️')
   +kpi('إجمالي القطع',fmtNum(sum(C,'إجمالي القطع'),0),'قطعة','👕')
   +kpi('تنبيهات تحتاج مراجعة',(window.ERPX?ERPX.unread(A.list):A.list.length),A.info?('+ '+A.info+' ملحوظة'):'',A.list.length?'⚠️':'✅','alert '+(A.list.length?'':'ok'))
   +'</div>';
  var mx=Math.max(yarn,1);
  function prow(l,n){return '<div class="row"><span>'+l+'</span><div class="bar"><i style="width:'+Math.min(100,n/mx*100)+'%"></i></div><span class="num">'+fmtNum(n,0)+'</span></div>'}
  html+='<div class="grid2"><div class="card"><h3>رحلة الغزل (كجم)</h3><div class="pipe">'+prow('غزل مورد',yarn)+prow('مرسل للنسيج',sent)+prow('بعد النسيج',knit)+prow('بعد الصباغة',dye)+prow('مقصوص',cutw)+'</div></div>';
  html+='<div class="card"><h3>التنبيهات</h3><div class="alist">'+(window.ERPX?ERPX.alertsHtml(A.list):(A.list.length?A.list.slice(0,30).map(function(a){return '<div class="al"><div>⚠️</div><div><b>'+esc(scr(a.tab).t)+' · '+esc(a.key)+'</b>'+esc(a.t.replace(/^⚠\s*/,''))+'<br><span>'+esc(a.h)+'</span></div></div>'}).join(''):'<div class="empty">✅ مفيش تنبيهات</div>'))+'</div></div></div>';
  // جدول التوريدات
  var rows=Y.rows.map(function(r){var g=function(h){return r.v[ci(Y,h)]};var st=statusOf(Y,r);
    return '<tr><td><b>'+esc(g('كود التوريدة'))+'</b></td><td>'+esc(g('الخطة المستهدفة'))+'</td><td class="n">'+fmt('',g('وزن الغزل (كجم)'))+'</td><td class="n">'+fmt('',g('المقصوص في القص (كجم)'))+'</td><td class="n">'+fmt('',g('رصيد مخزن القص'))+'</td><td class="n">'+fmt('',g('الفرق (غزل - محسوب)'))+'</td><td>'+pill(st)+'</td></tr>'}).join('');
  html+='<div class="card" style="margin-bottom:16px"><h3>متابعة كل توريدة غزل</h3><div class="twrap"><table><thead><tr><th>التوريدة</th><th>الخطة</th><th class="n">الغزل</th><th class="n">مقصوص</th><th class="n">رصيد المخزن</th><th class="n">الفرق</th><th>المطابقة</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
  // حسب النوع
  var by={};Y.rows.forEach(function(r){var t=r.v[ci(Y,'نوع الخامة')]||'غير محدد';by[t]=(by[t]||0)+(Number(r.v[ci(Y,'وزن الغزل (كجم)')])||0)});
  var cols=['#4f46e5','#06b6d4','#f59e0b','#10b981','#ec4899','#8b5cf6'],tot=0,keys=Object.keys(by);keys.forEach(function(k){tot+=by[k]});
  var acc=0,R=48,CC=2*Math.PI*R,segs=keys.map(function(k,i){var f=by[k]/tot,d='<circle r="'+R+'" cx="70" cy="70" fill="none" stroke="'+cols[i%6]+'" stroke-width="22" stroke-dasharray="'+(f*CC)+' '+CC+'" stroke-dashoffset="'+(-acc*CC)+'" transform="rotate(-90 70 70)"/>';acc+=f;return d}).join('');
  html+='<div class="card"><h3>الغزل حسب نوع الخامة</h3><div class="donut"><svg width="140" height="140" viewBox="0 0 140 140">'+segs+'<text x="70" y="75" text-anchor="middle" font-size="15" font-weight="700" fill="#0f172a">'+fmtNum(tot,0)+'</text></svg><div class="leg">'+keys.map(function(k,i){return '<div><i style="background:'+cols[i%6]+'"></i>'+esc(k)+' · <b>'+fmtNum(by[k],0)+' كجم</b></div>'}).join('')+'</div></div></div>';
  v.innerHTML=html;
  document.getElementById('rf').onclick=loadAll;
}
function pill(st){var c=st.k==='bad'?'bad':st.k==='warn'?'warn':'ok';return '<span class="pill '+c+'">'+esc(st.t)+'</span>'}

/* ---------- جداول الإدخال ---------- */
function tableView(v,k){
  var tab=S.data[k];S.cur=k;
  if(!tab){v.innerHTML='<div class="empty">مفيش صلاحية أو بيانات</div>';return}
  var can=S.me.level>=2,edit=S.me.level>=3;
  var cols=(SUMMARY[k]||tab.headers).filter(function(h){return ci(tab,h)>=0});
  var q=S.q.trim().toLowerCase();
  var rows=tab.rows.filter(function(r){
    if(S.onlyAlerts&&statusOf(tab,r).k==='ok')return false;
    return !q||r.v.some(function(x){return String(x).toLowerCase().indexOf(q)>=0})}).slice().reverse();
  var total=rows.length;rows=rows.slice(0,S.limit);
  var html='<div class="top"><div><h2>'+esc(tab.title)+'</h2><div class="sub">'+tab.rows.length+' سجل · الصفوف الجاهزة لحد '+tab.max+'</div></div><div class="sp"></div>'
   +(can&&k==='cuts'?'<button class="btn pri sm" id="badd">＋ إضافة قص (بكل التفاصيل)</button>':'')
   +(can&&k!=='cuts'?'<button class="btn sec sm" id="bbulk">▦ إضافة مجمّعة</button><button class="btn pri sm" id="badd">＋ إضافة</button>':'')+'</div>';
  html+='<div class="tools"><div class="search"><input class="inp" id="q" placeholder="بحث..." value="'+esc(S.q)+'"></div><label class="chk"><input type="checkbox" id="oa" '+(S.onlyAlerts?'checked':'')+'> التنبيهات فقط</label></div>';
  function cell(r,h){var i=ci(tab,h),val=r.v[i],c=tab.calc[i],s=String(val);
    if(typeof val==='string'&&/^[⚠ℹ✓]/.test(val)){var kk=val.charAt(0)==='⚠'?'bad':val.charAt(0)==='ℹ'?'warn':'ok';return '<td class="calc"><span class="pill '+kk+'">'+esc(val)+'</span></td>'}
    return '<td class="'+(typeof val==='number'?'n ':'')+(c?'calc':'')+'">'+esc(fmt(h,val))+'</td>'}
  html+='<div class="twrap desk card" style="padding:0"><table><thead><tr>'+cols.map(function(h){return '<th>'+esc(h)+'</th>'}).join('')+'</tr></thead><tbody>'
   +rows.map(function(r){return '<tr data-r="'+r.r+'">'+cols.map(function(h){return cell(r,h)}).join('')+'</tr>'}).join('')+'</tbody></table>'+(rows.length?'':'<div class="empty">مفيش سجلات</div>')+'</div>';
  html+='<div class="cards">'+rows.map(function(r){var st=statusOf(tab,r),g=function(h){return fmt(h,r.v[ci(tab,h)])};
    var kv=cols.slice(1).filter(function(h){var x=r.v[ci(tab,h)];return x!==''&&x!=null&&!(typeof x==='string'&&/^[⚠ℹ✓]/.test(x))}).slice(0,4).map(function(h){return '<div class="kv"><span>'+esc(h.replace(/ \(.*\)/,''))+'</span><b>'+esc(g(h))+'</b></div>'}).join('');
    return '<div class="rc" data-r="'+r.r+'"><div class="h"><span>'+esc(g(cols[0]))+'</span>'+pill(st)+'</div>'+kv+'</div>'}).join('')+(rows.length?'':'<div class="empty">مفيش سجلات</div>')+'</div>';
  if(total>rows.length)html+='<div class="more"><button class="btn sec sm" id="more">عرض المزيد ('+(total-rows.length)+' متبقي من '+total+')</button></div>';
  v.innerHTML=html;
  var mo=document.getElementById('more');if(mo)mo.onclick=function(){S.limit+=50;var y=window.scrollY;tableView(v,k);window.scrollTo(0,y)};
  var qi=document.getElementById('q'),qt=null;qi.oninput=function(){S.q=qi.value;S.limit=50;var p=qi.selectionStart;clearTimeout(qt);qt=setTimeout(function(){tableView(v,k);var n=document.getElementById('q');n.focus();n.setSelectionRange(p,p)},150)};
  document.getElementById('oa').onchange=function(e){S.onlyAlerts=e.target.checked;S.limit=50;tableView(v,k)};
  if(can){document.getElementById('badd').onclick=function(){if(k==='cuts')cutModal();else formModal(k)};if(k!=='cuts')document.getElementById('bbulk').onclick=function(){bulkModal(k)}}
  Array.prototype.forEach.call(v.querySelectorAll('[data-r]'),function(n){n.onclick=function(){detailModal(k,Number(n.getAttribute('data-r')))}});
}

/* ---------- النوافذ ---------- */
function modal(title,body,foot,wide){
  var o=el('<div class="ov"><div class="modal'+(wide?' wide':'')+'"><div class="mh"><h3>'+title+'</h3><button class="x">✕</button></div><div class="mb">'+body+'</div><div class="mf"></div></div></div>');
  document.body.appendChild(o);
  var close=function(){o.remove()};
  o.querySelector('.x').onclick=close;o.addEventListener('mousedown',function(e){if(e.target===o&&!o.querySelector('.keep'))close()});
  var mf=o.querySelector('.mf');(foot||[]).forEach(function(b){mf.appendChild(b)});if(!(foot||[]).length)mf.remove();
  o.close=close;return o;
}
function btn(t,cls,fn){var b=el('<button class="btn '+cls+'">'+t+'</button>');b.onclick=fn;return b}
function listFor(t){var m=/^(?:select|combo):(.+)$/.exec(t);return m?(S.lists[m[1]]||[]):null}
var uid=0;
function inputHtml(f,val,id){
  var t=f.t,l=listFor(t),req=f.h===S.data[S.cur].key;
  if(/^select:/.test(t)){
    if(/^select:(items|mainItems)$/.test(t)){var dl2='dl'+id;return '<input class="inp" id="'+id+'" list="'+dl2+'" value="'+esc(val==null?'':val)+'" autocomplete="off" placeholder="اكتبي للبحث..."><datalist id="'+dl2+'">'+(l||[]).map(function(x){return '<option value="'+esc(x)+'">'}).join('')+'</datalist>'}
    return '<select class="inp" id="'+id+'"><option value=""></option>'+(l||[]).map(function(x){return '<option'+(x===val?' selected':'')+'>'+esc(x)+'</option>'}).join('')+'</select>';}
  if(/^combo:/.test(t)){var dl='dl'+id;return '<input class="inp" id="'+id+'" list="'+dl+'" value="'+esc(val==null?'':val)+'" autocomplete="off"><datalist id="'+dl+'">'+(l||[]).map(function(x){return '<option value="'+esc(x)+'">'}).join('')+'</datalist>'}
  if(t==='date')return '<input class="inp" type="date" id="'+id+'" value="'+esc(val||'')+'">';
  if(t==='num')return '<input class="inp" type="text" inputmode="decimal" id="'+id+'" value="'+esc(val==null?'':val)+'">';
  return '<input class="inp" id="'+id+'" value="'+esc(val==null?'':val)+'">';
}
function readVal(f,id){var v=document.getElementById(id).value.trim();if(f.t==='num'){v=v.replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)}).replace('٫','.').replace(/,/g,'');if(v!==''&&isNaN(Number(v)))throw new Error('رقم غير صحيح: '+f.h)}return v}
function formModal(k,row){
  S.cur=k;var tab=S.data[k],id='f'+(++uid),cur=null;
  if(row)cur=tab.rows.filter(function(r){return r.r===row})[0];
  var h='<div class="fg">'+tab.fields.map(function(f,i){
    var val=cur?cur.v[f.i]:(f.t==='date'?today():'');
    var long=/ملاحظات/.test(f.h);
    return '<div class="field'+(long?' full':'')+'"><label>'+esc(f.h)+(f.h===tab.key?' <span class="reqs">*</span>':'')+'</label>'+inputHtml(f,val,id+'_'+i)+'</div>'}).join('')+'</div><div class="hint">الأعمدة المحسوبة بتتحدث لوحدها في الشيت.</div>';
  var m;var save=btn(row?'حفظ التعديل':'حفظ','pri',function(){
    try{
      var o={};tab.fields.forEach(function(f,i){o[f.h]=readVal(f,id+'_'+i)});
      if(!o[tab.key])throw new Error('الحقل مطلوب: '+tab.key);
      save.disabled=true;save.textContent='جاري الحفظ...';
      var p=row?api('update',{tab:k,row:row,values:o}):api('add',{tab:k,rows:[o]});
      p.then(function(j){S.cur=k;applyResult(j);m.close();render();toast(row?'اتعدّل':'اتسجل ✓')}).catch(function(e){save.disabled=false;save.textContent='حفظ';toast(e.message,1)});
    }catch(e){toast(e.message,1)}
  });
  m=modal((row?'تعديل · ':'إضافة · ')+esc(tab.title),h,[save,btn('إلغاء','sec',function(){m.close()})]);
  var first=m.querySelector('input,select');if(first&&!/Mobi|Android/.test(navigator.userAgent))first.focus();
}
function detailModal(k,row){
  S.cur=k;var tab=S.data[k],r=tab.rows.filter(function(x){return x.r===row})[0];if(!r)return;
  var h='<div class="dl">'+tab.headers.map(function(hh,i){var v=r.v[i];if(v===''||v==null)return '';var full=/ملاحظات|تنبيه|مطابقة|تحقق/.test(hh);
    return '<div class="'+(tab.calc[i]?'c ':'')+(full?'full':'')+'"><span>'+esc(hh)+(tab.calc[i]?' · تلقائي':'')+'</span><b>'+esc(fmt(hh,v))+'</b></div>'}).join('')+'</div>';
  var foot=[],m;
  if(S.me.level>=3){
    foot.push(btn('✎ تعديل','pri',function(){m.close();formModal(k,row)}));
    foot.push(btn('حذف','dng',function(){if(!confirm('تأكيد مسح بيانات هذا الصف؟ (المعادلات هتفضل زي ما هي)'))return;
      api('remove',{tab:k,row:row}).then(function(j){S.cur=k;applyResult(j);m.close();render();toast('اتمسح')}).catch(function(e){toast(e.message,1)})}));
  }
  m=modal(esc(tab.title)+' · '+esc(r.v[ci(tab,tab.key)]),h,foot);
}
/* إضافة مجمّعة: جدول بلصق من إكسل */
function bulkModal(k){
  S.cur=k;var tab=S.data[k],id='b'+(++uid),F=tab.fields,n=5;
  function normDate(s){s=String(s).trim();var m=/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(s);if(m)return m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2);return s}
  function rowHtml(ri){return '<tr>'+F.map(function(f,i){var sty=f.t==='date'?'min-width:140px':f.t==='num'?'min-width:96px':'';
      return '<td>'+inputHtml(f,f.t==='date'?'':'',id+'_'+ri+'_'+i).replace('class="inp"','class="inp" style="'+sty+'" data-c="'+i+'"')+'</td>'}).join('')+'<td><button class="rm" type="button">✕</button></td></tr>'}
  var h='<div class="hint">اكتبي أو الصقي من إكسل (Ctrl+V) في أول خانة، والصفوف الفاضية بتتتجاهل. الحقل المطلوب: <b>'+esc(tab.key)+'</b></div><div style="overflow:auto"><table class="bt"><thead><tr>'+F.map(function(f){return '<th>'+esc(f.h)+'</th>'}).join('')+'<th></th></tr></thead><tbody id="'+id+'">';
  for(var i=0;i<n;i++)h+=rowHtml(i);
  h+='</tbody></table></div><div style="margin-top:10px"><button class="btn sec sm" id="'+id+'a" type="button">＋ صف</button></div>';
  var m,save=btn('حفظ الكل','pri',function(){
    try{
      var rows=[],trs=m.querySelectorAll('#'+id+' tr');
      Array.prototype.forEach.call(trs,function(tr,ri){
        var o={},any=false;F.forEach(function(f,i){var e=tr.querySelector('[data-c="'+i+'"]');var v=e.value.trim();if(f.t==='num'){v=v.replace(/,/g,'');if(v!==''&&isNaN(Number(v)))throw new Error('رقم غير صحيح في الصف '+(ri+1)+': '+f.h)}o[f.h]=v;if(v)any=true});
        if(any){if(!o[tab.key])throw new Error('الصف '+(ri+1)+': '+tab.key+' مطلوب');rows.push(o)}});
      if(!rows.length)throw new Error('مفيش صفوف للحفظ');
      save.disabled=true;save.textContent='جاري الحفظ...';
      api('add',{tab:k,rows:rows}).then(function(j){S.cur=k;applyResult(j);m.close();render();toast('اتسجل '+rows.length+' صف ✓')}).catch(function(e){save.disabled=false;save.textContent='حفظ الكل';toast(e.message,1)});
    }catch(e){toast(e.message,1)}});
  m=modal('إضافة مجمّعة · '+esc(tab.title),h,[save,btn('إلغاء','sec',function(){m.close()})],true);
  var tb=m.querySelector('#'+id);
  function wire(){Array.prototype.forEach.call(tb.querySelectorAll('.rm'),function(b){b.onclick=function(){if(tb.rows.length>1)b.closest('tr').remove()}})}
  wire();
  m.querySelector('#'+id+'a').onclick=function(){var t=document.createElement('tbody');t.innerHTML=rowHtml(tb.rows.length+Math.floor(Math.random()*1e5));tb.appendChild(t.firstChild);wire()};
  tb.addEventListener('paste',function(e){
    var txt=(e.clipboardData||window.clipboardData).getData('text');if(!txt||(txt.indexOf('\t')<0&&txt.indexOf('\n')<0))return;
    e.preventDefault();var t=e.target,tr=t.closest('tr'),c0=Number(t.getAttribute('data-c'));
    var lines=txt.replace(/\r/g,'').replace(/\n$/,'').split('\n');
    lines.forEach(function(ln,li){
      while(tr.parentNode.rows.length<=tr.rowIndex-1+li){m.querySelector('#'+id+'a').click()}
      var target=tr.parentNode.rows[tr.rowIndex-1+li];
      ln.split('\t').forEach(function(cv,ci2){var e2=target.querySelector('[data-c="'+(c0+ci2)+'"]');if(!e2)return;var f=F[c0+ci2];e2.value=f.t==='date'?normDate(cv):cv.trim()})});
  });
}
/* قص كامل */
function cutModal(){
  var C=S.data.cuts;
  if(!C){toast('محتاج صلاحية على القص',1);return}
  S.cur='cuts';
  var id='c'+(++uid);
  var models=S.lists.models||[],items=S.lists.items||[],colors=S.lists.colors||[];
  function fld(lab,inner,req,full){return '<div class="field'+(full?' full':'')+'"><label>'+esc(lab)+(req?' <span class="reqs">*</span>':'')+'</label>'+inner+'</div>'}
  function lineHtml(){
    return '<div class="ln" style="grid-template-columns:1.5fr .85fr .7fr .65fr .65fr .65fr 1fr 62px 34px">'
     +'<input class="inp" data-f="item" list="'+id+'it" placeholder="الصنف" autocomplete="off">'
     +'<input class="inp" data-f="color" list="'+id+'cl" placeholder="اللون" autocomplete="off">'
     +'<select class="inp" data-f="size"></select>'
     +'<input class="inp" data-f="layers" inputmode="decimal" placeholder="الراقات">'
     +'<input class="inp" data-f="lays" inputmode="decimal" placeholder="الخرط">'
     +'<input class="inp" data-f="rolls" inputmode="decimal" placeholder="الاتواب">'
     +'<input class="inp" data-f="note" placeholder="رسالة">'
     +'<span class="pcs" title="عدد القطع">0</span>'
     +'<button class="rm" type="button">✕</button></div>';
  }
  var h='<div class="hint">القص الواحد = وزن واحد، وممكن يحتوي أكتر من صنف/لون/مقاس. عدد القطع = الراقات × الخرط.</div>'
   +'<div class="sec">① بيانات القص</div><div class="fg">'
   +fld('رقم القص','<input class="inp" id="'+id+'no" autocomplete="off">',1)
   +fld('تاريخ القص','<input class="inp" type="date" id="'+id+'dt" value="'+today()+'">')
   +fld('الموديل','<select class="inp" id="'+id+'md"><option value=""></option>'+models.map(function(x){return '<option>'+esc(x)+'</option>'}).join('')+'</select>',1)
   +fld('رقم التوريدة','<input class="inp" id="'+id+'sp" list="'+id+'ys" autocomplete="off"><datalist id="'+id+'ys">'+(S.lists.yarnCodes||[]).map(function(x){return '<option value="'+esc(x)+'">'}).join('')+'</datalist>',1)
   +fld('الوزن (كجم)','<input class="inp" id="'+id+'wt" inputmode="decimal">',1)
   +fld('وزن الشريط (كجم)','<input class="inp" id="'+id+'rb" inputmode="decimal">')
   +fld('وزن الهالك (كجم)','<input class="inp" id="'+id+'ws" inputmode="decimal">')
   +'</div>'
   +'<div class="sec">② بنود القص <small>(الصنف · اللون · المقاس · الراقات · الخرط · الاتواب)</small></div>'
   +'<div class="lines" id="'+id+'l">'+lineHtml()+'</div>'
   +'<button class="btn sec sm" type="button" id="'+id+'add" style="margin-top:8px">＋ بند</button>'
   +'<div class="cutsum" id="'+id+'s"></div>'
   +'<datalist id="'+id+'it">'+items.map(function(x){return '<option value="'+esc(x)+'">'}).join('')+'</datalist>'
   +'<datalist id="'+id+'cl">'+colors.map(function(x){return '<option value="'+esc(x)+'">'}).join('')+'</datalist>';
  var m,save=btn('حفظ القص','pri',function(){
    try{
      var no=m.querySelector('#'+id+'no').value.trim();
      if(!no)throw new Error('رقم القص مطلوب');
      var dup=S.data.cuts.rows.filter(function(r){return String(gv(S.data.cuts,r,'رقم القص')).trim()===no});
      if(dup.length)throw new Error('رقم القص موجود قبل كده: '+no);
      var sp=m.querySelector('#'+id+'sp').value.trim();
      if(!sp)throw new Error('رقم التوريدة مطلوب');
      if((S.lists.yarnCodes||[]).indexOf(sp)<0)throw new Error('رقم التوريدة مش مسجل في الغزل: '+sp);
      var md=m.querySelector('#'+id+'md').value.trim();
      if(!md)throw new Error('اختاري الموديل');
      var wt=num(m.querySelector('#'+id+'wt').value);
      if(!(wt>0))throw new Error('وزن القص مطلوب');
      var head={'رقم القص':no,'تاريخ القص':m.querySelector('#'+id+'dt').value||today(),'الموديل':md,'رقم التوريدة':sp,
        'الوزن (كجم)':wt,'وزن الشريط (كجم)':m.querySelector('#'+id+'rb').value.trim(),'وزن الهالك (كجم)':m.querySelector('#'+id+'ws').value.trim()};
      var lines=[];
      Array.prototype.forEach.call(m.querySelectorAll('#'+id+'l .ln'),function(ln){
        function v(f){var e=ln.querySelector('[data-f="'+f+'"]');return e?String(e.value).trim():''}
        if(!v('item')&&!v('size')&&!v('layers'))return;
        if(!v('item'))throw new Error('الصنف مطلوب في كل بند');
        if(!v('size'))throw new Error('المقاس مطلوب: '+v('item'));
        if(!(num(v('layers'))>0)||!(num(v('lays'))>0))throw new Error('الراقات والخرط لازم أكبر من صفر: '+v('item'));
        lines.push({'الصنف':v('item'),'اللون':v('color'),'المقاس':v('size'),'عدد الراقات':num(v('layers')),'عدد الخرط':num(v('lays')),'عدد الاتواب':v('rolls'),'رسالة':v('note')});
      });
      if(!lines.length)throw new Error('سجلي بند واحد على الأقل');
      save.disabled=true;save.textContent='جاري الحفظ...';
      api('addCut',{head:head,lines:lines}).then(function(j){S.cur='cuts';applyResult(j);m.close();render();toast('اتسجل القص '+no+' ✓')}).catch(function(e){save.disabled=false;save.textContent='حفظ القص';toast(e.message,1)});
    }catch(e){toast(e.message,1)}
  });
  m=modal('✂️ تسجيل قص جديد',h,[save,btn('إلغاء','sec',function(){m.close()})],true);
  function sizeFill(ln){
    var it=ln.querySelector('[data-f="item"]').value.trim();
    var arr=(S.lists.itemSizes||{})[it];
    if(!arr||!arr.length)arr=S.lists.sizes||[];
    var sel=ln.querySelector('[data-f="size"]'),cur=sel.value;
    sel.innerHTML='<option value=""></option>'+arr.map(function(x){return '<option'+(x===cur?' selected':'')+'>'+esc(x)+'</option>'}).join('');
  }
  function recalc(){
    var tot=0;
    Array.prototype.forEach.call(m.querySelectorAll('#'+id+'l .ln'),function(ln){
      var a=num(ln.querySelector('[data-f="layers"]').value),b=num(ln.querySelector('[data-f="lays"]').value);
      var p=a*b;tot+=p;ln.querySelector('.pcs').textContent=p?fmtNum(p,0):'0';
    });
    var wt=num(m.querySelector('#'+id+'wt').value),rb=num(m.querySelector('#'+id+'rb').value),ws=num(m.querySelector('#'+id+'ws').value);
    var md=m.querySelector('#'+id+'md').value,cfg=(S.lists.modelCfg||{})[md];
    var t='<div class="kv"><span>إجمالي القطع</span><b>'+fmtNum(tot,0)+'</b></div><div class="kv"><span>عدد البنود</span><b>'+m.querySelectorAll('#'+id+'l .ln').length+'</b></div>';
    if(wt>0){
      var rp=rb/wt,wp=ws/wt;
      var ra=cfg&&cfg.rib!=null&&Math.abs(rp-cfg.rib)>(cfg.tol==null?0.03:cfg.tol);
      var wa=cfg&&cfg.wmax!=null&&wp>cfg.wmax;
      t+='<div class="kv"><span>الشريط</span><b class="'+(ra?'bad':'')+'">'+pctTxt(rp)+(cfg&&cfg.rib!=null?' (المتوقع '+pctTxt(cfg.rib)+')':'')+(ra?' ⚠':'')+'</b></div>';
      t+='<div class="kv"><span>الهالك</span><b class="'+(wa?'bad':'')+'">'+pctTxt(wp)+(cfg&&cfg.wmax!=null?' (الحد '+pctTxt(cfg.wmax)+')':'')+(wa?' ⚠':'')+'</b></div>';
    }
    m.querySelector('#'+id+'s').innerHTML=t;
  }
  function wire(){
    Array.prototype.forEach.call(m.querySelectorAll('#'+id+'l .ln'),function(ln){
      ln.querySelector('.rm').onclick=function(){if(m.querySelectorAll('#'+id+'l .ln').length>1){ln.remove();recalc()}};
      var it=ln.querySelector('[data-f="item"]');
      it.onchange=function(){sizeFill(ln)};it.oninput=function(){sizeFill(ln)};
      sizeFill(ln);
    });
  }
  wire();recalc();
  m.addEventListener('input',recalc);m.addEventListener('change',recalc);
  m.querySelector('#'+id+'add').onclick=function(){
    var d=document.createElement('div');d.innerHTML=lineHtml();m.querySelector('#'+id+'l').appendChild(d.firstChild);wire();recalc();
  };
}

/* ---------- الصالة ---------- */
var HALLCOLS=['رقم القص','الصنف','المقاس','الموديل','كمية القص (قطعة)','المستلم للصالة','لوكس','إجمالي الدرجة','متبقي للتسليم','الحالة','تنبيه'];
function hallView(v){
  var T=S.data.hall;
  if(!T){v.innerHTML='<div class="empty">مفيش صلاحية على الصالة</div>';return}
  S.cur='hall';if(!S.sel)S.sel={};
  var canIn=S.me.level>=2,canEdit=S.me.level>=3;
  var q=norm(S.q),f=S.hf||'all';
  var all=T.rows;
  var rows=all.filter(function(r){
    var st=String(gv(T,r,'الحالة')),al=String(gv(T,r,'تنبيه')),rem=num(gv(T,r,'متبقي للتسليم'));
    if(f==='run'&&st!=='تحت التشغيل')return false;
    if(f==='done'&&st.indexOf('خلصت')<0)return false;
    if(f==='alert'&&al.charAt(0)!=='⚠')return false;
    if(f==='rem'&&!(rem>0))return false;
    if(!q)return true;
    return ['رقم القص','الصنف','اللون','المقاس','الموديل'].some(function(h){return norm(gv(T,r,h)).indexOf(q)>=0});
  }).slice().reverse();
  var running=all.filter(function(r){return String(gv(T,r,'الحالة'))==='تحت التشغيل'}).length;
  var ready=all.filter(function(r){return String(gv(T,r,'الحالة')).indexOf('خلصت')>=0}).length;
  var html='<div class="top"><div><h2>الصالة (تحت التشغيل)</h2><div class="sub">'+all.length+' صنف · تحت التشغيل '+running+' · جاهز للترحيل '+ready+'</div></div><div class="sp"></div>'
   +(canIn?'<button class="btn sec sm" id="hin">＋ دخول من القص</button><button class="btn pri sm" id="hdel">＋ إضافة تسليم</button>':'')+'</div>';
  html+='<div class="tools"><div class="search"><input class="inp" id="q" placeholder="بحث: قص / صنف / مقاس / موديل..." value="'+esc(S.q)+'"></div>'
   +'<select class="inp" id="hf" style="max-width:190px"><option value="all"'+(f==='all'?' selected':'')+'>كل الأصناف</option>'
   +'<option value="run"'+(f==='run'?' selected':'')+'>تحت التشغيل</option>'
   +'<option value="rem"'+(f==='rem'?' selected':'')+'>باقي كميات</option>'
   +'<option value="alert"'+(f==='alert'?' selected':'')+'>بها تنبيه</option>'
   +'<option value="done"'+(f==='done'?' selected':'')+'>جاهز للترحيل</option></select>'
   +(canEdit?'<button class="btn sec sm" id="hclose">✔ ترحيل وإقفال المحدد</button>':'')
   +(S.me.admin?'<button class="btn dng sm" id="hrm">🗑 حذف المحدد</button>':'')+'</div>';
  function cell(r,h){
    var i=ci(T,h),val=r.v[i],s=String(val);
    if(typeof val==='string'&&/^[⚠ℹ✓]/.test(val)){var kk=val.charAt(0)==='⚠'?'bad':val.charAt(0)==='ℹ'?'warn':'ok';return '<td><span class="pill '+kk+'">'+esc(val)+'</span></td>'}
    if(h==='الحالة'){var c=s.indexOf('خلصت')>=0?'ok':s==='تحت التشغيل'?'warn':'mut';return '<td><span class="pill '+c+'">'+esc(s)+'</span></td>'}
    return '<td class="'+(typeof val==='number'?'n ':'')+(T.calc[i]?'calc':'')+'">'+esc(fmt(h,val))+'</td>';
  }
  html+='<div class="twrap desk card" style="padding:0"><table><thead><tr><th style="width:34px"><input type="checkbox" id="all" style="width:18px;height:18px"></th>'+HALLCOLS.map(function(h){return '<th>'+esc(h)+'</th>'}).join('')+'</tr></thead><tbody>'
   +rows.map(function(r){return '<tr data-r="'+r.r+'"><td><input type="checkbox" data-sel="'+r.r+'" style="width:18px;height:18px"'+(S.sel[r.r]?' checked':'')+'></td>'+HALLCOLS.map(function(h){return cell(r,h)}).join('')+'</tr>'}).join('')
   +'</tbody></table>'+(rows.length?'':'<div class="empty">مفيش أصناف مطابقة</div>')+'</div>';
  html+='<div class="cards">'+rows.map(function(r){
    return '<div class="rc" data-r="'+r.r+'"><div class="h"><label class="chk"><input type="checkbox" data-sel="'+r.r+'" style="width:22px;height:22px"'+(S.sel[r.r]?' checked':'')+'></label><span><b>'+esc(gv(T,r,'الصنف'))+'</b> · '+esc(gv(T,r,'المقاس'))+'</span>'+pill(statusOf(T,r))+'</div>'
     +'<div class="kv"><span>القص</span><b>'+esc(gv(T,r,'رقم القص'))+'</b></div>'
     +'<div class="kv"><span>المستلم / كمية القص</span><b>'+fmtNum(num(gv(T,r,'المستلم للصالة')),0)+' / '+fmtNum(num(gv(T,r,'كمية القص (قطعة)')),0)+'</b></div>'
     +'<div class="kv"><span>لوكس / درجة</span><b>'+fmtNum(num(gv(T,r,'لوكس')),0)+' / '+fmtNum(num(gv(T,r,'إجمالي الدرجة')),0)+'</b></div>'
     +'<div class="kv"><span>متبقي للتسليم</span><b>'+fmtNum(num(gv(T,r,'متبقي للتسليم')),0)+'</b></div>'
     +'<div class="kv"><span>الحالة</span><b>'+esc(gv(T,r,'الحالة'))+'</b></div></div>'}).join('')+(rows.length?'':'<div class="empty">مفيش أصناف مطابقة</div>')+'</div>';
  v.innerHTML=html;
  var qi=document.getElementById('q'),qt=null;
  qi.oninput=function(){S.q=qi.value;var p=qi.selectionStart;clearTimeout(qt);qt=setTimeout(function(){hallView(v);var n=document.getElementById('q');n.focus();n.setSelectionRange(p,p)},200)};
  document.getElementById('hf').onchange=function(e){S.hf=e.target.value;hallView(v)};
  var allBox=document.getElementById('all');
  if(allBox)allBox.onchange=function(){Array.prototype.forEach.call(v.querySelectorAll('[data-sel]'),function(b){b.checked=allBox.checked;S.sel[b.getAttribute('data-sel')]=allBox.checked})};
  Array.prototype.forEach.call(v.querySelectorAll('[data-sel]'),function(b){b.onchange=function(){S.sel[b.getAttribute('data-sel')]=b.checked}});
  Array.prototype.forEach.call(v.querySelectorAll('[data-r]'),function(n){n.addEventListener('click',function(e){if(e.target.closest('[data-sel]')||e.target.closest('label'))return;detailModal('hall',Number(n.getAttribute('data-r')))})});
  if(canIn){document.getElementById('hin').onclick=function(){hallInModal()};document.getElementById('hdel').onclick=function(){delivModal()}}
  function picked(){return Object.keys(S.sel).filter(function(k){return S.sel[k]}).map(Number)}
  if(canEdit)document.getElementById('hclose').onclick=function(){
    var sel=picked();if(!sel.length)return toast('اختاري صنف واحد على الأقل',1);
    var rem=0;sel.forEach(function(rn){var r=all.filter(function(x){return x.r===rn})[0];if(r)rem+=num(gv(T,r,'متبقي للتسليم'))});
    var msg=rem>0?('في '+fmtNum(rem,0)+' قطعة لسه متبقية في الأصناف المختارة. ترحيلها محتاج صلاحية الأدمن. تكملة؟'):('ترحيل وإقفال '+sel.length+' صنف؟ (هيتشالوا من الصالة)');
    if(!confirm(msg))return;
    api('closeHall',{rows:sel}).then(function(j){S.sel={};applyResult(j);render();toast('اترحّل '+sel.length+' صنف')}).catch(function(e){toast(e.message,1)});
  };
  if(S.me.admin)document.getElementById('hrm').onclick=function(){
    var sel=picked();if(!sel.length)return toast('اختاري صنف واحد على الأقل',1);
    if(!confirm('حذف '+sel.length+' صنف من الصالة نهائياً؟ الكميات المسجلة في سجل التسليمات هتفضل زي ما هي.'))return;
    api('closeHall',{rows:sel}).then(function(j){S.sel={};applyResult(j);render();toast('اتمسح '+sel.length+' صنف')}).catch(function(e){toast(e.message,1)});
  };
}

/* نافذة: دخول أصناف من القص للصالة */
function hallInModal(preset){
  var C=S.data.cuts,H=S.data.hall;
  if(!C||!H){toast('محتاج صلاحية على القص والصالة',1);return}
  var id='h'+(++uid);
  var map={},order=[];
  C.rows.forEach(function(r){
    var c=String(gv(C,r,'رقم القص'));if(!c)return;
    var k=[c,gv(C,r,'الصنف'),gv(C,r,'اللون'),gv(C,r,'المقاس')].join('|');
    if(!map[k]){map[k]={k:k,cut:c,item:gv(C,r,'الصنف'),color:gv(C,r,'اللون'),size:gv(C,r,'المقاس'),model:gv(C,r,'الموديل'),pcs:0};order.push(k)}
    map[k].pcs+=num(gv(C,r,'إجمالي القطع'));
  });
  var inHall={};
  H.rows.forEach(function(r){inHall[[gv(H,r,'رقم القص'),gv(H,r,'الصنف'),gv(H,r,'اللون'),gv(H,r,'المقاس')].join('|')]=num(gv(H,r,'المستلم للصالة'))});
  var cuts=(S.lists.cutNumbers||[]).slice().reverse();
  var h='<div class="hint">اختاري رقم القص (تقدر تكتبي للبحث)، وهتظهر الأصناف اللي لسه ما دخلتش الصالة. حددي الكمية لكل صنف.</div>'
   +'<div class="fg"><div class="field full"><label>رقم القص <span class="reqs">*</span></label><input class="inp" id="'+id+'c" list="'+id+'cl" autocomplete="off" value="'+esc(preset||'')+'"><datalist id="'+id+'cl">'+cuts.map(function(x){return '<option value="'+esc(x)+'">'}).join('')+'</datalist></div></div>'
   +'<div class="sec">الأصناف المتبقية</div><div id="'+id+'box"><div class="empty">اختاري رقم القص الأول</div></div>';
  var m,save=btn('إدراج في الصالة','pri',function(){
    try{
      var rows=[];
      Array.prototype.forEach.call(m.querySelectorAll('#'+id+'box tr[data-k]'),function(tr){
        var cb=tr.querySelector('input[type=checkbox]');if(!cb||!cb.checked)return;
        var qty=num(tr.querySelector('[data-q]').value);
        if(!(qty>0))return;
        var d=map[tr.getAttribute('data-k')];
        rows.push({'رقم القص':d.cut,'الصنف':d.item,'اللون':d.color,'المقاس':d.size,'المستلم للصالة':qty});
      });
      if(!rows.length)throw new Error('حددي صنف وكمية');
      save.disabled=true;save.textContent='جاري الإدراج...';
      api('addHall',{rows:rows}).then(function(j){S.cur='hall';applyResult(j);m.close();S.screen='hall';render();toast('دخل '+rows.length+' صنف للصالة ✓')}).catch(function(e){save.disabled=false;save.textContent='إدراج في الصالة';toast(e.message,1)});
    }catch(e){toast(e.message,1)}
  });
  m=modal('🧵 دخول أصناف للصالة',h,[save,btn('إلغاء','sec',function(){m.close()})],true);
  function render(){
    var c=m.querySelector('#'+id+'c').value.trim();
    var box=m.querySelector('#'+id+'box');
    if(!c){box.innerHTML='<div class="empty">اختاري رقم القص الأول</div>';return}
    var ks=order.filter(function(k){return map[k].cut===c});
    if(!ks.length){box.innerHTML='<div class="empty">مفيش بنود بالقص ده في شيت القص</div>';return}
    box.innerHTML='<div class="twrap"><table><thead><tr><th></th><th>الصنف</th><th>اللون</th><th>المقاس</th><th class="n">كمية القص</th><th class="n">في الصالة</th><th class="n">المتبقي</th><th>الكمية الداخلة</th></tr></thead><tbody>'
     +ks.map(function(k){var d=map[k],had=inHall[k]||0,rem=Math.max(0,d.pcs-had);
       return '<tr data-k="'+esc(k)+'"><td>'+(rem>0?'<input type="checkbox" checked>':'<span class="pill ok">✓</span>')+'</td><td><b>'+esc(d.item)+'</b></td><td>'+esc(d.color)+'</td><td>'+esc(d.size)+'</td>'
        +'<td class="n">'+fmtNum(d.pcs,0)+'</td><td class="n">'+fmtNum(had,0)+'</td><td class="n">'+fmtNum(rem,0)+'</td>'
        +'<td>'+(rem>0?'<input class="inp" data-q value="'+rem+'" inputmode="decimal" style="max-width:90px">':'<span class="pill ok">دخل بالكامل</span>')+'</td></tr>'}).join('')
     +'</tbody></table></div>';
  }
  m.querySelector('#'+id+'c').oninput=render;
  m.querySelector('#'+id+'c').onchange=render;
  if(preset)render();
}

/* نافذة: تسليمات الصالة للمخزن (دفعة واحدة) */
function delivModal(){
  var H=S.data.hall;
  if(!H){toast('محتاج صلاحية على الصالة',1);return}
  var id='d'+(++uid);
  var cand=H.rows.filter(function(r){return num(gv(H,r,'متبقي للتسليم'))>0});
  var TYPES=['لوكس','عيب تشغيل','هالك','ريجا','صباغة','نسيج'];
  var h='<div class="hint">اكتبي في البحث رقم القص أو الصنف أو المقاس أو الموديل، وبعدين سجلي الكميات. كل الأسطر اللي فيها كميات بتتسجل مرة واحدة.</div>'
   +'<div class="fg"><div class="field full"><label>بحث</label><input class="inp" id="'+id+'q" placeholder="رقم قص / صنف / مقاس / موديل" autocomplete="off"></div>'
   +'<div class="field"><label>تاريخ التسليم</label><input class="inp" type="date" id="'+id+'dt" value="'+today()+'"></div></div>'
   +'<div class="sec">الأصناف اللي لسه فيها كميات</div><div id="'+id+'box"></div>'
   +'<div class="cutsum" id="'+id+'s"></div>';
  var m,save=btn('تسجيل التسليم','pri',function(){
    try{
      var rows=[];
      Array.prototype.forEach.call(m.querySelectorAll('#'+id+'box tr[data-k]'),function(tr){
        var d=JSON.parse(tr.getAttribute('data-k'));
        var o={'التاريخ':m.querySelector('#'+id+'dt').value||today(),'رقم القص':d.cut,'الصنف':d.item,'اللون':d.color,'المقاس':d.size};
        var tot=0;
        TYPES.forEach(function(t){var e=tr.querySelector('[data-t="'+t+'"]');var v=e?num(e.value):0;o[t]=v;tot+=v});
        if(tot>0)rows.push(o);
      });
      if(!rows.length)throw new Error('مفيش كميات مسجلة');
      save.disabled=true;save.textContent='جاري التسجيل...';
      api('addDeliv',{rows:rows}).then(function(j){S.cur='hall';applyResult(j);m.close();S.screen='hall';render();toast('اتسجل تسليم '+rows.length+' صنف ✓')}).catch(function(e){save.disabled=false;save.textContent='تسجيل التسليم';toast(e.message,1)});
    }catch(e){toast(e.message,1)}
  });
  m=modal('🚚 إضافة تسليم للمخزن',h,[save,btn('إلغاء','sec',function(){m.close()})],true);
  function draw(){
    var q=norm(m.querySelector('#'+id+'q').value);
    var rows=cand.filter(function(r){return !q||['رقم القص','الصنف','اللون','المقاس','الموديل'].some(function(h){return norm(gv(H,r,h)).indexOf(q)>=0})}).slice().reverse();
    var box=m.querySelector('#'+id+'box');
    if(!rows.length){box.innerHTML='<div class="empty">مفيش أصناف مطابقة</div>';recalc();return}
    box.innerHTML='<div class="twrap"><table><thead><tr><th></th><th>القص</th><th>الصنف</th><th>المقاس</th><th class="n">متبقي</th>'+TYPES.map(function(t){return '<th class="n">'+esc(t)+'</th>'}).join('')+'<th class="n">إجمالي</th></tr></thead><tbody>'
     +rows.map(function(r){
        var d={cut:gv(H,r,'رقم القص'),item:gv(H,r,'الصنف'),color:gv(H,r,'اللون'),size:gv(H,r,'المقاس')};
        return '<tr data-k="'+esc(JSON.stringify(d))+'"><td><input type="checkbox"></td><td>'+esc(d.cut)+'</td><td><b>'+esc(d.item)+'</b></td><td>'+esc(d.size)+'</td>'
         +'<td class="n">'+fmtNum(num(gv(H,r,'متبقي للتسليم')),0)+'</td>'
         +TYPES.map(function(t){return '<td><input class="inp" data-t="'+esc(t)+'" inputmode="decimal" style="max-width:74px;min-width:60px"></td>'}).join('')
         +'<td class="n tot">0</td></tr>'}).join('')
     +'</tbody></table></div>';
    recalc();
  }
  function recalc(){
    var tot=0,n=0;
    Array.prototype.forEach.call(m.querySelectorAll('#'+id+'box tr[data-k]'),function(tr){
      var t=0;Array.prototype.forEach.call(tr.querySelectorAll('[data-t]'),function(e){t+=num(e.value)});
      tr.querySelector('.tot').textContent=t?fmtNum(t,0):'0';
      if(t>0){tot+=t;n++;var cb=tr.querySelector('input[type=checkbox]');if(cb)cb.checked=true}
    });
    m.querySelector('#'+id+'s').innerHTML='<div class="kv"><span>أصناف فيها كميات</span><b>'+n+'</b></div><div class="kv"><span>إجمالي القطع</span><b>'+fmtNum(tot,0)+'</b></div>';
  }
  m.addEventListener('input',recalc);
  m.querySelector('#'+id+'q').oninput=draw;
  draw();
}

/* ---------- تتبع التوريدة ---------- */
function traceView(v){
  var D=S.data,need=['yarn','batches','cuts'],miss=need.filter(function(k){return !D[k]});
  if(miss.length){v.innerHTML='<div class="empty">التتبع محتاج صلاحية على الغزل والنسيج والقص</div>';return}
  function T(k){return D[k]||{headers:[],calc:[],rows:[]}}
  function g(k,r,h){var i=T(k).headers.indexOf(h);return i<0?'':r.v[i]}
  function n(x){x=Number(x);return isNaN(x)?0:x}
  var supplies=T('yarn').rows.map(function(r){return String(g('yarn',r,'كود التوريدة'))}).filter(function(x){return x!==''});
  if(!supplies.length){v.innerHTML='<div class="top"><div><h2>تتبع التوريدة</h2></div></div><div class="empty">لسه مفيش توريدات غزل مسجلة</div>';return}
  var sel=S.traceSup&&(S.traceSup==='*'||supplies.indexOf(S.traceSup)>=0)?S.traceSup:'*';
  function inSel(c){return sel==='*'||String(c)===sel}
  var yarnKg=0;T('yarn').rows.forEach(function(r){if(inSel(g('yarn',r,'كود التوريدة')))yarnKg+=n(g('yarn',r,'وزن الغزل (كجم)'))});
  var knit=0,dye=0;
  T('batches').rows.forEach(function(r){if(inSel(g('batches',r,'كود التوريدة (N)'))){knit+=n(g('batches',r,'وزن القماش بعد النسيج'));dye+=n(g('batches',r,'وزن القماش بعد الصباغة (دخول مخزن القص)'))}});
  var cuts=T('cuts').rows.filter(function(r){return inSel(g('cuts',r,'رقم التوريدة'))});
  var cutNo=cuts.map(function(r){return String(g('cuts',r,'رقم القص'))});
  var wt={},pcs={};
  T('cuts').rows.forEach(function(r){var c=String(g('cuts',r,'رقم القص'));wt[c]=(wt[c]||0)+n(g('cuts',r,'الوزن (كجم)'));pcs[c]=(pcs[c]||0)+n(g('cuts',r,'إجمالي القطع'))});
  function sumBy(k,h,filter){var o={};T(k).rows.forEach(function(r){if(filter&&!filter(r))return;var c=String(g(k,r,'رقم القص'));o[c]=(o[c]||0)+n(g(k,r,h))});return o}
  var hallIn=sumBy('hall','المستلم للصالة'),lux=sumBy('hall','لوكس'),grade=sumBy('hall','إجمالي الدرجة');
  var fgTot=sumBy('fg','إجمالي القطع');
  function tot(o){var t=0;cutNo.forEach(function(c){t+=o[c]||0});return t}
  var spread=tot(wt),cutPcs=tot(pcs),hIn=tot(hallIn),hLux=tot(lux),hGr=tot(grade),fTot=tot(fgTot);
  function pct(a,b){return b>0?(a/b*100).toFixed(1).replace(/\.0$/,'')+'%':'—'}
  var stages=[
   {l:'غزل موَرَّد',v:yarnKg,u:'كجم',base:null,ic:'🧶'},
   {l:'قماش بعد النسيج',v:knit,u:'كجم',base:yarnKg,ic:'🏭',note:'هالك النسيج'},
   {l:'دخل مخزن القص (بعد الصباغة)',v:dye,u:'كجم',base:knit,ic:'🎨',note:'هالك الصباغة'},
   {l:'مقصوص',v:spread,u:'كجم',base:dye,ic:'✂️',note:'متبقي في المخزن'},
   {l:'قطع مقصوصة',v:cutPcs,u:'قطعة',base:null,ic:'📏'},
   {l:'دخلت الصالة',v:hIn,u:'قطعة',base:cutPcs,ic:'🧵',note:'فرق'},
   {l:'لوكس / درجة',v:hLux,u:'قطعة لوكس',v2:hGr,base:hIn,ic:'⭐'},
   {l:'المخزن التام',v:fTot,u:'قطعة',base:hLux+hGr,ic:'📦'}
  ];
  var mx={kg:Math.max(yarnKg,1),pc:Math.max(cutPcs,1)};
  var html='<div class="top"><div><h2>تتبع التوريدة</h2><div class="sub">من الغزل لحد المخزن التام</div></div><div class="sp"></div><select class="inp" id="tsup" style="max-width:260px"><option value="*">كل التوريدات</option>'+supplies.map(function(x){return '<option'+(x===sel?' selected':'')+'>'+esc(x)+'</option>'}).join('')+'</select></div>';
  html+='<div class="card"><h3>مسار الخامة</h3>';
  stages.forEach(function(s){
    var m=s.u==='كجم'?mx.kg:mx.pc,w=Math.max(2,Math.min(100,s.v/m*100)),rel=s.base!=null?pct(s.v,s.base):'';
    var lossTxt='';
    if(s.base!=null&&s.base>0&&s.v<=s.base&&s.note)lossTxt='<small style="color:var(--mut)"> · '+esc(s.note)+' '+fmtNum(s.base-s.v,s.u==='كجم'?1:0)+(s.u==='كجم'?' كجم':'')+' ('+pct(s.base-s.v,s.base)+')</small>';
    html+='<div style="margin:12px 0"><div style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span>'+s.ic+' '+esc(s.l)+lossTxt+'</span><b>'+fmtNum(s.v,s.u==='كجم'?1:0)+' '+esc(s.u)+(s.v2!=null?' · '+fmtNum(s.v2,0)+' درجة':'')+(rel?' <small style="color:var(--mut)">('+rel+')</small>':'')+'</b></div><div class="bar"><i style="width:'+w.toFixed(1)+'%"></i></div></div>';
  });
  html+='</div>';
  html+='<div class="top" style="margin-top:18px"><div><h3 style="margin:0">القصات من هذه التوريدة ('+cuts.length+' بند)</h3></div></div>';
  var cols=['رقم القص','الموديل','الوزن (كجم)','قطع','دخلت الصالة','لوكس','درجة','مخزن تام','حالة'];
  var seen={},rows='';
  cuts.slice().reverse().forEach(function(r){
    var c=String(g('cuts',r,'رقم القص'));if(seen[c])return;seen[c]=1;
    var L=lux[c]||0,G=grade[c]||0,al=[g('cuts',r,'تنبيه الهالك'),g('cuts',r,'تنبيه الشريط'),g('cuts',r,'تنبيه الكمية')].filter(function(x){return typeof x==='string'&&x.charAt(0)==='⚠'});
    rows+='<tr><td><b>'+esc(c)+'</b></td><td>'+esc(g('cuts',r,'الموديل'))+'</td><td class="n">'+fmtNum(wt[c]||0,1)+'</td><td class="n">'+fmtNum(pcs[c]||0,0)+'</td><td class="n">'+fmtNum(hallIn[c]||0,0)+'</td><td class="n">'+fmtNum(L,0)+'</td><td class="n">'+fmtNum(G,0)+'</td><td class="n">'+fmtNum(fgTot[c]||0,0)+'</td><td>'+(al.length?'<span class="pill bad">'+esc(al[0])+'</span>':'<span class="pill ok">✓</span>')+'</td></tr>';
  });
  html+='<div class="twrap card" style="padding:0"><table><thead><tr>'+cols.map(function(h){return '<th>'+esc(h)+'</th>'}).join('')+'</tr></thead><tbody>'+rows+'</tbody></table>'+(rows?'':'<div class="empty">مفيش قصات على التوريدة دي لسه</div>')+'</div>';
  html+='<div class="sub" style="margin-top:10px">الأرقام بتتحسب من الشيت نفسه. الوزن بالكجم والقطع بالعدد، فمفيش نسبة تحويل بين الاتنين.</div>';
  v.innerHTML=html;
  document.getElementById('tsup').onchange=function(e){S.traceSup=e.target.value;traceView(v)};
}

/* ---------- المستخدمون (أدمن) ---------- */
function usersView(v){
  v.innerHTML='<div class="spin">جاري التحميل...</div>';
  api('adminUsers').then(function(j){
    var us=j.users,sc=j.screens;
    function draw(){
      var rows=us.map(function(u,i){return '<tr data-i="'+i+'"><td><b>'+esc(u.name)+'</b></td><td>'+esc(u.role)+'</td><td>'+u.screens.map(function(s){return '<span class="tag">'+esc(scr(s).t)+'</span>'}).join(' ')+'</td><td>'+esc(u.level)+'</td><td>'+(u.active?'<span class="pill ok">مفعّل</span>':'<span class="pill mut">موقوف</span>')+'</td></tr>'}).join('');
      v.innerHTML='<div class="top"><div><h2>المستخدمون والصلاحيات</h2><div class="sub">كل اسم بيدخل بيفتح الشاشات اللي حددتيها له بس. كلمة سر الأدمن بتتسجل في إعدادات الـ Apps Script (ADMIN_PASSWORD).</div></div><div class="sp"></div><button class="btn pri sm" id="nu">＋ مستخدم</button></div>'
       +'<div class="twrap desk card" style="padding:0"><table><thead><tr><th>الاسم</th><th>الدور</th><th>الشاشات</th><th>الصلاحية</th><th>الحالة</th></tr></thead><tbody>'+rows+'</tbody></table></div>'
       +'<div class="cards">'+us.map(function(u,i){return '<div class="rc" data-i="'+i+'"><div class="h"><span>'+esc(u.name)+'</span><span class="tag">'+esc(u.role)+'</span></div><div class="kv"><span>الصلاحية</span><b>'+esc(u.level)+'</b></div><div class="kv"><span>الشاشات</span><b>'+u.screens.length+'</b></div></div>'}).join('')+'</div>';
      document.getElementById('nu').onclick=function(){edit(-1)};
      Array.prototype.forEach.call(v.querySelectorAll('[data-i]'),function(n){n.onclick=function(){edit(Number(n.getAttribute('data-i')))}});
    }
    function persist(){return api('saveUsers',{users:us}).then(function(){toast('اتحفظ ✓')}).catch(function(e){toast(e.message,1);throw e})}
    function edit(i){
      var u=i>=0?JSON.parse(JSON.stringify(us[i])):{name:'',role:'موظف',screens:[],level:'إدخال',active:true},id='u'+(++uid);
      var h='<div class="fg"><div class="field"><label>الاسم (اللي هيكتبه عند الدخول)</label><input class="inp" id="'+id+'n" value="'+esc(u.name)+'"></div><div class="field"><label>الدور (اكتبي «أدمن» لصلاحية كاملة)</label><input class="inp" id="'+id+'r" value="'+esc(u.role)+'"></div>'
       +'<div class="field"><label>الصلاحية</label><select class="inp" id="'+id+'l">'+['عرض','إدخال','تعديل'].map(function(x){return '<option'+(x===u.level?' selected':'')+'>'+x+'</option>'}).join('')+'</select></div>'
       +'<div class="field"><label>الحالة</label><select class="inp" id="'+id+'a"><option value="1"'+(u.active?' selected':'')+'>مفعّل</option><option value="0"'+(u.active?'':' selected')+'>موقوف</option></select></div></div>'
       +'<div class="sec">الشاشات المسموحة</div><div class="fg">'+sc.map(function(s){return '<label class="chk"><input type="checkbox" data-s="'+s+'" '+(u.screens.indexOf(s)>=0?'checked':'')+'> '+esc(scr(s).t)+'</label>'}).join('')+'</div>'
       +'<div class="hint">«عرض» يشوف بس · «إدخال» يضيف · «تعديل» يضيف ويعدل ويمسح. الأدمن يشوف كل حاجة.</div>';
      var m,save=btn('حفظ','pri',function(){
        var nu={name:m.querySelector('#'+id+'n').value.trim(),role:m.querySelector('#'+id+'r').value.trim()||'موظف',level:m.querySelector('#'+id+'l').value,active:m.querySelector('#'+id+'a').value==='1',
          screens:Array.prototype.filter.call(m.querySelectorAll('[data-s]'),function(c){return c.checked}).map(function(c){return c.getAttribute('data-s')})};
        if(!nu.name)return toast('اكتبي الاسم',1);
        if(us.some(function(x,j){return j!==i&&x.name===nu.name}))return toast('الاسم موجود',1);
        var bak=us.slice();if(i>=0)us[i]=nu;else us.push(nu);
        persist().then(function(){m.close();draw()}).catch(function(){us=bak});
      });
      var btns=[save,btn('إلغاء','sec',function(){m.close()})];
      if(i>=0)btns.push(btn('حذف','dng',function(){if(!confirm('حذف '+u.name+'؟'))return;var bak=us.slice();us.splice(i,1);persist().then(function(){m.close();draw()}).catch(function(){us=bak})}));
      m=modal(i>=0?'تعديل مستخدم':'مستخدم جديد',h,btns);
    }
    draw();
  }).catch(function(e){v.innerHTML='<div class="err">'+esc(e.message)+'</div>'});
}

/* ---------- الوضع التجريبي ---------- */
var ALLSCREENS=['dashboard','yarn','batches','cuts','hall','deliv','fg','trace'];
var demoUsers=[{name:'روكا',role:'أدمن',screens:ALLSCREENS,level:'تعديل',active:true},
 {name:'محمد',role:'مدير',screens:ALLSCREENS,level:'تعديل',active:true},
 {name:'أحمد',role:'محاسب',screens:['dashboard','yarn','batches'],level:'إدخال',active:true},
 {name:'حسن',role:'تسجيل قص',screens:['cuts'],level:'إدخال',active:true},
 {name:'موظف الصالة',role:'تسجيل صالة',screens:['hall','deliv'],level:'إدخال',active:true}];
function demoMe(u){var a=u.role==='أدمن';return{name:u.name,role:u.role,admin:a,level:a?3:({'عرض':1,'إدخال':2,'تعديل':3}[u.level]||1),screens:a?ALLSCREENS.slice():u.screens.slice()}}
function demoFind(n){n=String(n||'').trim();return demoUsers.filter(function(u){return u.name===n&&u.active})[0]}
var demoDB=null;
function demoApi(p){
  return new Promise(function(res,rej){
    setTimeout(function(){
      try{
        if(!demoDB)demoDB=JSON.parse(JSON.stringify(window.DEMO_DATA));
        if(p.action==='check'){var u=demoFind(p.user);if(!u)return res({ok:false,error:'الاسم غير مسجل. اتأكدي من كتابته زي ما هو عند الأدمن.'});return res({ok:true,v:9,name:u.name,role:u.role,needsPassword:u.role==='أدمن'})}
        var u=demoFind(p.user||(S.me&&S.me.name));if(!u)throw new Error('الاسم غير مسجل');
        if(u.role==='أدمن'&&(p.pin!=null?p.pin:S.pw)!=='demo')throw new Error('كلمة السر غير صحيحة (في التجريبي: demo)');
        var me=demoMe(u);
        function tabs(){var o={},all=me.screens.indexOf('dashboard')>=0;Object.keys(demoDB.tabs).forEach(function(k){if(all||me.screens.indexOf(k)>=0){var t=demoDB.tabs[k];t.max=500;o[k]=JSON.parse(JSON.stringify(t))}});return o}
        function col(k,i){var s={};demoDB.tabs[k].rows.forEach(function(r){if(r.v[i]!=='')s[r.v[i]]=1});return Object.keys(s)}
        function lists(){
          return{items:demoDB.lists.items,itemSizes:demoDB.lists.itemSizes,sizes:demoDB.lists.sizes,grades:demoDB.lists.grades,
            yarnTypes:demoDB.lists.yarnTypes,mainItems:demoDB.lists.items,yarnCodes:col('yarn',0),suppliers:col('yarn',2),
            batchCodes:col('batches',0),knitters:col('batches',2),dyers:col('batches',8),cutNumbers:col('cuts',5),
            models:demoDB.lists.models,colors:demoDB.lists.colors,modelCfg:demoDB.lists.modelCfg,batchSupply:(function(){var o={};demoDB.tabs.batches.rows.forEach(function(r){if(r.v[0]!=='')o[r.v[0]]=r.v[1]});return o})()};
        }
        function add(k,o){var t=demoDB.tabs[k],last=t.rows.length?t.rows[t.rows.length-1].r:1;
          var v=t.headers.map(function(h,i){if(t.calc[i])return '';var x=o[h];if(x==null||x==='')return '';var f=t.fields.filter(function(q){return q.h===h})[0];return f&&f.t==='num'?Number(x):x});
          t.rows.push({r:last+1,v:v});return last+1}
        function del(k,rows){var t=demoDB.tabs[k];t.rows=t.rows.filter(function(r){return rows.indexOf(r.r)<0})}
        switch(p.action){
          case 'login':return res({ok:true,v:9,me:me});
          case 'all':return res({ok:true,v:9,me:me,data:tabs(),lists:lists()});
          case 'add':p.rows.forEach(function(o){add(p.tab,o)});return res({ok:true,data:tabs()[p.tab],lists:lists()});
          case 'update':var t=demoDB.tabs[p.tab];t.rows.forEach(function(r){if(r.r===p.row)t.headers.forEach(function(h,i){if(!t.calc[i]&&h in p.values){var f=t.fields.filter(function(x){return x.h===h})[0];r.v[i]=f&&f.t==='num'&&p.values[h]!==''?Number(p.values[h]):p.values[h]}})});return res({ok:true,data:tabs()[p.tab],lists:lists()});
          case 'remove':del(p.tab,[p.row]);return res({ok:true,data:tabs()[p.tab],lists:lists()});
          case 'addCut':
            var hd=p.head,lns=p.lines||[],first=lns[0]||{};
            lns.forEach(function(l,i){
              add('cuts',{'تاريخ القص':hd['تاريخ القص'],'الصنف':l['الصنف'],'الموديل':hd['الموديل'],'اللون':l['اللون'],'المقاس':l['المقاس'],
                'رقم القص':hd['رقم القص'],'رقم التوريدة':hd['رقم التوريدة'],'رسالة':l['رسالة'],'عدد الراقات':l['عدد الراقات'],'عدد الخرط':l['عدد الخرط'],'عدد الاتواب':l['عدد الاتواب'],
                'الوزن (كجم)':i===0?hd['الوزن (كجم)']:'','وزن الشريط (كجم)':i===0?hd['وزن الشريط (كجم)']:'','وزن الهالك (كجم)':i===0?hd['وزن الهالك (كجم)']:''});
            });
            var tc=tabs();recalcCut(tc.cuts);return res({ok:true,data:{cuts:tc.cuts},lists:lists()});
          case 'addHall':
            p.rows.forEach(function(r){add('hall',{'تاريخ الدخول':today(),'رقم القص':r['رقم القص'],'الصنف':r['الصنف'],'اللون':r['اللون'],'المقاس':r['المقاس'],'المستلم للصالة':r['المستلم للصالة']})});
            var th=tabs();recalcHall(th.hall);return res({ok:true,data:{hall:th.hall},lists:lists()});
          case 'addDeliv':
            p.rows.forEach(function(r){add('deliv',r)});
            var td=tabs();recalcHall(td.hall);return res({ok:true,data:{deliv:td.deliv,hall:td.hall},lists:lists()});
          case 'closeHall':
            if(!me.admin){var rem=0;p.rows.forEach(function(rn){var r=demoDB.tabs.hall.rows.filter(function(x){return x.r===rn})[0];if(r)rem+=Math.abs(Number(r.v[18])||0)});
              if(rem>0)throw new Error('في أصناف لسه فيها كميات متبقية. الترحيل ده للأدمن بس.')}
            del('hall',p.rows);return res({ok:true,data:{hall:tabs().hall},lists:lists()});
          case 'adminUsers':return res({ok:true,users:JSON.parse(JSON.stringify(demoUsers)),screens:ALLSCREENS});
          case 'saveUsers':demoUsers=p.users;return res({ok:true});
        }
        throw new Error('طلب غير معروف');
      }catch(e){rej(e)}
    },120);
  });
}
function recalcCut(t){
  var ci2=function(h){return t.headers.indexOf(h)};
  var cutQty={},cutW={},cutRb={},cutWs={};
  t.rows.forEach(function(r){var c=r.v[ci2('رقم القص')];if(!c)return;cutW[c]=(cutW[c]||0)+(Number(r.v[ci2('الوزن (كجم)')])||0);cutRb[c]=(cutRb[c]||0)+(Number(r.v[ci2('وزن الشريط (كجم)')])||0);cutWs[c]=(cutWs[c]||0)+(Number(r.v[ci2('وزن الهالك (كجم)')])||0)});
  t.rows.forEach(function(r){var c=r.v[ci2('رقم القص')];if(!c)return;
    var pcs=(Number(r.v[ci2('عدد الراقات')])||0)*(Number(r.v[ci2('عدد الخرط')])||0);
    r.v[ci2('إجمالي القطع')]=pcs;cutQty[c]=(cutQty[c]||0)+pcs;
    r.v[ci2('نسبة الهالك')]=cutW[c]?cutWs[c]/cutW[c]:'';
    r.v[ci2('نسبة الشريط')]=cutW[c]?cutRb[c]/cutW[c]:'';
  });
}
function recalcHall(t){
  var ci2=function(h){return t.headers.indexOf(h)};
  var d=demoDB.tabs.deliv;if(!d)return;
  t.rows.forEach(function(r){
    var key=[r.v[1],r.v[2],r.v[3],r.v[4]].join('|');
    var lux=0,types=0;
    d.rows.forEach(function(x){if([x.v[1],x.v[2],x.v[3],x.v[4]].join('|')!==key)return;lux+=Number(x.v[5])||0;for(var i=6;i<=10;i++)types+=Number(x.v[i])||0});
    r.v[ci2('لوكس')]=lux;r.v[ci2('إجمالي الدرجة')]=types;
    var rec=Number(r.v[ci2('المستلم للصالة')])||0;
    r.v[ci2('إجمالي المسلَّم')]=lux+types;
    r.v[ci2('متبقي للتسليم')]=rec-lux-types;
    r.v[ci2('نسبة الدرجة')]=(lux+types)?types/(lux+types):'';
    r.v[ci2('الحالة')]=rec-lux-types>0?'تحت التشغيل':'خلصت - جاهزة للترحيل';
    r.v[ci2('تنبيه')]=(rec-lux-types)<0?'⚠ مسلَّم أكتر من المستلم':((rec-lux-types)===0?'✓ جاهز للترحيل':'ℹ باقي '+(rec-lux-types)+' قطعة');
  });
}

loginView('',false,'');
})();
