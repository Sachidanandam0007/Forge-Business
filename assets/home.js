/* Forge home page: statement, counter, marquee, services, projects rail */
(function(){
"use strict";
var D=document,B=D.body;B.classList.remove("no-js");
var $=function(s,c){return(c||D).querySelector(s)},$$=function(s,c){return[].slice.call((c||D).querySelectorAll(s))};
var RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};

/* reveal, statement, counter */
var io="IntersectionObserver" in window?new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target)}})},{threshold:.12}):null;
var stmt=$("#stmt");stmt.innerHTML=stmt.textContent.trim().split(/\s+/).map(function(w){return'<span class="w">'+esc(w)+"</span>"}).join(" ");var ws=$$(".w",stmt);
function words(){var r=stmt.getBoundingClientRect(),vh=innerHeight,p=Math.min(1,Math.max(0,(vh*.85-r.top)/(r.height+vh*.3)));ws.forEach(function(w,i){w.classList.toggle("on",RM||i/ws.length<p*1.1)})}
addEventListener("scroll",words,{passive:true});words();
var target=JSON.parse($("#seed").textContent).projects.filter(function(p){return p.visible!==false&&/^https?:/.test(p.url||"")}).length,cnt=$("#cnt"),counted=false;
if(io){new IntersectionObserver(function(es,o){if(es[0].isIntersecting&&!counted){counted=true;o.disconnect();var t0=performance.now();(function tick(t){var p=Math.min(1,(t-t0)/1300);cnt.textContent=Math.round(target*(1-Math.pow(1-p,3)))+"+";if(p<1)requestAnimationFrame(tick)})(t0)}},{threshold:.6}).observe(cnt)}else cnt.textContent=target+"+";

/* marquee */
var mq=$("#mq"),t="";for(var k=0;k<4;k++)t+='<span>Build it</span><i></i><span class="f">Automate it</span><i></i><span>Grow it</span><i></i><span class="f">Forge your impression</span><i></i>';mq.innerHTML=t;
var mx=0,lastY=scrollY,vel=0,mqOn=false;
if(io)new IntersectionObserver(function(es){mqOn=es[0].isIntersecting},{}).observe(mq);
(function loop(){if(!RM&&mqOn){var y=scrollY;vel+=((y-lastY)-vel)*.1;lastY=y;mx-=1+Math.abs(vel)*.3;var half=mq.scrollWidth/2;if(-mx>=half)mx+=half;mq.style.transform="translateX("+mx+"px)"}requestAnimationFrame(loop)})();

/* services accordion */
function openRow(r){$$(".row").forEach(function(x){var on=x===r&&!x.classList.contains("open");x.classList.toggle("open",on);$(".row-h",x).setAttribute("aria-expanded",on)})}
$$(".row-h").forEach(function(b){b.onclick=function(){openRow(b.parentNode)}});

