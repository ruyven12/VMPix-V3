'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const music=fs.readFileSync(path.join(__dirname,'../modules/music.js'),'utf8');
function load(ctx, name, source = music) {
  source = source.replace(/\r\n/g, "\n");
  const start = source.search(new RegExp('^function ' + name + '\\(', 'm'));
  assert(start >= 0, name);
  const body = source.indexOf('{\n', start); assert(body >= 0, name + ' body');
  let depth = 0, quote = '', line = false, block = false, end = body;
  for (; end < source.length; end++) {
    const char = source[end], next = source[end + 1];
    if (line) { if (char === '\n') line = false; continue; }
    if (block) { if (char === '*' && next === '/') { block = false; end++; } continue; }
    if (quote) { if (char === '\\') { end++; continue; } if (char === quote) quote = ''; continue; }
    if (char === '/' && next === '/') { line = true; end++; continue; }
    if (char === '/' && next === '*') { block = true; end++; continue; }
    if (char === '"' || char === "'" || char === '\x60') { quote = char; continue; }
    if (char === '{') depth++;
    if (char === '}' && --depth === 0) { end++; break; }
  }
  vm.runInContext(source.slice(start, end), ctx);
}
function dom() {
  const document = { visibilityState: 'visible', activeElement: null };
  const camel = text => text.replace(/-([a-z])/g, (_, char) => char.toUpperCase());
  const match = (node, selector) => selector.split(',').some(value => {
    const text = value.trim();
    if (text.startsWith('[')) return node.hasAttribute(text.slice(1, -1).split('=')[0]);
    if (text.startsWith('.')) return text.slice(1).split('.').every(name => node.classList.contains(name));
    return node.tag === text;
  });
  function node(tag) {
    const n = { tag, className: '', style: {}, children: [], parentElement: null, attributes: {}, dataset: {}, events: {}, hidden: false, inert: false,
      isConnected: true, scrollTop: 123, scrollLeft: 7, clientWidth: 300, offsetWidth: 56, offsetLeft: 0, textContent: '',
      append(...items) { items.forEach(item => { item.remove?.(); item.parentElement = this; this.children.push(item); }); },
      prepend(...items) { items.forEach(item => { item.parentElement = this; }); this.children.unshift(...items); },
      replaceChildren(...items) { this.children.forEach(item => { item.parentElement = null; }); this.children = []; this.append(...items); },
      remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(item => item !== this); this.parentElement = null; },
      setAttribute(key, value) { this.attributes[key] = String(value); if (key.startsWith('data-')) this.dataset[camel(key.slice(5))] = String(value); },
      getAttribute(key) { return key.startsWith('data-') ? this.dataset[camel(key.slice(5))] ?? null : this.attributes[key] ?? null; },
      hasAttribute(key) { return key.startsWith('data-') ? camel(key.slice(5)) in this.dataset : key in this.attributes; },
      removeAttribute(key) { delete this.attributes[key]; if (key === 'src') this.srcRemoved = true; if (key.startsWith('data-')) delete this.dataset[camel(key.slice(5))]; },
      contains(target) { return target === this || this.children.some(child => child.contains?.(target)); },
      closest(selector) { for (let current = this; current; current = current.parentElement) if (match(current, selector)) return current; return null; },
      querySelectorAll(selector) { const found = []; const visit = current => { current.children.forEach(child => { if (match(child, selector)) found.push(child); visit(child); }); }; visit(this); return found; },
      querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },
      addEventListener(name, handler, options) { this.events[name] = handler; options?.signal?.addEventListener('abort', () => { if (this.events[name] === handler) delete this.events[name]; }); },
      removeEventListener(name, handler) { if (this.events[name] === handler) delete this.events[name]; },
      focus() { document.activeElement = this; }, scrollTo(value) { if ('top' in value) this.scrollTop = value.top; if ('left' in value) this.scrollLeft = value.left; },
      cloneNode() { const copy = node(this.tag); Object.assign(copy, { complete: this.complete, naturalWidth: this.naturalWidth, src: this.src }); return copy; },
      setPointerCapture() {}
    };
    n.classList = { contains: value => n.className.split(/\s+/).includes(value), add(value) { this.toggle(value, true); }, remove(value) { this.toggle(value, false); },
      toggle(value, enabled) { const list = new Set(n.className.split(/\s+/).filter(Boolean)); if (enabled) list.add(value); else list.delete(value); n.className = [...list].join(' '); } };
    Object.defineProperty(n, 'firstChild', { get: () => n.children[0] || null });
    return n;
  }
  document.createElement = node; document.createElementNS = (_namespace, tag) => node(tag); document.body = node('body'); document.activeElement = document.body;
  return { document, node };
}

function identityFixture(rows) {
  const ctx=vm.createContext({ musicShowsSetsDataState:'live',getMusicShowsIndexRows:()=>rows,
    normalizeSetCode:value=>String(value||'').trim().toLowerCase(),
    getSetCodeFromDateValue:value=>value==='2024-01-01'?'010124':value==='2023-12-22'?'122223':'',
    getMusicShowAlbumBandId:album=>album.band_id, getBandRouteUrl:id=>'/music/bands/'+id });
  ['getMusicShowIdValue','getMusicShowRouteCode','getMusicShowRecordedDateKey','getMusicShowRouteUrl','resolveMusicShowRoute','findCanonicalMusicShowById',
    'getSetRouteUrl','getMusicShowAlbumDateFolder','getMusicShowAlbumSetRoute'].forEach(name=>load(ctx,name));return ctx;
}

