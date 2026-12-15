/* Native Ask Pip + responsive desktop fit + chart refinements.
   Loaded after the main inline script. */
(function(){
  C.worker="https://misty-dream-be18.tutran10032003.workers.dev/";

  /* 1. Native Ask Pip: chat only; no cloned mouse mascot. */
  const page=document.getElementById("page-pip");
  if(page){
    page.innerHTML=
      '<div class="pip-shell"><section class="card pip-chat" id="tour-box-pip"><header class="pip-top"><h1 class="f">Ask Pip</h1>'+
      '<p>Your Rodent Watch assistant. Ask about today\'s boards, thresholds or how to use the dashboard.</p></header>'+
      '<div class="pip-msgs" id="pip-msgs" aria-live="polite"></div>'+
      '<div class="pip-chips" id="pip-chips">'+
      '<button type="button">What should we do today?</button>'+
      '<button type="button">Why is the top board at that level?</button>'+
      '<button type="button">How do I use this dashboard?</button>'+
      '<button type="button">What does P90 mean?</button></div>'+
      '<form class="pip-form" id="pip-form"><input id="pip-in" placeholder="Ask Pip a question…" autocomplete="off" aria-label="Ask Pip">'+
      '<button class="btn" type="submit">Send ↗</button></form></section></div>';

    const msgs=$("pip-msgs");
    const add=(t,c)=>{
      const d=document.createElement("div");
      d.className="pip-msg "+c;d.textContent=t;
      msgs.appendChild(d);msgs.scrollTop=msgs.scrollHeight;return d;
    };
    const SYS="You are Pip, a friendly mouse guide inside Rodent Watch, a decision-support dashboard for the Head of Pest Control Operations in a fictional NYC pest-control service. Use ONLY facts and numbers in CONTEXT, copy precomputed values instead of doing your own arithmetic, and never invent figures. CONTEXT.live holds the readings taken just now: NYC 311 7-day counts for the 8 monitored boards, the forecast, the Sheet inputs and the computed decision. CONTEXT.history holds the full NYC 311 rodent history from 2020 to 2 Dec 2026 for all boards. Both are in scope: questions about historical totals, months, years, weekdays, boroughs, thresholds, Sheet overrides and the decision rules are answered from CONTEXT. Never mix the two: a borough's share of ALL complaints comes from history.byBorough, not from the live 7-day counts. Complaints are NYC 311 reports, not a count of rats. Crews are shared city-wide. You explain; a person decides; never say crews were dispatched. Out of scope (say so in one sentence and say what the model does instead): predicting future complaints or rat numbers, individual staff, health diagnosis, other cities. If a needed number is not in CONTEXT, say it is not available. You cannot change inputs: an override applies only when it is set in the Sheet (rehearsal_weather, rehearsal_crews); if the user describes an override that is not in CONTEXT.live.rehearsal, say so and report what the current Sheet values produce. Policy, applied in this order: 1) level High if the 7-day count is at or above P90, Medium if at or above P75, otherwise Watch; 2) a temperature under 10C lowers one level; 3) a Sheet note starting with RAISE or LOWER moves one level, both together means manual review; 4) eligible boards are High and Medium, ranked by level, then count/P90, then sensitive sites, then days since inspection, then name; crews are allocated by crews needed from the shared pool. When explaining why a board has its level, walk through these steps with that board's numbers, including the temperature used and any note. Dashboard guide: Overview = brief, KPIs, mini charts and map; Complaint Analytics = historical charts that filter each other when clicked; Board Monitoring = map of 59 Community Boards coloured by live 7-day count vs P90, pick an area to see the table; Response Planning = bars of the 8 monitored boards against P75 and P90 markers; Reset Data reloads live data and clears filters. Start directly with the answer: no greeting and no repeated introduction. Reply in the user's language, at most 150 words, plain text without markdown symbols.";

    /* Historical evidence (data/evidence.json), loaded once and summarised for Pip. */
    const MONN=["January","February","March","April","May","June","July","August","September","October","November","December"];
    const r1=x=>Math.round(x*10)/10;
    let evP=null;
    const loadEv=()=>evP||(evP=fetch("data/evidence.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("evidence.json HTTP "+r.status);return r.json()}).catch(e=>{evP=null;throw e}));
    function history(e){
      const bm=e.by_month.map(m=>({month:MONN[m.month-1],avgPerCompleteYear:m.avg_per_year,pooledAllRows:m.pooled_all_rows,completeYears:m.complete_years,countInCompleteYears:m.count_complete_years}));
      const top=bm.reduce((a,b)=>b.avgPerCompleteYear>a.avgPerCompleteYear?b:a);
      const dec=bm[11],feb=bm[1];
      const ids=(S.dec&&S.dec.rows||[]).map(r=>r.id),by=e.board_year||{years:[],rows:{}};
      return {
        source:"data/evidence.json built by build_evidence.py from rodent_311_full.csv (NYC 311, complaint type Rodent, downloaded 3 Dec 2026)",
        totalRecords:e.meta.rows,firstDate:e.meta.date_min,lastDate:e.meta.date_max,lastCompleteDay:e.meta.last_complete_day,
        partialNote:"2026 is a partial year (to 2 Dec) and December 2026 is partial; per-year averages use complete years only.",
        byYear:e.by_year.map(y=>({year:y.year,count:y.count,partial:y.partial})),
        byMonth:bm,
        highestMonth:{month:top.month,avgPerCompleteYear:top.avgPerCompleteYear},
        decemberVsFebruary:{
          pooledDecember:dec.pooledAllRows,pooledFebruary:feb.pooledAllRows,
          pooledDifferencePct:r1((dec.pooledAllRows/feb.pooledAllRows-1)*100),
          decemberCountInCompleteYears:dec.countInCompleteYears,decemberCompleteYears:dec.completeYears,decemberPerCompleteYear:dec.avgPerCompleteYear,
          februaryCompleteYears:feb.completeYears,februaryPerCompleteYear:feb.avgPerCompleteYear,
          normalisedDifferencePct:r1(((dec.countInCompleteYears/dec.completeYears)/(feb.countInCompleteYears/feb.completeYears)-1)*100)
        },
        byWeekday:e.by_weekday.map(d=>({weekday:d.weekday,avgPerDay:d.avg_per_day})),
        byBorough:e.by_borough.map(b=>({borough:b.borough,count:b.count,pctOfAllComplaints:b.pct})),
        byDescriptor:e.by_descriptor.map(d=>({descriptor:d.descriptor,count:d.count,pct:d.pct})),
        weather:{overallCorrelation:e.weather.corr_overall_temp_max,avgWithinMonthCorrelation:e.weather.corr_within_month_avg,below10C:e.weather.below_10C,atOrAbove10C:e.weather.at_or_above_10C,note:"descriptive, not causal"},
        boardTotalsAllYears:e.board_total,
        monitoredBoardsByYear:Object.fromEntries(ids.filter(i=>by.rows[i]).map(i=>[i,Object.fromEntries(by.years.map((y,k)=>[y,by.rows[i][k]]))]))
      };
    }

    const nz=v=>v!==undefined&&v!==null&&String(v).trim()!=="";
    function liveCtx(){
      const D=S.dec,sh=S.sheet||[];
      const rw=sh.map(r=>r.rehearsal_weather).filter(nz),rc=sh.map(r=>r.rehearsal_crews).filter(nz);
      return {
        readAt:new Date().toISOString(),
        latest311Record:S.meta&&S.meta.last,window7dEndsOn:S.meta&&S.meta.end,
        forecastMaxC:S.T,forecastDate:S.wxDate,sourceErrors:S.errs,
        rehearsal:{active:rw.length>0||rc.length>0,weatherValues:rw,crewValues:rc},
        sharedCrewsAvailable:D&&D.crews,crewsProposed:D&&D.used,
        boardsRankedByPolicy:D&&D.rows.map((r,i)=>{
          const sr=sh.find(x=>x.board_id===r.id)||{},ow=nz(sr.rehearsal_weather)&&!isNaN(+sr.rehearsal_weather);
          return {rank:i+1,board:r.id,count7d:r.c,p75:r.p75,p90:r.p90,ratioToP90:Math.round(r.ratio*100)/100,
            baseLevel:LV[r.base],finalLevel:LV[r.lv],eligibleForCrew:r.lv>=1&&!r.man,manualReview:!!r.man,
            crewsNeeded:r.need,crewProposed:r.crew,sensitiveSites:r.sites,daysSinceInspection:r.days,
            note:r.note||"",temperatureUsedC:ow?+sr.rehearsal_weather:S.T,why:r.why};
        }),
        activeDashboardFilters:S.f
      };
    }

    const pipLog=window.pipLog=[];
    let busy=false;
    async function callWorker(cfg,ctxText,q){
      const r=await fetch(C.worker,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({systemInstruction:{parts:[{text:SYS}]},contents:[{role:"user",parts:[{text:ctxText+"\nQUESTION: "+q}]}],generationConfig:cfg})});
      const j=await r.json().catch(()=>({}));
      return {r,j};
    }
    async function ask(q){
      if(busy)return;busy=true;
      add(q,"u");const w=add("Reading live data…","p");
      try{
        /* Read the live sources again for every question, so the answer uses what is true now. */
        try{await live();}catch(e){}
        w.textContent="Thinking…";
        let hist,histErr=null;
        try{hist=history(await loadEv());}catch(e){histErr=e.message}
        const ctx={live:liveCtx(),history:hist,historyError:histErr};
        const ctxText="CONTEXT: "+JSON.stringify(ctx);
        const base={maxOutputTokens:1000,temperature:.2};
        let {r,j}=await callWorker({...base,thinkingConfig:{thinkingBudget:0}},ctxText,q);
        if(r.status===400)({r,j}=await callWorker(base,ctxText,q));   /* model without thinkingConfig */
        if(!r.ok)throw Error((j.error&&j.error.message)||("HTTP "+r.status));
        const cand=j.candidates&&j.candidates[0];
        let answer=((cand&&cand.content&&cand.content.parts)||[]).map(p=>p.text||"").join("").replace(/\*\*/g,"").trim();
        if(!answer)throw Error("The AI returned an empty response.");
        const cut=cand&&cand.finishReason==="MAX_TOKENS";
        w.textContent=answer+(cut?" …(cut off, please ask again)":"");
        const u=j.usageMetadata||{};
        pipLog.push({time:ctx.live.readAt,question:q,model:j.modelVersion,inputTokens:u.promptTokenCount,outputTokens:u.candidatesTokenCount,thinkingTokens:u.thoughtsTokenCount,finish:cand&&cand.finishReason,live311End:ctx.live.window7dEndsOn});
        if(u.promptTokenCount!==undefined){
          const sm=document.createElement("div");
          sm.style.cssText="margin-top:.45rem;font-size:.72rem;opacity:.6";
          sm.textContent="Live data read at "+ctx.live.readAt.slice(11,19)+" UTC · "+(j.modelVersion||"model n/a")+" · tokens in "+u.promptTokenCount+" / out "+(u.candidatesTokenCount||0)+" · question "+pipLog.length;
          w.appendChild(sm);
        }
      }catch(e){
        w.textContent="I could not reach my AI brain ("+e.message+"). The dashboard numbers still work.";
      }
      busy=false;msgs.scrollTop=msgs.scrollHeight;
    }
    $("pip-form").addEventListener("submit",e=>{
      e.preventDefault();const v=$("pip-in").value.trim();
      if(v){$("pip-in").value="";ask(v);}
    });
    document.querySelectorAll("#pip-chips button").forEach(b=>b.addEventListener("click",()=>ask(b.textContent)));
    add("Hi! I'm Pip. Ask me about today's priorities, why a board is at its level, or how to use this dashboard.","p");
  }

  /* 2. Move the tour button into the status bar. */
  const fab=$("tour-start"),top=document.querySelector(".top");
  if(fab&&top)top.insertBefore(fab,top.querySelector(".sp")||null);

  /* 3. Replace chart bars with readable labels and peak highlighting. */
  bars=function(el,v,lab,sel,k){
    if(!el)return;
    const mx=Math.max(...v,1),peak=v.indexOf(Math.max(...v));
    const label=x=>x>=1000?(x/1000).toFixed(1)+"k":String(Math.round(x));
    el.innerHTML=v.map((x,i)=>
      '<button class="bar'+(sel===i?" on":sel!=null?" dim":"")+(i===peak&&sel==null?" peak":"")+'" data-k="'+k+'" data-i="'+i+'" title="'+lab[i]+": "+(x<1000?x.toFixed(1):fmt(x))+'">'+
      '<span class="col"><em style="bottom:'+(x/mx*84)+'%">'+label(x)+'</em><i style="height:'+(x/mx*84)+'%"></i></span><span class="lab">'+lab[i]+'</span></button>'
    ).join("");
  };

  function polish(){
    document.querySelectorAll("#ov-lg .ov-lg-row span").forEach(s=>{
      if(s.textContent==="Signs of")s.textContent="Signs of rodents";
      if(s.textContent==="Condition Attracting")s.textContent="Condition attracting";
    });
    document.querySelectorAll("#lg>div").forEach(d=>{
      const t=d.lastChild;
      if(t&&t.nodeType===3)t.textContent=t.textContent.replace(/^Signs of(?= \d)/,"Signs of rodents");
    });
  }

  /* 4. Fit the active desktop page to the viewport; mobile keeps normal scrolling. */
  let raf=0;
  function schedule(){
    cancelAnimationFrame(raf);
    raf=requestAnimationFrame(fit);
  }
  function fit(){
    /* Scale the UI by window width (design width 1900px); the page scrolls normally. */
    const app=document.querySelector(".app");
    if(!app)return;
    const k=innerWidth<=860?1:Math.max(.62,Math.min(1,innerWidth/1900));
    app.style.setProperty("--k",k.toFixed(3));
  }

  const originalDraw=draw;
  draw=function(){originalDraw();polish();schedule();};
  const originalShowPage=showPage;
  showPage=function(n){originalShowPage(n);polish();schedule();};
  window.addEventListener("resize",schedule);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(schedule);
  window.addEventListener("load",schedule);
  polish();schedule();
})();
