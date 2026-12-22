(()=>{
'use strict';
const PURPOSES=[
 {id:'dryer',label:'ドライヤー中',seconds:600,start:2,end:26},
 {id:'lunch',label:'昼食',seconds:900,start:10,end:16},
 {id:'night',label:'夜の自由時間',seconds:2100,start:16,end:26}
];
const STORAGE='time.focus.v1';
const app=document.getElementById('app'), notice=document.getElementById('notice');
const defaults=()=>({todo:'',key:'',channels:{dryer:[],lunch:[],night:[]},days:{},resume:{}});
let state,storageOK=true;
try{state=Object.assign(defaults(),JSON.parse(localStorage.getItem(STORAGE)||'{}'))}catch{state=defaults();storageOK=false}
function save(){
 try{localStorage.setItem(STORAGE,JSON.stringify(state));return true}
 catch{storageOK=false;return false}
}
function dayKey(now=new Date()){
 const d=new Date(now);if(d.getHours()<2)d.setDate(d.getDate()-1);
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function dayStart(key){const [y,m,d]=key.split('-').map(Number);return new Date(y,m-1,d,0,0,0,0)}
function bounds(p,key){let a=dayStart(key),b=dayStart(key);a.setHours(p.start);b.setHours(p.end);return [a.getTime(),b.getTime()]}
function inWindow(p,now=Date.now(),key=dayKey(new Date(now))){const [a,b]=bounds(p,key);return now>=a&&now<b}
function record(p,key=dayKey()){state.days[key]??={};return state.days[key][p.id]??={used:0,done:false,notified:[]}}
function remaining(p,key=dayKey()){const r=record(p,key);return r.done?0:Math.max(0,p.seconds-r.used)}
function timeLabel(s){s=Math.max(0,Math.ceil(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function el(tag,attrs={},children=[]){
 const x=document.createElement(tag);
 for(const [k,v] of Object.entries(attrs)){if(k==='class')x.className=v;else if(k==='text')x.textContent=v;else if(k.startsWith('on'))x.addEventListener(k.slice(2),v);else if(k==='disabled')x.disabled=v;else x.setAttribute(k,v)}
 for(const c of children)x.append(c);return x;
}
const txt=(content,cls='')=>el('p',{text:content,class:cls});
const btn=(label,fn,cls='',disabled=false)=>el('button',{type:'button',class:cls,text:label,onclick:fn,disabled});
const div=(cls,...children)=>el('div',{class:cls},children);
const title=t=>el('h1',{text:t});
let screen='home', active=null, player=null, current=null, playing=false,lastTick=null,lastPosition=0, apiPromise=null, token=0, toastTimer=null, browserVideoCache=new Map();
function toast(message){notice.textContent=message;notice.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{notice.hidden=true},3500);try{navigator.vibrate?.(100)}catch{}}
function clear(){app.replaceChildren();window.scrollTo(0,0)}
function renderHeader(label,back,right){return div('top',btn('←',back,'icon-button'),txt(label),right||div('icon-button'))}
function home(){
 token++;leavePlayer();active=null;screen='home';clear();
 const now=Date.now(), key=dayKey(), list=div('purposes');
 for(const p of PURPOSES){
  const left=remaining(p,key);if(left<=0)continue;
  const available=inWindow(p,now,key);
  const b=el('button',{class:'purpose',disabled:!available,onclick:()=>openPurpose(p)},[el('span',{text:p.label}),el('small',{text:available?timeLabel(left):(p.id==='lunch'?'10:00–16:00':'16:00–翌02:00')})]);
  list.append(b);
 }
 if(!list.children.length)list.append(txt('今日の視聴は終了しました。','subtle'));
 const todo=el('div',{class:'todo'+(state.todo?'':' empty'),text:state.todo||'暇なときにやることを追加'});
 const edit=btn('⋯',settings,'icon-button');edit.setAttribute('aria-label','設定');
 const taskButton=el('button',{class:'todo-touch',onclick:editTodo,'aria-label':'暇なときにやることを編集'},[todo]);
 taskButton.style.textAlign='left';
 app.append(div('home',div('top',txt('','subtle'),edit),taskButton,list));
 if(!storageOK)app.append(txt('端末の保存機能を利用できません。視聴制限を正しく記録できないため再生できません。','error'));
}
function editTodo(){
 screen='todo';clear();
 const input=el('textarea',{class:'field',rows:'8',placeholder:'1行に1つずつ'});input.value=state.todo;
 app.append(renderHeader('暇なときにやること',home,btn('保存',()=>{state.todo=input.value.trim();if(save())home();else toast('保存できませんでした。')})),input);
}
function settings(){
 token++;leavePlayer();active=null;screen='settings';clear();
 const keyInput=el('input',{class:'field',type:'password',placeholder:'YouTube Data API キー',autocomplete:'off',autocapitalize:'none',spellcheck:'false'});keyInput.value=state.key;
 app.append(renderHeader('設定',home),div('section',el('h2',{text:'暇なときにやること'}),btn('編集する',editTodo,'action')),div('section',el('h2',{text:'YouTube Data API キー'}),txt('初回のみ。キーはこの端末内に保存されます。','meta'),keyInput,btn('キーを保存',()=>{state.key=keyInput.value.trim();browserVideoCache.clear();if(save())toast('保存しました');else toast('保存できませんでした')},'action')));
 for(const p of PURPOSES){
  const section=div('section',el('h2',{text:p.label}),txt(p.id==='dryer'?'毎日 10分':p.id==='lunch'?'10:00–16:00 / 15分':'16:00–翌02:00 / 35分','meta'));
  for(const c of state.channels[p.id]||[]){
   section.append(div('line rule',txt(c.name||c.id),btn('削除',()=>{state.channels[p.id]=state.channels[p.id].filter(x=>x.id!==c.id);browserVideoCache.clear();save();settings()},'subtle')));
  }
  const input=el('input',{class:'field',type:'text',placeholder:'チャンネルのURL または @ハンドル',autocapitalize:'none',spellcheck:'false'});
  const error=txt('','error');
  const add=btn('追加',async()=>{
   error.textContent='';if(!input.value.trim())return;
   add.disabled=true;
   try{
    const c=await resolveChannel(input.value);
    if(!state.channels[p.id].some(x=>x.id===c.id))state.channels[p.id].push(c);
    browserVideoCache.clear();
    if(!save())throw Error('保存できませんでした');
    if(screen==='settings')settings();
   }catch(e){error.textContent=e.message}finally{add.disabled=false}
  },'action');
  section.append(input,add,error);app.append(section);
 }
 app.append(div('section',txt('午前2時に利用枠をリセットします。視聴時間・続き・設定は端末内に保存します。','meta'),el('a',{href:'https://www.youtube.com/t/terms',target:'_blank',rel:'noopener',class:'links',text:'YouTube 利用規約'}),el('a',{href:'https://policies.google.com/privacy',target:'_blank',rel:'noopener',class:'links',text:'Google プライバシーポリシー'}),btn('保存データを削除',()=>{if(confirm('設定、視聴時間、再生位置をすべて削除しますか？')){state=defaults();browserVideoCache.clear();save();home()}},'subtle')));
}
async function api(resource,params){
 if(!state.key)throw Error('設定で YouTube Data API キーを保存してください。');
 const url=new URL('https://www.googleapis.com/youtube/v3/'+resource);
 for(const[k,v]of Object.entries({...params,key:state.key}))url.searchParams.set(k,v);
 const r=await fetch(url,{cache:'no-store'});const j=await r.json();
 if(!r.ok){const reason=j.error?.errors?.[0]?.reason;throw Error(reason==='quotaExceeded'?'今日のAPI利用上限に達しました。明日お試しください。':'YouTubeとの通信に失敗しました。APIキー・利用制限を確認してください。'+(reason?' ('+reason+')':''))}
 return j;
}
function parseChannel(input){
 let s=input.trim();if(/^UC[A-Za-z0-9_-]{22}$/.test(s))return {id:s};
 if(s.startsWith('@'))return {forHandle:s};
 if(!/^https?:\/\//i.test(s))s='https://'+s;
 let url;try{url=new URL(s)}catch{throw Error('チャンネルURLまたは @ハンドルを入力してください。')}
 if(!['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname))throw Error('YouTubeのチャンネルURLを入力してください。');
 const parts=url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
 if(parts[0]?.startsWith('@'))return {forHandle:parts[0]};
 if(parts[0]==='channel'&&/^UC[A-Za-z0-9_-]{22}$/.test(parts[1]||''))return {id:parts[1]};
 if(parts[0]==='user'&&parts[1])return {forUsername:parts[1]};
 throw Error('チャンネルの @ハンドル付きURLを入力してください。');
}
async function resolveChannel(input){
 const data=await api('channels',{part:'snippet,contentDetails',...parseChannel(input)});
 const c=data.items?.[0];if(!c)throw Error('チャンネルが見つかりません。');
 return {id:c.id,name:c.snippet.title,uploads:c.contentDetails.relatedPlaylists.uploads};
}
async function verifyVideos(ids,p){
 const channels=new Set(state.channels[p.id].map(x=>x.id));let result=[];
 const unique=[...new Set(ids)].filter(id=>/^[a-zA-Z0-9_-]{11}$/.test(id));
 for(let i=0;i<unique.length;i+=50){
  const j=await api('videos',{part:'snippet,status,contentDetails',id:unique.slice(i,i+50).join(',')});
  result.push(...(j.items||[]).filter(x=>channels.has(x.snippet.channelId)&&x.status.embeddable&&x.status.privacyStatus==='public').map(x=>({id:x.id,title:x.snippet.title,channel:x.snippet.channelTitle,channelId:x.snippet.channelId,published:x.snippet.publishedAt})));
 }
 return result;
}
async function getPage(p,old=null){
 const cfg=state.channels[p.id], allResults=await Promise.allSettled(cfg.map(async c=>{
  if(old&&!old.pages[c.id])return {channel:c.id,items:[],next:null};
  const args={part:'contentDetails',playlistId:c.uploads,maxResults:'25'};
  if(old)args.pageToken=old.pages[c.id];
  const j=await api('playlistItems',args);return {channel:c.id,items:(j.items||[]).map(x=>x.contentDetails.videoId),next:j.nextPageToken||null};
 }));
 const successful=allResults.filter(x=>x.status==='fulfilled').map(x=>x.value), errors=allResults.filter(x=>x.status==='rejected');
 if(!successful.length&&errors.length)throw errors[0].reason;
 const ids=successful.flatMap(x=>x.items);
 if(!old){const channels=new Set(cfg.map(c=>c.id));ids.push(...Object.entries(state.resume).filter(([,r])=>r.position>0&&channels.has(r.channelId)).sort((a,b)=>b[1].updated-a[1].updated).slice(0,40).map(([id])=>id))}
 const fresh=await verifyVideos(ids,p), merged=new Map((old?.videos||[]).map(x=>[x.id,x]));fresh.forEach(x=>merged.set(x.id,x));
 return {videos:[...merged.values()],pages:Object.fromEntries(successful.map(x=>[x.channel,x.next])),error:errors.length?'一部のチャンネルを取得できませんでした。':'',at:Date.now()};
}
function allowed(p,key){return storageOK&&key===dayKey()&&inWindow(p,Date.now(),key)&&remaining(p,key)>0}
async function openPurpose(p,force=false){
 leavePlayer();const key=dayKey();
 if(!allowed(p,key)){home();return}
 active={p,key};screen='list';
 const request=++token;
 drawList(p,null,'読み込み中…');
 if(!state.channels[p.id]?.length||!state.key){drawList(p,null,!state.key?'設定でAPIキーを登録してください。':'設定で視聴するチャンネルを登録してください。',true);return}
 try{
  const cache=browserVideoCache.get(p.id);
  const data=!force&&cache&&Date.now()-cache.at<5*60*1000?cache:await getPage(p);
  if(request!==token)return;
  browserVideoCache.set(p.id,data);drawList(p,data);
 }catch(e){if(request===token)drawList(p,null,e.message,true)}
}
function drawList(p,data,message='',error=false){
 screen='list';clear();
 app.append(renderHeader(p.label,home,btn('更新',()=>openPurpose(p,true),'subtle')),div('line',el('span',{class:'clock',id:'clock',text:timeLabel(remaining(p,active.key))}),btn('今日は終了',finishToday,'subtle')));
 if(message){app.append(txt(message,error?'error':'meta'));if(error)app.append(btn('設定を開く',settings,'action'));return}
 const videos=data.videos, resume=videos.filter(v=>state.resume[v.id]?.position>0).sort((a,b)=>state.resume[b.id].updated-state.resume[a.id].updated);
 const rest=videos.filter(v=>!resume.some(r=>r.id===v.id)).sort((a,b)=>b.published.localeCompare(a.published));
 function section(label,items){if(!items.length)return;const list=div('list');for(const v of items){
  const r=state.resume[v.id];list.append(el('button',{class:'video',onclick:()=>watch(v)},[el('span',{text:v.title}),el('span',{class:'meta',text:v.channel+(r?.position>0?' · '+timeLabel(r.position)+' から':'')})]));
 }app.append(el('h2',{text:label}),list)}
 section('続きから',resume);section('新着順',rest);
 if(!videos.length)app.append(txt('再生可能な動画がありません。','meta'));
 if(data.error)app.append(txt(data.error,'error'));
 if(Object.values(data.pages).some(Boolean)){
  const more=btn('さらに表示',async()=>{more.disabled=true;const t=token;try{const next=await getPage(p,data);if(t!==token)return;browserVideoCache.set(p.id,next);drawList(p,next)}catch(e){if(t===token)toast(e.message)}finally{more.disabled=false}},'action');app.append(more);
 }
 app.append(txt('YouTube','meta'));
}
function finishToday(){
 if(!active)return;
 if(!confirm('この項目を今日の分は終了しますか？'))return;
 account();if(!active)return;record(active.p,active.key).done=true;save();home();
}
function ytReady(){
 if(window.YT?.Player)return Promise.resolve();if(apiPromise)return apiPromise;
 apiPromise=new Promise((resolve,reject)=>{
  let timer=setTimeout(()=>{apiPromise=null;reject(Error('プレーヤーの読み込みに失敗しました。'))},15000);
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve()};
  const s=el('script',{src:'https://www.youtube.com/iframe_api'});
  s.onerror=()=>{clearTimeout(timer);apiPromise=null;reject(Error('プレーヤーを読み込めません。'))};
  document.head.append(s);
 });
 return apiPromise;
}
function saveResume(){
 if(!current||!player)return;
 try{
  const id=player.getVideoData()?.video_id;
  if(id&&id!==current.id)return;
  const pos=player.getCurrentTime();
  if(Number.isFinite(pos)&&pos>=0&&(pos>0||player.getPlayerState?.()===1||player.getPlayerState?.()===2))lastPosition=pos;
  const duration=player.getDuration();
  if(duration>0&&lastPosition>=duration-1){delete state.resume[current.id];return}
  if(lastPosition>0)state.resume[current.id]={position:lastPosition,channelId:current.channelId,updated:Date.now()};else delete state.resume[current.id];
 }catch{}
}
function account(){
 if(!active||!playing||lastTick===null)return;
 const t=Date.now(), end=bounds(active.p,active.key)[1];
 let delta=Math.max(0,(Math.min(t,end)-lastTick)/1000);lastTick=t;
 const r=record(active.p,active.key),before=remaining(active.p,active.key);
 r.used=Math.min(active.p.seconds,r.used+delta);
 const after=remaining(active.p,active.key);
 for(const n of [600,300]){if(before>=n&&after<=n&&after>0&&!r.notified.includes(n)){r.notified.push(n);toast('残り '+n/60+' 分')}}
 saveResume();save();
}
function leavePlayer(){
 account();saveResume();save();
 const old=player;player=null;current=null;playing=false;lastTick=null;lastPosition=0;
 try{old?.destroy()}catch{}
}
function endIfNeeded(){
 if(!active)return false;
 if(!allowed(active.p,active.key)){const exhausted=remaining(active.p,active.key)<=0;if(exhausted){record(active.p,active.key).done=true;save()}home();toast(exhausted?'今日の視聴時間は終了しました。':'視聴できる時間外になりました。');return true}
 const clock=document.getElementById('clock');if(clock)clock.textContent=timeLabel(remaining(active.p,active.key));
 return false;
}
function backToList(){if(!active)return home();const p=active.p;leavePlayer();openPurpose(p)}
async function watch(v){
 if(!active||!allowed(active.p,active.key))return home();
 leavePlayer();screen='watch';current=v;lastPosition=state.resume[v.id]?.position||0;
 const request=++token;clear();
 const mount=div('player-wrap',el('div',{id:'player'}));
 app.append(renderHeader(active.p.label,backToList,btn('今日は終了',finishToday,'subtle')),div('line',el('span',{class:'clock',id:'clock',text:timeLabel(remaining(active.p,active.key))}),txt('残り時間','meta')),mount,title(v.title),txt(v.channel,'meta'),btn('動画一覧に戻る',backToList,'action'));
 try{
  await ytReady();if(token!==request||!active||endIfNeeded())return;
  player=new YT.Player('player',{width:'100%',height:'100%',videoId:v.id,playerVars:{playsinline:1,rel:0,autoplay:0,start:Math.floor(lastPosition),origin:location.origin},events:{
   onReady:e=>{if(token!==request)return;if(endIfNeeded())return;const iframe=e.target.getIframe();iframe.setAttribute('title','YouTube 動画プレーヤー');},
   onStateChange:e=>{
    if(token!==request||player!==e.target)return;
    const id=e.target.getVideoData()?.video_id;
    if(id&&id!==v.id){backToList();toast('動画一覧から選択してください。');return}
    account();playing=false;lastTick=null;
    if(endIfNeeded())return;
    if(e.data===YT.PlayerState.ENDED){delete state.resume[v.id];lastPosition=0;save();current=null;backToList();return}
    if(e.data===YT.PlayerState.PLAYING){
     if(document.hidden){e.target.pauseVideo();return}
     playing=true;lastTick=Date.now();
    }else{saveResume();save()}
   },
   onError:e=>{
    if(token!==request)return;account();playing=false;lastTick=null;
    app.append(txt('この動画は再生できません。動画一覧に戻って別の動画を選んでください。（'+e.data+'）','error'));
   }
  }});
 }catch(e){if(token===request)app.append(txt(e.message,'error'))}
}
setInterval(()=>{
 if(!active){if(screen==='home'&&homeMinute!==Math.floor(Date.now()/60000)){homeMinute=Math.floor(Date.now()/60000);home()}return}
 if(playing&&player){try{const id=player.getVideoData()?.video_id;if(id&&id!==current?.id){backToList();return}}catch{}}
 account();endIfNeeded();
},250);
let homeMinute=Math.floor(Date.now()/60000);
function onHide(){
 if(!active||screen!=='watch')return;
 account();saveResume();save();playing=false;lastTick=null;
 try{player?.pauseVideo()}catch{}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)onHide();else if(active)endIfNeeded();else if(screen==='home')home()});
window.addEventListener('pagehide',onHide);
window.addEventListener('pageshow',()=>{if(active)endIfNeeded();else if(screen==='home')home()});

if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
home();

})();
