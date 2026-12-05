// Login + nuvem (supabase.js / auth-ui.js). O app (#app) começa escondido no
// index.html e só aparece depois do login, via vivaRequireAuth().
// Se o supabase.js não carregou, mostra o erro no console e NÃO quebra o
// app com "vivaRequireAuth is not defined" — abre com a cópia local.
let vivaUser = null;
async function vivaInitAuth(){
  if(typeof vivaRequireAuth!=="function"||typeof vivaLoadAgenda!=="function"||typeof vivaLoadOfficeFinance!=="function"||typeof vivaLoadPersonalFinance!=="function"){console.error("VIVA: supabase.js não carregou. Confira a ordem dos scripts no index.html (CDN, supabase.js, auth-ui.js, app.js).");return}
  try{
    const user=await vivaRequireAuth();
    if(!user)return;
    vivaUser=user;
    agendaItems=await vivaLoadAgenda(user.id);
    officeFinance=await vivaLoadOfficeFinance(user.id);
    personalFinance=await vivaLoadPersonalFinance(user.id);
    try{
      if(!localStorage.getItem("viva_migrado_nuvem_v1")){
        const mig=await vivaMigrarLocalParaNuvem();
        localStorage.setItem("viva_migrado_nuvem_v1","1");
        if((mig.agenda+mig.office+mig.personal+mig.accounts)>0){
          agendaItems=await vivaLoadAgenda(user.id);
          officeFinance=await vivaLoadOfficeFinance(user.id);
          personalFinance=await vivaLoadPersonalFinance(user.id);
        }
      }
    }catch(e){console.error("VIVA: migração local -> nuvem falhou (dados locais preservados).",e)}
    showModule("inicio");
  }catch(e){console.error("VIVA: falha ao carregar dados da nuvem. Usando cópia local.",e);showModule("inicio")}
}
vivaInitAuth();
const modules = [
  {id:"inicio",name:"Início",icon:"⌂",desc:"Visão geral",color:"#eeeaff",tone:"#7969c0"},
  {id:"agenda",name:"Agenda e rotina",icon:"▦",desc:"Compromissos e tarefas",color:"#eaf1ff",tone:"#4778c7"},
  {id:"pessoal",name:"Finanças pessoais",icon:"◈",desc:"Contas e orçamento",color:"#eaf6f0",tone:"#4b9a79"},
  {id:"escritorio",name:"Financeiro do escritório",icon:"▤",desc:"Receitas e despesas",color:"#fff2e8",tone:"#c47b4d"},
  {id:"clientes",name:"Clientes e arquivos",icon:"♧",desc:"Cadastros e documentos",color:"#f0edff",tone:"#7969c0"},
  {id:"fiscal",name:"Agenda fiscal",icon:"▣",desc:"Obrigações e prazos",color:"#eaf1ff",tone:"#4778c7"},
  {id:"estudos",name:"Estudos e leitura",icon:"⌑",desc:"Aprendizado e livros",color:"#fff5e4",tone:"#b18431"},
  {id:"casa",name:"Casa e família",icon:"⌂",desc:"Organização doméstica",color:"#eaf6f0",tone:"#4b9a79"},
  {id:"metas",name:"Metas e planejamento",icon:"◎",desc:"Objetivos e progresso",color:"#fff0f1",tone:"#c87583"},
  {id:"notas",name:"Anotações",icon:"✎",desc:"Ideias e registros",color:"#f0f2f6",tone:"#78839a"}
];
const $ = s => document.querySelector(s);
let current = "inicio";
let weekOffset = 0;
let editingId = null;
let agendaItems = loadAgenda();
let personalFinance = loadPersonalFinance();
let officeFinance = loadOfficeFinance();
let officeFinanceFilter = "all";
let officeFinanceMonth = new Date().toISOString().slice(0,7);
let financeFilter = "all";
let financeMonth = new Date().toISOString().slice(0,7);
let demoTasks = [
  {text:"Organizar as prioridades da semana",category:"Pessoal",done:false},
  {text:"Conferir documentos pendentes dos clientes",category:"Escritório",done:false},
  {text:"Dedicar um tempo aos estudos",category:"Estudos",done:true},
  {text:"Planejar as refeições da semana",category:"Casa",done:false}
];
const categories = ["Pessoal","Escritório","Estudos","Casa","Família","Outros"];
const categoryClass = {Pessoal:"personal",Escritório:"office",Estudos:"study",Casa:"home",Família:"family",Outros:"other"};
function loadAgenda(){try{return JSON.parse(localStorage.getItem("viva_agenda_v1")||"[]")}catch(e){return []}}
// Salvar = cópia local imediata + nuvem (quando logada). A nuvem nunca apaga
// a cópia local: se a nuvem falhar, os dados continuam neste navegador.
const vivaSyncingItems = new WeakSet();
function vivaIsUuid(v){return typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)}
function vivaSyncOne(item,fn,saveLocal){if(!vivaUser||typeof fn!=="function"||!item||vivaSyncingItems.has(item))return;vivaSyncingItems.add(item);fn(vivaUser.id,item).then(id=>{if(id&&id!==item.id){item.id=id;saveLocal()}}).catch(e=>{console.error("VIVA: não foi possível salvar na nuvem. A cópia local foi mantida.",e)}).finally(()=>{vivaSyncingItems.delete(item)})}
function saveAgenda(item){try{localStorage.setItem("viva_agenda_v1",JSON.stringify(agendaItems))}catch(e){alert("Não foi possível salvar neste navegador.")}vivaSyncOne(item,window.vivaSaveAgendaItem,()=>saveAgenda())}
function loadPersonalFinance(){try{return JSON.parse(localStorage.getItem("viva_personal_finance_v1"))||{accounts:[],transactions:[]}}catch(e){return {accounts:[],transactions:[]}}}
function savePersonalFinance(t,account){try{localStorage.setItem("viva_personal_finance_v1",JSON.stringify(personalFinance))}catch(e){alert("Não foi possível salvar os dados neste navegador.")}vivaSyncOne(t,window.vivaSavePersonalTransaction,()=>savePersonalFinance());vivaSyncOne(account,window.vivaSavePersonalAccount,()=>savePersonalFinance())}
function loadOfficeFinance(){try{return JSON.parse(localStorage.getItem("viva_office_finance_v1"))||{transactions:[]}}catch(e){return {transactions:[]}}}
function saveOfficeFinance(t){try{localStorage.setItem("viva_office_finance_v1",JSON.stringify(officeFinance))}catch(e){alert("Não foi possível salvar os dados profissionais neste navegador.")}vivaSyncOne(t,window.vivaSaveOfficeTransaction,()=>saveOfficeFinance())}
function money(v){return Number(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"})}
function parseMoney(v){return Number(String(v).trim().replace(/\./g,"").replace(",","."))}
const nav = $("#navigation");
modules.forEach(m=>{const b=document.createElement("button");b.className="nav-item";b.dataset.id=m.id;b.innerHTML=`<span class="nav-icon">${m.icon}</span><span>${m.name}</span>`;b.onclick=()=>showModule(m.id);nav.appendChild(b)});
function today(){return new Intl.DateTimeFormat("pt-BR",{weekday:"long",day:"numeric",month:"long"}).format(new Date())}
$("#todayLabel").textContent=today();
function showModule(id){current=id;const m=modules.find(x=>x.id===id);$("#breadcrumbCurrent").textContent=m.name;$("#pageEyebrow").textContent=id==="inicio"?"SEU PAINEL":"SEU ESPAÇO";$("#pageTitle").textContent=id==="inicio"?"Bom dia! Vamos organizar sua vida?":m.name;$("#pageSubtitle").textContent=id==="inicio"?"Tudo o que importa, em um só lugar.":m.desc+(id==="agenda"?" — sua semana em ordem.":" — estrutura inicial do seu VIVA.");document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.id===id));$("#sidebar").classList.remove("open");$("#overlay").classList.remove("show");render()}
function taskMarkup(){return demoTasks.map((t,i)=>`<label class="task ${t.done?"done":""}"><input type="checkbox" data-task="${i}" ${t.done?"checked":""}><span>${escapeHtml(t.text)}</span><em class="tag ${t.category==="Estudos"?"gold":t.category==="Casa"?"green":t.category==="Escritório"?"":"lilac"}">${t.category}</em></label>`).join("")}
function dashboard(){return `<div class="stats">${stat("Tarefas abertas",demoTasks.filter(t=>!t.done).length,"Hoje","▦","#eaf1ff","#4778c7")}${stat("Clientes ativos","—","Módulo em preparação","♧","#f0edff","#7969c0")}${stat("A receber","—","Financeiro do escritório","R$","#eaf6f0","#4b9a79")}${stat("Metas em andamento","—","Planejamento","◎","#fff0f1","#c87583")}</div><div class="layout-two"><section class="panel"><div class="panel-heading"><h2>Minha lista de tarefas</h2><small>EXEMPLO</small></div><div class="task-list" id="taskList">${taskMarkup()}</div><form class="form-row" id="taskForm"><input class="field" id="taskInput" placeholder="Adicionar uma tarefa..." required><button class="primary-btn">Adicionar</button></form></section><section class="panel"><div class="panel-heading"><h2>Foco da semana</h2><small>EXEMPLO</small></div><div class="progress-row"><span>Organização pessoal</span><strong>60%</strong></div><div class="progress"><span style="width:60%"></span></div><div class="progress-row"><span>Rotina profissional</span><strong>45%</strong></div><div class="progress"><span style="width:45%"></span></div><div class="progress-row"><span>Estudos</span><strong>35%</strong></div><div class="progress"><span style="width:35%"></span></div><div class="notice" style="margin-top:18px">A agenda já permite cadastrar e salvar atividades neste navegador. Os demais módulos serão desenvolvidos por etapas.</div></section></div><h2 class="section-title">Acesso rápido aos módulos</h2><div class="quick-grid">${modules.filter(m=>m.id!=="inicio").map(card).join("")}</div>`}
function stat(label,value,note,icon,bg,color){return `<div class="stat"><div class="stat-top"><span>${label}</span><span class="stat-icon" style="background:${bg};color:${color}">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></div>`}
function card(m){return `<button class="module-card" data-open="${m.id}"><span class="m-icon" style="background:${m.color};color:${m.tone}">${m.icon}</span><strong>${m.name}</strong><small>${m.desc}</small></button>`}
function startOfWeek(date){const d=new Date(date);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d}
function dateKey(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function addDays(d,n){const x=new Date(d);x.setDate(x.getDate()+n);return x}
function weekDates(){const monday=startOfWeek(new Date());monday.setDate(monday.getDate()+weekOffset*7);return Array.from({length:7},(_,i)=>addDays(monday,i))}
function weekLabel(days){const a=days[0],b=days[6];const fmt=(d)=>new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"short"}).format(d);return `${fmt(a)} – ${fmt(b)} de ${b.getFullYear()}`}
function itemOccurs(item,date){return item.repeat==="weekly"?new Date(`${item.date}T12:00:00`).getDay()===date.getDay():item.date===dateKey(date)}
function itemsFor(date){return agendaItems.filter(i=>itemOccurs(i,date)).sort((a,b)=>(a.time||"99:99").localeCompare(b.time||"99:99"))}
function agendaPage(){const days=weekDates();const count=days.reduce((n,d)=>n+itemsFor(d).filter(i=>!i.done).length,0);return `<div class="agenda-toolbar"><div><div class="agenda-week-title">${weekLabel(days)}</div><div class="agenda-caption">${count} atividade(s) pendente(s) nesta semana</div></div><div class="week-nav"><button class="secondary-btn" id="prevWeek" aria-label="Semana anterior">‹</button><button class="secondary-btn" id="thisWeek">Hoje</button><button class="secondary-btn" id="nextWeek" aria-label="Próxima semana">›</button></div></div><section class="panel agenda-panel"><div class="panel-heading"><h2>Planejamento semanal</h2><button class="primary-btn" id="newAgenda">＋ Nova atividade</button></div><div class="week-grid">${days.map(d=>dayColumn(d)).join("")}</div></section><section class="panel"><div class="panel-heading"><h2>${editingId?"Editar atividade":"Adicionar atividade"}</h2><small>SEU PLANEJAMENTO</small></div><form id="agendaForm" class="agenda-form"><label class="form-field full"><span>O que você precisa fazer?</span><input class="field" id="agendaTitle" maxlength="90" placeholder="Ex.: Preparar almoço, estudar, atender cliente..." required></label><label class="form-field"><span>Data</span><input class="field" id="agendaDate" type="date" required value="${dateKey(new Date())}"></label><label class="form-field"><span>Horário (opcional)</span><input class="field" id="agendaTime" type="time"></label><label class="form-field"><span>Categoria</span><select class="field" id="agendaCategory">${categories.map(c=>`<option>${c}</option>`).join("")}</select></label><label class="form-field"><span>Repetição</span><select class="field" id="agendaRepeat"><option value="none">Não repetir</option><option value="weekly">Toda semana</option></select></label><label class="form-field full check-field"><input type="checkbox" id="agendaPriority"> <span>Marcar como prioridade da semana</span></label><div class="agenda-form-actions full"><button class="primary-btn" type="submit">${editingId?"Salvar alterações":"Adicionar à agenda"}</button>${editingId?'<button class="secondary-btn" type="button" id="cancelEdit">Cancelar edição</button>':""}</div></form></section><p class="storage-note">Seus registros da agenda ficam salvos na nuvem quando você está logada, com uma cópia local neste navegador.</p>`}
function dayColumn(d){const todayKey=dateKey(new Date()),key=dateKey(d),list=itemsFor(d);return `<div class="day-column ${key===todayKey?"is-today":""}"><div class="day-heading"><span>${new Intl.DateTimeFormat("pt-BR",{weekday:"short"}).format(d).replace(".","")}</span><strong>${d.getDate()}</strong></div><div class="day-items">${list.length?list.map(i=>`<article class="agenda-item ${categoryClass[i.category]||"other"} ${i.done?"is-done":""}"><div class="agenda-item-top"><span>${i.time?i.time:"Sem horário"}${i.repeat==="weekly"?" · semanal":""}</span><button class="tiny-action" data-edit="${i.id}" aria-label="Editar">✎</button></div><label class="agenda-item-title"><input type="checkbox" data-agenda-done="${i.id}" ${i.done?"checked":""}><span>${escapeHtml(i.title)}</span></label><div class="agenda-item-bottom"><span>${i.category}</span>${i.priority?'<b>Prioridade</b>':""}</div><button class="delete-link" data-delete="${i.id}">Excluir</button></article>`).join(""):'<div class="day-empty">Livre</div>'}</div></div>`}
function personalFinancePage(){
  const monthTx=personalFinance.transactions.filter(t=>t.date&&t.date.slice(0,7)===financeMonth);
  const paidIn=monthTx.filter(t=>t.type==="income"&&t.status==="paid").reduce((a,t)=>a+t.amount,0);
  const paidOut=monthTx.filter(t=>t.type==="expense"&&t.status==="paid").reduce((a,t)=>a+t.amount,0);
  const pendingIn=monthTx.filter(t=>t.type==="income"&&t.status==="pending").reduce((a,t)=>a+t.amount,0);
  const pendingOut=monthTx.filter(t=>t.type==="expense"&&t.status==="pending").reduce((a,t)=>a+t.amount,0);
  const visible=monthTx.filter(t=>financeFilter==="all"||t.status===financeFilter).sort((a,b)=>b.date.localeCompare(a.date));
  const accountOptions=personalFinance.accounts.map(a=>`<option value="${a.id}">${escapeHtml(a.name)}</option>`).join("");
  const accountRows=personalFinance.accounts.map(a=>{const movements=personalFinance.transactions.filter(t=>t.accountId===a.id&&t.status==="paid");const bal=a.opening+movements.reduce((sum,t)=>sum+(t.type==="income"?t.amount:-t.amount),0);return `<div class="item-row"><div><strong>${escapeHtml(a.name)}</strong><small>${escapeHtml(a.bank||"Conta")}${a.kind?" · "+escapeHtml(a.kind):""}</small></div><strong>${money(bal)}</strong></div>`}).join("");
  return `<div class="notice">Ambiente pessoal separado do financeiro do escritório. Seus lançamentos ficam salvos na nuvem quando você está logada, com uma cópia local neste navegador.</div>
  <div class="finance-summary"><div class="finance-metric"><span>Entradas pagas</span><strong class="positive">${money(paidIn)}</strong></div><div class="finance-metric"><span>Saídas pagas</span><strong class="negative">${money(paidOut)}</strong></div><div class="finance-metric"><span>Saldo do mês</span><strong>${money(paidIn-paidOut)}</strong></div><div class="finance-metric"><span>Pendente</span><strong>${money(pendingIn+pendingOut)}</strong><small>Entradas ${money(pendingIn)} · Saídas ${money(pendingOut)}</small></div></div>
  <section class="panel"><div class="panel-heading"><h2>Movimentações do mês</h2><input class="field month-field" type="month" id="financeMonth" value="${financeMonth}"></div><div class="finance-tabs"><button class="secondary-btn ${financeFilter==="all"?"selected":""}" data-fin-filter="all">Todas</button><button class="secondary-btn ${financeFilter==="paid"?"selected":""}" data-fin-filter="paid">Pagas</button><button class="secondary-btn ${financeFilter==="pending"?"selected":""}" data-fin-filter="pending">Pendentes</button></div>${visible.length?`<div class="finance-list">${visible.map(t=>`<div class="finance-row"><div class="finance-row-main"><span class="finance-type ${t.type}">${t.type==="income"?"Entrada":"Saída"}</span><strong>${escapeHtml(t.description)}</strong><small>${new Date(t.date+"T12:00:00").toLocaleDateString("pt-BR")} · ${escapeHtml(t.category)} · ${escapeHtml(personalFinance.accounts.find(a=>a.id===t.accountId)?.name||"Sem conta")}</small></div><div class="finance-row-value"><strong class="${t.type==="income"?"positive":"negative"}">${t.type==="income"?"+":"−"} ${money(t.amount)}</strong><small>${t.status==="paid"?"Pago":"Pendente"}</small><button class="delete-link" data-fin-delete="${t.id}">Excluir</button></div></div>`).join("")}</div>`:`<div class="empty-note">Nenhum lançamento neste mês. Cadastre sua primeira receita ou despesa abaixo.</div>`}</section>
  <section class="panel"><div class="panel-heading"><h2>Novo lançamento</h2><small>FINANÇAS PESSOAIS</small></div><form id="financeForm" class="finance-form"><label class="form-field"><span>Tipo</span><select class="field" id="finType"><option value="expense">Despesa</option><option value="income">Receita</option></select></label><label class="form-field"><span>Descrição</span><input class="field" id="finDescription" maxlength="70" placeholder="Ex.: Mercado, salário..." required></label><label class="form-field"><span>Valor (R$)</span><input class="field" id="finAmount" inputmode="decimal" placeholder="0,00" required></label><label class="form-field"><span>Data</span><input class="field" id="finDate" type="date" value="${new Date().toISOString().slice(0,10)}" required></label><label class="form-field"><span>Categoria</span><select class="field" id="finCategory"><option>Alimentação</option><option>Moradia</option><option>Transporte</option><option>Saúde</option><option>Educação</option><option>Compras</option><option>Lazer</option><option>Salário</option><option>Serviços</option><option>Outros</option></select></label><label class="form-field"><span>Conta</span><select class="field" id="finAccount"><option value="">Sem conta vinculada</option>${accountOptions}</select></label><label class="form-field"><span>Situação</span><select class="field" id="finStatus"><option value="paid">Pago/recebido</option><option value="pending">Pendente</option></select></label><div class="finance-form-actions"><button class="primary-btn" type="submit">Adicionar lançamento</button></div></form></section>
  <section class="panel"><div class="panel-heading"><h2>Minhas contas</h2><small>SALDOS ESTIMADOS</small></div>${accountRows||'<div class="empty-note">Nenhuma conta cadastrada ainda.</div>'}<form id="accountForm" class="account-form"><input class="field" id="accountName" placeholder="Nome da conta (ex.: Conta principal)" maxlength="45" required><input class="field" id="accountBank" placeholder="Banco (opcional)" maxlength="35"><input class="field" id="accountOpening" inputmode="decimal" placeholder="Saldo inicial (ex.: 250,00)" value="0,00" required><select class="field" id="accountKind"><option>Conta corrente</option><option>Poupança</option><option>Dinheiro</option><option>Carteira digital</option></select><button class="secondary-btn" type="submit">＋ Cadastrar conta</button></form></section>
  <p class="storage-note">Atenção: saldo de conta considera saldo inicial e lançamentos marcados como pagos/recebidos vinculados à conta. Transferências entre contas, cartões e parcelamentos ainda serão implementados em etapas futuras.</p>`;
}

