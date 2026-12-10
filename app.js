(() => {
const $=id=>document.getElementById(id), cfg=window.APP_CONFIG||{}, state={token:null,user:null,members:[],records:[],challenge:{},photos:[]};
const titles={overview:"今天也要好好照顧自己",diary:"每天一點點，就是進步",gallery:"收藏每一份好好吃飯",progress:"看見努力累積的樣子",challenge:"設定我們的小目標",reports:"把努力收藏起來"};
const today=()=>new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Taipei"});
function toast(s){const t=$("toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
function setSync(s){$("syncStatus").textContent=s}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function api(action,data={}){if(!cfg.API_URL||cfg.API_URL.includes("PASTE_"))throw Error("請先設定 config.js 的 Google Apps Script 網址");const r=await fetch(cfg.API_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action,token:state.token,...data})});const j=await r.json();if(!j.ok)throw Error(j.error||"雲端服務發生錯誤");return j}
function showPage(p){document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+p));document.querySelectorAll(".nav-link").forEach(x=>x.classList.toggle("active",x.dataset.page===p));$("pageTitle").textContent=titles[p]||"";window.scrollTo(0,0);if(p==="diary")loadDiaryDate();if(p==="gallery")renderGallery();if(p==="progress")drawChart();if(p==="challenge")renderChallenges()}
function currentMember(){return state.members.find(m=>m.name===state.user)||{name:state.user}}
function latestWeight(name){return state.records.filter(r=>r.name===name&&r.weight&&(!state.challenge.startDate||r.date>=state.challenge.startDate)&&(!state.challenge.endDate||r.date<=state.challenge.endDate)).sort((a,b)=>b.date.localeCompare(a.date))[0]?.weight}
function startWeight(name){const i=state.members.findIndex(m=>m.name===name);return Number(i===0?state.challenge.myStartWeight:state.challenge.friendStartWeight)||Number(latestWeight(name))||0}
function goalWeight(name){const i=state.members.findIndex(m=>m.name===name);return Number(i===0?state.challenge.myGoalWeight:state.challenge.friendGoalWeight)||0}
function loss(name){const s=startWeight(name),w=Number(latestWeight(name))||s;return s? s-w:0}
function pct(name){const s=startWeight(name),g=goalWeight(name);return s&&g&&s!==g?Math.max(0,Math.min(100,(s-(Number(latestWeight(name))||s))/(s-g)*100)):0}
async function refresh(){setSync("同步中…");try{const j=await api("getData");state.members=j.members||[];state.records=j.records||[];state.challenge=j.challenge||{};state.challenges=j.challenges||[];state.activeChallengeId=j.activeChallengeId||"";renderProfile();renderChallenges();renderOverview();renderHistory();renderHome();setSync("已同步 ✓")}catch(e){setSync("同步失敗");toast(e.message)}}
function renderOverview(){const names=state.members.map(m=>m.name);$("memberCards").innerHTML=names.map((n,i)=>{const w=latestWeight(n),s=startWeight(n),l=loss(n),p=pct(n);return `<article class="member-card"><div class="member-top"><span class="member-name">${esc(display(n))}</span><span class="tag">${i===0?"OUR TEAM":"OUR TEAM"}</span></div><div class="big-weight">${w?Number(w).toFixed(1):"--"} <small class="small-muted">kg</small></div><div class="small-muted">起始 ${s?s.toFixed(1):"--"} kg　目標 ${goalWeight(n)||"--"} kg</div><div class="progress"><span style="width:${p}%"></span></div><div class="stat-row"><span>累積變化</span><b>${l>0?"−":"＋"}${Math.abs(l).toFixed(1)} kg</b><span>${p.toFixed(0)}% 達標</span></div></article>`}).join("")||"請先設定兩位成員";
const ranked=names.map(n=>({n,l:loss(n),p:startWeight(n)?loss(n)/startWeight(n)*100:0})).sort((a,b)=>b.p-a.p);
$("leaderboard").innerHTML=ranked.map((x,i)=>`<div class="rank-row"><span>${["🥇","🥈"][i]||"♡"}　${esc(display(x.n))}</span><b>${x.l>=0?"−":"＋"}${Math.abs(x.l).toFixed(1)} kg <small class="small-muted">(${x.p.toFixed(1)}%)</small></b></div>`).join("");
const recent=[...state.records].sort((a,b)=>(b.date+b.updated).localeCompare(a.date+a.updated)).slice(0,5);
$("recentList").innerHTML=recent.map(r=>`<div class="recent-item"><b>${esc(display(r.name))}</b>　${esc(r.date)}<br>${r.weight?`體重 ${r.weight} kg　`:""}${esc(r.exercise||r.notes||"已更新日記")}</div>`).join("")||'<p class="muted">還沒有紀錄，從今天開始吧 ♡</p>'}
function loadDiaryDate(){if(!$("diaryDate").value)$("diaryDate").value=today();loadRecord()}
function findRecord(name,date){return state.records.find(r=>r.name===name&&r.date===date)}
function loadRecord(){const r=findRecord(state.user,$("diaryDate").value);$("recordId").value=r?.id||"";["weight","exercise","breakfast","lunch","dinner","snacks","exerciseMinutes","water","notes"].forEach(k=>$(k).value=r?.[k]??"");state.photos=r?.photos||[];document.querySelectorAll("[id^=photo-]").forEach(x=>x.value="");renderExistingPhotos()}

