/* Interactive booking demo on /work/ai-agents (moved out of the page so it runs under the strict CSP). */
(function () {
  "use strict";
  var dl = document.getElementById("dl"), dq = document.getElementById("dq");
  if (!dl || !dq) return;
  function m(c, t) { var d = document.createElement("div"); d.className = "m " + c; d.textContent = t; dl.appendChild(d); dl.scrollTop = dl.scrollHeight; }
  function q(opts) {
    dq.innerHTML = "";
    opts.forEach(function (o) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = o[0]; if (o[2]) b.className = "alt";
      b.addEventListener("click", function () { m("u", o[0]); dq.innerHTML = ""; setTimeout(function () { o[1](); var f = dq.querySelector("button"); if (f) f.focus({ preventScroll: true }); }, 450); });
      dq.appendChild(b);
    });
  }
  function start() { dl.innerHTML = ""; m("a", "Hi! I'm Glow Studio's assistant. What would you like to book?"); q([["Facial", svc], ["Haircut", svc], ["Prices?", price, 1]]); }
  function price() { m("a", "Facial ₹1,200 · Haircut ₹600 · Manicure ₹500. Want to book one?"); q([["Book a facial", svc], ["Book a haircut", svc]]); }
  function svc() { m("a", "Great choice. Tomorrow I have 11:00, 2:30 and 5:00. Which suits you?"); q([["11:00", slot], ["2:30", slot], ["5:00", slot]]); }
  function slot() { m("a", "Perfect. Shall I confirm it?"); q([["Yes, confirm", done], ["Change time", svc, 1]]); }
  function done() { m("a", "✓ Booked! Confirmation sent to you, and the studio owner just got an email alert."); q([["Start again", start, 1]]); }
  start();
})();