test('recorded-date collisions require their exact Show selector and never select the first Show',()=>{
  const a={show_id:'232',date:'2024-01-01'},b={show_id:'177',date:'2024-01-01'},legacy={show_id:'122223',date:'2023-12-22'};
  const c=identityFixture([a,b,legacy]);
  assert.equal(c.findCanonicalMusicShowById('232'),a);assert.equal(c.findCanonicalMusicShowById('177'),b);
  assert.equal(c.resolveMusicShowRoute('010124').show,null);assert.equal(c.resolveMusicShowRoute('122223').show,legacy);
  assert.equal(c.getMusicShowRouteUrl(a),'/music/shows/010124?show=232');assert.equal(c.resolveMusicShowRoute('010124','232').show,a);
  const single=identityFixture([a]);assert.equal(single.resolveMusicShowRoute('010124').show,a);
  c.musicShowsSetsDataState='error';assert.equal(c.findCanonicalMusicShowById('232'),null);
});

test('canonical Show links use recorded dates while the approved Band Set/date-folder route stays unchanged',()=>{
  const show={show_id:'concert-fixture',date:'2024-01-01'},c=identityFixture([show]);
  assert.equal(c.getMusicShowRouteUrl(show),'/music/shows/010124');assert.equal(c.getMusicShowRouteUrl({showId:'concert-fixture'}),'/music/shows/010124');
  assert.equal(c.getMusicShowRouteCode(show),'010124');
  assert.equal(c.getMusicShowAlbumDateFolder(show,{}),'010124');
  assert.equal(c.getMusicShowAlbumSetRoute(show,{band_id:'brume-live'}),'/music/bands/brume-live/010124');
});

function panelFixture() {
  const d=dom(),bills=[];
  const ctx=vm.createContext({...d,
    getMusicShowIdValue:show=>show.show_id,getSynchronicityTimelineDate:show=>show.date||null,
    getMusicShowDateLabel:show=>show.date,getMusicShowVenueName:show=>show.venue,getMusicShowDetailLocation:show=>show.location,
    findMusicVenueById:()=>null,getMusicVenueLocationText:venue=>venue.location,
    getMusicShowDetailBandCount:show=>show.bandCount??null,getMusicShowDetailPhotoCount:show=>show.photoCount??null,
    formatMusicShowDetailStatValue:value=>value===null?'Pending':String(value),
    createShowDetailStat(label,value){const node=d.node('div');node.className='show-detail-stat';node.textContent=label+':'+value;return node;},
    createSynchronicityBill(show,current,options){const bill={element:d.node('section'),disposed:false,sync(){},dispose(){this.disposed=true;},options,current};bills.push(bill);return bill;}});
  load(ctx,'createSynchronicityShowPanel');return {...d,ctx,bills};
}

test('the shared approved panel preserves artwork/title/date/venue/Show ID and truthful canonical counts without self-links or content Back',()=>{
  const f=panelFixture(),image=f.node('img');image.src='decoded-same-show';
  const show={show_id:'232',capturedName:'Concert',date:'January 1st, 2024',venue:'Archive Stage',location:'Portland, ME',bandCount:0,photoCount:0};
  let current=true;const panel=f.ctx.createSynchronicityShowPanel(show,{canonical:true,isCurrent:()=>current,image,kind:'photo'});
  assert.equal(panel.element.className,'synchronicity-show');assert.equal(panel.title.id,'show-detail-title');
  assert.equal(panel.element.querySelector('.synchronicity-show-date').textContent,'January 1st, 2024');
  assert.equal(panel.element.querySelector('.synchronicity-show-venue').textContent,'Archive Stage * Portland, ME');
  assert.equal(panel.element.querySelector('.synchronicity-show-number').textContent,'Show #232');
  assert.deepEqual(panel.element.querySelectorAll('.show-detail-stat').map(node=>node.textContent),['Bands:0','Photos:0']);
  assert.equal(panel.element.querySelectorAll('button').length,0);assert.equal(f.bills[0].options.canonical,true);
  const painted=panel.element.querySelector('.synchronicity-show-artwork').firstChild;
  current=false;panel.showImage(f.node('img'),'poster');assert.equal(panel.element.querySelector('.synchronicity-show-artwork').firstChild,painted);
});

test('older local selected snapshots use the same panel with only the origin return action, not a self View Show Details destination',()=>{
  const f=panelFixture();let returns=0;
  const panel=f.ctx.createSynchronicityShowPanel({show_id:'232',capturedName:'Concert',location:'Location Pending'}, {isCurrent:()=>true,onReturn:()=>returns++});
  assert.equal(panel.title.id,'synchronicity-selected-title');assert.equal(panel.element.querySelectorAll('button').length,1);
  panel.element.querySelector('button').events.click();assert.equal(returns,1);
  assert.equal(panel.element.querySelector('.synchronicity-show-stats'),null);
  assert.equal(panel.element.querySelector('.synchronicity-show-date').textContent,'Date unavailable');
});

test('canonical Show data requests do not mount or scan the floating archive and late requests cannot render a departed route',async()=>{
  let route={name:'show-detail',showId:'232'},resolve;const renders=[],states=[];
  const ctx=vm.createContext({v3RouteContext:{entry:'e1',snapshot:null},normalizeSetCode:String,
    resolveMusicShowRoute:()=>({show:null}),canonicalizeMusicShowRoute(){},musicShowsSetsLoaded:false,musicShowsSetsDataState:'idle',fetch(){},
    renderMusicShowDetail:show=>renders.push(show),renderMusicShowDetailState:(...args)=>states.push(args),
    setBandsIndexVisible(){},setPeopleIndexVisible(){},setMusicVenueIndexVisible(){},setMusicActivityPanelVisible(){},setMusicShowDetailVisible(){},setCurrentView(){},
    requestMusicShowsSetsData:()=>new Promise(done=>{resolve=done;}),getRouteFromUrl:()=>route,
    document:{querySelector:()=>({scrollTo(){}})},prepareSynchronicityMemories(){throw Error('Full archive scan');},renderMusicShowsArchive(){throw Error('Archive mount');}});
  load(ctx,'showMusicShowDetail');ctx.showMusicShowDetail('232');assert.deepEqual(Array.from(states[0]),['loading','232']);
  route={name:'person-detail'};ctx.v3RouteContext={entry:'e2'};resolve();await Promise.resolve();assert.equal(states.length,1);assert.equal(renders.length,0);
});

