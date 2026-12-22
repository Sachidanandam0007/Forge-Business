/* Forge shared script: header, menu, reveals, enquiry form, chat bot, owner access */
(function(){
"use strict";
var D=document,B=D.body;B.classList.remove("no-js");
var ROOT=(D.currentScript&&D.currentScript.getAttribute("data-root"))||"";
var $=function(s,c){return(c||D).querySelector(s)},$$=function(s,c){return[].slice.call((c||D).querySelectorAll(s))};
var RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
var EMAIL="sachin@forgeyourimpression.com",LEAD_TO="https://formsubmit.co/ajax/sachin@forgeyourimpression.com";
var esc=function(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})};

/* header: collapses to a menu square after the hero */
var hd=$("#hd");function sc(){hd.classList.toggle("sc",scrollY>Math.min(innerHeight*.5,420))}addEventListener("scroll",sc,{passive:true});sc();
var bg=$("#burger"),mp=$("#mpanel"),mb=$("#mback");
function menu(o){if(!o&&mp.classList.contains("open")&&mp.contains(D.activeElement))bg.focus();mp.classList.toggle("open",o);hd.classList.toggle("mo",o);mb.classList.toggle("open",o);bg.setAttribute("aria-expanded",o);bg.setAttribute("aria-label",o?"Close menu":"Open menu");if(o)hd.classList.add("sc");else sc()}
bg.onclick=function(){menu(!mp.classList.contains("open"))};mb.onclick=function(){menu(false)};
$$("a,button",mp).forEach(function(a){a.addEventListener("click",function(){menu(false)})});

/* reveal on scroll */
var io="IntersectionObserver" in window?new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target)}})},{threshold:.12}):null;
$$(".rv").forEach(function(n){io?io.observe(n):n.classList.add("in")});

/* ---------- leads: one click, straight to inbox ---------- */
function sendLead(data){
  data._subject="New Forge enquiry: "+(data.service||"General")+" from "+(data.name||data.email);data._template="table";data._captcha="false";data._replyto=data.email;data.page=location.href;
  data._autoresponse="Thanks for contacting Forge! We've received your enquiry and will reply within one working day. Forge your impression.";
  return fetch(LEAD_TO,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(data)})
   .then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok||j.success===false||j.success==="false"){var e=new Error(j.message||("HTTP "+r.status));e.fs=j.message||"";throw e}try{window.gtag&&gtag("event","generate_lead",{method:data.clicked})}catch(x){}return j})})}
function leadError(err){
  if(location.protocol==="file:")return "Forms can't send from a downloaded file. Open the live website to send.";
  if(/activat/i.test(err&&err.fs||""))return "This form is being switched on. Please try again shortly, or email <a href=\"mailto:"+EMAIL+"\">"+EMAIL+"</a>.";
  return "Couldn't send right now. Please email <a href=\"mailto:"+EMAIL+"\">"+EMAIL+"</a>.";
}
var EMAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function pick(sel,topic){var t=topic||"",ix=/website|store|portfolio/i.test(t)?0:/\bapps?\b/i.test(t)?1:/\bAI\b/.test(t)?2:/marketing|ads|growth/i.test(t)?3:4;sel.selectedIndex=ix}
$$(".lead-form").forEach(function(f){
  f.addEventListener("submit",function(ev){ev.preventDefault();var e=$(".err",f),bad=null;e.textContent="";[f.name,f.email].forEach(function(x){x.removeAttribute("aria-invalid")});
    if(!f.name.value.trim())bad=[f.name,"Please add your name."];else if(!EMAIL_RE.test(f.email.value.trim()))bad=[f.email,"Please add a valid email so we can reply."];
    if(bad){bad[0].setAttribute("aria-invalid","true");bad[0].focus();e.textContent=bad[1];return}
    if(f._honey.value)return;
    var b=$("button[type=submit]",f),orig=b.innerHTML;b.disabled=true;b.textContent="Sending…";
    var d={name:f.name.value.trim(),email:f.email.value.trim(),phone:f.phone.value.trim(),service:f.service.value,message:f.message.value.trim(),clicked:f.dataset.topic||f.dataset.src};
    sendLead(d).then(function(){f.innerHTML='<div class="done full"><svg class="lg" viewBox="0 0 1230 1045" width="56" style="margin:auto;color:#0a0f2c" aria-hidden="true"><path d="M376 8H648L279 1037H6Z"/><path d="M538 466H918L852 649H472Z"/><path class="tri" d="M724 5H1222L973 520Z"/></svg><b>Sent. Thank you!</b><p>We\'ll reply to '+esc(d.email)+' soon.</p></div>'})
    .catch(function(err){e.innerHTML=leadError(err);b.disabled=false;b.innerHTML=orig;try{console.warn("Lead send failed:",err&&err.message)}catch(x){}})})});
