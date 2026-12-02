"use strict";
/* ---------- дані (заглушки-чернетка) ---------- */
const SPEC=["Ендокринологія","Геріатрія","Дерматовенерологія","Пульмонологія","Функціональна діагностика","Ревматологія","Кардіологія","Неврологія"];
const TYPES=["Стаття","Протокол","Чек-лист","Відео"];
const MATS=SPEC.map((s,i)=>({id:i,spec:s,type:TYPES[i%4],paid:i%2==1,title:"Назва матеріалу"}));
const EXP=SPEC.map((s,i)=>({id:i,spec:s,name:"Ім’я Прізвище",deg:"Науковий ступінь · стаж"}));
const LECS=[["03","грудня · 19:00",0],["10","грудня · 18:30",1],["17","грудня · 19:00",3],["24","грудня · 18:00",5]]
  .map((d,i)=>({id:i,day:d[0],when:d[1],expert:d[2],spec:SPEC[d[2]],title:"Назва лекції"}));
const PLANS=[
 {id:"m",name:"Місячна",pr:"— ₴",per:"на місяць",pts:["Усі платні матеріали","Записи лекцій","Скасування будь-коли"]},
 {id:"y",name:"Річна",pr:"— ₴",per:"на рік",hot:1,pts:["Усе з місячної","Чек-листи та шаблони","Пріоритетна реєстрація на лекції"]},
 {id:"t",name:"Команда",pr:"— ₴",per:"за місце",pts:["Від 5 лікарів","Спільна бібліотека","Єдиний рахунок"]}];
const PANELS=[
 ["Місія","Зробити профілактику частиною щоденної практики",`Ми збираємо перевірені знання, експертів і живі лекції, <mark>щоб ризик було видно задовго до діагнозу.</mark>`,`<div class="v-r" aria-hidden="true"><i></i><i></i><i></i></div>`],
 ["Підхід","Від групи ризику до рішення",`Кожен матеріал — короткий алгоритм: <mark>кого обстежувати, чим і що робити з результатом.</mark>`,`<div class="pl vis"><span>Група ризику</span><b>→</b><span>Скринінг</span><b>→</b><span>Рішення</span></div>`],
 ["Для кого","Для тих, хто бачить пацієнта першим",`Лікарі первинної ланки, вузькі спеціалісти та інтерни, <mark>які хочуть оновлювати знання без зайвого шуму.</mark>`,`<div class="pl vis"><span>Сімейні лікарі</span><span>Терапевти</span><span>Спеціалісти</span><span>Інтерни</span></div>`],
 ["Спільнота","Один пацієнт — кілька поглядів",`Експерти різних галузей розбирають складні випадки разом <mark>і діляться робочими рішеннями.</mark>`,`<div class="v-d vis" aria-hidden="true">${Array.from({length:36},(_,i)=>`<i style="animation-delay:${(i*37%30)/10}s"></i>`).join("")}</div>`]];

/* ---------- утиліти ---------- */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=t=>String(t).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const mem={};
const db={
 get(k,d){if(k in mem)return mem[k];try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}},
 set(k,v){mem[k]=v;try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const S={f:"Всі",ef:"Всі"};
let T=null,POS=0;const W={tab:"k"};
let toastT;
function toast(t){const el=$("#toast");el.textContent=t;el.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove("on"),3600)}

/* ---------- акаунти та лекції ----------
   Демо працює у браузері (localStorage). У робочій версії замініть ці функції
   запитами до бекенду: POST /api/auth/*, POST /api/lectures/:id/register
   (сервер створює токен і надсилає лист через SMTP/Resend/SendGrid),
   GET /api/lectures/:id/watch?token=… (сервер перевіряє токен і акаунт). */
const sha=async s=>{
 if(window.crypto&&crypto.subtle)return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,"0")).join("");
 let h=5381;for(const c of s)h=((h<<5)+h+c.charCodeAt(0))|0;return "f"+(h>>>0).toString(16)};