test('canonical owner preserves decoded same-show artwork while its poster loads, rejects stale decode and disposes owned work',async()=>{
  const f=panelFixture(),host=f.node('article'),events={},frames=new Map(),images=[];let sequence=0;
  f.document.documentElement=f.node('html');f.document.hidden=false;f.document.addEventListener=(type,fn)=>{events[type]=fn;};f.document.removeEventListener=type=>delete events[type];
  const hint=f.node('img');hint.src='decoded';hint.complete=true;hint.naturalWidth=800;
  function Image(){const node=f.node('img');node.naturalWidth=800;node.naturalHeight=1200;node.decode=()=>Promise.resolve();images.push(node);return node;}
  Object.assign(f.ctx,{showDetail:host,canonicalMusicShowSession:null,musicShowSelectionPreview:{id:'232',image:hint,at:10},
    v3RouteContext:{entry:'entry1'},performance:{now:()=>20},getRouteFromUrl:()=>({name:'show-detail'}),getComputedStyle:()=>({visibility:'visible'}),Image,
    MutationObserver:class{observe(){}disconnect(){this.disconnected=true;}},requestAnimationFrame:fn=>{frames.set(++sequence,fn);return sequence;},cancelAnimationFrame:id=>frames.delete(id),
    setTimeout:()=>1,clearTimeout(){},isMusicShowPosterImageSrc:()=>true,SET_GALLERY_NO_POSTER_IMAGE_SRC:'none'});
  ['clearCanonicalMusicShowDetail','renderMusicShowDetail'].forEach(name=>load(f.ctx,name));
  const show={show_id:'232',capturedName:'Concert',capturedPoster:'poster',location:''};
  f.ctx.renderMusicShowDetail(show);const original=host.querySelector('.synchronicity-show-artwork').firstChild;assert.equal(original.src,'decoded');
  const pending=images[0],onload=pending.onload;f.ctx.v3RouteContext={entry:'entry2'};await onload();
  assert.equal(host.querySelector('.synchronicity-show-artwork').firstChild,original);
  const owner=f.ctx.canonicalMusicShowSession;f.ctx.clearCanonicalMusicShowDetail();
  assert.equal(owner.view.bill.disposed,true);assert.equal(owner.observer.disconnected,true);assert.equal(pending.onload,null);assert.equal(pending.srcRemoved,true);assert.equal(frames.size,0);assert.equal(events.visibilitychange,undefined);
});

test('canonical loading/error/empty states contain no legacy Back or spinner and Retry remains scoped to Shows',()=>{
  const d=dom(),host=d.node('article');let retried='';const ctx=vm.createContext({...d,showDetail:host,clearCanonicalMusicShowDetail(){},requestMusicShowsSetsData(){},showMusicShowDetail:id=>{retried=id;}});
  load(ctx,'renderMusicShowDetailState');
  for(const state of ['loading','empty','error']){
    ctx.renderMusicShowDetailState(state,'232');assert.equal(host.querySelector('.show-detail-back'),null);assert.equal(host.querySelector('.v3-state-mark'),null);
    assert.equal(host.querySelector('section').dataset.musicShowsState,state);
    assert.equal(host.querySelectorAll('button').length,state==='error'?1:0);
  }
  host.querySelector('button').events.click();assert.equal(retried,'232');
});

test('canonical first-frame classification and route mounting reuse the approved host rather than legacy Nexus',()=>{
  const index=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),router=fs.readFileSync(path.join(__dirname,'../js/router.js'),'utf8');
  const start=index.indexOf('        if (routePath === "/music/shows"'),end=index.indexOf('        if (routePath === "/music/people"',start),script=index.slice(start,end);
  for(const [routePath,expected]of [['/music/shows','music-shows'],['/music/shows/232','show-detail'],['/music/shows/122223','show-detail']]){
    const d=dom(),root=d.node('div');root.classList.add('is-home-route');vm.runInNewContext(script,{routePath,document:{currentScript:{parentElement:root}}});
    assert.equal(root.dataset.shellRoute,expected);assert.equal(root.classList.contains('is-home-route'),false);
  }
  const branch=router.slice(router.indexOf('  if (route.name === "show-detail") {'),router.indexOf('  if (route.name === "music-bands") {',router.indexOf('  if (route.name === "show-detail") {')));
  assert.match(branch,/showMusicShowsViewport\(\{ detail: true \}\)/);assert.doesNotMatch(branch,/showMusicNexus/);
  const shell=fs.readFileSync(path.join(__dirname,'../js/shell.js'),'utf8');assert.match(shell,/"show-detail": synchronicityViewport/);
});


