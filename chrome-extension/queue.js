/* Persistent, one-target-at-a-time inspection. No page API or captcha bypass. */
var queueLock=Promise.resolve();
function queueJob(fn){var p=queueLock.then(fn);queueLock=p.catch(function(){});return p;}
async function queueLoad(){return (await get('tbmon_v2_queue')).tbmon_v2_queue||{status:'idle',targets:[],index:0};}
async function queueSave(q){await set({tbmon_v2_queue:q});}
function queueAlarm(delay){chrome.alarms.create('tbmon_queue',{when:Date.now()+Math.max(30000,delay||30000)});}
function tabCall(method,...args){return new Promise((resolve,reject)=>chrome.tabs[method](...args,r=>{var e=chrome.runtime.lastError;e?reject(new Error(e.message)):resolve(r);}));}
function queueSafeURL(value){try{var u=new URL(value);return /^https?:$/.test(u.protocol)&&/(^|\.)jd\.com$/.test(u.hostname)&&!u.username&&!u.password;}catch(e){return false;}}
async function queueStep(){
 var q=await queueLoad();if(q.status!=='running')return;
 if(scanLease&&scanLease.until>Date.now()){q.status='paused';q.reason='全店采集正在运行';await queueSave(q);return;}
 if(q.index>=q.targets.length){q.status='complete';q.finishedAt=Date.now();await queueSave(q);if(q.tabId)try{await tabCall('remove',q.tabId);}catch(e){};await queueNotice(q,'巡检已结束',q.targets.length+' 个目标；请在采集记录查看各目标结果');return;}
 var target=q.targets[q.index];
 try{
  if(!q.phase||q.phase==='open'){
   if(!queueSafeURL(target.url))throw new Error('目标链接无效');
   var tab=q.tabId?await tabCall('update',q.tabId,{url:target.url}):await tabCall('create',{url:target.url,active:false});
   q.tabId=tab.id;q.phase='capture';q.openedAt=Date.now();await queueSave(q);queueAlarm();return;
  }
  var tab=await tabCall('get',q.tabId);
  if(tab.status!=='complete'&&Date.now()-q.openedAt<90000){queueAlarm();return;}
  var r=await tabCall('sendMessage',q.tabId,{type:'queueCapture',target:target});
  if(!r||!r.ok){q.status='paused';q.reason=r&&r.error||'页面未返回采集结果';q.results.push({id:target.id,status:'failed',reason:q.reason,t:Date.now()});await queueSave(q);await queueRecordFailure(target,q.reason);await queueNotice(q,'巡检已暂停',q.reason);return;}
  q.results.push({id:target.id,status:r.status||'success',count:r.count||0,t:Date.now()});q.index++;q.phase='open';await queueSave(q);queueAlarm();
 }catch(e){q.status='paused';q.reason=e.message;q.results.push({id:target.id,status:'failed',reason:e.message,t:Date.now()});await queueSave(q);await queueRecordFailure(target,q.reason);await queueNotice(q,'巡检已暂停',q.reason);}
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='tbmon_queue')queueJob(queueStep);});
chrome.runtime.onStartup.addListener(()=>queueJob(async()=>{var q=await queueLoad();if(q.status==='running')queueAlarm();}));
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(!sender.tab||msg.type!=='tbmon:queue')return;
 queueJob(async()=>{
  var q=await queueLoad();
  if(msg.action==='start'){
   if(q.status==='running'||q.status==='paused')throw new Error('已有巡检任务，请继续或结束后再新建');
   if(scanLease&&scanLease.until>Date.now())throw new Error('请先暂停全店采集');
   q=await queueStart(q);
  }else if(msg.action==='daily'){if(!msg.daily||!/^([01]\d|2[0-3]):[0-5]\d$/.test(msg.daily.time))throw new Error('定时时间无效');q.daily=Object.assign({},q.daily,{enabled:!!msg.daily.enabled,time:msg.daily.time});await queueSave(q);await queueScheduleDaily(q);}
  else if(msg.action==='focus'){if(!q.tabId)throw new Error('当前没有巡检标签页');await tabCall('update',q.tabId,{active:true});}
  else if(msg.action==='pause'){if(q.status!=='running')throw new Error('没有正在运行的巡检');q.status='paused';q.reason='手动暂停';await queueSave(q);}
  else if(msg.action==='resume'){if(scanLease&&scanLease.until>Date.now())throw new Error('请先暂停全店采集');if(q.status!=='paused')throw new Error('任务未暂停');q.status='running';q.reason='';await queueSave(q);queueAlarm();}
  else if(msg.action==='stop'){q.status='stopped';q.finishedAt=Date.now();await queueSave(q);if(q.tabId)try{await tabCall('remove',q.tabId);}catch(e){};}
  return {ok:true,queue:q};
 }).then(reply,e=>reply({ok:false,error:e.message}));return true;
});
chrome.tabs.onRemoved.addListener(id=>queueJob(async()=>{var q=await queueLoad();if(q.tabId===id&&['running','paused'].includes(q.status)){q.status='paused';q.phase='open';q.tabId=null;q.reason='巡检标签页已关闭';await queueSave(q);}}));

