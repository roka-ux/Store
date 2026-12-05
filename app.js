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
  draws:{t:'سحب القص',ic:'📦'},
  cutlines:{t:'بنود القص',ic:'📏'},
  ribbing:{t:'الشريط',ic:'🎀'},
  hall:{t:'الصالة',ic:'🧵'},
  fg:{t:'المخزن التام',ic:'📦'},
  trace:{t:'تتبع التوريدة',ic:'🔎'},
  users:{t:'المستخدمون',ic:'👥'}
};
var SUMMARY={
  yarn:['كود التوريدة','تاريخ التوريد','المورد','نوع الخامة','وزن الغزل (كجم)','رصيد مخزن القص','مطابقة التوريدة'],
  batches:['كود الدفعة','كود التوريدة (N)','وزن القماش بعد النسيج','وزن القماش بعد الصباغة (دخول مخزن القص)','رصيد مخزن القص','تنبيه النسيج','تنبيه الصباغة','تنبيه الرصيد'],
  cuts:['تاريخ القص','رقم القص','الموديل','رقم التوريدة','وزن الفرشة الكلي (من السحب)','إجمالي القطع (تلقائي)','لوكس (قطع)','درجة (قطع)','مستلم المخزن التام (قطع)','تنبيه الشريط','تنبيه الهالك','تنبيه التوريدة','تنبيه المخزن التام'],
  draws:['رقم القص','كود الدفعة (F)','وزن مسحوب (كجم)','تحقق'],
  cutlines:['رقم القص','الصنف','اللون','المقاس','عدد القطع = الراقات × الخرط','تحقق الرقم'],
  ribbing:['رقم القص','تاريخ','وزن الشريط المقصوص (كجم)','عدد قطع الشريط الناتجة','تحقق'],
  hall:['التاريخ','رقم القص','الصنف','المقاس','مسلم للصالة','لوكس (سليم)','إجمالي الدرجة','المتبقي في الصالة','لوكس في المخزن التام','درجة في المخزن التام','تنبيه','تنبيه المخزن التام'],
  fg:['التاريخ','رقم القص','الصنف','المقاس','الدرجة','عدد الكراتين','قطع سايبة','إجمالي القطع','تحقق']
};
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
  return api('all',{user:S.me.name,pin:S.pw}).then(function(j){S.data=j.data;S.lists=j.lists;S.me=j.me;S.ms=j.ms;S.rt=Math.round(performance.now()-t0);S.loading=false;S.refreshing=false;document.body.classList.remove('refreshing');
    if(!DEMO){try{localStorage.setItem(cacheKey(),JSON.stringify({data:j.data,lists:j.lists,me:j.me}))}catch(e){}}render()}).catch(function(e){document.body.classList.remove('refreshing');S.loading=false;S.refreshing=false;toast(e.message,1);render()});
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
  var nav=items.map(function(k){return '<button data-s="'+k+'" class="'+(S.screen===k?'on':'')+'"><span class="ic">'+SCREENS[k].ic+'</span><span>'+SCREENS[k].t+'</span>'+(k==='dashboard'&&al?'<span class="badge">'+al+'</span>':'')+'</button>'}).join('');
  var mnav=items.map(function(k){return '<button data-s="'+k+'" class="'+(S.screen===k?'on':'')+'"><span class="ic">'+SCREENS[k].ic+'</span>'+SCREENS[k].t+'</button>'}).join('');
  $app.innerHTML='<div class="shell"><aside class="side"><div class="brand"><img class="brand-img" src="logo-white.png" alt="Roka Cotton">'+esc(CFG.APP_NAME||'نظام متابعة التشغيل')+'</div><nav class="nav">'+nav+'</nav>'
   +'<div class="me"><div class="avatar grad">'+esc(S.me.name.charAt(0))+'</div><div><div class="n">'+esc(S.me.name)+'</div><div class="r">'+esc(S.me.role||'')+'</div></div><button class="out" id="lo" title="خروج">⏻</button></div></aside>'
   +'<main class="main"><div class="mtop"><img class="mtop-img" src="logo.png" alt="Roka Cotton"><b>'+esc(S.me.name)+'</b><button class="out" id="lo2">⏻</button></div><div id="view"></div></main></div><nav class="mnav">'+mnav+'</nav>';
  Array.prototype.forEach.call($app.querySelectorAll('[data-s]'),function(b){b.onclick=function(){S.screen=b.getAttribute('data-s');S.q='';S.onlyAlerts=false;S.limit=50;render();window.scrollTo(0,0)}});
  document.getElementById('lo').onclick=logout;document.getElementById('lo2').onclick=logout;
  var v=document.getElementById('view');
  if(S.loading){v.innerHTML='<div class="spin">جاري التحميل...</div>';return}
  if(S.screen==='dashboard')dashView(v);else if(S.screen==='users')usersView(v);else if(S.screen==='trace')traceView(v);else tableView(v,S.screen);
}

