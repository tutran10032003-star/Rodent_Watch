/* Rodent Watch data-backed dashboard layer
   Historical evidence, live NYC 311 + Open-Meteo, transparent policy, and Pip tabs.
*/
(function(){
"use strict";
const $ = id => document.getElementById(id);
const fmt = n => (n==null||n===""||!Number.isFinite(Number(n))) ? "—" : Number(n).toLocaleString("en-US");
const esc = s => String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = v => { const n=Number(String(v==null?"":v).trim()); return String(v==null?"":v).trim()!=="" && Number.isFinite(n) ? n : null; };
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const SHEET_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTahBf16BuedRZu68hoWHtL47N6PUjn49oSouvWqoatGfdoniS5sEiTK74SRhIhQjdEzn2bKd-QXgbq/pub?gid=76265041&single=true&output=csv";
const NYC_311 = "https://data.cityofnewyork.us/resource/erm2-nwe9.json";
const OPEN_METEO = "https://api.open-meteo.com/v1/forecast?latitude=40.7128&longitude=-74.006&daily=temperature_2m_max&forecast_days=1&timezone=America%2FNew_York";
const LEVELS = ["Watch","Medium","High"];
const STATE = {evidence:null, baseline:[], sheet:[], live7:null, live28:null, weather:null, decision:null, loadedAt:null, errors:[],dataThrough:null};
window.RW_STATE = STATE;

function parseCSV(input){
  const rows=[]; let row=[], cell="", quoted=false;
  for(let i=0;i<input.length;i++){
    const c=input[i];
    if(quoted){
      if(c==='"' && input[i+1]==='"'){cell+='"';i++;}
      else if(c==='"') quoted=false;
      else cell+=c;
    }else if(c==='"') quoted=true;
    else if(c===","){row.push(cell);cell="";}
    else if(c==="\n" || c==="\r"){
      if(c==="\r" && input[i+1]==="\n") i++;
      row.push(cell);cell="";rows.push(row);row=[];
    }else cell+=c;
  }
  if(cell!=="" || row.length){row.push(cell);rows.push(row);}
  const headers=(rows.shift()||[]).map(x=>x.trim().toLowerCase());
  return rows.filter(r=>r.some(x=>String(x).trim()!=="")).map(r=>{
    const o={}; headers.forEach((h,i)=>o[h]=(r[i]||"").trim()); return o;
  });
}
function normBoard(raw){
  const s=String(raw||"").trim().toUpperCase();
  let m=s.match(/^(\d{1,2})\s+(MANHATTAN|BRONX|BROOKLYN|QUEENS|STATEN ISLAND)$/);
  if(m) return m[2]+" "+m[1].padStart(2,"0");
  m=s.match(/^(MANHATTAN|BRONX|BROOKLYN|QUEENS|STATEN ISLAND)\s+(\d{1,2})$/);
  return m ? m[1]+" "+m[2].padStart(2,"0") : s;
}
function provenanceDeclared(ev){const m=(ev&&ev.meta)||{};return m.generated_by==="build_evidence.py"&&!!m.source_file&&!!m.source_sha256;}
async function requestWithRetry(url, readBody){
  let lastError=null;
  for(let attempt=0;attempt<3;attempt++){
    try{
      const response=await fetch(url,{cache:"no-store"});
      if(!response.ok){
        const error=new Error("HTTP "+response.status+" while loading "+url.split("?")[0]);
        if(response.status!==429&&response.status<500)throw error;
        lastError=error;
      }else{
        return await readBody(response);
      }
    }catch(error){
      if(error.message&&/^HTTP 4\d\d/.test(error.message)&&!/^HTTP 429/.test(error.message))throw error;
      lastError=error;
    }
    if(attempt<2)await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
  }
  throw lastError||new Error("Request failed: "+url.split("?")[0]);
}
async function getText(url){return requestWithRetry(url,response=>response.text());}
async function getJSON(url){return requestWithRetry(url,response=>response.json());}
async function latestRodentTime(){
  const params=new URLSearchParams({
    "$select":"created_date",
    "$where":"complaint_type='Rodent'",
    "$order":"created_date DESC",
    "$limit":"1"
  });
  const rows=await getJSON(NYC_311+"?"+params.toString());
  if(!rows[0]||!rows[0].created_date)throw new Error("Could not read a current-year published NYC 311 rodent timestamp.");
  return String(rows[0].created_date).slice(0,19);
}
// The timestamp from NYC 311 has no time zone (New York wall-clock time). "Z" is used here only as a
// DST-free carrier, so subtracting N x 24h gives the same wall-clock time N calendar days earlier.
// The returned string has no "Z"; no assumption is made that the source is UTC.
function minusDays(iso,days){
  return new Date(new Date(iso+"Z").getTime()-days*86400000).toISOString().slice(0,19);
}
async function complaintCounts(days,endIso){
  const startIso=minusDays(endIso,days);
  const params=new URLSearchParams({
    "$select":"community_board,count(*) as n",
    "$where":"complaint_type='Rodent' AND created_date > '"+startIso+"' AND created_date <= '"+endIso+"'",
    "$group":"community_board",
    "$limit":"200"
  });
  const rows=await getJSON(NYC_311+"?"+params.toString());
  const out={};
  rows.forEach(r=>{
    const board=normBoard(r.community_board);
    if(board)out[board]=(out[board]||0)+Number(r.n||0);
  });
  return out;
}

const LIVE_MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const LIVE_DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
let liveRefreshTimer=null,liveRefreshSequence=0;
function liveWhere(excludeKey){
  const clauses=["complaint_type='Rodent'"];
  const f=filterState;
  if(f.month&&excludeKey!=="month")clauses.push("date_extract_m(created_date)="+(LIVE_MONTHS.indexOf(f.month)+1));
  if(f.type&&excludeKey!=="type")clauses.push("descriptor='"+String(f.type).replace(/'/g,"''")+"'");
  if(f.borough&&excludeKey!=="borough")clauses.push("borough='"+String(f.borough).replace(/'/g,"''")+"'");
  if(f.weekday&&excludeKey!=="weekday")clauses.push("date_extract_dow(created_date)="+LIVE_DAYS.indexOf(f.weekday));
  if(f.board&&excludeKey!=="board"){
    const m=String(f.board).match(/^(MANHATTAN|BRONX|BROOKLYN|QUEENS|STATEN ISLAND) (\d{2})$/);
    if(m)clauses.push("community_board='"+m[2]+" "+m[1]+"'");
  }
  return clauses.join(" AND ");
}
async function liveAggregate(select,group,excludeKey,limit=500){
  const params=new URLSearchParams({"$select":select,"$where":liveWhere(excludeKey),"$group":group,"$limit":String(limit)});
  return getJSON(NYC_311+"?"+params.toString());
}
async function liveCountAll(){
  const params=new URLSearchParams({"$select":"count(*) as n","$where":liveWhere(null)});
  const rows=await getJSON(NYC_311+"?"+params.toString());
  return Number(rows?.[0]?.n||0);
}
function setLiveStatus(state,message,updatedAt){
  const el=$("liveDataStatus");
  if(!el)return;
  el.dataset.state=state;
  el.textContent=message;
  el.title=updatedAt?"Last successful API refresh: "+updatedAt.toLocaleString():"NYC Open Data API";
  el.style.color=state==="live"?"#2f6d35":state==="loading"?"#89621d":"#a43e32";
}
function scheduleLiveAnalyticsRefresh(){
  if(liveRefreshTimer)clearTimeout(liveRefreshTimer);
  liveRefreshTimer=setTimeout(()=>refreshLiveAnalytics(false),300);
}
async function refreshLiveAnalytics(manual){
  if(!STATE.evidence)return;
  const sequence=++liveRefreshSequence;
  setLiveStatus("loading",manual?"Refreshing NYC 311…":"Updating live NYC 311…");
  const button=$("refreshLiveBtn");
  if(button){button.disabled=true;button.textContent="Refreshing…";}
  try{
    const latest=await latestRodentTime();
    const [total,typeRows,monthRows,boroughRows,weekdayRows,boardRows,boardMonthRows]=await Promise.all([
      liveCountAll(),
      liveAggregate("descriptor,count(*) as n","descriptor","type",100),
      liveAggregate("date_extract_m(created_date) as month,count(*) as n","date_extract_m(created_date)","month",12),
      liveAggregate("borough,count(*) as n","borough","borough",20),
      liveAggregate("date_extract_dow(created_date) as weekday,count(*) as n","date_extract_dow(created_date)","weekday",7),
      liveAggregate("community_board,count(*) as n","community_board","board",100),
      liveAggregate("community_board,date_extract_m(created_date) as month,count(*) as n","community_board,date_extract_m(created_date)","board",1000)
    ]);
    if(sequence!==liveRefreshSequence)return;
    const byMonth=Array(12).fill(0);
    monthRows.forEach(r=>{const i=Number(r.month)-1;if(i>=0&&i<12)byMonth[i]=Number(r.n||0);});
    const byWeek=Array(7).fill(0);
    weekdayRows.forEach(r=>{const i=Number(r.weekday);if(i>=0&&i<7)byWeek[i]=Number(r.n||0);});
    const byType=typeRows.filter(r=>r.descriptor).sort((a,b)=>Number(b.n)-Number(a.n));
    const byBorough=boroughRows.filter(r=>r.borough&&r.borough!=="Unspecified").sort((a,b)=>Number(b.n)-Number(a.n));
    const boardMap={};
    boardRows.forEach(r=>{const b=normBoard(r.community_board);if(b)boardMap[b]=Number(r.n||0);});
    const boardMonthly={};
    boardMonthRows.forEach(r=>{
      const b=normBoard(r.community_board),m=Number(r.month)-1;
      if(!b||m<0||m>11)return;
      if(!boardMonthly[b])boardMonthly[b]=Array(12).fill(0);
      boardMonthly[b][m]=Number(r.n||0);
    });
    RAW_DATA.totalRecords=total;
    RAW_DATA.types=byType.map(r=>r.descriptor);
    RAW_DATA.typeValues=byType.map(r=>Number(r.n||0));
    RAW_DATA.monthValues=byMonth;
    RAW_DATA.monthPooled=byMonth;
    RAW_DATA.boroughs=byBorough.map(r=>r.borough);
    RAW_DATA.boroughShares=Object.fromEntries(byBorough.map(r=>[r.borough,total?Number(r.n)/total:0]));
    RAW_DATA.weekdayAvg=byWeek;
    RAW_DATA.weekdays=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
    RAW_DATA.boards=RAW_DATA.boards.map(b=>({...b,total:boardMap[b.board]||0,monthly:boardMonthly[b.board]||Array(12).fill(0)}));
    RAW_DATA.boardTotals=boardMap;
    STATE.liveAnalytics={loadedAt:new Date(),dataThrough:latest,total,types:byType,months:byMonth,boroughs:byBorough,weekdays:byWeek,boards:boardMap,boardMonthly};
    STATE.dataThrough=latest;
    if(charts.type){charts.type.data.labels=RAW_DATA.types;charts.type.data.datasets[0].data=RAW_DATA.typeValues;charts.type.update();}
    if(charts.monthly){charts.monthly.data.datasets[0].data=byMonth;charts.monthly.update();}
    if(charts.season){charts.season.data.datasets[0].data=byMonth;charts.season.update();}
    if(charts.borough){charts.borough.data.labels=RAW_DATA.boroughs.map(b=>b==="STATEN ISLAND"?"STATEN ISL.":b);charts.borough.data.datasets[0].data=byBorough.map(r=>Number(r.n||0));charts.borough.update();}
    if(charts.weekday){charts.weekday.data.labels=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];charts.weekday.data.datasets[0].data=[byWeek[1],byWeek[2],byWeek[3],byWeek[4],byWeek[5],byWeek[6],byWeek[0]];charts.weekday.update();}
    if(charts.crew){charts.crew.data.labels=RAW_DATA.boards.map(b=>b.board);charts.crew.data.datasets[0].data=RAW_DATA.boards.map(b=>b.total);charts.crew.update();}
    if(window.boardMonitorChart){
      const rows=RAW_DATA.boards.filter(b=>!filterState.borough||b.borough===filterState.borough).sort((a,b)=>(filterState.month?b.monthly[LIVE_MONTHS.indexOf(filterState.month)]-a.monthly[LIVE_MONTHS.indexOf(filterState.month)]:b.total-a.total));
      window.boardMonitorChart.data.labels=rows.map(b=>b.board);
      window.boardMonitorChart.data.datasets[0].data=rows.map(b=>filterState.month?b.monthly[LIVE_MONTHS.indexOf(filterState.month)]:b.total);
      window.boardMonitorChart.update();
    }
    const boardTitle=$("boardMonitorTitle");
    if(boardTitle)boardTitle.textContent=filterState.month?"Live NYC 311 complaints by Board · "+filterState.month:"Live NYC 311 complaints by Community Board";
    const boardMonitorCaption=$("boardMonitorNote");
    if(boardMonitorCaption)boardMonitorCaption.textContent="Live NYC 311 complaint counts from the API. Mean/week, P75 and P90 remain historical baseline metrics.";
    const label="LIVE · updated "+new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
    setLiveStatus("live",label,STATE.liveAnalytics.loadedAt);
    const latestNote=$("liveDataNote");
    if(latestNote)latestNote.textContent="Live NYC Open Data · "+fmt(total)+" Rodent complaints matching current filters · latest published record "+latest+" · refreshed "+STATE.liveAnalytics.loadedAt.toLocaleString();
    if($("kpiRecords"))$("kpiRecords").textContent=fmt(total);
    if($("kpiRecordsNote"))$("kpiRecordsNote").textContent="Live NYC 311 API · latest published record "+latest;
    if($("kpiCategories"))$("kpiCategories").textContent=String(filterState.type?1:RAW_DATA.types.length);
    if($("kpiCategoriesNote"))$("kpiCategoriesNote").textContent=filterState.type||"Live descriptors";
    if($("kpiResBoards"))$("kpiResBoards").textContent=String(filterState.board?1:RAW_DATA.boards.filter(b=>!filterState.borough||b.borough===filterState.borough).length);
    if($("kpiResBoardsNote"))$("kpiResBoardsNote").textContent=filterState.borough||"All five boroughs · live";
    const noteTexts={
      type:"Live NYC 311 descriptor totals. Each chart excludes its own selected filter and respects the other active filters.",
      month:"Live NYC 311 complaint totals by calendar month (all available years). Click a month to filter.",
      weekday:"Live NYC 311 complaint totals by weekday (Mon–Sun). Click a day to filter.",
      borough:"Live NYC 311 complaint totals by Borough. Click a bar to filter.",
      board:"Live NYC 311 complaint totals by Community Board. Historical P75/P90 thresholds remain a separate baseline."
    };
    const noteMap=[["#panel-types .legend-note",noteTexts.type],["#panel-monthly .legend-note",noteTexts.month],["#panel-borough .legend-note",noteTexts.borough]];
    noteMap.forEach(([sel,txt])=>{const el=document.querySelector(sel);if(el)el.textContent=txt;});
    const weekdayNote=$("weekdayChart")?.closest(".panel")?.querySelector(".legend-note");
    if(weekdayNote)weekdayNote.textContent=noteTexts.weekday;
    const boardNote=$("boardMonitorNote");
    if(boardNote)boardNote.textContent="Live NYC 311 Board totals. Select a Borough or Board to narrow the results; historical P75/P90 thresholds are separate.";
    const monthlyHead=$("panel-monthly")?.querySelector("h2");
    if(monthlyHead)monthlyHead.textContent="Live complaints trend";
    const seasonHead=$("seasonChart")?.closest(".panel")?.querySelector("h2");
    if(seasonHead)seasonHead.textContent="Live monthly complaint pattern";
    const weekdayHead=$("weekdayChart")?.closest(".panel")?.querySelector("h2");
    if(weekdayHead)weekdayHead.textContent="Live complaints by weekday";
    const header=$("page-analytics")?.querySelector(".page-head p");
    if(header)header.textContent="Live NYC 311 data. Every chart cross-filters through the API; historical threshold baselines are labelled separately.";
    const evidenceAlert=$("dynamicAlerts");
    if(evidenceAlert)evidenceAlert.innerHTML='<div class="alert green"><div>✓</div><div><b>Live NYC 311 connected</b>'+fmt(total)+' Rodent complaints match the current filters. Latest published record: '+esc(latest)+'. Refreshed '+esc(STATE.liveAnalytics.loadedAt.toLocaleString())+'.</div></div><div class="alert"><div>i</div><div><b>Historical thresholds remain historical</b>Board P75/P90 values come from the separate 105-week baseline; they are not live counts.</div></div><div class="alert"><div>!</div><div><b>Operational inputs</b>Sheet fields are fictional coursework assumptions, not verified field records.</div></div>';
    renderBoardAndFieldTables();
    if(manual&&$("decisionStatus"))$("decisionStatus").insertAdjacentHTML("afterbegin",'<div class="evidence-good">NYC 311 live analytics refreshed successfully at '+esc(STATE.liveAnalytics.loadedAt.toLocaleString())+'.</div>');
  }catch(error){
    if(sequence!==liveRefreshSequence)return;
    STATE.liveAnalyticsError=error.message||String(error);
    setLiveStatus("error","LIVE DATA ERROR · snapshot shown");
    const note=$("liveDataNote");
    if(note)note.textContent="NYC 311 live refresh failed: "+STATE.liveAnalyticsError+". Displayed charts may be the saved historical snapshot; they are not live.";
    const alert=$("dynamicAlerts");
    if(alert)alert.insertAdjacentHTML("afterbegin",'<div class="alert red"><div>!</div><div><b>Live API refresh failed</b>'+esc(STATE.liveAnalyticsError)+'. Do not treat the displayed historical charts as live data.</div></div>');
  }finally{
    if(sequence===liveRefreshSequence&&button){button.disabled=false;button.textContent="↻ Refresh live data";}
  }
}

function shiftLevel(level,delta){
  return LEVELS[Math.max(0,Math.min(2,LEVELS.indexOf(level)+delta))];
}
function etNow(){
  const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short",hour:"2-digit",minute:"2-digit",hour12:false}).formatToParts(new Date());
  const o={};parts.forEach(p=>o[p.type]=p.value);
  return {weekday:o.weekday,hour:Number(o.hour),minute:Number(o.minute),time:o.hour+":"+o.minute};
}
function loadHistoricalIntoDashboard(evidence, baseline){
  STATE.evidence=evidence;
  STATE.baseline=baseline;
  const byMonth=evidence.by_month||[];
  const byDesc=evidence.by_descriptor||[];
  const byWeek=evidence.by_weekday||[];
  const byBorough=evidence.by_borough||[];
  const boroShares={};
  byBorough.forEach(r=>{if(r.borough!=="Unspecified")boroShares[r.borough]=Number(r.pct)/100;});
  const baselineMap={};
  baseline.forEach(r=>baselineMap[normBoard(r.board_clean)]={mean:num(r.mean),p75:num(r.p75),p90:num(r.p90),weeks:num(r.weeks)});
  const totals=evidence.board_total||{};
  const boards=Object.keys(evidence.board_month||{}).sort().map(board=>({
    board:board,borough:(evidence.board_borough||{})[board]||board.split(" ").slice(0,-1).join(" "),
    total:Number(totals[board]||0),
    monthly:(evidence.board_month||{})[board]||[],
    mean:baselineMap[board] ? baselineMap[board].mean : null,
    p75:baselineMap[board] ? baselineMap[board].p75 : null,
    p90:baselineMap[board] ? baselineMap[board].p90 : null,
    weeks:baselineMap[board] ? baselineMap[board].weeks : null
  }));
  RAW_DATA.totalRecords=Number(evidence.meta.rows);
  RAW_DATA.residentialBoards=boards.length;
  RAW_DATA.months=MONTHS.slice();
  RAW_DATA.monthValues=byMonth.map(r=>Number(r.avg_per_year||0));
  RAW_DATA.monthPooled=byMonth.map(r=>Number(r.pooled_all_rows||0));
  RAW_DATA.monthValues=MONTHS.map((m,i)=>RAW_DATA.monthValues[i]||0);
  RAW_DATA.types=byDesc.map(r=>r.descriptor);
  RAW_DATA.typeValues=byDesc.map(r=>Number(r.count||0));
  RAW_DATA.weekdays=byWeek.map(r=>r.weekday.slice(0,3));
  RAW_DATA.weekdayAvg=byWeek.map(r=>Number(r.avg_per_day||0));
  RAW_DATA.boroughs=byBorough.filter(r=>r.borough!=="Unspecified").map(r=>r.borough);
  RAW_DATA.boroughShares=boroShares;
  RAW_DATA.boards=boards;
  RAW_DATA.boardTotals=totals;
  RAW_DATA.baselineWindow="01 Dec 2024 to 29 Nov 2026 (105 calendar weeks)";
  RAW_DATA.evidence=evidence;
  const note=$(".legend-note");
  const monthlyNote=document.querySelector("#panel-monthly .legend-note");
  if(monthlyNote) monthlyNote.textContent="Average complaints per complete year by month; December uses 6 complete years. Source: historical NYC 311.";
  const seasonalNote=document.querySelector("#page-analytics .grid2 .panel .alert.green");
  if(seasonalNote){
    const peak=byMonth.slice().sort((a,b)=>Number(b.avg_per_year)-Number(a.avg_per_year))[0];
    seasonalNote.innerHTML="<div>i</div><div><b>Seasonality is clearly visible</b>Average monthly complaints per complete year peak in "+MONTHS[Number(peak.month)-1]+" ("+fmt(peak.avg_per_year)+"). This is descriptive evidence, not proof of causation.</div>";
  }
  const analyticsIntro=document.querySelector("#page-analytics .page-head p");
  if(analyticsIntro)analyticsIntro.textContent="Explore historical descriptor, month, borough and weekday totals. Combined multi-filter intersections are not available in the saved aggregate snapshot, so the dashboard does not estimate them.";
  const header=document.querySelector("#page-boards .page-head p");
  if(header) header.textContent="Historical baselines for all 59 Community Boards. Sensitive-site and inspection fields appear only for the 8 operational Sheet rows and are fictional assumptions.";
  const boardPage=$("page-boards");
  const viewport=$("bmViewport");
  if(boardPage&&viewport){
    viewport.innerHTML=
      '<article class="panel" id="boardMonitorPanel" style="margin-bottom:14px;display:none">'+
        '<div class="panel-head"><h2 id="boardMonitorTitle">Complaints by Community Board</h2><span>Click a bar to select a Board</span></div>'+
        '<div class="chart-wrap bm-chart-wrap"><canvas id="boardMonitorChart"></canvas></div>'+
        '<p class="legend-note" id="boardMonitorNote">Monthly values follow the month selection in Complaint Analytics.</p>'+
      '</article>'+
      '<article class="panel"><div class="panel-head"><h2 id="bmGroupTitle">Community Boards by Borough</h2><span id="boardViewCount">59 boards</span></div>'+
      '<div id="boardGroups" class="board-groups"></div></article>';
    const boro=$("bmBoroughSelect"),boardSel=$("bmBoardSelect");
    if(boro)boro.addEventListener("change",e=>{
      filterState.borough=e.target.value||null;
      filterState.board=null;
      applyEvidenceFilters();
    });
    if(boardSel)boardSel.addEventListener("change",e=>{
      filterState.board=e.target.value||null;
      applyEvidenceFilters();
    });
    const reset=$("bmResetBtn");
    if(reset)reset.addEventListener("click",()=>{
      filterState.borough=null;filterState.board=null;
      applyEvidenceFilters();
    });
  }
  const actionBriefBtn=$("actionBriefBtn"),actionBriefModal=$("actionBriefModal");
  const closeActionBriefBtn=$("closeActionBriefBtn");
  const closeBrief=()=>{if(actionBriefModal)actionBriefModal.style.display="none";};
  if(actionBriefBtn&&actionBriefModal){
    actionBriefBtn.addEventListener("click",()=>{renderActionBrief();actionBriefModal.style.display="flex";});
    if(closeActionBriefBtn)closeActionBriefBtn.addEventListener("click",closeBrief);
    actionBriefModal.addEventListener("click",e=>{if(e.target===actionBriefModal)closeBrief();});
    document.addEventListener("keydown",e=>{if(e.key==="Escape")closeBrief();});
  }
  const goToTakeAction=()=>{
    if(actionBriefModal)actionBriefModal.style.display="none";
    if(typeof showPage==="function")showPage("response");
    window.scrollTo({top:0,behavior:"smooth"});
  };
  const takeActionBtn=$("takeActionBtn"),briefTakeActionBtn=$("actionBriefTakeActionBtn");
  const refreshLiveBtn=$("refreshLiveBtn");if(refreshLiveBtn)refreshLiveBtn.addEventListener("click",()=>refreshLiveAnalytics(true));
  if(takeActionBtn)takeActionBtn.addEventListener("click",goToTakeAction);
  if(briefTakeActionBtn)briefTakeActionBtn.addEventListener("click",goToTakeAction);
  const oldTypeCards=$("categoryKpis");
  if(oldTypeCards){
    const labels=["Rat Sighting","Condition Attracting Rodents","Signs of Rodents","Mouse Sighting","Rodent Bite - PCS Only"];
    const icons=["◉","⌂","⌖","◎","+"];
    oldTypeCards.innerHTML=byDesc.map((r,i)=>
      '<article class="kpi" data-type="'+esc(r.descriptor)+'"><div class="kpi-badge"><span style="font-size:25px">'+icons[i]+'</span></div><div class="kpi-body"><div class="kpi-value" id="catVal'+i+'">'+fmt(r.count)+'</div><div class="kpi-label">'+esc(r.descriptor)+'</div><div class="kpi-trend-row"><span class="kpi-delta">'+Number(r.pct).toFixed(1)+'% · Click to filter</span></div></div></article>'
    ).join("");
    oldTypeCards.querySelectorAll(".kpi[data-type]").forEach(card=>card.addEventListener("click",()=>toggleFilter("type",card.dataset.type)));
  }
  const typePanel=document.querySelector("#panel-types .legend-note");
  if(typePanel) typePanel.textContent="Descriptor distribution from 246,192 historical rodent records.";
  const overviewText=document.querySelector(".hero-copy p");
  if(overviewText) overviewText.textContent="Historical evidence and current public signals to support NYC rodent-control decisions. A person approves every deployment.";
  const kpiLabels=document.querySelectorAll("#overviewKpis .kpi-label");
  if(kpiLabels[0]) kpiLabels[0].textContent="Historical 311 complaints";
  if(kpiLabels[1]) kpiLabels[1].textContent="Community Boards";
  if(kpiLabels[2]) kpiLabels[2].textContent="Operational Sheet boards";
  if(kpiLabels[3]) kpiLabels[3].textContent="Complaint descriptors";
  const methodPage=$("page-method");
  if(methodPage){
    const text=methodPage.querySelector(".grid3 .panel");
    if(text){
      const lines=text.querySelectorAll(".metric-line b");
      if(lines[0])lines[0].textContent=fmt(evidence.meta.rows);
      if(lines[1])lines[1].textContent=String(boards.length);
      if(lines[2])lines[2].textContent=evidence.meta.date_min+" to "+evidence.meta.date_max;
    }
  }
  if(monthlyNote) monthlyNote.textContent="Average complaints per complete year by month. December uses six complete years.";
}
function addNavigationAndEvidencePage(){
  const side=$("sideNav"), mobile=$("mobileNav");
  if(side && !side.querySelector('[data-page="evidence"]')){
    const b=document.createElement("button");b.dataset.page="evidence";b.innerHTML='<span class="ico">▤</span>Evidence';side.appendChild(b);
    b.addEventListener("click",()=>showPage("evidence"));
  }
  if(mobile && !mobile.querySelector('[data-page="evidence"]')){
    const b=document.createElement("button");b.dataset.page="evidence";b.innerHTML="<span>▤</span>Evidence";mobile.appendChild(b);
    b.addEventListener("click",()=>showPage("evidence"));
  }
  if(!$("page-evidence")){
    const section=document.createElement("section");
    section.className="page";section.id="page-evidence";
    section.innerHTML=
      '<div class="page-head"><div><div class="eyebrow">Saved historical snapshot</div><h1>Evidence</h1><p>What the 311 dataset and saved analysis actually show — with dates, checks and limitations.</p></div><span class="pill gray">Historical · not live</span></div>'+
      '<div class="kpis" id="evidenceKpis"></div>'+
      '<div class="grid2"><article class="panel"><div class="panel-head"><h2>Annual 311 records</h2><span>2020–2026 · 2026 partial</span></div><div class="chart-wrap"><canvas id="evidenceYearChart"></canvas></div></article>'+
      '<article class="panel"><div class="panel-head"><h2>Complaint descriptors</h2><span>Historical distribution</span></div><div class="chart-wrap"><canvas id="evidenceDescriptorChart"></canvas></div></article></div>'+
      '<div class="grid2" style="margin-top:14px"><article class="panel"><div class="panel-head"><h2>Weather relationship</h2><span>Historical observations</span></div><div id="evidenceWeather"></div></article>'+
      '<article class="panel"><div class="panel-head"><h2>Validation checks</h2><span id="evidenceCheckStatus"></span></div><div id="evidenceChecks"></div></article></div>'+
      '<article class="panel" style="margin-top:14px"><div class="panel-head"><h2>Data provenance & limitations</h2><span>Read before using</span></div><div id="evidenceProvenance"></div></article>';
    const content=document.querySelector(".content"), footer=content?.querySelector(".footer");
    if(content) content.insertBefore(section,footer||null);
  }
  const style=document.createElement("style");
  style.textContent=
    ".err{background:#f8e9e6;border:1px solid #e8c7c1;border-radius:12px;padding:11px 13px;color:#8a3f36;font-size:12px;margin:8px 0}.pip-tabs{display:flex;gap:7px;flex-wrap:wrap;margin:12px 16px 8px}.pip-tab{border:1px solid var(--line);background:#f7f4e9;color:#43533b;border-radius:999px;padding:7px 12px;font-size:12px;font-weight:800}.pip-tab.active{background:#dce5c6;color:#2d4726;border-color:#78956a}.pip-tab-panel{padding:0 16px 14px}.pip-tab-panel p{margin:4px 0 8px;color:var(--muted);font-size:12px}.pip-tab-panel .suggestions{padding:0;margin:0}.pip-welcome{position:fixed;right:18px;bottom:76px;z-index:39;max-width:245px;background:#fffdf6;border:1px solid #d5ddc8;border-radius:15px;padding:10px 12px;box-shadow:0 8px 24px rgba(28,38,24,.18);color:#30402e;font-size:12px}.pip-welcome button{display:block;margin-top:7px;border:0;border-radius:999px;background:#5c8549;color:white;padding:6px 11px;font-weight:800}.evidence-kpi{padding:14px 16px}.evidence-kpi b{display:block;font:800 24px Manrope,sans-serif}.evidence-kpi span{font-size:12px;color:var(--muted)}.evidence-check{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);font-size:12px}.evidence-check:last-child{border:0}.evidence-warn{background:#fbf1df;border:1px solid #ead8b4;border-radius:12px;padding:11px 13px;color:#6b542d;font-size:12px;margin:8px 0}.evidence-good{background:#e6f0e1;border:1px solid #cfe0c7;border-radius:12px;padding:11px 13px;color:#3d6334;font-size:12px;margin:8px 0}.decision-table td{white-space:normal;vertical-align:top}.decision-table{min-width:880px}.status-line{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.muted-note{font-size:12px;color:var(--muted)}"+
    ".bm-chart-wrap{height:460px;min-height:320px;position:relative}.action-brief-list{display:grid;gap:8px}.action-brief-row{display:grid;grid-template-columns:1fr 1.1fr;gap:12px;padding:12px;border:1px solid #e0e7d8;border-radius:12px;background:#fffdf8}.action-brief-row>div{display:grid;align-content:start;gap:4px}.action-brief-row span,.action-brief-row small{font-size:11px;color:var(--muted)}.action-brief-row>div:last-child{justify-items:start}.action-brief-row .priority-pill{color:#426937}.action-brief-row .priority-pill.High{color:#994b40}.action-brief-row .priority-pill.Medium{color:#906523}@media(max-width:600px){.bm-chart-wrap{height:380px}.action-brief-row{grid-template-columns:1fr}.decision-table{min-width:780px}}.board-filter-controls{display:flex;gap:12px;flex-wrap:wrap;align-items:end}.board-filter-controls label{display:grid;gap:5px;font-size:11px;font-weight:800;color:#53634f}.board-filter-controls .pill-select{border:1px solid #d5ddc8;background:#fffdf8;box-shadow:none;border-radius:10px;min-width:170px}.board-groups{display:grid;gap:10px}.borough-group{background:rgba(255,253,248,.72);border:1px solid #dce3d3;border-radius:14px;overflow:hidden}.borough-group summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 15px;background:#edf2e7}.borough-group summary::-webkit-details-marker{display:none}.borough-name{font:800 13px Manrope,sans-serif;color:#31472d}.borough-meta{font-size:11px;color:#64735e}.board-card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:9px;padding:12px}.board-mini-card{display:grid;gap:3px;text-align:left;border:1px solid #dce3d4;border-radius:12px;background:#fffdf8;padding:12px;color:#29392b;transition:.15s}.board-mini-card:hover,.board-mini-card.selected{border-color:#729568;background:#f0f5e9;transform:translateY(-1px)}.board-mini-name{font:800 12px Manrope,sans-serif;color:#405b36}.board-mini-total{font:800 22px Manrope,sans-serif;line-height:1.15}.board-mini-caption{font-size:10px;color:#73806e}.board-mini-stats{display:flex;justify-content:space-between;gap:5px;border-top:1px solid #e8ecdf;margin-top:7px;padding-top:7px;font-size:10px;color:#6b7865}.board-mini-stats b{display:block;color:#334a30;font-size:11px}.empty-state{padding:24px;text-align:center;color:#71806e}.field-check{display:grid;gap:3px;padding:11px 0;border-bottom:1px solid var(--line);font-size:12px}.field-check:last-child{border:0}.field-check b{color:#405b36}.field-check span{color:var(--muted);line-height:1.45}.decision-kpi-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.decision-kpi{background:#f5f7ef;border:1px solid #e0e7d8;border-radius:12px;padding:13px}.decision-kpi b{display:block;font:800 23px Manrope;color:#31472d}.decision-kpi span{font-size:11px;color:#667461}.decision-status{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:7px}.decision-status .evidence-good,.decision-status .evidence-warn,.decision-status .err{margin:0}.decision-summary-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:12px}.decision-summary-item{padding:11px 12px;border-radius:11px;background:#f5f7ef;border:1px solid #e1e8d9}.decision-summary-item span{display:block;font-size:10px;color:#6b7865}.decision-summary-item b{display:block;font:800 18px Manrope;color:#31472d;margin-top:3px}.priority-pill{display:inline-flex;border-radius:99px;padding:4px 9px;font-size:10px;font-weight:800;background:#e6efe1;color:#426937}.priority-pill.High{background:#f8e9e6;color:#994b40}.priority-pill.Medium{background:#fbf1df;color:#906523}.decision-table td{font-size:12px}.decision-table th{font-size:10px}.decision-footnote{font-size:11px;color:var(--muted);margin:10px 0 0}.board-filter-controls{min-width:0}@media(max-width:760px){.board-filter-controls{width:100%}.board-filter-controls label{flex:1;min-width:0}.board-filter-controls .pill-select{min-width:0;width:100%}.decision-kpi-grid{grid-template-columns:1fr 1fr}.borough-group summary{align-items:flex-start;flex-direction:column;gap:3px}}";

  document.head.appendChild(style);
  const fieldGrid=document.querySelector("#page-field > .grid2");
  if(fieldGrid)fieldGrid.innerHTML='<article class="panel"><div class="panel-head"><h2>Field readiness</h2><span>Scenario inputs</span></div><div class="metric-line"><span>Operational boards</span><b id="fieldCoverage">Loading…</b></div><div class="metric-line"><span>Shared crew capacity</span><b id="fieldCapacity">Loading…</b></div></article><article class="panel"><div class="panel-head"><h2>Before dispatch</h2><span>Two checks</span></div><div class="field-check"><b>1. Verify the field record</b><span>Inspection age, sensitive sites and notes are fictional Sheet assumptions — confirm them with the supervisor.</span></div><div class="field-check"><b>2. Get human approval</b><span>This is decision support, not a dispatch order. Record completed work in the approved system.</span></div></article>';
  const policyNote=document.querySelector("#page-method .grid2 .panel .legend-note");
  if(policyNote)policyNote.textContent="Tie-break order: final priority, 7-day count ÷ P90, sensitive sites, days since last inspection, then Community Board name A–Z. City-wide crew capacity is read from the operational Sheet; allocation follows crews_needed.";
  const pipPage=$("page-pip");
  const sug=pipPage?.querySelector(".suggestions");
  if(sug && !pipPage.querySelector(".pip-tabs")){
    const tabs=document.createElement("div");tabs.className="pip-tabs";tabs.setAttribute("role","tablist");
    const panel=document.createElement("div");panel.className="pip-tab-panel";
    sug.replaceWith(tabs,panel);
    const configs=[
      {id:"overview",label:"City overview",intro:"A quick reading of the historical city picture.",qs:["Give me a quick city overview","Which months have the highest average complaints?"]},
      {id:"board",label:"Board insights",intro:"Explore a board's historical baseline and live complaint count.",qs:["Explain the selected Community Board","Compare Brooklyn and Manhattan complaint patterns"]},
      {id:"decision",label:"Decision rules",intro:"Understand how priority levels and the shared crews are decided.",qs:["Explain the five decision steps","Why might a High board not receive a crew?"]},
      {id:"evidence",label:"Evidence & limits",intro:"Ask where a number comes from and what it can or cannot prove.",qs:["Summarise the evidence checks","Explain the weather correlation and its limitations"]}
    ];
    function selectTab(id){
      const c=configs.find(x=>x.id===id)||configs[0];
      tabs.querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.tab===id));
      panel.innerHTML="<p>"+esc(c.intro)+"</p><div class='suggestions'>"+c.qs.map(q=>'<button type="button" data-pipq="'+esc(q)+'">'+esc(q)+'</button>').join("")+"</div>";
      panel.querySelectorAll("[data-pipq]").forEach(b=>b.addEventListener("click",()=>askPip(b.dataset.pipq)));
    }
    configs.forEach((c,i)=>{
      const b=document.createElement("button");b.type="button";b.className="pip-tab"+(i===0?" active":"");b.dataset.tab=c.id;b.setAttribute("role","tab");b.textContent=c.label;
      b.addEventListener("click",()=>selectTab(c.id));tabs.appendChild(b);
    });
    selectTab("overview");
  }
  if(!$("pipWelcomeNudge")){
    const n=document.createElement("div");n.id="pipWelcomeNudge";n.className="pip-welcome";
    n.innerHTML="<b>Hi, I’m Pip.</b> Want a quick briefing on today’s rodent-control picture?<button type='button' id='pipBriefBtn'>Give me a briefing</button>";
    document.body.appendChild(n);
    $("pipBriefBtn").addEventListener("click",()=>{
      n.remove();showPage("pip");askPip("Give me a concise briefing using the latest available dashboard data. Clearly distinguish historical evidence from live data and do not invent missing values.");
    });
    const close=document.createElement("button");close.type="button";close.textContent="×";close.setAttribute("aria-label","Dismiss Pip greeting");
    close.style.cssText="position:absolute;right:5px;top:3px;margin:0;padding:0 5px;background:transparent;color:#60705d;font-size:17px";
    close.addEventListener("click",()=>n.remove());n.appendChild(close);
  }
}
function renderEvidencePage(){
  const e=STATE.evidence;if(!e)return;
  const rebuilt=provenanceDeclared(e);
  const k=$("evidenceKpis");
  if(k)k.innerHTML=
    '<article class="kpi evidence-kpi"><b>'+fmt(e.meta.rows)+'</b><span>311 rodent records</span></article>'+
    '<article class="kpi evidence-kpi"><b>'+fmt(e.meta.valid_board_rows)+'</b><span>Valid Community Board rows</span></article>'+
    '<article class="kpi evidence-kpi"><b>'+fmt(e.meta.flagged_board_rows)+'</b><span>Flagged board rows</span></article>'+
    '<article class="kpi evidence-kpi"><b>'+Object.keys(e.board_month||{}).length+'</b><span>Residential Community Boards</span></article>';
  const weather=e.weather||{};
  if($("evidenceWeather")){
    $("evidenceWeather").innerHTML=
      '<div class="metric-line"><span>Overall temperature correlation</span><b>r = '+weather.corr_overall_temp_max+'</b></div>'+
      '<div class="metric-line"><span>Average within-month correlation</span><b>r = '+weather.corr_within_month_avg+'</b></div>'+
      '<div class="metric-line"><span>Below 10°C</span><b>'+fmt(weather.below_10C?.days)+' days · '+weather.below_10C?.avg_complaints+' complaints/day</b></div>'+
      '<div class="metric-line"><span>10°C and above</span><b>'+fmt(weather.at_or_above_10C?.days)+' days · '+weather.at_or_above_10C?.avg_complaints+' complaints/day</b></div>'+
      '<div class="evidence-warn">The overall relationship weakens within the same month (r = '+weather.corr_within_month_avg+'). Temperature is contextual evidence, not proof of causation. The live decision rule uses today’s forecast maximum, not these historical correlations.</div>'+
      '<p class="muted-note">'+esc(weather.credit||"Weather data by Open-Meteo.com (CC BY 4.0)")+'</p>';
  }
  if($("evidenceChecks")){
    const passed=Number(e.checks?.passed||0),total=Number(e.checks?.total||0);
    $("evidenceCheckStatus").textContent=total>0?passed+"/"+total+" recorded":"Not available";
    $("evidenceChecks").innerHTML=(total>0?'<div class="evidence-good">'+passed+' of '+total+' validation checks are recorded in this snapshot (see data/evidence_log.txt). The page shows the record; it does not re-run the checks.</div>':'<div class="evidence-warn">No validation check summary is available in this snapshot.</div>')+
      '<div class="metric-line"><span>Daily complaint series</span><b>'+fmt((e.by_weekday||[]).reduce((a,r)=>a+Number(r.days||0),0))+' days</b></div>'+
      '<div class="metric-line"><span>Matched weather analysis</span><b>'+fmt(weather.days_used)+' days</b></div>'+
      '<div class="metric-line"><span>Board-month aggregation</span><b>'+fmt(e.meta.valid_board_rows)+' rows</b></div>'+
      '<p class="muted-note">The daily series and weather-matched series differ because the weather analysis drops unmatched/lagged observations.</p>';
  }
  if($("evidenceProvenance")){
    $("evidenceProvenance").innerHTML=
      '<div class="metric-line"><span>Source</span><b>NYC Open Data · 311 Service Requests · erm2-nwe9</b></div>'+
      '<div class="metric-line"><span>Complaint filter</span><b>complaint_type = Rodent</b></div>'+
      '<div class="metric-line"><span>Coverage in saved snapshot</span><b>'+esc(e.meta.date_min)+' to '+esc(e.meta.date_max)+'</b></div>'+
      '<div class="metric-line"><span>Last complete day</span><b>'+esc(e.meta.last_complete_day)+'</b></div>'+
      '<div class="metric-line"><span>Threshold baseline</span><b>105 calendar weeks · 01 Dec 2024–29 Nov 2026</b></div>'+
      (rebuilt?'<div class="evidence-good"><b>Snapshot provenance (as declared in the file):</b> generated by build_evidence.py on '+esc(e.meta.generated_at_utc||"?")+' UTC from '+esc(e.meta.source_file)+' ('+fmt(e.meta.rows)+' rows, SHA-256 '+esc(String(e.meta.source_sha256).slice(0,12))+'…). The page cannot verify this independently; the log is data/evidence_log.txt and the raw CSV is not stored in this repository.</div>':'<div class="evidence-warn"><b>Snapshot provenance:</b> this snapshot was copied from saved notebook outputs and has not been independently verified as rebuilt from rodent_311_full.csv. The raw CSV is not stored in this repository.</div>')+
      '<div class="evidence-warn"><b>Coverage caution:</b> 2026 is partial through '+esc(e.meta.date_max)+'. December’s pooled total includes fewer complete years; compare average-per-complete-year values instead of pooled totals when interpreting seasonality.</div>'+
      '<p class="muted-note">The 7-day NYC 311 feed and Open-Meteo forecast are fetched separately for the decision page. This page is historical evidence only.</p>';
  }
  if(window.Chart && $("evidenceYearChart")){
    if(!charts.evidenceYear)charts.evidenceYear=new Chart($("evidenceYearChart"),{type:"bar",data:{labels:e.by_year.map(r=>String(r.year)+(r.partial?"*":"")),datasets:[{data:e.by_year.map(r=>r.count),backgroundColor:"#71945d",borderRadius:6}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>fmt(c.raw)+" records"}}},scales:{x:{grid:{display:false}},y:{beginAtZero:true}}}});
    if(!charts.evidenceDescriptor)charts.evidenceDescriptor=new Chart($("evidenceDescriptorChart"),{type:"doughnut",data:{labels:e.by_descriptor.map(r=>r.descriptor),datasets:[{data:e.by_descriptor.map(r=>r.count),backgroundColor:["#5c8549","#8fb37d","#d9bc79","#7da1a8","#c97666"],borderWidth:2,borderColor:"#f7f1e6"}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:"bottom"}}}});
  }
}
function initBoardMonitorChart(){
  const canvas=$("boardMonitorChart");if(!canvas||!window.Chart)return;
  if(window.boardMonitorChart)window.boardMonitorChart.destroy();
  const metric=b=>filterState.month?Number(b.monthly[RAW_DATA.months.indexOf(filterState.month)]||0):b.total;
  const rows=RAW_DATA.boards.slice().sort((a,b)=>metric(b)-metric(a));
  window.boardMonitorChart=new Chart(canvas,{type:"bar",data:{labels:rows.map(b=>b.board),datasets:[{data:rows.map(metric),backgroundColor:rows.map(b=>filterState.board===b.board?"#3f6e2d":"#7f9d6c"),borderRadius:5,maxBarThickness:24}]},options:{indexAxis:"y",responsive:true,maintainAspectRatio:false,onClick:(_,elements)=>{if(elements.length)toggleFilter("board",rowsForChart()[elements[0].index].board);},plugins:{legend:{display:false},tooltip:{callbacks:{label:c=>fmt(c.raw)+" complaints · click to select"}}},scales:{x:{beginAtZero:true,grid:{color:"rgba(92,114,88,.12)"}},y:{grid:{display:false},ticks:{font:{size:10}}}}}});
  function rowsForChart(){return RAW_DATA.boards.filter(b=>!filterState.borough||b.borough===filterState.borough).sort((a,b)=>metric(b)-metric(a));}
}
function renderBoardAndFieldTables(){
  const borough=filterState.borough;
  const board=filterState.board;
  // Board Monitoring is intentionally empty until an area is chosen.
  const visible=borough?RAW_DATA.boards.filter(b=>b.borough===borough):[];
  const groups={};
  visible.forEach(b=>(groups[b.borough]||(groups[b.borough]=[])).push(b));
  const groupHost=$("boardGroups");
  if(groupHost){
    const order=["MANHATTAN","BRONX","BROOKLYN","QUEENS","STATEN ISLAND"];
    groupHost.innerHTML=borough?order.filter(name=>groups[name]?.length).map(name=>{
      const rows=groups[name].slice().sort((a,b)=>a.board.localeCompare(b.board));
      const total=rows.reduce((sum,r)=>sum+r.total,0);
      const monthIndex=filterState.month?RAW_DATA.months.indexOf(filterState.month):-1;
      const monthTotal=monthIndex>=0?rows.reduce((sum,r)=>sum+Number(r.monthly?.[monthIndex]||0),0):null;
      return '<details class="borough-group" open>'+
        '<summary><span class="borough-name">'+esc(name)+'</span><span class="borough-meta">'+rows.length+' boards · '+fmt(monthIndex>=0?monthTotal:total)+' '+(monthIndex>=0?"complaints in "+esc(filterState.month):(STATE.liveAnalytics?"live complaints":"historical complaints"))+'</span></summary>'+
        '<div class="board-card-grid">'+rows.map(b=>{
          const value=monthIndex>=0?Number(b.monthly?.[monthIndex]||0):b.total;
          const label=monthIndex>=0?filterState.month+" complaints":(STATE.liveAnalytics?"live complaints":"historical snapshot");
          return '<button type="button" class="board-mini-card '+(board===b.board?"selected":"")+'" data-board="'+esc(b.board)+'" aria-pressed="'+(board===b.board?'true':'false')+'">'+
            '<span class="board-mini-name">'+esc(b.board)+'</span><span class="board-mini-total">'+fmt(value)+'</span>'+
            '<span class="board-mini-caption">'+esc(label)+'</span>'+
            '<span class="board-mini-stats"><span>Mean / wk <b>'+(b.mean??"—")+'</b></span><span>P75 <b>'+(b.p75??"—")+'</b></span><span>P90 <b>'+(b.p90??"—")+'</b></span></span></button>';
        }).join("")+'</div></details>';
    }).join(""):'<div class="empty-state" style="padding:18px 4px;color:var(--muted)">Choose a Borough above to load its Community Boards and historical data. Select a Board to narrow the view further.</div>';
    groupHost.querySelectorAll("[data-board]").forEach(el=>el.addEventListener("click",()=>toggleFilter("board",el.dataset.board)));
  }
  const boroSelect=$("bmBoroughSelect"),boardSelect=$("bmBoardSelect");
  if(boroSelect)boroSelect.value=borough||"";
  if(boardSelect){
    const options=borough?RAW_DATA.boards.filter(b=>b.borough===borough).sort((a,b)=>a.board.localeCompare(b.board)):[];
    boardSelect.disabled=!borough;
    boardSelect.innerHTML=borough
      ?'<option value="">All boards in '+esc(borough)+'</option>'+options.map(b=>'<option value="'+esc(b.board)+'">'+esc(b.board)+'</option>').join("")
      :'<option value="">Choose a borough first…</option>';
    boardSelect.value=board||"";
  }
  if($("bmScopeBadge"))$("bmScopeBadge").textContent=board?board+" · "+borough:borough?visible.length+" boards in "+borough:"Choose a Borough to begin";
  if($("bmGroupTitle"))$("bmGroupTitle").textContent=borough?borough+" · Community Boards":"Select a Borough to view Boards";
  if($("boardViewCount"))$("boardViewCount").textContent=borough?visible.length+" of "+RAW_DATA.boards.length+" boards":"No area selected";
  const chartPanel=$("boardMonitorPanel");
  if(chartPanel){chartPanel.style.display=borough?"block":"none";if(borough&&window.boardMonitorChart)window.boardMonitorChart.resize();}
  if(window.boardMonitorChart){
    const monthIndex=filterState.month?RAW_DATA.months.indexOf(filterState.month):-1;
    const metric=b=>monthIndex>=0?Number(b.monthly?.[monthIndex]||0):b.total;
    const chartRows=visible.slice().sort((a,b)=>metric(b)-metric(a));
    window.boardMonitorChart.data.labels=chartRows.map(b=>b.board);
    window.boardMonitorChart.data.datasets[0].data=chartRows.map(metric);
    window.boardMonitorChart.data.datasets[0].backgroundColor=chartRows.map(b=>board===b.board?"#3f6e2d":"#7f9d6c");
    window.boardMonitorChart.update();
    if($("boardMonitorTitle"))$("boardMonitorTitle").textContent=monthIndex>=0?"Complaints by Board · "+filterState.month:"Historical complaints by Community Board";
    if($("boardMonitorNote"))$("boardMonitorNote").textContent=monthIndex>=0
      ?"Monthly Board totals for "+filterState.month+" follow the Complaint Analytics month filter. Click a bar to select that Board."
      :"Historical totals by Community Board. This chart shares Borough and Board selection with Complaint Analytics.";
  }
  const ops=STATE.sheet||[];
  const visibleOps=ops.filter(b=>(!borough||b.borough===borough)&&(!board||b.board===board));
  if($("fieldRows"))$("fieldRows").innerHTML=visibleOps.map(b=>
    '<tr data-board="'+esc(b.board)+'"><td><b>'+esc(b.board)+'</b></td><td>'+esc(b.borough)+'</td>'+
    '<td>'+(b.last_inspection_days===null?"—":fmt(b.last_inspection_days)+" days")+'</td><td>'+(b.crews_needed===null?"—":fmt(b.crews_needed)+" needed")+'</td><td>'+esc(b.notes||"—")+'</td></tr>'
  ).join("")||'<tr><td colspan="5" style="text-align:center;padding:20px">'+(borough?"Sheet data not loaded or no matching operational row":"Choose a Borough above to filter operational rows")+'</td></tr>';
  document.querySelectorAll("#fieldRows tr[data-board]").forEach(tr=>tr.addEventListener("click",()=>toggleFilter("board",tr.dataset.board)));
  const opCount=ops.length,hasSheet=opCount>0;
  if($("kpiOpBoards"))$("kpiOpBoards").textContent=hasSheet?String(opCount):"—";
  if($("fieldCoverage"))$("fieldCoverage").textContent=hasSheet?opCount+" operational Sheet rows":"Sheet not loaded";
  if($("fieldCapacity"))$("fieldCapacity").textContent=STATE.decision&&STATE.decision.crewsAvailable!=null?STATE.decision.crewsAvailable+" shared crews city-wide (from Sheet)":"Read from operational Sheet";
  if($("kpiOpBoardsNote"))$("kpiOpBoardsNote").textContent=hasSheet?opCount+" Sheet rows · fictional assumptions":"Sheet not loaded";
  if($("bKpiCount"))$("bKpiCount").textContent=String(visible.length);
  if($("bKpiSites"))$("bKpiSites").textContent=!hasSheet?"—":visibleOps.some(b=>b.sensitive_sites===null)?"—":fmt(visibleOps.reduce((sum,b)=>sum+(b.sensitive_sites||0),0));
  if($("bKpiCrews"))$("bKpiCrews").textContent=hasSheet&&STATE.decision?String(STATE.decision.crewsAvailable??"—"):"—";
  const oldest=visibleOps.slice().sort((a,b)=>(b.last_inspection_days||0)-(a.last_inspection_days||0))[0];
  if($("bKpiAge"))$("bKpiAge").textContent=hasSheet&&oldest&&oldest.last_inspection_days!==null?oldest.last_inspection_days+" days":"—";
  if($("bKpiAgeNote"))$("bKpiAgeNote").textContent=hasSheet&&oldest?oldest.board:"Inspection data unavailable";
  if($("respSites"))$("respSites").textContent=hasSheet?fmt(visibleOps.reduce((sum,b)=>sum+(b.sensitive_sites||0),0))+" across "+visibleOps.length+" Sheet board(s)":"Unavailable — Sheet not loaded";
  if($("respBoards"))$("respBoards").textContent=hasSheet?visibleOps.length+" fictional operational rows":"Unavailable — Sheet not loaded";
  if($("respCrews"))$("respCrews").textContent=STATE.decision?STATE.decision.crewsAvailable===null?"Unavailable — review Sheet":STATE.decision.crewsAvailable+" shared city-wide":"Unavailable — Sheet not loaded";
}

