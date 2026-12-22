/* runs before first paint: marks JS on, decides whether the intro loader plays (once per session) */
(function(){var d=document.documentElement;d.classList.add("js");
var rm=matchMedia("(prefers-reduced-motion: reduce)").matches;if(rm)d.classList.add("rm");
if(!rm)try{if(!sessionStorage.getItem("fg-ld")){d.classList.add("ld-on");sessionStorage.setItem("fg-ld","1")}}catch(e){}})();
