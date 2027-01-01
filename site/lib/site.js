// Shared behaviour: mark the active tab, and turn $XXXX inside <code> into links to the Source tab.
// In a game of several parts an address belongs to one of them: an element's data-part="<id>" sends
// the addresses inside it to that part's Source page, and data-part="" links none of them.
(function(){
  var seg=location.pathname.split('/').pop();
  var here=(seg&&seg.indexOf('.html')>-1)?seg:'index.html';   /* clean URLs land on the directory */
  document.querySelectorAll('.gametabs a.tab').forEach(function(a){
    var h=a.getAttribute('href')||'';
    if(h==='./')h='index.html';
    if(h===here||(h==='source.html'&&/^source-.+\.html$/.test(here))) a.classList.add('on');   /* a part's Source page */
  });
  // a list that goes somewhere: the parts beside a listing (build.py, part_step)
  document.querySelectorAll('select[data-go]').forEach(function(s){
    s.addEventListener('change',function(){ if(s.value) location.href=s.value; });
  });
  document.querySelectorAll('button[data-copy]').forEach(function(b){
    var src=document.querySelector(b.dataset.copy); if(!src) return;
    b.addEventListener('click',function(){
      var text=src.textContent.trim(), done=function(){ b.textContent='Copied'; b.classList.add('did'); setTimeout(function(){ b.textContent='Copy'; b.classList.remove('did'); },1600); };
      if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done,function(){ select(); });
      else select();
      function select(){ var r=document.createRange(); r.selectNodeContents(src); var s=getSelection(); s.removeAllRanges(); s.addRange(r); try{ if(document.execCommand('copy')) done(); }catch(e){} }
    });
  });
  var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Home page, New and updated: four cards at a time, a dot a page; the row moves on every six seconds,
  // and holds still while it is pointed at, touched or focused, or when the reader asks for less motion
  document.querySelectorAll('.recent').forEach(function(box){
    var row=box.querySelector('.cards'), dots=box.querySelector('.dots'), hold=false;
    if(!row||!dots) return;
    function pages(){ return Math.max(1,Math.ceil(row.scrollWidth/row.clientWidth-0.05)); }
    function mark(){
      var n=pages(), cur=Math.round(row.scrollLeft/row.clientWidth);
      if(dots.children.length!==n){
        dots.innerHTML='';
        for(var i=0;i<n;i++)(function(i){
          var d=document.createElement('button'); d.type='button'; d.setAttribute('aria-label','Page '+(i+1));
          d.onclick=function(){ row.scrollTo({left:i*row.clientWidth}); }; dots.appendChild(d);
        })(i);
        dots.hidden=n<2;
      }
      [].forEach.call(dots.children,function(d,i){ d.setAttribute('aria-current',String(i===cur)); });
    }
    row.addEventListener('scroll',mark,{passive:true}); window.addEventListener('resize',mark); mark();
    ['mouseenter','focusin','touchstart'].forEach(function(e){ box.addEventListener(e,function(){ hold=true; },{passive:true}); });
    ['mouseleave','focusout'].forEach(function(e){ box.addEventListener(e,function(){ hold=false; }); });
    if(!still) setInterval(function(){
      if(hold||document.hidden) return;
      var end=row.scrollLeft+row.clientWidth>=row.scrollWidth-4;
      row.scrollTo({left:end?0:row.scrollLeft+row.clientWidth});
    },6000);
  });
  // Home page, the day's finds, from every find build.py wrote: five in the box at the top, one at a time
  // with a dot each, and the next four in the row below. The day is the reader's own, and each day starts
  // nine further on, so every find gets its turn
  (function(){
    var box=document.getElementById('feats'), row=document.getElementById('finds');
    if(!box||!row) return;
    var big=[].slice.call(box.querySelectorAll('.feat')), small=[].slice.call(row.children), n=big.length;
    if(!n) return;
    var now=new Date(), day=Math.floor((now.getTime()-now.getTimezoneOffset()*6e4)/864e5), from=day*9%n;
    var pick=function(list,a,b){ var out=[]; for(var i=a;i<b&&i<n;i++) out.push(list[(from+i)%n]); return out; };
    var shows=pick(big,0,5), rows=n<9?pick(small,Math.max(0,n-4),n):pick(small,5,9), dots=box.querySelector('.dots'), cur=-1, hold=false;
    small.forEach(function(c){ c.hidden=rows.indexOf(c)<0; });
    rows.forEach(function(c){ row.appendChild(c); });
    big.forEach(function(a){ a.hidden=shows.indexOf(a)<0; a.classList.add('off'); a.querySelector('img').loading='lazy'; });
    function show(i){
      cur=i;
      shows.forEach(function(a,k){ a.classList.toggle('off',k!==i); });
      [].forEach.call(dots.children,function(d,k){ d.setAttribute('aria-current',String(k===i)); });
    }
    if(shows.length>1) shows.forEach(function(a,i){
      var d=document.createElement('button'); d.type='button'; d.setAttribute('aria-label','Discovery '+(i+1)+': '+a.querySelector('.h').textContent);
      d.onclick=function(){ show(i); }; dots.appendChild(d);
    });
    show(0);
    ['mouseenter','focusin','touchstart'].forEach(function(e){ box.addEventListener(e,function(){ hold=true; },{passive:true}); });
    ['mouseleave','focusout'].forEach(function(e){ box.addEventListener(e,function(){ hold=false; }); });
    if(!still&&shows.length>1) setInterval(function(){ if(!hold&&!document.hidden) show((cur+1)%shows.length); },8000);
  })();
  // The catalogue, on the home page, each platform's page and the browse pages (site/catalogue.html): search, filters,
  // sorts that group, and a list view, all over the cards build.py wrote; without script every card
  // is still there, best first
  (function(){
    var cat=document.getElementById('catalogue'), finder=document.getElementById('finder');
    if(!cat||!finder) return;
    var cards=[].slice.call(cat.querySelectorAll('.tile')), q=document.getElementById('q'), sort=document.getElementById('sort');
    var facets=document.getElementById('facets'), count=document.getElementById('count'), more=document.getElementById('more');
    var TIERS=[['diamond','Diamond','Curated by a person, and the whole game playable.'],
               ['platinum','Platinum','The whole game, playable in the browser.'],['gold','Gold','Content curated by a person.'],
               ['silver','Silver','The whole program explained.'],
               ['bronze','Bronze','A first look: the features and a sweep of the code.'],['none','No tier','']];
    var ERAS=[['1970s and before',0,1979],['1980 to 1984',1980,1984],['1985 to 1989',1985,1989],['1990s and after',1990,9999]];
    var era=function(c){ var y=+c.dataset.year; for(var i=0;i<ERAS.length;i++) if(y>=ERAS[i][1]&&y<=ERAS[i][2]) return ERAS[i][0]; return ''; };
    var one=cat.dataset.one, many=cat.dataset.many, rows=+cat.dataset.rows||1, asks=new URLSearchParams(location.search);
    var said=function(n){ return n.toLocaleString('en')+' '+(n===1?one:many); };
    var kinds=[]; cards.forEach(function(c){ var k=c.dataset.kind; if(k&&kinds.indexOf(k)<0) kinds.push(k); });
    kinds.sort(function(a,b){ var o=['Secret','Bug','Cut content','Manual vs code','Also found','Music','Effects only']; return o.indexOf(a)-o.indexOf(b); });
    var plats={}; cards.forEach(function(c){ plats[c.dataset.platform]=c.dataset.platformName; });
    var FACETS=[
      ['kind','All kinds',kinds.map(function(k){ return [k,k]; }),function(c){ return c.dataset.kind; }],
      ['platform','All platforms',Object.keys(plats).map(function(k){ return [k,plats[k]]; }),function(c){ return c.dataset.platform; }],
      ['tier','All tiers',TIERS.map(function(t){ return [t[0],t[1]]; }),function(c){ return c.dataset.tier; }],
      ['era','Any year',ERAS.map(function(e){ return [e[0],e[0]]; }),era]]
      .filter(function(F){ return F[0]==='tier'||F[0]==='era'||F[2].length>1; });   // one machine's page: nothing to choose
    var none=function(){ return {kind:'',platform:'',tier:'',era:''}; };
    var st={q:'',sort:sort.value,view:'cards',f:none(),open:{}};
    try{ var v=localStorage.getItem('ge-view'); if(v==='list') st.view=v; }catch(e){}
    function ok(c,skip){
      if(st.q){ var w=st.q.split(/\s+/); for(var i=0;i<w.length;i++) if(c.dataset.q.indexOf(w[i])<0) return false; }
      for(var j=0;j<FACETS.length;j++){ var k=FACETS[j][0]; if(k!==skip&&st.f[k]&&FACETS[j][3](c)!==st.f[k]) return false; }
      return true;
    }
    function esc(s){ return String(s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
    function narrowed(){ return Object.keys(st.f).some(function(k){ return st.f[k]; }); }
    function drawFacets(){
      var h='';
      FACETS.forEach(function(F){
        var pool=cards.filter(function(c){ return ok(c,F[0]); });
        h+='<select data-k="'+F[0]+'" aria-label="'+F[1]+'"><option value="">'+F[1]+'</option>';
        F[2].forEach(function(o){
          var n=pool.filter(function(c){ return F[3](c)===o[0]; }).length;
          if(n||st.f[F[0]]===o[0]) h+='<option value="'+esc(o[0])+'"'+(st.f[F[0]]===o[0]?' selected':'')+'>'+esc(o[1])+' ('+n.toLocaleString('en')+')</option>';
        });
        h+='</select>';
      });
      if(st.q||narrowed()) h+='<button type="button" class="clear">Clear</button>';
      facets.innerHTML=h;
    }
    var bare=function(t){ return t.replace(/^The /,''); };
    function groups(list){
      var key, name, order;
      if(st.sort==='az'){ list.sort(function(a,b){ return bare(a.dataset.title).localeCompare(bare(b.dataset.title)); });
        key=function(c){ var l=bare(c.dataset.title).charAt(0).toUpperCase(); return /[A-Z]/.test(l)?l:'#'; }; }
      else if(st.sort==='year'){ list.sort(function(a,b){ return a.dataset.year-b.dataset.year||a.dataset.title.localeCompare(b.dataset.title); });
        key=function(c){ return c.dataset.year||'Year unknown'; }; }
      else if(st.sort==='new'){ list.sort(function(a,b){ return b.dataset.added.localeCompare(a.dataset.added); });
        key=function(c){ var d=c.dataset.added; return d?new Date(d+'T00:00').toLocaleDateString('en-GB',{month:'long',year:'numeric'}):'Date unknown'; }; }
      else if(st.sort==='person'||st.sort==='publisher') return shared(list,st.sort);
      else if(st.sort==='kind'){ list.sort(function(a,b){ return kinds.indexOf(a.dataset.kind)-kinds.indexOf(b.dataset.kind); }); key=function(c){ return c.dataset.kind; }; }
      else if(st.sort==='game'){ list.sort(function(a,b){ return bare(a.dataset.title).localeCompare(bare(b.dataset.title))||a.dataset.platform.localeCompare(b.dataset.platform); });
        var twice={}; list.forEach(function(c){ var t=c.dataset.title; (twice[t]=twice[t]||{})[c.dataset.platform]=1; });
        key=function(c){ var t=c.dataset.title; return Object.keys(twice[t]).length>1?t+' ('+c.dataset.platformName+')':t; }; }
      else key=function(c){ return c.dataset.tier; };   // build.py wrote them best first
      var out=[], at={};
      list.forEach(function(c){ var k=key(c); if(!(k in at)){ at[k]=out.length; out.push([k,[]]); } out[at[k]][1].push(c); });
      return out;
    }
    // By person, by publisher: each with more than one game here, most games first, and then every other
    // game together. A game several people made is in each one's group, as a copy of its card
    function shared(list,by){
      var at={}, out=[], rest=[], names=function(c){ return ((by==='person'?c.dataset.people:c.dataset.publisher)||'').split('|').filter(Boolean); };
      list.forEach(function(c){ names(c).forEach(function(p){ if(!at[p]) out.push(at[p]=[p,[]]); at[p][1].push(c); }); });
      out=out.filter(function(g){ return g[1].length>1; }).sort(function(a,b){ return b[1].length-a[1].length||a[0].localeCompare(b[0]); });
      var used=new Set(); out.forEach(function(g){ g[1]=g[1].map(function(c){ if(used.has(c)) return c.cloneNode(true); used.add(c); return c; }); });
      rest=list.filter(function(c){ return !used.has(c); });
      if(rest.length) out.push([by==='person'?'Everyone else':'Every other publisher',rest]);
      return out;
    }
    function draw(){
      drawFacets();
      var list=cards.filter(function(c){ return ok(c); });
      count.textContent=(list.length===cards.length?'':list.length.toLocaleString('en')+' of ')+said(cards.length);
      cat.classList.toggle('list',st.view==='list');
      cat.innerHTML='';
      if(!list.length){ cat.innerHTML='<div class="empty"><p><b>Nothing matches.</b></p><p>Try fewer filters or other words.</p></div>'; return; }
      groups(list).forEach(function(g){
        var sec=document.createElement('div'), t=st.sort==='tier'?TIERS.filter(function(x){ return x[0]===g[0]; })[0]:null;
        sec.className='catgroup'+(t?' t-'+g[0]:'');
        var n=g[1].length;
        sec.innerHTML='<h3>'+esc(t?t[1]:{Secret:'Secrets',Bug:'Bugs'}[g[0]]||g[0])+'<span class="n">'+said(n)+'</span>'+(t&&t[2]?'<small>'+esc(t[2])+'</small>':'')+'</h3>';
        var grid=document.createElement('div'); grid.className='tiles';
        g[1].forEach(function(c){ c.classList.remove('hidden'); grid.appendChild(c); });
        sec.appendChild(grid); cat.appendChild(sec);
        // one row a group, and a button for the rest, until the reader searches or filters
        var narrow=st.q||narrowed();
        if(narrow||st.open[g[0]]) return;
        var cols=st.view==='list'?5:getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        var most=st.view==='list'?cols:cols*(st.sort===sort.options[0].value?rows:1);
        if(n<=most) return;
        g[1].forEach(function(c,i){ if(i>=most) c.classList.add('hidden'); });
        var more=document.createElement('button'); more.type='button'; more.className='showall';
        more.innerHTML='See all '+n.toLocaleString('en')+'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'; more.setAttribute('aria-label','See all '+said(n)+(t?', '+t[1]:' in '+g[0]));
        more.onclick=function(){ st.open[g[0]]=true; g[1].forEach(function(c){ c.classList.remove('hidden'); }); more.remove(); };
        sec.appendChild(more);
      });
    }
    finder.hidden=false;
    q.addEventListener('input',function(){ st.q=q.value.trim().toLowerCase(); draw(); });
    sort.addEventListener('change',function(){ st.sort=sort.value; st.open={}; draw(); });
    facets.addEventListener('change',function(e){ var k=e.target.dataset.k; if(k){ st.f[k]=e.target.value; draw(); } });
    facets.addEventListener('click',function(e){ if(e.target.classList.contains('clear')){ st.f=none(); st.q=''; q.value=''; draw(); } });
    more.addEventListener('click',function(){ facets.hidden=!facets.hidden; more.setAttribute('aria-expanded',String(!facets.hidden)); });
    finder.querySelectorAll('[data-view]').forEach(function(b){
      b.setAttribute('aria-pressed',String(b.dataset.view===st.view));
      b.addEventListener('click',function(){
        st.view=b.dataset.view; try{ localStorage.setItem('ge-view',st.view); }catch(e){}
        finder.querySelectorAll('[data-view]').forEach(function(x){ x.setAttribute('aria-pressed',String(x===b)); }); draw();
      });
    });
    // / opens the search in the bar on a page that has one
    var barSearch=document.querySelector(':is(.gametabs,.sitenav) .sitesearch');
    document.addEventListener('keydown',function(e){
      var t=e.target.tagName;
      if(!barSearch&&e.key==='/'&&t!=='INPUT'&&t!=='TEXTAREA'&&t!=='SELECT'){ e.preventDefault(); q.focus(); }
      if(e.key==='Escape'&&e.target===q){ q.value=''; st.q=''; draw(); }
    });
    // ?sort= and ?kind=: a link that opens the page sorted or filtered. ?q=words: the search in the bar
    // sent the reader here to see everything its words find
    var by=asks.get('sort'), kind=asks.get('kind'), asked=(asks.get('q')||'').trim();
    if([].some.call(sort.options,function(o){ return o.value===by; })) sort.value=st.sort=by;
    if(kinds.indexOf(kind)>=0){ st.f.kind=kind; facets.hidden=false; more.setAttribute('aria-expanded','true'); }
    if(asked){ q.value=asked; st.q=asked.toLowerCase(); }
    draw();
    if(asked||location.hash==='#games') document.getElementById('games').scrollIntoView();   // the page's height changed as the cards were grouped
  })();
  // The search in the bar at the top of every page (build.py, add_search and site_nav): its button,
  // or / pressed anywhere outside a field and a game's screen, opens a box over the page that finds games
  // by the words the catalogue's search reads, from search.json, and the finds on their Discoveries tabs,
  // from discoveries.json, both fetched the first time the box opens.
  // Arrows move through what it found, Enter opens one, Escape or a click outside closes the box.
  (function(){
    var btn=document.querySelector(':is(.gametabs,.sitenav) .sitesearch'), home=document.querySelector('.gametabs .crumb a, .sitenav .brand');
    if(!btn||!home) return;
    var top=home.href, LIMIT=8, FINDS=3;   // the crumb's first link is the site's top, from any page
    var box, q, list, foot, games, finds=[], loading, at=-1, shown=[];
    var esc=function(s){ return String(s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
    function make(){
      box=document.createElement('div'); box.className='sitesearch-box'; box.hidden=true; box.setAttribute('data-own-look','');
      box.innerHTML='<div class="ssb-panel" role="dialog" aria-modal="true" aria-label="Search games">'
        +'<div class="ssb-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>'
        +'<input type="search" placeholder="Search games, machines, people, bugs" aria-label="Search games and discoveries" autocomplete="off" spellcheck="false"'
        +' role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="ssb-list"><kbd>esc</kbd></div>'
        +'<ul class="ssb-list" id="ssb-list" role="listbox" aria-label="Found"></ul><p class="ssb-foot" aria-live="polite"></p></div>';
      document.body.appendChild(box);
      q=box.querySelector('input'); list=box.querySelector('ul'); foot=box.querySelector('.ssb-foot');
      q.addEventListener('input',draw);
      q.addEventListener('keydown',function(e){
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); if(shown.length) mark((at+(e.key==='ArrowDown'?1:shown.length-1+(at<0?1:0)))%shown.length); }
        else if(e.key==='Enter'){ e.preventDefault(); var a=list.querySelectorAll('a')[at<0?0:at]; if(a) location.href=a.href; }
      });
      // the keys typed here are the box's alone: a Play tab's game, listening on the window, would take
      // its own keys from them (and stop them reaching the field)
      ['keydown','keyup','keypress'].forEach(function(t){ box.addEventListener(t,function(e){ e.stopPropagation(); }); });
      box.addEventListener('keydown',function(e){ if(e.key==='Escape'){ e.preventDefault(); close(true); } });
      box.addEventListener('mousedown',function(e){ if(e.target===box){ e.preventDefault(); close(true); } });
      box.addEventListener('focusout',function(e){ var to=e.relatedTarget; if(to&&to!==btn&&!box.contains(to)) close(); });
      list.addEventListener('mousemove',function(e){ var li=e.target.closest('li'); if(li) mark(+li.dataset.n); });
    }
    function load(){
      if(games||loading) return;
      fetch(new URL('discoveries.json',top)).then(function(r){ return r.ok?r.json():[]; },function(){ return []; }).then(function(d){
        finds=d; finds.forEach(function(f){ f.q=(f.t+' '+f.m).toLowerCase(); }); if(games) draw(); });
      loading=fetch(new URL('search.json',top)).then(function(r){ if(!r.ok) throw r.status; return r.json(); })
        .then(function(d){ games=d; q.placeholder='Search '+d.length+' games, machines, people, bugs'; draw(); },
              function(){ loading=null; foot.textContent='The list of games did not load. Check the connection and try again.'; });
    }
    function find(s){
      var w=s.split(/\s+/), first=w[0];
      var hits=games.filter(function(g){ for(var i=0;i<w.length;i++) if(g.q.indexOf(w[i])<0) return false; return true; });
      // the title first: one that starts with the words, then one with a word that does, then the rest;
      // in each, the catalogue's order, best first
      var rank=function(g){ var t=g.t.toLowerCase().replace(/^the /,''); return t.indexOf(s)===0?0:(' '+t).indexOf(' '+first)>=0?1:t.indexOf(first)>=0?2:3; };
      return hits.map(function(g,i){ return [rank(g),i,g]; }).sort(function(a,b){ return a[0]-b[0]||a[1]-b[1]; }).map(function(x){ return x[2]; });
    }
    function draw(){
      var s=q.value.trim().toLowerCase();
      at=-1; shown=[]; list.innerHTML='';
      if(!games){ foot.textContent=loading?'Loading the games\u2026':''; return; }
      if(!s){ foot.textContent='Type a game, a machine, a year, a publisher, a person or what you want to know.'; return; }
      var hits=find(s), w=s.split(/\s+/);
      var found=s.length<3?[]:finds.filter(function(f){ return w.every(function(x){ return f.q.indexOf(x)>=0; }); });
      shown=hits.slice(0,LIMIT-Math.min(found.length,FINDS)); shown=shown.concat(found.slice(0,LIMIT-shown.length));
      list.innerHTML=shown.map(function(g,n){
        return '<li role="option" id="ssb-o'+n+'" data-n="'+n+'" aria-selected="false"><a href="'+esc(new URL(g.u,top).href)+'" tabindex="-1">'
          +(g.i?'<img src="'+esc(new URL(g.i,top).href)+'" alt="" loading="lazy">':'<span class="ssb-noshot"></span>')
          +'<span class="ssb-t">'+esc(g.t)+'</span><span class="ssb-m">'+esc(g.m)+'</span></a></li>';
      }).join('');
      var ask='?q='+encodeURIComponent(q.value.trim());
      var all=function(n,page,one,many){ var t=n.toLocaleString('en')+' '+(n===1?one:many); return n?'<a href="'+esc(new URL(page+ask,top).href)+'">'+t+'</a>':''; };
      if(!shown.length) foot.innerHTML='Nothing matches <b>'+esc(q.value.trim())+'</b>.';
      else foot.innerHTML='Found '+[all(hits.length,'./','game','games'),all(found.length,'discoveries.html','discovery','discoveries')].filter(Boolean).join(' and ');
      if(shown.length) mark(0);
    }
    function mark(n){
      at=n;
      [].forEach.call(list.children,function(li,i){ li.setAttribute('aria-selected',String(i===n)); });
      var li=list.children[n];
      if(li){ q.setAttribute('aria-activedescendant',li.id); li.scrollIntoView({block:'nearest'}); }
      else q.removeAttribute('aria-activedescendant');
    }
    function open(){
      if(!box) make();
      box.hidden=false; btn.setAttribute('aria-expanded','true');
      q.focus(); q.select(); load(); draw();
    }
    function close(back){   // back: focus goes back to the button, as after Escape
      if(!box||box.hidden) return;
      box.hidden=true; btn.setAttribute('aria-expanded','false');
      if(back) btn.focus({preventScroll:true});
    }
    // Where the button goes, so that the bar keeps its height: in the bar's right margin, beside the first
    // row, where the margin is wide enough (beside the page column). On a phone, the first of: the right
    // end of the bar's first line; the end of its last row; the right end of any other line; over the end
    // of a row of tabs that scrolls sideways, which then scrolls clear of it; just after the crumb. Only
    // where none has room does the bar grow a row for it. A game's page may set its own margins, so the
    // bar is measured, not assumed
    var inner=btn.parentNode, bar=btn.closest('.gametabs'), strip=inner.querySelector('.tab-list'), queued=0;
    function lines(){
      var out=[];
      var walk=document.createTreeWalker(inner,NodeFilter.SHOW_TEXT), t, r=document.createRange();
      while((t=walk.nextNode())){
        if(btn.contains(t)) continue;
        r.selectNodeContents(t);
        [].forEach.call(r.getClientRects(),function(x){
          if(!x.width||!x.height) return;
          var l=out.filter(function(l){ return Math.abs(l.top-x.top)<8; })[0];
          if(l){ l.right=Math.max(l.right,x.right); l.bottom=Math.max(l.bottom,x.bottom); }
          else out.push({top:x.top,bottom:x.bottom,right:x.right});
        });
      }
      return out.sort(function(a,b){ return a.top-b.top; });
    }
    function flow(cls,h){   // in the row, if the bar stays h tall
      btn.classList.add(cls); inner.classList.toggle('ss-mid',cls==='ss-mid');
      if(bar.offsetHeight<=h) return true;
      btn.classList.remove(cls); inner.classList.remove('ss-mid'); return false;
    }
    function place(){
      queued=0; btn.classList.remove('ss-gutter','ss-on','ss-row','ss-mid','ss-strip'); inner.classList.remove('ss-mid'); btn.style.top=btn.style.right='';
      if(strip) strip.style.paddingRight='';
      var pad=parseFloat(getComputedStyle(inner).paddingRight), w=btn.offsetWidth, h=bar.offsetHeight;
      var box0=inner.getBoundingClientRect(), right=box0.right-pad, ls=lines();
      if(!ls.length) ls=[{top:box0.top+12,bottom:box0.top+32,right:box0.left}];
      function at(l,r,cls){ btn.style.top=Math.round((l.top+l.bottom-btn.offsetHeight)/2-box0.top)+'px'; btn.style.right=Math.round(r)+'px'; btn.classList.add(cls); }
      if(pad>=w+12) return at(ls[0],(pad-w)/2,'ss-gutter');
      var over=Math.max(0,Math.min(parseFloat(getComputedStyle(btn).getPropertyValue('--ss-over'))||0,pad-6));
      var room=function(l){ return right-l.right>=w-over+8; };
      if(room(ls[0])) return at(ls[0],pad-over,'ss-on');
      if(flow('ss-row',h)) return;
      for(var i=1;i<ls.length;i++) if(room(ls[i])) return at(ls[i],pad-over,'ss-on');
      if(strip&&strip.scrollWidth>strip.clientWidth){
        var sr=strip.getBoundingClientRect(), sl=ls.filter(function(l){ return l.top>=sr.top-2&&l.top<sr.bottom; })[0];
        if(sl){ at(sl,pad-over,'ss-strip'); strip.style.paddingRight=btn.offsetWidth+'px'; return; }
      }
      if(flow('ss-mid',h)) return;
      btn.classList.add('ss-row');
    }
    var later=function(){ if(bar&&!queued) queued=requestAnimationFrame(place); };   // the home page's bar has a place for it
    if(bar) place();
    if(document.fonts&&document.fonts.ready) document.fonts.ready.then(later);
    window.addEventListener('resize',later);
    if(bar&&window.ResizeObserver){ var ro=new ResizeObserver(later); [].forEach.call(inner.children,function(el){ if(el!==btn) ro.observe(el); }); }
    btn.setAttribute('aria-expanded','false');
    btn.addEventListener('click',function(){ box&&!box.hidden?close(true):open(); });
    window.addEventListener('pageshow',function(e){ if(e.persisted) close(); });   // Back to a page the box was open on
    btn.addEventListener('pointerenter',function(){ if(!box) make(); load(); },{once:true});   // the list is there before the click
    // on window, after the page's own listeners: a game's screen that took the key (its default
    // prevented) keeps it, and so does anything focused but a link or a button
    window.addEventListener('keydown',function(e){
      if(e.key!=='/'||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||(box&&!box.hidden)) return;
      var t=e.target;
      if(t&&t!==document.body&&t!==document.documentElement&&!/^(A|BUTTON|SUMMARY)$/.test(t.tagName)) return;
      e.preventDefault(); open();
    });
  })();
  // About page: a # beside each section heading, shown on hover, links straight to that section
  document.querySelectorAll('.about h2[id]').forEach(function(h){
    var a=document.createElement('a'); a.className='hash'; a.href='#'+h.id; a.textContent='#';
    a.setAttribute('aria-label','Link to this section'); h.appendChild(a);
  });
  // Every tab but Source: the sections in the margin, listed by build.py. Mark the one being read and keep
  // it in view; below 1200px the list is a drawer, opened from a Contents button. A section or heading the
  // page's own script writes (a levels page drawn from the game's bytes) joins the list when it appears.
  var pn=document.querySelector('.pagenav');
  if(!pn) (function(){   // the Source tab: its index sticks beneath the tab bar, however many rows of tabs the game has
    var tabs=document.querySelector('.gametabs');
    function measure(){ if(tabs) document.documentElement.style.setProperty('--tabs-h',tabs.offsetHeight+'px'); }
    measure(); addEventListener('resize',measure);
  })();
  if(pn) (function(){
    var root=document.documentElement, tabs=document.querySelector('.gametabs'), list=pn.querySelector('ol');
    var cur=-2, busy=false, links=[], secs=[];
    var btn=document.createElement('button'), scrim=document.createElement('div');
    btn.type='button'; btn.className='pagenav-btn'; btn.setAttribute('aria-controls','pagenav'); btn.setAttribute('aria-expanded','false');
    btn.innerHTML='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h8"/></svg>Contents <span class="n"></span>';
    scrim.className='pagenav-scrim';
    document.body.appendChild(scrim); document.body.appendChild(btn);
    function open(on){
      root.classList.toggle('pagenav-open',on); btn.setAttribute('aria-expanded',String(on));
      if(on){ keep(true); var a=links[cur]||links[0]; if(a) a.focus({preventScroll:true}); }
    }
    btn.addEventListener('click',function(){ open(true); });
    scrim.addEventListener('click',function(){ open(false); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&root.classList.contains('pagenav-open')){ open(false); btn.focus(); } });
    pn.addEventListener('click',function(e){
      var a=e.target.closest('a'); if(!a) return;
      var id=decodeURIComponent(a.hash.slice(1)), el=id&&document.getElementById(id);
      var how=matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
      e.preventDefault(); open(false);
      if(el){ el.scrollIntoView({behavior:how,block:'start'}); history.replaceState(null,'','#'+id); }
      else{ scrollTo({top:0,behavior:how}); history.replaceState(null,'',location.pathname+location.search); }
    });
    function keep(force){   // scroll the list, not the page, to bring the marked section into view
      var a=links[cur]; if(!a||(!force&&pn.matches(':hover'))) return;
      var pr=pn.getBoundingClientRect(), ar=a.getBoundingClientRect();
      if(force||ar.top<pr.top+48||ar.bottom>pr.bottom-48) pn.scrollTop+=ar.top-pr.top-pr.height/3;
    }
    function spy(){
      busy=false; reading();
      var line=(tabs?tabs.offsetHeight:0)+Math.min(200,innerHeight*.28), i=-1, k;
      for(k=0;k<secs.length;k++) if(secs[k]&&secs[k].getBoundingClientRect().top<=line) i=k;
      if(innerHeight+scrollY>=document.documentElement.scrollHeight-2)   // at the foot: the last section in sight
        for(k=secs.length-1;k>i;k--) if(secs[k]&&secs[k].getBoundingClientRect().top<innerHeight*.8){ i=k; break; }
      if(i===cur) return;
      cur=i;
      links.forEach(function(a,k){ a.classList.toggle('on',k===i); if(k===i) a.setAttribute('aria-current','location'); else a.removeAttribute('aria-current'); });
      btn.querySelector('.n').textContent=i<0?'':(i<9?'0':'')+(i+1)+'/'+links.length;
      keep(false);
    }
    function measure(){ if(tabs) root.style.setProperty('--tabs-h',tabs.offsetHeight+'px'); }
    // On a phone the button lies over the text, so it steps aside while the reader scrolls down and
    // comes back as they scroll up, or reach the top or the foot (#1393; site.css has the width)
    var was=scrollY;
    function reading(){
      var y=Math.max(0,scrollY), foot=innerHeight+y>=document.documentElement.scrollHeight-2;
      if(y<innerHeight*.5||foot) root.classList.remove('pagenav-reading');
      else if(Math.abs(y-was)<6) return;                 // a finger's tremble is no change of direction
      else root.classList.toggle('pagenav-reading',y>was&&document.activeElement!==btn);
      was=y;
    }
    // A game's screen, which its page marks data-nav-clear (PlayControls marks a Play tab's), is never
    // under the Contents button: the button steps aside while a screen is in the corner of the window it
    // sits in (#1063)
    var aside=new Map(), io=null;
    function corner(){
      if(io) io.disconnect();
      if(!window.IntersectionObserver) return;
      var r=btn.getBoundingClientRect(), w=r.width?r.right+8:200, h=r.height?innerHeight-r.top+8:70;
      io=new IntersectionObserver(function(es){
        es.forEach(function(e){ aside.set(e.target,e.isIntersecting); });
        var on=false; aside.forEach(function(v){ on=on||v; });
        root.classList.toggle('pagenav-aside',on);
      },{rootMargin:-Math.max(0,innerHeight-h)+'px '+-Math.max(0,innerWidth-w)+'px 0px 0px'});
      aside.forEach(function(v,el){ io.observe(el); });
    }
    function clearOf(){
      [].forEach.call(document.querySelectorAll('[data-nav-clear]'),function(el){ if(!aside.has(el)){ aside.set(el,false); if(io) io.observe(el); } });
    }
    function collect(){
      links=[].slice.call(list.querySelectorAll('a'));
      secs=links.map(function(a){ return document.getElementById(decodeURIComponent(a.hash.slice(1))); });
      btn.hidden=!links.length; cur=-2;
    }
    // The page's outline read the way build.py reads it: each top-level section, by its first h2 or
    // its label, and every other h2 as an entry of its own. Nothing inside a block hidden with the page
    // editor (data-cut) is listed, as build.py lists none of it.
    function bare(el){ var c=el.cloneNode(true); [].forEach.call(c.querySelectorAll('.tag, .badge'),function(x){ x.remove(); }); return c.textContent.replace(/\s+/g,' ').trim(); }
    function slug(s){ return s.toLowerCase().replace(/&/g,' and ').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40).replace(/-+$/,''); }
    function outline(){
      var out=[], top=new Map();
      [].forEach.call(document.querySelectorAll('section, h2'),function(el){
        if(pn.contains(el)||el.closest('[data-cut]')) return;
        var s=el.tagName==='SECTION'?el:el.closest('section');
        while(s&&s.parentElement&&s.parentElement.closest('section')) s=s.parentElement.closest('section');
        if(el.tagName==='SECTION'){ if(s===el){ var e={el:el,h2:null}; out.push(e); top.set(el,e); } return; }
        var t=s&&top.get(s);
        if(t&&!t.h2) t.h2=el; else out.push({el:el,h2:el});
      });
      return out;
    }
    function entry(e){
      var fig=e.el.tagName==='SECTION'&&e.el.querySelector('.fig'), num='', label='', tag='';
      if(fig&&(!e.h2||fig.compareDocumentPosition(e.h2)&Node.DOCUMENT_POSITION_FOLLOWING)){
        var f=bare(fig), m=/^(\d+)\s*[·:.–—-]\s*(.*)$/.exec(f); num=m?m[1]:''; label=m?m[2]:f;
      }
      var head=(e.h2?bare(e.h2):'')||label, p=/^(bug|secret|music|sound)\s*(?::\s*|$)/i.exec(head);
      if(p){ tag=p[1].toLowerCase(); head=head.slice(p[0].length); head=head.charAt(0).toUpperCase()+head.slice(1); }
      return {num:num,label:label,head:head,tag:tag};
    }
    function grow(){   // add what the page wrote after the build, in page order
      var have={}, prev=null, added=0;
      links.forEach(function(a){ have[decodeURIComponent(a.hash.slice(1))]=a.parentNode; });
      outline().forEach(function(e){
        if(e.el.id&&have[e.el.id]){ prev=have[e.el.id]; return; }
        var d=entry(e); if(!d.head&&!d.tag) return;
        if(!e.el.id){ var base=slug(d.label||d.head)||'section', id=base, n=2; while(document.getElementById(id)) id=base+'-'+n++; e.el.id=id; }
        var li=document.createElement('li'), a=document.createElement('a'), num=document.createElement('span'), h=document.createElement('span');
        a.href='#'+e.el.id; num.className='n'; num.textContent=d.num; h.className='h';
        if(d.tag){ var k=document.createElement('span'); k.className='k '+d.tag; k.textContent=d.tag.charAt(0).toUpperCase()+d.tag.slice(1); h.appendChild(k); h.appendChild(document.createTextNode(' ')); }
        h.appendChild(document.createTextNode(d.head)); a.appendChild(num); a.appendChild(h); li.appendChild(a);
        list.insertBefore(li,prev?prev.nextSibling:list.firstChild); prev=have[e.el.id]=li; added++;
        if(location.hash==='#'+e.el.id&&scrollY<50) e.el.scrollIntoView();   // a link to it arrived before it did
      });
      if(added){ collect(); spy(); }
    }
    // A section off the screen is neither laid out nor painted (section.cv in site.css), so a long page
    // scrolls at the cost of what is in sight, whatever the rest of it draws. Off the screen it stands at
    // the height it had, taken here once the page, its pictures and its fonts have loaded and its own
    // script has stopped writing to it, and again when the width or the list of sections changes, so the
    // scroll bar, a jump to a section and the list above keep their places. Only where a browser can let
    // a section's shadows and tooltips reach past its edge (overflow-clip-margin), and not in the page
    // editor, which measures and moves blocks.
    // A section on the screen is switched only once it has left the screen, measured again then. Given
    // the class while on the screen, it holds nothing a click can reach until the browser next draws:
    // a click in that frame lands on the section itself, and a browser check's click is retried with the
    // page scrolled another way, which can leave a widget that runs only on the screen off it.
    var cvT=0, wide=0, cvLater=null;
    function inner(s){
      var c=getComputedStyle(s);
      return Math.max(0,s.getBoundingClientRect().height-['paddingTop','paddingBottom','borderTopWidth','borderBottomWidth'].reduce(function(n,k){ return n+parseFloat(c[k]); },0));
    }
    function onScreen(s){ var r=s.getBoundingClientRect(); return r.bottom>0&&r.top<innerHeight; }
    function skip(s,h){ s.style.setProperty('--cv-h',h+'px'); s.classList.add('cv'); }
    function cv(on){
      if(cvLater){ cvLater.disconnect(); cvLater=null; }
      if(!on){ [].forEach.call(document.querySelectorAll('section.cv'),function(s){ s.classList.remove('cv'); }); return; }
      var ss=outline().filter(function(e){ return e.el.tagName==='SECTION'; }).map(function(e){ return e.el; });
      var hs=ss.map(inner), seen=ss.map(onScreen);   // all measured before any is skipped
      var later=ss.filter(function(s,i){ if(seen[i]) return true; skip(s,hs[i]); return false; });
      if(later.length){
        var io=cvLater=new IntersectionObserver(function(es){
          es.forEach(function(e){ var s=e.target; if(e.isIntersecting||onScreen(s)) return; io.unobserve(s); skip(s,inner(s)); });
        });
        later.forEach(function(s){ io.observe(s); });
      }
      wide=innerWidth;
    }
    function again(){   // whole for a frame, so the browser forgets the heights it kept, then measured afresh
      clearTimeout(cvT);
      cvT=setTimeout(function(){ cv(false); requestAnimationFrame(function(){ requestAnimationFrame(function(){ cv(true); }); }); },300);
    }
    var H2=document.getElementsByTagName('h2'), SEC=document.getElementsByTagName('section'), count=-1, soon=0;
    function watch(){ soon=0; clearOf(); var n=H2.length+SEC.length; if(n!==count){ count=n; grow(); if(wide) again(); } }
    new MutationObserver(function(){ if(!soon) soon=setTimeout(watch,200); }).observe(document.body,{childList:true,subtree:true});
    addEventListener('scroll',function(){ if(!busy){ busy=true; requestAnimationFrame(spy); } },{passive:true});
    addEventListener('resize',function(){ measure(); cur=-2; spy(); corner(); if(wide&&innerWidth!==wide) again(); });
    collect(); watch(); measure(); spy(); corner();
    if(window.CSS&&CSS.supports('content-visibility','auto')&&CSS.supports('overflow-clip-margin','1px')){
      var quiet=0, give=0, still=new MutationObserver(function(){ clearTimeout(quiet); quiet=setTimeout(begin,400); });
      var begin=function(){ still.disconnect(); clearTimeout(quiet); clearTimeout(give); if(!wide&&!document.getElementById('ge-meta')) cv(true); };
      var start=function(){ (document.fonts?document.fonts.ready:Promise.resolve()).then(function(){
        still.observe(document.querySelector('main')||document.body,{childList:true,attributes:true,characterData:true,subtree:true});
        quiet=setTimeout(begin,400); give=setTimeout(begin,2000);   // a page that never stops writing starts anyway
      }); };
      if(document.readyState==='complete') start(); else addEventListener('load',start);
    }
  })();
  // A picture wider or taller than the box it scrolls in: a level's map. A phone or a Mac shows no
  // scroll bar until the reader scrolls, so the box gets a shade and an arrow button at each edge with
  // more to see; a click on the arrow moves the picture most of a box. Every box that scrolls up and
  // down and holds a picture gets them, on any page; one that scrolls only sideways gets them on a
  // Levels tab (levels.html), or with the class hscroll. A box that holds a table, or carries
  // data-own-scroll (a slider or a drag of its own moves it), gets none. Boxes a page makes later, and
  // boxes a narrow window makes scroll, are found too.
  (function(){
    var smooth=still?'auto':'smooth', levels=/\/levels(\.html)?$/.test(location.pathname), main=document.querySelector('main')||document.body;
    var sides={ l:['Scroll left','m15 5-7 7 7 7',-1,0], r:['Scroll right','m9 5 7 7-7 7',1,0],
      u:['Scroll up','m5 15 7-7 7 7',0,-1], d:['Scroll down','m5 9 7 7 7-7',0,1] };
    function arrow(side){
      var b=document.createElement('button'); b.type='button'; b.className='hs-btn hs-'+side; b.dataset.ownLook='';
      b.setAttribute('aria-label',sides[side][0]); b.tabIndex=-1;   /* the box itself takes the arrow keys */
      b.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="'+sides[side][1]+'" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      return b;
    }
    function sideways(el){ return /auto|scroll/.test(getComputedStyle(el).overflowX); }
    function upright(el){ return /auto|scroll/.test(getComputedStyle(el).overflowY); }
    // a sliver below the edge (a scroll bar's own height, a border) is not worth an arrow
    function tall(el){ return el.scrollHeight-el.clientHeight>el.clientHeight*0.05+2&&upright(el); }
    function wire(box){
      if(box.hasAttribute('data-hs')) return; box.setAttribute('data-hs','');
      var wrap=document.createElement('div'), sx=box.scrollLeft, sy=box.scrollTop; wrap.className='hs-wrap';
      box.parentNode.insertBefore(wrap,box); wrap.appendChild(box);
      box.scrollLeft=sx; box.scrollTop=sy;   /* a box moved in the page forgets where it was scrolled to */
      var fades={};
      Object.keys(sides).forEach(function(s){
        var f=document.createElement('div'); f.className='hs-fade hs-'+s; f.setAttribute('aria-hidden','true');
        var b=arrow(s); wrap.insertBefore(f,box); wrap.insertBefore(b,box); fades[s]=f;   /* the box stays last, for a rule on what follows a plate */
        b.addEventListener('click',function(){ box.scrollBy({left:sides[s][2]*Math.max(80,box.clientWidth*0.8),top:sides[s][3]*Math.max(80,box.clientHeight*0.8),behavior:smooth}); });
      });
      var own=box.hasAttribute('tabindex'), busy=false;
      function mark(){
        busy=false;
        var max=sideways(box)?box.scrollWidth-box.clientWidth:0, x=box.scrollLeft, r=getComputedStyle(box).borderRadius,
          maxY=tall(box)?box.scrollHeight-box.clientHeight:0, y=box.scrollTop;
        wrap.classList.toggle('more-l',max>2&&x>2);
        wrap.classList.toggle('more-r',max>2&&x<max-2);
        wrap.classList.toggle('more-u',maxY>2&&y>2);
        wrap.classList.toggle('more-d',maxY>2&&y<maxY-2);
        if(!own){ if(max>2||maxY>2) box.tabIndex=0; else box.removeAttribute('tabindex'); }   /* the arrow keys move it */
        wrap.style.setProperty('--hs-top',box.offsetTop+'px');
        wrap.style.setProperty('--hs-h',box.offsetHeight+'px');
        for(var k in fades) fades[k].style.borderRadius=r;
      }
      box.addEventListener('scroll',function(){ if(!busy){ busy=true; requestAnimationFrame(mark); } },{passive:true});
      if(window.ResizeObserver){
        var ro=new ResizeObserver(mark), watch=function(){ ro.observe(box); [].forEach.call(box.children,function(c){ ro.observe(c); }); };
        watch(); new MutationObserver(function(){ watch(); mark(); }).observe(box,{childList:true});   /* a picture drawn afresh */
      }
      addEventListener('resize',mark); mark();
    }
    function found(pic){   // the nearest box that scrolls around a picture, if it may have arrows
      for(var p=pic.parentElement;p&&p!==main;p=p.parentElement){
        if(p.hasAttribute('data-hs')||p.classList.contains('hs-wrap')) return null;
        if(levels&&sideways(p)||tall(p)) return p.closest('[data-own-scroll],table')||p.querySelector('table')?null:p;
        if(late&&upright(p)) late.observe(pic);   /* it may yet grow past its box */
      }
      return null;
    }
    // A box is wired as soon as it is found, before a page glides it to a starting place, since a box
    // moved in the page forgets a glide it was making; one found while it moves waits until it stops.
    var late=window.ResizeObserver&&new ResizeObserver(function(es){ es.forEach(function(e){ seen.delete(e.target); }); again(); });
    var seen=new WeakSet(), soon=0, moved=new WeakMap();
    var again=function(){ if(!soon) soon=setTimeout(function(){ soon=0; scan(); },250); };
    document.addEventListener('scroll',function(e){ if(e.target!==document) moved.set(e.target,Date.now()); },{capture:true,passive:true});
    function scan(){
      [].forEach.call(document.querySelectorAll('.hscroll:not([data-hs])'),wire);
      [].forEach.call(main.querySelectorAll('canvas,img,svg:not(svg svg):not(button svg)'),function(pic){
        if(seen.has(pic)) return;
        var b=found(pic); if(!b){ seen.add(pic); return; }
        if(Date.now()-(moved.get(b)||0)<400){ again(); return; }
        seen.add(pic); wire(b);
      });
    }
    scan();
    new MutationObserver(again).observe(document.body,{childList:true,subtree:true});
    addEventListener('resize',function(){ seen=new WeakSet(); again(); });   /* a box that scrolls only on a narrow screen */
  })();
  var linked=function(){ document.documentElement.classList.add('ge-linked'); };   /* site.css: from here a chip that is no link is light */
  if(document.body.dataset.nolink||document.querySelector('.gametabs[data-nolink]')){ linked(); return; }   /* a game with no listing has no Source page */
  document.querySelectorAll('code').forEach(function(c){
    if(c.closest('a')||c.closest('pre')||c.children.length||c.hasAttribute('data-nolink')) return;   /* data-nolink: a value, not an address */
    var t=c.textContent, m=/^\$([0-9A-Fa-f]{4,5})$/.exec(t.trim());
    if(!m) return;
    var d=c.closest('[data-part]'), page=d?(d.dataset.part?'source-'+d.dataset.part+'.html':''):'source.html';
    if(m[1].length>4&&!(d&&d.dataset.part)) return;   /* five digits: a story's address, in its part's element */
    if(!page) return;
    var a=document.createElement('a'); a.href=page+'#'+m[1].toUpperCase(); a.textContent=t;
    a.dataset.auto='';   /* not in the source: the page editor leaves it out of what it saves */
    c.textContent=''; c.appendChild(a);
  });
  linked();
})();