const me=()=>{const e=db.get("pv_s",null);return e?(db.get("pv_u",{})[e]||null):null};
const regs=()=>db.get("pv_r",{});
const reg1=id=>{const u=me();return u&&regs()[u.email]&&regs()[u.email][id]};
const prog=id=>{const u=me();return (u&&(db.get("pv_p",{})[u.email]||{})[id])||{p:0,t:null,ans:null,last:0}};
function setProg(id,o){const u=me();if(!u)return;const a=db.get("pv_p",{});a[u.email]=a[u.email]||{};a[u.email][id]={...prog(id),...o};db.set("pv_p",a)}
const overall=()=>Math.round(LECS.reduce((s,l)=>s+prog(l.id).p,0)/LECS.length);
const doneN=()=>LECS.filter(l=>prog(l.id).p>=100).length;
const mails=e=>db.get("pv_m",[]).filter(m=>m.to==e);
async function signUp(name,email,pass){
 email=email.trim().toLowerCase();const u=db.get("pv_u",{});
 if(u[email])throw new Error("Акаунт із такою поштою вже існує");
 u[email]={name:name.trim(),email,h:await sha(pass),plan:null};db.set("pv_u",u);db.set("pv_s",email)}
async function signIn(email,pass){
 email=email.trim().toLowerCase();const x=db.get("pv_u",{})[email];
 if(!x||x.h!==await sha(pass))throw new Error("Невірна пошта або пароль");
 db.set("pv_s",email)}
function setPlan(p){const u=db.get("pv_u",{}),e=db.get("pv_s",null);if(!e)return;u[e].plan=p;db.set("pv_u",u)}
function registerLecture(l){
 const u=me();if(!u)return openAuth();
 const token=Math.random().toString(36).slice(2)+Date.now().toString(36);
 const r=regs();(r[u.email]=r[u.email]||{})[l.id]={token};db.set("pv_r",r);
 db.set("pv_m",[...db.get("pv_m",[]),{to:u.email,lec:l.id,token,ts:Date.now()}]);
 renderHeader();render(true);toast("Лист із посиланням надіслано на "+u.email)}

/* ---------- діалоги ---------- */
function openDlg(h){$("#dc").innerHTML=h;const d=$("#dlg");if(!d.open)d.showModal()}
function openAuth(mode="in"){
 const up=mode=="up";
 openDlg(`<h3>${up?"Створити акаунт":"Вхід"}</h3><p>Акаунт потрібен, щоб реєструватись на лекції та відкривати платні матеріали.</p>
 <div class="sw"><button data-act="mode" data-m="in" aria-pressed="${!up}">Вхід</button><button data-act="mode" data-m="up" aria-pressed="${up}">Реєстрація</button></div>
 <form id="af" data-m="${mode}">${up?`<label>Ім’я та прізвище<input name="name" required autocomplete="name"></label>`:""}
 <label>Електронна пошта<input name="email" type="email" required autocomplete="email"></label>
 <label>Пароль<input name="pass" type="password" required minlength="6" autocomplete="${up?"new-password":"current-password"}"></label>
 <div class="er" id="er"></div><button class="btn s" type="submit">${up?"Створити акаунт":"Увійти"}</button></form>`)}
function openInbox(){
 const u=me();if(!u)return openAuth();
 const m=mails(u.email).reverse();
 openDlg(`<h3>Пошта</h3><p class="mono">Демо-скринька. У робочій версії ці листи приходять на ${esc(u.email)}.</p>
 ${m.map(x=>`<div class="ml"><b>Підтвердження реєстрації на лекцію</b><p>Ви зареєстровані на «${LECS[x.lec].title}» (${LECS[x.lec].day} ${LECS[x.lec].when}). Натисніть кнопку, щоб відкрити лекцію.</p><a class="btn s" href="#/watch/${x.lec}/${x.token}" data-act="x">Дивитись лекцію</a></div>`).join("")||"<p>Листів поки немає.</p>"}`)}
