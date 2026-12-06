/* إضافات: شعار منتصف الصفحة + خلفية، بحث شامل، إشعارات مقروءة/غير مقروءة */
(function(){
var css='\
.login{position:relative;overflow:hidden;background:radial-gradient(900px 500px at 85% -10%,#c7d2fe 0,transparent 60%),radial-gradient(700px 500px at 0% 110%,#ddd6fe 0,transparent 55%),#eef0fb}\
.login::before{content:"";position:absolute;inset:0;background:url(logo.png) center/min(95vw,900px) no-repeat;opacity:.07;pointer-events:none}\
.login.has-bg{background:url(login-bg.jpg) center/cover no-repeat}.login.has-bg::before{display:none}\
.login-card{position:relative;z-index:1;text-align:center;backdrop-filter:blur(6px);background:rgba(255,255,255,.92)}\
.login-card .logo-img{height:130px;max-width:80%;margin:0 auto 10px}\
.login-card .field,.login-card .err{text-align:right}\
.gs-btn{display:flex;align-items:center;gap:8px;border:0;border-radius:12px;padding:9px 12px;background:rgba(255,255,255,.1);color:#cbd5e1;cursor:pointer;font:inherit;margin:0 0 8px;width:100%}\
.mtop .gs-btn{background:#fff;color:#334;width:38px;height:38px;justify-content:center;padding:0;box-shadow:var(--sh);margin:0}\
.mtop .gs-btn span{display:none}\
.gs-ov{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:80;display:flex;justify-content:center;align-items:flex-start;padding:6vh 12px}\
.gs-box{background:#fff;border-radius:20px;width:100%;max-width:640px;max-height:84vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.25)}\
.gs-in{padding:14px;border-bottom:1px solid #e5e7eb}.gs-in input{width:100%;border:1px solid #d6d9e6;border-radius:12px;padding:12px 14px;font:inherit;font-size:16px}\
.gs-res{overflow:auto;padding:8px}.gs-r{display:block;width:100%;text-align:right;border:0;background:none;padding:10px 12px;border-radius:12px;cursor:pointer;font:inherit}\
.gs-r:hover{background:#f1f3fb}.gs-r b{display:block}.gs-r small{color:#6b7a90;display:block;margin-top:2px}.gs-tag{display:inline-block;background:#e8eafd;color:#4338ca;border-radius:8px;padding:1px 8px;font-size:12px;margin-left:6px}\
.gs-empty{padding:24px;text-align:center;color:#6b7a90}\
.nf-bar{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px;align-items:center}.nf-bar button{border:1px solid #d6d9e6;background:#fff;border-radius:999px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}\
.nf-bar button.on{background:#4f46e5;color:#fff;border-color:#4f46e5}.nf-bar .sp{flex:1}\
.al.rd{opacity:.5}.al .nf-t{margin-right:auto;border:0;background:#eef0fb;color:#4338ca;border-radius:10px;padding:4px 10px;cursor:pointer;font:inherit;font-size:12px;white-space:nowrap;align-self:center}\
.al{align-items:center}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function norm(s){return String(s==null?'':s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)})}

/* ---- خلفية الدخول: لو فيه ملف login-bg.jpg جنب الموقع بيتستخدم ---- */
var bgOk=null;
var im=new Image();im.onload=function(){bgOk=true;mark()};im.onerror=function(){bgOk=false};im.src='login-bg.jpg?v='+Date.now();
function mark(){var l=document.querySelector('.login');if(l&&bgOk)l.classList.add('has-bg')}

/* ---- إشعارات مقروءة/غير مقروءة (محفوظة على الجهاز) ---- */
var filter='unread';
function me(){return window.ERP&&ERP.S.me?ERP.S.me.name:''}
function rkey(){return 'erp_read_'+me()}
function load(){try{return JSON.parse(localStorage.getItem(rkey())||'{}')}catch(e){return {}}}
function save(m){try{localStorage.setItem(rkey(),JSON.stringify(m))}catch(e){}}
function aid(a){return [a.tab,a.key,a.h,a.t].join('|')}
window.ERPX={
  unread:function(list){var m=load();return list.filter(function(a){return !m[aid(a)]}).length},
  alertsHtml:function(list){
    var m=load(),un=list.filter(function(a){return !m[aid(a)]}).length;
    var vis=list.filter(function(a){var r=!!m[aid(a)];return filter==='all'||(filter==='unread'?!r:r)});
    var h='<div class="nf-bar"><button data-nf="unread" class="'+(filter==='unread'?'on':'')+'">غير مقروء ('+un+')</button><button data-nf="read" class="'+(filter==='read'?'on':'')+'">مقروء ('+(list.length-un)+')</button><button data-nf="all" class="'+(filter==='all'?'on':'')+'">الكل</button><span class="sp"></span>'+(un?'<button data-nf="markall">✓ تعليم الكل مقروء</button>':'')+'</div>';
    if(!vis.length)return h+'<div class="empty">'+(list.length&&filter==='unread'?'✅ كل التنبيهات مقروءة':'✅ مفيش تنبيهات')+'</div>';
    return h+vis.slice(0,40).map(function(a){var r=!!m[aid(a)];
      return '<div class="al'+(r?' rd':'')+'"><div>'+(r?'✔️':'⚠️')+'</div><div><b>'+esc((ERP.SCREENS[a.tab]||{t:a.tab}).t)+' · '+esc(a.key)+'</b>'+esc(String(a.t).replace(/^⚠\s*/,''))+'<br><span>'+esc(a.h)+'</span></div><button class="nf-t" data-nid="'+esc(aid(a))+'">'+(r?'↩ غير مقروء':'✓ مقروء')+'</button></div>'}).join('');
  }
};
document.addEventListener('click',function(e){
  var t=e.target.closest&&e.target.closest('[data-nid],[data-nf]');if(!t||!window.ERP)return;
  if(t.hasAttribute('data-nid')){var m=load(),id=t.getAttribute('data-nid');if(m[id])delete m[id];else m[id]=1;save(m)}
  else{var f=t.getAttribute('data-nf');if(f==='markall'){var m2=load();ERP.alertsOf().list.forEach(function(a){m2[aid(a)]=1});save(m2)}else filter=f}
  ERP.render();
});

/* ---- البحث الشامل ---- */
function openSearch(){
  if(!window.ERP||!ERP.S.data)return;
  var ov=document.createElement('div');ov.className='gs-ov';
  ov.innerHTML='<div class="gs-box"><div class="gs-in"><input id="gsq" placeholder="ابحثي عن صنف أو رقم قص أو لون أو مقاس أو كود... في كل الشاشات" autocomplete="off"></div><div class="gs-res" id="gsr"><div class="gs-empty">اكتبي كلمة للبحث</div></div></div>';
  document.body.appendChild(ov);
  var inp=ov.querySelector('#gsq'),res=ov.querySelector('#gsr');
  function close(){ov.remove()}
  ov.addEventListener('mousedown',function(e){if(e.target===ov)close()});
  document.addEventListener('keydown',function k(e){if(e.key==='Escape'){close();document.removeEventListener('keydown',k)}});
  function run(){
    var q=norm(inp.value).trim();if(!q){res.innerHTML='<div class="gs-empty">اكتبي كلمة للبحث</div>';return}
    var terms=q.split(/\s+/),out=[],D=ERP.S.data;
    Object.keys(D).forEach(function(k){var tab=D[k];if(!ERP.SCREENS[k])return;
      tab.rows.forEach(function(r){
        var cells=[];tab.headers.forEach(function(h,i){var v=r.v[i];if(v===''||v==null)return;cells.push([h,String(v)])});
        var all=norm(cells.map(function(c){return c[1]}).join(' '));
        if(terms.every(function(t){return all.indexOf(t)>=0})){
          var hit=cells.filter(function(c){return terms.some(function(t){return norm(c[1]).indexOf(t)>=0})}).slice(0,3).map(function(c){return c[0]+': '+c[1]}).join(' · ');
          var key=r.v[tab.headers.indexOf(tab.key)];
          out.push({k:k,key:key,hit:hit})}})});
    if(!out.length){res.innerHTML='<div class="gs-empty">مفيش نتائج</div>';return}
    res.innerHTML=out.slice(0,80).map(function(o,i){return '<button class="gs-r" data-i="'+i+'"><b><span class="gs-tag">'+esc((ERP.SCREENS[o.k]||{t:o.k}).t)+'</span>'+esc(o.key)+'</b><small>'+esc(o.hit)+'</small></button>'}).join('')+(out.length>80?'<div class="gs-empty">وفيه '+(out.length-80)+' نتيجة تانية، حددي البحث أكتر</div>':'');
    Array.prototype.forEach.call(res.querySelectorAll('.gs-r'),function(b){b.onclick=function(){var o=out[Number(b.getAttribute('data-i'))];close();ERP.go(o.k,inp.value.trim())}});
  }
  inp.oninput=run;inp.focus();
}
function inject(){
  mark();
  var mt=document.querySelector('.mtop'),sd=document.querySelector('.side .nav');
  if(mt&&!mt.querySelector('.gs-btn')){var b=document.createElement('button');b.className='gs-btn';b.innerHTML='🔍<span> بحث شامل</span>';b.onclick=openSearch;var o=mt.querySelector('.out');mt.insertBefore(b,o)}
  if(sd&&!document.querySelector('.side .gs-btn')){var b2=document.createElement('button');b2.className='gs-btn';b2.innerHTML='🔍<span> بحث شامل</span>';b2.onclick=openSearch;sd.parentNode.insertBefore(b2,sd)}
}
new MutationObserver(inject).observe(document.documentElement,{childList:true,subtree:true});
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();openSearch()}});
})();
