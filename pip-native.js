/* Native Pip, chart polish, viewport fit and guided tour for main Rodent Watch. */
(function(){
  const APP=window.RodentWatchApp;
  if(!APP)return;
  const {C,S,LV,$}=APP;
  C.worker="https://misty-dream-be18.tutran10032003.workers.dev/";

  /* Native Ask Pip chat; no iframe and no duplicated mascot. */
  const page=$("page-pip");
  if(page){
    const msgs=$("pip-msgs");
    const add=(t,c)=>{
      const d=document.createElement("div");d.className="pip-msg "+c;
      d.textContent=t;msgs.appendChild(d);msgs.scrollTop=msgs.scrollHeight;return d;
    };
    const SYS="You are Pip, a friendly mouse guide inside Rodent Watch, a decision-support dashboard for the Head of Pest Control Operations in a fictional NYC pest-control service. Use ONLY the numbers in CONTEXT and never invent figures. Complaints are NYC 311 reports, not a count of rats. There are shared city-wide crews, not crews per board. You explain; a person decides, and you never say crews were dispatched. If asked something outside this data (individual staff, health risk, other cities, predictions of future complaints) say it is out of scope. Dashboard guide: Overview = action brief and KPIs; Complaint Analytics = historical charts and category filters; Board Monitoring = map of 59 Community Boards coloured by live 7-day count vs P90; Response Planning = monitored boards against P75 and P90 markers; About = sources, freshness and limitations. Policy: level is High if the 7-day count is at or above the board's P90, Medium if at or above P75, otherwise Watch; a forecast max under 10C lowers one level; sheet notes RAISE or LOWER move one level; conflicting notes need manual review; ranking is level, then count/P90, then sensitive sites, then inspection days. Answer in the user's language in under 120 words.";
    async function ask(q){
      add(q,"u");const w=add("Thinking…","p");const D=S.dec;
      const ctx={
        latest311Record:S.meta&&S.meta.last,window7dEndsOn:S.meta&&S.meta.end,
        forecastMaxC:S.T,errors:S.errs,sharedCrews:D&&D.crews,crewsProposed:D&&D.used,
        boards:D&&D.rows.map(r=>({
          board:r.id,count7d:r.c,p75:r.p75,p90:r.p90,
          baseLevel:LV[r.base],finalLevel:LV[r.lv],crewProposed:r.crew,
          crewNeed:r.need,sensitiveSites:r.sites,daysSinceInspection:r.days,
          note:r.note,why:r.why
        })),
        activeFilters:S.f
      };
      try{
        const r=await fetch(C.worker,{
          method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({
            systemInstruction:{parts:[{text:SYS}]},
            contents:[{role:"user",parts:[{text:"CONTEXT: "+JSON.stringify(ctx)+"\nQUESTION: "+q}]}],
            generationConfig:{maxOutputTokens:500,temperature:.3}
          })
        });
        const j=await r.json();
        if(!r.ok)throw Error((j.error&&j.error.message)||("HTTP "+r.status));
        const answer=j.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("");
        if(!answer)throw Error("The AI returned an empty response.");
        w.textContent=answer;
      }catch(e){w.textContent="I could not reach my AI brain ("+e.message+"). The dashboard numbers still work."}
      msgs.scrollTop=msgs.scrollHeight;
    }
    $("pip-form").addEventListener("submit",e=>{
      e.preventDefault();const v=$("pip-in").value.trim();
      if(v){$("pip-in").value="";ask(v)}
    });
    document.querySelectorAll("#pip-chips button").forEach(b=>b.addEventListener("click",()=>ask(b.textContent)));
    add("Hi! I'm Pip. Ask me about today's priorities, why a board is at its level, or how to use this dashboard.","p");
  }

  /* Chart labels and highlighted peak, using the existing filter state. */
  APP.setBars(function(el,v,lab,sel,k){
    if(!el)return;
    const mx=Math.max(...v,1),peak=v.indexOf(Math.max(...v));
    const label=x=>x>=1000?(x/1000).toFixed(1)+"k":String(Math.round(x));
    el.innerHTML=v.map((x,i)=>
      '<button class="bar'+(sel===i?" on":sel!=null?" dim":"")+(i===peak&&sel==null?" peak":"")+'" data-k="'+k+'" data-i="'+i+'" title="'+lab[i]+': '+fmtSafe(x)+'">'+
      '<span class="col"><em>'+label(x)+'</em><i style="height:'+(x/mx*84)+'%"></i></span><span class="lab">'+lab[i]+'</span></button>'
    ).join("");
  });
  function fmtSafe(x){return Math.round(x).toLocaleString("en-US")}
  function polish(){
    document.querySelectorAll("#lg>div").forEach(d=>{
      if(d.textContent.trim()==="Signs of")d.textContent="Signs of Rodents";
    });
  }
  APP.wrapDraw(()=>{polish();scheduleFit()});
  APP.wrapShowPage(()=>{polish();scheduleFit()});

  /* Guided tour across the existing main pages. */
  const steps=[
    {page:"overview",target:".brief",title:"Today's Action Brief",copy:"Start here for the current operational summary and the main issues that need attention."},
    {page:"analytics",target:"#category-test-cards",title:"Complaint Analytics",copy:"Explore historical complaint patterns. Select a category or chart bar to cross-filter the other charts."},
    {page:"board",target:"#map",title:"Board Monitoring",copy:"Review the original map of all 59 NYC Community Boards. Select a board to inspect its live 7-day activity against its historical baseline."},
    {page:"response",target:"#rp-rows",title:"Response Planning",copy:"Review the proposed priority order and shared crew allocation. These are decision-support recommendations, not dispatch orders."},
    {page:"pip",target:"#tour-box-pip",title:"Ask Pip",copy:"Ask Pip to explain the dashboard, thresholds and today's board priorities using the available data."}
  ];
  let step=0;
  const modal=$("tour-modal"),title=$("tour-title"),copy=$("tour-copy"),progress=$("tour-progress"),prev=$("tour-prev"),next=$("tour-next"),close=$("tour-close");
  let highlighted=null;
  function clearHighlight(){if(highlighted)highlighted.classList.remove("tour-highlight");highlighted=null}
  function showStep(n){
    step=Math.max(0,Math.min(steps.length-1,n));clearHighlight();
    const x=steps[step];APP.showPage(x.page);
    title.textContent=x.title;copy.textContent=x.copy;progress.textContent=(step+1)+" / "+steps.length;
    prev.disabled=step===0;next.textContent=step===steps.length-1?"Finish":"Next →";
    requestAnimationFrame(()=>{
      const target=document.querySelector(x.target);
      if(target){highlighted=target;target.classList.add("tour-highlight");if(x.page!=="pip")target.scrollIntoView({block:"nearest",behavior:"smooth"})}
    });
  }
  function endTour(){clearHighlight();modal.hidden=true}
  $("tour-start").addEventListener("click",()=>{modal.hidden=false;showStep(0)});
  prev.addEventListener("click",()=>showStep(step-1));
  next.addEventListener("click",()=>step===steps.length-1?endTour():showStep(step+1));
  close.addEventListener("click",endTour);
  modal.addEventListener("click",e=>{if(e.target===modal)endTour()});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.hidden)endTour()});

  /* Scale desktop pages to the available viewport; mobile retains normal scrolling. */
  let raf=0;
  function scheduleFit(){cancelAnimationFrame(raf);raf=requestAnimationFrame(fit)}
  function fit(){
    const app=document.querySelector(".app");if(!app)return;
    if(innerWidth<=860||document.body.classList.contains("pip-lock")){app.style.setProperty("--k","1");return}
    app.classList.add("measuring");app.style.setProperty("--k","1");
    let lo=.5,hi=1,best=.5;
    for(let i=0;i<12;i++){
      const k=(lo+hi)/2;app.style.setProperty("--k",k);
      if(app.offsetHeight*k<=innerHeight){best=k;lo=k}else hi=k;
    }
    app.classList.remove("measuring");app.style.setProperty("--k",best.toFixed(3));
  }
  window.addEventListener("resize",scheduleFit);
  window.addEventListener("load",scheduleFit);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(scheduleFit);
  scheduleFit();
})();