function openAcct(){
 const u=me();if(!u)return openAuth();
 const r=Object.keys(regs()[u.email]||{});const pl=PLANS.find(p=>p.id==u.plan);
 openDlg(`<h3>${esc(u.name)}</h3><p class="mono">${esc(u.email)}</p><p>Підписка: ${pl?pl.name:"немає"}</p>
 <p>Лекції:<br>${r.map(i=>`<a href="#/lecture/${i}" data-act="x">${LECS[i].day} ${LECS[i].when}</a> — ${prog(i).p}%`).join("<br>")||"поки немає"}</p>
 <button class="btn s" data-act="out">Вийти</button>`)}

/* ---------- компоненти ---------- */
const shell=(t,sub,inner,back)=>`<section class="phead wrap">${back?`<a class="back" href="${back[0]}">← ${back[1]}</a><br>`:""}<h1 class="rv">${t}</h1><p class="rv">${sub}</p></section><section class="paper"><div class="wrap">${inner}</div></section>`;
const chips=k=>`<div class="chips" role="group" aria-label="Галузь">${["Всі",...SPEC].map(s=>`<button class="chip" data-act="chip" data-k="${k}" data-v="${s}" aria-pressed="${S[k]==s}">${s}</button>`).join("")}</div>`;
const badge=m=>`<span class="badge ${m.paid?"pd":"fr"}">${m.paid?"Платний":"Безкоштовний"}</span>`;
const matCard=m=>`<a class="card rv" href="#/material/${m.id}"><span class="mono tag">${m.spec}</span><h3>${m.title}</h3><div class="row"><span class="mono">${m.type} · — хв</span>${badge(m)}</div></a>`;
const expCard=(e,dk)=>`<a class="card rv ${dk?"dk":""}" href="#/expert/${e.id}"><div class="ava"></div><h3>${e.name}</h3><span class="mono tag">${e.spec}</span><span class="mono" style="margin-top:auto;opacity:.7">${e.deg}</span></a>`;
const lecRow=l=>{const P=prog(l.id),dn=P.p>=100;return `<a class="lr rv ${dn?"done":""}" href="#/lecture/${l.id}"><time>${l.day}<small class="mono">${l.when}</small></time><div><h3>${l.title}</h3><p class="mono">${l.spec} · ${EXP[l.expert].name}</p>${P.p?`<div class="pb"><i style="width:${P.p}%"></i></div>`:""}</div><span class="btn">${dn?"Переглянуто ✓":P.p?P.p+"%":"Детальніше"}</span></a>`};
const words=t=>t.split(" ").map((w,i)=>`<span class="w"><i style="--d:${(i*.09).toFixed(2)}s">${w}</i></span>`).join(" ");
const hasPlan=()=>{const u=me();return !!(u&&u.plan)};

function plansHTML(){
 const u=me();
 return `<div class="plans">${PLANS.map(p=>`<div class="plan ${p.hot?"hot":""}"><h3>${p.name}</h3><div class="pr">${p.pr}</div><span class="mono">${p.per}</span><ul>${p.pts.map(x=>`<li>${x}</li>`).join("")}</ul>
 <button class="btn" data-act="plan" data-id="${p.id}">${u&&u.plan==p.id?"Активна · скасувати":"Обрати"}</button></div>`).join("")}</div>
 <p class="mono" style="margin-top:22px;color:#566a80">Ціни — заглушки. Для реальної оплати підключіть платіжний сервіс (наприклад, LiqPay, Stripe).</p>`}