test('canonical breadcrumb identity uses exact ID even when an earlier Show has a colliding date alias',()=>{
  const collision={show_id:'other',title:'Wrong concert',date:'2024-01-01'},correct={show_id:'010124',title:'Exact concert',date:'2023-12-22'};
  const ctx=identityFixture([collision,correct]);ctx.routeNameToDrilldownBreadcrumb={'show-detail':'Show Detail'};
  load(ctx,'getRouteDrilldownBreadcrumbLabel',fs.readFileSync(path.join(__dirname,'../js/shell.js'),'utf8'));
  assert.equal(ctx.getRouteDrilldownBreadcrumbLabel({name:'show-detail',showId:'010124'}),'Exact concert');
});

test('canonical shared panel preserves verified Venue location enrichment without inventing or fetching it',()=>{
  const f=panelFixture();f.ctx.findMusicVenueById=id=>id==='venue-one'?{location:'Portland, ME'}:null;
  const panel=f.ctx.createSynchronicityShowPanel({show_id:'232',capturedName:'Concert',venue:'Archive Stage',venue_id:'venue-one',location:'Location Pending'}, {canonical:true,isCurrent:()=>true});
  assert.equal(panel.element.querySelector('.synchronicity-show-venue').textContent,'Archive Stage * Portland, ME');
});


test('canonical reconstructed-memory Set clicks retain the same trusted one-shot Data Conduit guards',()=>{
  let route={name:'show-detail',canonicalUrl:'/music/shows/232'},now=100;const target={name:'set-detail',canonicalUrl:'/music/bands/brume/010124'};
  const viewport={hidden:false,inert:false},source={isConnected:true,closest:()=>viewport,matches:()=>true,getBoundingClientRect:()=>({x:10,y:20,width:200,height:300})};
  const ctx=vm.createContext({getRouteFromUrl:url=>url?target:route,shellRenderedRoute:route,history:{state:{v3EntryId:'entry1'}},v3RouteContext:{entry:'entry1'},
    shellPassageGeneration:1,performance:{now:()=>now},shellDataConduitIntents:new WeakSet(),SHELL_DATA_CONDUIT_WINDOW_MS:5000,Object,String});
  const shell=fs.readFileSync(path.join(__dirname,'../js/shell.js'),'utf8');
  ['createShellDataConduitIntent','consumeShellDataConduitIntent'].forEach(name=>load(ctx,name,shell));
  const event={isTrusted:true,type:'click',currentTarget:source};
  const intent=ctx.createShellDataConduitIntent(event,source,target.canonicalUrl,'album1');assert(intent);
  assert.equal(ctx.consumeShellDataConduitIntent(intent,target,false),intent);assert.equal(ctx.consumeShellDataConduitIntent(intent,target,false),null);
  assert.equal(ctx.createShellDataConduitIntent({...event,isTrusted:false},source,target.canonicalUrl),null);
  const stale=ctx.createShellDataConduitIntent(event,source,target.canonicalUrl);ctx.v3RouteContext={entry:'other'};assert.equal(ctx.consumeShellDataConduitIntent(stale,target,false),null);
  route={name:'person-detail',canonicalUrl:'/music/people/1'};ctx.shellRenderedRoute=route;assert.equal(ctx.createShellDataConduitIntent(event,source,target.canonicalUrl),null);
});


test('timeline canonical departure snapshots preserve the pre-selection drawer/focus, not its temporary selected article',()=>{
  const ctx=vm.createContext({activeMusicShowsSearch:'Fixture',activeMusicShowsYearFilter:'2024',activeMusicShowsStateFilter:'ME',activeMusicShowsVenueFilter:'Archive Stage',
    document:{activeElement:{id:'temporary-title'}},synchronicityMemoriesSession:{selection:{id:'232',fromTimeline:true,bill:{element:{querySelector:()=>({dataset:{bandId:'brume'}})}}}},
    synchronicityArchiveDrawer:{canonicalOrigin:{focus:'synchronicity-timeline-232'},open:true,expanded:true,scrollTop:123},synchronicityTimeline:{expanded:new Set(['2024'])}});
  load(ctx,'captureMusicResumeState');const ui=ctx.captureMusicResumeState({name:'music-shows'});
  assert.equal(ui.selectedShow,'');assert.equal(ui.fromTimeline,false);assert.equal(ui.focus,'synchronicity-timeline-232');
  assert.equal(ui.drawerOpen,true);assert.equal(ui.drawerScroll,123);assert.equal(ui.query,'Fixture');
});


test('canonical Bill tolerates an unresolved/no-Set lineup card whose native factory correctly omits its action',()=>{
  const d=dom(),section=d.node('section'),title=d.node('h4'),band=d.node('a'),card=d.node('button'),count=d.node('span'),media=d.node('div');
  title.className='show-detail-bill-title';band.className='show-detail-bill-active-name';card.className='show-set-card';count.className='show-detail-bill-count';media.className='show-set-card-media';
  card.append(count,media);section.append(title,band,card);card.__showSetPreview={album:{},images:[]};
  let supplied;const ctx=vm.createContext({...d,SET_GALLERY_NO_POSTER_IMAGE_SRC:'none',getSynchronicityBillEntries:()=>[{name:'Documented band',id:'band1',album:null,route:''}],
    isMusicShowPosterImageSrc:()=>false,createShowDetailBandsOnBill:(_show,options)=>{supplied=options;return section;},
    getMusicShowIdValue:()=> '232',getMusicShowRouteUrl:()=>'/music/shows/232',getMusicShowDetailCountCandidate:()=>null,
    reducedMotion:{addEventListener(){},removeEventListener(){}},showSetPreviewCards:new Set(),stopShowSetCardPreview(){}});
  load(ctx,'createSynchronicityBill');const bill=ctx.createSynchronicityBill({show_id:'232'},()=>true,{canonical:true});
  assert.equal(count.textContent,'Captured photography unavailable');assert.equal(card.querySelector('.show-set-card-action'),null);
  assert.equal(card.getAttribute('aria-disabled'),'true');assert.equal(supplied.historyState.showDetailUrl,'/music/shows/232');bill.dispose();
});