/* ---------- لوحة المتابعة ---------- */
function kpi(l,v,u,ico,cls){return '<div class="card kpi '+(cls||'')+'"><div class="ico">'+ico+'</div><div class="l">'+l+'</div><div class="v">'+v+(u?'<small>'+u+'</small>':'')+'</div></div>'}
function dashView(v){
  var Y=S.data.yarn,B=S.data.batches,C=S.data.cuts;
  if(!Y){v.innerHTML='<div class="empty">مفيش بيانات</div>';return}
  var A=alertsOf();
  var yarn=sum(Y,'وزن الغزل (كجم)'),sent=sum(B,'وزن الغزل المرسل'),knit=sum(B,'وزن القماش بعد النسيج'),dye=sum(B,'وزن القماش بعد الصباغة (دخول مخزن القص)'),cutw=sum(C,'وزن الفرشة الكلي (من السحب)');
  var html='<div class="top"><div><h2>لوحة متابعة المصنع</h2><div class="sub">أهلاً '+esc(S.me.name)+'، دي صورة لحظية من الشيت'+(S.rt?' <small style="color:#9aa6bd">· التحميل '+(S.rt/1000).toFixed(1)+' ث'+(S.ms!=null?' (منها '+(S.ms/1000).toFixed(1)+' ث قراءة الشيت)':'')+'</small>':'')+'</div></div><div class="sp"></div><button class="btn sec sm" id="rf">↻ تحديث</button></div>';
  html+='<div class="kpis">'
   +kpi('إجمالي الغزل المورد',fmtNum(yarn,0),'كجم','🧶','hero')
   +kpi('قيمة الغزل',fmtNum(sum(Y,'الإجمالي (جنيه)'),0),'ج.م','💰')
   +kpi('القماش بعد الصباغة',fmtNum(dye,0),'كجم','🎨')
   +kpi('رصيد مخزن القص',fmtNum(sum(B,'رصيد مخزن القص'),0),'كجم','📦')
   +kpi('تحت التشغيل',fmtNum(sum(B,'تحت التشغيل (كجم)'),0),'كجم','⏳')
   +kpi('وزن الفرشة الكلي',fmtNum(cutw,0),'كجم','✂️')
   +kpi('إجمالي القطع',fmtNum(sum(C,'إجمالي القطع (تلقائي)'),0),'قطعة','👕')
   +kpi('تنبيهات تحتاج مراجعة',(window.ERPX?ERPX.unread(A.list):A.list.length),A.info?('+ '+A.info+' ملحوظة'):'',A.list.length?'⚠️':'✅','alert '+(A.list.length?'':'ok'))
   +'</div>';
  var mx=Math.max(yarn,1);
  function prow(l,n){return '<div class="row"><span>'+l+'</span><div class="bar"><i style="width:'+Math.min(100,n/mx*100)+'%"></i></div><span class="num">'+fmtNum(n,0)+'</span></div>'}
  html+='<div class="grid2"><div class="card"><h3>رحلة الغزل (كجم)</h3><div class="pipe">'+prow('غزل مورد',yarn)+prow('مرسل للنسيج',sent)+prow('بعد النسيج',knit)+prow('بعد الصباغة',dye)+prow('مسحوب للقص',cutw)+'</div></div>';
  html+='<div class="card"><h3>التنبيهات</h3><div class="alist">'+(window.ERPX?ERPX.alertsHtml(A.list):(A.list.length?A.list.slice(0,30).map(function(a){return '<div class="al"><div>⚠️</div><div><b>'+esc(SCREENS[a.tab].t)+' · '+esc(a.key)+'</b>'+esc(a.t.replace(/^⚠\s*/,''))+'<br><span>'+esc(a.h)+'</span></div></div>'}).join(''):'<div class="empty">✅ مفيش تنبيهات</div>'))+'</div></div></div>';
  // جدول التوريدات
  var rows=Y.rows.map(function(r){var g=function(h){return r.v[ci(Y,h)]};var st=statusOf(Y,r);
    return '<tr><td><b>'+esc(g('كود التوريدة'))+'</b></td><td>'+esc(g('الخطة المستهدفة'))+'</td><td class="n">'+fmt('',g('وزن الغزل (كجم)'))+'</td><td class="n">'+fmt('',g('المقصوص: قطع+شريط+هالك'))+'</td><td class="n">'+fmt('',g('رصيد مخزن القص'))+'</td><td class="n">'+fmt('',g('الفرق (غزل - محسوب)'))+'</td><td>'+pill(st)+'</td></tr>'}).join('');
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
  if(/^select:/.test(t))return '<select class="inp" id="'+id+'"><option value=""></option>'+(l||[]).map(function(x){return '<option'+(x===val?' selected':'')+'>'+esc(x)+'</option>'}).join('')+'</select>';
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
  var C=S.data.cuts,D=S.data.draws,L=S.data.cutlines;
  if(!C||!D||!L){toast('محتاج صلاحية على القص وسحب القص وبنود القص',1);return}
  S.cur='cuts';var id='c'+(++uid);
  var cf=C.fields,cfOrder=cf.map(function(f,i){return i}).sort(function(a,b){return (cf[b].h==='رقم التوريدة')-(cf[a].h==='رقم التوريدة')});
  var dB=D.fields.filter(function(f){return f.h!=='رقم القص'}),lB=L.fields.filter(function(f){return f.h!=='رقم القص'});
  function lineHtml(fs,tag,i,pcs){return '<div class="ln" style="grid-template-columns:'+fs.map(function(){return '1fr'}).join(' ')+(pcs?' 80px':'')+' 34px">'+fs.map(function(f,j){return inputHtml(f,'',id+tag+i+'_'+j).replace('class="inp"','class="inp" placeholder="'+esc(f.h)+'" data-h="'+esc(f.h)+'"')}).join('')+(pcs?'<span class="pcs" title="عدد القطع">0</span>':'')+'<button type="button" class="rm" style="border:0;background:none;color:var(--bad);font-size:18px">✕</button></div>'}
  var h='<div class="hint">القص الواحد موديل واحد. سجلي بيانات القص، وبعدها الدفعات المسحوبة، وبعدها البنود (صنف ولون ومقاس). عدد القطع = الراقات × الخرط ويتحسب لوحده.</div><div class="sec">① بيانات القص</div><div class="fg">'+cfOrder.map(function(i){var f=cf[i];return '<div class="field"><label>'+esc(f.h)+(f.h===C.key||f.h==='الموديل'||f.h==='رقم التوريدة'?' <span class="reqs">*</span>':'')+'</label>'+inputHtml(f,f.t==='date'?today():'',id+'h'+i)+'</div>'}).join('')+'</div>'
   +'<div class="sec">② الدفعات المسحوبة <small>(من نفس التوريدة بس · كود الدفعة ووزن المسحوب)</small></div><div class="lines" id="'+id+'d">'+lineHtml(dB,'d',0,false)+'</div><button class="btn sec sm" type="button" id="'+id+'da" style="margin-top:8px">＋ دفعة</button>'
   +'<div class="sec">③ البنود <small>(الصنف · اللون · المقاس · الراقات · الخرط)</small></div><div class="lines" id="'+id+'l">'+lineHtml(lB,'l',0,true)+'</div><button class="btn sec sm" type="button" id="'+id+'la" style="margin-top:8px">＋ بند</button>'
   +'<div class="cutsum" id="'+id+'s"></div>';
  var m,save=btn('حفظ القص','pri',function(){
    try{
      var cut={};cf.forEach(function(f,i){cut[f.h]=readVal(f,id+'h'+i)});if(!cut[C.key])throw new Error('رقم القص مطلوب');if(!cut['الموديل'])throw new Error('اختاري الموديل');if(!cut['رقم التوريدة'])throw new Error('اختاري رقم التوريدة');
      function collect(box,fs){var out=[];Array.prototype.forEach.call(box.children,function(ln){var o={},any=false;Array.prototype.forEach.call(ln.querySelectorAll('[data-h]'),function(e){var f=fs.filter(function(x){return x.h===e.getAttribute('data-h')})[0];var v=e.value.trim();if(f.t==='num'&&v!==''&&isNaN(Number(v.replace(/,/g,''))))throw new Error('رقم غير صحيح: '+f.h);o[f.h]=f.t==='num'?v.replace(/,/g,''):v;if(v)any=true});if(any)out.push(o)});return out}
      var draws=collect(m.querySelector('#'+id+'d'),dB),lines=collect(m.querySelector('#'+id+'l'),lB);
      if(!draws.length)throw new Error('سجلي دفعة قماش واحدة على الأقل');
      var bsm=S.lists.batchSupply||{};draws.forEach(function(d){var b=d['كود الدفعة (F)'];if(bsm[b]!==undefined&&bsm[b]!==cut['رقم التوريدة'])throw new Error('الدفعة '+b+' تابعة للتوريدة '+bsm[b]+' مش '+cut['رقم التوريدة'])});
      if(!lines.length)throw new Error('سجلي بند واحد على الأقل');
      lines.forEach(function(l){if(!(Number(l['الراقات'])>0)||!(Number(l['الخرط'])>0))throw new Error('الراقات والخرط لازم يكونوا أكبر من صفر')});
      save.disabled=true;save.textContent='جاري الحفظ...';
      api('addCut',{cut:cut,draws:draws,lines:lines}).then(function(j){applyResult(j);m.close();render();toast('اتسجل القص ✓')}).catch(function(e){save.disabled=false;save.textContent='حفظ القص';toast(e.message,1)});
    }catch(e){toast(e.message,1)}});
  m=modal('✂️ تسجيل قص كامل',h,[save,btn('إلغاء','sec',function(){m.close()})],true);
  function num(v){v=String(v||'').replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)}).replace('٫','.').replace(/,/g,'');var n=Number(v);return isNaN(n)?0:n}
  function val(h){var f=cf.filter(function(x){return x.h===h})[0];var e=f&&m.querySelector('#'+id+'h'+cf.indexOf(f));return e?e.value.trim():''}
  function pct(x){return (x*100).toFixed(1).replace(/\.0$/,'')+'%'}
  function refreshBatches(){var sup=val('رقم التوريدة'),bs=S.lists.batchSupply||{};var codes=Object.keys(bs).filter(function(b){return !sup||bs[b]===sup});Array.prototype.forEach.call(m.querySelectorAll('#'+id+'d [data-h="كود الدفعة (F)"]'),function(e){var dl=document.getElementById(e.getAttribute('list'));if(dl)dl.innerHTML=codes.map(function(x){return '<option value="'+esc(x)+'">'}).join('')})}
  function recalc(){
    refreshBatches();var tot=0;Array.prototype.forEach.call(m.querySelectorAll('#'+id+'l .ln'),function(ln){var a=0,b=0;Array.prototype.forEach.call(ln.querySelectorAll('[data-h]'),function(e){if(e.getAttribute('data-h')==='الراقات')a=num(e.value);if(e.getAttribute('data-h')==='الخرط')b=num(e.value)});var p=a*b;tot+=p;ln.querySelector('.pcs').textContent=p?fmtNum(p,0):'0'});
    var w=0;Array.prototype.forEach.call(m.querySelectorAll('#'+id+'d [data-h="وزن مسحوب (كجم)"]'),function(e){w+=num(e.value)});
    var rb=num(val('وزن الشريط (كجم)')),ws=num(val('وزن الهالك (كجم)')),model=val('الموديل'),cfg=(S.lists.modelCfg||{})[model];
    var t='<div class="kv"><span>إجمالي القطع</span><b>'+fmtNum(tot,0)+'</b></div><div class="kv"><span>وزن الفرشة</span><b>'+fmtNum(w,1)+' كجم</b></div>';
    if(w>0){
      var pc=w-rb-ws;t+='<div class="kv"><span>وزن القطع</span><b>'+fmtNum(pc,1)+' كجم</b></div>';
      var rp=rb/w,wp=ws/w;
      var ra=cfg&&cfg.rib!=null&&Math.abs(rp-cfg.rib)>(cfg.tol==null?0.03:cfg.tol),wa=cfg&&cfg.wmax!=null&&wp>cfg.wmax||(cfg&&cfg.wmin!=null&&wp<cfg.wmin);
      t+='<div class="kv"><span>الشريط</span><b class="'+(ra?'bad':'')+'">'+pct(rp)+(cfg&&cfg.rib!=null?' (المتوقع '+pct(cfg.rib)+')':'')+(ra?' ⚠':'')+'</b></div>';
      t+='<div class="kv"><span>الهالك</span><b class="'+(wa?'bad':'')+'">'+pct(wp)+(cfg&&cfg.wmax!=null?' (الحد '+pct(cfg.wmax)+')':'')+(wa?' ⚠':'')+'</b></div>';
      if(pc<0)t+='<div class="kv"><b class="bad">⚠ الشريط + الهالك أكبر من الفرشة</b></div>';
    }
    m.querySelector('#'+id+'s').innerHTML=t;
  }
  function addLine(boxId,fs,tag,pcs){var box=m.querySelector('#'+id+boxId);var d=document.createElement('div');d.innerHTML=lineHtml(fs,tag,box.children.length+100*Math.random(),pcs);box.appendChild(d.firstChild);bind();recalc()}
  function bind(){Array.prototype.forEach.call(m.querySelectorAll('.ln .rm'),function(b){b.onclick=function(){var p=b.parentNode;if(p.parentNode.children.length>1){p.remove();recalc()}}})}
  bind();recalc();
  m.addEventListener('input',recalc);m.addEventListener('change',recalc);
  m.querySelector('#'+id+'da').onclick=function(){addLine('d',dB,'d',false)};m.querySelector('#'+id+'la').onclick=function(){addLine('l',lB,'l',true)};
}