function modulePage(m) {
  if (m.id === "clientes") return window.VivaClients.page();
  if (m.id === "fiscal") return window.VivaFiscal.page();
  if (m.id === "agenda") return agendaPage();
  if (m.id === "pessoal") return personalFinancePage();
  if (m.id === "escritorio") return officeFinancePage();
  if (m.id === "estudos") return window.VivaStudies.page();
  const notice = `<div class="notice">Esta área está na estrutura inicial. Os recursos, cadastros e relatórios serão implementados por etapas. Não insira informações reais ou confidenciais nesta demonstração.</div>`;

  const detail = {
    escritorio: "Honorários, recebimentos, despesas, fluxo de caixa e resultado mensal.",
    clientes: "Ficha cadastral, regime tributário, serviços contratados, honorários e arquivo digital.",
    fiscal: "Obrigações fiscais, trabalhistas e anuais, prazos, responsáveis e status.",
    estudos: "Concursos, questões, inglês, cursos, livros e acompanhamento de evolução.",
    casa: "Rotina doméstica, compras, refeições, compromissos e organização familiar.",
    metas: "Objetivos pessoais e profissionais, etapas, prazos e progresso.",
    notas: "Anotações rápidas, ideias, registros e listas."
  }[m.id];

  return `${notice}<div class="panel"><div class="module-header"><span class="m-icon" style="background:${m.color};color:${m.tone}">${m.icon}</span><div><h2>${m.name}</h2><p>${m.desc}</p></div></div><p style="font-size:13px;line-height:1.7;color:#65718a">${detail}</p><div class="empty-note">Área preparada para receber as funcionalidades deste módulo.</div></div>`;
}