/* ---------- сторінки ---------- */
const aboutText=i=>`${PANELS[i][1]}. ${PANELS[i][2]}`;
function home(){
 const L=LECS[0],u=me(),pc=u?overall():0,tk=SPEC.map(s=>`<span>${s}</span>`).join("");
 return `<section class="hero"><div class="ghost" aria-hidden="true">ПРОФІЛАКТИКА</div>
 <svg class="pulse" viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true"><path d="M0 90H380l24-8 20 8h60l16-50 26 110 28-130 24 78h40l22-8 20 8H1440"/></svg>
 <div class="wrap hw"><h1>${words("Виявляти ризики раніше, ніж з’являться симптоми")}</h1>
 <p>Матеріали, лекції та колеги з восьми галузей медицини — в одному місці.</p>
 <div class="acts"><a class="btn s" href="#/lectures">Обрати лекцію</a><a class="btn" href="#/materials">Читати матеріали</a></div></div>
 <div class="glass g1"><b>Найближча лекція</b><small>${L.spec} · ${L.day} ${L.when}<br>${L.title}</small></div>
 <div class="glass g2"><b>Прогрес по лекціях</b><div class="ring" id="rg" data-p="${pc}" style="--p:0%"><span>${pc}%</span></div><small>${u?`${doneN()} з ${LECS.length} лекцій переглянуто`:"увійдіть, щоб бачити прогрес"}</small></div></section>
 <div class="tick" aria-hidden="true"><div>${tk}${tk}</div></div>
 <section class="paper mission" id="about"><div class="wrap"><ul class="mt" role="tablist" aria-label="Про платформу">${PANELS.map((p,i)=>`<li><button role="tab" aria-selected="${!i}" data-act="mt" data-i="${i}">${p[0]}</button></li>`).join("")}</ul><div class="mp" id="mp" role="tabpanel" aria-live="polite">${aboutText(0)}</div></div></section>
 <section class="princ"><div class="ghost g3" aria-hidden="true">ПРИНЦИПИ</div><div class="iris pi" aria-hidden="true"></div><div class="wrap">
 <h2 class="rv">Принципи, на яких тримається платформа</h2>
 <div class="pgrid">
 <article class="pc rv"><div class="pvz"><svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 35H60l8-4 6 4h18l5-24 8 50 9-60 7 34h14l6-3 5 3H200"/></svg></div><span class="mono">01</span><h3>Доказовість</h3><p>Кожен матеріал спирається на клінічні настанови та проходить рецензію експерта.</p></article>
 <article class="pc rv"><ul class="ck" aria-hidden="true"><li>Група ризику</li><li>Скринінг</li><li>Рішення</li></ul><span class="mono">02</span><h3>Практичність</h3><p>Чек-листи й алгоритми, які можна застосувати вже на наступному прийомі.</p></article>
 <article class="pc rv"><div class="vn" aria-hidden="true"><i></i><i></i><i></i></div><span class="mono">03</span><h3>Міждисциплінарність</h3><p>Ризики пацієнта бачать разом ендокринолог, ревматолог і геріатр.</p></article>
 </div></div></section>
 <section class="paper"><div class="wrap"><div class="bar"><h2 class="rv">Матеріали</h2><a class="more" href="#/materials">Усі матеріали →</a></div><div class="grid">${MATS.slice(0,4).map(matCard).join("")}</div></div></section>
 <section class="plain"><div class="wrap"><div class="bar"><h2 class="rv">Найближчі лекції</h2><a class="more" href="#/lectures">Усі лекції →</a></div>${LECS.slice(0,3).map(lecRow).join("")}</div></section>
 <section class="doctors"><div class="wrap"><div class="bar"><h2 class="rv">Експерти платформи</h2><a class="more" href="#/experts">Усі експерти →</a></div><div class="grid">${EXP.slice(0,4).map(e=>expCard(e,1)).join("")}</div></div></section>
 <section class="cta2"><h2 class="rv">Профілактика починається з лікаря</h2><a class="btn s" href="#/materials/plans">Переглянути підписки</a></section>`}

