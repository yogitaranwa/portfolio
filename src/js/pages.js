/* inner pages: reveal on scroll, clock, nothing else. Motion layer still runs. */
(function(){
  var d=document;
  if(location.search.indexOf('still=1')>-1){
    var st=d.createElement('style');
    st.textContent='[data-reveal]{transition:none!important;opacity:1!important;transform:none!important;filter:none!important;will-change:auto!important}';
    d.head.appendChild(st);
  }
  var io=new IntersectionObserver(function(es){
    es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
  },{rootMargin:'0px 0px -12% 0px',threshold:.08});
  Array.prototype.forEach.call(d.querySelectorAll('[data-reveal]'),function(el){ io.observe(el); });
  // anything already on screen settles immediately, so the page never opens blank
  var settle=function(){
    Array.prototype.forEach.call(d.querySelectorAll('[data-reveal]:not(.in)'),function(el){
      var r=el.getBoundingClientRect();
      if(r.top < innerHeight*1.15 && r.bottom > -200) el.classList.add('in');
    });
  };
  settle(); addEventListener('load',settle); setTimeout(settle,120); setTimeout(settle,600);
  var clk=d.getElementById('pclock');
  if(clk){
    var tick=function(){ clk.textContent=new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+' IST'; };
    tick(); setInterval(tick,30000);
  }
})();

/* QA only: ?hover=N shows the hover state of the Nth pressable row in a still */
try {
  var hv = new URLSearchParams(location.search).get('hover');
  if (hv !== null) {
    var links = document.querySelectorAll('.plink');
    var el = links[parseInt(hv, 10)];
    if (el) el.classList.add('is-hover');
  }
} catch (e) {}