function render(){const m=modules.find(x=>x.id===current);$("#pageContent").innerHTML=current==="inicio"?dashboard():modulePage(m);document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>showModule(b.dataset.open)));document.querySelectorAll("[data-task]").forEach(c=>c.addEventListener("change",()=>{demoTasks[Number(c.dataset.task)].done=c.checked;render()}));const form=$("#taskForm");if(form)form.addEventListener("submit",e=>{e.preventDefault();const input=$("#taskInput");if(input.value.trim()){demoTasks.push({text:input.value.trim(),category:"Pessoal",done:false});render()}});if(current==="agenda")bindAgenda();if(current==="pessoal")bindPersonalFinance();if(current==="escritorio")bindOfficeFinance();if(current==="clientes")window.VivaClients.bind();if(current==="fiscal")window.VivaFiscal.bind();if(current==="estudos")window.VivaStudies.bind()
 } 
function bindAgenda(){const prev=$("#prevWeek"),next=$("#nextWeek"),todayBtn=$("#thisWeek");prev.onclick=()=>{weekOffset--;render()};next.onclick=()=>{weekOffset++;render()};todayBtn.onclick=()=>{weekOffset=0;render()};$("#newAgenda").onclick=()=>{$("#agendaTitle").focus();$("#agendaDate").value=dateKey(new Date())};document.querySelectorAll("[data-agenda-done]").forEach(c=>c.onchange=()=>{const item=agendaItems.find(i=>i.id===c.dataset.agendaDone);if(item){item.done=c.checked;saveAgenda(item)}render()});document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editAgenda(b.dataset.edit));document.querySelectorAll("[data-delete]").forEach(b=>b.onclick=()=>{if(confirm("Excluir esta atividade da agenda?")){if(vivaUser&&vivaIsUuid(b.dataset.delete)&&typeof window.vivaDeleteAgendaItem==="function")window.vivaDeleteAgendaItem(b.dataset.delete).catch(e=>console.error("VIVA: não foi possível excluir na nuvem.",e));agendaItems=agendaItems.filter(i=>i.id!==b.dataset.delete);saveAgenda();render()}});const form=$("#agendaForm");form.onsubmit=e=>{e.preventDefault();const data={id:editingId||`${Date.now()}-${Math.random().toString(16).slice(2)}`,title:$("#agendaTitle").value.trim(),date:$("#agendaDate").value,time:$("#agendaTime").value,category:$("#agendaCategory").value,repeat:$("#agendaRepeat").value,priority:$("#agendaPriority").checked,done:false};if(!data.title||!data.date)return;if(editingId){const idx=agendaItems.findIndex(i=>i.id===editingId);if(idx>=0)agendaItems[idx]={...agendaItems[idx],...data,done:agendaItems[idx].done}}else agendaItems.push(data);editingId=null;saveAgenda(agendaItems.find(i=>i.id===data.id));render()};const cancel=$("#cancelEdit");if(cancel)cancel.onclick=()=>{editingId=null;render()}}