function materials(tab){
 tab=["free","paid","plans"].includes(tab)?tab:"free";
 const T=[["free","Безкоштовні"],["paid","Платні"],["plans","Підписки"]];
 let inner;
 if(tab=="plans")inner=plansHTML();
 else{
  const l=MATS.filter(m=>m.paid==(tab=="paid")&&(S.f=="Всі"||m.spec==S.f));
  inner=(tab=="paid"&&!hasPlan()?`<div class="note"><span>Платні матеріали відкриваються за підпискою.</span><a class="btn d" href="#/materials/plans">Дивитись підписки</a></div>`:"")+chips("f")+`<div class="grid">${l.map(matCard).join("")||"<p>У цій галузі поки порожньо.</p>"}</div>`}
 return shell("Матеріали","Читайте безкоштовні матеріали або відкрийте платні за підпискою.",`<div class="tabs" role="tablist">${T.map(t=>`<a role="tab" href="#/materials/${t[0]}" aria-selected="${t[0]==tab}">${t[1]}</a>`).join("")}</div><div style="height:28px"></div>`+inner)}

function material(id){
 const m=MATS[id];if(!m)return nf();
 const open=!m.paid||hasPlan();
 const head=`<p class="mono"><span class="tag">${m.spec}</span> · ${m.type} · — хв · ${badge(m)}</p>`;
 const a=`<h3>Ключові тези</h3><ul><li>Теза 1</li><li>Теза 2</li><li>Теза 3</li></ul>`;
 const b=`<h3>Алгоритм дій</h3><p>Тут буде основний текст матеріалу: група ризику, метод скринінгу, інтерпретація результатів і подальші дії.</p><h3>Джерела</h3><p>Список клінічних настанов і публікацій.</p>`;
 const u=me();
 const body=open?a+b:`${a}<div class="lockbox"><div class="bl">${b}${b}</div><div class="cta"><h3>Матеріал доступний за підпискою</h3>${u?"":`<p>Спершу увійдіть в акаунт.</p>`}<a class="btn d" href="#/materials/plans">Обрати підписку</a>${u?"":`<button class="btn" style="color:#0b1420;border-color:#0b1420" data-act="auth">Увійти</button>`}</div></div>`;
 return shell(m.title,m.spec,`<div class="doc">${head}${body}</div>`,["#/materials/"+(m.paid?"paid":"free"),"Усі матеріали"])}

function experts(){
 return shell("Експерти платформи","Досвідчені лікарі у кожній галузі.",chips("ef")+`<div class="grid">${EXP.filter(e=>S.ef=="Всі"||e.spec==S.ef).map(e=>expCard(e)).join("")}</div>`)}
function expert(id){
 const e=EXP[id];if(!e)return nf();
 const ms=MATS.filter(m=>m.spec==e.spec),ls=LECS.filter(l=>l.expert==e.id);
 return shell(e.name,`${e.spec} · ${e.deg}`,`<div class="doc"><div class="ava l"></div><h3>Про експерта</h3><p>Тут буде біографія, освіта та напрями роботи лікаря.</p>
 <h3>Матеріали галузі</h3><div class="grid" style="margin-top:14px">${ms.map(matCard).join("")}</div>
 <h3>Лекції</h3>${ls.map(lecRow).join("")||"<p>Лекцій поки не заплановано.</p>"}</div>`,["#/experts","Усі експерти"])}

function lectures(){return shell("Лекції","Зареєструйтесь у своєму акаунті — на пошту прийде лист із доступом до лекції.",LECS.map(lecRow).join(""))}
const QUIZ=LECS.map(()=>[
 {q:"Питання 1 за темою лекції",o:["Варіант А","Варіант Б","Варіант В"],a:0},
 {q:"Питання 2 за темою лекції",o:["Варіант А","Варіант Б","Варіант В"],a:2},
 {q:"Питання 3 за темою лекції",o:["Варіант А","Варіант Б","Варіант В"],a:1}]);