test('intentional Retry Shows renders loading immediately while reusing the same pending request',()=>{
  const d=dom(),host=d.node('article');let request=null,requests=0;
  const ctx=vm.createContext({...d,showDetail:host,v3RouteContext:{entry:'entry1'},musicShowsSetsLoaded:false,musicShowsSetsDataState:'error',
    normalizeSetCode:String,resolveMusicShowRoute:()=>({show:null}),canonicalizeMusicShowRoute(){},fetch(){},clearCanonicalMusicShowDetail(){},
    setBandsIndexVisible(){},setPeopleIndexVisible(){},setMusicVenueIndexVisible(){},setMusicActivityPanelVisible(){},setMusicShowDetailVisible(){},setCurrentView(){},
    getRouteFromUrl:()=>({name:'show-detail',showId:'232'}),
    requestMusicShowsSetsData(){if(request)return request;requests++;ctx.musicShowsSetsDataState='loading';request=new Promise(()=>{});return request;}});
  d.document.querySelector=()=>({scrollTo(){}});
  ['renderMusicShowDetailState','showMusicShowDetail'].forEach(name=>load(ctx,name));
  ctx.renderMusicShowDetailState('error','232');host.querySelector('button').events.click();
  assert.equal(host.querySelector('section').dataset.musicShowsState,'loading');assert.equal(requests,1);
});


test('strict recorded Show calendar keys preserve leading zeros and literal date components without photo/timezone inference',()=>{
  const c=identityFixture([]);
  for(const [value,key]of [['12/22/23','122223'],['1/2/24','010224'],['02/29/2024','022924'],['2000-02-29','022900'],['2025-01-01T00:15:00+14:00','010125'],['2024-12-31T23:45:00-11:00','123124']])assert.equal(c.getMusicShowRecordedDateKey({rawDate:value}),key,value);
  for(const value of ['2/29/23','4/31/24','1900-02-29','2024-13-01','2024','2024-01','January 2nd, 2024','not-a-date',{},123])assert.equal(c.getMusicShowRecordedDateKey({date:value}),'');
  assert.equal(c.getMusicShowRecordedDateKey({photo_date:'1/2/24',matched_photos:[{date_taken:'1/2/24'}]}),'');
  assert.equal(c.getMusicShowRecordedDateKey({date:'99/99/99',eventDate:'1/2/24'}),'');
});

test('only colliding dates retain selectors, and malformed, duplicate, cross-date or unknown selectors fail closed',()=>{
  const a={show_id:'116',date:'8/29/15'},b={show_id:'117',date:'8/29/15'},christmas={show_id:'216',date:'12/22/23'};const c=identityFixture([a,b,christmas]);
  assert.equal(c.getMusicShowRouteUrl({showId:'216'}),'/music/shows/122223');
  assert.equal(c.resolveMusicShowRoute('216').canonicalUrl,'/music/shows/122223');
  assert.equal(c.resolveMusicShowRoute('116').canonicalUrl,'/music/shows/082915?show=116');
  assert.equal(c.resolveMusicShowRoute('122223','216').canonicalUrl,'/music/shows/122223');
  for(const selector of ['117','unknown','',[],['216','216']])assert.equal(c.resolveMusicShowRoute('122223',selector).show,null);
  assert.equal(c.resolveMusicShowRoute('082915').status,'ambiguous');assert.equal(c.resolveMusicShowRoute('082915','216').show,null);
  const conflict=identityFixture([{show_id:'010124',date:'12/22/23'},{show_id:'232',date:'1/1/24'}]);
  assert.equal(conflict.resolveMusicShowRoute('010124').show,null);assert.equal(conflict.getMusicShowRouteUrl({showId:'232'}),'');
  assert.equal(c.getMusicShowRouteUrl({showId:'missing'}),'');assert.equal(identityFixture([{show_id:'1',date:'bad'}]).getMusicShowRouteUrl({showId:'1'}),'');
});

function dateRouterFixture({live=false,token='216',rows=[{show_id:'216',date:'12/22/23'}]}={}){
  const c=identityFixture(rows),location={href:'https://archive.test/music/shows/'+token},storage=new Map();let pushes=0,replacements=0;
  const history={state:{v3EntryId:'same-entry',index:7,origin:'/music/people/1'},replaceState(state,_unused,url){this.state=state;location.href=new URL(url,location.href).href;replacements++;},pushState(){pushes++;}};
  const router=fs.readFileSync(path.join(__dirname,'../js/router.js'),'utf8');
  Object.assign(c,{URL,window:{location,history},history,location,routePaths:{home:'/',musicShows:'/music/shows',musicPeople:'/music/people',musicBands:'/music/bands'},
    checkpointV3Resume(){},getPathWithSearch:()=>new URL(location.href).pathname+new URL(location.href).search,ensureV3EntryId:()=>history.state.v3EntryId,
    SHELL_HISTORY_INDEX_KEY:'index',shellHistoryIndex:7,getShellHistoryIndex:state=>state.index,V3_RESUME_VERSION:1,v3ResumeSnapshots:new Map(),
    v3ResumeKey:(entry,url)=>entry+'|'+url,sessionStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)}});
  ['decodeRoutePart','normalizeRoutePath','getRouteFromUrl','replaceRouteUrl','rebaseMusicShowResumeSnapshot','canonicalizeMusicShowRoute'].forEach(name=>load(c,name,router));
  c.musicShowsSetsDataState=live?'live':'idle';const route=c.getRouteFromUrl();
  const snapshot={version:1,entry:'same-entry',url:route.canonicalUrl,ui:{billBand:'band-1',focus:'source-control'},scroll:[{key:'shell',top:123,left:0}]};
  c.v3RouteContext={entry:'same-entry',url:route.canonicalUrl,route,snapshot,pending:true};c.shellRenderedRoute=route;history.state.v3Resume=snapshot;
  return {c,route,history,storage,location,stats:()=>({pushes,replacements})};
}

