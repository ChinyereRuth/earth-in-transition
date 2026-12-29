'use strict';
(() => {
  const data=window.FIRE_HISTORY, nbac=window.NBAC_STATS, map=window.MAP_DATA;
  const q=id=>document.getElementById(id);
  const svg=(tag,props,parent)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(props))e.setAttribute(k,v);parent.append(e);return e;};
  map.graticules.forEach(d=>svg('path',{d,class:'history-grid'},q('history-graticules')));
  map.paths.forEach(p=>svg('path',{d:p.d,class:'history-land'},q('history-land')));
  const canvas=q('history-points'),ctx=canvas.getContext('2d'),footprint=q('history-footprint'),stage=q('history-map-stack');
  const fmt=new Intl.NumberFormat('en-CA'),mha=y=>(nbac.areaHa[y]/1e6).toFixed(2);
  const prefersReduced=matchMedia('(prefers-reduced-motion: reduce)');
  let year=2023,introPreview=!prefersReduced.matches,playing=!prefersReduced.matches,timer=null,raf=null,lastPaint=0,yearStart=performance.now(),layer='both';
  const bars={},yearChart=q('history-chart'),maxArea=Math.max(...Object.values(nbac.areaHa));
  const ranks=Object.keys(nbac.areaHa).map(Number).sort((a,b)=>nbac.areaHa[b]-nbac.areaHa[a]);
  for(const y of data.years){
    const b=document.createElement('button');b.dataset.year=y;
    b.style.setProperty('--height',(1+99*nbac.areaHa[y]/maxArea)+'%');
    b.title=y+' · '+mha(y)+' million hectares';
    b.setAttribute('aria-label',b.title);b.addEventListener('click',()=>setManual(y));
    bars[y]=b;yearChart.append(b);
  }
  const sprites=[],radii=[.95,1.4,2.05],halo=[4.1,6,8.6],rgb=['255,154,54','255,173,67','255,204,110'];
  for(let k=0;k<3;k++){
    const s=document.createElement('canvas');s.width=s.height=Math.ceil(halo[k]*4);
    const c=s.getContext('2d'),mid=s.width/2;
    const g=c.createRadialGradient(mid,mid,0,mid,mid,mid);
    g.addColorStop(0,'rgba('+rgb[k]+',0.67)');g.addColorStop(.22,'rgba('+rgb[k]+',0.42)');g.addColorStop(.62,'rgba('+rgb[k]+',0.08)');g.addColorStop(1,'rgba('+rgb[k]+',0)');
    c.fillStyle=g;c.fillRect(0,0,s.width,s.height);sprites.push(s);
  }
  // Keep only a few decoded images in flight; the original PNGs are cacheable.
  let footprintRequest=0;const images=new Map();
  function load(y){
    if(images.has(y))return images.get(y);
    const im=new Image();const promise=new Promise((resolve,reject)=>{im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('Unable to load annual burned footprint'));im.src='perimeters/'+y+'.png';});
    images.set(y,promise);
    promise.catch(()=>images.delete(y));
    for(const k of images.keys())if(k!==y&&Math.abs(k-y)>4)images.delete(k);
    return promise;
  }
  async function showFootprint(y){
    const request=++footprintRequest;
    // Hide the old year's image immediately; never display it with a new year.
    footprint.classList.add('loading');q('history-map-status').textContent=layer==='points'?'':'Loading mapped footprint…';
    try{
      const im=await load(y);
      if(request!==footprintRequest||year!==y)return;
      footprint.src=im.src;footprint.classList.remove('loading');q('history-map-status').textContent='';
      for(const k of [y+1,y+2,y===2025?1980:y-1])if(k>=1980&&k<=2025)load(k).catch(()=>{});
    }catch(e){if(request===footprintRequest)q('history-map-status').textContent='Footprint unavailable for this year';}
  }
  function resize(){
    const ratio=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.round(900*ratio);canvas.height=Math.round(655*ratio);ctx.setTransform(ratio,0,0,ratio,0,0);
    paint(performance.now());
  }
  function paint(now){
    ctx.clearRect(0,0,900,655);
    if(layer==='area')return;
    const pts=data.frames[year],fade=playing&&!prefersReduced.matches?Math.min(1,.45+(now-yearStart)/240):1;
    for(let i=0;i<pts.length;i++){
      const [x,y,k]=pts[i],phase=x*.17+y*.13;
      const pulse=playing&&!prefersReduced.matches?(.72+.22*Math.sin(now/550+phase)):0.86;
      const glow=halo[k]*(.9+.15*pulse);
      ctx.globalAlpha=pulse*.46*fade;ctx.drawImage(sprites[k],x-glow,y-glow,glow*2,glow*2);
      ctx.globalAlpha=(.8+.15*pulse)*fade;ctx.fillStyle=['#ffe1b1','#ffd290','#fff1bf'][k];ctx.beginPath();ctx.arc(x,y,radii[k],0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  function animate(now){
    if(!playing||prefersReduced.matches){raf=null;return;}
    if(now-lastPaint>35){paint(now);lastPaint=now;}
    raf=requestAnimationFrame(animate);
  }
  function setLayer(v){
    layer=v;document.querySelectorAll('[data-layer]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.layer===layer)));
    footprint.hidden=layer==='points';canvas.hidden=layer==='area';q('legend-footprints').hidden=layer==='points';q('legend-points').hidden=layer==='area';
    if(layer==='points')q('history-map-status').textContent='';
    else showFootprint(year);
    paint(performance.now());
  }
  document.querySelectorAll('[data-layer]').forEach(b=>b.addEventListener('click',()=>setLayer(b.dataset.layer)));
  function setYear(y){
    year=Math.min(2025,Math.max(1980,+y));yearStart=performance.now();
    q('history-year').textContent=year;q('history-area').textContent=mha(year);q('history-count').textContent=fmt.format(data.counts[year]);
    q('history-slider').value=year;q('history-slider').setAttribute('aria-valuetext',year+': '+mha(year)+' million hectares burned in NBAC, '+fmt.format(data.counts[year])+' mapped large-fire records in NFDB');
    q('history-special').textContent=year===2023?'Largest season in the 46-year series.':year===2025?'Second-largest season in the series.':ranks.indexOf(year)<5?'One of the five largest seasons in this series.':'';
    q('history-fire-caption').hidden=year!==2023;
    stage.classList.toggle('record-season',year===2023);
    stage.setAttribute('aria-label','Canada in '+year+': '+mha(year)+' million hectares mapped burned area; '+fmt.format(data.counts[year])+' large-fire point records.');
    canvas.setAttribute('aria-label','Canada: '+fmt.format(data.counts[year])+' reported large-fire locations in '+year);
    for(const [y,b] of Object.entries(bars)){b.classList.toggle('selected',+y===year);b.setAttribute('aria-pressed',String(+y===year));}
    showFootprint(year);paint(performance.now());
  }
  function schedule(){
    clearTimeout(timer);if(!playing||document.hidden)return;
    const delay=introPreview?3400:+q('history-speed').value*(year===2023?5:1);
    timer=setTimeout(()=>{if(introPreview){introPreview=false;q("history-live-text").textContent="Playing";setYear(1980);}else setYear(year===2025?1980:year+1);schedule();},delay);
    if(!raf&&!prefersReduced.matches)raf=requestAnimationFrame(animate);
  }
  function setPlaying(v){
    playing=v;q('history-play').textContent=v?'Ⅱ Pause':'▶ Play';q('history-play').setAttribute('aria-label',v?'Pause fire history':'Play fire history');
    q('history-live-text').textContent=v?(introPreview?'2023 preview · then 1980–2025':'Playing'):'Paused';
    q('history-live-dot').classList.toggle('paused',!v);
    clearTimeout(timer);if(!v&&raf){cancelAnimationFrame(raf);raf=null;}
    paint(performance.now());if(v)schedule();
  }
  function setManual(y){introPreview=false;setPlaying(false);setYear(y);}
  q('history-play').addEventListener('click',()=>setPlaying(!playing));
  q('history-replay').addEventListener('click',()=>{introPreview=false;setYear(1980);setPlaying(!prefersReduced.matches);});
  q('history-2023').addEventListener('click',()=>setManual(2023));
  document.querySelectorAll('[data-jump-year]').forEach(b=>b.addEventListener('click',()=>{setManual(+b.dataset.jumpYear);setLayer('area');q('fire-history').scrollIntoView({behavior:prefersReduced.matches?'auto':'smooth'});}));
  q('history-slider').addEventListener('input',e=>setManual(e.target.value));
  q('history-speed').addEventListener('change',schedule);
  prefersReduced.addEventListener('change',e=>{if(e.matches)setPlaying(false);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);if(raf)cancelAnimationFrame(raf);raf=null;}else schedule();});
  // Zoom and drag for regional detail, always applying the identical transform to every layer.
  let zoom=1,tx=0,ty=0,drag=null;
  function transform(){
    const maxX=stage.clientWidth*(zoom-1)/2,maxY=stage.clientHeight*(zoom-1)/2;
    tx=Math.max(-maxX,Math.min(maxX,tx));ty=Math.max(-maxY,Math.min(maxY,ty));
    stage.style.transform='translate('+tx+'px,'+ty+'px) scale('+zoom+')';
    stage.classList.toggle('zoomed',zoom>1);q('zoom-reset').textContent=zoom.toFixed(1).replace('.0','')+'×';
    q('zoom-in').disabled=zoom>=4;q('zoom-out').disabled=zoom<=1;
  }
  function setZoom(v){zoom=Math.max(1,Math.min(4,v));if(zoom===1){tx=0;ty=0;}transform();}
  q('zoom-in').addEventListener('click',()=>setZoom(zoom+.5));
  q('zoom-out').addEventListener('click',()=>setZoom(zoom-.5));
  q('zoom-reset').addEventListener('click',()=>setZoom(1));
  stage.addEventListener('pointerdown',e=>{if(zoom<=1)return;drag={x:e.clientX,y:e.clientY,tx,ty};stage.setPointerCapture(e.pointerId);stage.classList.add('dragging');});
  stage.addEventListener('pointermove',e=>{if(!drag)return;tx=drag.tx+e.clientX-drag.x;ty=drag.ty+e.clientY-drag.y;transform();});
  function stopDrag(){drag=null;stage.classList.remove('dragging');}
  stage.addEventListener('pointerup',stopDrag);stage.addEventListener('pointercancel',stopDrag);
  window.addEventListener('resize',transform);
  q('history-total').textContent=fmt.format(data.total);
  resize();setYear(2023);setPlaying(playing);transform();
})();