const konspekt=l=>`<div class="doc"><h3>Ключові тези</h3><ul><li>Теза 1 за темою «${l.title}»</li><li>Теза 2</li><li>Теза 3</li></ul><h3>Запам’ятайте</h3><p>Тут буде короткий висновок лекції — те, що варто повторити перед прийомом.</p><h3>Для практики</h3><ul><li>Крок 1: кого відібрати в групу ризику</li><li>Крок 2: яке обстеження призначити</li><li>Крок 3: коли повторити</li></ul></div>`;
function test(id,P){
 const Q=QUIZ[id];
 if(P.p<100)return `<div class="note"><span>Тест відкриється після перегляду всієї лекції.</span></div>`;
 if(P.ans)return `<div class="doc"><div class="res">Результат: ${P.last}/${Q.length}${P.last==Q.length?" — відмінно!":""}</div>${Q.map((q,i)=>{const ok=P.ans[i]==q.a;return `<div class="q ${ok?"ok":"no"}"><b>${i+1}. ${q.q}</b><p class="mono">Ваша відповідь: ${q.o[P.ans[i]]}${ok?"":` · правильна: ${q.o[q.a]}`}</p></div>`}).join("")}<button class="btn d" data-act="retry" data-id="${id}">Пройти ще раз</button></div>`;
 return `<form id="qz" class="doc" data-id="${id}">${Q.map((q,i)=>`<fieldset class="q"><legend>${i+1}. ${q.q}</legend>${q.o.map((t,j)=>`<label class="op"><input type="radio" name="q${i}" value="${j}" required> ${t}</label>`).join("")}</fieldset>`).join("")}<button class="btn d" type="submit">Перевірити</button></form>`}
function stopPlay(){clearInterval(T);T=null}
const upd=p=>{const b=$("#pbar"),t=$("#pt");if(b)b.style.width=p+"%";if(t)t.textContent=p+"%"};
function finish(id){toast("Лекцію переглянуто — тест відкрито");W.tab="t";render(true)}

function lecture(id){
 const l=LECS[id];if(!l)return nf();
 const u=me(),r=reg1(id),P=prog(id),ok=r&&r.confirmed;
 let act;
 if(!u)act=`<p>Щоб дивитись лекцію, потрібен акаунт: ми прив’яжемо реєстрацію до вашої пошти.</p><button class="btn d" data-act="auth">Увійти або створити акаунт</button>`;
 else if(!r)act=`<p>Акаунт: ${esc(u.email)}. Після реєстрації ми надішлемо лист із посиланням на лекцію.</p><button class="btn d" data-act="reg" data-id="${id}">Зареєструватись на лекцію</button>`;
 else if(!ok)act=`<div class="mailbox"><div class="env" aria-hidden="true">✉</div><div><h3>Підтвердьте пошту</h3><p>Для перегляду потрібна пошта ${esc(u.email)}: лист із посиланням на лекцію. Поки без бекенду це лише вигляд — крок можна пропустити.</p><div class="acts"><button class="btn d" data-act="inbox">Відкрити пошту (демо)</button><button class="btn" style="color:#0a0f18;border-color:#0a0f18" data-act="skip" data-id="${id}">Пропустити</button></div></div></div>`;
 else act=`<h3>Ваш прогрес</h3><div class="pb lg"><i style="width:${P.p}%"></i></div><p class="mono">${P.p>=100?"Лекцію переглянуто":P.p+"% переглянуто"}${P.t!=null?` · найкращий результат тесту ${P.t}/3`:""}</p><a class="btn d" href="#/watch/${id}/${r.token}">${P.p>=100?"Переглянути знову":P.p?"Продовжити перегляд":"Дивитись лекцію"}</a>`;
 return shell(l.title,`${l.spec} · ${l.day} ${l.when}`,`<div class="doc"><div class="pv" style="margin-bottom:30px"><div class="scr">${ok?`<span class="mono">Лекція відкрита</span>`:`<span style="font-size:34px">🔒</span><span class="mono">Відео відкриється після підтвердження пошти</span>`}</div></div>${act}
 <h3>Лектор</h3><p><a href="#/expert/${l.expert}">${EXP[l.expert].name}</a> · ${EXP[l.expert].spec}</p><h3>Програма</h3><p>Тут буде опис і план лекції.</p></div>`,["#/lectures","Усі лекції"])}