/* projects: filters, rail, live updates from CMS */
var CATS={websites:"Websites",ecommerce:"E-commerce",apps:"Apps",ai:"AI agents",marketing:"Marketing"};
var safe=function(u){u=String(u||"").trim();return /^(https:\/\/|work\/|assets\/)/i.test(u)?u:""};
var col=function(c){return /^#[0-9a-f]{3,8}$/i.test(c||"")?c:"#1238ff"};
var rail=$("#rail"),data=JSON.parse($("#seed").textContent).projects,cur="all";
function poster(p){var c=p.category,m;if(c==="ai")m='<div class="mock"><div class="bub l">New enquiry received</div><div class="bub r">Book a demo Friday</div><div class="bub l">✓ Booked · lead emailed</div></div>';else if(c==="marketing")m='<div class="mock"><div class="bars"><i style="height:35%"></i><i style="height:55%"></i><i style="height:48%"></i><i style="height:76%"></i><i style="height:94%"></i></div></div>';else m='<div class="mock"><div class="dots"><i></i><i></i><i></i></div><div class="bar a"></div><div class="bar s"></div><div class="bar"></div></div>';return '<div class="pst" aria-hidden="true"><span class="chip">'+esc(CATS[c]||"Project")+'</span>'+m+'<div class="pt">'+esc(p.title)+'</div></div>'}
function cover(p){var u=safe(p.cover);if(!u)return poster(p);if(p.coverType==="video")return '<video src="'+esc(u)+'" muted loop playsinline preload="none" data-auto></video>';return '<img src="'+esc(u)+'" alt="'+esc(p.title)+': '+esc(p.client)+' website by Forge" width="480" height="300" loading="lazy" decoding="async">'}
function card(p){var m=p.metric||{},u=safe(p.url);return '<article class="rc" style="--a:'+col(p.accent)+'"><div class="cv">'+cover(p)+'<div class="ov"><p>'+esc(p.summary)+'</p><div class="tg">'+(p.tags||[]).map(function(x){return"<span>"+esc(x)+"</span>"}).join("")+'</div></div></div><div class="meta"><div class="nm"><b>'+esc(m.value)+'</b><small>'+esc(m.label)+'</small><h3>'+esc(p.title)+'</h3><em>'+esc(p.client)+'</em></div>'+(u?'<a class="go" href="'+esc(u)+'"'+(/^https?:/.test(u)?' target="_blank" rel="noopener"':'')+' aria-label="'+esc((p.linkLabel||"Open")+": "+p.title)+'">↗</a>':'')+'</div></article>'}
function filters(){var v=data.filter(function(p){return p.visible!==false}),n={all:v.length};v.forEach(function(p){n[p.category]=(n[p.category]||0)+1});
  $("#filters").innerHTML=["all"].concat(Object.keys(CATS)).filter(function(k){return n[k]}).map(function(k){return '<button type="button" aria-pressed="'+(k===cur)+'" data-c="'+k+'">'+(k==="all"?"All":CATS[k])+'<span>'+n[k]+'</span></button>'}).join("")}
function render(){var v=data.filter(function(p){return p.visible!==false&&(cur==="all"||p.category===cur)});rail.innerHTML=v.map(card).join("");rail.scrollLeft=0;upd();vids()}
$("#filters").addEventListener("click",function(ev){var b=ev.target.closest("button");if(!b)return;cur=b.dataset.c;filters();render()});
function upd(){var max=rail.scrollWidth-rail.clientWidth,w=rail.clientWidth/rail.scrollWidth,t=$("#thumb");t.style.width=Math.max(12,Math.min(1,w)*100)+"%";t.style.transform="translateX("+(max>0?rail.scrollLeft/max*(1/Math.min(1,w)-1)*100:0)+"%)"}
rail.addEventListener("scroll",upd,{passive:true});addEventListener("resize",upd);
function step(d){var c=$(".rc",rail);rail.scrollBy({left:d*((c?c.offsetWidth:280)+22)*2,behavior:RM?"auto":"smooth"})}
$("#prev").onclick=function(){step(-1)};$("#next").onclick=function(){step(1)};
rail.addEventListener("keydown",function(e){if(e.key==="ArrowRight")step(1);if(e.key==="ArrowLeft")step(-1)});
var dn=false,sx=0,sl=0,moved=false;
rail.addEventListener("pointerdown",function(e){if(e.pointerType!=="mouse")return;dn=true;moved=false;sx=e.clientX;sl=rail.scrollLeft});
addEventListener("pointermove",function(e){if(!dn)return;var dx=e.clientX-sx;if(Math.abs(dx)>5){moved=true;rail.classList.add("drag")}rail.scrollLeft=sl-dx});
addEventListener("pointerup",function(){dn=false;rail.classList.remove("drag")});
rail.addEventListener("click",function(e){if(moved){e.preventDefault();moved=false}},true);
var vio=io?new IntersectionObserver(function(es){es.forEach(function(x){var v=x.target;if(x.isIntersecting&&!RM){v.preload="auto";var p=v.play();p&&p.catch&&p.catch(function(){})}else v.pause()})},{threshold:.4}):null;
function vids(){if(vio)$$("video[data-auto]").forEach(function(v){vio.observe(v)})}
filters();upd();vids();


})();

/* the 3D story is fetched as soon as the page is parsed; the text is already on screen */
import("./story.js?v=20261219b").catch(function(){var s=document.querySelector(".story");if(s)s.classList.add("st-nogl")});