test('cold ID aliases canonicalize by replacement while preserving context/route identity, entry/index/origin and pending resume ownership',()=>{
  const f=dateRouterFixture(),context=f.c.v3RouteContext,route=f.route,snapshot=context.snapshot;
  assert.equal(route.canonicalUrl,'/music/shows/216');f.c.musicShowsSetsDataState='live';f.c.canonicalizeMusicShowRoute({show_id:'216'});
  assert.equal(new URL(f.location.href).pathname,'/music/shows/122223');assert.equal(f.stats().pushes,0);
  assert.equal(f.c.v3RouteContext,context);assert.equal(context.route,route);assert.equal(context.entry,'same-entry');assert.equal(context.pending,true);
  assert.equal(f.history.state.index,7);assert.equal(f.history.state.origin,'/music/people/1');assert.equal(context.url,'/music/shows/122223');
  assert.equal(f.c.shellRenderedRoute.canonicalUrl,'/music/shows/122223');assert.equal(context.snapshot.url,'/music/shows/122223');
  assert.equal(context.snapshot.ui,snapshot.ui);assert.equal(context.snapshot.scroll,snapshot.scroll);
  assert.equal(JSON.parse(f.storage.get('same-entry|/music/shows/122223')).ui.focus,'source-control');
});

test('warm aliases and collision router queries resolve before mount; invalid query cohorts remain unavailable',()=>{
  const rows=[{show_id:'116',date:'8/29/15'},{show_id:'117',date:'8/29/15'},{show_id:'216',date:'12/22/23'}];
  const f=dateRouterFixture({live:true,rows});assert.equal(f.route.canonicalUrl,'/music/shows/122223');assert.equal(f.route.showId,'216');
  const parse=path=>f.c.getRouteFromUrl('https://archive.test'+path);
  assert.equal(parse('/music/shows/082915?show=117').showId,'117');assert.equal(parse('/music/shows/117').canonicalUrl,'/music/shows/082915?show=117');
  assert.equal(parse('/music/shows/122223?show=216').canonicalUrl,'/music/shows/122223');
  for(const path of ['/music/shows/082915','/music/shows/082915?show=216','/music/shows/082915?show=116&show=117','/music/shows/122223?show=216&show=216'])assert.equal(parse(path).showId,'',path);
  const prior={version:1,entry:'same-entry',url:'/music/shows/216',ui:{billBand:'b'},scroll:[]};
  const next=f.c.rebaseMusicShowResumeSnapshot(prior,'same-entry','/music/shows/216','/music/shows/122223');assert.equal(next.ui,prior.ui);assert.equal(prior.url,'/music/shows/216');
  assert.equal(f.c.rebaseMusicShowResumeSnapshot(prior,'other','/music/shows/216','/music/shows/122223'),null);
});


test('canonical rebase does not mutate a departing Show route object owned by another history entry',()=>{
  const f=dateRouterFixture(),origin={name:'show-detail',showId:'other',canonicalUrl:'/music/shows/010124'};
  f.c.shellRenderedRoute=origin;f.c.musicShowsSetsDataState='live';f.c.canonicalizeMusicShowRoute({show_id:'216'});
  assert.equal(origin.showId,'other');assert.equal(origin.canonicalUrl,'/music/shows/010124');
  assert.equal(f.c.v3RouteContext.route.canonicalUrl,'/music/shows/122223');assert.equal(f.history.state.origin,'/music/people/1');
});


function bandConduitFixture() {
  const d=dom(),viewport=d.node('section'),content=d.node('div'),list=d.node('ul'),item=d.node('li'),row=d.node('button'),art=d.node('span');
  viewport.setAttribute('data-band-detail-viewport','');content.setAttribute('data-band-detail-content','');row.className='band-captured-set-row';art.className='band-captured-set-art';
  row.dataset.setCode='091726';viewport.append(content);content.append(list);list.append(item);item.append(row);item.firstElementChild=row;row.append(art);
  art.getBoundingClientRect=()=>({x:30,y:140,left:30,top:140,right:330,bottom:400,width:300,height:260});
  const album={album_id:'trawl-album',band_id:'trawl',date_folder:'091726',status:'resolved'},show={setCode:'091726',smug_albums:[album]},source=[show];
  const session={source,entry:'band-entry',bandId:'trawl',selected:0,rows:source,list};
  let route={name:'band-detail',bandId:'trawl',canonicalUrl:'/music/bands/trawl'},now=100;
  const target={name:'set-detail',bandId:'trawl',setCode:'091726',canonicalUrl:'/music/bands/trawl/091726'};
  const ctx=vm.createContext({...d,bandCapturedSetsSession:session,activeMusicBand:{band_id:'trawl'},bandContentState:{active:'sets',transition:null},
    musicShowsSetsDataState:'live',musicShowsSetsCollection:source,musicBandsIndex:{dataset:{bandsDataState:'live'}},bandDetailContent:content,
    v3RouteContext:{entry:'band-entry'},getRouteFromUrl:url=>url?target:route,
    getBandId:band=>band.band_id,normalizeSetCode:value=>String(value||'').trim().toLowerCase(),createBandSlug:value=>String(value||'').toLowerCase().replace(/ /g,'-'),
    getMusicShowSmugAlbums:show=>show.smug_albums||[],getMusicShowAlbumBandId:album=>album.band_id||'',getMusicShowAlbumBandName:album=>album.band||'',
    getMusicShowAlbumDateFolder:(show,album)=>album.date_folder||show.setCode,getMusicShowRouteCode:show=>show.setCode,
    getSetRouteUrl:(band,code)=>'/music/bands/'+band+'/'+code,
    shellRenderedRoute:route,history:{state:{v3EntryId:'band-entry'}},shellPassageGeneration:1,performance:{now:()=>now},
    shellDataConduitIntents:new WeakSet(),shellBackSweep:null,SHELL_DATA_CONDUIT_WINDOW_MS:650,innerWidth:412,innerHeight:915,Object,String,Set});
  ['getMusicShowAlbumForBand','getMusicShowAlbumSetRoute','getMusicShowAlbumPreviewAlbumId','getBandCapturedSetConduitSource'].forEach(name=>load(ctx,name));
  const shell=fs.readFileSync(path.join(__dirname,'../js/shell.js'),'utf8');
  ['createShellDataConduitIntent','consumeShellDataConduitIntent','isRepeatedShellDataConduitIntent'].forEach(name=>load(ctx,name,shell));
  const event={isTrusted:true,type:'click',currentTarget:row,detail:1};
  return {...d,ctx,viewport,content,list,item,row,art,album,show,session,target,event,setTime:value=>now=value,setRoute:value=>{route=value;ctx.shellRenderedRoute=value;}};
}