function watch(id,tok){
 const l=LECS[id];if(!l)return nf();
 const u=me(),r=reg1(id);
 if(!r||r.token!==tok)return shell("Доступ закрито","Посилання недійсне або належить іншому акаунту.",`<div class="doc"><p>Увійдіть в акаунт, на який зареєстровано лекцію, і відкрийте посилання з листа.</p><a class="btn d" href="#/lecture/${id}">До лекції</a></div>`);
 if(!r.confirmed){const x=regs();x[u.email][id].confirmed=true;db.set("pv_r",x)}
 const P=prog(id);
 const tb=(v,t)=>`<button role="tab" data-act="wtab" data-v="${v}" aria-selected="${W.tab==v}">${t}</button>`;
 return shell(l.title,`${l.spec} · ${EXP[l.expert].name}`,`<div class="pv" style="margin-bottom:34px"><div class="scr"><span class="mono">Тут буде відеоплеєр лекції · демо-відтворення</span></div><div class="ctl"><button class="play sm" data-act="play" data-id="${id}" aria-label="Відтворити або пауза">▶</button><div class="pb"><i id="pbar" style="width:${P.p}%"></i></div><span id="pt" class="mono">${P.p}%</span></div></div>
 <div class="tabs" role="tablist">${tb("k","Конспект")}${tb("t","Тест"+(P.t!=null?` · ${P.t}/3`:""))}</div><div style="height:26px"></div>${W.tab=="k"?konspekt(l):test(id,P)}`,["#/lecture/"+id,"Про лекцію"])}
const nf=()=>shell("Сторінку не знайдено","Перевірте адресу або поверніться на головну.",`<a class="btn d" href="#/">На головну</a>`);

/* ---------- роутер ---------- */
const io="IntersectionObserver"in window?new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target)}}),{threshold:.12}):null;
function render(keep){
 stopPlay();
 const [p,a,b]=location.hash.slice(2).split("/");
 const R={"":home,materials:()=>materials(a),material:()=>material(+a),experts,expert:()=>expert(+a),lectures,lecture:()=>lecture(+a),watch:()=>watch(+a,b)};
 $("#app").innerHTML=(R[p]||nf)();
 $$(".rv").forEach(el=>io?io.observe(el):el.classList.add("in"));
 const rg=$("#rg");if(rg)setTimeout(()=>rg.style.setProperty("--p",rg.dataset.p+"%"),350);
 $$("#hd nav a").forEach(x=>x.classList.toggle("on",location.hash.startsWith(x.getAttribute("href"))&&x.getAttribute("href")!="#/"));
 if(!keep)window.scrollTo(0,0)}
function renderHeader(){
 const u=me(),n=u?mails(u.email).length:0;
 $("#hs").innerHTML=u?`<button class="ib" data-act="inbox" aria-label="Пошта">✉${n?`<b>${n}</b>`:""}</button><button class="btn" data-act="acct">${esc(u.name.split(" ")[0])}</button>`:`<button class="btn s" data-act="auth">Увійти</button>`}

