'use strict';
const data=NBAC_REGIONAL.regions;
const total=NBAC_REGIONAL.national,byId=Object.fromEntries(data.map(d=>[d.id,d])),fmt=new Intl.NumberFormat("en-CA",{maximumFractionDigits:0});
const bins=[{label:"< 50k",c:"#3d575d",test:d=>d.area<50000},{label:"50–499k",c:"#916d50",test:d=>d.area<500000},{label:"0.5–1.99m",c:"#c28a5d",test:d=>d.area<2000000},{label:"2–2.99m",c:"#e0a166",test:d=>d.area<3000000},{label:"≥ 3m",c:"#ffd0a0",test:d=>true}];
const ranks=[{label:"1 (record)",c:"#ffd0a0",test:d=>d.rank===1},{label:"2–3",c:"#dc9e63",test:d=>d.rank<=3},{label:"4–10",c:"#987455",test:d=>d.rank<=10},{label:"11–46",c:"#3d575d",test:d=>true}];
let mode="area",selected="QC";
const el=id=>document.getElementById(id),NS="http://www.w3.org/2000/svg";
function color(d,m=mode){return (m==="area"?bins:ranks).find(b=>b.test(d)).c}
function svgEl(tag,attrs,parent){const node=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,v));if(parent)parent.append(node);return node}
MAP_DATA.graticules.forEach(d=>svgEl("path",{d,class:"gridline"},el("graticules")));
MAP_DATA.paths.forEach(p=>{const region=byId[p.id];const node=svgEl("path",{d:p.d,class:"region","data-id":p.id,tabindex:p.id==="MAR"&&p.name!=="New Brunswick"?"-1":"0",role:"button","aria-label":region.name+", "+fmt.format(region.area)+" hectares burned, historical rank "+region.rank},el("regions"));node.addEventListener("click",()=>select(region.id));node.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(region.id)}});const title=svgEl("title",{},node);title.textContent=region.name+": "+fmt.format(region.area)+" ha";});
Object.entries(MAP_DATA.labels).forEach(([id,[x,y]])=>{let label=svgEl("text",{x,y,"text-anchor":"middle",class:"region-label"},el("labels"));label.textContent=id==="MAR"?"MAR":id});
function prettyArea(a){return a>=1000000?(a/1000000).toFixed(2)+"m":a>=1000?(a/1000).toFixed(a>=100000?0:1)+"k":fmt.format(a)}
function select(id){selected=id;render()}
function render(){const d=byId[selected];document.querySelectorAll(".region").forEach(n=>{let r=byId[n.dataset.id];n.setAttribute("fill",color(r));n.classList.toggle("selected",n.dataset.id===selected);n.setAttribute("aria-pressed",String(n.dataset.id===selected));});document.querySelectorAll(".region-label").forEach(n=>{let id=n.textContent;let r=byId[id];if(r){let col=color(r);n.setAttribute("fill",col==="#ffd0a0"||col==="#e0a166"||col==="#dc9e63"?"#17272c":"#ffefd9");n.setAttribute("stroke",col==="#ffd0a0"||col==="#e0a166"||col==="#dc9e63"?col:"#23353b");}});
el("region-name").textContent=d.name;el("region-value").innerHTML=mode==="area"?(d.area>=1000000?(d.area/1000000).toFixed(2)+" <small>million ha</small>":fmt.format(d.area)+" <small>ha</small>"):"#"+d.rank+" <small>of 46 seasons</small>";
let share=d.area/total*100;el("region-desc").textContent=mode==="area"?fmt.format(d.area)+" ha · "+share.toFixed(1)+"% of the national total · "+(d.rank===1?"category record":"historical rank "+d.rank):fmt.format(d.area)+" ha burned · "+(d.rank===1?"highest annual area, 1980–2025":"ranked "+d.rank+" for annual burned area, 1980–2025");if(!d.mapped)el("region-desc").textContent+=" · Federal category, not allocated to provinces/territories.";el("detail-bar").style.width=(mode==="area"?share:100*(47-d.rank)/46)+"%";
el("legend-title").textContent=mode==="area"?"Area burned (hectares)":"2023 regional rank (1980–2025)";
el("legend").replaceChildren(...(mode==="area"?bins:ranks).map(b=>{let s=document.createElement("span"),i=document.createElement("i");i.style.background=b.c;s.append(i,document.createTextNode(b.label));return s}));
el("list-unit").textContent=mode==="area"?"Area burned":"Historical rank";
let sorted=[...data].sort(mode==="area"?(a,b)=>b.area-a.area:(a,b)=>a.rank-b.rank||b.area-a.area);
el("region-list").replaceChildren(...sorted.map(r=>{const btn=document.createElement("button");btn.className="region-button"+(r.id===selected?" selected":"");btn.setAttribute("aria-pressed",String(r.id===selected));const a=document.createElement("span"),b=document.createElement("span"),mini=document.createElement("span"),i=document.createElement("i");a.textContent=r.name+(r.mapped?"":" (not mapped)");b.textContent=mode==="area"?prettyArea(r.area)+" ha":"#"+r.rank;mini.className="mini";i.style.width=(mode==="area"?r.area/data[0].area*100:(47-r.rank)/46*100)+"%";mini.append(i);btn.append(a,b,mini);btn.addEventListener("click",()=>select(r.id));return btn}));
for (let m of ["area","rank"]){el(m+"-mode").classList.toggle("active",m===mode);el(m+"-mode").setAttribute("aria-pressed",String(m===mode))}}
["area","rank"].forEach(m=>el(m+"-mode").addEventListener("click",()=>{mode=m;render()}));
function download(blob,name){let a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2500)}
function toast(msg){el("toast").textContent=msg;el("toast").style.display="block";setTimeout(()=>el("toast").style.display="none",3000)}
el("download-csv").addEventListener("click",()=>{const a=document.createElement("a");a.href="nbac-2023-reporting-areas.csv";a.download="nbac-2023-reporting-areas.csv";a.click();toast("Reporting-category data exported.");});
render();