async function queueStart(q){
 var db=parse((await get('tbmon_v1_data')).tbmon_v1_data,{});
 var targets=Object.values(db.stores||{}).map(e=>({id:e.id,kind:'store',name:e.name,url:e.url})).concat(Object.values(db.items||{}).map(e=>({id:e.id,kind:'item',name:e.title,url:e.url}))).filter(e=>queueSafeURL(e.url));
 if(!targets.length)throw new Error('没有可巡检的目标链接');
 var history=q.history||[];if(q.startedAt)history=history.concat([{startedAt:q.startedAt,status:q.status,index:q.index,total:(q.targets||[]).length,results:q.results}]).slice(-10);
 q={history:history,daily:q.daily,status:'running',targets,index:0,results:[],phase:'open',startedAt:Date.now()};await queueSave(q);queueAlarm();
 return q;
}
async function queueScheduleDaily(q){
 if(!q.daily||!q.daily.enabled){await chrome.alarms.clear('tbmon_daily');return;}
 var parts=q.daily.time.split(':'),next=new Date();next.setHours(Number(parts[0]),Number(parts[1]),0,0);if(next.getTime()<=Date.now())next.setDate(next.getDate()+1);
 chrome.alarms.create('tbmon_daily',{when:next.getTime()});
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='tbmon_daily')queueJob(async()=>{var q=await queueLoad();if(!q.daily||!q.daily.enabled)return;var today=new Date().toLocaleDateString('en-CA');if(q.daily.lastDate!==today&&!['running','paused'].includes(q.status)&&!(scanLease&&scanLease.until>Date.now())){q.daily.lastDate=today;try{await queueStart(q);}catch(e){q.reason='定时巡检未启动：'+e.message;await queueSave(q);}}await queueScheduleDaily(await queueLoad());});});
queueJob(async()=>{var q=await queueLoad();if(q.status==='running')queueAlarm();await queueScheduleDaily(q);});

async function queueRecordFailure(target,reason){
 if(!target)return;
 async function save(){var db=parse((await get('tbmon_v1_data')).tbmon_v1_data,{}),e=(target.kind==='store'?db.stores:db.items)||{};e=e[target.id];if(!e)return;e.health=Object.assign({},e.health,{status:/验证|登录/.test(reason)?'blocked':'failed',lastAttempt:Date.now(),reason:reason});await set({tbmon_v1_data:JSON.stringify(db)});}
 if(typeof writeQueue!=='undefined'){var job=writeQueue.then(save);writeQueue=job.catch(function(){});await job;}else await save();
}
async function queueNotice(q,title,body){
 var cfg=parse((await get('tbmon_v1_cfg')).tbmon_v1_cfg,{});if(cfg.notify&&cfg.notify.scanDesktop===false)return;
 try{await new Promise(function(resolve,reject){chrome.notifications.create('',{type:'basic',iconUrl:'icons/icon48.png',title:title,message:body,requireInteraction:q.status==='paused'},function(){var e=chrome.runtime.lastError;e?reject(new Error(e.message)):resolve();});});}catch(e){q.notificationError=e.message;await queueSave(q);}
}