/* ---------- події ---------- */
function setPn(p){$$(".pn").forEach(x=>{x.classList.toggle("on",x==p);x.setAttribute("aria-expanded",x==p)})}
document.addEventListener("click",e=>{
 const a=e.target.closest("[data-act]");if(!a)return;
 const d=a.dataset;
 switch(d.act){
  case "x":$("#dlg").close();break;
  case "auth":openAuth();break;
  case "mode":openAuth(d.m);break;
  case "inbox":openInbox();break;
  case "acct":openAcct();break;
  case "out":db.set("pv_s",null);$("#dlg").close();renderHeader();render(true);toast("Ви вийшли з акаунта");break;
  case "skip":{const x=regs(),u=me();x[u.email][+d.id].confirmed=true;db.set("pv_r",x);render(true);toast("Пошту пропущено — лекцію відкрито");break}
  case "play":{const id=+d.id,st=prog(id).p;
   if(T){stopPlay();a.textContent="▶";break}
   POS=st>=100?0:st;a.textContent="❚❚";
   T=setInterval(()=>{POS=Math.min(100,POS+1);setProg(id,{p:Math.max(prog(id).p,POS)});upd(POS);if(POS>=100){stopPlay();a.textContent="▶";if(st<100)finish(id)}},260);break}
  case "wtab":W.tab=d.v;render(true);break;
  case "retry":setProg(+d.id,{ans:null});render(true);break;
  case "mt":$$(".mt button").forEach(x=>x.setAttribute("aria-selected",x==a));{const m=$("#mp");m.innerHTML=aboutText(+d.i);m.classList.remove("fx");void m.offsetWidth;m.classList.add("fx")}break;
  case "chip":S[d.k]=d.v;render(true);break;
  case "reg":registerLecture(LECS[+d.id]);break;
  case "plan":{
   const u=me();if(!u)return openAuth();
   if(u.plan==d.id){setPlan(null);toast("Підписку скасовано")}else{setPlan(d.id);toast("Підписку активовано (демо)")}
   render(true);break}
 }});
document.addEventListener("mouseover",e=>{const p=e.target.closest(".pn");if(p&&!p.classList.contains("on")&&matchMedia("(hover:hover) and (min-width:901px)").matches)setPn(p)});
document.addEventListener("keydown",e=>{if((e.key=="Enter"||e.key==" ")&&e.target.classList.contains("pn")){e.preventDefault();setPn(e.target)}});
$("#dlg").addEventListener("click",e=>{if(e.target.id=="dlg")e.target.close()});
document.addEventListener("submit",async e=>{
 const f=e.target;
 if(f.id=="qz"){e.preventDefault();const id=+f.dataset.id,fd=new FormData(f),ans=QUIZ[id].map((_,i)=>+fd.get("q"+i)),sc=ans.filter((x,i)=>x==QUIZ[id][i].a).length;
  setProg(id,{ans,last:sc,t:Math.max(sc,prog(id).t==null?0:prog(id).t)});render(true);toast("Результат: "+sc+"/"+ans.length);return}
 if(f.id!="af")return;e.preventDefault();
 const d=Object.fromEntries(new FormData(f));
 try{
  if(f.dataset.m=="up")await signUp(d.name,d.email,d.pass);else await signIn(d.email,d.pass);
  $("#dlg").close();renderHeader();render(true);toast("Вітаємо, "+me().name.split(" ")[0])
 }catch(x){$("#er").textContent=x.message}});
window.addEventListener("hashchange",()=>render());
const sp=$("#sp");
function onS(){const h=document.documentElement,m=h.scrollHeight-innerHeight;if(sp)sp.style.transform="scaleX("+(m>0?scrollY/m:0)+")";const g=$(".ghost");if(g)g.style.translate="0 "+(scrollY*.22)+"px"}
addEventListener("scroll",onS,{passive:true});
document.addEventListener("mousemove",e=>{
 const hr=e.target.closest(".hero,.pc");if(hr){const b=hr.getBoundingClientRect();hr.style.setProperty("--mx",(e.clientX-b.left)+"px");hr.style.setProperty("--my",(e.clientY-b.top)+"px")}
 const c=e.target.closest(".card,.plan,.pc");
 if(c&&matchMedia("(hover:hover)").matches){const b=c.getBoundingClientRect(),x=(e.clientX-b.left)/b.width-.5,y=(e.clientY-b.top)/b.height-.5;c.style.transform="perspective(900px) rotateX("+(-y*6).toFixed(2)+"deg) rotateY("+(x*8).toFixed(2)+"deg) translateY(-5px)"}});
document.addEventListener("mouseout",e=>{const c=e.target.closest(".card,.plan,.pc");if(c&&!c.contains(e.relatedTarget))c.style.transform=""});
renderHeader();render();