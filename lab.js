'use strict';
const view=document.querySelector('#view');
const notice=document.querySelector('#notice');
const dims=['目标相关性','瓶颈突破','长期复利性','杠杆价值','不可替代性','机会成本合理性'];
const defaults=[25,25,20,15,5,10];
const categories=['职业发展','个人成长','商业项目','时间管理','财富','亲密关系','身体健康','生活体验','其他'];
const statuses=['待执行','执行中','已完成','已回测','已搁置'];
const modeResultTitles={'快速判断':'快速建议','反方挑战':'从反面看这个选择','深度推演':'完整推演'};
const profileFields={stage:'当前人生阶段',short:'近期目标',long:'长期目标',values:'核心价值观',skills:'已具备的能力',bottleneck:'当前能力瓶颈',time:'可支配时间',limits:'资源与现实限制',health:'当前身体与精神状态',principles:'自定义决策原则'};
const reviewFields={action:'最终采取了什么行动？',result:'实际产生了什么结果？',effort:'实际投入与预期投入是否一致？',benefit:'实际收益与预期收益是否一致？',verified:'哪些判断被验证了？',disproved:'哪些假设被推翻了？',missed:'当初遗漏了什么？',again:'如果重新选择，会如何决策？'};
let rows=[],ready=false,busy=false,requestVersion=0,modelState={},guest=false;
const esc=(s='')=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const val=(form)=>Object.fromEntries(new FormData(form));
const route=()=>location.hash.slice(1).split('/');
const find=(kind,id)=>rows.find(r=>r.kind===kind&&r.id===id);
const records=(kind)=>rows.filter(r=>r.kind===kind);
const section=(title,description)=>'<div class="heading"><h2>'+title+'</h2><p class="muted">'+description+'</p></div>';
const button=(label,cls='')=>'<button class="'+cls+'" type="submit">'+label+'</button>';
const field=(name,label,value='',required=false)=>'<label class="field">'+label+'<textarea name="'+name+'" maxlength="1800" '+(required?'required':'')+'>'+esc(value)+'</textarea></label>';
const choose=(name,label,values,value='')=>'<label class="field">'+label+'<select name="'+name+'">'+values.map(v=>'<option '+(v===value?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
function inform(text='',error=false){notice.textContent=text;notice.hidden=!text;notice.dataset.error=String(error);}
async function api(path,method='GET',data){
 const resp=await fetch('/api/'+path,{method,headers:method==='GET'?{}:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
 if(!resp.ok){const detail=await resp.json().catch(()=>({}));throw Error(detail.error||'请求失败，请刷新或重试。');}
 return resp;
}
async function load(){
 guest=true;ready=true;rows=[];modelState={};document.body.dataset.guest='true';
 inform(localStorage.getItem('decision-lab:deepseek-key')?'':'首次推演时会让你填自己的 DeepSeek Key，只保存在本机浏览器。');
}
const inlineReport=text=>esc(text).replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
function reportText(node,text){
 const blocks=[];
 let list=null;
 for(const raw of text.split('\n')){
  const line=raw.trim();
  if(/^\s*SCORES:/.test(line))continue;
  const header=line.match(/^#{1,6}\s+(.+)$/);
  const item=line.match(/^([-*•]|\d+[.)])\s+(.+)$/);
  if(item){
   const tag=/^\d/.test(item[1])?'ol':'ul';
   if(!list||list.tag!==tag){
    list={tag,items:[]};
    blocks.push(list);
   }
   list.items.push(inlineReport(item[2]));
   continue;
  }
  list=null;
  if(header)blocks.push('<h4>'+inlineReport(header[1])+'</h4>');
  else if(line && !/^[-*_]{3,}$/.test(line))blocks.push('<p>'+inlineReport(line)+'</p>');
 }
 node.innerHTML=blocks.map(block=>typeof block==='string'?block:
  '<'+block.tag+'>'+block.items.map(item=>'<li>'+item+'</li>').join('')+'</'+block.tag+'>').join('');
}
function showRecommendation(node,report){
 const lines=String(report||'').split('\n');
 const heading=line=>line.trim().replace(/^#{1,6}\s+/, '').replace(/\*\*/g,'');
 const start=lines.findIndex(line=>/^(?:0?1[.、．\s]+)?核心决策结论[：:]?$/.test(heading(line)));
 node.hidden=true;
 node.replaceChildren();
 if(start<0)return;
 const end=lines.findIndex((line,i)=>i>start&&/^(?:0?2[.、．\s]+)?真实目标识别[：:]?$/.test(heading(line)));
 const source=lines.slice(start+1,end<0?undefined:end).join('\n').trim();
 if(!source)return;
 const labels={推荐决策:'',推荐理由:'为什么这样建议',现在的第一步:'可以从这里开始',何时重新判断:'什么时候再想一想'};
 const groups=[];
 for(const line of source.split('\n')){
  const match=line.replace(/\*\*/g,'').match(/^\s*(?:[-*]\s+)?(推荐决策|推荐理由|现在的第一步|何时重新判断)[：:]\s*(.*)$/);
  if(match)groups.push({label:match[1],text:match[2]});
  else if(groups.length)groups.at(-1).text+='\n'+line;
  else groups.push({label:'',text:line});
 }
 const title=document.createElement('h3');
 title.textContent='建议决策';
 const content=document.createElement('div');
 content.className='recommendation-content';
 const lead=/^\s*[“「]?(?:优先做|轻量尝试|暂缓|放弃|补充信息后再判断)[”」]?\s*[。！；，：:—–-]?\s*/;
 const bridge=/^\s*(?:当前)?(?:最值得选择的一条具体路径|最值得选择的具体路径|最值得尝试的路径)(?:是)?[：:]\s*/;
 groups.forEach(({label,text},i)=>{
  let body=text.trim();
  if(i===0){
   const clean=body.replace(lead,'').replace(bridge,'').trim();
   if(clean)body=clean;
  }
  if(!body)return;
  const block=document.createElement('div');
  block.className=i===0?'recommendation-lead':'recommendation-detail';
  const labelText=labels[label];
  if(labelText){
   const subtitle=document.createElement('h4');
   subtitle.textContent=labelText;
   block.append(subtitle);
  }
  const copy=document.createElement('div');
  reportText(copy,body);
  block.append(copy);
  content.append(block);
 });
 node.append(title,content);
 node.hidden=false;
}
async function stream(type,data,id,target){
 if(busy)throw Error('已有分析正在生成，请稍候。');
 let key=localStorage.getItem('decision-lab:deepseek-key')||'';
 if(!key){key=(prompt('填入你自己的 DeepSeek API Key（只保存在本机浏览器，不上传）')||'').trim();if(!key)throw Error('还没有填 DeepSeek Key，无法推演。');localStorage.setItem('decision-lab:deepseek-key',key);}
 busy=true;
 let content='';
 try{
  target.textContent='正在连接 AI…';
  const mode=data.mode||'深度推演';
  const fields=[['正在考虑做什么',data.topic],['初步判断',data.initial],['真正目标',data.goal],['预计投入',data.budget],['其他选择',data.alternatives],['最大顾虑',data.concern],['决策分类',data.category]].filter(([,v])=>v).map(([k,v])=>k+'：'+v).join('\n');
  const dimsText=dims.map((d,i)=>d+'（权重'+(data.weights?.[i]??defaults[i])+'，自评'+(data.scores?.[i]??'未评')+'）').join('；');
  const sys='你是人生决策实验室的决策分析师。用中文，结构清晰，不空话。报告必须依次包含标题：## 核心决策结论（内含 推荐决策：优先做/轻量尝试/暂缓/放弃/补充信息后再判断 之一，并给出具体路径；推荐理由：；现在的第一步：；何时重新判断：）、## 真实目标识别、## 方案比较、## 成本与风险、## 机会成本。';
  const user=mode==='快速判断'?'用快速判断模式：结论先行，简短。\n'+fields
    :mode==='反方挑战'?'用反方挑战模式：重点给出最有分量的反对意见、可能失败的方式、什么证据出现就该停。\n'+fields
    :'用深度推演模式：完整比较方案、成本和风险。六维：'+dimsText+'。最后单独一行输出 SCORES: 六个0-5的AI评分，逗号分隔，顺序与六维一致。\n'+fields;
  const resp=await fetch('https://api.deepseek.com/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},body:JSON.stringify({model:'deepseek-chat',stream:true,messages:[{role:'system',content:sys},{role:'user',content:user}]})});
  if(!resp.ok){const d=await resp.json().catch(()=>({}));if(resp.status===401)localStorage.removeItem('decision-lab:deepseek-key');throw Error(d.error?.message||'DeepSeek 请求失败（'+resp.status+'），请检查 Key 或余额。');}
  const reader=resp.body.getReader(),decoder=new TextDecoder();let buffer='';
  while(true){const{value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});
   const lines=buffer.split('\n');buffer=lines.pop();
   for(const line of lines){const t=line.trim();if(!t.startsWith('data:'))continue;const payload=t.slice(5).trim();if(payload==='[DONE]')continue;
    try{const item=JSON.parse(payload);const delta=item.choices?.[0]?.delta?.content||'';if(delta){content+=delta;reportText(target,content);}}catch{}}}
  if(!content)throw Error('连接已中断，请重试。');
  reportText(target,content);
  return {report:content,token:'local'};
 }catch(error){target.textContent='';throw error;}
 finally{busy=false;}
}

function bind(id,action){
 const form=document.getElementById(id);
 form.onsubmit=async e=>{
  e.preventDefault();
  const submit=e.submitter;
  if(submit)submit.disabled=true;
  inform('');
  const version=requestVersion;
  try{await action(form);}
  catch(error){if(version===requestVersion)inform(error.message,true);}
  finally{if(submit)submit.disabled=false;}
 };
}
function weights(data={}){
 return '<details><summary>自评与调整六维权重</summary><p class="hint">评估各维度的价值（0–5 分）。权重按相对比例归一化。</p><div class="scoreline"><strong>维度</strong><strong>自评</strong><strong>权重</strong></div>'+dims.map((d,i)=>'<div class="scoreline"><span>'+d+'</span><input type="number" aria-label="'+d+'自评" name="s'+i+'" min="0" max="5" step=".5" value="'+esc(data.scores?.[i]??'')+'"><input type="number" aria-label="'+d+'权重" name="w'+i+'" required min="0" max="100" value="'+esc(data.weights?.[i]??defaults[i])+'"></div>').join('')+'</details>';
}
function captureScores(data){
 data.scores=dims.map((_,i)=>data['s'+i]===''?null:Number(data['s'+i]));
 data.weights=dims.map((_,i)=>Number(data['w'+i]));
 if(!data.weights.some(Boolean))throw Error('至少一个维度权重必须大于 0。');
 dims.forEach((_,i)=>{delete data['s'+i];delete data['w'+i];});
 return data;
}
function scoreComparison(data){
 const scores=data.scores??[],ai=data.aiScores??[],w=data.weights??defaults;
 const overall=values=>values.length===6&&values.every(Number.isFinite)?(values.reduce((sum,v,i)=>sum+v*w[i],0)/w.reduce((a,b)=>a+b,0)).toFixed(2):'—';
 const bar=(value,cls)=>'<span class="'+cls+'">'+(Number.isFinite(value)?esc(value)+'/5<meter min="0" max="5" value="'+value+'"></meter>':'未评分')+'</span>';
 return '<h3>六维评分对照</h3><p class="hint">加权自评 '+overall(scores)+' · 加权 AI 评分 '+overall(ai)+'。综合分仅用于辅助判断。</p><div class="compare"><b>维度</b><b>自评</b><b>AI 评估</b></div>'+dims.map((d,i)=>'<div class="compare"><span>'+d+'</span>'+bar(scores[i],'self')+bar(ai[i],'ai')+'</div>').join('');
}
function lab(){
 view.innerHTML=section('决策实验台','把一个正在犹豫的选择放到实验台上。')+'<div class="lab-stage"><div class="panel"><form id="decision"><fieldset><legend>选择分析模式</legend><div class="modes">'+[['快速判断','一句建议、一个理由、下一步'],['深度推演','完整比较方案、成本和风险'],['反方挑战','听听最有分量的反对意见']].map(([m,d],i)=>'<label><input type="radio" name="mode" value="'+m+'" '+(i===0?'checked':'')+'>'+m+'<small>'+d+'</small></label>').join('')+'</div></fieldset>'+field('topic','我正在考虑做什么？ · 必填','',true)+'<details id="decision-context"><summary>补充决策背景 · 选填</summary><div class="formgrid">'+field('initial','我的初步判断是什么？为什么？')+field('goal','我真正想实现的目标是什么？')+field('budget','预计投入多少时间、金钱和精力？')+field('alternatives','是否存在其他选择？')+field('concern','我目前最大的顾虑是什么？')+choose('category','决策分类',categories,'个人成长')+'</div></details><div id="decision-weights" hidden>'+weights()+'</div><div class="actions">'+button('开始决策推演','primary')+'</div></form><section class="recommendation" id="live-recommendation" aria-live="polite" hidden></section><div class="report" id="live" aria-live="polite"></div></div></div>';
 const form=document.querySelector('#decision');
 form.onchange=event=>{
  if(event.target.name!=='mode')return;
  const mode=form.elements.mode.value;
  document.querySelector('#decision-weights').hidden=mode!=='深度推演';
  if(mode==='反方挑战')document.querySelector('#decision-context').open=true;
 };
 bind('decision',async form=>{
  const version=requestVersion;
  const data=captureScores(val(form));
  const recommendation=document.querySelector('#live-recommendation');
  recommendation.hidden=true;
  document.querySelector('#live').hidden=false;
  document.querySelector('#trial-save-actions')?.remove();
  const result=await stream('decision',data,null,document.querySelector('#live'));
  if(version!==requestVersion)return;
  showRecommendation(recommendation,result.report);
  const live=document.querySelector('#live');
  live.hidden=data.mode==='快速判断' && !recommendation.hidden;
  if(data.mode==='反方挑战')live.after(recommendation);
  else recommendation.after(live);
  if(result.token) {
   const entry={topic:data.topic,mode:data.mode,date:new Date().toLocaleDateString('sv-SE'),report:result.report};
   const actions=document.createElement('div');
   actions.id='trial-save-actions';
   actions.innerHTML='<div class="actions"><button type="button" class="primary">保存到本机</button><button type="button">下载报告</button><button type="button">返回实验台</button></div><p class="hint" role="status">温馨提示：本机报告仅存于当前浏览器，共用设备请谨慎保存。</p>';
   const [saveHere,download,back]=actions.querySelectorAll('button');
   const hint=actions.querySelector('.hint');
   if(!guest){saveHere.remove();hint.hidden=true;}
   saveHere.onclick=()=>{
    try{
     localStorage.setItem(localPrefix+Date.now()+':'+crypto.randomUUID(),JSON.stringify(entry));
     saveHere.disabled=true;
     saveHere.textContent='已保存到本机';
     hint.innerHTML='温馨提示：下次用同一浏览器打开「<a href="#archive"><u>决策记录</u></a>」即可回看。清除网站数据会删除报告。';
    }catch{hint.textContent='浏览器无法保存，请选择「下载报告」。';}
   };
   download.onclick=()=>downloadReport(entry);
   back.onclick=()=>{form.hidden=false;actions.remove();form.elements.topic.focus();};
   form.hidden=true;
   (data.mode==='反方挑战'||recommendation.hidden?recommendation:live).after(actions);
   (recommendation.hidden?live:recommendation).scrollIntoView({block:'start'});
   return;
  }
  await load();
  if(version===requestVersion)location.hash='archive/'+result.id;
 });
}
const localPrefix='decision-lab:guest:';
function downloadReport(entry){
 const a=document.createElement('a');
 const text=[entry.topic,entry.mode+' · '+entry.date,'',entry.report.replace(/^SCORES:.*$/gm,'')].join('\n');
 const url=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/plain;charset=utf-8'}));
 a.href=url;
 a.download='Decision-Lab-'+entry.date+'.txt';
 document.body.append(a);
 a.click();
 a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function guestArchive(){
 view.innerHTML='<div class="heading"><h2>决策记录</h2></div>'+
 '<div class="stack" id="local-list"></div><div class="actions"><button type="button" id="key-btn">设置 / 更换 DeepSeek Key</button></div>'+
 '<p class="hint storage-tip"><strong>温馨提示：</strong>本机报告只保存在当前浏览器。清除网站数据会删除这些报告，请提前下载想保留的那几份。</p>';
 view.querySelector('#key-btn').onclick=()=>{const k=(prompt('填入 DeepSeek API Key（只保存在本机；留空清除）')||'').trim();if(k)localStorage.setItem('decision-lab:deepseek-key',k);else localStorage.removeItem('decision-lab:deepseek-key');inform(k?'Key 已保存在本机。':'Key 已清除。');};
 const list=view.querySelector('#local-list');
 try{
  const keys=Object.keys(localStorage).filter(k=>k.startsWith(localPrefix)).sort().reverse();
  for(const key of keys){
   let entry;
   try{entry=JSON.parse(localStorage.getItem(key));}catch{continue;}
   if(!entry||typeof entry.report!=='string')continue;
   const card=document.createElement('details');
   card.className='panel';
   card.innerHTML='<summary>'+esc(entry.topic)+'</summary><p class="hint">'+esc(entry.mode)+' · '+esc(entry.date)+'</p><div class="report"></div><div class="actions"><button type="button">下载报告</button><button type="button">删除本机报告</button></div>';
   reportText(card.querySelector('.report'),entry.report);
   const [download,remove]=card.querySelectorAll('button');
   download.onclick=()=>downloadReport(entry);
   remove.onclick=()=>{
    if(!confirm('删除这份本机报告？'))return;
    try{localStorage.removeItem(key);guestArchive();}
    catch{inform('删除失败，请检查浏览器存储权限。',true);}
   };
   list.append(card);
  }
  if(!list.childElementCount)list.innerHTML='<p>还没有本机报告。推演后选择「保存到本机」，就能在这里回看。</p><a href="#lab" class="button primary">开始决策推演</a>';
 }catch{list.textContent='浏览器禁止读取本机记录。你仍可在推演后直接下载报告。';}
}
function archive(){
 view.innerHTML=section('决策记录','只有当前登录的账号能查看自己的档案和回测。')+'<div class="archive-tools"><a class="button" href="#my-data">我的数据</a></div><div class="panel"><div class="formgrid"><label class="field">搜索<input id="search" type="search" placeholder="主题、判断或分类"></label><label class="field">分类<select id="category"><option>全部分类</option>'+categories.map(c=>'<option>'+c+'</option>').join('')+'</select></label></div><label class="check"><input type="checkbox" id="favorites">仅显示收藏</label><div class="stack" id="records"></div></div>';
 function draw(){
  const query=document.querySelector('#search').value.trim().toLowerCase();
  const cat=document.querySelector('#category').value;
  const favorites=document.querySelector('#favorites').checked;
  const matching=records('decision').filter(({data:d})=>(cat==='全部分类'||d.category===cat)&&(!favorites||d.favorite)&&[d.topic,d.category,d.initial].join(' ').toLowerCase().includes(query));
  document.querySelector('#records').innerHTML=matching.map(({id,data:d})=>'<article class="record"><h3><a href="#archive/'+esc(id)+'">'+esc(d.topic)+'</a></h3><span class="tag">'+esc(d.category)+'</span><span class="tag">'+esc(d.status)+'</span><span class="hint">'+esc((d.created||'').slice(0,10))+(d.favorite?' · 已收藏':'')+'</span><div class="actions"><a class="button" href="#archive/'+esc(id)+'">查看与回测</a></div></article>').join('')||'<p class="muted">'+(ready?'暂无匹配的决策。':'正在读取档案…')+'</p>';
 }
 ['search','category','favorites'].forEach(id=>document.getElementById(id).oninput=draw);
 draw();
}
async function save(kind,id,data){await api('save','POST',{kind,id,data});await load();}
async function remove(kind,id){await api('remove','POST',{kind,id});await load();}
function detail(id){
 const row=find('decision',id);
 if(!row){archive();return;}
 const d=row.data;
 const showScores=Array.isArray(d.aiScores)||d.mode==='深度推演'||!d.mode;
 const resultTitle=modeResultTitles[d.mode]||'AI 决策报告';
 view.innerHTML=section(esc(d.topic),esc(d.category)+' · '+esc((d.created||'').slice(0,10)))+'<div class="layout"><article class="panel"><section class="recommendation" id="archived-recommendation" hidden></section>'+(showScores?scoreComparison(d)+'<hr class="divider">':'')+'<div id="archive-full-report"><h3>'+resultTitle+'</h3><div class="report" id="original"></div></div></article><div class="stack"><aside class="panel"><h3>更新档案</h3><p class="hint">初步判断 · '+esc(d.initial||'未填写')+'</p><form id="edit">'+field('topic','主题',d.topic,true)+choose('category','分类',categories,d.category)+choose('status','状态',statuses,d.status)+field('choice','最终选择',d.choice)+field('expected','预期结果',d.expected)+weights(d)+'<label class="check"><input type="checkbox" name="favorite" '+(d.favorite?'checked':'')+'>收藏</label>'+button('保存更新','primary')+' <button class="danger" type="button" id="delete">删除决策</button></form></aside><aside class="panel"><h3>决策回测</h3><form id="review">'+Object.entries(reviewFields).map(([k,l])=>field(k,l,d.review?.[k],k==='result')).join('')+'<div class="actions">'+button('开始 AI 回测','primary')+'<button type="button" id="save-review">保存执行记录</button></div></form><div class="report" id="review-report"></div></aside></div></div>';
 showRecommendation(document.querySelector('#archived-recommendation'),d.report);
 reportText(document.querySelector('#original'),d.report||'');
 const suggestion=document.querySelector('#archived-recommendation');
 const fullReport=document.querySelector('#archive-full-report');
 fullReport.hidden=d.mode==='快速判断'&&!suggestion.hidden&&!d.aiScores;
 if(d.mode==='反方挑战')fullReport.after(suggestion);
 reportText(document.querySelector('#review-report'),d.reviewReport||'');
 bind('edit',async form=>{
  const updates=captureScores(val(form));updates.favorite=!!updates.favorite;
  await save('decision',id,updates);render();inform('档案已更新。');
 });
 bind('review',async form=>{
  await stream('review',val(form),id,document.querySelector('#review-report'));
  await load();inform('回测已保存。');
 });
 document.querySelector('#save-review').onclick=async()=>{try{await save('decision',id,{review:val(document.querySelector('#review'))});inform('执行记录已保存。');}catch(e){inform(e.message,true);}};
 document.querySelector('#delete').onclick=async()=>{if(!confirm('永久删除这条决策及其回测？'))return;try{await remove('decision',id);location.hash='archive';}catch(e){inform(e.message,true);}};
}
function portrait(){
 const count=records('decision').filter(r=>r.data.reviewReport).length;
 view.innerHTML=section('判断习惯','把几次真实选择放在一起，看看自己是怎么做判断的。')+'<div class="layout"><div class="panel"><h3>'+ (count<3?'等经历多一点，再一起回看':'回看你的判断习惯') +'</h3><p class="muted">每次回测，你会回看当时为什么这样选、后来发生了什么。积累几次之后，画像会把这些经历连起来，让你看见哪些做法值得保留，哪些地方下次可以多问一句。</p><hr class="divider"><p class="hint">已完成 '+count+' 次 AI 回测。'+(count<3?'完成 3 次后，可以生成第一版画像。':'可以结合已有记录生成一版画像。')+'</p>'+(count>=3?'<form id="portrait-form">'+button('看看我的判断习惯','primary')+'</form>':'<a class="button" href="#archive">去看看决策档案</a>')+'<div class="report" id="portrait-report"></div></div><aside class="aside"><h3>画像里会看到什么？</h3><p>比如，你常能先想到谁会受影响，却容易低估自己要花多少精力。画像会引用相关经历，也会说明哪些观察还需要更多例子。</p></aside></div>';
 if(count>=3)bind('portrait-form',()=>stream('portrait',{},null,document.querySelector('#portrait-report')));
}
function myData(){
 const d=find('profile','profile')?.data||{};
 const modelPanel=modelState.canConfigureAI?'<details class="panel"><summary>连接自己的 DeepSeek</summary><p class="hint">'+(modelState.hasPersonalKey?'已保存密钥。可重新验证并替换。':'粘贴 DeepSeek API Key。服务器会验证并加密保存。')+'</p><form id="model-form" autocomplete="off"><label class="field">DeepSeek API Key<input type="password" name="key" autocomplete="off" maxlength="203" spellcheck="false" required></label>'+button('验证并保存密钥','primary')+'</form>'+(modelState.hasPersonalKey?'<div class="actions"><button id="remove-key" class="danger" type="button">移除密钥</button></div>':'')+'</details>':'';
 view.innerHTML=section('我的数据','管理保存在当前账号下的信息。')+'<div class="lab-stage stack"><section class="panel"><h3>档案与隐私</h3><p class="hint">登录同一账号，就能在其他设备查看自己的决策和回测。开始分析时，输入内容及你允许使用的个人背景会发送给 DeepSeek。回测和画像会一并发送所需的历史记录。</p><div class="actions"><a class="button" href="#archive">返回档案</a><button id="export">导出我的数据</button><button class="danger" id="purge">永久删除我的数据</button><a class="button" target="_top" href="/signout-with-chatgpt?return_to=%2F">退出登录</a></div></section><details class="panel"><summary>补充个人背景 · 选填</summary><form id="profile-form"><label class="check"><input type="checkbox" name="enabled" '+(d.enabled?'checked':'')+'>允许将个人背景用于 DeepSeek 分析</label><div class="formgrid">'+Object.entries(profileFields).map(([k,l])=>field(k,l,d[k])).join('')+'</div>'+button('保存个人背景','primary')+' <button id="delete-profile" type="button">删除背景</button></form></details>'+modelPanel+'</div>';
 if(modelState.canConfigureAI)bind('model-form',async form=>{
  const key=form.elements.key.value.trim();
  form.reset();
  await api('model','POST',{key});await load();render();inform('DeepSeek 已接受密钥，现可开始决策推演。');
 });
 if(modelState.hasPersonalKey)document.querySelector('#remove-key').onclick=async()=>{if(!confirm('移除保存的 DeepSeek 密钥？'))return;try{await api('model','DELETE');await load();render();inform('已移除 DeepSeek 密钥。');}catch(e){inform(e.message,true);}};
 bind('profile-form',async form=>{const d=val(form);d.enabled=!!d.enabled;await save('profile','profile',d);inform('个人背景已保存。');});
 document.querySelector('#delete-profile').onclick=async()=>{if(!confirm('永久删除个人背景？'))return;try{await remove('profile','profile');render();inform('个人背景已删除。');}catch(e){inform(e.message,true);}};
 document.querySelector('#export').onclick=async()=>{
  try{
   await load();
   const url=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}));
   const a=document.createElement('a');a.href=url;a.download='decision-lab.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(e){inform(e.message,true);}
 };
 document.querySelector('#purge').onclick=async()=>{if(!confirm('永久删除当前账号的站内数据，包括档案、回测、个人背景和已保存的密钥？'))return;try{await api('data','DELETE');await load();render();inform('站内个人数据已删除。');}catch(e){inform(e.message,true);}};
}
async function claimTrial(){
 const token=sessionStorage.getItem('decision-lab-trial');
 view.innerHTML=section('保存试用报告','将报告放入你的私有档案。');
 if(!token){inform('此标签页没有待保存的试用报告。',true);return;}
 try{
  const result=await (await api('claim-trial','POST',{token})).json();
  sessionStorage.removeItem('decision-lab-trial');
  await load();
  location.hash='archive/'+result.id;
 }catch(e){inform(e.message,true);}
}
function render(){
 requestVersion++;
 const [page,id]=route();
 const tab=page==='profile'?'my-data':['lab','archive','portrait','my-data','save-trial'].includes(page)?page:'home';
 document.body.dataset.page=tab;
 document.querySelector('#hero').hidden=tab!=='home';
 document.querySelector('.workspace').hidden=tab==='home';
 document.querySelectorAll('nav a').forEach(a=>a.getAttribute('href')==='#'+tab?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 if(tab==='home'){view.replaceChildren();return;}
 if(!ready && tab!=='lab'){view.textContent='正在读取账户…';return;}
 if(guest && tab==='archive'){guestArchive();return;}
 if(guest && tab!=='lab'){
  view.innerHTML=section('微信版说明','云端同步、AI 回测和判断习惯画像在原站登录后使用；微信版可在决策台推演，并把报告保存在本机。')+'<a class="button primary" href="#lab">去决策台</a> <a class="button" href="#archive">看本机记录</a>';
  return;
 }
 if(tab==='save-trial'){void claimTrial();return;}
 if(tab==='archive')id?detail(id):archive();
 else if(tab==='portrait')portrait();
 else if(tab==='my-data')myData();
 else lab();
}
window.addEventListener('hashchange',()=>{render();window.scrollTo({top:0});});
render();
load().then(()=>{if(route()[0]&&route()[0]!=='lab')render();}).catch(e=>inform(e.message,true));