test('Band captured-set intent uses the selected live button, reserved poster bounds, content root and exact resolved album',()=>{
  const f=bandConduitFixture(),proof=f.ctx.getBandCapturedSetConduitSource(f.row,f.target);
  assert.equal(proof.albumId,'trawl-album');assert.equal(proof.content,f.content);assert.equal(proof.viewport,f.viewport);assert.equal(proof.art,f.art);
  const intent=f.ctx.createShellDataConduitIntent(f.event,f.row,f.target.canonicalUrl,'trawl-album');assert(intent);
  assert.equal(intent.sourceElement,f.row);assert.equal(intent.sourceContent,f.content);assert.equal(intent.bandEnvironment,f.viewport);
  assert.equal(intent.sourceBounds.x,30);assert.equal(intent.sourceBounds.width,300);assert.equal(intent.albumId,'trawl-album');
  assert.equal(f.art.querySelector('img'),null,'a missing/unloaded poster uses its real reserved art, never a guessed image');
  assert.equal(f.ctx.consumeShellDataConduitIntent(intent,f.target,false),intent);assert.equal(f.ctx.consumeShellDataConduitIntent(intent,f.target,false),null);
});

test('Band conduit rejects wrong row/Band/date/album, lone-album mismatches, ambiguous albums and inactive/unverified owners',()=>{
  const f=bandConduitFixture(),proof=(target=f.target,id='')=>f.ctx.getBandCapturedSetConduitSource(f.row,target,id);
  assert.equal(proof({...f.target,bandId:'other'}),null);assert.equal(proof({...f.target,setCode:'wrong'}),null);assert.equal(proof(f.target,'wrong-album'),null);
  f.album.band_id='other';assert.equal(proof(),null,'the existing lone-album fallback is not accepted as relationship proof');f.album.band_id='trawl';
  f.show.smug_albums.push({...f.album,album_id:'second'});assert.equal(proof(),null);f.show.smug_albums.pop();
  f.album.status='pending';assert.equal(proof(),null);f.album.status='resolved';
  f.session.selected=1;assert.equal(proof(),null);f.session.selected=0;
  f.session.entry='old';assert.equal(proof(),null);f.session.entry='band-entry';
  f.ctx.bandContentState.active='statistics';assert.equal(proof(),null);f.ctx.bandContentState.active='sets';
  f.ctx.musicBandsIndex.dataset.bandsDataState='error';assert.equal(proof(),null);f.ctx.musicBandsIndex.dataset.bandsDataState='live';
  f.row.disabled=true;assert.equal(proof(),null);f.row.disabled=false;
  f.row.setAttribute('inert','');assert.equal(proof(),null);f.row.removeAttribute('inert');
  f.ctx.musicShowsSetsCollection=[];assert.equal(proof(),null);
});

test('Band intent creation/consumption keeps trusted freshness and revalidates selection before a one-use passage',()=>{
  const f=bandConduitFixture(),create=()=>f.ctx.createShellDataConduitIntent(f.event,f.row,f.target.canonicalUrl,'trawl-album');
  assert.equal(f.ctx.createShellDataConduitIntent({...f.event,isTrusted:false},f.row,f.target.canonicalUrl,'trawl-album'),null);
  assert.equal(f.ctx.createShellDataConduitIntent({...f.event,currentTarget:f.art},f.row,f.target.canonicalUrl,'trawl-album'),null);
  let intent=create();f.session.selected=1;assert.equal(f.ctx.consumeShellDataConduitIntent(intent,f.target,false),null);f.session.selected=0;
  intent=create();f.setTime(751);assert.equal(f.ctx.consumeShellDataConduitIntent(intent,f.target,false),null);f.setTime(100);
  intent=create();f.ctx.v3RouteContext={entry:'other'};assert.equal(f.ctx.consumeShellDataConduitIntent(intent,f.target,false),null);f.ctx.v3RouteContext={entry:'band-entry'};
  intent=create();assert.equal(f.ctx.consumeShellDataConduitIntent(intent,f.target,true),null);
  intent=create();assert.equal(f.ctx.consumeShellDataConduitIntent(intent,f.target,false),intent);
  f.ctx.shellBackSweep={kind:'data-conduit',intent};const repeat=create();assert.equal(f.ctx.isRepeatedShellDataConduitIntent(repeat),true);assert.equal(f.ctx.isRepeatedShellDataConduitIntent(repeat),false);
  f.art.getBoundingClientRect=()=>({width:0,height:0});assert.equal(create(),null);
});