/* ---------- تتبع التوريدة ---------- */
function traceView(v){
  var D=S.data,need=['yarn','batches','cuts'],miss=need.filter(function(k){return !D[k]});
  if(miss.length){v.innerHTML='<div class="empty">التتبع محتاج صلاحية على الغزل والنسيج والقص (والسحب والصالة والمخزن التام لو عايزة التفاصيل الكاملة)</div>';return}
  function T(k){return D[k]||{headers:[],calc:[],rows:[]}}
  function g(k,r,h){var i=T(k).headers.indexOf(h);return i<0?'':r.v[i]}
  function n(x){x=Number(x);return isNaN(x)?0:x}
  var supplies=T('yarn').rows.map(function(r){return String(g('yarn',r,'كود التوريدة'))}).filter(function(x){return x!==''});
  if(!supplies.length){v.innerHTML='<div class="top"><div><h2>تتبع التوريدة</h2></div></div><div class="empty">لسه مفيش توريدات غزل مسجلة</div>';return}
  var sel=S.traceSup&&(S.traceSup==='*'||supplies.indexOf(S.traceSup)>=0)?S.traceSup:'*';
  function inSel(c){return sel==='*'||String(c)===sel}
  var yarnKg=0;T('yarn').rows.forEach(function(r){if(inSel(g('yarn',r,'كود التوريدة')))yarnKg+=n(g('yarn',r,'وزن الغزل (كجم)'))});
  var bSup={},knit=0,dye=0;
  T('batches').rows.forEach(function(r){var b=g('batches',r,'كود الدفعة'),s=g('batches',r,'كود التوريدة (N)');if(b!=='')bSup[b]=s;if(inSel(s)){knit+=n(g('batches',r,'وزن القماش بعد النسيج'));dye+=n(g('batches',r,'وزن القماش بعد الصباغة (دخول مخزن القص)'))}});
  var cuts=T('cuts').rows.filter(function(r){return inSel(g('cuts',r,'رقم التوريدة'))});
  var cutNo=cuts.map(function(r){return String(g('cuts',r,'رقم القص'))});
  var drawKg={};T('draws').rows.forEach(function(r){var c=String(g('draws',r,'رقم القص'));drawKg[c]=(drawKg[c]||0)+n(g('draws',r,'وزن مسحوب (كجم)'))});
  function sumBy(k,h,filter){var o={};T(k).rows.forEach(function(r){if(filter&&!filter(r))return;var c=String(g(k,r,'رقم القص'));o[c]=(o[c]||0)+n(g(k,r,h))});return o}
  var pcs={};T('cutlines').rows.forEach(function(r){var c=String(g('cutlines',r,'رقم القص'));pcs[c]=(pcs[c]||0)+n(g('cutlines',r,'عدد القطع = الراقات × الخرط'))});
  var hallIn=sumBy('hall','مسلم للصالة'),lux=sumBy('hall','لوكس (سليم)'),grade=sumBy('hall','إجمالي الدرجة');
  var fgLux=sumBy('fg','إجمالي القطع',function(r){return g('fg',r,'الدرجة')==='لوكس'}),fgGr=sumBy('fg','إجمالي القطع',function(r){return g('fg',r,'الدرجة')==='درجة'});
  function tot(o){var t=0;cutNo.forEach(function(c){t+=o[c]||0});return t}
  var spread=tot(drawKg),cutPcs=tot(pcs),hIn=tot(hallIn),hLux=tot(lux),hGr=tot(grade),fL=tot(fgLux),fG=tot(fgGr);
  function pct(a,b){return b>0?(a/b*100).toFixed(1).replace(/\.0$/,'')+'%':'—'}
  var stages=[
   {l:'غزل موَرَّد',v:yarnKg,u:'كجم',base:null,ic:'🧶'},
   {l:'قماش بعد النسيج',v:knit,u:'كجم',base:yarnKg,ic:'🏭',note:'هالك النسيج'},
   {l:'دخل مخزن القص (بعد الصباغة)',v:dye,u:'كجم',base:knit,ic:'🎨',note:'هالك الصباغة'},
   {l:'اتسحب للقص',v:spread,u:'كجم',base:dye,ic:'✂️',note:'متبقي في المخزن'},
   {l:'قطع مقصوصة',v:cutPcs,u:'قطعة',base:null,ic:'📏'},
   {l:'مسلم للصالة',v:hIn,u:'قطعة',base:cutPcs,ic:'🧵',note:'فرق'},
   {l:'لوكس / درجة (الصالة)',v:hLux,u:'قطعة لوكس',v2:hGr,base:hIn,ic:'⭐'},
   {l:'المخزن التام',v:fL,u:'قطعة لوكس',v2:fG,base:hLux,ic:'📦'}
  ];
  var mx={kg:Math.max(yarnKg,1),pc:Math.max(cutPcs,1)};
  var html='<div class="top"><div><h2>تتبع التوريدة</h2><div class="sub">من الغزل لحد المخزن التام</div></div><div class="sp"></div><select class="inp" id="tsup" style="max-width:260px"><option value="*">كل التوريدات</option>'+supplies.map(function(s){return '<option'+(s===sel?' selected':'')+'>'+esc(s)+'</option>'}).join('')+'</select></div>';
  html+='<div class="card"><h3>مسار الخامة</h3>';
  stages.forEach(function(s,i){
    var m=s.u==='كجم'?mx.kg:mx.pc,w=Math.max(2,Math.min(100,s.v/m*100)),rel=s.base!=null?pct(s.v,s.base):'';
    var lossTxt='';
    if(s.base!=null&&s.base>0&&s.v<=s.base&&s.note&&s.u==='كجم')lossTxt='<small style="color:var(--mut)"> · '+esc(s.note)+' '+fmtNum(s.base-s.v,1)+' كجم ('+pct(s.base-s.v,s.base)+')</small>';
    else if(s.base!=null&&s.note&&s.base>0&&s.u==='قطعة')lossTxt='<small style="color:var(--mut)"> · '+esc(s.note)+' '+fmtNum(s.base-s.v,0)+'</small>';
    html+='<div style="margin:12px 0"><div style="display:flex;justify-content:space-between;gap:8px;font-size:14px"><span>'+s.ic+' '+esc(s.l)+lossTxt+'</span><b>'+fmtNum(s.v,s.u==='كجم'?1:0)+' '+esc(s.u)+(s.v2!=null?' · '+fmtNum(s.v2,0)+' درجة':'')+(rel?' <small style="color:var(--mut)">('+rel+')</small>':'')+'</b></div><div class="bar"><i style="width:'+w.toFixed(1)+'%"></i></div></div>';
  });
  html+='</div>';
  html+='<div class="top" style="margin-top:18px"><div><h3 style="margin:0">القصات من هذه التوريدة ('+cuts.length+')</h3></div></div>';
  var cols=['رقم القص','الموديل','فرشة (كجم)','قطع','لوكس','درجة','% درجة','متبقي بالصالة','مخزن تام (لوكس)','مخزن تام (درجة)','حالة'];
  var rows=cuts.slice().reverse().map(function(r){var c=String(g('cuts',r,'رقم القص')),L=lux[c]||0,G=grade[c]||0,rem=(hallIn[c]||0)-L-G,al=[g('cuts',r,'تنبيه التوريدة'),g('cuts',r,'تنبيه المخزن التام'),g('cuts',r,'تنبيه الشريط'),g('cuts',r,'تنبيه الهالك')].filter(function(x){return typeof x==='string'&&x.charAt(0)==='⚠'});
    return '<tr><td><b>'+esc(c)+'</b></td><td>'+esc(g('cuts',r,'الموديل'))+'</td><td class="n">'+fmtNum(drawKg[c]||0,1)+'</td><td class="n">'+fmtNum(pcs[c]||0,0)+'</td><td class="n">'+fmtNum(L,0)+'</td><td class="n">'+fmtNum(G,0)+'</td><td class="n">'+pct(G,L+G)+'</td><td class="n">'+fmtNum(rem,0)+'</td><td class="n">'+fmtNum(fgLux[c]||0,0)+'</td><td class="n">'+fmtNum(fgGr[c]||0,0)+'</td><td>'+(al.length?'<span class="pill bad">'+esc(al[0])+'</span>':'<span class="pill ok">✓</span>')+'</td></tr>'}).join('');
  html+='<div class="twrap card" style="padding:0"><table><thead><tr>'+cols.map(function(h){return '<th>'+esc(h)+'</th>'}).join('')+'</tr></thead><tbody>'+rows+'</tbody></table>'+(cuts.length?'':'<div class="empty">مفيش قصات على التوريدة دي لسه</div>')+'</div>';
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
      var rows=us.map(function(u,i){return '<tr data-i="'+i+'"><td><b>'+esc(u.name)+'</b></td><td>'+esc(u.role)+'</td><td>'+u.screens.map(function(s){return '<span class="tag">'+esc(SCREENS[s]?SCREENS[s].t:s)+'</span>'}).join(' ')+'</td><td>'+esc(u.level)+'</td><td>'+(u.active?'<span class="pill ok">مفعّل</span>':'<span class="pill mut">موقوف</span>')+'</td></tr>'}).join('');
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
       +'<div class="sec">الشاشات المسموحة</div><div class="fg">'+sc.map(function(s){return '<label class="chk"><input type="checkbox" data-s="'+s+'" '+(u.screens.indexOf(s)>=0?'checked':'')+'> '+esc(SCREENS[s].t)+'</label>'}).join('')+'</div>'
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
var demoUsers=[{name:'روكا',role:'أدمن',screens:['dashboard','yarn','batches','cuts','draws','cutlines','ribbing','hall','fg','trace'],level:'تعديل',active:true},
 {name:'محمد',role:'مدير',screens:['dashboard','yarn','batches','cuts','draws','cutlines','ribbing','hall','fg','trace'],level:'تعديل',active:true},
 {name:'أحمد',role:'محاسب',screens:['dashboard','yarn','batches'],level:'إدخال',active:true},
 {name:'حسن',role:'تسجيل قص',screens:['cuts','draws','cutlines','ribbing'],level:'إدخال',active:true}];
function demoMe(u){var a=u.role==='أدمن';return{name:u.name,role:u.role,admin:a,level:a?3:({'عرض':1,'إدخال':2,'تعديل':3}[u.level]||1),screens:a?['dashboard','yarn','batches','cuts','draws','cutlines','ribbing','hall','fg','trace']:u.screens}}
function demoFind(n){n=String(n||'').trim();return demoUsers.filter(function(u){return u.name===n&&u.active})[0]}
var demoDB=null;
function demoApi(p){
  return new Promise(function(res,rej){
    setTimeout(function(){
      try{
        if(!demoDB)demoDB=JSON.parse(JSON.stringify(window.DEMO_DATA));
        if(p.action==='check'){var u=demoFind(p.user);if(!u)return res({ok:false,error:'الاسم غير مسجل. اتأكدي من كتابته زي ما هو عند الأدمن.'});return res({ok:true,name:u.name,role:u.role,needsPassword:u.role==='أدمن'})}
        var u=demoFind(p.user||(S.me&&S.me.name));if(!u)throw new Error('الاسم غير مسجل');
        if(u.role==='أدمن'&&(p.pin!=null?p.pin:S.pw)!=='demo')throw new Error('كلمة السر غير صحيحة (في التجريبي: demo)');
        var me=demoMe(u);
        function tabs(){var o={},all=me.screens.indexOf('dashboard')>=0;Object.keys(demoDB.tabs).forEach(function(k){if(all||me.screens.indexOf(k)>=0){var t=demoDB.tabs[k];t.max=499;o[k]=JSON.parse(JSON.stringify(t))}});return o}
        function lists(){var t=demoDB.tabs;function c(k,i){var s={};t[k].rows.forEach(function(r){if(r.v[i]!=='')s[r.v[i]]=1});return Object.keys(s)}
          return{yarnTypes:demoDB.lists.yarnTypes,mainItems:demoDB.lists.mainItems,yarnCodes:c('yarn',0),suppliers:c('yarn',2),batchCodes:c('batches',0),knitters:c('batches',2),dyers:c('batches',8),cutNumbers:c('cuts',1),grades:['لوكس','درجة'],batchSupply:(function(){var o={};t.batches.rows.forEach(function(r){if(r.v[0]!=='')o[r.v[0]]=r.v[1]});return o})(),models:demoDB.lists.models,colors:demoDB.lists.colors,modelCfg:demoDB.lists.modelCfg}}
        function add(k,o){var t=demoDB.tabs[k],last=t.rows.length?t.rows[t.rows.length-1].r:1,v=t.headers.map(function(h,i){return t.calc[i]?'':(o[h]==null?'':(isNaN(o[h])||o[h]===''?o[h]:(t.fields.filter(function(f){return f.h===h})[0].t==='num'?Number(o[h]):o[h])))});t.rows.push({r:last+1,v:v})}
        switch(p.action){
          case 'login':return res({ok:true,me:me});
          case 'all':return res({ok:true,me:me,data:tabs(),lists:lists()});
          case 'add':p.rows.forEach(function(o){add(p.tab,o)});return res({ok:true,data:tabs()[p.tab],lists:lists()});
          case 'update':var t=demoDB.tabs[p.tab];t.rows.forEach(function(r){if(r.r===p.row)t.headers.forEach(function(h,i){if(!t.calc[i]&&h in p.values){var f=t.fields.filter(function(x){return x.h===h})[0];r.v[i]=f.t==='num'&&p.values[h]!==''?Number(p.values[h]):p.values[h]}})});return res({ok:true,data:tabs()[p.tab],lists:lists()});
          case 'remove':t=demoDB.tabs[p.tab];t.rows=t.rows.filter(function(r){return r.r!==p.row});return res({ok:true,data:tabs()[p.tab],lists:lists()});
          case 'addCut':add('cuts',p.cut);p.draws.forEach(function(d){d['رقم القص']=p.cut['رقم القص'];add('draws',d)});p.lines.forEach(function(d){d['رقم القص']=p.cut['رقم القص'];add('cutlines',d)});var T=tabs();return res({ok:true,data:{cuts:T.cuts,draws:T.draws,cutlines:T.cutlines},lists:lists()});
          case 'adminUsers':return res({ok:true,users:JSON.parse(JSON.stringify(demoUsers)),screens:['dashboard','yarn','batches','cuts','draws','cutlines','ribbing','hall','fg','trace']});
          case 'saveUsers':demoUsers=p.users;return res({ok:true});
        }
        throw new Error('طلب غير معروف');
      }catch(e){rej(e)}
    },120);
  });
}

loginView('',false,'');
})();