var dlg=$("#lead"),dform=$("#lead form"),dformHTML=dform.innerHTML;
function openLead(topic){if(!$("input[name=name]",dform)){dform.innerHTML=dformHTML}$("#leadK").textContent=topic||"Free consultation";dform.dataset.topic=topic||"";pick(dform.service,topic);if(dlg.showModal)dlg.showModal();else dlg.setAttribute("open","");setTimeout(function(){dform.name.focus()},50)}
function closeLead(){dlg.close?dlg.close():dlg.removeAttribute("open")}
$("#leadX").onclick=closeLead;dlg.addEventListener("click",function(e){if(e.target===dlg)closeLead()});

/* ---------- Forge AI chat bot (answers + captures email to inbox) ---------- */
var ch=$("#chat"),log=$("#log"),aiB=$("#aiBtn"),greeted=false,hist=[],wantEmail=false;
var KB=[
 [/price|cost|how much|budget|rate|charge|₹|rupee|fee|\$|quote/i,'Every Forge project is <b>priced custom</b>: after a free 15-minute call you get a <b>custom written quote</b> before any work begins. Domain and hosting are paid by you, so you own them. Want a custom quote? Type your email and I\'ll pass it to Sachin.',true],
 [/market|ads?\b|instagram|social|reels?|leads?|grow|meta|facebook|google ads|campaign/i,'Digital marketing at Forge = Meta &amp; Google ads + Instagram Reels + social media + email/WhatsApp follow-ups + landing pages, reported monthly on leads and cost per lead. Type your email for a free growth plan.',true],
 [/\bai\b|agent|bot|automat|assistant|whatsapp/i,'AI agents reply to every website or WhatsApp enquiry in seconds, 24/7, capture the lead and book it into your calendar. Pricing is a custom quote based on your workflow. Want a demo? Type your email.',true],
 [/\bapps?\b|android|ios|iphone|mobile app/i,'Forge builds web, Android and iOS apps, from MVPs to full products with payments and dashboards. Each app gets a custom written quote. Type your email and Sachin will reply.',true],
 [/seo|google search|rank|search/i,'Every Forge website is built fast, mobile-first and search-ready, with structured data so Google and AI assistants understand your business. Want a review of your current site? Type your email.',true],
 [/portfolio|resume|cv|student|linkedin|personal/i,'Custom portfolio websites with projects, case studies and resume, priced with a custom quote after a free call. <a href="#work">See our work</a>.',false],
 [/website|site|shop|store|clinic|business|landing|shopify|e-?commerce/i,'Business and e-commerce websites, priced custom with a written quote: custom design, Shopify or web store, booking and enquiry flows. <a href="#work">See projects</a>.',false],
 [/own|domain|hosting|source code/i,'You own everything: domain and hosting are in your name, and you get the full source code and logins after final payment.',false],
 [/how long|time|days|weeks|deliver|deadline|launch/i,'Portfolio sites usually launch in 1–2 weeks, business sites in 2–4 weeks, stores and AI agents in 3–4 weeks. Your quote confirms the exact date.',false],
 [/where|location|country|based|abroad|international|remote/i,'Forge works fully online with clients anywhere in the world, with quotes in INR or USD and calls at a time that suits you.',false],
 [/book|call|consult|meet|talk|contact|human|sachin/i,'Happy to set up a free 15-minute call. Type your email (and phone if you like) and Sachin will reply with a time.',true],
 [/^(hi|hello|hey|vanakkam|namaste|yo)\b/i,'Hi! I\'m Forge AI. Are you looking for a website, an app, an AI agent or digital marketing?',false],
 [/thank|great|cool|ok|nice/i,'Happy to help! Anything else? You can also <button class="inl" type="button" data-lead="Free consultation">book a free call</button>',false]
];
function add(c,h){var d=D.createElement("div");d.className="msg "+c;d.innerHTML=h;log.appendChild(d);log.scrollTop=log.scrollHeight;return d}
function chat(o){if(!o&&ch.contains(D.activeElement))aiB.focus();ch.classList.toggle("open",o);aiB.setAttribute("aria-expanded",o);$("#aiDot").style.display="none";
  if(o){if(!greeted){greeted=true;add("b","Hi! I'm <b>Forge AI</b>. Ask me about prices, websites, apps, AI agents or digital marketing. Leave your email anytime and Sachin will reply personally.")}setTimeout(function(){$("#ci").focus()},300)}}
