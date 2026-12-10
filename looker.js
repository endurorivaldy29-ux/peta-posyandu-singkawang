(() => {
  const cfg = window.APP_CONFIG;
  const $ = id => document.getElementById(id);
  const fields = ["Ditimbang","Tidak_Ditimbang","Stunting","Gizi Kurang","Gizi Buruk"];
  const fmt = n => (Number(n)||0).toLocaleString("id-ID");
  const num = v => { const n=Number(String(v ?? "0").replace(",", ".")); return Number.isFinite(n)?n:0; };
  let allRows=[], geojson, map, layer, selectedCode=null, featuresByCode={};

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
    return allRows.filter(r=>r.Tahun===year&&(month==="all"||r.Bulan===num(month))&&(!code||r.kode_desa===code));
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
    $("selectedPill").textContent=feature?(feature.properties.kelurahan||feature.properties.nama_objek||"Kelurahan terpilih"):"Seluruh Kota";
  }
  function colorFor(value,max) {
    const t=max>0?Math.max(0,Math.min(1,value/max)):0;
    const colors=["#e8f5fb","#b9e1f0","#79c7df","#299bc5","#07558b"];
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
  function onEachFeature(feature,lyr) {
    const p=feature.properties, code=String(p.kode_desa||"");
    featuresByCode[code]=feature;
    lyr.bindTooltip((p.kelurahan||p.nama_objek||"Kelurahan")+" · "+(p.kecamatan||""),{sticky:true});
    lyr.on("click",()=>{
      selectedCode=selectedCode===code?null:code;
      redrawMap(); updateCards();
    });
  }
  function redrawMap() {
    if(layer)layer.remove();
    layer=L.geoJSON(geojson,{style:styleFeature,onEachFeature}).addTo(map);
    if(!selectedCode)map.fitBounds(layer.getBounds(),{padding:[18,18]});
    else {
      const feature=featuresByCode[selectedCode];
      if(feature)map.fitBounds(L.geoJSON(feature).getBounds(),{padding:[35,35],maxZoom:13});
    }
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
      L.tileLayer("https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=cb1_5ngd_1_a14066f0d70a17b3a69ae5cb",{
        attribution:'&copy; OpenStreetMap &copy; CARTO',subdomains:"abcd",maxZoom:19
      }).addTo(map);
      redrawMap(); updateCards();
      $("yearFilter").addEventListener("change",()=>{redrawMap();updateCards();});
      $("monthFilter").addEventListener("change",()=>{redrawMap();updateCards();});
      $("mapMetric").addEventListener("change",redrawMap);
      $("resetBtn").addEventListener("click",()=>{selectedCode=null;redrawMap();updateCards();});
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