function photoId(p){return p.fileId||String(p.url||"").match(/[?&]id=([\w-]+)|\/file\/d\/([\w-]+)/)?.slice(1).find(Boolean)||""}
function photoMarkup(p){return `<img data-photo-id="${esc(photoId(p))}" alt="照片載入中" loading="lazy">`}
const imageCache=new Map();
async function loadPhotoImages(root){for(const img of root.querySelectorAll("img[data-photo-id]")){const id=img.dataset.photoId;if(!id){img.alt="無法辨識照片";continue}try{if(!imageCache.has(id))imageCache.set(id,api("getPhoto",{fileId:id}).then(j=>j.data).catch(e=>{imageCache.delete(id);throw e}));img.src=await imageCache.get(id);img.alt="飲控照片"}catch(e){img.alt="照片無法載入，請重新整理"}}}
function renderExistingPhotos(){const cats=["breakfast","lunch","dinner","snacks","exercise"];for(const k of [...cats,"legacy"]){const el=$(k==="legacy"?"existingPhotos":"existing-"+k);el.innerHTML=state.photos.filter(p=>(cats.includes(p.category)?p.category:"legacy")===k).map(p=>`<a href="${esc(p.url)}" target="_blank" rel="noopener">${photoMarkup(p)}</a>`).join("");loadPhotoImages(el)}}
function renderHistory(){
  const all=$("historyMember").value==="all";
  const rs=state.records
    .filter(r=>all||r.name===state.user)
    .sort((a,b)=>b.date.localeCompare(a.date));

  $("historyList").innerHTML=rs.map(r=>`
    <div class="history-row">
      <div>
        <strong>${esc(r.date)}</strong>
        <p>${esc(display(r.name))}</p>
      </div>
      <div>
        <b>${r.weight?esc(r.weight)+" kg":"未填體重"}</b>
        <p>${esc([r.exercise,r.notes].filter(Boolean).join("・")||r.breakfast||"—")}</p>
      </div>
      <div class="mini-actions">
        ${r.name===state.user?`
          <button data-edit="${esc(r.id)}">編輯</button>
          <button data-delete="${esc(r.id)}">刪除</button>
        `:""}
      </div>
    </div>
  `).join("")||'<p class="muted">目前沒有歷史紀錄。</p>';
}
function renderGallery(){const cats={breakfast:"早餐",lunch:"午餐",dinner:"晚餐",snacks:"點心",exercise:"運動",legacy:"未分類"};const m=$("galleryMember"),old=m.value;m.innerHTML='<option value="all">全部成員</option>'+state.members.map(x=>`<option value="${esc(x.name)}">${esc(display(x.name))}</option>`).join("");m.value=[...m.options].some(x=>x.value===old)?old:"all";const c=$("galleryCategory").value,month=$("galleryMonth").value||today().slice(0,7),diary=$("galleryMode").value==="diary",grid=$("galleryGrid");$("galleryCategory").classList.toggle("hidden",diary);grid.classList.toggle("food-diary",diary);if(diary){const [y,mo]=month.split("-").map(Number),days=new Date(y,mo,0).getDate(),names=state.members.map(x=>x.name).filter(n=>m.value==="all"||n===m.value),cards=[];for(let d=days;d>=1;d--){const date=month+"-"+String(d).padStart(2,"0");if(date>today())continue;for(const n of names){const r=findRecord(n,date)||{};cards.push(`<article class="panel"><div class="panel-head"><b>${date}</b><span class="tag">${esc(display(n))}</span></div>${["breakfast","lunch","dinner","snacks","exercise"].map(k=>`<div class="food-line"><b>${cats[k]}</b><span>${esc(k==="exercise"?[r.exercise,r.exerciseMinutes? r.exerciseMinutes+" 分鐘":""].filter(Boolean).join("・")||"無":r[k]||"無")}</span></div>`).join("")}</article>`)}}grid.innerHTML=cards.join("")||'<p class="muted">無</p>';return}const rs=state.records.flatMap(r=>(r.photos||[]).map(p=>({p,r,k:cats[p.category]?p.category:"legacy"}))).filter(x=>(c==="all"||x.k===c)&&(m.value==="all"||x.r.name===m.value)&&x.r.date.startsWith(month)).sort((a,b)=>b.r.date.localeCompare(a.r.date));grid.innerHTML=rs.map(x=>`<a class="gallery-item" href="${esc(x.p.url)}" target="_blank" rel="noopener">${photoMarkup(x.p)}<div>${cats[x.k]}・${esc(x.r.date)}・${esc(display(x.r.name))}<p>${esc(x.r[x.k]||"無")}</p></div></a>`).join("")||'<p class="muted">此分類尚無照片</p>';loadPhotoImages(grid)}
function drawChart(){const c=$("weightChart"),ctx=c.getContext("2d"),dpr=devicePixelRatio||1,w=c.clientWidth,h=280;c.width=w*dpr;c.height=h*dpr;ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);const limit=$("chartRange").value;const names=state.members.map(m=>m.name),colors=["#8d9a81","#c7a99a"];let sets=names.map(n=>state.records.filter(r=>r.name===n&&r.weight).sort((a,b)=>a.date.localeCompare(b.date)));if(limit!=="all")sets=sets.map(s=>s.slice(-Number(limit)));const vals=sets.flat().map(r=>Number(r.weight));if(!vals.length){ctx.fillStyle="#9b8e80";ctx.textAlign="center";ctx.fillText("新增體重紀錄後，就會看到變化曲線 ♡",w/2,h/2);return}let min=Math.min(...vals)-1,max=Math.max(...vals)+1;if(max===min)max=min+1;const px=36,py=22,gw=w-px*2,gh=h-py*2;ctx.strokeStyle="#eee7dd";ctx.lineWidth=1;for(let i=0;i<5;i++){let y=py+i*gh/4;ctx.beginPath();ctx.moveTo(px,y);ctx.lineTo(w-px,y);ctx.stroke();ctx.fillStyle="#a99d90";ctx.font="10px sans-serif";ctx.textAlign="right";ctx.fillText((max-i*(max-min)/4).toFixed(1),px-7,y+3)}sets.forEach((s,idx)=>{if(!s.length)return;ctx.strokeStyle=colors[idx];ctx.fillStyle=colors[idx];ctx.lineWidth=2.5;ctx.beginPath();s.forEach((r,i)=>{let x=px+(s.length===1?gw/2:i*gw/(s.length-1)),y=py+(max-Number(r.weight))*gh/(max-min);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});ctx.stroke();s.forEach((r,i)=>{let x=px+(s.length===1?gw/2:i*gw/(s.length-1)),y=py+(max-Number(r.weight))*gh/(max-min);ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fill()})});$("chartLegend").innerHTML=names.map((n,i)=>`<span style="--c:${colors[i]}">${esc(display(n))}</span>`).join("");$("chartLegend").querySelectorAll("span").forEach((s,i)=>s.style.setProperty("--dummy",colors[i]))}
function fillChallenge(c={}){ $("challengeId").value=c.id||"";$("challengeName").value=c.name||"";$("startDate").value=c.startDate||today();$("endDate").value=c.endDate||"";["myStartWeight","myGoalWeight","friendStartWeight","friendGoalWeight"].forEach(k=>$(k).value=c[k]??"");$("challengeForm").classList.remove("hidden");$("challengeForm").scrollIntoView({block:"start"});}
function renderChallenges(){const names=state.members.map(m=>m.name);for(const [id,i,label] of [["memberAStart",0,"初始體重"],["memberAGoal",0,"目標體重"],["memberBStart",1,"初始體重"],["memberBGoal",1,"目標體重"]])$(id).textContent=(names[i]||"成員"+(i+1))+" "+label;
$("challengeList").innerHTML=(state.challenges||[]).map(c=>`<article class="panel challenge-card"><div class="eyebrow">${c.startDate>today()?"尚未開始":c.endDate&&c.endDate<today()?"已結束":"進行中"}</div><h3>${esc(c.name)}</h3><div class="muted">${esc(c.startDate)} — ${esc(c.endDate||"不限")}</div><div class="challenge-weights">${names.map((n,i)=>`<div><b>${esc(display(n))}</b><p>${esc(i?c.friendStartWeight:c.myStartWeight)} → ${esc(i?c.friendGoalWeight:c.myGoalWeight)} kg</p></div>`).join("")}</div><div class="challenge-actions"><button class="soft-btn" data-ch-edit="${esc(c.id)}">編輯</button><button class="soft-btn challenge-delete" data-ch-delete="${esc(c.id)}">刪除</button><button class="soft-btn" data-ch-select="${esc(c.id)}" ${c.id===state.activeChallengeId?"disabled":""}>${c.id===state.activeChallengeId?"✓ 首頁挑戰":"設為首頁挑戰"}</button></div></article>`).join("")||'<div class="panel muted">尚無挑戰，請新增挑戰。</div>';}
$("newChallenge").onclick=()=>fillChallenge();$("cancelChallenge").onclick=()=>$("challengeForm").classList.add("hidden");
$("challengeList").onclick=async e=>{const b=e.target.closest("button");if(!b||b.disabled)return;const id=b.dataset.chEdit||b.dataset.chDelete||b.dataset.chSelect,c=(state.challenges||[]).find(x=>x.id===id);if(!c)return;if(b.dataset.chEdit){fillChallenge(c);return;}if(b.dataset.chDelete&&!confirm("確定刪除「"+c.name+"」？飲食及體重紀錄不會刪除。"))return;b.disabled=true;try{await api(b.dataset.chDelete?"deleteChallenge":"selectChallenge",{id});$("challengeForm").classList.add("hidden");await refresh();toast("挑戰已更新");}catch(err){toast(err.message)}finally{b.disabled=false}};

