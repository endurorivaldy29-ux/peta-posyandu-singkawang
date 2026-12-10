(() => {
  const cfg = window.APP_CONFIG;
  const $ = id => document.getElementById(id);
  const fields = ["Ditimbang","Tidak_Ditimbang","Stunting","Gizi Kurang","Gizi Buruk"];
  const fmt = n => (Number(n)||0).toLocaleString("id-ID");
  const num = v => { const n=Number(String(v ?? "0").replace(",", ".")); return Number.isFinite(n)?n:0; };
  let allRows=[], geojson, map, layer, selectedCode=null, selectedDistrict="all", featuresByCode={};

  function normalizeRow(r) {
    const x={...r};
    x.kode_desa=String(x.kode_desa||"").trim();
    x.Kelurahan=String(x.Kelurahan||"").trim();
    x.Kecamatan=String(x.Kecamatan||"").trim();
    x.Bulan=num(x.Bulan); x.Tahun=num(x.Tahun||cfg.YEAR);
    fields.forEach(k=>x[k]=num(x[k]));
    x.Posyandu=String(x.Posyandu||"").trim();
    return x;
  }
  async function loadRows() {
    const url=cfg.SHEET_CSV_URL&&cfg.SHEET_CSV_URL.trim()?cfg.SHEET_CSV_URL.trim():cfg.SAMPLE_CSV_URL;
    const res=await fetch(url,{cache:"no-store"});
    if(!res.ok)throw new Error("Data CSV tidak dapat dibaca ("+res.status+"). Periksa sumber data dan akses publiknya.");
    const parsed=Papa.parse(await res.text(),{header:true,skipEmptyLines:true});
    if(parsed.errors.length)console.warn("Peringatan CSV:",parsed.errors.slice(0,3));
    const rows=parsed.data.map(normalizeRow).filter(r=>r.kode_desa&&r.Kelurahan);
    if(!rows.length)throw new Error("Data kosong atau nama kolom CSV tidak sesuai.");
    return rows;
  }
  function filteredRows(code=selectedCode) {
    const year=num($("yearFilter").value||cfg.YEAR), month=$("monthFilter").value;
    return allRows.filter(r=>r.Tahun===year&&(month==="all"||r.Bulan===num(month))&&(selectedDistrict==="all"||r.Kecamatan===selectedDistrict)&&(!code||r.kode_desa===code));
  }
  function summarize(rows) {
    const out=Object.fromEntries(fields.map(k=>[k,0]));
    rows.forEach(r=>fields.forEach(k=>out[k]+=r[k]));
    return out;
  }
  function rowsByVillage() {
    const totals=new Map();
    filteredRows(null).forEach(r=>{
      if(!totals.has(r.kode_desa))totals.set(r.kode_desa,{kode_desa:r.kode_desa,...Object.fromEntries(fields.map(k=>[k,0]))});
      const item=totals.get(r.kode_desa); fields.forEach(k=>item[k]+=r[k]);
    });
    return [...totals.values()];
  }
  function updateCards() {
    const s=summarize(filteredRows());
    const monthNames=["Semua Bulan","Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
    const monthValue=$("monthFilter").value;
    $("periodLabel").textContent="KOTA SINGKAWANG · "+(monthValue==="all"?"SEMUA BULAN":monthNames[num(monthValue)])+" "+$("yearFilter").value;
    $("kpiDitimbang").textContent=fmt(s.Ditimbang);
    $("kpiTidak").textContent=fmt(s.Tidak_Ditimbang);
    $("kpiStunting").textContent=fmt(s.Stunting);
    $("kpiKurang").textContent=fmt(s["Gizi Kurang"]);
    $("kpiBuruk").textContent=fmt(s["Gizi Buruk"]);
    const feature=selectedCode?featuresByCode[selectedCode]:null;
    $("selectedPill").textContent=feature?(feature.properties.kelurahan||feature.properties.nama_objek||"Kelurahan terpilih"):(selectedDistrict==="all"?"Seluruh Kota":selectedDistrict);
  }
  function colorFor(value,max) {
    const t=max>0?Math.max(0,Math.min(1,value/max)):0;
    const colors=["#dceff8","#a9d6eb","#6db8d8","#2e8dbb","#07558b"];
    return colors[Math.min(4,Math.floor(t*5))];
  }
  function styleFeature(feature) {
    const code=String(feature.properties.kode_desa||"");
    const row=rowsByVillage().find(x=>x.kode_desa===code);
    const values=rowsByVillage().map(x=>x[$("mapMetric").value]||0);
    const max=Math.max(1,...values), metric=$("mapMetric").value;
    const selected=code===selectedCode, value=row?row[metric]||0:0;
    return {color:selected?"#e6a321":"#286b91",weight:selected?3.5:1.5,opacity:1,fillColor:selected?"#ffdc72":colorFor(value,max),fillOpacity:selected ? 0.92 : 0.78};
  }
  let labelLayer=null;
  function onEachFeature(feature,lyr) {
    const p=feature.properties, code=String(p.kode_desa||"");
    featuresByCode[code]=feature;
    lyr.bindTooltip((p.kelurahan||p.nama_objek||"Kelurahan")+" · "+(p.kecamatan||""),{sticky:true});
    lyr.on("click",()=>{
      selectedCode=selectedCode===code?null:code;
      redrawMap(); updateCards();
    });
  }
  function drawOutsideLabels() {
    if(!map||!layer)return;
    if(labelLayer)labelLayer.remove();
    labelLayer=L.layerGroup().addTo(map);
    const size=map.getSize(), midX=size.x/2;
    const districtFeatures=selectedDistrict==="all"?geojson.features:geojson.features.filter(f=>(f.properties?.kecamatan||"")===selectedDistrict);
    const visibleFeatures=selectedCode?districtFeatures.filter(f=>String(f.properties?.kode_desa||"")===selectedCode):districtFeatures;
    const escapeHtml=s=>String(s).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    const items=visibleFeatures.map(feature=>{
      const p=feature.properties||{};
      const bounds=L.geoJSON(feature).getBounds();
      const center=map.latLngToLayerPoint(bounds.getCenter());
      return {name:String(p.kelurahan||p.nama_objek||"Kelurahan"),center};
    });
    // Semua nama diletakkan pada ujung garis penunjuk. Posisi vertikal dibagi rata
    // pada kolom kiri/kanan supaya label tidak saling menimpa.
    ["left","right"].forEach(side=>{
      const group=items.filter(item=>(item.center.x<midX?"left":"right")===side)
        .sort((a,b)=>a.center.y-b.center.y);
      if(!group.length)return;
      const isLeft=side==="left";
      const labelW=Math.min(126,Math.max(94,size.x*0.18));
      const labelH=24;
      const pad=7, minY=labelH/2+8, maxY=size.y-labelH/2-8;
      const gap=group.length>1?(maxY-minY)/(group.length-1):0;
      group.forEach((item,i)=>item.labelY=minY+i*gap);
      group.forEach(item=>{
        const labelX=isLeft?pad:size.x-pad;
        const labelEdgeX=isLeft?labelX+labelW:labelX-labelW;
        const labelPoint=L.point(labelX,item.labelY);
        const edge=map.layerPointToLatLng(L.point(labelEdgeX,item.labelY));
        const anchor=map.layerPointToLatLng(item.center);
        // Garis siku berakhir tepat di tepi kotak nama kelurahan.
        const elbowX=isLeft
          ? Math.max(item.center.x+8,Math.min(labelEdgeX-10,(item.center.x+labelEdgeX)/2))
          : Math.min(item.center.x-8,Math.max(labelEdgeX+10,(item.center.x+labelEdgeX)/2));
        const elbow1=map.layerPointToLatLng(L.point(elbowX,item.center.y));
        const elbow2=map.layerPointToLatLng(L.point(elbowX,item.labelY));
        L.polyline([anchor,elbow1,elbow2,edge],{
          color:"#07558b",weight:1.35,opacity:.9,interactive:false
        }).addTo(labelLayer);
        L.marker(map.layerPointToLatLng(labelPoint),{
          interactive:false,keyboard:false,
          icon:L.divIcon({
            className:"village-label-wrap "+side,
            html:'<span class="village-label">'+escapeHtml(item.name)+'</span>',
            iconSize:[labelW,labelH],iconAnchor:isLeft?[0,labelH/2]:[labelW,labelH/2]
          })
        }).addTo(labelLayer);
      });
    });
  }
  function redrawMap() {
    if(layer)layer.remove();
    if(labelLayer)labelLayer.remove();
    const districtFeatures=selectedDistrict==="all"?geojson.features:geojson.features.filter(f=>(f.properties?.kecamatan||"")===selectedDistrict);
    layer=L.geoJSON({...geojson,features:districtFeatures},{style:styleFeature,onEachFeature}).addTo(map);
    if(!selectedCode&&districtFeatures.length)map.fitBounds(layer.getBounds(),{padding:[28,28]});
    else {
      const feature=featuresByCode[selectedCode];
      if(feature)map.fitBounds(L.geoJSON(feature).getBounds(),{padding:[60,60],maxZoom:13});
    }
    map.whenReady(()=>setTimeout(drawOutsideLabels,80));
  }
  function populateYears() {
    const years=[...new Set(allRows.map(r=>r.Tahun).filter(Boolean))].sort((a,b)=>b-a);
    const select=$("yearFilter"); select.innerHTML="";
    years.forEach(year=>{const option=document.createElement("option");option.value=String(year);option.textContent=String(year);select.appendChild(option);});
    select.value=String(years.includes(num(cfg.YEAR))?num(cfg.YEAR):years[0]);
  }
  async function init() {
    try {
      $("appTitle").textContent="DASHBOARD PETA POSYANDU";
      [allRows,geojson]=await Promise.all([
        loadRows(),
        fetch(cfg.GEOJSON_URL).then(r=>{if(!r.ok)throw new Error("GeoJSON kelurahan tidak dapat dimuat.");return r.json();})
      ]);
      populateYears();
      const sheetUrl=String(cfg.SHEET_CSV_URL||"");
      $("dataStatus").textContent=sheetUrl.includes("docs.google.com")?"Data Google Sheets":"Data sumber dashboard";
      map=L.map("map",{scrollWheelZoom:false,zoomControl:true});
      map.on("zoomend moveend",()=>drawOutsideLabels());
      L.tileLayer("https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=cb1_5ngd_1_a14066f0d70a17b3a69ae5cb",{
        attribution:'&copy; OpenStreetMap &copy; CARTO',subdomains:"abcd",maxZoom:19
      }).addTo(map);
      redrawMap(); updateCards();
      $("yearFilter").addEventListener("change",()=>{redrawMap();updateCards();});
      $("monthFilter").addEventListener("change",()=>{redrawMap();updateCards();});
      $("mapMetric").addEventListener("change",redrawMap);
      $("districtFilter").addEventListener("change",()=>{selectedDistrict=$("districtFilter").value;selectedCode=null;redrawMap();updateCards();});
      $("resetBtn").addEventListener("click",()=>{selectedCode=null;selectedDistrict="all";$("districtFilter").value="all";redrawMap();updateCards();});
      window.addEventListener("resize",()=>map.invalidateSize());
      if(cfg.REFRESH_MINUTES>0&&cfg.SHEET_CSV_URL) {
        setInterval(async()=>{
          try{allRows=await loadRows();redrawMap();updateCards();$("dataStatus").textContent="Data diperbarui "+new Date().toLocaleTimeString("id-ID");}
          catch(error){console.error(error);}
        },cfg.REFRESH_MINUTES*60000);
      }
    } catch(error) {
      console.error(error); $("dataStatus").textContent="Gagal memuat";
      $("map").innerHTML='<div class="error">'+error.message+'</div>';
    }
  }
  init();
})();