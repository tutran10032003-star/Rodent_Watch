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
    const SYS="You are Pip, the friendly guide for Rodent Watch, an NYC 311 rodent-complaint decision-support dashboard. Use ONLY the supplied CONTEXT; never invent figures. IMPORTANT SCOPE: Historical NYC complaint analytics, borough shares, annual totals, month/weekday patterns, and explanations of current monitored-board priorities ARE IN SCOPE whenever the relevant evidence is supplied. Do not reject them as out of scope. Only future predictions (future rat population or future complaint levels) and questions about places/data outside NYC are out of scope. If an NYC answer is not present in the supplied context, say the dashboard context does not currently contain it; do not call it out of scope. Use EVIDENCE for historical questions, not the eight monitored boards. Use LIVE BOARD DATA and PUBLISHED SHEET INPUTS for current priorities and rehearsal questions. For Brooklyn's share, use the borough-wide count divided by all dataset rows, not the monitored-board sample. For a rehearsal, use the published rehearsal_weather and rehearsal_crews values shown in CONTEXT; if they do not match the requested scenario, explain that the published Sheet has not updated and do not substitute current defaults. Complaints are NYC 311 reports, not a count of rats. Crews are shared city-wide; proposed allocations are recommendations, never dispatched crews. Explain: High if live 7-day count >= P90; Medium if >= P75; otherwise Watch; operational notes RAISE/LOWER adjust one level; conflicting notes require manual review; rank by level, count/P90, sensitive sites, then days since inspection. Explain weather only if the current policy includes a weather adjustment. A board is eligible for a crew ONLY if its final level is High or Medium; Watch boards are never eligible and never receive a crew. When asked which boards are eligible, list only the High and Medium boards, then name the Watch boards separately. DATES: the historical evidence ends on evidenceDateRange.to (last complete day lastCompleteDay); December 2026 in the historical file is only partial up to that date. liveWindow.end is a different, later date that belongs only to the live 7-day count; never use it as the end of the historical data. Do not start with a greeting or introduce yourself; answer directly. Use plain text without markdown symbols. Keep answers clear and under 140 words.";

    async function ask(q){
      add(q,"u");const w=add("Refreshing live data…","p");
      try{
        /* Refresh NYC 311, forecast and the published Sheet before EVERY question. */
        await live();
        w.textContent="Checking the latest evidence…";
        const er=await fetch("data/evidence.json",{cache:"no-store"});
        if(!er.ok)throw Error("Historical evidence could not be loaded (HTTP "+er.status+").");
        const E=await er.json();
        const D=S.dec;
        const byMonth=(E.by_month||[]).map(x=>({
          month:x.month,pooled:x.pooled_all_rows,
          completeYears:x.complete_years,
          countInCompleteYears:x.count_complete_years,
          averagePerCompleteYear:x.avg_per_year
        }));
        const dec=byMonth.find(x=>x.month===12),feb=byMonth.find(x=>x.month===2);
        const ctx={
          evidenceSource:E.meta&&E.meta.source,
          evidenceDateRange:{from:E.meta&&E.meta.date_min,to:E.meta&&E.meta.date_max},
          lastCompleteDay:E.meta&&E.meta.last_complete_day,
          evidenceTotalRows:E.meta&&E.meta.rows,
          historicalAnnualCounts:E.by_year,
          historicalMonthlyAverages:byMonth,
          historicalWeekdayAverages:E.by_weekday,
          historicalBoroughShares:E.by_borough,
          decemberComparison:dec&&feb?{
            december:{pooled:dec.pooled,completeYears:dec.completeYears,
              countInCompleteYears:dec.countInCompleteYears,
              averagePerCompleteYear:dec.averagePerCompleteYear},
            february:{pooled:feb.pooled,completeYears:feb.completeYears,
              countInCompleteYears:feb.countInCompleteYears,
              averagePerCompleteYear:feb.averagePerCompleteYear},
            normalizedDifferencePct:Math.round(Math.abs(dec.averagePerCompleteYear-feb.averagePerCompleteYear)/feb.averagePerCompleteYear*1000)/10
          }:null,
          liveWindow:{
            latest311Record:S.meta&&S.meta.last,
            start:S.meta&&S.meta.st,end:S.meta&&S.meta.end,
            forecastMaxC:S.T,forecastDate:S.wxDate,
            errors:S.errs
          },
          publishedSheetInputs:(S.sheet||[]).map(r=>({
            board:r.board_id,crewsAvailable:r.crews_available,
            crewsNeeded:r.crews_needed,sensitiveSites:r.sensitive_sites,
            daysSinceInspection:r.last_inspection_days,notes:r.notes,
            rehearsalWeatherC:r.rehearsal_weather,
            rehearsalCrews:r.rehearsal_crews
          })),
          currentDecision:D?{
            sharedCrews:D.crews,crewsProposed:D.used,
            boards:D.rows.map(r=>({
              board:r.id,count7d:r.c,p75:r.p75,p90:r.p90,
              baseLevel:LV[r.base],finalLevel:LV[r.lv],
              crewProposed:r.crew,crewsNeeded:r.need,
              sensitiveSites:r.sites,daysSinceInspection:r.days,
              note:r.note,explanation:r.why
            }))
          }:null,
          activeFilters:S.f
        };
        w.textContent="Pip is checking your question…";
        const r=await fetch(C.worker,{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({
            systemInstruction:{parts:[{text:SYS}]},
            contents:[{role:"user",parts:[{text:"CONTEXT: "+JSON.stringify(ctx)+"\nQUESTION: "+q}]}],
            generationConfig:{maxOutputTokens:900,temperature:.2}
          })
        });
        const j=await r.json();
        if(!r.ok)throw Error((j.error&&j.error.message)||("HTTP "+r.status));
        const answer=j.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("");
        if(!answer)throw Error("The AI returned an empty response.");
        w.textContent=answer.replace(/\*\*(.+?)\*\*/g,"$1").replace(/`/g,"").replace(/^\s*\*\s+/gm,"• ").trim();
      }catch(e){
        w.textContent="I could not reach my AI brain ("+e.message+"). The dashboard numbers still work.";
      }
      msgs.scrollTop=msgs.scrollHeight;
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