function officeFinancePage(){
  const tx=officeFinance.transactions.filter(t=>t.date&&t.date.slice(0,7)===officeFinanceMonth);
  const visible=tx.filter(t=>officeFinanceFilter==="all"||t.status===officeFinanceFilter).sort((a,b)=>b.date.localeCompare(a.date));
  const received=tx.filter(t=>t.type==="income"&&t.status==="paid").reduce((n,t)=>n+t.amount,0);
  const expenses=tx.filter(t=>t.type==="expense"&&t.status==="paid").reduce((n,t)=>n+t.amount,0);
  const pendingIn=tx.filter(t=>t.type==="income"&&t.status==="pending").reduce((n,t)=>n+t.amount,0);
  const pendingOut=tx.filter(t=>t.type==="expense"&&t.status==="pending").reduce((n,t)=>n+t.amount,0);
  return `<div class="notice">Este ambiente é exclusivo do escritório e utiliza armazenamento separado das finanças pessoais. Seus registros ficam salvos na nuvem quando você está logada, com uma cópia local neste navegador.</div>
  <div class="finance-summary"><div class="finance-metric"><span>Receitas recebidas</span><strong class="positive">${money(received)}</strong></div><div class="finance-metric"><span>Despesas pagas</span><strong class="negative">${money(expenses)}</strong></div><div class="finance-metric"><span>Resultado do mês</span><strong>${money(received-expenses)}</strong></div><div class="finance-metric"><span>Pendente</span><strong>${money(pendingIn+pendingOut)}</strong><small>Receitas ${money(pendingIn)} · Despesas ${money(pendingOut)}</small></div></div>
  <section class="panel"><div class="panel-heading"><h2>Movimentações do escritório</h2><input class="field month-field" type="month" id="officeMonth" value="${officeFinanceMonth}"></div><div class="finance-tabs"><button class="secondary-btn ${officeFinanceFilter==="all"?"selected":""}" data-office-filter="all">Todas</button><button class="secondary-btn ${officeFinanceFilter==="paid"?"selected":""}" data-office-filter="paid">Concluídas</button><button class="secondary-btn ${officeFinanceFilter==="pending"?"selected":""}" data-office-filter="pending">Pendentes</button></div>${visible.length?`<div class="finance-list">${visible.map(t=>`<div class="finance-row"><div class="finance-row-main"><span class="finance-type ${t.type}">${t.type==="income"?"Receita":"Despesa"}</span><strong>${escapeHtml(t.description)}</strong><small>${new Date(t.date+"T12:00:00").toLocaleDateString("pt-BR")} · ${escapeHtml(t.category)}${t.client?" · "+escapeHtml(t.client):""}</small></div><div class="finance-row-value"><strong class="${t.type==="income"?"positive":"negative"}">${t.type==="income"?"+":"−"} ${money(t.amount)}</strong><small>${t.status==="paid"?(t.type==="income"?"Recebido":"Pago"):"Pendente"}</small><button class="delete-link" data-office-delete="${t.id}">Excluir</button></div></div>`).join("")}</div>`:`<div class="empty-note">Nenhuma movimentação neste mês. Cadastre o primeiro recebimento ou despesa do escritório abaixo.</div>`}</section>
  <section class="panel"><div class="panel-heading"><h2>Novo lançamento</h2><small>FINANCEIRO PROFISSIONAL</small></div><form id="officeFinanceForm" class="finance-form"><label class="form-field"><span>Tipo</span><select class="field" id="officeType"><option value="income">Receita</option><option value="expense">Despesa</option></select></label><label class="form-field"><span>Descrição</span><input class="field" id="officeDescription" maxlength="70" placeholder="Ex.: Honorários contábeis, internet..." required></label><label class="form-field"><span>Valor (R$)</span><input class="field" id="officeAmount" inputmode="decimal" placeholder="0,00" required></label><label class="form-field"><span>Data</span><input class="field" id="officeDate" type="date" value="${new Date().toISOString().slice(0,10)}" required></label><label class="form-field"><span>Categoria</span><select class="field" id="officeCategory"><option>Honorários mensais</option><option>Serviços avulsos</option><option>Consultoria</option><option>Impostos e taxas</option><option>Sistemas e softwares</option><option>Internet e telefone</option><option>Materiais de escritório</option><option>Marketing</option><option>Transporte</option><option>Outras</option></select></label><label class="form-field"><span>Cliente (opcional)</span><input class="field" id="officeClient" maxlength="70" placeholder="Nome ou identificação do cliente"></label><label class="form-field"><span>Situação</span><select class="field" id="officeStatus"><option value="paid">Recebido/pago</option><option value="pending">Pendente</option></select></label><div class="finance-form-actions"><button class="primary-btn" type="submit">Adicionar ao financeiro do escritório</button></div></form></section>
  <p class="storage-note">Os valores deste módulo não alteram suas finanças pessoais. O cadastro integrado de clientes, emissão de cobranças e relatórios detalhados serão desenvolvidos em etapas futuras.</p>`;
}
function bindOfficeFinance(){
  const monthInput=$("#officeMonth");monthInput.onchange=()=>{officeFinanceMonth=monthInput.value||new Date().toISOString().slice(0,7);render()};
 
document.querySelectorAll("[data-office-delete]").forEach(b => {
  b.onclick = () => {
    const transaction = officeFinance.transactions.find(
      t => t.id === b.dataset.officeDelete
    );

    if (!transaction) return;

    const linkedToCharge =
      transaction.chargeId ||
      transaction.source === "client_charge" ||
      transaction.source === "client_charge_payment";

    if (linkedToCharge) {
      alert(
        "Este lançamento está vinculado a uma cobrança.\n\n" +
        "Para manter o Financeiro sincronizado, " +
        "a exclusão deve ser feita pelo módulo de cobranças."
      );
      return;
    }

    if (confirm("Excluir este lançamento profissional?")) {
      if (vivaUser&&vivaIsUuid(transaction.id)&&typeof window.vivaDeleteOfficeTransaction==="function")window.vivaDeleteOfficeTransaction(transaction.id).catch(e=>console.error("VIVA: não foi possível excluir na nuvem.",e));
      officeFinance.transactions = officeFinance.transactions.filter(
        t => t.id !== b.dataset.officeDelete
      );

      saveOfficeFinance();
      render();
    }
  };
});


  $("#officeFinanceForm").onsubmit=e=>{e.preventDefault();const amount=parseMoney($("#officeAmount").value);if(!Number.isFinite(amount)||amount<=0){alert("Informe um valor válido maior que zero.");return}const date=$("#officeDate").value;const tx={id:`${Date.now()}-${Math.random().toString(16).slice(2)}`,type:$("#officeType").value,description:$("#officeDescription").value.trim(),amount,date,category:$("#officeCategory").value,client:$("#officeClient").value.trim(),status:$("#officeStatus").value};officeFinance.transactions.push(tx);saveOfficeFinance(tx);officeFinanceMonth=date.slice(0,7);render()};
}

