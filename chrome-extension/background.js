/* Extension storage mutations are serialized and merged, never stale whole-database writes. */
importScripts('storage-core.js');
var ALARM = 'tbmon_collect';
var writeQueue = Promise.resolve();
var scanLease = null;
function get(keys) {
  return new Promise(function(resolve,reject) {
    chrome.storage.local.get(keys,function(r) { var e=chrome.runtime.lastError; if(e)reject(new Error(e.message));else resolve(r); });
  });
}
function set(value) {
  return new Promise(function(resolve,reject) {
    chrome.storage.local.set(value,function() { var e=chrome.runtime.lastError; if(e)reject(new Error(e.message));else resolve(); });
  });
}
function parse(raw,fallback) { try { var value=typeof raw==='string'?JSON.parse(raw):raw; return value&&typeof value==='object'?value:fallback; }catch(e){ return fallback; } }
function schedule() { return; // JD layout preview: no collection alarms before adapter verification

  get('tbmon_v1_cfg').then(function(r) {
    var cfg=parse(r.tbmon_v1_cfg,{}),min=Number(cfg.intervalMin);
    if(!Number.isFinite(min)||min<1)min=10;
    chrome.alarms.create(ALARM,{periodInMinutes:Math.min(1440,min)});
  }).catch(function(e){console.error('[淘宝监控] 定时设置失败',e);});
}
chrome.runtime.onInstalled.addListener(schedule);
chrome.runtime.onStartup.addListener(schedule);
chrome.storage.onChanged.addListener(function(changes,area) { if(area==='local'&&changes.tbmon_v1_cfg)schedule(); });
chrome.runtime.onMessage.addListener(function(msg,sender,reply) {
  if(!sender.tab)return;
  if(msg.type==='tbmon:lease') {
    if(msg.action!=='release'&&typeof queueJob==='function'){queueJob(async function(){var q=await queueLoad();if(q.status==='running')return {ok:false,error:'巡检队列正在运行，请先暂停'};var now=Date.now(),owner=sender.tab.id;if(scanLease&&scanLease.until>now&&scanLease.owner!==owner)return {ok:false,error:'另一标签页正在全店采集'};scanLease={owner:owner,until:now+180000};return {ok:true};}).then(reply,function(e){reply({ok:false,error:e.message});});return true;}
    var now=Date.now(),owner=sender.tab.id;
    if(msg.action==='release') { if(scanLease&&scanLease.owner===owner)scanLease=null;reply({ok:true});return; }
    if(scanLease&&scanLease.until>now&&scanLease.owner!==owner) { reply({ok:false,error:'另一标签页正在全店采集，请先暂停该任务'});return; }
    scanLease={owner:owner,until:now+180000};reply({ok:true});return;
  }
  if(msg.type==='tbmon:notify') {
    (async function() {
      var errors=[];
      if (msg.desktop) {try{
        await new Promise(function(resolve,reject) {
          chrome.notifications.create('',{type:'basic',iconUrl:'icons/icon48.png',title:String(msg.title).slice(0,100),message:String(msg.body).slice(0,2000),requireInteraction:!!msg.requireInteraction},function() {
            var error=chrome.runtime.lastError;if(error)reject(new Error(error.message));else resolve();
          });
        });
      }catch(e){errors.push('桌面通知：'+e.message);}}
      if (msg.webhook) {try{
        var u=new URL(msg.webhook);
        var paths={'qyapi.weixin.qq.com':'/cgi-bin/webhook/send','open.feishu.cn':'/open-apis/bot/v2/hook/','oapi.dingtalk.com':'/robot/send'};
        if(u.protocol!=='https:'||u.username||u.password||!paths[u.hostname]||!u.pathname.startsWith(paths[u.hostname]))throw new Error('仅支持官方HTTPS群机器人地址');
        var response=await fetch(u.href,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(msg.payload)});
        if(!response.ok)throw new Error('机器人返回HTTP '+response.status);
        var result=await response.json();
        if((result.errcode&&result.errcode!==0)||(result.code&&result.code!==0)||(result.StatusCode&&result.StatusCode!==0))throw new Error('机器人拒绝推送，请检查地址、关键词或签名配置');
      }catch(e){errors.push('群机器人：'+e.message);}}
      if(errors.length)throw new Error(errors.join('；'));
      return {ok:true};
    })().then(reply,function(e){reply({ok:false,error:e.message});});
    return true;
  }
  if(msg.type!=='tbmon:write')return;
  var job=writeQueue.then(async function() {
    if(!/^tbmon_(?:v1_(?:data|cfg|fullrun)(?::.*)?|v2_tasks)$/.test(msg.key))throw new Error('不支持的存储键');
    var values=await get([msg.key,'tbmon_data_epoch','tbmon_v1_cfg']);
    var epoch=values.tbmon_data_epoch||0,isData=msg.key==='tbmon_v1_data';
    if(isData&&msg.reset&&scanLease&&scanLease.until>Date.now()&&scanLease.owner!==sender.tab.id)throw new Error('另一页面正在采集，暂停后才能清空数据');
    if(isData&&msg.epoch!==epoch)throw new Error('数据已在其他页面清空，请刷新当前页后再操作');
    if(isData&&msg.reset&&typeof queueLoad==='function'){var q=await queueLoad();if(['running','paused'].includes(q.status))throw new Error('请先结束巡检队列，再清空数据');}
    var current;
    if(isData&&values[msg.key]!=null){try{current=typeof values[msg.key]==='string'?JSON.parse(values[msg.key]):values[msg.key];if(!current||typeof current!=='object'||Array.isArray(current))throw new Error();}catch(e){throw new Error('历史数据解析失败，已拒绝写入，请导出原始备份');}}else current=parse(values[msg.key],{});
    if(isData)current=Object.assign({items:{},stores:{},groups:{}},current);
    var keep=parse(values.tbmon_v1_cfg,{}).keepSnaps||30;
    var updated=msg.reset&&isData?{items:{},stores:{},groups:{},activity:[]}:TBStorage.apply(current,msg.operations,keep);
    var payload={};payload[msg.key]=JSON.stringify(updated);
    if(isData&&msg.reset){
      epoch++;payload.tbmon_data_epoch=epoch;
      var allKeys=await get(null);
      Object.keys(allKeys).filter(function(k){return k==='tbmon_v1_fullrun'||k.startsWith('tbmon_v1_fullrun:');}).forEach(function(k){payload[k]=JSON.stringify({active:false});});
    }
    await set(payload);
    return {ok:true,value:payload[msg.key],epoch:epoch};
  });
  writeQueue=job.catch(function(){});
  job.then(reply,function(e){reply({ok:false,error:e.message});});
  return true;
});
chrome.tabs.onRemoved.addListener(function(id){if(scanLease&&scanLease.owner===id)scanLease=null;});
chrome.alarms.onAlarm.addListener(function(a) {
  if(a.name!==ALARM)return;
  get('tbmon_v2_queue').then(function(v){if(v.tbmon_v2_queue&&v.tbmon_v2_queue.status==='running')return;
  chrome.tabs.query({active:true,lastFocusedWindow:true,url:['*://*.jd.com/*']},function(tabs) {
    tabs.forEach(function(t){chrome.tabs.sendMessage(t.id,{type:'collect',manual:false,force:false},function(){void chrome.runtime.lastError;});});
  });
  });
});

importScripts('queue.js');

importScripts('page-reader.js');
chrome.runtime.onMessage.addListener(function(msg,sender,reply){
 if(msg.type!=='tbmon:productData'||!sender.tab)return;
 if(!queueSafeURL(sender.tab.url||'')){reply({ok:false,error:'不支持的页面'});return;}
 chrome.scripting.executeScript({target:{tabId:sender.tab.id},world:'MAIN',func:tbmonReadPublicProduct}).then(function(r){reply({ok:true,product:r[0]&&r[0].result});},function(e){reply({ok:false,error:e.message});});return true;
});

importScripts('resources.js');