function initPipBoardPicker(){
  const picker=$("pipBoardSelect");
  const boardMap=STATE.evidence?.board_month||{};
  if(!picker)return;
  const current=filterState.board||"";
  picker.innerHTML='<option value="">Citywide — all 59 Boards</option>';
  Object.keys(boardMap).sort((a,b)=>a.localeCompare(b)).forEach(board=>{
    const option=document.createElement("option");
    option.value=board;
    option.textContent=board;
    picker.appendChild(option);
  });
  picker.value=current;
  picker.onchange=()=>{
    const previous=filterState.board;
    filterState.board=picker.value||null;
    if(filterState.board){
      const selected=RAW_DATA.boards.find(b=>b.board===filterState.board);
      if(selected)filterState.borough=selected.borough;
    }else if(previous){
      filterState.borough=null;
    }
    applyEvidenceFilters();
  };
}
function updateCrossFilterChartData(){
  if(!STATE.evidence||!charts.monthly)return;
  // Once the live API has loaded, never overwrite its chart values with the saved snapshot.
  // Filter changes schedule a fresh server-side aggregation; the live response updates all charts.
  if(STATE.liveAnalytics){
    const liveScope=filterState.board||filterState.borough||"NYC";
    const typeNote=document.querySelector("#panel-types .legend-note");
    if(typeNote)typeNote.textContent="Live NYC 311 descriptor totals · "+liveScope+" · updated "+STATE.liveAnalytics.loadedAt.toLocaleTimeString()+".";
    const monthNote=document.querySelector("#panel-monthly .legend-note");
    if(monthNote)monthNote.textContent="Live NYC 311 complaints by calendar month · "+liveScope+".";
    const weekdayNote=$("weekdayChart")?.closest(".panel")?.querySelector(".legend-note");
    if(weekdayNote)weekdayNote.textContent="Live NYC 311 complaint totals by weekday · "+liveScope+".";
    const boroughNote=document.querySelector("#panel-borough .legend-note");
    if(boroughNote)boroughNote.textContent="Live NYC 311 complaint totals by Borough · "+liveScope+".";
    return;
  }
  const e=STATE.evidence;
  const geoBoards=RAW_DATA.boards.filter(b=>(!filterState.borough||b.borough===filterState.borough)&&(!filterState.board||b.board===filterState.board));
  const hasGeo=!!(filterState.borough||filterState.board);
  const monthNote=document.querySelector("#page-analytics .grid2 .panel .legend-note");
  const seasonNote=document.querySelector("#seasonChart")?.parentElement?.nextElementSibling;
  const weekdayNote=document.querySelector("#weekdayChart")?.parentElement?.nextElementSibling;
  if(hasGeo){
    const monthly=RAW_DATA.months.map((_,i)=>geoBoards.reduce((sum,b)=>sum+Number(b.monthly?.[i]||0),0));
    charts.monthly.data.datasets[0].data=monthly;
    charts.season.data.datasets[0].data=monthly;
    const descriptorTotals={};
    geoBoards.forEach(b=>{
      const map=e.board_descriptor?.[b.board]||{};
      Object.entries(map).forEach(([name,count])=>descriptorTotals[name]=(descriptorTotals[name]||0)+Number(count||0));
    });
    charts.type.data.labels=RAW_DATA.types;
    charts.type.data.datasets[0].data=RAW_DATA.types.map(name=>descriptorTotals[name]||0);
    const geoLabel=filterState.board||filterState.borough;
    if(monthNote)monthNote.textContent="Monthly complaint totals for "+geoLabel+" · saved historical snapshot. Click a month to filter.";
    if(seasonNote)seasonNote.textContent="Monthly totals for "+geoLabel+" · saved historical snapshot.";
    const typeNote=document.querySelector("#panel-types .legend-note");
    if(typeNote)typeNote.textContent="Descriptor totals for "+geoLabel+" · saved historical snapshot.";
    if(weekdayNote)weekdayNote.textContent="Weekday breakdown by Borough/Board is not stored in the saved aggregate; citywide weekday averages remain visible.";
  }else{
    charts.monthly.data.datasets[0].data=[...RAW_DATA.monthValues];
    charts.season.data.datasets[0].data=[...RAW_DATA.monthValues];
    charts.type.data.datasets[0].data=[...RAW_DATA.typeValues];
    const typeNote=document.querySelector("#panel-types .legend-note");
    if(typeNote)typeNote.textContent="Descriptor distribution from "+fmt(RAW_DATA.totalRecords)+" historical rodent records.";
    if(filterState.type){
      if(monthNote)monthNote.textContent="Descriptor selected: "+filterState.type+". Descriptor × month totals are not included in the saved aggregate, so this chart remains citywide rather than showing an invented breakdown.";
      if(seasonNote)seasonNote.textContent="Descriptor × month breakdown is not available in the saved aggregate; citywide monthly totals are shown.";
      if(weekdayNote)weekdayNote.textContent="Descriptor × weekday breakdown is not available in the saved aggregate; citywide weekday averages are shown.";
    }else{
      if(monthNote)monthNote.textContent="Average complaints per complete year by month; December uses six complete years.";
      if(seasonNote)seasonNote.textContent="Citywide average complaints per complete year by month.";
      if(weekdayNote)weekdayNote.textContent="Citywide average complaints per weekday. Filter intersections are shown only where the saved evidence supports them.";
    }
  }
  charts.monthly.update();
  charts.season.update();
  charts.type.update();
}
function applyEvidenceFilters(){
  if(!STATE.evidence)return;
  const active=Object.entries(filterState).filter(([,v])=>v!==null);
  if($("globalMonthSelect"))$("globalMonthSelect").value=filterState.month||"All";
  if($("globalBoroughSelect"))$("globalBoroughSelect").value=filterState.borough||"All";
  if($("boroughFilter"))$("boroughFilter").value=filterState.borough||"All";
  if($("boardFilter"))$("boardFilter").value=filterState.board||"";
  if($("pipBoardSelect"))$("pipBoardSelect").value=filterState.board||"";
  const exactCount=()=>{
    if(active.length===0)return RAW_DATA.totalRecords;
    if(active.length>1)return null;
    const k=active[0][0],v=active[0][1],e=STATE.evidence;
    if(k==="month"){const i=RAW_DATA.months.indexOf(v);return e.by_month[i]?.pooled_all_rows??null;}
    if(k==="type")return e.by_descriptor.find(x=>x.descriptor===v)?.count??null;
    if(k==="borough")return e.by_borough.find(x=>x.borough===v)?.count??null;
    if(k==="board")return e.board_total[v]??null;
    if(k==="weekday"){const w=e.by_weekday.find(x=>x.weekday.slice(0,3)===v);return w?(w.count!=null?w.count:Math.round(w.avg_per_day*w.days)):null;}
    return null;
  };
  const n=exactCount();
  if($("kpiRecords"))$("kpiRecords").textContent=n===null?"—":fmt(n);
  if($("kpiRecordsNote"))$("kpiRecordsNote").textContent=active.length===0?"Complete saved historical snapshot":active.length>1?"Combined intersection not stored in aggregate snapshot":active[0][0]==="weekday"?((STATE.evidence.by_weekday[0]||{}).count!=null?"Exact marginal total for this filter (complete days)":"Approx. total from rounded daily average"):"Exact marginal total for this filter";
  const bCount=filterState.board?1:RAW_DATA.boards.filter(b=>!filterState.borough||b.borough===filterState.borough).length;
  if($("kpiResBoards"))$("kpiResBoards").textContent=String(bCount);
  if($("kpiResBoardsNote"))$("kpiResBoardsNote").textContent=filterState.borough||"All five boroughs";
  const categories=filterState.type?1:RAW_DATA.types.length;
  if($("kpiCategories"))$("kpiCategories").textContent=String(categories);
  if($("kpiCategoriesNote"))$("kpiCategoriesNote").textContent=filterState.type||"All descriptors";
  const chip=$("filterChips");
  if(chip){
    const entries=active;
    chip.classList.toggle("has-chips",entries.length>0);
    chip.innerHTML=entries.map(([k,v])=>'<span class="chip">'+esc(k.toUpperCase())+": "+esc(v)+' <button type="button" data-clear="'+k+'" title="Remove filter">×</button></span>').join("");
    chip.querySelectorAll("[data-clear]").forEach(b=>b.addEventListener("click",()=>toggleFilter(b.dataset.clear,filterState[b.dataset.clear])));
  }
  const reset=$("resetFiltersBtn"), badge=$("resetBadge");
  if(reset)reset.classList.toggle("has-active",active.length>0);
  if(badge){badge.style.display=active.length?"inline-block":"none";badge.textContent=String(active.length);}
  updateCrossFilterChartData();
  scheduleLiveAnalyticsRefresh();
  if(charts.monthly){
    charts.monthly.data.datasets[0].pointRadius=RAW_DATA.months.map(m=>filterState.month===m?7:4);
    charts.monthly.update();
    charts.season.data.datasets[0].backgroundColor=RAW_DATA.months.map(m=>!filterState.month||filterState.month===m?"#5c8549":"#cad6c3");charts.season.update();
    const descriptorPalette=["#5c8549","#8fb37d","#d9bc79","#7da1a8","#c97666"];
    charts.type.data.datasets[0].backgroundColor=RAW_DATA.types.map((t,i)=>!filterState.type||filterState.type===t?descriptorPalette[i%descriptorPalette.length]:"#dde5d8");
    charts.type.update();
    charts.borough.data.datasets[0].backgroundColor=RAW_DATA.boroughs.map(b=>!filterState.borough||filterState.borough===b?"#699156":"#cad6c3");charts.borough.update();
    charts.weekday.data.datasets[0].backgroundColor=RAW_DATA.weekdays.map(w=>!filterState.weekday||filterState.weekday===w?"#7ea56d":"#cad6c3");charts.weekday.update();
    charts.crew.data.datasets[0].backgroundColor=RAW_DATA.boards.map(b=>!filterState.board||filterState.board===b.board?"#5c8549":"#cad6c3");charts.crew.update();
  }
  renderBoardAndFieldTables();
  document.querySelectorAll("#categoryKpis .kpi").forEach(c=>c.classList.toggle("selected",filterState.type===c.dataset.type));
  const alert=$("dynamicAlerts");
  if(alert){
    const evidenceNote=active.length>1?"Multiple filters are active. The saved aggregate file does not contain every multi-way intersection, so the KPI is intentionally not multiplied or estimated.":"Historical evidence is aggregate-only. Use the Evidence page to inspect source coverage and validation.";
    alert.innerHTML='<div class="alert green"><div>✓</div><div><b>Historical data connected</b>'+fmt(RAW_DATA.totalRecords)+' saved NYC 311 rodent records across '+RAW_DATA.residentialBoards+' boards.</div></div>'+
      '<div class="alert"><div>i</div><div><b>Filter transparency</b>'+esc(evidenceNote)+'</div></div>'+
      '<div class="alert"><div>!</div><div><b>Operational inputs</b>Sheet values for sensitive sites and inspection age are fictional coursework assumptions, not verified field records.</div></div>';
  }
}
window.applyCrossFilters=applyEvidenceFilters;
function renderActionBrief(){
  const host=$("actionBriefBody");if(!host)return;
  const d=STATE.decision;
  if(!d){
    host.innerHTML='<div class="evidence-warn">Live and operational sources are still loading, or the decision could not be calculated. No deployment recommendation is available.</div>';
    return;
  }
  const priority=d.rows.filter(r=>r.finalLevel==="High"||r.finalLevel==="Medium");
  const rows=priority.map(r=>{
    const assigned=r.assigned?r.assigned+" crew(s)":r.manualReview?"Manual review required":d.crewError?"Not allocated":"Needs "+(r.need??"—")+" crew(s)";
    const why=r.manualReview?(r.missing||[]).join("; "):[r.weatherReason,r.note||null].filter(Boolean).join(" · ")||"Priority based on 7-day complaints vs historical thresholds";
    return '<div class="action-brief-row"><div><b>'+esc(r.board)+'</b><span>'+esc(r.borough)+' · '+fmt(r.n7)+' complaints / 7 days</span></div><div><span class="priority-pill '+esc(r.finalLevel)+'">'+esc(r.finalLevel)+'</span><b>'+esc(assigned)+'</b><small>'+esc(why)+'</small></div></div>';
  }).join("");
  const crewText=d.crewsAvailable===null?"Unavailable":fmt(d.crewsAvailable);
  host.innerHTML=
    '<div class="decision-summary-grid">'+
      '<div class="decision-summary-item"><span>Shared crews available</span><b>'+crewText+'</b></div>'+
      '<div class="decision-summary-item"><span>Boards requiring attention</span><b>'+priority.length+'</b></div>'+
      '<div class="decision-summary-item"><span>Boards allocated</span><b>'+fmt(d.selected)+'</b></div>'+
    '</div>'+
    (d.crewError?'<div class="err">Crew allocation stopped: '+esc(d.crewErrorReason||"operational Sheet validation failed")+'.</div>':"")+
    (rows?'<div class="action-brief-list">'+rows+'</div>':'<div class="evidence-good">No High or Medium priority Boards in this run.</div>')+
    '<p class="decision-footnote">Complaint data through '+esc(STATE.dataThrough||"latest available date")+'. Sheet inspection, sensitive-site and crew values are fictional scenario assumptions. A supervisor must verify records and approve any action; this brief does not authorize dispatch.</p>';
}
function renderDecisionPanelShell(){
  const page=$("page-response");if(!page)return;
  const head=page.querySelector(".page-head");
  if(head){
    const title=head.querySelector("h1");if(title)title.textContent="Today’s Response Plan";
    const p=head.querySelector("p");if(p)p.textContent="A concise view of current priority, crew capacity and the checks behind the recommendation.";
  }
  Array.from(page.children).forEach(el=>{if(!el.classList.contains("page-head"))el.remove();});
  page.insertAdjacentHTML("beforeend",
    '<article class="panel"><div class="panel-head"><h2>Source checks</h2><span id="decisionAsOf">Checking live sources…</span></div><div id="decisionStatus" class="decision-status"><div class="evidence-warn">Loading NYC 311, forecast and operational Sheet…</div></div></article>'+
    '<div class="decision-kpi-grid" id="decisionKpis" style="margin-top:12px"></div>'+
    '<article class="panel" style="margin-top:12px"><div class="panel-head"><h2>Recommended board actions</h2><span>High and Medium priorities first</span></div><div id="decisionSummary"></div><div class="table-wrap"><table class="decision-table"><thead><tr><th>Rank</th><th>Community Board</th><th>7-day complaints</th><th>Priority</th><th>Crew plan</th><th>Why / review</th></tr></thead><tbody id="decisionRows"><tr><td colspan="6">Waiting for live sources…</td></tr></tbody></table></div><p class="decision-footnote">The 7-day count is compared with each Board’s historical P75/P90. Weather and Sheet notes may adjust priority. Crew allocation uses the shared city-wide capacity. A person approves every deployment.</p></article>'+
    '<details class="panel" style="margin-top:12px"><summary style="cursor:pointer;font-weight:800;color:#405b36">How the recommendation is calculated</summary><div class="metric-line"><span>1 · Baseline</span><b>7-day live count vs 105-week P75/P90</b></div><div class="metric-line"><span>2 · Weather</span><b>Forecast maximum below 10°C: lower one level</b></div><div class="metric-line"><span>3 · Operational notes</span><b>RAISE / LOWER one level; conflicts require review</b></div><div class="metric-line"><span>4 · Final priority</span><b>Watch / Medium / High after adjustments</b></div><div class="metric-line"><span>5 · Crew allocation</span><b>High/Medium boards only, within shared capacity</b></div></details>');
}
function computeDecision(){
  const baselines={};STATE.baseline.forEach(r=>baselines[normBoard(r.board_clean)]={p75:num(r.p75),p90:num(r.p90),mean:num(r.mean)});
  const rows=STATE.sheet.map(u=>{
    const board=normBoard(u.board_id||u.board_clean);
    const base=baselines[board],n7=STATE.live7[board]||0,n28=STATE.live28?(STATE.live28[board]||0):null;
    const site=num(u.sensitive_sites),age=num(u.last_inspection_days),need=num(u.crews_needed);
    const note=String(u.notes||"").trim();
    const hasRaise=/^\s*RAISE\b/i.test(note),hasLower=/^\s*LOWER\b/i.test(note);
    const weatherRaw=String(u.rehearsal_weather_raw??u.rehearsal_weather??"").trim();
    const weatherOverride=num(u.rehearsal_weather);
    const invalidWeatherOverride=weatherRaw!==""&&weatherOverride===null;
    const temp=weatherOverride!==null?weatherOverride:(STATE.weather?STATE.weather.max:null);
    let baseLevel="Watch";
    if(base&&base.p90!==null&&n7>=base.p90)baseLevel="High";
    else if(base&&base.p75!==null&&n7>=base.p75)baseLevel="Medium";
    let finalLevel=baseLevel,weatherReason="No weather adjustment";
    if(temp!==null&&temp<10){finalLevel=shiftLevel(finalLevel,-1);weatherReason="Below 10°C: one level down";}
    else if(temp!==null)weatherReason="10°C or above: unchanged";
    if(hasRaise&&!hasLower)finalLevel=shiftLevel(finalLevel,1);
    else if(hasLower&&!hasRaise)finalLevel=shiftLevel(finalLevel,-1);
    const reasons=[];
    if(hasRaise&&hasLower)reasons.push("RAISE and LOWER conflict");
    else if(hasRaise)reasons.push("RAISE: one level up");
    else if(hasLower)reasons.push("LOWER: one level down");
    const missing=[];
    if(!base||base.p75===null||base.p90===null||base.p75<0||base.p90<base.p75)missing.push("baseline missing/invalid");
    if(site===null||!Number.isInteger(site)||site<0)missing.push("sensitive_sites missing/invalid");
    if(age===null||!Number.isInteger(age)||age<0)missing.push("last_inspection_days missing/invalid");
    if(need===null||!Number.isInteger(need)||need<=0)missing.push("crews_needed missing/invalid");
    if(hasRaise&&hasLower)missing.push("manual review: conflicting notes");
    if(invalidWeatherOverride)missing.push("rehearsal_weather invalid");
    return {board,borough:u.borough||board.split(" ").slice(0,-1).join(" "),n7,n28,p75:base?.p75??null,p90:base?.p90??null,baseLevel,finalLevel,temp,weatherReason,weatherOverride,site,age,need,note,ratio:base&&base.p90? n7/base.p90:0,missing,manualReview:missing.length>0,assigned:0};
  });
  const crewValues=STATE.sheet.map(u=>u.crews_available).filter(v=>v!==null);
  const uniqueCrewValues=Array.from(new Set(crewValues));
  const rehearsalValues=STATE.sheet.map(u=>num(u.rehearsal_crews_raw)).filter(v=>v!==null);
  const uniqueRehearsalValues=Array.from(new Set(rehearsalValues));
  const rehearsalCrew=rehearsalValues.length?rehearsalValues[0]:undefined;
  const rehearsalConflict=uniqueRehearsalValues.length>1;
  const invalidCrewCapacity=STATE.sheet.some(u=>{
    const raw=String(u.crews_available_raw==null?"":u.crews_available_raw).trim();
    if(raw==="")return false;
    const value=Number(raw);
    return !Number.isFinite(value)||!Number.isInteger(value)||value<0;
  });
  const invalidRehearsalCapacity=STATE.sheet.some(u=>{
    const raw=String(u.rehearsal_crews_raw==null?"":u.rehearsal_crews_raw).trim();
    if(raw==="")return false;
    const value=Number(raw);
    return !Number.isFinite(value)||!Number.isInteger(value)||value<0;
  });
  const crewInvalid=invalidCrewCapacity||invalidRehearsalCapacity;
  const crewError=uniqueCrewValues.length>1||rehearsalConflict||crewInvalid;
  const crewsAvailable=crewError?null:
    (rehearsalCrew!==undefined?rehearsalCrew:(uniqueCrewValues[0]??null));
  const crewErrorReason=invalidCrewCapacity
    ?"crews_available contains an invalid value; use a non-negative whole number"
    :invalidRehearsalCapacity
      ?"rehearsal_crews contains an invalid value; use a non-negative whole number"
      :rehearsalConflict
        ?"rows have different rehearsal_crews values"
        :uniqueCrewValues.length>1
          ?"rows disagree on city-wide crews_available"
          :"";
  rows.sort((a,b)=>LEVELS.indexOf(b.finalLevel)-LEVELS.indexOf(a.finalLevel)||b.ratio-a.ratio||(b.site||0)-(a.site||0)||(b.age||0)-(a.age||0)||a.board.localeCompare(b.board));
  let left=crewsAvailable===null?0:crewsAvailable,selected=0;
  if(!crewError&&crewsAvailable!==null){
    rows.forEach(r=>{
      if(r.finalLevel==="Watch"||r.manualReview)return;
      if(r.need<=left){r.assigned=r.need;left-=r.need;selected++;}
    });
  }
  return {rows,crewsAvailable,crewsLeft:left,crewError,crewErrorReason,rehearsalCrew:rehearsalCrew!==undefined,rehearsalWeather:STATE.sheet.some(u=>num(u.rehearsal_weather)!==null),selected,unmet:rows.filter(r=>r.finalLevel!=="Watch"&&!r.manualReview&&!r.assigned).length};
}
function renderDecision(){
  const d=STATE.decision;if(!d)return;
  const date=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const stamp=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",dateStyle:"medium",timeStyle:"short"}).format(new Date());
  if($("decisionAsOf"))$("decisionAsOf").textContent="Updated "+stamp+" ET";
  const status=[];
  status.push('<div class="evidence-good">NYC 311 · latest 7-day counts loaded</div>');
  status.push(STATE.live28?'<div class="evidence-good">28-day context available</div>':'<div class="evidence-warn">28-day context unavailable (7-day decision can still run)</div>');
  status.push('<div class="evidence-warn">Counts end '+esc(STATE.dataThrough||"—")+' · latest published record, not necessarily today</div>');
  status.push(STATE.weather?'<div class="evidence-good">Forecast loaded · '+esc(STATE.weather.date)+' · '+fmt(STATE.weather.max)+'°C</div>':'<div class="evidence-warn">Forecast unavailable · weather adjustment skipped</div>');
  status.push('<div class="evidence-warn">Sheet field inputs are fictional scenario assumptions</div>');
  if(d.crewError)status.push('<div class="err">Crew data error: '+esc(d.crewErrorReason||"invalid capacity data")+'. Allocation stopped.</div>');
  if(d.crewsAvailable===null)status.push('<div class="err">Crew availability missing. Allocation withheld.</div>');
  if(d.rehearsalCrew||d.rehearsalWeather)status.push('<div class="evidence-warn"><b>Rehearsal mode:</b> '+(d.rehearsalCrew?"crew override ":"")+(d.rehearsalWeather?"weather override":"")+'</div>');
  const et=etNow(),weekday=["Mon","Tue","Wed","Thu","Fri"].includes(et.weekday);
  if(!weekday)status.push('<div class="evidence-warn">Non-working day in New York · preview only</div>');
  else if(et.hour<8)status.push('<div class="evidence-warn">Before 08:00 ET · preview only</div>');
  if(STATE.live7&&Object.values(STATE.live7).reduce((a,b)=>a+b,0)===0)status.push('<div class="evidence-warn">The 7-day query returned zero records; verify source timing before relying on this snapshot.</div>');
  if($("decisionStatus"))$("decisionStatus").innerHTML=status.join("");
  if($("decisionKpis"))$("decisionKpis").innerHTML=
    '<div class="decision-kpi"><b>'+fmt(d.crewsAvailable??"—")+'</b><span>Shared crews available</span></div>'+
    '<div class="decision-kpi"><b>'+d.rows.filter(r=>r.finalLevel==="High").length+' High · '+d.rows.filter(r=>r.finalLevel==="Medium").length+' Medium</b><span>Boards above Watch</span></div>'+
    '<div class="decision-kpi"><b>'+d.selected+'</b><span>Boards allocated</span></div>';
  if($("decisionSummary"))$("decisionSummary").innerHTML=
    '<div class="decision-summary-grid">'+
    '<div class="decision-summary-item"><span>Crews remaining</span><b>'+fmt(d.crewsLeft)+'</b></div>'+
    '<div class="decision-summary-item"><span>High / Medium not allocated</span><b>'+d.unmet+'</b></div>'+
    '<div class="decision-summary-item"><span>Review date</span><b>'+esc(date)+'</b></div></div>';
  if($("decisionRows"))$("decisionRows").innerHTML=d.rows.map((r,i)=>{
    const allocation=r.assigned?r.assigned+" crew(s)":r.finalLevel==="Watch"?"No deployment":r.manualReview?"Manual review":d.crewError?"Stopped":r.finalLevel==="High"||r.finalLevel==="Medium"?"Needs "+(r.need??"—")+" crew(s)":"—";
    const why=r.manualReview?r.missing.join("; "):[r.weatherReason,r.note||null,r.baseLevel===r.finalLevel?null:"Adjusted from "+r.baseLevel].filter(Boolean).join(" · ")||"No adjustment";
    return '<tr><td>'+(i+1)+'</td><td><b>'+esc(r.board)+'</b><div class="muted-note">'+esc(r.borough)+'</div></td>'+
      '<td><b>'+fmt(r.n7)+'</b><div class="muted-note">P75 '+(r.p75??"—")+' · P90 '+(r.p90??"—")+'</div></td>'+
      '<td><span class="priority-pill '+esc(r.finalLevel)+'">'+esc(r.finalLevel)+'</span></td>'+
      '<td>'+esc(allocation)+'</td><td>'+esc(why)+'</td></tr>';
  }).join("");
  if(d.crewError&&$("decisionRows"))$("decisionRows").innerHTML='<tr><td colspan="6">Allocation withheld: '+esc(d.crewErrorReason||"crew data error")+'. Review the source Sheet.</td></tr>'+d.rows.map(r=>'<tr><td>—</td><td>'+esc(r.board)+'</td><td>'+fmt(r.n7)+'</td><td>'+esc(r.finalLevel)+'</td><td>Not allocated</td><td>'+esc(r.missing.join("; "))+'</td></tr>').join("");
}
async function loadOperationalAndLive(){
  const status=$("decisionStatus");
  try{
    const sheetText=await getText(SHEET_CSV);
    STATE.sheet=parseCSV(sheetText).map(u=>{
      const board=normBoard(u.board_id||u.board_clean);
      return Object.assign({},u,{board:board,borough:String(u.borough||board.split(" ").slice(0,-1).join(" ")).toUpperCase(),
        crews_available_raw:u.crews_available,rehearsal_crews_raw:u.rehearsal_crews,rehearsal_weather_raw:u.rehearsal_weather,
        crews_available:num(u.crews_available),crews_needed:num(u.crews_needed),sensitive_sites:num(u.sensitive_sites),last_inspection_days:num(u.last_inspection_days)});
    }).filter(u=>u.board);
    if(!STATE.evidence)throw new Error("Historical Board evidence is unavailable; operational rows cannot be validated safely.");
    if(STATE.sheet.length!==8)throw new Error("Expected 8 operational Board rows; received "+STATE.sheet.length+".");
    const sheetBoards=STATE.sheet.map(u=>u.board);
    const duplicates=sheetBoards.filter((board,index)=>sheetBoards.indexOf(board)!==index);
    if(duplicates.length)throw new Error("Duplicate operational Board rows: "+[...new Set(duplicates)].join(", ")+".");
    const knownBoards=new Set(Object.keys(STATE.evidence.board_month||{}).map(normBoard));
    const unknown=sheetBoards.filter(board=>!knownBoards.has(board));
    if(unknown.length)throw new Error("Operational Sheet contains unknown Community Boards: "+unknown.join(", ")+".");
  }catch(e){
    STATE.sheet=[];STATE.decision=null;STATE.errors.push("Sheet: "+e.message);
    if(status)status.innerHTML='<div class="err">Could not validate the published operational Sheet. No automatic allocation will be produced. '+esc(e.message)+'</div>';
    renderBoardAndFieldTables();
    return;
  }
  let endIso=null;
  try{endIso=await latestRodentTime();STATE.dataThrough=endIso;}
  catch(e){STATE.errors.push("NYC 311 latest timestamp: "+e.message);}
  const liveResults=await Promise.allSettled([
    endIso?complaintCounts(7,endIso):Promise.reject(new Error("No latest 311 timestamp available.")),
    endIso?complaintCounts(28,endIso):Promise.reject(new Error("No latest 311 timestamp available.")),
    getJSON(OPEN_METEO)
  ]);
  if(liveResults[0].status==="fulfilled")STATE.live7=liveResults[0].value;
  else STATE.errors.push("NYC 311 7-day: "+liveResults[0].reason.message);
  if(liveResults[1].status==="fulfilled")STATE.live28=liveResults[1].value;
  else STATE.errors.push("NYC 311 28-day: "+liveResults[1].reason.message);
  if(liveResults[2].status==="fulfilled"){
    const wx=liveResults[2].value;
    const forecastMax=wx.daily&&wx.daily.temperature_2m_max?wx.daily.temperature_2m_max[0]:null;
    STATE.weather=forecastMax!==null&&Number.isFinite(Number(forecastMax))?{max:Number(forecastMax),date:wx.daily.time[0]}:null;
    if(!STATE.weather)STATE.errors.push("Open-Meteo forecast response did not contain today's maximum temperature.");
  }else{
    STATE.weather=null;STATE.errors.push("Open-Meteo: "+liveResults[2].reason.message);
  }
  if(!STATE.live7){
    if(status)status.innerHTML='<div class="err">Live NYC 311 7-day counts could not be loaded. Current rankings and crew allocation are withheld. '+esc(STATE.errors.join(" · "))+'</div>';
    renderBoardAndFieldTables();return;
  }
  if(!STATE.live28&&status){
    status.innerHTML='<div class="evidence-warn">The 28-day context count is unavailable. The 7-day baseline classification can still be calculated; the 28-day column will show —.</div>';
  }
  STATE.loadedAt=new Date();
  STATE.decision=computeDecision();
  renderDecision();
  renderBoardAndFieldTables();
  const total7=Object.values(STATE.live7).reduce((a,b)=>a+b,0);
  if($("decisionSummary"))$("decisionSummary").insertAdjacentHTML("beforeend",'<div class="metric-line"><span>City-wide 7-day rodent complaints</span><b>'+fmt(total7)+'</b></div>');
  if($("respCrews"))$("respCrews").textContent=String(STATE.decision.crewsAvailable??"—")+" shared city-wide";
}
let started=false;
async function loadEverything(){
  if(started)return;started=true;
  addNavigationAndEvidencePage();
  renderDecisionPanelShell();
  try{
    const [evidenceText,baselineText]=await Promise.all([getText("data/evidence.json"),getText("data/board_summary_105w.csv")]);
    const evidence=JSON.parse(evidenceText),baseline=parseCSV(baselineText);
    if(baseline.length!==59)throw new Error("Expected 59 board baseline rows; received "+baseline.length+".");
    loadHistoricalIntoDashboard(evidence,baseline);
    initPipBoardPicker();
    Object.values(charts).forEach(c=>{if(c&&typeof c.destroy==="function")c.destroy();});
    Object.keys(charts).forEach(k=>delete charts[k]);
    initCharts();
    initBoardMonitorChart();
    window.applyCrossFilters=applyEvidenceFilters;
    applyEvidenceFilters();
    renderEvidencePage();
  }catch(e){
    console.error("Historical evidence load failed",e);
    const alerts=$("dynamicAlerts");
    if(alerts)alerts.innerHTML='<div class="alert red"><div>!</div><div><b>Historical evidence failed to load.</b>'+esc(e.message)+'</div></div>';
  }
  await loadOperationalAndLive();
  await refreshLiveAnalytics(false);
  renderEvidencePage();
}
window.askPip=async function(q){
  const question=String(q||"").trim();if(!question)return;
  if(typeof addMessage==="function")addMessage(question,"user");
  const send=document.querySelector("#chatForm button[type='submit']"),input=$("chatInput");
  if(send){send.disabled=true;send.textContent="Thinking…";}if(input)input.disabled=true;
  const selected=filterState.board?RAW_DATA.boards.find(b=>b.board===filterState.board):null;
  const boardMonth=STATE.evidence?.board_month||{};
  const citywideBoardHistory=Object.entries(boardMonth).map(([board,monthlyCounts])=>({
    board,
    borough:board.replace(/\s+\d+$/,""),
    historicalComplaints:monthlyCounts.reduce((sum,value)=>sum+Number(value||0),0)
  })).sort((a,b)=>b.historicalComplaints-a.historicalComplaints);
  const operationalRows=STATE.decision?.rows||[];
  const context={
    scopeMode:selected?"selected_board":"citywide",
    scopeInstruction:selected
      ?"A Community Board is selected. Answer board-specific questions for that Board and use citywide data only for comparisons."
      :"No Community Board is selected. CITYWIDE is the default scope. Answer from NYC-wide historical evidence and all 59 historical Board totals. Do not ask the user to select a Board for citywide questions.",
    historical:{
      rows:STATE.evidence?.meta.rows,
      period:[STATE.evidence?.meta.date_min,STATE.evidence?.meta.date_max],
      validBoardRows:STATE.evidence?.meta.valid_board_rows,
      boards:RAW_DATA.residentialBoards,
      descriptorTotals:STATE.evidence?.by_descriptor,
      monthlyAveragePerCompleteYear:STATE.evidence?.by_month,
      boroughs:STATE.evidence?.by_borough,
      weatherCorrelation:STATE.evidence?.weather,
      allBoardHistoricalTotals:citywideBoardHistory
    },
    selectedBoard:selected?{board:selected.board,borough:selected.borough,historicalTotal:selected.total,p75:selected.p75,p90:selected.p90}:null,
    live:{
      loadedAt:STATE.loadedAt?STATE.loadedAt.toISOString():null,
      sevenDayCountsAvailable:!!STATE.live7,
      twentyEightDayCountsAvailable:!!STATE.live28,
      weather:STATE.weather,
      operationalBoardsCovered:operationalRows.length,
      operationalBoardsInDataset:RAW_DATA.residentialBoards,
      decision:operationalRows.map((r,i)=>({rank:i+1,board:r.board,count7:r.n7,count28:r.n28,p75:r.p75,p90:r.p90,base:r.baseLevel,weather:r.weatherReason,note:r.note||null,final:r.finalLevel,sensitiveSites:r.site,daysSinceInspection:r.age,crewsNeeded:r.need,assignedCrews:r.assigned,review:r.missing})),
      crewsAvailable:STATE.decision?.crewsAvailable??null,
      crewsLeft:STATE.decision?.crewsLeft??null,
      countsEndAt:STATE.dataThrough,
      rehearsal:{crews:!!STATE.decision?.rehearsalCrew,weather:!!STATE.decision?.rehearsalWeather}
    },
    operationalInputsAreFictional:true,
    policy:"Baseline -> weather -> operational notes -> final priority -> ranking/allocation. <10C today's forecast max lowers one level. RAISE or LOWER changes one level; both means manual review. Tie-break: final priority desc, count/P90 desc, sensitive sites desc, days since inspection desc, board A-Z. The operational Sheet supplies the city-wide crew capacity.",
    limitations:[(provenanceDeclared(STATE.evidence)?"Historical snapshot declares it was generated by build_evidence.py from the downloaded 311 CSV; this is not independently verified. Aggregate counts only, raw rows are not in the dashboard.":"Historical snapshot has not been independently verified as rebuilt from the 311 CSV. Aggregate counts only; raw rows are not in the dashboard."),"The saved 311 dataset is not live.","The operational Sheet fields are fictional coursework assumptions.","Historical totals are not current complaint counts and must never be used as live dispatch rankings.","AI may explain but cannot change a rule, level or allocation."]
  };
  const prompt="You are Pip, the friendly professional mouse guide for Rodent Watch, a NYC pest-control decision-support dashboard. Answer in the user's language. Make every reply concise, friendly and easy to scan. Start with a direct answer, then use short headings and compact bullets only when useful. SCOPE RULES: If no Community Board is selected, citywide is the default. Answer citywide questions about NYC totals, boroughs, months, descriptors, historical trends and historical Board comparisons without asking the user to select a Board. If the user explicitly asks about 'the selected Board', 'this Board', or a Board-specific detail and selectedBoard is null, explain briefly that no Board is selected and direct them to the Community Board dropdown above the chat; do not pretend a Board has been selected. The dropdown contains all 59 Boards and choosing one filters the dashboard context. If a Board is selected, focus on that Board. DATA STATUS RULES: Do not add a generic 'Data Status' section to every answer. Mention a limitation only when it affects the specific question. State live 7-day counts are unavailable only if live.sevenDayCountsAvailable is false. The 28-day count is context only; if live.twentyEightDayCountsAvailable is false, say that context is unavailable without withholding a valid 7-day decision. State current operational ranking is unavailable only if live.decision is absent or empty. Historical 311 data is not live. Operational Sheet fields are fictional coursework assumptions. Mention Open-Meteo only when discussing the live forecast/weather input; do not describe historical weather-correlation data as coming from Open-Meteo unless the context explicitly says so. HISTORICAL VS OPERATIONAL: Use allBoardHistoricalTotals only for historical comparisons; never use historical totals to recommend current dispatch. For current priority or crew allocation, use only live.decision. Check live operational coverage against the number of boards and state limitations if coverage is incomplete. Never invent missing operational values. ADAPTIVE VISUALS: For a short factual answer, use 1-3 sentences and no chart. For a longer answer with at least 2-3 comparable numeric values, include at most ONE compact horizontal bar chart using exactly this format on separate lines: [[bar: Short chart title]] then 2-5 rows formatted Label | number% (or Label | number) then [[/bar]]. Use only values explicitly present in the context; do not invent values. Choose the most useful comparison, not multiple charts. Do not chart unrelated values, dates, missing live data, or a single number. Never dump the full context as a report unless explicitly asked. Do not recompute or change the deterministic policy. If live inputs are missing, say so only when relevant. A person makes the final decision.\n\nDashboard context:\n"+JSON.stringify(context)+"\n\nQuestion: "+question;
  try{
    const response=await fetch(PIP_WORKER_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({systemInstruction:{parts:[{text:prompt}]},contents:[{role:"user",parts:[{text:question}]}],generationConfig:{temperature:0.25,maxOutputTokens:650}})});
    const payload=await response.json().catch(()=>({}));
    const usage=payload?.usageMetadata;
    if(usage){
      console.info("[Pip token usage]",{
        inputTokens:usage.promptTokenCount??null,
        outputTokens:usage.candidatesTokenCount??null,
        totalTokens:usage.totalTokenCount??null
      });
    }else{
      console.warn("[Pip token usage] Worker response did not expose usageMetadata; token cost cannot be measured from this response.");
    }
    if(!response.ok)throw new Error(payload?.error?.message||"HTTP "+response.status);
    const answer=(payload?.candidates?.[0]?.content?.parts||[]).map(p=>p.text||"").join("\n").trim();
    if(!answer)throw new Error("AI returned an empty answer.");
    addMessage(answer,"pip");
  }catch(e){addMessage("I can’t reach my AI service right now ("+(e.message||"connection error")+"). The dashboard data and decision rules are unchanged.","pip");}
  finally{if(send){send.disabled=false;send.textContent="Send ↗";}if(input){input.disabled=false;input.focus();}}
};
document.addEventListener("DOMContentLoaded",loadEverything);
if(document.readyState!=="loading")loadEverything();
})();