function bindPersonalFinance(){
  const monthInput=$("#financeMonth");monthInput.onchange=()=>{financeMonth=monthInput.value||new Date().toISOString().slice(0,7);render()};
  document.querySelectorAll("[data-fin-filter]").forEach(b=>b.onclick=()=>{financeFilter=b.dataset.finFilter;render()});
  document.querySelectorAll("[data-fin-delete]").forEach(b=>b.onclick=()=>{if(confirm("Excluir este lançamento?")){if(vivaUser&&vivaIsUuid(b.dataset.finDelete)&&typeof window.vivaDeletePersonalTransaction==="function")window.vivaDeletePersonalTransaction(b.dataset.finDelete).catch(e=>console.error("VIVA: não foi possível excluir na nuvem.",e));personalFinance.transactions=personalFinance.transactions.filter(t=>t.id!==b.dataset.finDelete);savePersonalFinance();render()}});
  $("#financeForm").onsubmit=e=>{e.preventDefault();const amount=parseMoney($("#finAmount").value);if(!Number.isFinite(amount)||amount<=0){alert("Informe um valor válido maior que zero.");return}const tx={id:`${Date.now()}-${Math.random().toString(16).slice(2)}`,type:$("#finType").value,description:$("#finDescription").value.trim(),amount,date:$("#finDate").value,category:$("#finCategory").value,accountId:$("#finAccount").value,status:$("#finStatus").value};personalFinance.transactions.push(tx);savePersonalFinance(tx);financeMonth=$("#finDate").value.slice(0,7);render()};
  $("#accountForm").onsubmit=e=>{e.preventDefault();const opening=parseMoney($("#accountOpening").value);if(!Number.isFinite(opening)){alert("Informe um saldo inicial válido.");return}const acc={id:`acc-${Date.now()}`,name:$("#accountName").value.trim(),bank:$("#accountBank").value.trim(),opening,kind:$("#accountKind").value};personalFinance.accounts.push(acc);savePersonalFinance(null,acc);render()};
}
function editAgenda(id){const item=agendaItems.find(i=>i.id===id);if(!item)return;editingId=id;render();$("#agendaTitle").value=item.title;$("#agendaDate").value=item.date;$("#agendaTime").value=item.time||"";$("#agendaCategory").value=item.category;$("#agendaRepeat").value=item.repeat;$("#agendaPriority").checked=!!item.priority;$("#agendaTitle").focus()}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("#menuToggle").onclick=()=>{$("#sidebar").classList.toggle("open");$("#overlay").classList.toggle("show")};$("#overlay").onclick=()=>{$("#sidebar").classList.remove("open");$("#overlay").classList.remove("show")};
showModule("inicio");
