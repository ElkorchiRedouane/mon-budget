const KEY="mon_budget_pwa_v1";
const DAY=86400000;
const defaults={
 settings:{anchorDate:"2026-08-20",periodDays:14,salaryAmount:2300,initialBalance:0,reserve:300,orangeThreshold:500,comfortableThreshold:1000,projectionPeriods:12},
 recurring:[
  {id:"salary",name:"Salaire principal",amount:2300,frequency:"biweekly",refDate:"2026-08-20",type:"income",category:"Salaire"},
  {id:"rent",name:"Loyer",amount:943,frequency:"monthly",refDate:"2026-09-01",type:"expense",category:"Logement"},
  {id:"insurance",name:"Assurances",amount:76,frequency:"monthly",refDate:"2026-09-05",type:"expense",category:"Assurances"},
  {id:"internet",name:"Internet",amount:45.94,frequency:"monthly",refDate:"2026-09-05",type:"expense",category:"Télécom"},
  {id:"mobile",name:"Mobile",amount:191.62,frequency:"monthly",refDate:"2026-09-12",type:"expense",category:"Télécom"},
  {id:"school",name:"École",amount:360,frequency:"monthly",refDate:"2026-09-15",type:"expense",category:"Enfants"},
  {id:"saaq",name:"SAAQ / auto",amount:0,frequency:"monthly",refDate:"2026-09-15",type:"expense",category:"Transport"},
  {id:"hydro",name:"Hydro",amount:38,frequency:"monthly",refDate:"2026-09-18",type:"expense",category:"Services"},
  {id:"gas",name:"Gaz",amount:300,frequency:"monthly",refDate:"2026-09-18",type:"expense",category:"Transport"},
  {id:"grocery",name:"Épicerie",amount:200,frequency:"weekly",refDate:"2026-08-20",type:"expense",category:"Épicerie"},
  {id:"saving",name:"Épargne automatique",amount:0,frequency:"biweekly",refDate:"2026-08-20",type:"saving",category:"Épargne"},
  {id:"buffer",name:"Marge imprévus",amount:80,frequency:"weekly",refDate:"2026-08-20",type:"expense",category:"Imprévus"}
 ],
 transactions:[],
 cards:[
  {id:"desjardins",name:"Desjardins",balance:0,limit:10000,payment:500,include:false,apr:0,minPayment:0},
  {id:"costco",name:"Costco",balance:0,limit:2500,payment:250,include:false,apr:0,minPayment:0},
  {id:"walmart",name:"Walmart",balance:0,limit:1000,payment:150,include:false,apr:0,minPayment:0}
 ],
 goals:[
  {id:"emergency",name:"Fonds d’urgence",target:10000,current:0,perPeriod:250},
  {id:"vacation",name:"Vacances",target:3000,current:0,perPeriod:150},
  {id:"car",name:"Voiture / projet",target:8000,current:0,perPeriod:200}
 ],
 selectedPeriod:0
};
let state=load();
const CAD=new Intl.NumberFormat("fr-CA",{style:"currency",currency:"CAD",minimumFractionDigits:2});
const DATE=new Intl.DateTimeFormat("fr-CA",{day:"2-digit",month:"short",year:"numeric"});
const DATE2=new Intl.DateTimeFormat("fr-CA",{day:"2-digit",month:"short"});
function clone(v){return JSON.parse(JSON.stringify(v))}
function load(){try{const x=JSON.parse(localStorage.getItem(KEY));if(!x)return clone(defaults);return {...clone(defaults),...x,settings:{...defaults.settings,...(x.settings||{})},recurring:x.recurring||clone(defaults.recurring),transactions:x.transactions||[],cards:x.cards||clone(defaults.cards),goals:x.goals||clone(defaults.goals)}}catch(e){return clone(defaults)}}
function save(){localStorage.setItem(KEY,JSON.stringify(state))}
function $(id){return document.getElementById(id)}
function uid(p){return p+"_"+Date.now()+"_"+Math.random().toString(36).slice(2,7)}
function esc(s=""){return String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[m]))}
function d(s){return new Date(s+"T12:00:00")}
function iso(x){x=new Date(x);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`}
function add(x,n){x=new Date(x);x.setDate(x.getDate()+n);return x}
function clamp(n,a,b){return Math.max(a,Math.min(b,n))}
function period(i){const start=add(d(state.settings.anchorDate),i*state.settings.periodDays);return {i,name:"P"+(i+1),start,end:add(start,state.settings.periodDays-1)}}
function currentIndex(){return clamp(Math.floor((new Date()-d(state.settings.anchorDate))/DAY/state.settings.periodDays),0,state.settings.projectionPeriods-1)}
function monthlyOccurs(item,p){
 const ref=d(item.refDate),due=ref.getDate(),months=[[p.start.getFullYear(),p.start.getMonth()],[p.end.getFullYear(),p.end.getMonth()]];
 for(const [y,m] of months){const last=new Date(y,m+1,0).getDate(),x=new Date(y,m,Math.min(due,last),12);if(x>=p.start&&x<=p.end&&x>=ref)return true}
 return false
}
function recurringAmount(item,p){
 const a=+item.amount||0,ref=d(item.refDate);if(!a||p.end<ref)return 0;
 if(item.frequency==="weekly")return a*2;
 if(item.frequency==="biweekly")return a;
 if(item.frequency==="monthly")return monthlyOccurs(item,p)?a:0;
 if(item.frequency==="once")return ref>=p.start&&ref<=p.end?a:0;
 return 0
}
function txs(p){return state.transactions.filter(t=>{const x=d(t.date);return x>=p.start&&x<=p.end})}
function cardPayments(){return state.cards.filter(c=>c.include).reduce((s,c)=>s+(+c.payment||0),0)}
function calcPeriod(i,prevEnd){
 const p=period(i),rec=state.recurring.map(r=>({...r,v:recurringAmount(r,p)})),tx=txs(p);
 const recIncome=rec.filter(x=>x.type==="income").reduce((s,x)=>s+x.v,0);
 const recExpense=rec.filter(x=>x.type==="expense").reduce((s,x)=>s+x.v,0);
 const recSaving=rec.filter(x=>x.type==="saving").reduce((s,x)=>s+x.v,0);
 const txIncome=tx.filter(x=>x.type==="income").reduce((s,x)=>s+(+x.amount||0),0);
 const txExpense=tx.filter(x=>x.type==="expense").reduce((s,x)=>s+(+x.amount||0),0);
 const txSaving=tx.filter(x=>x.type==="saving").reduce((s,x)=>s+(+x.amount||0),0);
 const txAdj=tx.filter(x=>x.type==="adjustment").reduce((s,x)=>s+(+x.amount||0),0);
 const txAdjNeg=tx.filter(x=>x.type==="adjustmentNegative").reduce((s,x)=>s+(+x.amount||0),0);
 const start=i===0?(+state.settings.initialBalance||0):prevEnd;
 const income=recIncome+txIncome,out=recExpense+txExpense+recSaving+txSaving+cardPayments();
 const end=start+income-out+txAdj-txAdjNeg,free=end-(+state.settings.reserve||0),daily=Math.max(0,free)/state.settings.periodDays;
 const status=free<0?"bad":free<state.settings.orangeThreshold?"warn":free>=state.settings.comfortableThreshold?"good":"mid";
 return {p,rec,tx,start,income,out,end,free,daily,recExpense,recSaving,txExpense,txSaving}
}
function projection(){let prev=+state.settings.initialBalance||0;return Array.from({length:state.settings.projectionPeriods},(_,i)=>{const r=calcPeriod(i,prev);prev=r.end;return r})}
function statusText(s){return {bad:"🔴 Déficit",warn:"🟠 Serré",mid:"🟡 Correct",good:"🟢 Confortable"}[s]}
function toast(msg){const x=$("toast");x.textContent=msg;x.classList.remove("hidden");setTimeout(()=>x.classList.add("hidden"),1600)}
function modal(title,body){$("modalTitle").textContent=title;$("modalBody").innerHTML=body;$("modalWrap").classList.remove("hidden")}
function closeModal(){$("modalWrap").classList.add("hidden")}
function showView(name){
 document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));$(name).classList.add("active");
 document.querySelectorAll(".bottomnav button").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
 window.scrollTo({top:0,behavior:"smooth"});if(name==="dashboard")setTimeout(renderDashboard,20)
}
function renderDashboard(){
 const rows=projection();state.selectedPeriod=clamp(state.selectedPeriod||0,0,rows.length-1);const r=rows[state.selectedPeriod];
 $("periodTitle").textContent=r.p.name+" · période de paie";$("periodDates").textContent=DATE.format(r.p.start)+" → "+DATE.format(r.p.end);
 $("kpiStart").textContent=CAD.format(r.start);$("kpiIncome").textContent=CAD.format(r.income);$("kpiOut").textContent=CAD.format(r.out);$("kpiFree").textContent=CAD.format(r.free);
 $("dailyFree").textContent=CAD.format(r.daily);$("recExpense").textContent=CAD.format(r.recExpense);$("txExpense").textContent=CAD.format(r.txExpense);$("savingTotal").textContent=CAD.format(r.recSaving+r.txSaving);$("reserveDisplay").textContent=CAD.format(state.settings.reserve);
 $("statusCard").className="status s-"+r.status;$("statusCard").innerHTML=`<span>${statusText(r.status)}</span><span>${CAD.format(r.free)} libre</span>`;
 renderChart(rows);renderCardsSummary();renderGoalsSummary()
}
function renderChart(rows){
 const c=$("chart"),ctx=c.getContext("2d"),ratio=window.devicePixelRatio||1,w=c.clientWidth||320,h=180;c.width=w*ratio;c.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
 const vals=rows.map(r=>r.end),min=Math.min(0,...vals),max=Math.max(1,...vals),pad=24,x=i=>pad+i*((w-pad*2)/Math.max(1,vals.length-1)),y=v=>h-pad-(v-min)/Math.max(1,max-min)*(h-pad*2);
 ctx.strokeStyle="#dfe6ed";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(pad,h-pad);ctx.lineTo(w-pad,h-pad);ctx.stroke();
 ctx.strokeStyle="#2869d7";ctx.lineWidth=3;ctx.beginPath();vals.forEach((v,i)=>i?ctx.lineTo(x(i),y(v)):ctx.moveTo(x(i),y(v)));ctx.stroke();
 ctx.fillStyle="#102a43";vals.forEach((v,i)=>{ctx.beginPath();ctx.arc(x(i),y(v),3.3,0,Math.PI*2);ctx.fill()});
 ctx.fillStyle="#6d7a88";ctx.font="10px -apple-system";ctx.fillText(CAD.format(max),2,12);ctx.fillText(CAD.format(min),2,h-6)
}
function renderCardsSummary(){
 const debt=state.cards.reduce((s,c)=>s+(+c.balance||0),0),lim=state.cards.reduce((s,c)=>s+(+c.limit||0),0),u=lim?debt/lim*100:0;
 $("cardsSummary").innerHTML=`<div class="summary"><span>Dette totale</span><strong>${CAD.format(debt)}</strong></div><div class="summary"><span>Utilisation</span><strong>${u.toFixed(1)} %</strong></div><div class="summary"><span>Paiements inclus / période</span><strong>${CAD.format(cardPayments())}</strong></div>`
}
function renderGoalsSummary(){
 $("goalsSummary").innerHTML=state.goals.slice(0,3).map(g=>{const pct=g.target?Math.min(100,g.current/g.target*100):0;return `<div class="summary" style="display:block"><div style="display:flex;justify-content:space-between"><span>${esc(g.name)}</span><strong>${pct.toFixed(0)} %</strong></div><div class="progress"><span style="width:${pct}%"></span></div></div>`}).join("")
}
function renderPeriods(){
 $("periodsTable").innerHTML=`<table class="datatable"><thead><tr><th>Période</th><th>Dates</th><th>Solde début</th><th>Revenus</th><th>Sorties</th><th>Solde fin</th><th>Libre</th><th>$/jour</th><th>Statut</th></tr></thead><tbody>${projection().map(r=>`<tr><td>${r.p.name}</td><td>${DATE2.format(r.p.start)}–${DATE2.format(r.p.end)}</td><td>${CAD.format(r.start)}</td><td>${CAD.format(r.income)}</td><td>${CAD.format(r.out)}</td><td>${CAD.format(r.end)}</td><td>${CAD.format(r.free)}</td><td>${CAD.format(r.daily)}</td><td>${statusText(r.status)}</td></tr>`).join("")}</tbody></table>`
}
function renderTx(){
 const a=[...state.transactions].sort((x,y)=>y.date.localeCompare(x.date)).slice(0,30);
 $("txList").innerHTML=a.length?a.map(t=>`<div class="item"><div class="itemhead"><div><div class="itemtitle">${esc(t.category)}</div><div class="meta">${DATE.format(d(t.date))} · ${esc(t.description||t.type)}</div></div><div class="amount">${t.type==="expense"||t.type==="adjustmentNegative"?"−":"+"}${CAD.format(t.amount)}</div></div><div class="actions"><button class="mini delete" onclick="deleteTx('${t.id}')">Supprimer</button></div></div>`).join(""):`<p class="muted">Aucune transaction.</p>`
}
window.deleteTx=id=>{state.transactions=state.transactions.filter(x=>x.id!==id);save();renderAll();toast("Transaction supprimée")}
const freqLabel=f=>({weekly:"Hebdomadaire",biweekly:"Aux 2 semaines",monthly:"Mensuel",once:"Ponctuel"}[f]||f);
const typeLabel=t=>({income:"Revenu",expense:"Dépense",saving:"Épargne"}[t]||t);
function renderRecurring(){
 $("recurringList").innerHTML=state.recurring.map(x=>`<div class="item"><div class="itemhead"><div><div class="itemtitle">${esc(x.name)}</div><div class="meta">${typeLabel(x.type)} · ${freqLabel(x.frequency)} · réf. ${DATE.format(d(x.refDate))}</div></div><div class="amount">${CAD.format(x.amount)}</div></div><div class="actions"><button class="mini" onclick="editRecurring('${x.id}')">Modifier</button><button class="mini delete" onclick="deleteRecurring('${x.id}')">Supprimer</button></div></div>`).join("")
}
function recurringForm(x={}){
 return `<form id="recForm" class="form"><label>Nom<input name="name" required value="${esc(x.name||"")}"></label><label>Montant<input name="amount" type="number" min="0" step="0.01" required value="${x.amount??0}"></label><label>Type<select name="type"><option value="expense" ${x.type==="expense"?"selected":""}>Dépense</option><option value="income" ${x.type==="income"?"selected":""}>Revenu</option><option value="saving" ${x.type==="saving"?"selected":""}>Épargne</option></select></label><label>Fréquence<select name="frequency"><option value="weekly" ${x.frequency==="weekly"?"selected":""}>Hebdomadaire</option><option value="biweekly" ${x.frequency==="biweekly"?"selected":""}>Aux 2 semaines</option><option value="monthly" ${x.frequency==="monthly"?"selected":""}>Mensuel</option><option value="once" ${x.frequency==="once"?"selected":""}>Ponctuel</option></select></label><label>Date de référence<input name="refDate" type="date" required value="${x.refDate||state.settings.anchorDate}"></label><label>Catégorie<input name="category" value="${esc(x.category||"Autre")}"></label><button class="primary wide">Enregistrer</button></form>`
}
function bindRec(id){
 $("recForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),o={id:id||uid("rec"),name:f.get("name"),amount:+f.get("amount"),type:f.get("type"),frequency:f.get("frequency"),refDate:f.get("refDate"),category:f.get("category")||"Autre"};state.recurring=id?state.recurring.map(x=>x.id===id?o:x):[...state.recurring,o];save();closeModal();renderAll();toast("Récurrent enregistré")}
}
window.editRecurring=id=>{const x=state.recurring.find(v=>v.id===id);modal("Modifier",recurringForm(x));bindRec(id)}
window.deleteRecurring=id=>{if(confirm("Supprimer ce récurrent ?")){state.recurring=state.recurring.filter(x=>x.id!==id);save();renderAll()}}
function renderCards(){
 $("cardsList").innerHTML=state.cards.map(c=>{const u=c.limit?c.balance/c.limit*100:0;return `<div class="item"><div class="itemhead"><div><div class="itemtitle">${esc(c.name)}</div><div class="meta">Utilisation ${u.toFixed(1)} % · ${c.include?"paiement inclus":"non inclus"}</div></div><div class="amount">${CAD.format(c.balance)}</div></div><div class="progress"><span style="width:${Math.min(100,u)}%"></span></div><div class="actions"><button class="mini" onclick="editCard('${c.id}')">Modifier</button><button class="mini delete" onclick="deleteCard('${c.id}')">Supprimer</button></div></div>`}).join("")
}
function cardForm(c={}){
 return `<form id="cardForm" class="form"><label>Nom<input name="name" required value="${esc(c.name||"")}"></label><label>Solde<input name="balance" type="number" min="0" step="0.01" value="${c.balance??0}"></label><label>Limite<input name="limit" type="number" min="0" step="0.01" value="${c.limit??0}"></label><label>Paiement / période<input name="payment" type="number" min="0" step="0.01" value="${c.payment??0}"></label><label>Taux annuel (%)<input name="apr" type="number" min="0" step="0.01" value="${c.apr??0}"></label><label>Paiement minimum<input name="minPayment" type="number" min="0" step="0.01" value="${c.minPayment??0}"></label><label>Inclure au budget ?<select name="include"><option value="false" ${!c.include?"selected":""}>Non</option><option value="true" ${c.include?"selected":""}>Oui</option></select></label><button class="primary wide">Enregistrer</button></form>`
}
function bindCard(id){$("cardForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),o={id:id||uid("card"),name:f.get("name"),balance:+f.get("balance"),limit:+f.get("limit"),payment:+f.get("payment"),apr:+f.get("apr"),minPayment:+f.get("minPayment"),include:f.get("include")==="true"};state.cards=id?state.cards.map(x=>x.id===id?o:x):[...state.cards,o];save();closeModal();renderAll();toast("Carte enregistrée")}}
window.editCard=id=>{const c=state.cards.find(x=>x.id===id);modal("Modifier la carte",cardForm(c));bindCard(id)}
window.deleteCard=id=>{if(confirm("Supprimer cette carte ?")){state.cards=state.cards.filter(x=>x.id!==id);save();renderAll()}}
function renderGoals(){
 $("goalsList").innerHTML=state.goals.map(g=>{const pct=g.target?Math.min(100,g.current/g.target*100):0,rem=Math.max(0,g.target-g.current),n=g.perPeriod?Math.ceil(rem/g.perPeriod):0,est=add(d(state.settings.anchorDate),n*state.settings.periodDays);return `<div class="item"><div class="itemhead"><div><div class="itemtitle">${esc(g.name)}</div><div class="meta">${CAD.format(g.current)} / ${CAD.format(g.target)} · ${CAD.format(g.perPeriod)}/période</div></div><div class="amount">${pct.toFixed(0)} %</div></div><div class="progress"><span style="width:${pct}%"></span></div><div class="meta" style="margin-top:8px">Date estimée : ${n?DATE.format(est):"—"}</div><div class="actions"><button class="mini" onclick="editGoal('${g.id}')">Modifier</button><button class="mini delete" onclick="deleteGoal('${g.id}')">Supprimer</button></div></div>`}).join("")
}
function goalForm(g={}){return `<form id="goalForm" class="form"><label>Nom<input name="name" required value="${esc(g.name||"")}"></label><label>Cible<input name="target" type="number" min="0" step="0.01" value="${g.target??0}"></label><label>Déjà épargné<input name="current" type="number" min="0" step="0.01" value="${g.current??0}"></label><label>Contribution / période<input name="perPeriod" type="number" min="0" step="0.01" value="${g.perPeriod??0}"></label><button class="primary wide">Enregistrer</button></form>`}
function bindGoal(id){$("goalForm").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),o={id:id||uid("goal"),name:f.get("name"),target:+f.get("target"),current:+f.get("current"),perPeriod:+f.get("perPeriod")};state.goals=id?state.goals.map(x=>x.id===id?o:x):[...state.goals,o];save();closeModal();renderAll();toast("Objectif enregistré")}}
window.editGoal=id=>{const g=state.goals.find(x=>x.id===id);modal("Modifier l’objectif",goalForm(g));bindGoal(id)}
window.deleteGoal=id=>{if(confirm("Supprimer cet objectif ?")){state.goals=state.goals.filter(x=>x.id!==id);save();renderAll()}}
function renderSettings(){
 $("anchorDate").value=state.settings.anchorDate;$("salaryAmount").value=state.settings.salaryAmount;$("initialBalance").value=state.settings.initialBalance;$("reserve").value=state.settings.reserve;$("orangeThreshold").value=state.settings.orangeThreshold;$("comfortableThreshold").value=state.settings.comfortableThreshold
}
function renderAll(){renderDashboard();renderPeriods();renderTx();renderRecurring();renderCards();renderGoals();renderSettings()}
document.querySelectorAll(".bottomnav button").forEach(b=>b.onclick=()=>showView(b.dataset.view));
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>showView(b.dataset.go));
$("prevPeriod").onclick=()=>{state.selectedPeriod=Math.max(0,state.selectedPeriod-1);save();renderDashboard()};
$("nextPeriod").onclick=()=>{state.selectedPeriod=Math.min(state.settings.projectionPeriods-1,state.selectedPeriod+1);save();renderDashboard()};
$("spendBtn").onclick=()=>{const a=+$("spendInput").value||0,r=projection()[state.selectedPeriod],after=r.free-a,daily=Math.max(0,after)/state.settings.periodDays,e=$("spendResult");e.className="result "+(after<state.settings.orangeThreshold?"bad":"good");e.innerHTML=`Après l’achat : <strong>${CAD.format(after)}</strong> libre, soit environ <strong>${CAD.format(daily)}/jour</strong>.`};
$("txForm").onsubmit=e=>{e.preventDefault();state.transactions.push({id:uid("tx"),date:$("txDate").value,type:$("txType").value,category:$("txCategory").value,description:$("txDescription").value,amount:+$("txAmount").value});save();e.target.reset();$("txDate").value=iso(new Date());renderAll();toast("Mouvement ajouté");showView("dashboard")};
$("clearTx").onclick=()=>{if(confirm("Effacer toutes les transactions ?")){state.transactions=[];save();renderAll()}};
$("newRecurring").onclick=()=>{modal("Ajouter un récurrent",recurringForm());bindRec()};
$("newCard").onclick=()=>{modal("Ajouter une carte",cardForm());bindCard()};
$("newGoal").onclick=()=>{modal("Ajouter un objectif",goalForm());bindGoal()};
$("closeModal").onclick=closeModal;$("modalWrap").onclick=e=>{if(e.target===$("modalWrap"))closeModal()};
$("settingsForm").onsubmit=e=>{e.preventDefault();state.settings.anchorDate=$("anchorDate").value;state.settings.salaryAmount=+$("salaryAmount").value||0;state.settings.initialBalance=+$("initialBalance").value||0;state.settings.reserve=+$("reserve").value||0;state.settings.orangeThreshold=+$("orangeThreshold").value||0;state.settings.comfortableThreshold=+$("comfortableThreshold").value||0;const s=state.recurring.find(x=>x.id==="salary");if(s){s.amount=state.settings.salaryAmount;s.refDate=state.settings.anchorDate}save();renderAll();toast("Réglages enregistrés")};
$("exportBackup").onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="mon-budget-"+iso(new Date())+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
$("importBackup").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{state=JSON.parse(await f.text());save();renderAll();toast("Sauvegarde importée")}catch(err){alert("Sauvegarde invalide")}e.target.value=""};
$("resetData").onclick=()=>{if(confirm("Réinitialiser toute l’application ?")){state=clone(defaults);save();renderAll();toast("Application réinitialisée")}};
$("installHelp").onclick=()=>modal("Installer sur iPhone","<ol><li>Ouvre l’app dans Safari.</li><li>Touche <strong>Partager</strong>.</li><li>Choisis <strong>Sur l’écran d’accueil</strong>.</li><li>Touche <strong>Ajouter</strong>.</li></ol><p class='muted smalltext'>Une adresse HTTPS est nécessaire pour l’installation PWA.</p>");
$("txDate").value=iso(new Date());if(state.selectedPeriod===undefined)state.selectedPeriod=currentIndex();renderAll();
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));
