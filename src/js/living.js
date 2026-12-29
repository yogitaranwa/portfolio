/* OPTION B · LIVING — dawn wash, drifting ribbon, pointer-reactive snow */
(function(){
  var d=document;

  // dawn layers
  var a=d.createElement('div');a.className='dawn';d.body.appendChild(a);
  var b=d.createElement('div');b.className='dawn--shade';d.body.appendChild(b);

  // floating nav
  var nav=d.createElement('nav');nav.className='floatnav';
  nav.innerHTML='<a class="floatnav__home" href="/">Yogita Kumari</a><a href="/projects">Work</a><a href="/experience">Experience</a><a href="/showcase">Showcase</a><a href="/contact">Say hello</a>'+'<button class="pnav__theme" type="button" data-theme-toggle aria-pressed="false" aria-label="Switch to light mode"><span class="pnav__theme-dot" aria-hidden="true"></span><span class="pnav__theme-txt">Light</span></button>';
  d.body.appendChild(nav);
  /* the toggle is built here, after theme.js has painted: re-sync its label */
  if (window.__theme && window.__theme.current) { try { window.__theme.set(window.__theme.current()); } catch (e) {} }

  /* on a phone the pill row scrolls sideways: land with the active page's pill in view */
  (function () {
    var cur = nav.querySelector('a[aria-current="page"]');
    if (!cur || nav.scrollWidth <= nav.clientWidth) return;
    var r = cur.getBoundingClientRect(), n = nav.getBoundingClientRect();
    var brand = nav.querySelector('.floatnav__home');
    var brandW = (brand && getComputedStyle(brand).display !== 'none') ? brand.getBoundingClientRect().width : 0;
    /* centre the pill in the space that is actually free to the right of the pinned brand */
    var freeCentre = n.left + brandW + (n.width - brandW) / 2;
    nav.scrollLeft += (r.left + r.width / 2) - freeCentre;
  })();

  // ribbon of plates, doubled so the drift loops seamlessly
  /* the ribbon tiles are 96 to 136 px wide, so they ask for the 800 px AVIF and
     never for the 2800 px master: this one line used to cost a phone 2 MB */
  var shots=['forest','meadow','rock','glacier','summit','hero','base-mid'];
  var wrap=d.createElement('div');wrap.className='ribbon';
  var track=d.createElement('div');track.className='ribbon__track';
  var html='';
  for(var pass=0;pass<2;pass++){
    for(var i=0;i<shots.length;i++){
      var n=shots[i];
      html+='<figure><picture><source type="image/avif" srcset="/assets/img/'+n+'-wide-800.avif" />'
        +'<img src="/assets/img/'+n+'-wide-800.webp" width="800" height="450" alt="" loading="lazy" decoding="async" /></picture></figure>';
    }
  }
  track.innerHTML=html;wrap.appendChild(track);(d.querySelector('.hero')||d.body).appendChild(wrap);

  /* the snow field now lives in weather.js, shared by every page */
})();
