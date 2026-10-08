from pathlib import Path
p = Path(__file__).resolve().parent.parent/'src/app.html'
s = p.read_text(encoding='utf-8')
a=s.index('function renderTabs()'); b=s.index('function imgTag(',a)
s=s[:a]+'''function renderTabs() {
  var wrap = $("dp-tabs"); wrap.innerHTML = "";
  var items = S.stage < 3 ? [REGIONS[S.stage]] : (S.stage === 3 ? [] : REGIONS);
  for (var i = 0; i < items.length; i++) (function (r) {
    var b = document.createElement("button"); b.className="tab"; b.type="button";
    b.setAttribute("role","tab"); b.setAttribute("aria-selected", S.tab===r.key ? "true":"false");
    b.textContent=r.tag;
    b.onclick=function(){S.tab=r.key;renderTabs();renderData();}; wrap.appendChild(b);
  })(items[i]);
  if (S.stage === 3) wrap.textContent = "(가) · (나) · (다) 함께 비교";
}

''' +s[b:]
a=s.index('function renderData()');b=s.index('function renderChips()',a)
s=s[:a]+'''var materialPage = 0;
function renderData() {
  var body=$("dp-body"), h="";
  var regions=S.stage===3 ? REGIONS : [regionByKey(S.tab) || REGIONS[0]];
  if(regions.length===3) h='<div class="compare-grid">';
  for(var i=0;i<regions.length;i++) {
    var r=regions[i];
    if(regions.length===3) h+='<section class="compare-region"><h3>'+r.tag+' '+r.name+'</h3>';
    else h+='<h3 class="region-name">'+r.tag+' '+r.name+'</h3>';
    h+='<p class="region-pos">'+r.pos+'</p>';
    h+=imgTag(materialPage===0?r.graph:r.photo, 'resource-image '+(materialPage===0?'graph':'photo'),r.name+(materialPage===0?' 기후 그래프':' 생활 모습'));
    if(materialPage===1) h+='<p class="resource-life">'+r.life+'</p>';
    if(regions.length===3)h+='</section>';
  }
  if(regions.length===3)h+='</div>';
  h+='<p class="zoomhint">그림을 누르면 크게 볼 수 있어요</p>';
  body.innerHTML=h;
  var imgs=body.getElementsByTagName("img");
  for(var n=0;n<imgs.length;n++) {
    imgs[n].tabIndex=0; imgs[n].setAttribute("role","button");
    imgs[n].onclick=function(){openZoom(this.getAttribute("data-zoom"),this.alt);};
    imgs[n].onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();this.click();}};
  }
  $("material-graph").setAttribute("aria-pressed",materialPage===0?"true":"false");
  $("material-life").setAttribute("aria-pressed",materialPage===1?"true":"false");
}

''' + s[b:]
s=s.replace('S.tab = z.tab; renderTabs(); renderData();','S.tab = S.stage < 3 ? REGIONS[S.stage].key : (S.stage === 3 ? "all" : (S.selectedRegion || "ga"));\n  materialPage = S.stage === 4 ? 1 : 0; renderTabs(); renderData();')
s=s.replace('S.tab=r.key;renderTabs();renderData();','S.tab=r.key;S.selectedRegion=r.key;renderTabs();renderData();')
s=s.replace('$("world-art").innerHTML = sceneArt(zone, "scene-landscape");','$("world-art").innerHTML = \'<div class="adventure-art adventure-zone-\' + zone + \' scene-landscape" role="img" aria-label="정령과 탐험가가 만나는 장면"></div>\';')
# Keep all five inputs mounted for the established sync/save flow; show one page.
s=s.replace('  var list = $("rv-list");\n  list.innerHTML = "";','  var list = $("rv-list");\n  list.innerHTML = "";\n  $("rv-tabs").innerHTML = "";')
s=s.replace('      box.className = "rv-item";','      box.className = "rv-item";\n      box.id = "rv-page-" + idx;\n      var tab = document.createElement("button"); tab.type="button"; tab.className="tab";\n      tab.textContent=ANSWER_LABELS[idx]; tab.onclick=function(){reviewPage(idx);};\n      $("rv-tabs").appendChild(tab);')
s=s.replace('  $("rv-err").textContent = "";','  reviewPage(0);\n  $("rv-err").textContent = "";')
s=s.replace('function renderEnd() {','function reviewPage(idx) {\n  var tabs=$("rv-tabs").children;\n  for(var i=0;i<5;i++){ $("rv-page-"+i).classList.toggle("hide",i!==idx);tabs[i].setAttribute("aria-selected",i===idx?"true":"false"); }\n}\n\nfunction renderEnd() {')
s=s.replace('  $("btn-start").onclick = start;','  $("material-graph").onclick=function(){materialPage=0;renderData();};\n  $("material-life").onclick=function(){materialPage=1;renderData();};\n  $("btn-start").onclick = start;')
p.write_text(s,encoding='utf-8')