aiB.onclick=function(){chat(!ch.classList.contains("open"))};$("#chatX").onclick=function(){chat(false)};
log.addEventListener("click",function(e){if(e.target.closest('a[href^="#"]')&&innerWidth<=620)chat(false)});
function reply(t){
  var em=(t.match(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}/)||[])[0];
  if(em){var ph=(t.match(/\+?\d[\d\s-]{8,}\d/)||[""])[0];
    return sendLead({name:"Chat visitor",email:em,phone:ph,service:"Forge AI chat",message:hist.map(function(h){return h.r+": "+h.t}).join("\n"),clicked:"Forge AI chat"})
      .then(function(){wantEmail=false;return "Got it! I've sent your details to Sachin. He'll email you at <b>"+esc(em)+"</b> soon. Anything else I can help with?"})
      .catch(function(err){return leadError(err)})}
  for(var i=0;i<KB.length;i++)if(KB[i][0].test(t)){wantEmail=wantEmail||KB[i][2];return Promise.resolve(KB[i][1])}
  wantEmail=true;return Promise.resolve("Good question. Sachin can answer that personally: type your email and he'll reply, or <button class=\"inl\" type=\"button\" data-lead=\"Question from chat\">send a full enquiry</button>.")
}
function send(t){t=(t||"").trim();if(!t)return;add("u",esc(t));hist.push({r:"Visitor",t:t});$("#ci").value="";var ty=add("b",'<span class="typing"><i></i><i></i><i></i></span>');
  setTimeout(function(){reply(t).then(function(a){ty.remove();add("b",a);hist.push({r:"Forge AI",t:a.replace(/<[^>]+>/g,"")})})},420)}
$("#cf").addEventListener("submit",function(e){e.preventDefault();send($("#ci").value)});
["Prices","Websites","Apps","AI agents","Digital marketing","Book a call"].forEach(function(q){var b=D.createElement("button");b.type="button";b.textContent=q;b.onclick=function(){send(q)};$("#qq").appendChild(b)});

/* global clicks: lead buttons + chat buttons */
D.addEventListener("click",function(ev){var b=ev.target.closest("[data-lead]");if(b){ev.preventDefault();openLead(b.getAttribute("data-lead"));return}var c=ev.target.closest("[data-chat]");if(c){ev.preventDefault();chat(true)}});
addEventListener("keydown",function(e){if(e.key==="Escape"){menu(false);chat(false)}});

/* hidden owner access: 5 logo clicks or Ctrl+Alt+Q+W+E */
var go=function(){location.href=ROOT+"admin.html"},taps=[];
$("#brand").addEventListener("click",function(){var n=Date.now();taps=taps.filter(function(x){return n-x<2500});taps.push(n);if(taps.length>=5){taps=[];go()}});
var held={},seq=[];
addEventListener("keydown",function(ev){if(!(ev.ctrlKey&&ev.altKey))return;var c=ev.code;if(c!=="KeyQ"&&c!=="KeyW"&&c!=="KeyE")return;held[c]=1;seq.push(c);seq=seq.slice(-3);if((held.KeyQ&&held.KeyW&&held.KeyE)||seq.join()==="KeyQ,KeyW,KeyE"){ev.preventDefault();held={};seq=[];go()}});
addEventListener("keyup",function(ev){if(ev.key==="Control"||ev.key==="Alt"){held={};seq=[]}else delete held[ev.code]});
addEventListener("blur",function(){held={};seq=[]});
})();
