function send(msg, cb) {
  chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
    if (!tabs[0]) { cb && cb(null); return; }
    chrome.tabs.sendMessage(tabs[0].id, msg, function (r) {
      if (chrome.runtime.lastError) { cb && cb(null); return; }
      cb && cb(r);
    });
  });
}


var state=document.getElementById('st'),ids=['full','collect','open'];
ids.forEach(function(id){document.getElementById(id).disabled=true;});
send({type:'status'},function(r){
 if(!r||!r.ok){state.textContent='请先打开京东页面并刷新后重试';return;}
 state.textContent='单品 '+r.items+' · 店铺 '+r.stores+' · '+r.host;
 document.getElementById('open').disabled=false;
 document.getElementById('collect').disabled=r.pageType!=='store';
 document.getElementById('full').disabled=r.pageType!=='store';
 document.getElementById('full').title=r.pageType==='store'?'':'请在店铺商品列表页使用';
});
function run(type,extra){send(Object.assign({type:type},extra||{}),function(r){if(r&&r.ok)window.close();else state.textContent='页面未响应，请刷新京东页面后重试';});}
document.getElementById('full').onclick=function(){run('full');};
document.getElementById('collect').onclick=function(){run('collect',{manual:true,force:true});};
document.getElementById('open').onclick=function(){run('openPanel');};
