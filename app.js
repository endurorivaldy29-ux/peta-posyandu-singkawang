(() => {
  const cfg = window.APP_CONFIG;
  const $ = id => document.getElementById(id);
  const months = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  const fields = ["Ditimbang","Tidak_Ditimbang","Stunting","Gizi Kurang","Gizi Buruk"];
  const fmt = n => (Number(n)||0).toLocaleString("id-ID");
  const num = v => { const n = Number(String(v ?? "0").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
  let allRows = [], geojson, map, layer, selectedCode = null, trendChart, nutritionChart, featuresByCode = {};
  const metricName = k => k === "Gizi Kurang" ? "Gizi Kurang" : k;
  function normalizeRow(r) {
    const x = {...r};
    x.kode_desa = String(x.kode_desa || "").trim();
    x.Kelurahan = String(x.Kelurahan || "").trim();
    x.Kecamatan = String(x.Kecamatan || "").trim();
    x.Bulan = num(x.Bulan); x.Tahun = num(x.Tahun || cfg.YEAR);
    fields.forEach(k => x[k] = num(x[k]));
    x.Posyandu = String(x.Posyandu || "").trim();
    return x;
  }
  async function loadRows() {
    const url = cfg.SHEET_CSV_URL && cfg.SHEET_CSV_URL.trim() ? cfg.SHEET_CSV_URL.trim() : cfg.SAMPLE_CSV_URL;
    const res = await fetch(url, {cache:"no-store"});
    if (!res.ok) throw new Error("Tidak dapat membaca data CSV ("+res.status+"). Periksa URL Google Sheets dan akses publiknya.");
    const csv = await res.text();
    const parsed = Papa.parse(csv, {header:true, skipEmptyLines:true});
    if (parsed.errors.length) console.warn("Peringatan CSV:", parsed.errors.slice(0,3));
    const rows = parsed.data.map(normalizeRow).filter(r => r.kode_desa && r.Kelurahan);
    if (!rows.length) throw new Error("Data kosong atau nama kolom tidak sesuai. Periksa header pada Google Sheets.");
    return rows;
  }
  function filteredRows(code=selectedCode) {
    const year = num($("yearFilter").value || cfg.YEAR), month = $("monthFilter").value;
    return allRows.filter(r => r.Tahun === year && (month === "all" || r.Bulan === num(month)) && (!code || r.kode_desa === code));
  }
  function summarize(rows) {
    const out = Object.fromEntries(fields.map(k => [k,0]));
    const pos = new Set();
    rows.forEach(r => { fields.forEach(k => out[k] += r[k]); if (r.Posyandu) pos.add(r.kode_desa+"|"+r.Posyandu); });
    out.posyandu = pos.size;
    return out;
  }
  function byKelurahan() {
    const m = new Map();
    filteredRows(null).forEach(r => {
      if (!m.has(r.kode_desa)) m.set(r.kode_desa, {kode_desa:r.kode_desa,Kelurahan:r.Kelurahan,Kecamatan:r.Kecamatan,...Object.fromEntries(fields.map(k=>[k,0])),pos:new Set()});
      const o=m.get(r.kode_desa); fields.forEach(k=>o[k]+=r[k]); if(r.Posyandu)o.pos.add(r.Posyandu);
    });
    return [...m.values()].map(o=>({...o,posyandu:o.pos.size}));
  }
  function setText(id, value) { $(id).textContent = value; }
  function updateKPIs(summary) {
    setText("kpiDitimbang",fmt(summary.Ditimbang)); setText("kpiTidak",fmt(summary.Tidak_Ditimbang));
    setText("kpiStunting",fmt(summary.Stunting)); setText("kpiKurang",fmt(summary["Gizi Kurang"])); setText("kpiBuruk",fmt(summary["Gizi Buruk"]));
    setText("dDitimbang",fmt(summary.Ditimbang)); setText("dTidak",fmt(summary.Tidak_Ditimbang));
    setText("dStunting",fmt(summary.Stunting)); setText("dKurang",fmt(summary["Gizi Kurang"])); setText("dBuruk",fmt(summary["Gizi Buruk"])); setText("dPosyandu",fmt(summary.posyandu));
  }
  function updateDetail() {
    const rows=filteredRows(), s=summarize(rows), f=selectedCode && featuresByCode[selectedCode];
    updateKPIs(s);
    if(f) {
      const p=f.properties; setText("detailTitle",p.kelurahan || p.nama_objek || "Kelurahan terpilih");
      setText("detailSub",p.kecamatan || "Kota Singkawang"); setText("selectedPill",p.kelurahan || "Terpilih");
    } else {
      setText("detailTitle","Seluruh Kota Singkawang"); setText("detailSub","Gabungan seluruh kelurahan"); setText("selectedPill","Seluruh Kota");
    }
    const month=$("monthFilter").value;
    $("detailNote").textContent = month==="all"
      ? "Perhatian: “Semua bulan” menjumlahkan catatan bulanan Januari–Desember yang tersedia. Nilai tersebut bukan jumlah individu unik. Pilih satu bulan untuk melihat capaian bulan tertentu."
      : "Data untuk "+months[num(month)-1]+". Angka merupakan penjumlahan baris Posyandu pada periode terpilih.";
    updateCharts(); updateTable();
  }
  function colorFor(value,max) {
    const t=max>0?Math.max(0,Math.min(1,value/max)):0;
    const colors=["#e8f3ed","#c8e4d8","#9bcdb9","#64a98f","#267b68"];
    return colors[Math.min(4,Math.floor(t*5))];
  }
  function styleFeature(feature) {
    const code=String(feature.properties.kode_desa || "");
    const row=byKelurahan().find(x=>x.kode_desa===code);
    const metric=$("mapMetric").value, vals=byKelurahan().map(x=>x[metric]||0), max=Math.max(1,...vals);
    const value=row?row[metric]:0, selected=code===selectedCode;
    return {color:selected?"#e58c3e":"#477c70",weight:selected?4:1.4,opacity:1,fillColor:selected?"#f0a75d":colorFor(value,max),fillOpacity:selected?0.88:0.72};
  }
  function onEachFeature(feature, lyr) {
    const p=feature.properties, code=String(p.kode_desa||"");
    featuresByCode[code]=feature;
    lyr.bindTooltip((p.kelurahan||p.nama_objek||"Kelurahan")+" · "+(p.kecamatan||""),{sticky:true});
    lyr.on("click",()=>{selectedCode=selectedCode===code?null:code; redrawMap(); updateDetail();});
  }
  function redrawMap() {
    if(layer) layer.remove();
    layer=L.geoJSON(geojson,{style:styleFeature,onEachFeature}).addTo(map);
    if(!selectedCode) map.fitBounds(layer.getBounds(),{padding:[18,18]});
    else {
      const target=featuresByCode[selectedCode];
      if(target) {
        const b=L.geoJSON(target).getBounds();
        map.fitBounds(b,{padding:[35,35],maxZoom:13});
      }
    }
  }
  function updateCharts() {
    const rows=filteredRows(), code=selectedCode;
    const monthly=months.map((m,i)=>{
      const v=allRows.filter(r=>r.Tahun===num($("yearFilter").value||cfg.YEAR)&&r.Bulan===i+1&&(!code||r.kode_desa===code));
      return {label:m.slice(0,3),ditimbang:v.reduce((a,r)=>a+r.Ditimbang,0),tidak:v.reduce((a,r)=>a+r.Tidak_Ditimbang,0)};
    });
    const ctx=$("trendChart");
    if(trendChart)trendChart.destroy();
    trendChart=new Chart(ctx,{type:"line",data:{labels:monthly.map(x=>x.label),datasets:[
      {label:"Ditimbang",data:monthly.map(x=>x.ditimbang),borderColor:"#147d6c",backgroundColor:"#147d6c20",tension:.3,fill:true},
      {label:"Tidak ditimbang",data:monthly.map(x=>x.tidak),borderColor:"#e7a15c",backgroundColor:"#e7a15c18",tension:.3,fill:true}
    ]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:"bottom",labels:{usePointStyle:true,boxWidth:7,font:{size:10}}}},scales:{x:{grid:{display:false}},y:{beginAtZero:true,ticks:{font:{size:9}}}}}});
    const s=summarize(rows);
    if(nutritionChart)nutritionChart.destroy();
    nutritionChart=new Chart($("nutritionChart"),{type:"doughnut",data:{labels:["Stunting","Gizi kurang","Gizi buruk"],datasets:[{data:[s.Stunting,s["Gizi Kurang"],s["Gizi Buruk"]],backgroundColor:["#1c806e","#e8ad68","#c96f61"],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,cutout:"65%",plugins:{legend:{position:"bottom",labels:{usePointStyle:true,boxWidth:8,font:{size:10}}}}}});
  }
  function updateTable() {
    const q=$("searchKel").value.toLowerCase(), body=$("kelTable"); body.innerHTML="";
    byKelurahan().filter(x=>(x.Kelurahan+" "+x.Kecamatan).toLowerCase().includes(q)).sort((a,b)=>a.Kelurahan.localeCompare(b.Kelurahan,"id")).forEach(x=>{
      const tr=document.createElement("tr"); if(x.kode_desa===selectedCode)tr.style.background="#fff5e9";
      [x.Kelurahan,x.Kecamatan,fmt(x.Ditimbang),fmt(x.Tidak_Ditimbang),fmt(x.Stunting),fmt(x["Gizi Kurang"]),fmt(x["Gizi Buruk"])].forEach(v=>{const td=document.createElement("td");td.textContent=v;tr.appendChild(td);});
      tr.addEventListener("click",()=>{selectedCode=selectedCode===x.kode_desa?null:x.kode_desa;redrawMap();updateDetail();});
      body.appendChild(tr);
    });
  }
  async function init() {
    $("appTitle").textContent=cfg.APP_TITLE;
    try {
      [allRows,geojson]=await Promise.all([loadRows(),fetch(cfg.GEOJSON_URL).then(r=>{if(!r.ok)throw new Error("GeoJSON tidak dapat dimuat.");return r.json();})]);
      const gCodes=new Set(geojson.features.map(f=>String(f.properties.kode_desa||"")));
      const dCodes=new Set(allRows.map(r=>r.kode_desa));
      const missing=[...dCodes].filter(c=>!gCodes.has(c));
      if(missing.length)console.warn("Kode kelurahan pada data yang tidak cocok dengan GeoJSON:",missing);
      $("dataStatus").textContent=cfg.SHEET_CSV_URL?"Data Google Sheets":"Data contoh lokal";
      map=L.map("map",{scrollWheelZoom:false,zoomControl:true});
      L.tileLayer("https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=cb1_5ngd_1_a14066f0d70a17b3a69ae5cb",{attribution:'&copy; OpenStreetMap &copy; CARTO',subdomains:"abcd",maxZoom:19}).addTo(map);
      redrawMap(); updateDetail();
      $("monthFilter").addEventListener("change",()=>{redrawMap();updateDetail();});
      $("yearFilter").addEventListener("change",()=>{redrawMap();updateDetail();});
      $("mapMetric").addEventListener("change",redrawMap);
      $("resetBtn").addEventListener("click",()=>{selectedCode=null;redrawMap();updateDetail();});
      $("searchKel").addEventListener("input",updateTable);
      if(cfg.REFRESH_MINUTES>0 && cfg.SHEET_CSV_URL) setInterval(async()=>{try{allRows=await loadRows();redrawMap();updateDetail();$("dataStatus").textContent="Sheets · diperbarui "+new Date().toLocaleTimeString("id-ID");}catch(e){console.error(e);}},cfg.REFRESH_MINUTES*60000);
    } catch(e) {
      console.error(e); $("dataStatus").textContent="Gagal memuat";
      $("map").innerHTML='<div class="error">'+e.message+'</div>';
    }
  }
  init();
})();