function clearForm(){ $("diaryForm").reset();$("recordId").value="";state.photos=[];renderExistingPhotos()}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();$("loginMsg").textContent="登入中…";try{const j=await api("login",{name:$("loginName").value.trim(),pin:$("loginPin").value});state.token=j.token;state.user=j.name;$("loginView").classList.add("hidden");$("appView").classList.remove("hidden");$("userLabel").textContent=j.name;$("userAvatar").textContent=j.name.slice(0,1);$("todayText").textContent=new Date().toLocaleDateString("zh-TW",{year:"numeric",month:"long",day:"numeric",weekday:"long"});await refresh()}catch(e){$("loginMsg").textContent=e.message}});
$("logoutBtn").onclick=()=>{imageCache.clear();state.token=null;state.user=null;$("appView").classList.add("hidden");$("loginView").classList.remove("hidden");$("loginPin").value=""};
$("navigation").onclick=e=>{const b=e.target.closest("[data-page]");if(b)showPage(b.dataset.page)};
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>showPage(b.dataset.go));
$("refreshBtn").onclick=refresh;$("diaryDate").onchange=loadRecord;$("historyMember").onchange=renderHistory;$("chartRange").onchange=drawChart;
$("historyList").onclick=async e=>{

  // 編輯紀錄
  const editBtn=e.target.closest("[data-edit]");

  if(editBtn){
    const r=state.records.find(x=>x.id===editBtn.dataset.edit);

    if(r){
      $("diaryDate").value=r.date;
      loadRecord();
      showPage("diary");
      window.scrollTo(0,0);
    }
    return;
  }

  // 刪除紀錄
  const deleteBtn=e.target.closest("[data-delete]");

  if(deleteBtn){
    const id=deleteBtn.dataset.delete;

    const r=state.records.find(x=>x.id===id);

    if(!r || r.name!==state.user){
      toast("只能刪除自己的紀錄");
      return;
    }

    if(!confirm(`確定要刪除 ${r.date} 的飲控紀錄嗎？\n刪除後將無法復原。`)){
      return;
    }

    deleteBtn.disabled=true;

    try{
      await api("deleteRecord",{id:id});

      toast("紀錄已成功刪除 ♡");

      await refresh();

      // 如果刪除的是目前正在編輯的紀錄，清空表單
      if($("recordId").value===id){
        loadRecord();
      }

    }catch(err){
      toast("刪除失敗："+err.message);
      deleteBtn.disabled=false;
    }
  }
};
const groups={weight:["weight"],breakfast:["breakfast"],lunch:["lunch"],dinner:["dinner"],snacks:["snacks"],exercise:["exercise","exerciseMinutes"],water:["water"],notes:["notes"]};
let saving=false;document.querySelectorAll("[data-save]").forEach(btn=>btn.onclick=async()=>{if(saving)return;const k=btn.dataset.save,date=$("diaryDate").value,fields={};if(!date)return toast("請選擇日期");for(const f of groups[k]){if(!$(f).reportValidity())return;fields[f]=$(f).value}const input=$("photo-"+k),files=[...(input?.files||[])];if(files.some(f=>f.size>5*1024*1024))return toast("單張照片請控制在 5 MB 以內");saving=true;const controls=[...document.querySelectorAll("[data-save],#diaryDate,#navigation button,#logoutBtn,#historyList button")];controls.forEach(x=>x.disabled=true);const label=btn.textContent;btn.textContent="儲存中…";try{const photos=[];for(const f of files){const data=await new Promise((res,rej)=>{const rd=new FileReader();rd.onload=()=>res(rd.result);rd.onerror=rej;rd.readAsDataURL(f)});const up=await api("uploadPhoto",{fileName:f.name,mimeType:f.type,data});photos.push(up.photo)}const result=await api("saveSection",{date,section:k,fields,photos});const r=result.record;state.records=state.records.filter(x=>x.id!==r.id);state.records.push(r);if(input)input.value="";$("recordId").value=r.id;state.photos=r.photos;renderExistingPhotos();renderOverview();renderHistory();toast("已儲存 ♡");}catch(e){toast(e.message)}finally{saving=false;controls.forEach(x=>x.disabled=false);btn.textContent=label}});
function renderHome(){const c=state.challenge;$("homeHeading").textContent=c.homeHeading||"不求完美，只求每天進步一點點。";$("homeDescription").textContent=c.homeDescription||"記錄每一份努力，讓改變慢慢累積。"}
$("editHome").onclick=()=>{$("homeHeadingInput").value=$("homeHeading").textContent;$("homeDescriptionInput").value=$("homeDescription").textContent;$("homeEditor").classList.toggle("hidden")};$("saveHome").onclick=async()=>{const b=$("saveHome");b.disabled=true;try{await api("saveHome",{heading:$("homeHeadingInput").value,description:$("homeDescriptionInput").value});await refresh();$("homeEditor").classList.add("hidden");toast("首頁文字已同步")}catch(e){toast(e.message)}finally{b.disabled=false}};["galleryMode","galleryCategory","galleryMember","galleryMonth"].forEach(k=>$(k).onchange=renderGallery);
$("challengeForm").onsubmit=async e=>{e.preventDefault();const challenge={id:$("challengeId").value,name:$("challengeName").value,startDate:$("startDate").value,endDate:$("endDate").value,myStartWeight:$("myStartWeight").value,myGoalWeight:$("myGoalWeight").value,friendStartWeight:$("friendStartWeight").value,friendGoalWeight:$("friendGoalWeight").value};try{await api("saveChallenge",{challenge});toast("挑戰設定已同步");$("challengeForm").classList.add("hidden");await refresh()}catch(err){toast(err.message)}};
$("exportPdf").onclick=()=>{const month=$("reportMonth").value||today().slice(0,7),all=$("reportWho").value==="all",rs=state.records.filter(r=>r.date.startsWith(month)&&(all||r.name===state.user)).sort((a,b)=>a.date.localeCompare(b.date));const win=window.open("","_blank");if(!win){toast("請允許瀏覽器開啟彈出視窗");return}const rows=rs.map(r=>`<tr><td>${esc(r.date)}</td><td>${esc(display(r.name))}</td><td>${esc(r.weight||"")}</td><td>${esc(r.breakfast||"")}</td><td>${esc(r.lunch||"")}</td><td>${esc(r.dinner||"")}</td><td>${esc(r.exercise||"")} ${esc(r.exerciseMinutes||"")} 分</td><td>${esc(r.notes||"")}</td></tr>`).join("");win.document.write(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>${month} 飲控月報</title><style>body{font-family:Arial,"Noto Sans TC",sans-serif;color:#51483e;padding:28px}h1{font-size:22px}p{color:#897d70}table{width:100%;border-collapse:collapse;font-size:10px}th,td{border:1px solid #ddd2c5;padding:7px;text-align:left;vertical-align:top}th{background:#eee7dc}@media print{button{display:none}}</style><h1>our little journey ♡｜${month} 飲控月報</h1><p>一起記錄，一起進步。共 ${rs.length} 筆紀錄</p><table><thead><tr><th>日期</th><th>成員</th><th>體重 kg</th><th>早餐</th><th>午餐</th><th>晚餐</th><th>運動</th><th>備註</th></tr></thead><tbody>${rows}</tbody></table><p>Made with love ♡</p><script>window.onload=()=>window.print()<\/script></html>`);win.document.close()};
$("galleryMonth").value=today().slice(0,7);$("reportMonth").value=today().slice(0,7);
function display(n){return state.members.find(m=>m.name===n)?.displayName||n}
function renderProfile(){const m=currentMember(),a=$("userAvatar");$("userLabel").textContent=display(state.user);$("userStatus").textContent=m.status??"今天也一起加油";a.style.background=m.color||"#dce4d5";a.textContent=display(state.user).slice(0,1);if(m.avatar&&/^data:image\/jpeg;base64,/.test(m.avatar)){const img=document.createElement("img");img.src=m.avatar;img.alt="個人頭像";a.replaceChildren(img)}}
$("editProfile").onclick=()=>{const m=currentMember();$("profileForm").reset();$("profileAccount").textContent="登入帳號："+state.user+"（不變更）";$("profileName").value=display(state.user);$("profileStatus").value=m.status??"今天也一起加油";$("profileColor").value=m.color||"#dce4d5";$("profileError").textContent="";$("profileDialog").showModal()};
$("cancelProfile").onclick=()=>$("profileDialog").close();
async function avatarData(file){const url=URL.createObjectURL(file);try{const im=new Image();im.src=url;await im.decode();const c=document.createElement("canvas");const side=Math.min(im.width,im.height);for(const size of [96,72,48]){c.width=c.height=size;c.getContext("2d").drawImage(im,(im.width-side)/2,(im.height-side)/2,side,side,0,0,size,size);const d=c.toDataURL("image/jpeg",.65);if(d.length<=7000)return d}throw Error("頭像無法壓縮")}finally{URL.revokeObjectURL(url)}}
$("profileForm").onsubmit=async e=>{e.preventDefault();const b=$("saveProfile");b.disabled=true;$("profileError").textContent="";try{const f=$("profilePhoto").files[0];await api("saveProfile",{displayName:$("profileName").value,status:$("profileStatus").value,color:$("profileColor").value,oldPin:$("oldPin").value,newPin:$("newPin").value,removeAvatar:$("removeAvatar").checked,avatar:f?await avatarData(f):""});$("profileDialog").close();$("profileForm").reset();await refresh();toast("個人資料已儲存")}catch(e){$("profileError").textContent=e.message}finally{b.disabled=false}};
})();