test('native Band captured-set navigation preserves its history checkpoint/Back flags and adds only the verified conduit option',()=>{
  const f=bandConduitFixture(),navigations=[];const history=f.ctx.history;
  history.state={v3EntryId:'band-entry',fromBandsIndex:true,returnUrl:'/music/bands?view=radar'};history.replaceState=function(state){this.state=state;};
  Object.assign(f.ctx,{window:{history,location:{href:'/music/bands/trawl'}},getSetCode:row=>row.dataset.setCode,getSetsRows:()=>[],
    normalizeBandsReturnUrl:value=>value,bandsIndexReturnUrl:'/music/bands',getBandSetsRouteUrl:band=>'/music/bands/'+band+'/sets',getBandRouteUrl:band=>'/music/bands/'+band,
    beginArchiveRelationshipAnalytics:()=>null,stageArchiveRelationshipAnalytics(){},stageArchiveGalleryAnalytics(){},navigateToRoute:(...args)=>navigations.push(args)});
  load(f.ctx,'navigateToSetDetail');f.ctx.navigateToSetDetail(f.row,f.event);
  assert.equal(navigations[0][0],'/music/bands/trawl/091726');assert(navigations[0][1].dataConduitIntent);
  assert.equal(history.state.bandCapturedSets.index,0);assert.equal(history.state.bandCapturedSets.scrollTop,123);
  assert.equal(navigations[0][1].historyState.fromBandCapturedSets,true);assert.equal(navigations[0][1].historyState.fromSetsArchive,false);
  const old=f.node('button');old.dataset.setCode='091726';f.ctx.navigateToSetDetail(old,{...f.event,currentTarget:old});
  assert.equal(navigations[1][1].dataConduitIntent,null);assert.equal(navigations[1][1].historyState.fromSetsArchive,true);
});

test('Band bridge snapshots only actual loaded atmosphere paint with frozen opacity/crop and leaves source loaders untouched',()=>{
  const d=dom(),viewport=d.node('section'),layer=d.node('div');layer.setAttribute('data-band-detail-atmosphere','');viewport.append(layer);
  viewport.getBoundingClientRect=()=>({left:0,top:0,right:412,bottom:915,width:412,height:915});
  const styles=new Map([[viewport,{background:'measured-band-background'}],[layer,{display:'block',visibility:'visible',opacity:'.8'}]]);
  for(const [src,complete,opacity]of [['current',true,'.7'],['outgoing',true,'.3'],['pending',false,'1'],['hidden',true,'0']]){
    const image=d.node('img');Object.assign(image,{src,complete,naturalWidth:800});layer.append(image);
    styles.set(image,{display:'block',visibility:'visible',opacity,position:'absolute',inset:'-16px',width:'444px',height:'947px',maxWidth:'none',objectFit:'cover',objectPosition:'50% 50%',filter:'blur(7px) saturate(.72)'});
  }
  const ctx=vm.createContext({...d,getComputedStyle:node=>styles.get(node)});load(ctx,'captureBandDataConduitEnvironment',fs.readFileSync(path.join(__dirname,'../js/shell.js'),'utf8'));
  const paint=ctx.captureBandDataConduitEnvironment(viewport);assert.equal(paint.background,'measured-band-background');assert.equal(paint.bounds.width,412);
  assert.deepEqual(paint.atmosphere.children.map(node=>node.src),['current','outgoing']);assert.equal(paint.atmosphere.style.opacity,'.8');
  assert.equal(paint.atmosphere.children[0].style.opacity,'.7');assert.equal(paint.atmosphere.children[0].style.filter,'blur(7px) saturate(.72)');assert.equal(paint.atmosphere.children[0].style.transition,'none');
  styles.get(layer.children[0]).opacity='0';assert.equal(paint.atmosphere.children[0].style.opacity,'.7');assert.equal(layer.children.length,4);
  assert.equal(ctx.captureBandDataConduitEnvironment(null),null);
});

test('the shared passage still commits immediately under reduced motion and uses its existing visual-unavailable fallback',()=>{
  const shellSource=fs.readFileSync(path.join(__dirname,'../js/shell.js'),'utf8');
  for(const reduced of [true,false]){
    let commits=0;const finishes=[];
    const ctx=vm.createContext({performance:{now:()=>0},shellBackSweep:null,v3RouteContext:{entry:'destination'},AbortController,
      setTimeout:()=>1,requestAnimationFrame:()=>1,window:{addEventListener(){},visualViewport:null},shell:{addEventListener(){}},Element:{prototype:{animate(){}}},reducedMotion:{matches:reduced},
      SHELL_DATA_CONDUIT_TIMING:{duration:1240,commit:210},finishShellDataConduit:(_passage,status,reason)=>finishes.push([status,reason]),
      extractShellDataConduit(){throw Error('no usable source paint');},bridgeShellDataConduitEnvironment(){throw Error('must not reach');}});
    load(ctx,'commitShellDataConduit',shellSource);ctx.commitShellDataConduit({},()=>commits++,1);
    assert.equal(commits,1);assert.deepEqual(finishes,[['fallback',reduced?'reduced-motion':'visual-unavailable']]);
  }
});
