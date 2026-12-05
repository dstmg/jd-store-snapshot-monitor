// ==UserScript==
// @name         京东快照异动监控 · v1
// @namespace    https://local.ecom/tb-snapshot-monitor
// @version      0.4.10
// @description  单品 / 目标店铺全店快照采集、字段 diff 异动日报、价格趋势、Excel 导出。数据全部留在本机浏览器。
// @match        *://*.jd.com/*

// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @grant        GM_addValueChangeListener
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
(function(scope){'use strict';
 function text(e){return e?String(e.textContent||'').replace(/\s+/g,' ').trim().slice(0,120):'';}
 function read(doc,url){var u=new URL(url),params=[];['keyword','key','sort','sortType','order','categoryId','cat','priceMin','priceMax','searchText'].forEach(function(k){if(u.searchParams.has(k))params.push([k,u.searchParams.get(k).slice(0,160)]);});var root=doc.querySelector('.JColorSearchList')||(doc.querySelector('#J_GoodsList')||{}).parentElement;
 var controls=root?Array.from(root.querySelectorAll('a')).filter(function(e){return !e.closest('li.gl-item,.jPage,#tbmon-root')&&/^(综合|销量|上架时间|好评度|价格)[↑↓\s]*$/.test(text(e));}):[];
 var active=controls.filter(function(e){return e.getAttribute('aria-pressed')==='true'||e.hasAttribute('aria-sort')||/(^|\s)(curr|current|selected|on|active|jCurrent)(\s|$)/i.test(e.className+' '+(e.parentElement.tagName==='LI'?e.parentElement.className:''));});
 var sort=active.length===1?text(active[0])+(active[0].getAttribute('aria-sort')?' '+active[0].getAttribute('aria-sort'):''):'';
 var sortInput=root&&root.querySelector('input[name="sortType"],input[name="sort"],select[name="sortType"]');if(!sort&&sortInput&&sortInput.value)sort='排序参数 '+sortInput.value.slice(0,40);
 var regionNode=doc.querySelector('[data-region-label],#store-selector .text,#jdArea .text,.ui-area-text,[data-area-name]');var region=text(regionNode);if(/^(中国大陆版|中国大陆)$/.test(region))region='';
 var filters=[];if(root)root.querySelectorAll('input[name],select[name]').forEach(function(e){if(e.closest('li.gl-item,.jPage,#tbmon-root'))return;if(!/^(keyword|key|categoryId|cat|priceMin|priceMax|searchText)$/.test(e.name))return;if((e.type==='checkbox'||e.type==='radio')&&!e.checked)return;if(e.value)filters.push([e.name,String(e.value).slice(0,160)]);});filters.sort(function(a,b){return JSON.stringify(a).localeCompare(JSON.stringify(b));});
 function sortClass(e){return String(e.className||'').split(/\s+/).filter(function(c){return /^(curr|current|selected|on|active|jCurrent|asc|desc|up|down)$/i.test(c);}).join(' ');}
 var signals=controls.map(function(e){return [text(e),sortClass(e),sortClass(e.parentElement),e.getAttribute('aria-sort')||'',e.getAttribute('aria-pressed')||''];});var context={route:u.origin+u.pathname,params:params,region:region||null,sort:sort||null,filters:filters,sortSignals:signals};
 return {key:JSON.stringify(context),context:context,region:region||'未识别',sort:sort||'未识别',filterLabel:filters.length||params.length?'有筛选/查询参数':'未发现可读筛选参数',verified:false,missing:[!region?'地区':null,!sort?'排序':null,'筛选完整性'].filter(Boolean)};
 }
 function upperBound(doc){var p=doc.querySelector('.jPage');if(!p)return null;var nums=Array.from(p.querySelectorAll('a,span')).map(function(e){return /^\d+$/.test(text(e))?Number(text(e)):0;});return Math.max(0,...nums)||null;}
 function ranges(values){var nums=Array.from(new Set(values.map(Number).filter(function(n){return Number.isInteger(n)&&n>0;}))).sort(function(a,b){return a-b;});if(!nums.length)return '无';var out=[],a=nums[0],b=a;for(var i=1;i<=nums.length;i++){if(nums[i]===b+1){b=nums[i];continue;}out.push(a===b?String(a):a+'—'+b);a=b=nums[i];}return out.join('、');}
 function resumeTarget(run,current){var saved=Object.keys(run.savedPages||{}).map(Number);if(!saved.length&&!run.pendingPage&&!Object.keys(run.partialPages||{}).length)return {ok:true,target:current};var target=run.pendingPage||run.currentPage||Math.max(...saved);if(current===target||(!run.pendingPage&&current===target+1&&!run.savedPages[current]))return {ok:true,target:target};return {ok:false,target:target,reason:'已保存第 '+ranges(saved)+' 页。请用店铺页码切到第 '+target+' 页，再点继续；不会从第1页重新翻。'};}
 var api={read:read,upperBound:upperBound,ranges:ranges,resumeTarget:resumeTarget};if(typeof module!=='undefined'&&module.exports)module.exports=api;scope.JDScope=api;
})(typeof window!=='undefined'?window:globalThis);

(function(scope){'use strict';
 function shopId(url,doc){try{var u=new URL(url);if(u.hostname!=='mall.jd.com'||u.username||u.password||u.port)return '';var m=u.pathname.match(/^\/index-(\d+)\.html$/);if(m)return 'jd|shop:'+m[1];if(!/^\/view_search-\d+(?:-\d+)*\.html$/.test(u.pathname)||!doc)return '';var title=doc.title.replace(/\s*-\s*京东.*$/,'').trim(),ids=new Set();doc.querySelectorAll('a[href*="index-"]').forEach(function(a){var text=a.textContent.trim();var brand=a.matches('.shop-logo-link')&&(a.querySelector('.shop-name')||a.parentElement&&a.parentElement.parentElement&&a.parentElement.parentElement.querySelector('.shop-name'));var brandName=brand&&brand.textContent.trim();if(!(text.length>=3&&(text===title||title==='所有商品-'+text)||brandName&&(title===brandName||title==='所有商品-'+brandName)))return;try{var h=new URL(a.getAttribute('href'),u.href),id=h.pathname.match(/^\/index-(\d+)\.html$/);if(h.hostname==='mall.jd.com'&&!h.username&&!h.password&&!h.port&&id)ids.add(id[1]);}catch(e){}});return ids.size===1?'jd|shop:'+Array.from(ids)[0]:'';}catch(e){return '';}}
 function name(doc){var branded=doc.querySelector('.shop-name');if(branded&&branded.textContent.trim())return branded.textContent.trim().slice(0,100);var a=Array.from(doc.querySelectorAll('a[href*="index-"]')).find(function(e){return e.textContent.trim();});return a?a.textContent.trim().slice(0,100):doc.title.replace(/\s*-\s*京东.*$/,'').trim();}
 function modern(doc){return !!doc.querySelector('.J_ProductWrapper .J_ProductItem[data-skuid]');}
 function page(doc){if(modern(doc))return 1;var x=doc.querySelector('.jPageCurrent');return x&&/^\d+$/.test(x.textContent.trim())?Number(x.textContent.trim()):null;}
 function readable(p){return Number.isFinite(p.price)||(p.priceState==='no-quote'&&!!p.priceReason);}
 function modernInspect(doc){var temp=doc.implementation.createHTMLDocument(''),wrap=temp.createElement('div');wrap.className='J-goods-list';temp.body.appendChild(wrap);Array.from(doc.querySelectorAll('.J_ProductWrapper .J_ProductItem[data-skuid]')).forEach(function(e){if(e.closest('#tbmon-root'))return;var li=temp.createElement('li');li.className='gl-item';var cs=doc.defaultView&&doc.defaultView.getComputedStyle(e);if(e.hidden||cs&&(cs.display==='none'||cs.visibility==='hidden'))li.hidden=true;var id=e.getAttribute('data-skuid')||'',title=e.querySelector('.text-ellipsis-2-no-omit'),img=e.querySelector('img'),amount=e.querySelector('taro-text-core.shopx_AqGH8K'),box=temp.createElement('div');box.className='jPic';if(/^\d+$/.test(id)){var a=temp.createElement('a');a.href='https://item.jd.com/'+id+'.html';var i=temp.createElement('img');var src=img&&(img.getAttribute('src')||'');i.src=src.replace(/^http:/,'https:');a.appendChild(i);box.appendChild(a);}li.appendChild(box);var desc=temp.createElement('div');desc.className='jDesc';if(title){var t=temp.createElement('a');t.textContent=title.textContent.trim();desc.appendChild(t);}li.appendChild(desc);var price=temp.createElement('div');price.className='jPrice';var n=temp.createElement('span');n.className='jdNum';n.textContent=amount?amount.textContent.trim():'';price.appendChild(n);li.appendChild(price);wrap.appendChild(li);});return inspect(temp);}
 function inspect(doc){if(modern(doc))return modernInspect(doc);var out=[],seen=new Map(),issues=[],duplicates=0,hidden=0,raw=0,win=doc.defaultView;function shown(e){for(var n=e;n&&n.nodeType===1;n=n.parentElement){if(n.hidden||n.getAttribute('aria-hidden')==='true')return false;var cs=win&&win.getComputedStyle?win.getComputedStyle(n):null;if(cs&&(cs.display==='none'||cs.visibility==='hidden'))return false;}return true;}function visibleText(e){if(!e)return '';if(e.nodeType===3)return e.textContent;if(e.nodeType!==1||/^(SCRIPT|STYLE|NOSCRIPT)$/.test(e.tagName)||!shown(e))return '';return Array.from(e.childNodes).map(visibleText).join(' ').replace(/\s+/g,' ').trim();}
 function issue(position,code,reason,id){issues.push({position:position,code:code,reason:reason,id:id||null});}
 Array.from(doc.querySelectorAll('.J-goods-list li.gl-item')).forEach(function(e,index){if(e.closest('#tbmon-root'))return;if(!shown(e)){hidden++;return;}raw++;var pos=index+1,a=e.querySelector('.jPic a'),d=e.querySelector('.jDesc a');if(!a){issue(pos,'missing-link','商品主链接未识别');return;}var id;
 try{var u=new URL(a.getAttribute('href'),'https://mall.jd.com/');if(u.hostname!=='item.jd.com'||u.username||u.password||u.port){issue(pos,'unsupported-link','主链接不是支持的京东商品链接');return;}var m=u.pathname.match(/^\/(\d+)\.html$/);if(!m){issue(pos,'invalid-id','商品链接ID未识别');return;}id=m[1];}catch(err){issue(pos,'invalid-link','商品链接无效');return;}
 var title=d?(d.getAttribute('title')||d.textContent).trim():'';if(!title){issue(pos,'missing-title','商品标题未识别',id);return;}
 var priceNode=Array.from(e.querySelectorAll('.jPrice .jdNum')).find(shown),priceBox=e.querySelector('.jPrice'),text=visibleText(priceNode);var price=/^\d+(?:\.\d{1,2})?$/.test(text)?Number(text):null;
 var reason='',state='quoted';if(price===null){var quote=visibleText(priceBox).replace(/\s+/g,' ').trim().match(/暂无报价|暂无售价|暂不销售|暂不售卖|价格暂不可用/);reason=quote?quote[0]:'价格尚未稳定显示';state=quote?'no-quote':'loading';}
 var priceValues=Array.from(e.querySelectorAll('.jPrice .jdNum')).filter(shown).map(function(n){return n.textContent.trim();}).filter(function(v){return /^\d+(?:\.\d{1,2})?$/.test(v);});if(new Set(priceValues).size>1){price=null;state='loading';reason='同一卡片出现多个不同价格，未确认展示口径';}
 var img=e.querySelector('.jPic img'),image=img&&(img.getAttribute('data-lazy-img')||img.getAttribute('data-src')||img.getAttribute('src'))||'';if(image.startsWith('//'))image='https:'+image;if(!/^https:\/\/[^/]*\.360buyimg\.com\//.test(image))image='';
 var comment=e.querySelector('.jCommentNum'),ct=comment?comment.textContent.trim():'';ct=ct.replace(/[,，\s]/g,'');if(!/^\d+(?:\.\d+)?(?:万|亿)?\+?$/.test(ct))ct='';
 var stockNodes=Array.from(e.querySelectorAll('.jStock,[class*="stock"],[class*="Stock"]'));var stock=stockNodes.filter(shown).map(function(n){return visibleText(n);}).find(function(v){return v&&v.length<=100;})||'';if(!stock){var rawText=visibleText(e).replace(/\s+/g,' ').trim(),match=rawText.match(/^([\u4e00-\u9fff]{2,8}无货)(?:\s|$|[¥￥])/);if(match)stock=match[1];}
 var item={id:id,title:title,url:'https://item.jd.com/'+id+'.html',img:image,price:price,priceState:state,priceReason:reason,regionalStockText:stock,origPrice:null,salesNum:null,salesText:'',commentText:ct?'评价 '+ct:'',promo:'',page:page(doc)};
 if(seen.has(id)){duplicates++;var existing=seen.get(id);if(existing.priceConflict)return;if(readable(existing)&&readable(item)&&((Number.isFinite(existing.price)&&Number.isFinite(item.price)&&existing.price!==item.price)||existing.priceState!==item.priceState)){existing.price=null;existing.priceState='loading';existing.priceReason='同页同ID价格冲突，未确认';existing.priceConflict=true;issue(pos,'conflicting-price','同页相同链接ID出现不同价格',id);}else if(!readable(existing)&&readable(item)){Object.assign(existing,item);}return;}seen.set(id,item);out.push(item);
 });return {products:out,audit:{rawCount:raw,parsedCount:out.length,duplicates:duplicates,excludedHidden:hidden,unresolved:issues.length,issues:issues.slice(0,50),loadingPrices:out.filter(function(p){return !readable(p);}).length,unquotedPrices:out.filter(function(p){return p.priceState==='no-quote';}).length}};}
 function cards(doc){return inspect(doc).products;}
 function state(doc,url){var inspected=inspect(doc),products=inspected.products,context=scope.JDScope?scope.JDScope.read(doc,url):null;products.forEach(function(p){if(context){p.scope=context;p.scopeKey=context.key;}});return {template:modern(doc)?'scroll':'paged',scope:context,audit:inspected.audit,pageUpperBound:scope.JDScope?scope.JDScope.upperBound(doc):null,shopId:shopId(url,doc),page:page(doc),products:products,fingerprint:JSON.stringify([page(doc),products.map(function(p){return [p.id,p.price,p.priceState,p.priceReason,p.title];}),inspected.audit.rawCount,inspected.audit.unresolved,inspected.audit.issues])};}
 function next(doc){var box=doc.querySelector('.jPage');if(!box)return {kind:'unknown'};var nodes=Array.from(box.querySelectorAll('a,span')).filter(function(e){return /下一页/.test(e.textContent);});if(nodes.length!==1)return {kind:'unknown'};var e=nodes[0];if(e.matches('span.jPageDisable')||e.getAttribute('aria-disabled')==='true')return {kind:'end'};if(e.tagName==='A'&&!e.classList.contains('jPageDisable')&&e.getAttribute('onclick')&&/^pageGoodsList\(/.test(e.getAttribute('onclick').trim()))return {kind:'next',node:e};return {kind:'unknown'};}
 function clickNext(node){if(!node||node.tagName!=='A')throw Error('下一页链接无效');function cancelDefault(event){event.preventDefault();}node.addEventListener('click',cancelDefault,true);try{node.click();}finally{node.removeEventListener('click',cancelDefault,true);}}
 var api={clickNext:clickNext,modern:modern,inspect:inspect,readable:readable,next:next,shopId:shopId,name:name,page:page,cards:cards,state:state};if(typeof module!=='undefined'&&module.exports)module.exports=api;scope.JDList=api;
})(typeof window!=='undefined'?window:globalThis);

(function(scope){'use strict';
 function createControl(sleep){var reason='',wake=new Set();return {get reason(){return reason;},pause:function(value){if(!reason)reason=value||'已手动暂停';Array.from(wake).forEach(function(fn){fn();});},wait:function(ms){if(reason)return Promise.resolve();return new Promise(function(resolve,reject){var done=false;function finish(error){if(done)return;done=true;wake.delete(cancel);error?reject(error):resolve();}function cancel(){finish();}wake.add(cancel);Promise.resolve().then(function(){return sleep(ms);}).then(function(){finish();},finish);});}};}
 function ids(s){return JSON.stringify(s.products.map(function(p){return p.id;}).sort());}
 async function runScroll(d){var saved=d.saved||{},count=0,lastSaved=saved[1]||null;function guard(){var reason=d.stop();if(reason)throw Error(reason);}async function stable(){var last=null;for(var i=0;i<30;i++){guard();var q=d.read();if(q.shopId!==d.shopId||d.scopeKey&&(!q.scope||q.scope.key!==d.scopeKey))throw Error('店铺或筛选条件变化，已暂停');if(q.products.length&&q.products.every(function(p){return Number.isFinite(p.price);})&&last===q.fingerprint)return q;last=q.fingerprint;await d.sleep(1000);}throw Error('滚动列表商品或价格尚未稳定，已暂停');}try{while(count<(d.maxPages||10)){var q=await stable(),sig=ids(q);guard();if(lastSaved!==sig){if(lastSaved&&d.onRevisit)await d.onRevisit(q,lastSaved,sig);await d.onPage(q);guard();if(q.audit&&q.audit.unresolved)return {complete:false,partial:true,reason:'滚动列表有未识别商品，已保留可识别数据',saved:saved};saved[1]=sig;lastSaved=sig;count++;}if(d.scrollEnd&&d.scrollEnd())return {complete:true,reason:'滚动列表已显示明确末尾标记；仅代表实际观察范围',saved:saved};if(count>=(d.maxPages||10))return {complete:false,reason:'本批已保存'+count+'轮滚动结果，请手动继续；不是全店覆盖保证',saved:saved};await d.onState('滚动列表已保存，间隔15秒后继续加载');await d.sleep(d.intervalMs??15000);guard();await d.scroll();var grew=false;for(var i=0;i<30;i++){guard();var current=d.read();if(current.shopId!==d.shopId||d.scopeKey&&(!current.scope||current.scope.key!==d.scopeKey))throw Error('店铺或筛选条件变化，已暂停');if(ids(current)!==sig){grew=true;break;}if(d.scrollEnd&&d.scrollEnd())return {complete:true,reason:'滚动列表已显示明确末尾标记；仅代表实际观察范围',saved:saved};await d.sleep(1000);}if(!grew)return {complete:false,reason:'滚动后未观察到新商品，也未确认末尾标记，已保留进度；可加载后继续',saved:saved};}return {complete:false,reason:'本批滚动结束，请手动继续',saved:saved};}catch(e){return {complete:false,error:true,reason:e.message,saved:saved};}}
 async function run(d){if(d.scroll)return runScroll(d);var expected=null,previousIds=null,count=0,saved=d.saved||{};function guard(){var reason=d.stop();if(reason)throw Error(reason);}
 async function stable(){var last=null,prepared=null,lastState=null;for(var i=0;i<30;i++){guard();var s=d.read();lastState=s;if(d.scopeKey&&(!s.scope||s.scope.key!==d.scopeKey))throw Error('地区、筛选或排序条件变化，已暂停；请结束本轮后重新开始');if(s.shopId!==d.shopId)throw Error('店铺已变化，已暂停');if(d.prepare&&s.page&&s.products.length&&(!expected||s.page===expected)&&(!previousIds||ids(s)!==previousIds)&&prepared!==s.page+'|'+ids(s)){prepared=s.page+'|'+ids(s);await d.prepare(function(){guard();var q=d.read();if((d.scopeKey&&(!q.scope||q.scope.key!==d.scopeKey))||q.shopId!==s.shopId||q.page!==s.page||ids(q)!==ids(s))throw Error('滚动加载期间页面已变化，已暂停');});last=null;continue;}var valid=s.page&&s.products.length&&s.products.every(function(p){return Number.isFinite(p.price)||(p.price===null&&p.priceState==='no-quote'&&!!p.priceReason);})&&(!expected||s.page===expected)&&(!previousIds||ids(s)!==previousIds);if(valid&&last===s.fingerprint)return s;last=valid?s.fingerprint:null;await d.sleep(1000);}if(lastState&&lastState.audit&&lastState.audit.loadingPrices)throw Error('第 '+lastState.page+' 页仍有 '+lastState.audit.loadingPrices+' 件价格未稳定显示，已暂停');if(lastState&&lastState.audit&&lastState.audit.unresolved)throw Error('第 '+lastState.page+' 页有 '+lastState.audit.unresolved+' 张候选卡未识别，已暂停');throw Error('新页商品或价格未稳定加载，已暂停；不会自动重试翻页');}
 try{while(count<(d.maxPages||10)){var s=await stable();guard();var signature=ids(s);if(saved[s.page]&&saved[s.page]!==signature){if(!d.onRevisit)throw Error('已保存页的商品范围变化，请结束本轮后重新开始');await d.onRevisit(s,saved[s.page],signature);guard();await d.onPage(s);guard();if(!s.audit||!s.audit.unresolved)saved[s.page]=signature;count++;}else if(!saved[s.page]){await d.onPage(s);guard();if(!s.audit||!s.audit.unresolved){saved[s.page]=signature;count++;}}if(s.audit&&s.audit.unresolved)return {complete:false,partial:true,page:s.page,audit:s.audit,reason:'第 '+s.page+' 页识别不完整：'+s.audit.rawCount+' 张候选卡、'+s.audit.parsedCount+' 条有效链接，'+s.audit.unresolved+' 张未识别。已保留有效数据，暂停核对',saved:saved};await d.onState('第 '+s.page+' 页已保存，检查分页状态');var next=d.next();if(next.kind==='end')return {complete:true,reason:'已到最后一页；已保存实际观察商品，请核对覆盖范围',saved:saved};if(next.kind!=='next')throw Error('未确认下一页或末页标记，已暂停');if(count>=(d.maxPages||10))return {complete:false,reason:'本批已采集'+count+'个新页面，请核对后手动继续',saved:saved};await d.onState('第 '+s.page+' 页已保存，间隔15秒后翻下一页');for(var t=0;t<(d.intervalMs??15000);t+=1000){guard();await d.sleep(Math.min(1000,(d.intervalMs??15000)-t));}guard();var check=d.read();if((d.scopeKey&&(!check.scope||check.scope.key!==d.scopeKey))||check.shopId!==d.shopId||check.page!==s.page||ids(check)!==signature)throw Error('等待期间页面或商品范围已变化，已暂停');next=d.next();if(next.kind!=='next')throw Error('分页控件已变化，已暂停');expected=s.page+1;previousIds=signature;await d.onState('正在加载第 '+expected+' 页');guard();await d.click(next.node);}
 return {complete:false,reason:'达到本批页数上限，请手动继续',saved:saved};}catch(e){return {complete:false,reason:e.message,saved:saved,error:true};}}
 var api={run:run,ids:ids,createControl:createControl};if(typeof module!=='undefined'&&module.exports)module.exports=api;scope.JDPager=api;
})(typeof window!=='undefined'?window:globalThis);

/* Independently implemented export and comparison helpers. */
(function(scope){'use strict';
 function cleanName(v){return String(v||'未命名').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/^\.+/,'_').slice(0,90)||'未命名';}
 function links(text){var found=String(text||'').match(/(?:https?:\/\/|\/\/)[^\s<>"，。；！、（）【】]+/gi)||[];if(!found.length)found=String(text||'').match(/(?:[a-z0-9-]+\.)*(?:jd\.com|3\.cn)\/[^\s<>"，。；！、（）【】]+/gi)||[String(text||'').trim()];return Array.from(new Set(found.map(function(v){return v.replace(/[)\]}>.,;!?]+$/g,'');}).filter(Boolean)));}
 function compare(a,b){if(!a||!b||a.id===b.id)throw Error('请选择两次不同采集');if(a.storeId!==b.storeId)throw Error('只能比较同一家店铺');if(a.at>b.at){var t=a;a=b;b=t;}if(!Array.isArray(a.entries)||!Array.isArray(b.entries))throw Error('旧记录没有保存当次商品明细，请采集两次后再比较');
  var old=new Map(a.entries.map(function(x){return [String(x.id),x];})),current=new Map(b.entries.map(function(x){return [String(x.id),x];})),rows=[];
  current.forEach(function(n,id){var p=old.get(id);if(!p){rows.push({id:id,title:n.title,kind:'added',text:'本次首次出现（不确认上架时间）'});return;}var fields=[];if(Number.isFinite(p.price)&&Number.isFinite(n.price)&&p.price!==n.price)fields.push('展示价 '+p.price+' → '+n.price);if(p.commentText&&n.commentText&&p.commentText!==n.commentText)fields.push('评价展示（非销量） '+p.commentText+' → '+n.commentText);if(p.title&&n.title&&p.title!==n.title)fields.push('标题变化');if(fields.length)rows.push({id:id,title:n.title,kind:'changed',text:fields.join('；')});});old.forEach(function(p,id){if(!current.has(id))rows.push({id:id,title:p.title,kind:'missing',text:'本次未观察到，不能据此判定下架'});});
  return {a:a,b:b,rows:rows,common:Array.from(current.keys()).filter(function(k){return old.has(k);}).length};
 }
 async function workbook(ExcelJS,records,fetchImage,onProgress){var wb=new ExcelJS.Workbook();wb.creator='京东监控';wb.created=new Date();var ws=wb.addWorksheet('商品档案',{views:[{state:'frozen',ySplit:1}]});ws.columns=[{header:'商品图片',width:15},{header:'列表链接ID（SKU）',width:20},{header:'标题',width:45},{header:'店铺',width:25},{header:'列表展示价',width:16},{header:'评价展示（非销量）',width:22},{header:'采集时间',width:25},{header:'商品链接',width:48},{header:'图片状态',width:35},{header:'地区',width:22},{header:'排序',width:22},{header:'采集页码',width:12},{header:'价格状态',width:18},{header:'价格说明',width:28},{header:'地区库存提示原文',width:28}];ws.getRow(1).font={bold:true};ws.getRow(1).height=24;var success=0,failed=0;
  for(var i=0;i<records.length;i++){var r=records[i],row=ws.addRow(['',String(r.id),String(r.title||''),String(r.shop||''),Number.isFinite(r.price)?r.price:null,String(r.commentText||''),r.observedAt?new Date(r.observedAt).toLocaleString('zh-CN'):'',String(r.url||''),'',r.scope?r.scope.region:'历史未记录',r.scope?r.scope.sort:'历史未记录',r.page||'',r.priceState==='no-quote'?'明确无报价':Number.isFinite(r.price)?'列表有价':'未知',r.priceReason||'',r.regionalStockText||'未显示']);row.height=64;row.alignment={vertical:'middle',wrapText:true};row.getCell(5).numFmt='0.00';try{if(!r.candidates.length)throw Error('没有已采集的图片地址');var img=await fetchImage(r.candidates,true);var id=wb.addImage({base64:'data:image/'+img.extension+';base64,'+img.data,extension:img.extension});ws.addImage(id,{tl:{col:0.15,row:i+1+0.1},ext:{width:img.width||74,height:img.height||74},editAs:'oneCell'});row.getCell(9).value=img.fallback?'已嵌入（使用历史候选）':'已嵌入';success++;}catch(e){if(e.cancelled||e.fatal)throw e;row.getCell(9).value='未嵌入：'+e.message;failed++;}if(onProgress)onProgress(i+1,records.length);}
  ws.autoFilter={from:'A1',to:'O'+(records.length+1)};var notes=wb.addWorksheet('说明');notes.columns=[{width:25},{width:100}];notes.addRows([['导出时间',new Date().toLocaleString('zh-CN')],['范围','与当前商品列表/店铺详情筛选一致，包含全部分页'],['商品数',records.length],['图片成功',success],['图片失败或缺失',failed],['口径','列表价格、评价及地区库存提示按页面保留；评价不是销量，地区无货不等于全国无货；空价格见价格说明，不补0。图片下载失败不影响商品行导出。']]);if(onProgress)onProgress(records.length,records.length,'package');return {bytes:await wb.xlsx.writeBuffer(),success:success,failed:failed};
 }
 function assets(r){var list=[],seen=new Set(),archive=r.archive||{};function add(group,u){if(typeof u!=='string'||!u||seen.has(group+'|'+u))return;seen.add(group+'|'+u);list.push({group:group,url:u});}var main=archive.images&&archive.images.length?archive.images:r.candidates.slice(0,1);main.forEach(function(u){add('主图',u);});Object.values(archive.skus||{}).forEach(function(s){(s.images||[]).forEach(function(u){add('SKU图',u);});});(archive.detailImages||[]).forEach(function(u){add('详情图',u);});return list;}
 async function materials(JSZip,records,fetchImage,onProgress){var zip=new JSZip(),manifest={exportedAt:new Date().toISOString(),products:[],success:0,failed:0};var done=0,total=records.reduce(function(n,r){return n+Math.min(200,assets(r).length);},0);
  for(var i=0;i<records.length;i++){var r=records[i],folder=cleanName(r.id)+'_'+cleanName(r.title),allFiles=assets(r),files=allFiles.slice(0,200),entry={id:r.id,title:r.title,files:[],missing:[],omittedImages:Math.max(0,allFiles.length-files.length)};if(!files.some(function(x){return x.group==='主图';}))entry.missing.push('未采集到主图');if(!files.some(function(x){return x.group==='SKU图';}))entry.missing.push('未采集到SKU图');if(!files.some(function(x){return x.group==='详情图';}))entry.missing.push('未采集到详情图');
   zip.file(folder+'/商品信息.json',JSON.stringify({id:r.id,title:r.title,shop:r.shop,url:r.url,price:r.price,priceState:r.priceState||null,priceReason:r.priceReason||'',regionalStockText:r.regionalStockText||'',salesText:r.salesText,commentText:r.commentText,scope:r.scope||null,page:r.page||null,observedAt:r.observedAt,skuObservedAt:r.archive&&r.archive.skuObservedAt,skus:r.archive&&r.archive.skus||{}},null,2));
   for(var j=0;j<files.length;j++){var file=files[j],result={group:file.group,url:file.url};try{var image=await fetchImage([file.url],false),path=folder+'/'+file.group+'/'+String(j+1).padStart(3,'0')+'.'+image.extension;zip.file(path,image.data,{base64:true});result.status='success';result.path=path;manifest.success++;}catch(e){if(e.cancelled||e.fatal)throw e;result.status='failed';result.reason=e.message;manifest.failed++;}entry.files.push(result);done++;if(onProgress)onProgress(done,total);}
   manifest.products.push(entry);
  }
  zip.file('下载清单.json',JSON.stringify(manifest,null,2));zip.file('说明.txt','只打包已采集的图片与商品信息；未自动访问商品详情或抓取评价。缺失项见下载清单。素材文件不代表转载或商用授权。');if(onProgress)onProgress(done,total,'package');return {bytes:await zip.generateAsync({type:'uint8array',compression:'DEFLATE'}),success:manifest.success,failed:manifest.failed,missing:manifest.products.reduce(function(n,p){return n+p.missing.length;},0),omitted:manifest.products.reduce(function(n,p){return n+p.omittedImages;},0),manifest:manifest};
 }
 var api={cleanName:cleanName,links:links,compare:compare,workbook:workbook,assets:assets,materials:materials};scope.TBFeatures=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);

/* Reads only product metadata already present in the page. No network, tokens or cookies. */
function tbmonReadPublicProduct(){
 'use strict';
 var out={detailImages:[],images:[],skus:{},skuKnown:false,listing:null,source:'page-data'},seen=new WeakSet(),nodes=0,roots=[];
 function image(v){if(typeof v!=='string')return '';try{var u=new URL(v,location.href);return /^https?:$/.test(u.protocol)&&/(^|\.)(alicdn\.com|tbcdn\.cn)$/.test(u.hostname)?u.href:'';}catch(e){return '';}}
 function addImage(v){var u=image(v);if(u&&out.images.indexOf(u)<0&&out.images.length<30)out.images.push(u);}
 function own(o,k){var d;try{d=Object.getOwnPropertyDescriptor(o,k);}catch(e){}return d&&'value'in d?d.value:undefined;}
 ['__ICE_APP_CONTEXT__','__INIT_DATA__','__INITIAL_STATE__'].forEach(function(k){var v=own(window,k);if(v&&typeof v==='object')roots.push(v);});
 document.querySelectorAll('script[type="application/json"]').forEach(function(s){if(s.textContent.length<3000000)try{roots.push(JSON.parse(s.textContent));}catch(e){}});
 function visit(o,depth){
  if(!o||typeof o!=='object'||seen.has(o)||depth>12||++nodes>12000)return;seen.add(o);
  var base=own(o,'skuBase'),core=own(o,'skuCore'),item=own(o,'item');
  if(item&&typeof item==='object'){var pics=own(item,'images');if(Array.isArray(pics))pics.slice(0,30).forEach(addImage);}
  if(base&&core&&Array.isArray(own(base,'skus'))){
   var infos=own(core,'sku2info')||{},props=own(base,'props')||[],labels={},pictures={};
   if(Array.isArray(props))props.slice(0,50).forEach(function(p){var values=own(p,'values');if(Array.isArray(values))values.slice(0,500).forEach(function(v){var key=String(own(p,'pid'))+':'+String(own(v,'vid'));labels[key]=String(own(v,'name')||'').slice(0,100);pictures[key]=image(own(v,'image'));});});
   own(base,'skus').slice(0,2000).forEach(function(s){var id=String(own(s,'skuId')||'');if(!/^\d+$/.test(id))return;var info=own(infos,id)||{},path=String(own(s,'propPath')||''),price=own(info,'price')||{},text=own(price,'priceText'),num=typeof text==='string'&&/^\d+(?:\.\d{1,2})?$/.test(text)?Number(text):null,qty=own(info,'quantity'),available=typeof qty==='number'&&Number.isFinite(qty)&&qty>=0?qty>0:typeof qty==='string'&&/^\d+$/.test(qty)?Number(qty)>0:null;
    var parts=path.split(';'),imgs=parts.map(function(k){return pictures[k];}).filter(Boolean);
    out.skus[id]={id:id,label:parts.map(function(k){return labels[k]||k;}).join(' / ').slice(0,300),price:num,available:available,images:imgs};
   });out.skuKnown=Object.keys(out.skus).length>0;
  }
  Object.keys(o).slice(0,300).forEach(function(k){if(!/token|cookie|session|user|account|password|secret/i.test(k))visit(own(o,k),depth+1);});
 }
 roots.forEach(function(o){visit(o,0);});
 if(!out.images.length){document.querySelectorAll('[class*="PicGallery"] img,[class*="picGallery"] img,#J_UlThumb img,#J_ImgBooth,[class*="mainPic"] img,[class*="MainPic"] img,meta[property="og:image"]').forEach(function(el){addImage(el.content||el.currentSrc||el.src);});}
 document.querySelectorAll('#J_DivItemDesc img,#description img,[class*="descV8"] img,[class*="Description"] img').forEach(function(el){if(el.closest('#tbmon-root,[class*="recommend"],[class*="Recommend"]'))return;var u=image(el.getAttribute('data-src')||el.currentSrc||el.src);if(u&&out.detailImages.length<80&&!out.detailImages.includes(u))out.detailImages.push(u);});
 var main=document.querySelector('main,#detail,#J_DetailMeta');
 if(main){var copy=main.cloneNode(true);copy.querySelectorAll('#tbmon-root,script,style,[class*="recommend"],[class*="Recommend"]').forEach(function(e){e.remove();});if(/此宝贝已下架|该商品已下架|此商品已下架|商品已删除/.test(copy.textContent))out.listing=false;}
 return out;
}




  /* ==================== 存储 ==================== */
  var CFG_KEY = 'tbmon_v1_cfg';
  var DATA_KEY = 'tbmon_v1_data';

  var DEFAULT_CFG = {
    appearance:'apple',
    intervalMin: 10,
    enabled: true,
    autoOnLoad: true,
    priceThreshold: 0.01,
    salesThreshold: 2,
    keepSnaps: 30,
    notify: { desktop: false, scanDesktop: true, webhook: '', webhookType: 'wecom' },
    watch: { comments:true, price: true, sales: true, promo: true, title: true, newItem: true, offShelf: true }
  };

  var storageFailure = '';
  var dataResetBusy = false;
  function readStore(key, fallback) {
    var raw = null;
    try { if (typeof GM_getValue === 'function') raw = GM_getValue(key); } catch (e) { storageError('存储读取失败，已停止写入：'+e.message);return JSON.parse(JSON.stringify(fallback)); }
    if (raw == null) { try { raw = localStorage.getItem(key); } catch (e) { raw = null; } }
    if (raw == null) return JSON.parse(JSON.stringify(fallback));
    if (typeof raw !== 'string') return raw && typeof raw === 'object' ? raw : JSON.parse(JSON.stringify(fallback));
    try {
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object'||(key===DATA_KEY&&Array.isArray(parsed))) throw new Error('存储内容不是对象');
      return parsed;
    } catch (e) {
      if (key === DATA_KEY) storageError('历史数据解析失败，已停止写入，请先导出原始备份');
      return JSON.parse(JSON.stringify(fallback));
    }
  }

  function writeStore(key, value, options) {
    var s = JSON.stringify(value);
    try { if (typeof GM_setValue === 'function') { var pending = GM_setValue(key, s, options); if (pending && pending.catch) pending.catch(function(e) { storageError(e.message); }); return pending; } } catch (e) { storageError('存储写入失败：'+e.message);return; }
    try { localStorage.setItem(key, s); } catch (e) { storageError('本地存储失败：' + e.message); }
  }

  function storageError(message) {
    storageFailure = message || '数据保存失败';
    console.error('[京东监控]', storageFailure);
    if (typeof panel !== 'undefined' && panel) { updateScanStatus(); toast(storageFailure); }
  }
  function normalizeCfg(raw) {
    var out = Object.assign({}, DEFAULT_CFG, raw || {});
    out.notify = Object.assign({}, DEFAULT_CFG.notify, out.notify || {});
    out.watch = Object.assign({}, DEFAULT_CFG.watch, out.watch || {});
    [['intervalMin',1,1440],['priceThreshold',0.01,1000000],['salesThreshold',1,1000000],['keepSnaps',2,200]].forEach(function(x) {
      var v = Number(out[x[0]]);
      out[x[0]] = Number.isFinite(v) ? Math.min(x[2], Math.max(x[1], v)) : DEFAULT_CFG[x[0]];
    });
    out.keepSnaps = Math.floor(out.keepSnaps);
    out.appearance=out.appearance==='classic'?'classic':'apple';
    return out;
  }
  function normalizeData(raw) {
    raw = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    if (!Array.isArray(raw.activity)) raw.activity = [];
    ['eventState','storeRules','notifyHistory'].forEach(function(k){if(!raw[k]||typeof raw[k]!=='object'||Array.isArray(raw[k]))raw[k]={};});
    ['items','stores','groups'].forEach(function(k) { if (!raw[k] || typeof raw[k] !== 'object') raw[k] = {}; });
    if (Array.isArray(raw.groups)) {
      var groups = {}; raw.groups.forEach(function(g) { if (typeof g === 'string' && !/^(?:__proto__|constructor|prototype)$/.test(g)) groups[g] = {name:g}; }); raw.groups = groups;
    }
    function entity(e, id, kind) {
      e.id = e.id || id; e.kind = kind;
      if (!Array.isArray(e.snaps)) e.snaps = [];
      if (!Array.isArray(e.anomalies)) e.anomalies = [];
      return e;
    }
    Object.keys(raw.items).forEach(function(id) {
      if (!raw.items[id] || typeof raw.items[id] !== 'object') delete raw.items[id]; else entity(raw.items[id],id,'item');
    });
    Object.keys(raw.stores).forEach(function(id) {
      var st = raw.stores[id];
      if (!st || typeof st !== 'object') { delete raw.stores[id]; return; }
      entity(st,id,'store');
      if (!st.products || typeof st.products !== 'object') st.products = {};
      Object.keys(st.products).forEach(function(pid) {
        if (!st.products[pid] || typeof st.products[pid] !== 'object') delete st.products[pid];
        else entity(st.products[pid],pid,'storeProduct').storeId = id;
      });
    });
    return raw;
  }
  var cfg = normalizeCfg(readStore(CFG_KEY, {}));
  var data = normalizeData(readStore(DATA_KEY, {}));
  function saveCfg() { cfg = normalizeCfg(cfg); writeStore(CFG_KEY, cfg); }
  function saveData(options) { if (storageFailure) { toast(storageFailure); return; } writeStore(DATA_KEY, data, options); }
  function syncStorage() {
    if (fullBusy || storageFailure || dataResetBusy) return;
    data = normalizeData(readStore(DATA_KEY, {}));
    cfg = normalizeCfg(readStore(CFG_KEY, {}));
    if (typeof fullRun !== 'undefined') fullRun = loadTask(getStoreId(location.href,document));
    if (typeof panel !== 'undefined' && panel && !view.showAdv && !panel.contains(document.activeElement)) render();
  }
  window.tbmonStorageChanged = syncStorage;
  window.tbmonStorageError = storageError;
  if (typeof GM_addValueChangeListener === 'function') {
    [DATA_KEY,CFG_KEY].forEach(function(k) { GM_addValueChangeListener(k,function(key,oldValue,newValue,remote) { if (remote) syncStorage(); }); });
  }

  /* ==================== 工具 ==================== */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function visText(el) {
    if (!el) return '';
    if (el.innerText) return String(el.innerText).replace(/ /g,' ');
    var parts = [];
    function visit(node) {
      if (node.nodeType === 3) { if (node.nodeValue.trim()) parts.push(node.nodeValue); }
      else Array.prototype.forEach.call(node.childNodes || [],visit);
    }
    visit(el);
    return parts.join(' ').replace(/ /g,' ');
  }
  function nowStr(t) {
    var d = new Date(t || Date.now());
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return (d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function dayStr(t) {
    var d = new Date(t || Date.now());
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function parseMoney(text) {
    var m = String(text || '').match(/[¥￥]\s*([0-9]+)\s*(\.\s*[0-9]{1,2})?/);
    return m ? parseFloat(m[1] + (m[2] ? m[2].replace(/\s/g,'') : '')) : null;
  }
  function parseSales(text) {
    var s = String(text || '');
    var m = s.match(/已售\s*([0-9]+(?:\.[0-9]+)?)\s*(万|w|W)?\s*\+?/i);
    if (!m) return null;
    var n = parseFloat(m[1]);
    if (/万|w/i.test(m[2] || '')) n = n * 10000;
    return Math.round(n);
  }
  function classHit(el) {
    if (!el || !el.tagName) return false;
    var s = ((el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || '') + ' ' + (el.id || '');
    return /(price|sales|sold|title|shop|store|promo|coupon|discount)/i.test(String(s));
  }
  function metaContent(doc, names) {
    for (var i = 0; i < names.length; i++) {
      var el = doc.querySelector('meta[property="' + names[i] + '"],meta[name="' + names[i] + '"]');
      if (el && el.content) return norm(el.content);
    }
    return '';
  }

  function getItemId(url) {
    try {
      var u = new URL(url);
      var id = u.searchParams.get('id') || u.searchParams.get('itemId') || u.searchParams.get('item_id');
      if (id && /^\d+$/.test(id)) return id;
      var m = u.pathname.match(/item\/(\d+)/);
      return m ? m[1] : '';
    } catch (e) { return ''; }
  }
  function isItemPage(url) {return false; // JD adapters pending verification

    try {
      var u = new URL(url, location.href);
      return /(^|\.)(taobao|tmall)\.com$/i.test(u.hostname) &&
        (/^(item\.taobao|detail\.tmall)\.com$/i.test(u.hostname) || /\/item\/\d+/.test(u.pathname)) && !!getItemId(u.href);
    } catch(e) { return false; }
  }
  function isStorePage(url) {return !!JDList.shopId(url,document); // verified index template only

    try {
      var u = new URL(url, location.href);
      if (isItemPage(u.href)) return false;
      if (!/(^|\.)(taobao|tmall)\.com$/i.test(u.hostname)) return false;
      return /^(shop\d*|store)\.taobao\.com$/i.test(u.hostname) ||
        (/\.tmall\.com$/i.test(u.hostname) && !/^(www|detail|login|cart|list|chaoshi)\./i.test(u.hostname)) ||
        /\/(shop|store)(?:\/|$)/i.test(u.pathname);
    } catch (e) { return false; }
  }

  // 店铺名清洗：淘宝店铺页 title 常是「首页-某某旗舰店-淘宝网」，直接切第一段会拿到「首页」
  var SHOP_GENERIC = /^(首页|店铺首页|淘宝网|淘宝|天猫|我的淘宝|全部商品|全部宝贝|宝贝|搜索|登录|注册|购物车|商品详情|店铺)$/;
  function cleanShopName(raw) {
    var s = norm(raw || '');
    if (!s) return '';
    s = s.replace(/[【\[（(]\s*|\s*[】\]）)]/g, '');
    s = s.replace(/^(首页|店铺首页|全部商品|全部宝贝)\s*[-_|｜:：]\s*/, '');
    s = s.replace(/[-_|｜:：].*$/, '');                       // 去掉后缀段
    s = s.replace(/(淘宝网|天猫|淘宝|Tmall\.com|tmall|taobao).*$/i, '');
    s = s.replace(/^(首页|店铺首页)\s*[-_|｜:：]?\s*/, '');
    s = s.replace(/[\s]+/g, ' ').trim();
    if (s.length < 2 || s.length > 30) return '';
    if (SHOP_GENERIC.test(s)) return '';
    return s;
  }

  // 多来源找店名，按「像店名」的程度打分取最优
  function getStoreName(doc) {return JDList.name(doc);

    doc = doc || document;
    var cands = [];
    function push(v) { if (v) cands.push(v); }
    // 1) meta
    ['meta[name="shopName"]', 'meta[property="og:site_name"]', 'meta[name="shop_name"]'].forEach(function (sel) {
      var m = doc.querySelector(sel);
      if (m) push(m.getAttribute('content'));
    });
    // 2) 常见店名容器（含内部 logo 的 alt/title）
    var sels = ['[class*="shopName"]', '[class*="shop-name"]', '[class*="ShopName"]', '[class*="slogo"]',
      '.shop-name', '#shop-name', '[class*="shopTitle"]', '[class*="shopHeader"] [class*="name"]',
      '[class*="ShopHeader"] img', '[class*="shopHeader"] img'];
    sels.forEach(function (sel) {
      var els = doc.querySelectorAll(sel);
      for (var i = 0; i < els.length && i < 4; i++) {
        var el = els[i];
        if (el.tagName === 'IMG') { push(el.getAttribute('alt')); push(el.getAttribute('title')); continue; }
        push(norm(visText(el)));
        push(el.getAttribute('title'));
        var im = el.querySelector && el.querySelector('img');
        if (im) { push(im.getAttribute('alt')); push(im.getAttribute('title')); }
      }
    });
    // 3) 面包屑最后一项（通常是店名）
    var bcs = doc.querySelectorAll('[class*="breadcrumb"] a,[class*="crumb"] a,[class*="Breadcrumb"] a,[class*="breadcrumb"] span');
    if (bcs.length) push(norm(visText(bcs[bcs.length - 1])));
    // 4) document.title
    push(doc.title);

    var best = '', bestScore = -1;
    cands.forEach(function (c) {
      var n = cleanShopName(c);
      if (!n) return;
      var score = 0;
      if (/旗舰店|专营店|专卖店|官方店|企业店|工厂店|店$/.test(n)) score += 10;
      if (/[\u4e00-\u9fa5]/.test(n)) score += 2;
      if (n.length >= 3 && n.length <= 18) score += 3;
      if (n.length > 18) score -= 4;
      if (score > bestScore) { bestScore = score; best = n; }
    });
    return best;
  }

  // 淘宝所有店铺共用 shop.taobao.com，不能用 host 当店铺 ID
  function getStoreId(url, doc) {return JDList.shopId(url,doc);

    try {
      var u = new URL(url, location.href);
      if (!isStorePage(u.href)) return '';
      var q = u.searchParams.get('shopId') || u.searchParams.get('shop_id');
      if (q && /^\d+$/.test(q)) return u.hostname + '|' + q;
      var m = u.pathname.match(/(?:shop|store)[/=](\d{4,})/);
      if (m) return u.hostname + '|' + m[1];
      // 独立店铺子域名本身可标识店铺，不能依赖异步加载的页面标题。
      if (/^shop\d+\.taobao\.com$/i.test(u.hostname) ||
          (/\.tmall\.com$/i.test(u.hostname) && !/^(www|detail|login|cart|list|chaoshi)\./i.test(u.hostname)))
        {
          var existing = Object.keys(data.stores || {}).filter(function (id) {
            try { return new URL(data.stores[id].url).hostname === u.hostname; } catch (e) { return false; }
          });
          return existing.length === 1 ? existing[0] : u.hostname + '|host';
        }
      var seller = u.searchParams.get('sellerId') || u.searchParams.get('userId');
      if (seller && /^\d+$/.test(seller)) return u.hostname + '|seller:' + seller;
      var name = doc ? getStoreName(doc) : '';
      return name ? u.hostname + '|' + name : '';
    } catch (e) { return ''; }
  }
  function scanBelongsToPage() {
    return (fullRun.active || fullRun.paused) && fullRun.storeId === getStoreId(location.href, document);
  }

  /* ==================== 字段抽取 ==================== */
  var IGNORE_SELECTOR = '#tbmon-root,.tb-toast,script,style,noscript,[class*="recommend"],[class*="Recommend"],[class*="guessLike"],[class*="GuessLike"]';
  function ignoredNode(el) { return !!(el && el.closest && el.closest(IGNORE_SELECTOR)); }
  function pageText(root) {
    if (!root) return '';
    var copy = (root.body || root).cloneNode(true);
    copy.querySelectorAll(IGNORE_SELECTOR).forEach(function(el) { el.remove(); });
    return visText(copy);
  }
  function itemScope(root) {
    var selectors = ['[class*="ItemDetail--"]','[class*="ItemDetail_"]','#J_DetailMeta','.tb-item-info','.tb-detail-hd','main'];
    for (var i=0;i<selectors.length;i++) {
      var el = root.querySelector(selectors[i]);
      if (el && !ignoredNode(el) && el.querySelector('[class*="price"],[class*="Price"]')) return el;
    }
    return root;
  }
  function extractFields(root, url) {
    var doc = root.ownerDocument || document;
    var diag = { title: [], price: [], sales: [], promo: [], shop: [], img: [] };
    var f = { title: '', price: null, origPrice: null, salesNum: null, salesText: '', promo: '', shop: '', img: '' };

    root = itemScope(root);
    // 标题
    var titleSel = ['h1', 'h2[class*="title"]', '[class*="mainTitle"]', '[class*="itemTitle"]', '[class*="title"]', '[class*="Title"]'];
    for (var i = 0; i < titleSel.length; i++) {
      var els = root.querySelectorAll ? root.querySelectorAll(titleSel[i]) : [];
      for (var j = 0; j < els.length && j < 6; j++) {
        if (ignoredNode(els[j])) continue;
        var t = norm(visText(els[j]));
        if (t.length > 8 && t.length < 160) { diag.title.push({ src: titleSel[i], v: t }); }
      }
    }
    var ogTitle = metaContent(doc, ['og:title', 'twitter:title']);
    if (ogTitle) diag.title.push({ src: 'meta og:title', v: ogTitle });
    if (diag.title.length) {
      f.title = diag.title[0].v;
      // 优先用长度更接近商品标题的一条
      for (var k = 0; k < diag.title.length; k++) {
        if (diag.title[k].v.length >= 12 && diag.title[k].v.length <= 90) { f.title = diag.title[k].v; break; }
      }
    }

    // 价格：抓所有带 price 类/属性的元素
    var priceVals = [];
    var all = root.querySelectorAll ? root.querySelectorAll('*') : [];
    for (var n = 0; n < all.length; n++) {
      var el = all[n];
      if (ignoredNode(el)) continue;
      if (!classHit(el)) continue;
      var cls = String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '') + ' ' + (el.id || '');
      if (!/(price|price|cost|amount)/i.test(cls)) continue;
      var txt = norm(visText(el));
      if (!txt || txt.length > 60) continue;
      var v = parseMoney(txt);
      if (v && v > 0 && v < 1000000) priceVals.push({ src: cls.slice(0, 50), v: v, txt: txt });
    }
    var metaPrice = doc.querySelector('meta[itemprop="price"],meta[property="product:price:amount"]');
    if (metaPrice && parseFloat(metaPrice.content) > 0) priceVals.push({ src: 'meta price', v: parseFloat(metaPrice.content), txt: '' });
    // 不再用整页首个金额补价，避免推荐区和插件面板污染。
    diag.price = priceVals.slice(0, 12);
    if (priceVals.length) {
      var nums = priceVals.map(function (x) { return x.v; });
      f.price = metaPrice && parseFloat(metaPrice.content) > 0 ? parseFloat(metaPrice.content) : Math.min.apply(null, nums);
      f.origPrice = Math.max.apply(null, nums);
    }

    // 已售
    var bodyText = pageText(root);
    var sm = bodyText.match(/已售\s*([0-9]+(?:\.[0-9]+)?\s*(?:万|w|W)?\s*\+?)/i);
    if (sm) { f.salesText = '已售 ' + norm(sm[1]); f.salesNum = parseSales(f.salesText); diag.sales.push({ src: 'body 文本', v: f.salesText }); }
    for (var q = 0; q < all.length && diag.sales.length < 8; q++) {
      var e2 = all[q];
      if (ignoredNode(e2)) continue;
      var cls2 = String(e2.className && e2.className.baseVal !== undefined ? e2.className.baseVal : e2.className || '');
      if (!/(sales|sold|sell)/i.test(cls2)) continue;
      var tx = norm(visText(e2));
      if (/已售|付款|人付款/.test(tx) && tx.length < 50) diag.sales.push({ src: cls2.slice(0, 50), v: tx });
    }

    if (!sm) {
      sm = bodyText.match(/([0-9]+(?:\.[0-9]+)?\s*(?:万|w|W)?\s*\+?)\s*人付款/i);
      if (sm) { f.salesText = '已售 ' + norm(sm[1]); f.salesNum = parseSales(f.salesText); }
    }
    // 按促销标签抽取，不依赖正文是否保留换行。
    f.promo = extractPromo(root.body || root, bodyText);
    diag.promo = f.promo ? [{src:'商品区域标签',v:f.promo}] : [];

    // 店铺
    var shopSel = ['[class*="shopName"]', '[class*="shop-name"]', '[class*="slogo"]', 'a[href*="shop"]'];
    for (var a = 0; a < shopSel.length; a++) {
      var se = root.querySelectorAll ? root.querySelectorAll(shopSel[a]) : [];
      for (var b = 0; b < se.length && b < 4; b++) {
        var st = norm(visText(se[b]));
        if (!ignoredNode(se[b]) && cleanShopName(st)) {
          diag.shop.push({ src: shopSel[a], v: st });
        }
      }
    }
    if (diag.shop.length) f.shop = diag.shop[0].v;

    // 主图
    var ogImg = metaContent(doc, ['og:image', 'twitter:image']);
    if (usableImageURL(ogImg)) { f.img = usableImageURL(ogImg); diag.img.push({ src: 'meta og:image', v: ogImg.slice(0, 90) }); }
    if (!f.img) {
      var imgs = root.querySelectorAll ? root.querySelectorAll('img') : [];
      for (var c = 0; c < Math.min(imgs.length, 25); c++) {
        if (ignoredNode(imgs[c])) continue;
        var src = realImgSrc(imgs[c]);
        if (/alicdn|tbcdn/.test(src)) { f.img = src; diag.img.push({ src: 'img', v: src.slice(0, 90) }); break; }
      }
    }
    return { fields: f, diag: diag };
  }

  var BAD_TITLE = /当多个条件|筛选结果|交集|请选择|排序|升降序|温馨提示|小二|客服|登录|注册|我的淘宝|购物车|收藏夹|搜索|确定|取消|更多|查看全部|上一页|下一页|共\d+|件商品|^已售|^¥|^￥|^首页$|^全部$|^新品$|包邮|退换|赔付|模特\d*号|推荐商品|\d+号商品|^图片|^默认|^主图|^\d+$|^[¥￥\d.]+$/;

  function cardText(el) { return el ? norm(visText(el)) : ''; }

  // 促销标签抽取：京东把活动挂在价格下方的小标签里（超级立减、满X减Y、券后价…）
  var PROMO_RES = [
    /超级立减\s*\d+(?:\.\d+)?\s*元?/g,
    /官方立减\s*\d+(?:\.\d+)?\s*%?/g,
    /满\s*\d+\s*减\s*\d+/g,
    /直降\s*\d+(?:\.\d+)?\s*元/g,
    /券后\s*[¥￥]?\s*\d+(?:\.\d+)?/g,
    /买\s*\d+\s*送\s*\d+/g,
    /第\s*\d\s*件\s*(?:半价|立减|优惠)/g,
    /跨店满减/g,
    /百亿补贴/g,
    /限时秒杀/g
  ];
  function extractPromo(box, boxText) {
    var hits = [], seen = {};
    function add(s, idx) {
      s = norm(s || '').replace(/\s+/g, ' ');
      if (!s || s.length < 2 || s.length > 22) return;
      if (seen[s]) return;
      seen[s] = 1; hits.push({ s: s, i: typeof idx === 'number' ? idx : 9999 });
    }
    PROMO_RES.forEach(function (re) {
      var g = new RegExp(re.source, 'g');
      var m, cnt = 0;
      while ((m = g.exec(boxText)) && cnt < 2) { add(m[0], m.index); cnt++; }
    });
    // 元素级兜底：只有正则什么都没抓到时才用（否则会把整段标签原文重复塞一遍）
    if (!hits.length) {
      var els = box.querySelectorAll('[class*="promo"],[class*="Promo"],[class*="coupon"],[class*="Coupon"],[class*="discount"],[class*="Discount"],[class*="subsidy"],[class*="activity"],[class*="tag"],[class*="Tag"]');
      for (var i = 0; i < els.length && i < 12; i++) {
        var t = norm(visText(els[i]));
        if (!t || t.length > 24) continue;
        if (/超级立减|立减|满\d+减|直降|券后|补贴|半价|折扣/.test(t)) add(t, i);
      }
    }
    hits.sort(function (a, b) { return a.i - b.i; });
    return hits.slice(0, 4).map(function (x) { return x.s; }).join(' · ');
  }

  // 取图片的真实地址：优先懒加载属性，其次 srcset 最大倍率，最后才是 src
  var LAZY_ATTRS = ['data-src', 'data-ks-lazyload', 'data-lazy-src', 'data-lazyload', 'data-original', 'data-img', 'data-spm-src'];
  function usableImageURL(raw,allowData){
    if(typeof raw!=='string')return '';var value=raw.trim().replace(/&amp;/g,'&');
    if(allowData&&/^data:image\/(?:png|jpeg|webp|svg\+xml)[;,]/i.test(value))return value;
    if(!value||(!/^(?:https?:)?\/\//i.test(value)&&!/^\//.test(value)&&!/[.](?:jpg|jpeg|png|webp|avif)(?:[?#]|$)/i.test(value))||/^(?:data:|blob:|javascript:)/i.test(value)||/(?:placeholder|spacer|transparent|\/blank[._/-]|\/loading[._/-]|\/logo[._/-]|tps-|2-2\.png)/i.test(value))return '';
    try{var u=new URL(value,location.href);if(!/^https?:$/.test(u.protocol))return '';return u.href;}catch(err){return '';}
  }
  function realImgSrc(img) {
    if (!img || !img.getAttribute) return '';
    if(/^(?:淘宝|taobao|天猫|tmall)(?:网|logo|标志)?$/i.test(norm(img.getAttribute('alt')||'')))return '';
    var candidates=[];
    LAZY_ATTRS.concat(['data-lazy','data-url']).forEach(function(k){var v=usableImageURL(img.getAttribute(k));if(v)candidates.push(v);});
    var sets=[img.getAttribute('data-srcset'),img.getAttribute('srcset')];
    if(img.parentElement&&img.parentElement.tagName==='PICTURE')img.parentElement.querySelectorAll('source').forEach(function(el){sets.push(el.getAttribute('srcset'));});
    var sizes=[];sets.filter(Boolean).forEach(function(ss){ss.split(',').forEach(function(part){var m=part.trim().match(/^(\S+)(?:\s+(\d+(?:\.\d+)?)[wx])?$/);if(m){var u=usableImageURL(m[1]);if(u)sizes.push({u:u,n:Number(m[2])||1});}});});
    sizes.sort(function(a,b){return b.n-a.n;});sizes.forEach(function(v){candidates.push(v.u);});
    [img.currentSrc,img.getAttribute('src')].forEach(function(v){v=usableImageURL(v);if(v)candidates.push(v);});
    return candidates[0]||'';
  }
  function productImageCandidates(e){var values=[e.img].concat((e.snaps||[]).slice().reverse().map(function(v){return v.img;}),(e.detailArchive||{}).images||[]),seen=new Set();return values.map(function(v){return usableImageURL(v,true);}).filter(function(v){if(!v||seen.has(v))return false;seen.add(v);return true;}).slice(0,3);}
  function productImage(e,className){var urls=productImageCandidates(e);return urls.length?'<img class="tb-product-media '+(className||'')+'" src="'+esc(urls[0])+'" data-image-candidates="'+esc(JSON.stringify(urls))+'" alt="商品图片" referrerpolicy="no-referrer" decoding="async">':'<span class="tb-image-empty">暂无有效图片<br><small>可重新采集更新</small></span>';}
  // 缩略图升级成大图：xxx_90x90q50.jpg → xxx_960x960q50.jpg
  function upgradeImgSize(u) {
    if (!u) return u;
    if (/alicdn/.test(u) && /_\d{2,3}x\d{2,3}/.test(u)) {
      return u.replace(/_(\d{2,3})x(\d{2,3})(q\d+)?(\.(?:jpg|jpeg|png|webp))/i, function (m, w, h, q, ext) {
        if (parseInt(w, 10) >= 400) return m;
        return '_960x960' + (q || '') + ext;
      });
    }
    return u;
  }

  function extractCard(a) {
    var id = getItemId(a.href);
    if (!id) return null;
    var box = a;
    for (var up = 0; up < 5 && box.parentElement; up++) {
      var parent = box.parentElement;
      // 绝不把 body/html 当商品卡容器（否则整页文字都会被当成标题）
      if (!parent || parent === document.body || parent === document.documentElement) break;
      if (parent.id === 'tbmon-root' || (parent.closest && parent.closest('#tbmon-root'))) break;
      // 容器里如果出现了「指向不同商品」的链接，说明这是多卡容器，到此为止
      var plinks = parent.querySelectorAll('a[href*="item.htm"],a[href*="detail.tmall.com"]');
      if (plinks.length > 4) break;
      var pids = {}, pidCount = 0;
      for (var pk = 0; pk < plinks.length; pk++) {
        var pidv = getItemId(plinks[pk].href);
        if (pidv && !pids[pidv]) { pids[pidv] = 1; pidCount++; }
      }
      if (pidCount > 1) break;
      var ptxt = cardText(parent);
      // 容器文字超过 500 字基本可以确定不是单张商品卡
      if (ptxt.length > 500) break;
      box = parent;
      // 找到既有价格又有标题文字的容器就停（不要求已售，很多店不显示）
      if (/¥|￥/.test(ptxt) && ptxt.replace(/[¥￥\d.已售付款\+万]/g, '').length > 8) break;
    }
    // 榜单占位卡过滤：alt 是「榜单第X名商品」且盒子里只有 TOP 文字
    var firstImg = a.querySelector('img') || box.querySelector('img');
    var firstAlt = firstImg ? norm(firstImg.getAttribute('alt') || '') : '';
    if (/榜单第?\d*名?商品|TOP\d/.test(firstAlt)) return null;

    // 主图优选：找最大的那张（天猫卡片里第一张是主图，但 alt 常为空）
    var imgEl = null;
    var allImgs = box.querySelectorAll('img');
    var bestW = 0;
    for (var mi = 0; mi < allImgs.length; mi++) {
      var msrc = realImgSrc(allImgs[mi]);
      if (!msrc || !/alicdn/.test(msrc)) continue;
      // 排除缩略图、纯色占位图（tps- 开头的是图标）
      if (/tps-|_90x90|_60x60|2-2\.png/i.test(msrc)) continue;
      var mw = parseInt(allImgs[mi].getAttribute('width'), 10) || allImgs[mi].naturalWidth || 0;
      if (mw >= 100 && mw > bestW) { bestW = mw; imgEl = allImgs[mi]; }
    }
    if (!imgEl) {
      // 退一步：只要 alicdn 图就收（尺寸可以靠 upgradeImgSize 放大）
      for (var mi2 = 0; mi2 < allImgs.length; mi2++) {
        var s2 = realImgSrc(allImgs[mi2]);
        if (s2 && /alicdn/.test(s2) && !/tps-|2-2\.png/i.test(s2)) { imgEl = allImgs[mi2]; break; }
      }
    }
    if (!imgEl) imgEl = firstImg || box.querySelector('img');
    var cands = [];
    var titleEls = [];   // 高优先级：class 含 title/name 的元素
    var altCands = [];   // 次优先级：主图 alt
    if (firstImg) {
      var alt = norm(firstImg.getAttribute('alt') || '');
      if (alt && !BAD_TITLE.test(alt)) altCands.push(alt);
    }
    var candEls = box.querySelectorAll('a,div,span,h3,h4,p,[class*="title"],[class*="Title"],[class*="name"]');
    for (var j = 0; j < candEls.length && j < 60; j++) {
      var t = cardText(candEls[j]);
      if (t.length >= 3 && t.length <= 120 && !BAD_TITLE.test(t) &&
        !/^[¥￥\d.,\s]+$/.test(t) && !/已售|付款/.test(t) && /[\u4e00-\u9fa5A-Za-z]/.test(t)) {
        // 取去掉价格后的主体文字
        t = t.replace(/[¥￥]\s*\d+(?:\.\d+)?/g, '').trim();
        if (t.length < 3) continue;
        var cls = (candEls[j].className && candEls[j].className.toString()) || '';
        if (/title|Title|name/i.test(cls)) titleEls.push(t);
        else cands.push(t);
      }
    }
    // 分级取标题：标题类元素 > 其余文本里最长的 > 主图 alt（alt 常被截断，作兜底）
    function longest(arr) { return arr.length ? arr.slice().sort(function (x, y) { return y.length - x.length; })[0] : ''; }
    var title = longest(titleEls) || longest(cands) || longest(altCands);
    if (!title || BAD_TITLE.test(title) || title.length < 3) return null;

    var priceVals = [];
    // 价格：天猫把 ¥/整数/小数拆成多行，norm 后是「¥ 221 .51」，需拼回小数
    var boxText = cardText(box);
    var pm = boxText.match(/[¥￥]\s*(\d{1,6})\s*(\.\s*\d{1,2})?/);
    if (pm) {
      var pv = parseFloat(pm[1] + (pm[2] ? pm[2].replace(/\s/g, '') : ''));
      if (pv > 0 && pv < 1000000) priceVals.push(pv);
    }
    var nodes = box.querySelectorAll('*');
    for (var n = 0; n < nodes.length; n++) {
      var tx = cardText(nodes[n]);
      if (!tx || tx.length > 40) continue;
      var vm = tx.match(/[¥￥]\s*(\d{1,6})\s*(\.\s*\d{1,2})?/);
      if (vm) { var v = parseFloat(vm[1] + (vm[2] ? vm[2].replace(/\s/g, '') : '')); if (v > 0 && v < 1000000) priceVals.push(v); }
    }
    // 商品卡三件套：图 + 标题 + 价格。没有价格的基本是筛选面板/已选条件/占位链接
    // 例外：有独立标题元素且标题够长（预售、未上架商品），仍算商品
    if (!priceVals.length && !(titleEls.length && title.length >= 8)) return null;
    var price = priceVals.length ? Math.min.apply(null, priceVals) : null;
    var origPrice = priceVals.length ? Math.max.apply(null, priceVals) : null;
    var salesNum = null, salesText = '';
    // 天猫写法：「1万+人付款」/「已售 72」
    // 天猫写法「1万+人付款」；旧写法「已售 72」。先匹配「人付款」，避免把价格数字误当已售
    var sm = boxText.match(/([0-9]+(?:\.[0-9]+)?\s*(?:万|w|W)?\s*\+?)\s*人付款/i);
    if (!sm) sm = boxText.match(/已售\s*([0-9]+(?:\.[0-9]+)?\s*(?:万|w|W)?\s*\+?)/i);
    if (sm) {
      var rawNum = norm(sm[1]);
      // 统一存成「已售 N」，parseSales 只认这个格式
      salesText = '已售 ' + rawNum;
      salesNum = parseSales(salesText);
    }
    var img = realImgSrc(imgEl);
    // 保留页面原生图片地址，避免为每件商品额外请求960大图。
    if (img && img.indexOf('//') === 0) img = location.protocol + img;
    return { id: id, title: title.slice(0, 120), price: price, origPrice: origPrice,
      salesNum: salesNum, salesText: salesText, promo: extractPromo(box, boxText), img: img, url: a.href };
  }

  function extractStoreProducts(doc) {return JDList.cards(doc);

    var out = [];
    var links = doc.querySelectorAll('a[href*="item.htm"],a[href*="detail.tmall.com"]');
    var seen = {};
    for (var i = 0; i < links.length; i++) {
      // 跳过插件自己面板里的链接，避免把自己渲染的内容当商品采回来
      if (ignoredNode(links[i])) continue;
      if (!isItemPage(links[i].href)) continue;
      var it = extractCard(links[i]);
      if (!it || seen[it.id]) continue;
      seen[it.id] = 1;
      out.push(it);
    }
    return out;
  }

  /* ==================== 分组 / 链接解析 / 推送 ==================== */
  function groupList() {
    var g = data.groups || {};
    if (Array.isArray(g)) return g.filter(function (x) { return typeof x === 'string'; }); // 兼容早期数组格式
    return Object.keys(g);
  }

  function createGroup(name) {
    name = norm(name);
    if (!name || /^(?:__proto__|constructor|prototype)$/.test(name)) { toast('分组名无效'); return; }
    if (data.groups[name]) { toast('分组已存在'); return; }
    data.groups[name] = { name: name, created: Date.now() };
    saveData(); render(); toast('已建分组：' + name);
  }

  function assignGroup(kind, id, name, storeId) {
    if (kind === 'item' && data.items[id]) data.items[id].group = name;
    else if (kind === 'store' && data.stores[id]) data.stores[id].group = name;
    else if (kind === 'sp' && data.stores[storeId] && data.stores[storeId].products[id]) data.stores[storeId].products[id].group = name;

    saveData(); render();
  }

  // 从任意京东链接解析：返回 {type:'item'|'store', id, url}
  function parseLink(raw) {try{var j=new URL(/^https?:/i.test(raw)?raw:'https://'+raw);if(j.username||j.password||j.port)return null;var m=j.pathname.match(/^\/(\d+)\.html$/);if(j.hostname==='item.jd.com'&&m)return {type:'item',id:m[1],url:'https://item.jd.com/'+m[1]+'.html'};var sid=JDList.shopId(j.href,document);if(sid)return {type:'store',id:sid,url:j.origin+j.pathname};return null;}catch(e){return null;}

    if (!raw) return null;
    var s = norm(raw);
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    var u;
    try { u = new URL(s); } catch (e) { return null; }
    if (!/(^|\.)(taobao|tmall)\.com$/i.test(u.hostname)) return null;
    var id = getItemId(u.href);
    if (isItemPage(u.href)) return id ? { type: 'item', id: id, url: u.href } : null;
    // 店铺链接：优先 URL 参数里的 shopId/sellerId，其次路径数字，最后 host
    if (!isStorePage(u.href)) return null;
    var sid = getStoreId(u.href, null);
    if (!sid) return null;
    return { type: 'store', id: sid, url: u.href };
  }

  function pushNotify(changes) {
    if (!changes || !changes.length) return;
    if(!cfg.notify.desktop&&!cfg.notify.webhook)return;
    var notifyStamp=Date.now(),notifyKeys=[];
    data.notifyHistory=data.notifyHistory||{};
    changes=changes.filter(function(c){var rule=(data.storeRules||{})[c.storeId]||{},minutes=Number.isFinite(rule.cooldown)?rule.cooldown:60,key=JSON.stringify([c.storeId,c.targetId||c.who,c.field,c.from,c.to,c.text]),last=data.notifyHistory[key];if(last&&Date.now()-last<minutes*60000)return false;data.notifyHistory[key]=notifyStamp;notifyKeys.push(key);return true;});
    Object.keys(data.notifyHistory).forEach(function(k){if(Date.now()-data.notifyHistory[k]>7*86400000)delete data.notifyHistory[k];});
    if(!changes.length)return;
    saveData();
    var lines = changes.slice(0, 8).map(function (c) { return c.who + ' · ' + c.text; });
    var title = '京东监控：' + changes.length + ' 项异动';
    var body = lines.join('\n');
    var hook = cfg.notify.webhook;
    var type = cfg.notify.webhookType || 'wecom';
    var payload = type === 'feishu' ? {msg_type:'text',content:{text:title+'\n'+body}} :
      type === 'dingtalk' ? {msgtype:'text',text:{content:title+'\n'+body}} : {msgtype:'text',text:{content:title+'\n'+body}};
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) {
      if (cfg.notify.desktop || hook) extensionCall({type:'tbmon:notify',desktop:cfg.notify.desktop,title:title,body:body,webhook:hook,payload:payload}).catch(function(e){notifyKeys.forEach(function(k){if(data.notifyHistory[k]===notifyStamp)delete data.notifyHistory[k];});saveData();toast('推送失败：'+e.message);});
      return;
    }
    if (cfg.notify.desktop && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try { new Notification(title,{body:body}); } catch(e) { toast('桌面通知失败：'+e.message); }
    }
    if (hook && /^https:\/\//i.test(hook)) {
      fetch(hook,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}).then(function(response) {
        if (!response.ok) throw new Error('HTTP '+response.status);
        return response.json();
      }).then(function(r) { if (r.errcode || r.code || r.StatusCode) toast('机器人拒绝推送，请检查配置'); }).catch(function(e) { toast('推送失败：'+e.message+'；油猴版可能受跨域限制'); });
    }
  }

  // 按字段开关过滤异动
  function filterByWatch(a) {
    var w = cfg.watch;
    if (a.field === 'price'||a.field==='skuPrice') return w.price !== false;
    if(a.field==='comments')return w.comments!==false;
    if (a.field === 'sales') return w.sales !== false;
    if (a.field === 'promo') return w.promo !== false;
    if (a.field === 'title') return w.title !== false;
    if (a.field === 'new') return w.newItem !== false;
    if (a.field === 'off' || a.field === 'back') return w.offShelf !== false;
    return true;
  }

  /* ==================== diff ==================== */
  function diffSnap(prev, cur, entity) {
    var rule=(data.storeRules||{})[entity&&entity.storeId]||{};
    var amount=Number.isFinite(rule.amount)?rule.amount:cfg.priceThreshold;
    var percent=prev.price?Math.abs((cur.price-prev.price)/prev.price*100):null;
    var amountHit=Math.abs(prev.price-cur.price)>=amount;
    var percentHit=percent!==null&&percent>=(rule.percent||0);
    var priceHit=rule.mode==='percent'?percentHit:rule.mode==='both'?amountHit&&percentHit:rule.mode==='either'?amountHit||percentHit:amountHit;
    var out = [];
    if (prev.price != null && cur.price != null && prev.price !== cur.price && priceHit) {
      out.push({ field: 'price', text: '展示价 ' + prev.price + ' → ' + cur.price, from: prev.price, to: cur.price });
    }
    if (prev.salesNum != null && cur.salesNum != null) {
      var d = cur.salesNum - prev.salesNum;
      if (d !== 0 && Math.abs(d) >= (Number.isFinite(rule.sales)?rule.sales:cfg.salesThreshold)) {
        out.push({ field: 'sales', text: '已售 ' + prev.salesNum + ' → ' + cur.salesNum + '（' + (d > 0 ? '+' : '') + d + '）', from: prev.salesNum, to: cur.salesNum });
      }
    }
    if(prev.commentText&&cur.commentText&&prev.commentText!==cur.commentText)out.push({field:'comments',text:'评价展示变化：'+prev.commentText+' → '+cur.commentText+'（不是销量）',from:prev.commentText,to:cur.commentText});
    if (prev.promo && cur.promo && prev.promo !== cur.promo) {
      out.push({ field: 'promo', text: '促销变化：' + (prev.promo || '无') + ' → ' + (cur.promo || '无') });
    }
    if (prev.title && cur.title && prev.title !== cur.title) {
      out.push({ field: 'title', text: '标题变化：' + prev.title.slice(0, 30) + ' → ' + cur.title.slice(0, 30) });
    }
    return out.filter(filterByWatch);
  }

  function applySnap(entity, f, tag) {
    var snap = { t: f.observedAt || Date.now(), tag: tag || 'auto' };
    ['price', 'origPrice', 'salesNum', 'salesText', 'promo', 'title', 'img', 'commentText', 'page', 'scope', 'scopeKey','priceState','priceReason','regionalStockText'].forEach(function (k) { snap[k] = f[k]; });
    var prev = entity.snaps && entity.snaps.length ? entity.snaps[entity.snaps.length - 1] : null;
    var known = {};
    (entity.snaps || []).forEach(function(old) { Object.keys(old).forEach(function(k) { if (old[k] !== null && old[k] !== undefined && old[k] !== '') known[k] = old[k]; }); });
    var comparable=!snap.scopeKey||known.scopeKey===snap.scopeKey;var changes = prev&&comparable ? diffSnap(known, snap, entity) : [];
    if(prev&&comparable&&usableImageURL(known.img)&&usableImageURL(snap.img)&&canonicalImage(known.img)!==canonicalImage(snap.img))changes.push({field:'coverImage',text:'商品封面图链接发生变化',from:known.img,to:snap.img});
    entity.health={status:'success',lastAttempt:snap.t,lastSuccess:snap.t,scope:entity.kind==='storeProduct'?'列表卡片':'商品详情',reason:changes.length?'发现变化':'已检查，基础字段无变化'};
    if (!entity.snaps) entity.snaps = [];
    entity.snaps.push(snap);
    while (entity.snaps.length > cfg.keepSnaps) entity.snaps.shift();
    if (!entity.anomalies) entity.anomalies = [];
    changes.forEach(function (c) {
      c.t = snap.t;c.scopeKey=snap.scopeKey||null;
      c.label = (tag === 'manual' ? '手动重采' : '采集');
      c.who = entity.title || entity.name || entity.id;
      c.targetId=entity.id;c.storeId=entity.storeId||'';
      entity.anomalies.push(c);
      if (entity.anomalies.length > 500) entity.anomalies.shift();
    });
    if (f.title) entity.title = f.title;
    if (f.shop) entity.shop = f.shop;
    if (f.img) entity.img = f.img;
    return changes;
  }

  /* ==================== 采集入口 ==================== */
  var lastDiag = null;

  function failedAttempt(entity,reason,blocked){if(!entity||storageFailure)return;entity.health=Object.assign({},entity.health,{status:blocked?'blocked':'failed',lastAttempt:Date.now(),reason:reason});saveData();}
  var itemBusy=false;
  async function collectItem(manual,force,selectedEntity){ toast('京东商品详情与链接导入尚未适配；请在店铺列表页采集');return;if(itemBusy){toast('正在读取商品，请稍候');return;}itemBusy=true;try{return await collectItemOnce(manual,force,selectedEntity);}finally{itemBusy=false;}}
  async function collectItemOnce(manual, force, selectedEntity) { toast('京东商品详情与链接导入尚未适配；请在店铺列表页采集');return;
    if (!isItemPage(location.href)) { toast("请先打开商品详情页"); return; }
    if (collectionBlocked()){failedAttempt(isItemPage(location.href)?data.items[getItemId(location.href)]:data.stores[getStoreId(location.href,document)],'页面需要验证，已停止',true);toast('页面需要验证，请完成后手动继续');return;}
    if (storageFailure || dataResetBusy || fullBusy) { toast(storageFailure || '采集中或页面需要验证，请稍后操作'); return; }
    var url = location.href;
    var id = getItemId(url);
    if (!id) { toast('当前页没识别到商品 ID'); return; }
    if (!force && !manual && !cfg.autoOnLoad) return;
    if (!manual && !data.items[id]) return;
    var extracted = extractFields(document, url);
    if (!extracted.fields.title || extracted.fields.price == null) { failedAttempt(data.items[id],'主要字段未加载，保留旧快照');toast('商品主要字段未加载，未保存快照，请稍后重试'); return; }
    var p = selectedEntity || data.items[id];
    if(selectedEntity&&String(selectedEntity.id)!==id){toast("目标商品与当前页面不一致");return;}
    var isNew = !p;
    if (!p) {
      p = { id: id, kind: 'item', title: '', shop: '', url: url, img: '', snaps: [], anomalies: [] };
      data.items[id] = p;
    }
    var r = extracted;
    lastDiag = { url: url, diag: r.diag, fields: r.fields };
    var archive;try{archive=typeof chrome!=='undefined'&&chrome.runtime&&chrome.runtime.id?(await extensionCall({type:'tbmon:productData'})).product:tbmonReadPublicProduct();}catch(err){archive={images:[],skus:{},skuKnown:false,error:err.message};}
    if(location.href!==url||collectionBlocked()||storageFailure||dataResetBusy){toast('页面或采集状态已变化，本次未保存');return;}
    var live=selectedEntity?(data.stores[selectedEntity.storeId]||{products:{}}).products[id]:data.items[id];
    if(!live){toast('监控目标已变化，本次未保存');return;}p=live;
    var changes = applySnap(p, r.fields, manual ? 'manual' : 'auto');
    changes=changes.concat(applyDetailArchive(p,archive,manual?'manual':'auto'));
    p.url = url;
    saveData();
    try { await flushStorage(); } catch(e) { storageError(e.message); return; }
    render();
    if (changes.length) pushNotify(changes);
    toast(isNew ? '已加入单品监控 · 第 1 帧快照' : '快照已采集' + (changes.length ? ' · ' + changes.length + ' 项异动' : ' · 无异动'));
  }

  function ensureStore(sid) {
    var s = data.stores[sid];
    if (s) {
      var currentName = getStoreName(document);
      if (currentName) s.name = currentName;
      return { s: s, isNew: false };
    }
    var nm = getStoreName(document) || ('店铺 ' + sid.split('|').pop());
    s = { id: sid, kind: 'store', name: nm, url: location.href, products: {}, anomalies: [], snaps: [], lastCollect: 0 };
    data.stores[sid] = s;
    return { s: s, isNew: true };
  }

  // 把一批商品并入店铺，同时做差异（新增 / 下架 / 重现 / 字段变化）
  function mergeStoreProducts(s, products, tag, checkOffShelf, baseline) {
    var ids = {};
    var allChanges = [];
    var label = tag === 'manual' ? '手动采集' : '自动采集';
    // 首次采集只建基线，不产生任何异动（新增/下架都是噪声）
    var firstRun = !s.lastCollect || !!baseline;
    products.forEach(function (it) {
      ids[it.id] = 1;
      var e = s.products[it.id];
      if (!e) {
        e = { id: it.id, kind: 'storeProduct', title: it.title, url: it.url, img: it.img, snaps: [], anomalies: [], storeId: s.id };
        s.products[it.id] = e;
        if (!firstRun) {
          var na = { t: Date.now(), field: 'new', itemId:it.id, text: '首次发现：' + (it.title || it.id).slice(0, 24), label: label, who: s.name };
          if (filterByWatch(na)) s.anomalies.push(na);
          if (s.anomalies.length > 500) s.anomalies.shift();
          if (filterByWatch(na)) allChanges.push(na);
        }
      }
      if (e.offShelf) { e.offShelf = false; }
      e.lastSeen = it.observedAt || Date.now();
      allChanges = allChanges.concat(applySnap(e, it, tag));
    });
    // 只有全店跑完才能判下架；单页采集不能拿「本页没有」当「店里没有」
    if (checkOffShelf && !firstRun) {
      Object.keys(s.products).forEach(function (id) {
        var e = s.products[id];
        var a = null;
        if (ids[id]) {
          if (e.offShelf) {
            e.offShelf = false;
            a = { t: Date.now(), field: 'back', text: '重新出现：' + (e.title || id).slice(0, 24), label: label, who: s.name };
          }
        } else if (!e.offShelf) {
          e.offShelf = true;
          a = { t: Date.now(), field: 'off', text: '疑似下架：' + (e.title || id).slice(0, 24), label: label, who: s.name };
        }
        if (a) {
          s.anomalies.push(a);
          if (filterByWatch(a)) allChanges.push(a);
        }
      });
    }
    if (products.length) { s.lastCollect = Date.now(); s.health={status:'partial',lastAttempt:s.lastCollect,lastSuccess:s.lastCollect,scope:'当前识别到的列表商品',seenCount:products.length,reason:'局部覆盖，不代表全店'}; }
    return allChanges;
  }

  var jdPageBusy=false,jdLastCapture=null;
  async function collectStore(manual,force){if(!manual)return;if(fullBusy||storageFailure||dataResetBusy){toast(storageFailure||'已有任务正在处理，请稍候');return;}if(jdPageBusy){toast('正在读取当前页，请稍候');return;}jdPageBusy=true;try{return await collectStoreOnce(manual,force);}finally{jdPageBusy=false;}}
  async function collectStoreOnce(manual, force) {
    var initial=JDList.state(document,location.href);lastDiag={url:location.origin+location.pathname,fields:initial.products[0]||{},diag:{audit:initial.audit,storeId:initial.shopId}};
    if(!initial.shopId||!initial.page||!initial.products.length){toast('店铺列表或页码尚未加载完成，请稍后手动采集');return;}
    if(jdLastCapture&&Date.now()-jdLastCapture.at<15000){toast('刚刚采集过，请间隔15秒后再手动操作');return;}
    toast('正在确认当前页商品已加载稳定…');await sleep(1000);
    var ready=JDList.state(document,location.href);
    if(!initial.scope||!ready.scope||initial.scope.key!==ready.scope.key){toast('地区、筛选或排序发生变化，请确认页面稳定后重新采集');return;}
    if(initial.shopId!==ready.shopId||initial.fingerprint!==ready.fingerprint||ready.products.some(function(p){return !JDList.readable(p);})){toast('列表仍在变化或价格未加载，请等页面稳定后再采集');return;}

    if (!isStorePage(location.href)) { toast("请先打开店铺列表页"); return; }
    if (collectionBlocked()){failedAttempt(isItemPage(location.href)?data.items[getItemId(location.href)]:data.stores[getStoreId(location.href,document)],'页面需要验证，已停止',true);toast('页面需要验证，请完成后手动继续');return;}
    if (storageFailure || dataResetBusy || fullBusy) { toast(storageFailure || '采集中或页面需要验证，请稍后操作'); return; }
    var products = ready.products;products.forEach(function(p){p.scope=ready.scope;p.scopeKey=ready.scope.key;});
    if (!products.length) { failedAttempt(data.stores[getStoreId(location.href,document)],'没有识别到商品卡片，保留旧档案');toast('当前页没识别到商品卡片，试试「全店采集」'); return; }
    var sid = getStoreId(location.href, document);
    if (!sid) { toast("尚未识别到店铺身份，请等待店名加载后重试"); return; }
    if (!manual && !data.stores[sid]) return;
    var r = ensureStore(sid);
    var s = r.s;
    s.url = location.href;
    products[0].shop=s.name;lastDiag = {url:location.origin+location.pathname,fields:products[0],diag:{storeId:sid,count:products.length,audit:ready.audit}};
    var beforeIds = new Set(Object.keys(s.products));
    var changeCount = mergeStoreProducts(s, products, manual ? 'manual' : 'auto');
    var pageResult=recordResult(s,{kind:'page',page:ready.page,scope:ready.scope,audit:ready.audit,status:ready.audit.unresolved?'paused':'review',batchCount:products.length,runCount:products.length,batchIds:products.map(function(it){return it.id;}),runIds:products.map(function(it){return it.id;}),newCount:products.filter(function(it){return !beforeIds.has(it.id);}).length,changeCount:changeCount.length,reason:'第 '+ready.page+' 页：'+ready.audit.rawCount+' 张候选卡、'+ready.audit.parsedCount+' 条有效链接、未识别 '+ready.audit.unresolved+' 张；'+(ready.audit.unresolved?'覆盖不完整，已保留有效数据；':'当前页已保存；')+'不代表全店，评价不是销量',durationMs:0},!manual);
    saveData();
    try { await flushStorage(); } catch(e) { storageError(e.message); return; }
    jdLastCapture={at:Date.now(),page:ready.page};
    render();
    if(manual)await remindScanResult(pageResult);
    if (changeCount.length) pushNotify(changeCount);
    toast((r.isNew ? '已建目标店铺 · ' : '店铺快照已采集 · ') + products.length + ' 个商品' + (changeCount.length ? ' · ' + changeCount.length + ' 项异动' : ' · 无异动'));
  }

  function storeCounts(st) {
    var result = st.lastResult;
    return {
      batch: result && Number.isFinite(result.batchCount) ? result.batchCount : null,
      run: result && Number.isFinite(result.runCount) ? result.runCount : null,
      history: Object.keys(st.products || {}).length,
      at: result ? result.at : st.lastCollect,
      status: result ? result.status : 'legacy'
    };
  }
  function recordResult(st, result, quiet) {
    result.id = uid(); result.at = Date.now(); result.storeId = st.id; result.name = st.name;
    result.historyCount = Object.keys(st.products || {}).length;
    st.lastResult = result;
    var entries=(result.batchIds||[]).map(function(id){var e=st.products[id],snap=e&&(e.snaps||[]).slice(-1)[0];return e&&snap?{id:id,title:snap.title||e.title||'',price:snap.price,salesText:'',commentText:snap.commentText||'',observedAt:snap.t}:null;}).filter(Boolean);
    if(entries.length&&result.kind!=='scan'&&!(result.audit&&result.audit.unresolved)){st.comparisonRuns=st.comparisonRuns||[];st.comparisonRuns.push({id:result.id,at:result.at,storeId:st.id,scope:result.page?'第 '+result.page+' 页（当次实际观察商品）':'历史范围未标注',context:result.scope||null,scopeKey:result.page?'page:'+result.page+'|'+(result.scope?result.scope.key:'unknown'):null,entries:entries});st.comparisonRuns=st.comparisonRuns.slice(-10);}
    st.health=Object.assign({},st.health,{status:result.status==='error'?'failed':result.batchCount?'partial':'failed',lastAttempt:result.at,reason:result.reason,scope:'本批识别到的商品'});
    if(result.batchCount)st.health.lastSuccess=result.at;
    if (!quiet) data.activity.push(result);
    if (data.activity.length > 30) data.activity = data.activity.slice(-30);
    return result;
  }
  function saveJDRunComparison(st,run,complete){
    if(!st||run.dynamicPages&&Object.keys(run.dynamicPages).length||!Object.keys(run.ids||{}).length||Object.keys(run.partialPages||{}).length)return;
    var entries=Object.keys(run.ids).map(function(id){var e=st.products[id];if(!e)return null;var snap=(e.snaps||[]).find(function(v){return v.t>=run.startedAt;})||(e.snaps||[]).slice(-1)[0];return snap?{id:id,title:snap.title||e.title,price:snap.price,salesText:'',commentText:snap.commentText||'',observedAt:snap.t}:null;}).filter(Boolean);
    var pages=Object.keys(run.savedPages||{}).map(Number).sort(function(a,b){return a-b;});if(!pages.length)return;
    var id='jd-round-'+run.startedAt,scopeKey='pages:'+pages.join(',')+'|'+(run.scope?run.scope.key:'unknown');var r={id:id,at:Date.now(),storeId:st.id,scope:'本轮实际观察第 '+pages.join('、')+' 页'+(complete?'（已到末页）':'（中途暂停）')+'；非全店覆盖保证',scopeKey:scopeKey,context:run.scope||null,entries:entries};
    st.comparisonRuns=(st.comparisonRuns||[]).filter(function(v){return v.id!==id;});st.comparisonRuns.push(r);st.comparisonRuns=st.comparisonRuns.slice(-10);
  }
  function storeCountLabel(st) {
    var counts = storeCounts(st);
    return (counts.run == null ? '最近一轮 —' : '最近一轮 ' + counts.run + ' 件') + ' · 历史档案 ' + counts.history + ' 件';
  }
  async function remindScanResult(result) {
    view.noticeError = '';
    if (!cfg.notify.scanDesktop) return;
    var title = result.status === 'review' ? '本轮扫描已结束' : result.status === 'error' ? '采集异常中断' : '本批采集已暂停';
    var body = result.name + '：本批 ' + result.batchCount + ' 件，本轮去重 ' + result.runCount + ' 件。' + result.reason;
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) {
        await extensionCall({type:'tbmon:notify',desktop:true,title:title,body:body,requireInteraction:true});
      } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(title,{body:body,requireInteraction:true});
      }
    } catch(e) {
      // Notification failure never turns an already-saved collection into a failed collection.
      view.noticeError = '系统通知未显示：' + e.message + '。采集结果已保存在下方。';
    }
  }
  /* ===== 全店采集：滚动触发懒加载 + 翻页，直到没有新商品 ===== */
  var FULL_KEY = 'tbmon_v1_fullrun';
  function taskKey(sid) { return FULL_KEY + ':' + encodeURIComponent(sid || 'none'); }
  function loadTask(sid) {
    var old = readStore(FULL_KEY, {active:false});
    return readStore(taskKey(sid), old.storeId === sid ? old : {active:false});
  }
  var fullRun = loadTask(getStoreId(location.href, document));
  var fullBusy = false,jdControl=null,jdResumeRequested=false;
  function jdRunLog(event,detail){fullRun.logs=fullRun.logs||[];fullRun.logs.push({at:Date.now(),event:event,detail:detail||'',page:JDList.page(document),unique:Object.keys(fullRun.ids||{}).length});fullRun.logs=fullRun.logs.slice(-120);}
  function requestJDPause(reason){if(!fullBusy)return;fullRun.stopRequested=true;fullRun.reason=reason;fullRun.phase='stopping';if(jdControl)jdControl.pause(reason);jdRunLog('pause-request',reason);updateScanStatus();}
  document.addEventListener('visibilitychange',function(){if(fullBusy){updateScanStatus();}else{syncStorage();render();}});
  function renderJDAudit(audit){if(!audit)return '';return '<details class="tb-monitor-capabilities jd-audit"><summary>最近页识别检查：'+audit.rawCount+' 张候选卡 → '+audit.parsedCount+' 条有效链接</summary><p>同页重复 '+audit.duplicates+' 张 · 未识别 '+audit.unresolved+' 张 · 价格仍在加载 '+audit.loadingPrices+' 条 · 明确无报价 '+audit.unquotedPrices+' 条。</p>'+(audit.issues||[]).map(function(v){return '<p>第 '+v.position+' 张：'+esc(v.reason)+(v.id?'（链接ID '+esc(v.id)+'）':'')+'</p>';}).join('')+'</details>';}
  function renderJDReport(run){
    run=run||fullRun;if(!run.summary)return '';var summary=run.summary,pages=Object.keys(run.savedPages||{}).map(Number),upper=run.pageUpperBound,missing=[];if(upper&&upper<=1000)for(var i=1;i<=upper;i++)if(!pages.includes(i))missing.push(i);
    var context=run.scope;return '<details class="tb-monitor-capabilities jd-run-report"><summary>本轮采集报告'+(run.dynamicPages&&Object.keys(run.dynamicPages).length?'（商品集合发生变化）':summary.partial?'（仅升级后累计项）':'')+'</summary><p>起始第 '+(run.startPage||'—')+' 页 · 已保存 '+pages.length+' 页（'+JDScope.ranges(pages)+'） · 已观察 '+summary.observedCards+' 张卡（含重复） · 本轮去重 '+Object.keys(run.ids||{}).length+' 件</p><p>新增档案 '+summary.newArchives+' 件 · 价格变化 '+summary.priceChanges+' 条 · 评价变化 '+summary.commentChanges+' 条 · 主图变化 '+summary.imageChanges+' 条 · 标题变化 '+summary.titleChanges+' 条</p><p>评价未显示 '+summary.unknownComments+' 件 · 明确无报价 '+(summary.unquotedPrices==null?'旧版未统计':summary.unquotedPrices)+' 条；未知不记为0。待核对页：'+JDScope.ranges(Object.keys(run.partialPages||{}))+'。未记录的可见页码：'+(upper?JDScope.ranges(missing):'页码上限未知')+'。</p>'+(context?'<p>地区：'+esc(context.region)+'；排序：'+esc(context.sort)+'；'+esc(context.filterLabel)+'。未识别项需人工核对。</p>':'<p>旧任务没有采集范围记录。</p>')+(run.dynamicPages&&Object.keys(run.dynamicPages).length?'<p>第 '+JDScope.ranges(Object.keys(run.dynamicPages))+' 页商品集合变化：已保留历史并补存；本轮不生成范围对比，不保证完整覆盖。</p>':'')+'<p>'+esc(run.reason||'采集中')+'。到末页不等于已验证全店完整覆盖；新增档案不是确认上架。按链接ID去重，不等于商品款数或全部规格数。</p>'+renderJDAudit(run.lastAudit)+'<button class="tb-btn" data-act="exportRunReport">导出本轮报告</button></details>';
  }
  function renderJDRunLog(){var logs=fullRun.logs||[];return '<details class="tb-monitor-capabilities"><summary>本轮运行日志 · '+logs.length+' 条</summary><p>逐页保存、暂停原因和恢复记录；不是京东服务器风控日志。</p><button class="tb-btn" data-act="exportRunLog">导出本轮日志</button>'+(logs.length?'<div class="tb-table-wrap"><table><thead><tr><th>时间</th><th>页码</th><th>记录</th></tr></thead><tbody>'+logs.slice().reverse().map(function(r){return '<tr><td>'+nowStr(r.at)+'</td><td>'+(r.page||'—')+'</td><td>'+esc(r.detail||r.event)+'</td></tr>';}).join('')+'</tbody></table></div>':'<p>旧版本没有逐步运行日志，现有批次记录仍保留。</p>')+'</details>';}

  function persistTask() { return writeStore(taskKey(fullRun.storeId), fullRun); }
  async function extensionCall(message) {
    if (!(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id)) return {ok:true};
    return new Promise(function(resolve,reject) {
      chrome.runtime.sendMessage(message,function(result) {
        var error = chrome.runtime.lastError;
        if (error || !result || !result.ok) reject(new Error(error ? error.message : result && result.error || '扩展后台无响应'));
        else resolve(result);
      });
    });
  }
  async function flushStorage() { if (window.tbmonFlush) await window.tbmonFlush();if(storageFailure)throw new Error(storageFailure); }

  function findNextButton() {
    var sels = ['a[aria-label*="下一页"]', 'button[aria-label*="下一页"]', 'a[title*="下一页"]',
      '.ant-pagination-next', '.ui-pagination-next', '[class*="pagination-next"]', '[class*="page-next"]'];
    for (var i = 0; i < sels.length; i++) {
      var els = document.querySelectorAll(sels[i]);
      for (var j = 0; j < els.length; j++) {
        var e = els[j];
        var cls = String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || '');
        var label = (e.getAttribute('aria-label') || '') + ' ' + (e.title || '') + ' ' + cls + ' ' + visText(e);
        if (!/下一页|next/i.test(label)) continue;
        if (e.getAttribute('disabled') !== null || e.getAttribute('aria-disabled') === 'true' || /disabled/.test(cls)) continue;
        if (!e.getClientRects().length) continue;
        return e;
      }
    }
    return null;
  }

  /* 分屏滚动：一次一屏，让懒加载有机会触发。返回是否已经到底 */
  function scrollOneScreen() {
    var vh = window.innerHeight || 700;
    var stepPx = Math.round(vh * 0.8);
    var y = window.scrollY || window.pageYOffset || 0;
    var docH = Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
    var maxY = docH - vh;
    var innerMoved = 0;
    var cs = document.querySelectorAll('main,div,section,ul');
    var candidates = [];
    for (var i=0;i<cs.length;i++) {
      var c = cs[i];
      if (ignoredNode(c) || c.clientHeight < 200 || c.scrollHeight <= c.clientHeight+100) continue;
      var style = getComputedStyle(c);
      if (!/auto|scroll/.test(style.overflowY) || !c.getClientRects().length) continue;
      if (!c.querySelector('a[href*="item.htm"],a[href*="detail.tmall.com"]')) continue;
      candidates.push(c);
    }
    candidates.sort(function(a,b) { return b.clientHeight*b.clientWidth-a.clientHeight*a.clientWidth; });
    if (candidates.length) {
      var container = candidates[0], limit = container.scrollHeight-container.clientHeight;
      if (container.scrollTop < limit-4) {
        container.scrollTop = Math.min(container.scrollTop+Math.round(container.clientHeight*0.8),limit);
        return false;
      }
      return true;
    }
    var atBottom = y >= maxY - 4;
    if (!atBottom && maxY > 0) { try { window.scrollTo(0, Math.min(y + stepPx, maxY)); } catch (e) { } }
    else if (maxY <= 0) { try { window.scrollTo(0, docH); } catch (e) { } }
    return atBottom;
  }

  /* 等当前页面图片加载完：全部 complete 或 3 秒超时或连续 5 次无变化 */
  function waitImages(maxMs) {
    maxMs = maxMs || 3000;
    return new Promise(function (resolve) {
      var t0 = Date.now(), last = -2, stall = 0;
      var timer = setInterval(function () {
        var imgs = document.images, pending = 0;
        for (var i = 0; i < imgs.length; i++) { if (!imgs[i].complete) pending++; }
        if (pending === 0 || Date.now() - t0 > maxMs) { clearInterval(timer); resolve(); return; }
        if (pending === last) stall++; else { stall = 0; last = pending; }
        if (stall >= 3) { clearInterval(timer); resolve(); }
      }, 200);
    });
  }

  function doScroll() {
    try { window.scrollTo(0, document.body.scrollHeight); } catch (e) { }
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // 验证出现时只暂停，不重试、不点击验证组件。
  function collectionBlocked() {
    if (/captcha|punish|_____tmd_____/i.test(location.href)) return true;
    var gates = document.querySelectorAll('#nc_1_wrapper,#baxia-dialog-content,iframe[src*="captcha"],iframe[src*="punish"]');
    for (var i=0;i<gates.length;i++) if (gates[i].getClientRects().length && getComputedStyle(gates[i]).visibility !== 'hidden') return true;
    var text = pageText(document).slice(0,200000);
    return /拖动滑块|访问过于频繁|访问受限|操作过于频繁|请完成验证|请先完成安全验证/.test(text);
  }

  async function collectStoreFull(opts){
    if(fullBusy&&jdControl&&jdControl.reason){jdResumeRequested=true;toast('正在保存暂停进度，保存后将继续采集');updateScanStatus();return;}
    if(fullBusy||jdPageBusy||storageFailure||dataResetBusy){toast(storageFailure||'已有采集任务，请稍候');return;}
    var sid=getStoreId(location.href,document);if(!sid||collectionBlocked()){toast('请在正常显示商品的京东店铺页开始');return;}if(!JDList.page(document)||!(document.querySelector('.J-goods-list li.gl-item')||JDList.modern(document))){toast('请打开店内商品列表，等商品和页码显示后再开始；活动首页不参与采集');return;}
    fullBusy=true;jdControl=JDPager.createControl(sleep);var control=jdControl;var leased=false,lastResult=null,runResult;
    try{
      await extensionCall({type:'tbmon:lease',action:'acquire'});leased=true;await flushStorage();
      var stored=loadTask(sid);var resume=stored.storeId===sid&&(stored.active||stored.paused)&&stored.jdPager;
      fullRun=resume?stored:{active:true,paused:false,storeId:sid,ids:{},savedPages:{},startedAt:Date.now(),jdPager:true};
      var currentScope=JDScope.read(document,location.href);var currentPage=JDList.page(document);
      if(resume&&!fullRun.scope&&Object.keys(fullRun.savedPages||{}).length){fullRun.active=false;fullRun.paused=true;fullRun.reason='旧版本任务没有范围记录，请结束本轮后重新开始；已保存档案保留';await persistTask();toast(fullRun.reason);return;}
      if(resume&&fullRun.scope&&fullRun.scope.key!==currentScope.key){fullRun.active=false;fullRun.paused=true;fullRun.reason='采集范围变化，已保留原进度；请恢复原地区/筛选/排序，或结束本轮再开始';jdRunLog('scope-mismatch',fullRun.reason);await persistTask();toast(fullRun.reason);return;}
      if(resume){var target=JDScope.resumeTarget(fullRun,currentPage);if(!target.ok){fullRun.active=false;fullRun.paused=true;fullRun.reason=target.reason;jdRunLog('resume-page',target.reason);await persistTask();toast(target.reason);return;}}
      fullRun.scope=fullRun.scope||currentScope;fullRun.startPage=fullRun.startPage||currentPage;fullRun.pageUpperBound=fullRun.pageUpperBound||JDScope.upperBound(document);
      fullRun.partialPages=fullRun.partialPages||{};
      fullRun.summary=fullRun.summary||{partial:!!resume,observedCards:0,newArchives:0,priceChanges:0,commentChanges:0,imageChanges:0,titleChanges:0,unknownComments:0,unquotedPrices:0};if(fullRun.summary.unquotedPrices==null)fullRun.summary.unquotedPrices=0;
      fullRun.active=true;fullRun.paused=false;fullRun.stopRequested=false;fullRun.phase='running';fullRun.reason='正在滚动加载并确认当前页商品与价格';jdRunLog(resume?'resume':'start',resume?'从已保存进度继续':'开始自动翻页采集');
      var st=data.stores[sid]||null;if(fullRun.baseline==null)fullRun.baseline=!st||!st.lastCollect;render();await persistTask();
      fullRun.template=JDList.modern(document)?'scroll':'paged';
      function stopReason(){if(control.reason)return control.reason;if(fullRun.stopRequested)return '已手动暂停；已保存数据保留';if(collectionBlocked())return '出现验证或访问限制，已暂停；请处理后手动继续';if(getStoreId(location.href,document)!==sid)return '店铺已变化，已暂停';if(storageFailure)return storageFailure;if(fullRun.scope&&JDScope.read(document,location.href).key!==fullRun.scope.key)return '地区、筛选或排序条件变化，已暂停';return '';}
      runResult=await JDPager.run({scroll:JDList.modern(document)?async function(){var nodes=document.querySelectorAll('.J_ProductWrapper .J_ProductItem[data-skuid]');var last=nodes[nodes.length-1];if(last)last.scrollIntoView({block:'end',behavior:'instant'});window.scrollBy(0,600);}:null,scrollEnd:function(){return Array.from(document.querySelectorAll('.shopx_CpNdTg,.shopx_O1VcWW')).some(function(e){return e.getClientRects().length&&/没有更多|全部加载|到底了/.test(e.textContent);});},shopId:sid,scopeKey:fullRun.scope.key,saved:fullRun.savedPages||{},read:function(){return JDList.state(document,location.href);},next:function(){return JDList.next(document);},click:function(e){JDList.clickNext(e);},sleep:control.wait,stop:stopReason,prepare:async function(check){var cards=Array.from(document.querySelectorAll('.J-goods-list li.gl-item'));for(var i=0;i<cards.length;i+=4){check();if(cards[i].scrollIntoView)cards[i].scrollIntoView({block:'center',behavior:'instant'});await control.wait(1200);}check();},
        onState:async function(reason){var pending=reason.match(/^正在加载第 (\d+) 页/);if(pending)fullRun.pendingPage=Number(pending[1]);fullRun.reason=reason;jdRunLog('state',reason);await persistTask();await extensionCall({type:'tbmon:lease',action:'acquire'});updateScanStatus();},
        onRevisit:async function(state,before,after){var previous;try{previous=JSON.parse(before);}catch(e){throw Error('旧页断点格式异常，请导出日志后检查');}if(!Array.isArray(previous))throw Error('旧页断点格式异常，请导出日志后检查');var current=state.products.map(function(p){return p.id;});if(state.template==='scroll'&&previous.every(function(id){return current.includes(id);}))return;fullRun.dynamicPages=fullRun.dynamicPages||{};fullRun.dynamicPages[state.page]={at:Date.now(),previousIds:previous,currentIds:current,added:current.filter(function(id){return !previous.includes(id);}),missing:previous.filter(function(id){return !current.includes(id);})};fullRun.summary.partial=true;if(st)st.comparisonRuns=(st.comparisonRuns||[]).filter(function(r){return r.id!=='jd-round-'+fullRun.startedAt;});jdRunLog('page-revisit','第 '+state.page+' 页商品集合变化，保留旧记录并补存当前可见商品；本轮不生成范围对比');await persistTask();},
        onPage:async function(state){
          var problem=stopReason();if(problem)throw Error(problem);
          if(!st){st=ensureStore(sid).s;st.url=location.href;}
          var fresh=state.products.filter(function(p){return !fullRun.ids[p.id];});var newArchives=fresh.filter(function(p){return !st.products[p.id];}).length;
          var changes=mergeStoreProducts(st,fresh,'manual',false,fullRun.baseline);
          state.products.forEach(function(p){fullRun.ids[p.id]=true;});
          fullRun.currentPage=state.page;fullRun.lastPageCount=state.products.length;fullRun.pendingPage=null;fullRun.pageUpperBound=Math.max(fullRun.pageUpperBound||0,state.pageUpperBound||0)||null;fullRun.summary.observedCards+=state.audit?state.audit.rawCount:state.products.length;fullRun.summary.newArchives+=newArchives;fullRun.summary.unquotedPrices+=fresh.filter(function(p){return p.priceState==='no-quote';}).length;fullRun.lastAudit=state.audit||null;fullRun.summary.unknownComments+=fresh.filter(function(p){return !p.commentText;}).length;changes.forEach(function(a){var k={price:'priceChanges',comments:'commentChanges',coverImage:'imageChanges',title:'titleChanges'}[a.field];if(k)fullRun.summary[k]++;});
          lastResult=recordResult(st,{kind:'scan',status:'running',batchCount:fresh.length,observedCount:state.products.length,runCount:Object.keys(fullRun.ids).length,batchIds:fresh.map(function(p){return p.id;}),runIds:Object.keys(fullRun.ids),changeCount:changes.length,scope:fullRun.scope,reason:'第 '+state.page+' 页已保存；自动翻页进行中',durationMs:Date.now()-fullRun.startedAt});
          saveData();await flushStorage();
          fullRun.savedPages=fullRun.savedPages||{};if(state.audit&&state.audit.unresolved){fullRun.partialPages[state.page]=state.audit;fullRun.pendingPage=state.page;}else{fullRun.savedPages[state.page]=JDPager.ids(state);delete fullRun.partialPages[state.page];}await persistTask();await flushStorage();
          jdRunLog(state.audit&&state.audit.unresolved?'page-partial':'page-saved','第 '+state.page+' 页'+(state.audit&&state.audit.unresolved?'覆盖不完整，已保留有效数据':'已保存')+'；本页识别 '+state.products.length+' 条链接，本轮去重 '+Object.keys(fullRun.ids).length+' 件');await persistTask();if(changes.length)pushNotify(changes);updateScanStatus();
        }});
      if(runResult.error||runResult.partial){var failedState=JDList.state(document,location.href);if(failedState.shopId===sid&&failedState.scope.key===fullRun.scope.key&&failedState.page&&failedState.audit&&(failedState.audit.unresolved||failedState.audit.loadingPrices||failedState.audit.excludedHidden)){fullRun.lastAudit=failedState.audit;fullRun.partialPages[failedState.page]=failedState.audit;fullRun.pendingPage=failedState.page;}}
      fullRun.savedPages=runResult.saved;fullRun.active=false;fullRun.paused=!runResult.complete;fullRun.phase=runResult.complete?'review':'paused';fullRun.reason=runResult.reason;fullRun.cooldownUntil=0;jdRunLog(runResult.complete?'complete':'paused',runResult.reason);
      if(!lastResult&&st&&st.lastResult&&st.lastResult.status==='running')lastResult=st.lastResult;
      saveJDRunComparison(st,fullRun,runResult.complete);if(st){st.lastRunReport=JSON.parse(JSON.stringify({startedAt:fullRun.startedAt,finishedAt:Date.now(),phase:fullRun.phase,reason:fullRun.reason,scope:fullRun.scope,startPage:fullRun.startPage,savedPages:Object.keys(fullRun.savedPages),pageUpperBound:fullRun.pageUpperBound,partialPages:fullRun.partialPages||{},lastAudit:fullRun.lastAudit||null,unique:Object.keys(fullRun.ids).length,summary:fullRun.summary}));saveData();}
      if(lastResult){lastResult.status=runResult.complete?'review':'paused';lastResult.reason=runResult.reason;lastResult.runCount=Object.keys(fullRun.ids).length;saveData();}
      await persistTask();await flushStorage();if(lastResult)await remindScanResult(lastResult);toast(runResult.reason+' · 本轮去重 '+Object.keys(fullRun.ids).length+' 件');
    }catch(e){fullRun.active=false;fullRun.paused=true;fullRun.phase='paused';fullRun.reason='采集中断：'+e.message;jdRunLog('error',fullRun.reason);try{await persistTask();await flushStorage();}catch(err){storageError(err.message);}toast(fullRun.reason);}
    finally{if(leased)try{await extensionCall({type:'tbmon:lease',action:'release'});}catch(e){}fullBusy=false;jdControl=null;var resumeAgain=jdResumeRequested&&!storageFailure&&getStoreId(location.href,document)===sid;jdResumeRequested=false;render();if(resumeAgain)collectStoreFull();}
  }

  function collectCurrent(manual, force) {if(!manual)return;return collectStore(true,force);
    if (!manual && (!cfg.enabled || !cfg.autoOnLoad || document.hidden || scanBelongsToPage())) return;
    if (isItemPage(location.href)) collectItem(manual, force);
    else if (isStorePage(location.href)) collectStore(manual, force);
    else toast('当前不是商品页/店铺页；可用「全店采集」手动抓整页商品');
  }

  /* ==================== UI ==================== */
  var CSS = [
    '@media(max-width:900px){#tbmon-root .tb-big-top{flex-wrap:wrap}#tbmon-root .tb-big-side{width:180px;min-width:180px}#tbmon-root .tb-big-stats{display:none}}',
    '#tbmon-root:not(.big){width:min(468px,calc(100vw - 24px));right:12px}#tbmon-root .tb-big-content{min-width:0}#tbmon-root .tb-ttl{overflow-wrap:anywhere}',
    '#tbmon-root{position:fixed;right:16px;top:88px;width:468px;max-height:calc(100vh - 110px);z-index:2147483600;font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;color:#171717}',
    '#tbmon-root *{box-sizing:border-box}',
    '#tbmon-fab{position:absolute;right:0;top:0;background:#ea580c;color:#fff;border-radius:16px;padding:7px 16px;font-size:13px;font-weight:600;letter-spacing:.5px;cursor:pointer;box-shadow:0 2px 12px rgba(234,88,12,.4);border:2px solid #fff;user-select:none}',
    '#tbmon-panel{background:#fff;border:1px solid #e5e5e5;border-radius:10px;box-shadow:0 8px 32px rgba(0,0,0,.12);margin-top:34px;display:flex;flex-direction:column;overflow:hidden}',
    '#tbmon-root.closed #tbmon-panel{display:none}',
    /* 大屏模式 */
    '#tbmon-root.big{position:fixed;inset:0;width:auto;max-height:none;right:0;top:0;z-index:2147483600}',
    '#tbmon-root.big #tbmon-fab{display:none}',
    '#tbmon-root.big #tbmon-panel{margin:0;border:0;border-radius:0;height:100vh;max-height:100vh;box-shadow:none}',
    '.tb-big{display:flex;flex-direction:column;height:100vh;background:#fff}',
    '.tb-big-top{display:flex;align-items:center;gap:14px;padding:10px 18px;border-bottom:1px solid #e5e5e5;background:#fbfbfd;flex-shrink:0}',
    '.tb-big-top h1{font-size:15px;margin:0;font-weight:600;white-space:nowrap}',
    '.tb-big-top .ver{font-size:11px;color:#737373}',
    '.tb-big-top .ops{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}',
    '.tb-big-stats{display:flex;gap:6px}',
    '.tb-big-stats div{background:#fff;border:1px solid #e5e5e5;border-radius:5px;padding:3px 10px;text-align:center;min-width:58px}',
    '.tb-big-stats b{display:block;font-size:15px}',
    '.tb-big-stats i{font-style:normal;font-size:10px;color:#737373}',
    '.tb-big-report{padding:8px 18px;border-bottom:1px solid #f0f0f0;background:#fff7f3;flex-shrink:0;max-height:96px;overflow:auto}',
    '.tb-big-report .rep-hd{font-size:11px;color:#ea580c;font-weight:600;margin-bottom:5px}',
    '.tb-big-report .rep-item{display:inline-block;background:#fff;border:1px solid #ffd9c7;border-radius:4px;padding:3px 8px;margin:0 6px 4px 0;font-size:11px;cursor:pointer}',
    '.tb-big-main{display:flex;flex:1;min-height:0}',
    '.tb-big-side{width:210px;flex-shrink:0;border-right:1px solid #e5e5e5;padding:12px;overflow:auto;background:#fbfbfd;min-height:0;max-height:calc(100vh - 170px)}',
    '.tb-big-content{flex:1;overflow:auto;padding:14px 18px;min-width:0;min-height:0;max-height:calc(100vh - 170px)}',
    '.tb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}',
    '.tb-gcard{border:1px solid #e5e5e5;border-radius:8px;overflow:hidden;background:#fff;cursor:pointer;transition:border-color .15s;display:flex;flex-direction:column;height:100%;box-sizing:border-box}',
    '.tb-gcard:hover{border-color:#ea580c}',
    '.tb-gcard.hot{border-left:3px solid #ea580c}',
    '.tb-gcard img{width:100%;height:auto;aspect-ratio:1/1;min-height:110px;object-fit:contain;background:#fff;display:block}',
    '.tb-gcard>[data-detail]{flex:1;display:flex;flex-direction:column;min-height:0}',
    '.tb-gcard .gc-body{padding:8px;flex:1;display:flex;flex-direction:column}',
    '.tb-gcard .gc-ttl{font-size:12px;line-height:1.4;height:34px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}',
    '.tb-gcard .gc-price{color:#ea580c;font-weight:600;font-size:15px;margin-top:4px}',
    '.tb-gcard .gc-meta{font-size:11px;color:#737373;margin-top:auto;padding-top:2px;display:flex;justify-content:space-between}',
    '.tb-gcard .gc-foot{display:flex;gap:4px;padding:0 8px 8px;flex-shrink:0}',
    '.tb-gcard .gc-promo{align-self:flex-start;background:#fff2e8;color:#ea580c;border-radius:3px;padding:1px 5px;font-size:10px;margin-top:4px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.tb-img-broken{width:64px;height:64px;border-radius:5px;background:#fafafa;color:#c4c4c4;font-size:9px;display:flex;align-items:center;justify-content:center;flex-shrink:0}',
    '.gc-noimg{width:100%;aspect-ratio:1/1;min-height:110px;display:flex;align-items:center;justify-content:center;color:#c4c4c4;font-size:11px;background:#fafafa}',
    '.rep-fold{display:flex;align-items:center;gap:8px;cursor:pointer;user-select:none}',
    '.rep-fold .rep-cnt{font-size:11px;color:#737373;font-weight:400}',
    '.tb-big-report.collapsed{max-height:none;overflow:hidden}',
    '.tb-big-report.collapsed .rep-body{display:none}',
    '.tb-big-report .rep-body{display:flex;flex-wrap:wrap}',
    '.gc-btn,.gc-link,.gc-tag{flex:1;border:1px solid #e5e5e5;background:#fff;border-radius:4px;padding:4px 2px;font-size:10px;text-align:center;cursor:pointer;color:#525252}',
    '.gc-btn:hover{border-color:#ea580c;color:#ea580c}',
    '.gc-link{flex:none;padding:4px 6px;color:#737373}',
    '.gc-tag{background:#fafafa;color:#a3a3a3;cursor:default}',
    '.gbadge{display:inline-block;border:1px solid #e5e5e5;border-radius:10px;padding:2px 8px;margin:0 4px 4px 0;font-size:11px;cursor:pointer;background:#fff}',
    '.gbadge:hover{border-color:#ea580c;color:#ea580c}',
    '.tb-big-side .tb-card{padding:7px;margin-bottom:6px}',
    '.tb-big-side .tb-group{margin:10px 0 5px}',
    '.tb-big-side .tb-group:first-child{margin-top:0}',
    '.tb-big-side .tb-ttl{font-size:11px}',
    '.tb-hd{padding:12px 14px;border-bottom:1px solid #eee;display:flex;justify-content:space-between;align-items:center}',
    '.tb-hd b{font-size:15px}',
    '.tb-hd span{font-size:11px;color:#737373}',
    '.tb-stats{display:flex;gap:8px;padding:10px 14px;border-bottom:1px solid #f0f0f0}',
    '.tb-stat{flex:1;background:#fafafa;border-radius:6px;padding:6px 8px;text-align:center}',
    '.tb-stat b{display:block;font-size:16px}',
    '.tb-stat i{font-style:normal;font-size:11px;color:#737373}',
    '.tb-ops{display:flex;gap:6px;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid #f0f0f0}',
    '.tb-btn{border:1px solid #d4d4d4;background:#fff;color:#262626;border-radius:5px;padding:5px 9px;font-size:12px;cursor:pointer}',
    '.tb-btn:hover{border-color:#ea580c;color:#ea580c}',
    '.tb-btn.pri{background:#ea580c;border-color:#ea580c;color:#fff}',
    '.tb-btn.pri:hover{opacity:.88;color:#fff}',
    '.tb-tabs{display:flex;gap:4px;padding:8px 14px;border-bottom:1px solid #f0f0f0}',
    '.tb-tab{border:0;background:transparent;padding:5px 9px;border-radius:5px;cursor:pointer;color:#525252;font-size:12px}',
    '.tb-tab.on{background:#fff2e8;color:#ea580c;font-weight:600}',
    '.tb-body{overflow:auto;padding:10px 14px 16px;flex:1}',
    '.tb-search{width:100%;border:1px solid #e5e5e5;border-radius:5px;padding:6px 9px;font-size:12px;margin-bottom:10px;outline:none}',
    '.tb-group{font-size:11px;color:#737373;margin:10px 0 6px;display:flex;justify-content:space-between}',
    '.tb-card{border:1px solid #e5e5e5;border-radius:7px;padding:9px;margin-bottom:7px;cursor:pointer;background:#fff}',
    '.tb-card:hover{border-color:#ea580c}',
    '.tb-card.hot{border-left:3px solid #ea580c}',
    '.tb-ttl{font-size:12px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '.tb-meta{font-size:11px;color:#737373;margin-top:4px;display:flex;gap:8px;flex-wrap:wrap}',
    '.tb-badge{background:#fff2e8;color:#ea580c;border-radius:3px;padding:0 5px;font-size:10px}',
    '.tb-day{font-size:11px;color:#737373;margin:10px 0 5px;font-weight:600}',
    '.tb-alert{border-left:3px solid #ea580c;background:#fff7f3;padding:6px 9px;border-radius:0 5px 5px 0;font-size:11px;margin-bottom:5px;cursor:pointer}',
    '.tb-empty{color:#a3a3a3;text-align:center;padding:26px 8px;font-size:12px}',
    '.tb-detail-hd{display:flex;gap:8px;align-items:flex-start;margin-bottom:10px}',
    '.tb-detail-hd img{width:64px;height:64px;object-fit:contain;border-radius:5px;background:#fafafa;flex-shrink:0}',
    '.tb-fields{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0}',
    '.tb-field{background:#fafafa;border-radius:5px;padding:6px 8px}',
    '.tb-field i{font-style:normal;color:#737373;font-size:10px;display:block}',
    '.tb-field b{font-size:13px}',
    '.tb-change{background:#fff1f0;border:1px solid #ffccc7;border-radius:5px;padding:8px;margin:8px 0;font-size:11px}',
    '.tb-change.red{color:#c0261a}',
    '.tb-spark{width:100%;height:64px;background:#fafafa;border-radius:5px;margin:8px 0}',
    'table.tb-tb{width:100%;border-collapse:collapse;font-size:11px}',
    'table.tb-tb th,table.tb-tb td{border-bottom:1px solid #eee;padding:4px;text-align:left;white-space:nowrap}',
    'table.tb-tb th{color:#737373;font-weight:500}',
    '.tb-scroll{overflow-x:auto}',
    '.tb-set{background:#fafafa;border-radius:6px;padding:8px;margin-bottom:10px;font-size:11px}',
    '.tb-adv-page{max-width:760px;margin:0 auto;padding:22px 24px 48px;overflow:auto;flex:1;min-height:0;width:100%;box-sizing:border-box}',
    '.tb-adv-hd{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding-bottom:14px;border-bottom:1px solid #e5e5e5}',
    '.tb-adv-hd h2{font-size:15px;margin:0;font-weight:600}',
    '.tb-adv-hd p{font-size:11px;color:#737373;margin:4px 0 0}',
    '.tb-adv-sec{padding:16px 0;border-bottom:1px solid #f0f0f0}',
    '.tb-adv-sec:last-child{border-bottom:none}',
    '.tb-adv-sec>h3{font-size:12px;font-weight:600;margin:0 0 3px;color:#111}',
    '.tb-adv-sec>p{font-size:11px;color:#8c8c8c;margin:0 0 9px}',
    '.tb-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '.tb-adv-sec .tb-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '.tb-inp{border:1px solid #ddd;border-radius:4px;padding:5px 8px;font-size:11px;outline:none;background:#fff}',
    '.tb-inp:focus{border-color:#ea580c}',
    '.tb-inp[type=number]{text-align:center}',
    '.tb-filterbar{display:flex;align-items:center;justify-content:space-between;gap:6px;background:#fff7f3;border:1px solid #ffd9c7;border-radius:4px;padding:5px 8px;font-size:11px;color:#ea580c;margin-bottom:8px}',
    '.tb-filterbar span{cursor:pointer}',
    '.tb-dgr{color:#dc2626!important;border-color:#fecaca!important}',
    '.tb-set input{width:62px;border:1px solid #ddd;border-radius:4px;padding:3px 5px;margin:0 4px}',
    '.tb-toast{position:fixed;bottom:24px;right:24px;background:#171717;color:#fff;padding:9px 14px;border-radius:6px;font-size:12px;z-index:2147483601;opacity:0;transition:opacity .2s;pointer-events:none}',
    '.tb-toast.show{opacity:.94}'
  ].map(function(rule) {
    if (rule.indexOf('@media') === 0) return rule;
    return rule.replace(/(^|})([^{}]+){/g,function(all,sep,selectors) {
      return sep + selectors.split(',').map(function(sel) { sel=sel.trim(); return sel.indexOf('#tbmon-root') >= 0 || sel.indexOf('.tb-toast') === 0 ? sel : '#tbmon-root ' + sel; }).join(',') + '{';
    });
  }).join('\n');

  CSS += '\n' + String.raw`
/* Quiet Signal SPEC 0.1: neutral canvas, square structural surfaces, sparse semantic violet. */
#tbmon-root{font-family:"Microsoft YaHei","Segoe UI",sans-serif;color:#0a0a0a;font-size:14px;font-variant-numeric:tabular-nums}
#tbmon-root button,#tbmon-root input,#tbmon-root select,#tbmon-root textarea{font:inherit}
#tbmon-root button{cursor:pointer}
#tbmon-root :focus-visible{outline:2px solid #333333;outline-offset:3px}
#tbmon-root button:disabled{cursor:default;opacity:.45}
#tbmon-root .tb-big{background:#fafafa;color:#0a0a0a}
#tbmon-root .tb-big-top{display:flex;align-items:center;gap:20px;min-height:64px;padding:12px 24px;background:#fafafa;border:0;border-bottom:1px solid #ececee;flex-wrap:wrap}
#tbmon-root .tb-brand{display:flex;align-items:baseline;gap:12px;flex:none}
#tbmon-root .tb-brand h1{font:600 22px/1.2 "Microsoft YaHei","Segoe UI",sans-serif;letter-spacing:0;margin:0}
#tbmon-root .ver,#tbmon-root .tb-workspace-scope{font-size:12px;color:#52525b;white-space:nowrap}
#tbmon-root .ver{font-family:Consolas,monospace}
#tbmon-root .ops{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
#tbmon-root .tb-btn{min-height:32px;padding:5px 10px;border:1px solid #dcdce0;border-radius:4px;background:#fff;color:#27272a;font:400 13px/20px "Microsoft YaHei","Segoe UI",sans-serif;box-shadow:none;white-space:nowrap}
#tbmon-root .tb-btn:hover{background:#f4f4f5;border-color:#b5b5bd}
#tbmon-root .tb-btn.pri{background:#333333;border-color:#333333;color:#fff}
#tbmon-root .tb-btn.pri:hover{background:#333333}
#tbmon-root .tb-btn[aria-pressed="true"]{border-color:#333333;color:#333333;background:#fff}
#tbmon-root .tb-big-main{display:grid;grid-template-columns:216px minmax(0,1fr);gap:0;flex:1;min-height:0;overflow:hidden}
#tbmon-root .tb-big-side{width:auto;min-width:0;background:#fafafa;border:0;border-right:1px solid #ececee;padding:20px 16px;overflow:auto}
#tbmon-root .tb-side-nav{display:block;width:100%;text-align:left;padding:8px;border:0;border-radius:0;background:transparent;color:#52525b;font-size:14px;line-height:22px;margin-bottom:2px}
#tbmon-root .tb-side-nav[aria-pressed="true"]{color:#0a0a0a;font-weight:600;background:transparent}
#tbmon-root .tb-side-nav:hover{color:#333333;background:#f4f4f5}
#tbmon-root .tb-big-side .tb-group{display:flex;justify-content:space-between;font:400 12px/20px "Microsoft YaHei",sans-serif;color:#52525b;background:none;border:0;margin:24px 8px 8px;padding:0}
#tbmon-root .tb-big-side .tb-card{padding:10px 8px;margin:0;background:none;border:0;border-radius:0;box-shadow:none}
#tbmon-root .tb-big-side .tb-card:hover{background:#f4f4f5}
#tbmon-root .tb-big-side .tb-card[aria-current="true"]{background:#f3effe}
#tbmon-root .tb-big-side .tb-ttl{font-size:13px;line-height:21px;font-weight:500;color:#27272a}
#tbmon-root .tb-big-side .tb-meta{display:block;color:#52525b;font-size:12px;line-height:21px;margin-top:3px}
#tbmon-root .tb-big-side .tb-meta>span{display:block}
#tbmon-root .tb-big-workspace{display:flex;flex-direction:column;background:#fff;border:0;border-radius:0;margin:0;min-width:0;min-height:0;overflow:hidden}
#tbmon-root .tb-big-content{padding:24px 28px;flex:1;min-width:0;min-height:0;overflow:auto;background:#fff}
#tbmon-root .tb-big-content>div:first-child{gap:12px;flex-wrap:wrap;margin-bottom:18px!important}
#tbmon-root .tb-big-content h2{font:600 22px/1.25 "Microsoft YaHei","Segoe UI",sans-serif;margin:0}
#tbmon-root .tb-big-content p{font-size:13px;color:#52525b;line-height:22px}
#tbmon-root .tb-tabs{display:flex;gap:24px;overflow-x:auto;flex:none;margin:0;padding:0 28px;border:0;border-bottom:1px solid #ececee;background:#fff}
#tbmon-root .tb-tab{white-space:nowrap;min-height:44px;padding:10px 0;border:0;border-bottom:2px solid transparent;border-radius:0;font-size:13px;line-height:22px;color:#52525b;background:none}
#tbmon-root .tb-tab.on{background:none;color:#333333;border-bottom-color:#333333;font-weight:500}
#tbmon-root #tb-scan-status{flex:none;padding:12px 28px!important;background:#fafafa!important;border:0!important;border-bottom:1px solid #ececee!important;gap:12px;font-size:12px!important;color:#52525b}
#tbmon-root #tb-scan-status b{color:#27272a;font-weight:500}
#tbmon-root .tb-task-reason{font-size:12px;color:#52525b}
#tbmon-root .tb-result{padding:12px 28px;background:#fff;border:0;border-bottom:1px solid #ececee;flex:none;font-size:13px}
#tbmon-root .tb-result-line{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;line-height:22px}
#tbmon-root .tb-result-line strong{color:#0a0a0a;font-size:13px;font-weight:600}
#tbmon-root .tb-result-line>span{color:#52525b}
#tbmon-root .tb-result-line time{font:12px/20px Consolas,monospace;color:#52525b;margin-left:auto}
#tbmon-root .tb-result-close{border:0;background:none;color:#52525b;font-size:12px;padding:0 4px;line-height:22px}
#tbmon-root .tb-result-details{margin-top:4px;color:#52525b;font-size:12px;line-height:20px}
#tbmon-root .tb-result-details summary{cursor:pointer;width:fit-content}
#tbmon-root .tb-result-details[open]{margin-top:8px}
#tbmon-root .tb-result-details p{margin:6px 0;font-size:13px;line-height:22px}
#tbmon-root .tb-result-details .tb-row{margin-top:10px}
#tbmon-root .tb-result-error{font-size:12px;color:#a02424;line-height:20px;margin:6px 0 0}
#tbmon-root .tb-big-report{flex:none;background:none;border:0;border-bottom:1px solid #ececee;border-radius:0;margin:0;padding:0 28px}
#tbmon-root .tb-big-report .rep-hd{margin:0;min-height:36px;display:flex;align-items:center;font-size:12px;line-height:20px;font-weight:400;color:#52525b}
#tbmon-root .rep-fold .rep-cnt{font-size:12px;color:#52525b}
#tbmon-root .rep-item{font-size:12px}
#tbmon-root .tb-big-report.collapsed{display:none}
#tbmon-root .tb-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#tbmon-root .tb-inp{background:#fff;border:1px solid #dcdce0;border-radius:4px;min-height:32px;padding:5px 10px;font-size:13px;line-height:20px;color:#27272a}
#tbmon-root .tb-inp::placeholder{color:#52525b}
#tbmon-root #tbSearch{width:min(340px,100%);max-width:100%}
#tbmon-root .tb-more{position:relative;font-size:13px;line-height:20px}
#tbmon-root .tb-more>summary{list-style:none;cursor:pointer;padding:5px 10px;border:1px solid #dcdce0;border-radius:4px;min-height:32px;background:#fff;white-space:nowrap}
#tbmon-root .tb-more>summary:after{content:" ▾";color:#52525b}
#tbmon-root .tb-more>div{position:absolute;right:0;top:calc(100% + 5px);z-index:3;display:grid;gap:4px;min-width:150px;padding:6px;background:#fff;border:1px solid #dcdce0;box-shadow:0 6px 18px #0000000c}
#tbmon-root .tb-more .tb-btn{text-align:left;border:0}
#tbmon-root .tb-table-wrap{width:100%;overflow:auto;border:0;border-top:1px solid #dcdce0;border-radius:0}
#tbmon-root .tb-products-table{width:100%;border-collapse:collapse;font-size:13px;min-width:700px}
#tbmon-root .tb-products-table th{padding:11px 12px;border-bottom:1px solid #dcdce0;color:#52525b;text-align:left;background:#fff;font-size:12px;font-weight:400;white-space:nowrap;position:sticky;top:0;z-index:1}
#tbmon-root .tb-products-table td{padding:11px 12px;border-bottom:1px solid #ececee;vertical-align:middle;line-height:22px}
#tbmon-root .tb-products-table tbody tr:hover{background:#fafafa}
#tbmon-root .tb-products-table .num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
#tbmon-root .tb-products-table th:first-child{width:44%;min-width:280px}
#tbmon-root .tb-products-table small{display:block;color:#52525b;font-size:12px;line-height:20px;font-weight:400}
#tbmon-root .tb-products-table code{font:12px/20px Consolas,monospace;color:#52525b}
#tbmon-root .tb-products-table strong{font-weight:500}
#tbmon-root .tb-product-name{display:flex;align-items:center;gap:12px;text-align:left;border:0;background:none;padding:0;width:100%;color:#0a0a0a}
#tbmon-root .tb-product-name img,#tbmon-root .tb-thumb-empty{width:40px;height:40px;object-fit:contain;border-radius:0;background:#f4f4f5;flex:none}
#tbmon-root .tb-thumb-empty{display:grid;place-items:center;color:#52525b;font-size:12px}
#tbmon-root .tb-product-name>span:last-child{display:block;min-width:0}
#tbmon-root .tb-product-name strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:22px}
#tbmon-root .tb-page-title{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:20px}
#tbmon-root .tb-page-title p{margin:8px 0 0}
#tbmon-root .tb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:20px}
#tbmon-root .tb-gcard{box-shadow:none;border:0;border-bottom:1px solid #ececee;border-radius:0}
#tbmon-root .tb-gcard img{border-radius:0}
#tbmon-root .gc-ttl{font-size:13px;line-height:22px}
#tbmon-root .gc-price{color:#0a0a0a;font-weight:600}
#tbmon-root .gc-meta,#tbmon-root .gc-btn,#tbmon-root .gc-link,#tbmon-root .gc-tag,#tbmon-root .gc-promo{font-size:12px;color:#52525b}
#tbmon-root .tb-big .tb-adv-page{align-self:center;width:calc(100% - 48px);max-width:1100px;margin:0;padding:24px 0;background:none;border:0;border-radius:0}
#tbmon-root .tb-adv-hd h2{font:600 24px/1.25 "Microsoft YaHei","Segoe UI",sans-serif}
#tbmon-root .tb-adv-hd p{font-size:13px;color:#52525b}
#tbmon-root .tb-adv-sec{display:grid;grid-template-columns:minmax(180px,.7fr) minmax(0,1.6fr);gap:32px;align-items:start;padding:24px 0}
#tbmon-root .tb-setting-label h3{font:600 17px/1.3 "Microsoft YaHei","Segoe UI",sans-serif;margin:8px 0}
#tbmon-root .tb-setting-label p{font-size:13px;line-height:23px;color:#52525b;margin:0}
#tbmon-root .tb-setting-controls{background:none;border:0;border-radius:0;padding:8px 0;min-width:0}
#tbmon-root .tb-setting-controls input[type=text],#tbmon-root .tb-setting-controls textarea{max-width:100%}
#tbmon-root .tb-empty{color:#52525b;font-size:13px;line-height:24px;padding:28px 12px}
#tbmon-root .tb-meta,#tbmon-root .tb-day,#tbmon-root .tb-field i,#tbmon-root .tb-alert,#tbmon-root .tb-badge{font-size:12px}
#tbmon-root .tb-fields{gap:0;border-top:1px solid #ececee;border-bottom:1px solid #ececee}
#tbmon-root .tb-field{background:none;padding:16px 12px;border-radius:0}
#tbmon-root .tb-field i{color:#52525b}
#tbmon-root .tb-change,#tbmon-root .tb-change.red{border:0;border-radius:0;background:#fafafa;color:#27272a}
#tbmon-root .tb-badge{color:#333333;background:#f3effe;border-radius:4px}
#tbmon-root .tb-phone-action{display:none}
#tbmon-root .tb-stats i{font-size:12px}
@media(max-width:1100px){#tbmon-root .tb-big-main{grid-template-columns:188px minmax(0,1fr)}#tbmon-root .tb-big-content{padding:22px}#tbmon-root .tb-tabs{padding:0 22px;gap:20px}#tbmon-root .tb-workspace-scope{display:none}}
@media(max-width:800px){#tbmon-root .tb-big-main{grid-template-columns:minmax(0,1fr);overflow:auto}#tbmon-root .tb-big-side{display:none}#tbmon-root .tb-phone-action{display:inline-block}#tbmon-root .tb-big-top{padding:12px 16px;gap:10px}#tbmon-root .tb-big-top .ops{width:100%;margin:0}#tbmon-root .tb-big-content{padding:20px 16px}#tbmon-root .tb-tabs{padding:0 16px;gap:20px}#tbmon-root .tb-result,#tbmon-root #tb-scan-status{padding:10px 16px!important}#tbmon-root .tb-adv-sec{grid-template-columns:minmax(0,1fr);gap:8px}#tbmon-root .tb-big .tb-adv-page{width:calc(100% - 32px);padding:20px 0}}
@media(max-width:640px){#tbmon-root .tb-result-line>span{flex-basis:100%;order:3}#tbmon-root .tb-result-line{gap:6px}#tbmon-root .tb-result-line time{margin-left:auto}#tbmon-root .tb-result-details{margin-top:4px}#tbmon-root .tb-products-list{display:block;min-width:0}#tbmon-root .tb-products-list thead{display:none}#tbmon-root .tb-products-list tbody{display:block}#tbmon-root .tb-products-list tbody tr{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid #ececee;padding:12px 0}#tbmon-root .tb-products-list td{display:block;padding:4px 0;border:0!important;text-align:left!important;font-size:13px}#tbmon-root .tb-products-list td:first-child{grid-column:1/-1;padding-bottom:8px}#tbmon-root .tb-products-list td[data-label]:before{content:attr(data-label) " ";font-size:12px;color:#52525b}#tbmon-root .tb-products-list td:last-child{text-align:right!important}#tbmon-root .tb-page-title{flex-wrap:wrap}}

/* Layout reference: personal AI workbench. Product-specific navigation and table remain independent. */
#tbmon-root .tb-workbench{display:grid;grid-template-columns:232px minmax(0,1fr);height:100vh;background:#fafafa}
#tbmon-root .tb-wb-sidebar{display:flex;flex-direction:column;background:#fff;border-right:1px solid #ececee;padding:28px 20px;min-height:0;overflow:auto}
#tbmon-root .tb-wb-brand{display:flex;align-items:center;gap:12px;padding:0 8px 28px}

#tbmon-root .tb-wb-brand strong{display:block;font-size:22px;font-weight:600;line-height:30px}
#tbmon-root .tb-wb-brand small{display:block;font-size:13px;letter-spacing:0;color:#60656d;margin-top:3px}
#tbmon-root .tb-wb-sidebar nav{display:grid;gap:8px}
#tbmon-root .tb-wb-nav{display:flex;align-items:center;gap:12px;width:100%;min-height:42px;padding:10px 12px;border:0;border-radius:8px;background:none;color:#52525b;text-align:left;font-size:14px;line-height:22px}
#tbmon-root .tb-wb-nav[aria-current="page"]{background:#f3effe;color:#333333;font-weight:500}
#tbmon-root .tb-wb-nav:hover{background:#f4f4f5}
#tbmon-root .tb-wb-nav svg{flex:none}
#tbmon-root .tb-wb-foot{margin-top:auto;padding:20px 8px 0;border-top:1px solid #ececee;color:#52525b;font-size:12px;line-height:22px}
#tbmon-root .tb-wb-foot small{display:block;color:#71717a;font:11px/20px Consolas,monospace}
#tbmon-root .tb-wb-main{background:#fafafa;display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden;border:0;border-radius:0}
#tbmon-root .tb-wb-header{padding:30px 36px 20px;display:flex;align-items:center;justify-content:space-between;gap:24px;background:#fafafa;border:0;min-height:unset;flex:none}
#tbmon-root .tb-wb-breadcrumb{font-size:11px;line-height:18px;color:#71717a;margin-bottom:10px;letter-spacing:.5px}
#tbmon-root .tb-wb-header h1{font:600 30px/1.2 "Microsoft YaHei","Segoe UI",sans-serif;margin:0;color:#0a0a0a}
#tbmon-root .tb-wb-header p{margin:10px 0 0;font-size:13px;line-height:22px;color:#52525b}
#tbmon-root .tb-wb-header .ops{flex:none;margin:0;align-items:center}
#tbmon-root .tb-wb-feedback{padding:0 36px;flex:none}
#tbmon-root .tb-wb-feedback .tb-result,#tbmon-root .tb-wb-feedback #tb-scan-status{background:#fff!important;border:1px solid #e4e4e7!important;border-radius:8px;padding:10px 14px!important}
#tbmon-root .tb-wb-feedback:empty{display:none}
#tbmon-root .tb-wb-main>.tb-big-content{padding:24px 36px 32px;background:#fafafa}
#tbmon-root .tb-product-panel,#tbmon-root .tb-store-directory{background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:20px;overflow:visible;min-width:0}
#tbmon-root .tb-panel-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px}
#tbmon-root .tb-panel-heading>div:first-child{display:flex;gap:12px;align-items:baseline;flex-wrap:wrap}
#tbmon-root .tb-panel-heading h2{font:600 18px/26px "Microsoft YaHei","Segoe UI",sans-serif;margin:0}
#tbmon-root .tb-panel-heading span{font-size:12px;color:#71717a}
#tbmon-root .tb-filter-row{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:0 0 16px}
#tbmon-root .tb-filter-row #tbSearch{width:min(320px,100%)}
#tbmon-root #tbStoreFilter{max-width:250px;min-width:160px}
#tbmon-root .tb-product-panel .tb-tabs{padding:0;gap:24px;margin:0 0 4px;background:none}
#tbmon-root .tb-product-panel .tb-table-wrap{border-top:0}
#tbmon-root .tb-product-panel .tb-products-table th:first-child{min-width:250px}
#tbmon-root .tb-pagination{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-top:18px;font-size:12px;color:#52525b}
#tbmon-root .tb-store-entry{display:grid;grid-template-columns:minmax(220px,1fr) minmax(210px,.8fr) auto;gap:24px;align-items:center;padding:24px 0;border-top:1px solid #ececee}
#tbmon-root .tb-store-identity{display:flex;align-items:center;gap:14px}
#tbmon-root .tb-store-identity>svg{color:#71717a;flex:none}
#tbmon-root .tb-store-entry h3{font-size:15px;line-height:23px;margin:0;font-weight:500}
#tbmon-root .tb-store-entry small{font-size:12px;color:#71717a;line-height:20px}
#tbmon-root .tb-store-entry dl{display:flex;gap:36px;margin:0}
#tbmon-root .tb-store-entry dt{font-size:12px;color:#71717a;margin-bottom:5px}
#tbmon-root .tb-store-entry dd{margin:0;font-size:22px;font-weight:600;font-variant-numeric:tabular-nums}
#tbmon-root .tb-store-entry dd span{font-size:12px;font-weight:400;color:#71717a}
#tbmon-root .tb-wb-settings{max-width:1100px;background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:0 24px}
#tbmon-root .tb-wb-settings .tb-adv-sec{gap:24px}
#tbmon-root .tb-product-panel .tb-grid{margin-top:16px}
#tbmon-root .tb-wb-main>.tb-big-content>div:first-child{margin-bottom:0!important}
@media(max-width:1200px){#tbmon-root .tb-workbench{grid-template-columns:204px minmax(0,1fr)}#tbmon-root .tb-wb-header{padding:24px 24px 18px;align-items:flex-start;flex-wrap:wrap}#tbmon-root .tb-wb-feedback{padding:0 24px}#tbmon-root .tb-wb-main>.tb-big-content{padding:20px 24px 28px}#tbmon-root .tb-wb-header .ops{margin:0}#tbmon-root .tb-store-entry{grid-template-columns:1fr 1fr}#tbmon-root .tb-store-entry>.tb-row{grid-column:1/-1}}
@media(max-width:800px){#tbmon-root .tb-workbench{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}#tbmon-root .tb-wb-sidebar{padding:12px 16px;border:0;border-bottom:1px solid #ececee;overflow:visible}#tbmon-root .tb-wb-brand{padding:0 0 10px;gap:10px}#tbmon-root .tb-wb-brand strong{font-size:20px}#tbmon-root .tb-wb-brand small,#tbmon-root .tb-wb-foot{display:none}#tbmon-root .tb-wb-sidebar nav{display:flex;gap:4px;overflow:auto}#tbmon-root .tb-wb-nav{width:auto;flex:none;gap:6px;min-height:34px;padding:6px 10px;font-size:12px}#tbmon-root .tb-wb-nav svg{width:14px;height:14px}#tbmon-root .tb-wb-header{padding:20px 16px 16px;gap:14px}#tbmon-root .tb-wb-header h1{font-size:25px}#tbmon-root .tb-wb-breadcrumb{display:none}#tbmon-root .tb-wb-header p{font-size:12px;margin-top:6px}#tbmon-root .tb-wb-header .ops{width:auto}#tbmon-root .tb-wb-feedback{padding:0 16px}#tbmon-root .tb-wb-main>.tb-big-content{padding:16px}#tbmon-root .tb-product-panel,#tbmon-root .tb-store-directory{padding:14px;border-radius:8px}#tbmon-root .tb-panel-heading{gap:12px;margin-bottom:16px}#tbmon-root .tb-filter-row{gap:8px}#tbmon-root .tb-filter-row #tbSearch{width:100%}#tbmon-root #tbStoreFilter{min-width:0;max-width:100%;width:100%}#tbmon-root .tb-product-panel .tb-tabs{gap:18px}#tbmon-root .tb-store-entry{grid-template-columns:1fr;gap:16px}#tbmon-root .tb-wb-settings{padding:0 16px;border-radius:8px}#tbmon-root .tb-pagination{flex-wrap:wrap}}
`;

  CSS += '\n' + String.raw`
@media(max-width:640px){
 #tbmon-root .tb-wb-header p{display:none}
 #tbmon-root .tb-wb-nav{padding:6px 8px}
 #tbmon-root .tb-wb-nav svg{display:none}
 #tbmon-root .tb-filter-row{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr)}
 #tbmon-root .tb-filter-row #tbSearch,#tbmon-root #tbStoreFilter{width:100%;min-width:0;max-width:100%}
}
`;

  CSS += '\n' + String.raw`
#tbmon-root .tb-detail-page{background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:24px;min-width:0}
#tbmon-root .tb-detail-toolbar{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:22px;flex-wrap:wrap}
#tbmon-root .tb-product-heading{display:flex;align-items:center;gap:18px;margin-bottom:24px}
#tbmon-root .tb-product-heading>img{width:72px;height:72px;object-fit:contain;flex:none;border:1px solid #ececee;border-radius:6px}
#tbmon-root .tb-product-heading h2{font:600 18px/1.6 "Microsoft YaHei","Segoe UI",sans-serif;margin:0;max-width:100%;overflow-wrap:anywhere}
#tbmon-root .tb-product-heading p{font-size:12px;line-height:21px;color:#52525b;margin:6px 0 0}
#tbmon-root .tb-product-heading code{font:12px/20px Consolas,monospace}
#tbmon-root .tb-product-heading p>span{padding:0 6px}
#tbmon-root .tb-detail-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-top:1px solid #ececee;border-bottom:1px solid #ececee;padding:20px 0;margin-bottom:16px;gap:20px}
#tbmon-root .tb-detail-metrics>div{display:flex;flex-direction:column;gap:8px;min-width:0}
#tbmon-root .tb-detail-metrics span{font-size:12px;color:#52525b}
#tbmon-root .tb-detail-metrics strong{font:600 26px/1.25 "Segoe UI","Microsoft YaHei",sans-serif;white-space:nowrap}
#tbmon-root .tb-detail-metrics strong.tb-metric-text{font-size:22px}
#tbmon-root .tb-detail-metrics em{font-style:normal;font-size:13px;color:#52525b;font-weight:400}
#tbmon-root .tb-detail-metrics small{font-size:12px;line-height:20px;color:#52525b}
#tbmon-root .tb-detail-metrics .tb-price-signal{color:#333333;font-size:23px}
#tbmon-root .tb-promo-line{display:flex;align-items:baseline;gap:16px;padding:0 0 16px;font-size:12px}
#tbmon-root .tb-promo-line>span{flex:none;color:#52525b}
#tbmon-root .tb-promo-line p{margin:0!important;font-size:13px!important;line-height:22px}
#tbmon-root .tb-price-layout{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:28px;margin:12px 0 24px}
#tbmon-root .tb-price-panel,#tbmon-root .tb-price-events{min-width:0}
#tbmon-root .tb-detail-section-heading{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:8px 0 12px;flex-wrap:wrap}
#tbmon-root .tb-detail-section-heading h3{font-size:15px;line-height:24px;font-weight:600;margin:0}
#tbmon-root .tb-detail-section-heading>span{font-size:12px;color:#52525b}
#tbmon-root .tb-price-plot{max-width:100%;overflow-x:auto;background:#fafafa;border:1px solid #ececee;border-radius:6px}
#tbmon-root .tb-price-svg{display:block;width:100%;min-width:520px;height:auto;max-height:300px}
#tbmon-root .tb-chart-axis{font:12px "Segoe UI","Microsoft YaHei",sans-serif;fill:#52525b}
#tbmon-root .tb-chart-grid{stroke:#e4e4e7;stroke-width:1;vector-effect:non-scaling-stroke}
#tbmon-root .tb-chart-line{fill:none;stroke:#333333;stroke-width:2;vector-effect:non-scaling-stroke}
#tbmon-root .tb-chart-point{fill:#fff;stroke:#333333;stroke-width:2;vector-effect:non-scaling-stroke}
#tbmon-root p.tb-chart-note{font-size:11px;line-height:19px;color:#52525b;margin:8px 0}
#tbmon-root .tb-price-range{display:flex;gap:24px;flex-wrap:wrap;font-size:12px;color:#52525b}
#tbmon-root .tb-price-range b{font-weight:500;color:#27272a;margin-left:6px}
#tbmon-root .tb-price-events{padding-left:24px;border-left:1px solid #ececee}
#tbmon-root .tb-price-events ol{margin:0;padding:0;list-style:none}
#tbmon-root .tb-price-events li{padding:12px 0;border-bottom:1px solid #ececee}
#tbmon-root .tb-price-events li>time{font:11px/20px Consolas,monospace;color:#52525b}
#tbmon-root .tb-price-events li>div{margin-top:5px;font-size:15px;line-height:24px}
#tbmon-root .tb-price-events li b{font-weight:500}
#tbmon-root .tb-price-events li span{color:#71717a;margin:0 5px}
#tbmon-root .tb-price-events li p{font-size:12px!important;color:#333333!important;margin:5px 0 0!important}
#tbmon-root .tb-event-empty,#tbmon-root .tb-chart-empty{padding:20px 0;font-size:13px;color:#52525b;line-height:24px}
#tbmon-root .tb-chart-empty{min-height:180px;display:flex;align-items:center}
#tbmon-root .tb-other-events{margin:12px 0 24px;font-size:13px;color:#52525b}
#tbmon-root .tb-other-events summary,#tbmon-root .tb-reference-price summary{cursor:pointer}
#tbmon-root .tb-snapshot-panel{border-top:1px solid #ececee;padding-top:16px;min-width:0}
#tbmon-root .tb-snapshot-table{width:100%;border-collapse:collapse;font-size:13px;min-width:560px}
#tbmon-root .tb-snapshot-table th{font-size:12px;color:#52525b;font-weight:400;text-align:left;padding:11px 12px;border-bottom:1px solid #dcdce0;white-space:nowrap}
#tbmon-root .tb-snapshot-table td{padding:11px 12px;border-bottom:1px solid #ececee;line-height:22px;white-space:nowrap}
#tbmon-root .tb-snapshot-table .num{text-align:right;font-variant-numeric:tabular-nums}
#tbmon-root .tb-snapshot-table time{font-size:12px;color:#52525b}
#tbmon-root .tb-reference-price{font-size:12px;color:#52525b;margin-top:14px}
#tbmon-root .tb-store-detail>.tb-table-wrap{margin-top:16px}
@media(max-width:1200px){#tbmon-root .tb-price-layout{grid-template-columns:minmax(0,1fr);gap:20px}#tbmon-root .tb-price-events{padding:0;border:0;border-top:1px solid #ececee}#tbmon-root .tb-price-events ol{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:16px}#tbmon-root .tb-detail-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){#tbmon-root .tb-detail-page{padding:16px;border-radius:8px}#tbmon-root .tb-detail-toolbar{align-items:flex-start;gap:10px;margin-bottom:16px}#tbmon-root .tb-detail-toolbar>.tb-row{gap:6px;flex-wrap:wrap}#tbmon-root .tb-product-heading{gap:12px;margin-bottom:16px;align-items:flex-start}#tbmon-root .tb-product-heading>img{width:52px;height:52px}#tbmon-root .tb-product-heading h2{font-size:15px;line-height:24px}#tbmon-root .tb-detail-metrics{gap:20px 12px;padding:16px 0}#tbmon-root .tb-detail-metrics strong{font-size:23px}#tbmon-root .tb-detail-metrics .tb-price-signal{font-size:19px}#tbmon-root .tb-detail-section-heading{gap:6px}#tbmon-root .tb-price-range{gap:8px 16px}}
`;

  CSS += '\n' + String.raw`
#tbmon-root .tb-monitor-scope{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:20px;font-size:12px;color:#52525b}
#tbmon-root .tb-monitor-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:26px}
#tbmon-root .tb-monitor-card{display:flex;flex-direction:column;gap:10px;min-height:140px;padding:18px;text-align:left;border:1px solid #e4e4e7;border-radius:10px;background:#fff;color:#0a0a0a}
#tbmon-root .tb-monitor-card:hover{border-color:#a78bfa}
#tbmon-root .tb-monitor-card[aria-pressed="true"]{border-color:#333333;background:#f5f5f5}
#tbmon-root .tb-monitor-card>span{font-size:13px;font-weight:500;color:#52525b}
#tbmon-root .tb-monitor-card>strong{font-size:30px;line-height:36px;font-weight:600;font-variant-numeric:tabular-nums}
#tbmon-root .tb-monitor-card strong small{font-size:12px;font-weight:400;color:#52525b}
#tbmon-root .tb-monitor-card p{font-size:11px;line-height:19px;color:#52525b;margin:0}
#tbmon-root .tb-monitor-card em{font-size:11px;font-style:normal;color:#71717a}
#tbmon-root .tb-monitor-feed{background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:20px;min-width:0}
#tbmon-root .tb-monitor-feed .tb-tabs{padding:0;gap:20px;margin:0;background:none}
#tbmon-root .tb-monitor-feed .tb-table-wrap{border-top:0}
#tbmon-root .tb-event-table{border-collapse:collapse;width:100%;min-width:740px;font-size:13px}
#tbmon-root .tb-event-table th{font-size:12px;color:#52525b;font-weight:400;text-align:left;padding:12px;border-bottom:1px solid #dcdce0;white-space:nowrap}
#tbmon-root .tb-event-table td{padding:14px 12px;border-bottom:1px solid #ececee;line-height:22px;vertical-align:middle}
#tbmon-root .tb-event-table td:first-child{white-space:nowrap;font:12px/20px Consolas,monospace;color:#52525b}
#tbmon-root .tb-event-table td:nth-child(2){white-space:nowrap}
#tbmon-root .tb-event-table td:nth-child(3){max-width:280px}
#tbmon-root .tb-event-table strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;font-weight:500}
#tbmon-root .tb-event-table small{display:block;color:#52525b;font-size:12px}
#tbmon-root .tb-event-kind{font-size:12px;color:#333333}
#tbmon-root .tb-monitor-empty{padding:36px 12px;color:#52525b;font-size:13px;line-height:24px}
#tbmon-root .tb-monitor-empty strong{color:#27272a;font-weight:500}
#tbmon-root .tb-monitor-empty p{margin:6px 0 0}
#tbmon-root .tb-monitor-capabilities{margin-top:20px;font-size:12px;color:#52525b;line-height:22px}
#tbmon-root .tb-monitor-capabilities summary{cursor:pointer;width:fit-content}
#tbmon-root .tb-monitor-capabilities p{font-size:12px;margin:8px 0}
@media(max-width:1100px){#tbmon-root .tb-monitor-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){#tbmon-root .tb-monitor-scope{margin-bottom:14px}#tbmon-root .tb-monitor-card{padding:14px;min-height:132px;gap:7px}#tbmon-root .tb-monitor-card>strong{font-size:26px}#tbmon-root .tb-monitor-cards{gap:10px;margin-bottom:18px}#tbmon-root .tb-monitor-feed{padding:14px}#tbmon-root .tb-monitor-feed .tb-tabs{gap:16px}}
`;

  CSS += `
/* 0.4.10 — neutral controls and state-based inspection toolbar. */
#tbmon-root{font-family:"Microsoft YaHei","Segoe UI",Arial,sans-serif;color:#242424}
#tbmon-root h1,#tbmon-root h2,#tbmon-root h3,#tbmon-root legend{font-family:"Microsoft YaHei","Segoe UI",Arial,sans-serif}
#tbmon-root .tb-btn{appearance:none;min-height:32px;padding:5px 12px;border-radius:4px;border:1px solid #d5d5d5;background:#fff;color:#333;font:400 13px/20px "Microsoft YaHei","Segoe UI",sans-serif;box-shadow:none;transition:background .12s,border-color .12s}
#tbmon-root .tb-btn:hover{background:#f5f5f5;border-color:#aaa}
#tbmon-root .tb-btn.pri{background:#292929;border-color:#292929;color:#fff}
#tbmon-root .tb-btn.pri:hover{background:#424242;border-color:#424242}
#tbmon-root .tb-btn[aria-pressed="true"]{color:#242424;border-color:#999;background:#ededed}
#tbmon-root .tb-btn:disabled{background:#f3f3f3;color:#999;border-color:#e2e2e2;opacity:1;cursor:not-allowed}
#tbmon-root :focus-visible{outline:2px solid #646464;outline-offset:2px}
#tbmon-root .tb-inp{font:400 13px/20px "Microsoft YaHei","Segoe UI",sans-serif;min-height:32px;border:1px solid #d5d5d5;border-radius:4px;background:#fff;color:#333;box-shadow:none}
#tbmon-root .tb-inp:focus{border-color:#666;outline:none}
#tbmon-root input[type="checkbox"]{appearance:none!important;-webkit-appearance:none!important;display:inline-grid!important;place-content:center;width:16px!important;min-width:16px!important;height:16px!important;min-height:16px!important;padding:0!important;margin:0 7px 0 0!important;position:static!important;opacity:1!important;visibility:visible!important;clip:auto!important;border:1px solid #999!important;border-radius:3px!important;background:#fff!important;vertical-align:-3px;cursor:pointer;box-shadow:none!important}
#tbmon-root input[type="checkbox"]:checked{background:#333!important;border-color:#333!important}
#tbmon-root input[type="checkbox"]:checked::after{content:"";display:block;width:4px;height:8px;border:solid #fff;border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg)}
#tbmon-root input[type="file"]{font:13px/24px "Microsoft YaHei","Segoe UI",sans-serif;color:#666;max-width:100%}
#tbmon-root input[type="file"]::file-selector-button{appearance:none;background:#fff;border:1px solid #d5d5d5;border-radius:4px;height:32px;padding:0 12px;margin-right:10px;color:#333;font:inherit;cursor:pointer}
#tbmon-root .tb-wb-nav[aria-current="page"]{background:#ededed;color:#242424}

#tbmon-root .tb-tab.on{color:#242424;border-color:#333}
#tbmon-root .tb-event-kind{color:#444}
#tbmon-root .tb-queue{margin:20px 0 12px;border-top:1px solid #dedede;border-bottom:1px solid #dedede;padding:16px 0;color:#333}
#tbmon-root .tb-queue-head{display:flex;align-items:center;justify-content:space-between;gap:16px}
#tbmon-root .tb-queue-title{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#tbmon-root .tb-queue-title h3{margin:0;font-size:14px;line-height:24px;font-weight:600}
#tbmon-root .tb-queue-state{font-size:12px;color:#666}
#tbmon-root .tb-queue-state[data-status="paused"]{color:#995d13}
#tbmon-root .tb-queue-count{font-size:12px;color:#666;font-variant-numeric:tabular-nums}
#tbmon-root .tb-queue-actions{display:flex;align-items:center;gap:14px;flex-shrink:0}
#tbmon-root .tb-text-btn{appearance:none;background:transparent;border:0;padding:4px 0;color:#555;font:13px/24px "Microsoft YaHei","Segoe UI",sans-serif;cursor:pointer}
#tbmon-root .tb-text-btn:hover{color:#111;text-decoration:underline}
#tbmon-root .tb-queue-actions .tb-more>summary{padding:4px 0;border:0;background:none;font-size:13px;color:#555}
#tbmon-root .tb-queue-description{font-size:12px;line-height:22px;margin:8px 0 12px;color:#6b6b6b}
#tbmon-root .tb-queue-foot{display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap}
#tbmon-root .tb-queue-foot>details{font-size:12px;line-height:24px}
#tbmon-root .tb-queue-foot summary{cursor:pointer;color:#444}
#tbmon-root .tb-queue-foot summary span{margin-left:8px;color:#666}
#tbmon-root .tb-queue-schedule[open]{flex:1 1 100%;order:3}
#tbmon-root .tb-schedule-form{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:14px 16px;margin-top:8px;background:#f2f2f2;border-radius:4px}
#tbmon-root .tb-schedule-form label{display:inline-flex;align-items:center;font-size:13px;gap:0;white-space:nowrap}
#tbmon-root .tb-schedule-form .tb-time-label{gap:10px}
#tbmon-root .tb-schedule-form small{font-size:12px;color:#666}
#tbmon-root .tb-queue-target-list{min-width:280px;margin:8px 0}
#tbmon-root .tb-queue-target-list>div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 24px;padding:7px 0;border-bottom:1px solid #e9e9e9}
#tbmon-root .tb-queue-target-list small{grid-column:1/-1;color:#666}
#tbmon-root .tb-queue-progress{appearance:none;width:100%;height:3px;border:0;display:block;margin:0 0 12px}
#tbmon-root .tb-queue-progress::-webkit-progress-bar{background:#e5e5e5}
#tbmon-root .tb-queue-progress::-webkit-progress-value{background:#555}
#tbmon-root .tb-setting-controls .tb-row{gap:10px 16px}
#tbmon-root .tb-setting-controls fieldset{border:1px solid #e2e2e2;border-radius:4px;padding:12px 16px;margin:0 0 12px}
#tbmon-root .tb-setting-controls fieldset label{display:flex;flex-direction:column;gap:6px;color:#666;font-size:12px}
#tbmon-root .tb-setting-controls fieldset legend{padding:0 6px;font-size:13px;color:#333}
@media(max-width:640px){#tbmon-root .tb-queue-head{align-items:flex-start;flex-direction:column;gap:10px}#tbmon-root .tb-queue-actions{flex-wrap:wrap}#tbmon-root .tb-schedule-form{padding:12px;gap:12px}#tbmon-root .tb-queue-title{gap:8px}#tbmon-root .tb-queue-target-list{min-width:0}#tbmon-root .tb-queue-foot{gap:12px 20px}}

#tbmon-root .tb-monitor-capabilities small{font-size:12px}
`;

  CSS += `
#tbmon-root .tb-product-media{display:block!important;opacity:1!important;visibility:visible!important;filter:none!important;transform:none!important;object-fit:contain!important;max-width:100%;position:static!important}
#tbmon-root .tb-card-media{width:100%;aspect-ratio:1/1;overflow:hidden;background:#f7f7f7;display:flex;align-items:center;justify-content:center}
#tbmon-root .tb-card-media>.tb-product-media{width:100%!important;height:100%!important;aspect-ratio:auto;min-height:0;max-height:100%;background:#fff}
#tbmon-root .tb-image-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:64px;padding:12px;text-align:center;color:#666;background:#f5f5f5;font-size:13px;white-space:normal}
#tbmon-root .tb-image-empty small{font-size:12px;color:#777}
#tbmon-root .tb-product-name .tb-product-media,#tbmon-root .tb-product-name>.tb-image-empty{width:40px!important;height:40px!important;min-height:40px;padding:0;flex:none;font-size:10px}
#tbmon-root .tb-product-name>.tb-image-empty small{display:none}
#tbmon-root .tb-heading-media{width:72px!important;height:72px!important;flex:none}
`;
  CSS += '#tbmon-root .tb-compare-form{margin-bottom:16px}#tbmon-root .tb-compare-form label{display:flex;flex-direction:column;gap:8px;min-width:0;flex:1 1 200px}#tbmon-root .tb-compare-form select{max-width:100%;width:100%}#tbmon-root #tb-feature-job{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:13px}';
  CSS += `
/* 0.4.10 Apple HIG general web audit: no native Apple styling imposed. */
#tbmon-root{--tb-surface:#fff;--tb-content:#242424;--tb-muted:#595959;--tb-signal:#a63f06}
#tbmon-root #tbmon-fab{border:0;font-family:inherit}
#tbmon-root .tb-gcard .gc-price{color:var(--tb-signal)}
#tbmon-root .tb-gcard .gc-promo{color:var(--tb-signal);font-size:12px;background:#fff2e8}
#tbmon-root .tb-gcard .gc-meta{font-size:12px;color:var(--tb-muted)}
#tbmon-root .tb-gcard .gc-price>span{color:var(--tb-muted)!important}
#tbmon-root .tb-btn:active:not(:disabled),#tbmon-root .gc-btn:active,#tbmon-root .gc-link:active{background:#e6e6e6}
#tbmon-root .tb-btn.pri:active:not(:disabled){background:#151515}
#tbmon-root [role="button"][tabindex="0"]{cursor:pointer}
#tbmon-root [role="button"][tabindex="0"]:focus-visible,#tbmon-root summary:focus-visible{outline:2px solid #333;outline-offset:3px;border-radius:3px}
#tbmon-root #tbmon-panel:focus{outline:none}
#tbmon-root .tb-export-progress{flex-basis:100%;width:100%;height:5px;accent-color:#555}
#tbmon-root .tb-status-text{flex:1;min-width:160px}
@media(pointer:coarse){#tbmon-root .tb-btn,#tbmon-root .tb-wb-nav,#tbmon-root .gc-btn,#tbmon-root .gc-link,#tbmon-root button,#tbmon-root summary,#tbmon-root .tb-setting-controls label{min-height:44px}#tbmon-root button{padding-top:10px;padding-bottom:10px}#tbmon-root .tb-setting-controls label{display:inline-flex!important;align-items:center;flex-wrap:wrap}}
@media(prefers-reduced-motion:reduce){#tbmon-root *,#tbmon-root *::before,#tbmon-root *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`;
  CSS += `
/* Apple-inspired desktop utility trial: structure first, modest system-like chrome. */
#tbmon-root.tb-apple{--tb-accent:#0066cc;--tb-content:#1d1d1f;--tb-muted:#60656d;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif}
#tbmon-root.tb-apple .tb-workbench{background:#f5f5f7;color:#1d1d1f}
#tbmon-root.tb-apple .tb-wb-sidebar{background:#eceef2;border-right:1px solid #dce0e5;padding:24px 14px}
#tbmon-root.tb-apple .tb-wb-brand{padding:0 10px 24px}

#tbmon-root.tb-apple .tb-wb-brand strong{font-size:22px;font-weight:600}
#tbmon-root.tb-apple .tb-wb-nav{border-radius:7px;min-height:38px;padding:8px 12px;font-size:13px;margin:3px 0;color:#4d535c}
#tbmon-root.tb-apple .tb-wb-nav[aria-current="page"]{background:#dce6f3;color:#064d9a;font-weight:600}
#tbmon-root.tb-apple .tb-wb-nav:hover{background:#e0e3e9}
#tbmon-root.tb-apple .tb-wb-foot{border-color:#d9dde3;color:#60656d}
#tbmon-root.tb-apple .tb-wb-header{padding:24px 28px 18px;background:#f5f5f7;min-height:0}
#tbmon-root.tb-apple .tb-wb-header h1{font-size:25px;font-weight:600;letter-spacing:-.5px;line-height:1.3}
#tbmon-root.tb-apple .tb-wb-header p{font-size:12px;color:#60656d;margin-top:6px}
#tbmon-root.tb-apple .tb-home-shell .tb-wb-breadcrumb{display:none}
#tbmon-root.tb-apple .tb-wb-main>.tb-big-content{padding:0 28px 28px;background:#f5f5f7}
#tbmon-root.tb-apple .tb-wb-feedback{padding:0 28px}
#tbmon-root.tb-apple .tb-btn{border-radius:6px;border-color:#cbd0d7;color:#30343b;background:#fff;min-height:30px;padding:4px 10px;font-size:12px;line-height:20px}
#tbmon-root.tb-apple .tb-btn:hover{background:#f0f2f5;border-color:#aeb7c2}
#tbmon-root.tb-apple .tb-btn.pri{background:#0066cc;border-color:#0066cc;color:#fff;box-shadow:0 1px 2px #0000000a}
#tbmon-root.tb-apple .tb-btn.pri:hover{background:#0058b0}
#tbmon-root.tb-apple .tb-btn.pri:active:not(:disabled){background:#004b96}
#tbmon-root.tb-apple .tb-btn:disabled{background:#edf0f3;color:#8b9199;border-color:#dde1e6;box-shadow:none}
#tbmon-root.tb-apple .tb-inp{border-radius:6px;min-height:30px;padding:4px 9px;border-color:#cbd0d7;font-size:12px}
#tbmon-root.tb-apple .tb-inp:focus{border-color:#0066cc;box-shadow:0 0 0 2px #0066cc25}
#tbmon-root.tb-apple :focus-visible{outline-color:#0066cc}
#tbmon-root.tb-apple .tb-home-toolbar{display:flex;align-items:center;gap:16px;margin:0 0 18px;flex-wrap:wrap}
#tbmon-root.tb-apple .tb-period-control{display:inline-flex;background:#e7e9ee;border:1px solid #dce0e5;padding:3px;border-radius:8px;gap:2px;flex:none}
#tbmon-root.tb-apple .tb-period-control .tb-btn{border:0;min-width:62px;background:transparent;min-height:26px;padding:2px 12px;border-radius:5px;color:#4d535c;box-shadow:none}
#tbmon-root.tb-apple .tb-period-control .tb-btn[aria-pressed="true"]{background:#fff;color:#20242b;box-shadow:0 1px 3px #00000016}
#tbmon-root.tb-apple .tb-home-filters{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
#tbmon-root.tb-apple .tb-home-filters label{display:flex;gap:8px;align-items:center;font-size:12px;color:#60656d}
#tbmon-root.tb-apple .tb-home-filters #tbStoreFilter{width:190px;min-width:0}
#tbmon-root.tb-apple .tb-home-period-note{margin-left:auto;font-size:12px;color:#60656d;white-space:nowrap}
#tbmon-root.tb-apple .tb-dashboard-grid{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:22px;align-items:start}
#tbmon-root.tb-apple .tb-home-main{min-width:0}
#tbmon-root.tb-apple .tb-monitor-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;margin:0 0 18px;background:#fff;border:1px solid #e0e3e8;border-radius:12px;overflow:hidden}
#tbmon-root.tb-apple .tb-monitor-card{border:0;border-right:1px solid #eceef1;border-radius:0;background:transparent;min-height:112px;padding:16px;gap:4px;position:relative}
#tbmon-root.tb-apple .tb-monitor-card:last-child{border-right:0}
#tbmon-root.tb-apple .tb-monitor-card[aria-pressed="true"]{background:#f0f5fc}
#tbmon-root.tb-apple .tb-monitor-card[aria-pressed="true"]::after{content:"";position:absolute;bottom:0;left:16px;right:16px;height:2px;background:#0066cc}
#tbmon-root.tb-apple .tb-monitor-card:hover{background:#f5f7fa}
#tbmon-root.tb-apple .tb-monitor-card>span{font-size:12px;color:#60656d;font-weight:400}
#tbmon-root.tb-apple .tb-monitor-card>strong{font-size:28px;line-height:34px;font-weight:600;color:#1d1d1f}
#tbmon-root.tb-apple .tb-monitor-card p{font-size:12px;line-height:17px;color:#6b717a}
#tbmon-root.tb-apple .tb-monitor-feed{border:1px solid #e0e3e8;background:#fff;border-radius:12px;padding:18px;min-height:390px;overflow:hidden}
#tbmon-root.tb-apple .tb-panel-heading h2{font-size:16px;font-weight:600}
#tbmon-root.tb-apple .tb-monitor-feed .tb-panel-heading{gap:12px;margin-bottom:12px}
#tbmon-root.tb-apple .tb-monitor-feed .tb-tabs{gap:18px;overflow-x:auto;flex-wrap:nowrap;margin-bottom:0}
#tbmon-root.tb-apple .tb-monitor-feed .tb-tab{font-size:12px;white-space:nowrap;color:#60656d}
#tbmon-root.tb-apple .tb-monitor-feed .tb-tab.on{color:#0066cc;border-color:#0066cc}
#tbmon-root.tb-apple .tb-event-table{font-size:13px;min-width:700px}
#tbmon-root.tb-apple .tb-event-table th{padding:10px 8px;font-size:12px;color:#6b717a}
#tbmon-root.tb-apple .tb-event-table td{padding:12px 8px;vertical-align:top}
#tbmon-root.tb-apple .tb-event-table td:nth-child(3){min-width:150px;max-width:220px}
#tbmon-root.tb-apple .tb-event-table td:nth-child(4){min-width:155px}
#tbmon-root.tb-apple .tb-event-table td:last-child{min-width:140px}
#tbmon-root.tb-apple .tb-event-table td:last-child>.tb-btn{display:inline-flex;margin:0 7px 6px 0;vertical-align:middle}
#tbmon-root.tb-apple .tb-event-table [data-event-state]{font-size:12px;min-height:27px;padding:2px 5px;margin-right:4px}
#tbmon-root.tb-apple .tb-event-table [data-event-note]{min-height:27px;padding:2px 6px;font-size:12px}
#tbmon-root.tb-apple .tb-monitor-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:46px 20px;min-height:260px;gap:8px}
#tbmon-root.tb-apple .tb-monitor-empty strong{font-size:14px;color:#30343b}
#tbmon-root.tb-apple .tb-monitor-empty p{font-size:12px;max-width:360px;margin:0 0 10px;color:#60656d}
#tbmon-root.tb-apple .tb-empty-mark{color:#8993a0;margin-bottom:8px}
#tbmon-root.tb-apple .tb-empty-mark svg{width:30px;height:30px;stroke-width:1.2}
#tbmon-root.tb-apple .tb-pagination{font-size:12px;margin-top:14px;color:#6b717a}
#tbmon-root.tb-apple .tb-home-rail{display:flex;flex-direction:column;gap:16px;min-width:0}
#tbmon-root.tb-apple .tb-rail-panel,#tbmon-root.tb-apple .tb-home-rail>.tb-queue,#tbmon-root.tb-apple .tb-home-rail>.tb-monitor-capabilities{background:#fff;border:1px solid #e0e3e8;border-radius:12px;padding:16px;margin:0;min-width:0;box-shadow:0 1px 2px #00000003}
#tbmon-root.tb-apple .tb-rail-heading{display:flex;align-items:center;justify-content:space-between}
#tbmon-root.tb-apple .tb-home-rail h2{margin:0;font-size:13px;line-height:24px;font-weight:600}
#tbmon-root.tb-apple .tb-home-rail .tb-text-btn{font-size:12px;color:#0066cc;padding:0}
#tbmon-root.tb-apple .tb-scope-panel dl{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:16px 0}
#tbmon-root.tb-apple .tb-scope-panel dl>div{display:flex;flex-direction:column;gap:6px}
#tbmon-root.tb-apple .tb-scope-panel dt{font-size:12px;color:#6b717a}
#tbmon-root.tb-apple .tb-scope-panel dd{margin:0;font-size:24px;line-height:28px;font-weight:500;font-variant-numeric:tabular-nums}
#tbmon-root.tb-apple .tb-scope-panel dd small{font-size:12px;color:#6b717a;font-weight:400}
#tbmon-root.tb-apple .tb-scope-panel p{margin:0 0 5px;font-size:12px;color:#60656d}
#tbmon-root.tb-apple .tb-scope-panel>small{font-size:12px;color:#6b717a;line-height:18px}
#tbmon-root.tb-apple .tb-home-rail .tb-queue-head{align-items:flex-start;flex-direction:column;gap:10px}
#tbmon-root.tb-apple .tb-home-rail .tb-queue-title{gap:8px}
#tbmon-root.tb-apple .tb-home-rail .tb-queue-title h3{font-size:13px}
#tbmon-root.tb-apple .tb-home-rail .tb-queue-count{flex-basis:100%;font-size:12px}
#tbmon-root.tb-apple .tb-home-rail .tb-queue-actions{width:100%;gap:10px;flex-wrap:wrap}
#tbmon-root.tb-apple .tb-home-rail .tb-queue-actions>.pri{flex:1}
#tbmon-root.tb-apple .tb-home-rail .tb-queue-description{font-size:12px;line-height:18px;margin:10px 0}
#tbmon-root.tb-apple .tb-home-rail .tb-queue-foot{display:block}
#tbmon-root.tb-apple .tb-home-rail .tb-queue-foot>details+details{margin-top:8px}
#tbmon-root.tb-apple .tb-home-rail .tb-schedule-form{display:flex;flex-direction:column;align-items:flex-start;background:transparent;padding:10px 0 0;gap:10px;margin:0}
#tbmon-root.tb-apple .tb-home-rail .tb-schedule-form label{font-size:12px}
#tbmon-root.tb-apple .tb-home-rail .tb-queue-target-list{min-width:0}
#tbmon-root.tb-apple .tb-home-rail .tb-monitor-capabilities summary{font-size:12px;line-height:20px;width:auto}
#tbmon-root.tb-apple .tb-rail-result .tb-result{padding:0;border:0;background:none;margin-top:10px}
#tbmon-root.tb-apple .tb-rail-result .tb-result-line{display:flex;align-items:flex-start;flex-wrap:wrap;gap:6px;font-size:12px}
#tbmon-root.tb-apple .tb-rail-result .tb-result-line>span{flex-basis:100%;line-height:19px}
#tbmon-root.tb-apple .tb-rail-result .tb-result-line time{font-size:12px;color:#6b717a}
#tbmon-root.tb-apple .tb-rail-result .tb-result-close{font-size:12px;margin-left:auto}
#tbmon-root.tb-apple .tb-rail-result .tb-result-details{font-size:12px;line-height:19px}
#tbmon-root.tb-apple .tb-rail-result #tb-scan-status{padding:10px 0 0!important;border:0!important;background:none!important;font-size:12px!important;line-height:19px}
#tbmon-root.tb-apple .tb-wb-settings,#tbmon-root.tb-apple .tb-product-panel,#tbmon-root.tb-apple .tb-detail-page{background:#fff;border-radius:12px;border-color:#e0e3e8}
@media(min-width:901px){#tbmon-root.tb-apple .tb-workbench{grid-template-columns:184px minmax(0,1fr)}}
@media(max-width:1180px){#tbmon-root.tb-apple .tb-dashboard-grid{grid-template-columns:minmax(0,1fr)}#tbmon-root.tb-apple .tb-home-rail{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}#tbmon-root.tb-apple .tb-home-period-note{display:none}}
@media(max-width:800px){#tbmon-root.tb-apple .tb-wb-header{padding:20px 16px 16px}#tbmon-root.tb-apple .tb-wb-main>.tb-big-content{padding:0 16px 20px}#tbmon-root.tb-apple .tb-wb-feedback{padding:0 16px}#tbmon-root.tb-apple .tb-wb-sidebar{padding:12px 16px}#tbmon-root.tb-apple .tb-wb-brand{padding:0 0 10px}#tbmon-root.tb-apple .tb-home-toolbar{gap:12px}#tbmon-root.tb-apple .tb-monitor-cards{grid-template-columns:repeat(2,minmax(0,1fr))}#tbmon-root.tb-apple .tb-monitor-card:nth-child(2){border-right:0}#tbmon-root.tb-apple .tb-monitor-card:nth-child(-n+2){border-bottom:1px solid #eceef1}}
@media(max-width:540px){#tbmon-root.tb-apple .tb-home-rail{display:flex}#tbmon-root.tb-apple .tb-home-filters{width:100%;gap:10px}#tbmon-root.tb-apple .tb-home-filters label{flex:1;min-width:0;flex-direction:column;align-items:flex-start;gap:5px}#tbmon-root.tb-apple .tb-home-filters #tbStoreFilter{width:100%}#tbmon-root.tb-apple .tb-home-filters select{width:100%;max-width:100%}#tbmon-root.tb-apple .tb-monitor-feed{padding:14px}#tbmon-root.tb-apple .tb-monitor-feed .tb-panel-heading{align-items:flex-start;flex-wrap:wrap}#tbmon-root.tb-apple .tb-monitor-feed .tb-panel-heading>.tb-row{flex-wrap:wrap}#tbmon-root.tb-apple .tb-monitor-card{padding:14px;min-height:105px}}
@media(pointer:coarse){#tbmon-root.tb-apple button,#tbmon-root.tb-apple summary{min-height:44px!important}}
`;
  CSS += `
/* Existing collection feedback, presented as a readable native-like activity card. */
#tbmon-root #tb-scan-status.tb-scan-card{display:block;flex:none;margin:10px 14px 16px;padding:16px!important;border:1px solid #d7e0eb!important;border-radius:12px;background:#f5f8fc!important;color:#303944;font-size:13px!important;box-shadow:0 1px 2px #00000004}
#tbmon-root #tb-scan-status[data-state="running"],#tbmon-root #tb-scan-status[data-state="stopping"]{background:#f0f6ff!important;border-color:#9fbee7!important}
#tbmon-root #tb-scan-status[data-state="paused"]{background:#fffbf3!important;border-color:#e5d5b3!important}
#tbmon-root #tb-scan-status[data-state="error"]{background:#fff5f3!important;border-color:#e5b9ad!important}
#tbmon-root .tb-scan-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
#tbmon-root .tb-scan-heading>div{margin-right:auto}
#tbmon-root .tb-scan-eyebrow{display:block;color:#607086;font-size:11px;line-height:18px;margin-bottom:2px}
#tbmon-root .tb-scan-heading h3{font:600 18px/26px "Microsoft YaHei","Segoe UI",sans-serif;margin:0;color:#174e90}
#tbmon-root [data-state="paused"] .tb-scan-heading h3{color:#7b551a}
#tbmon-root [data-state="error"] .tb-scan-heading h3{color:#9b3525}
#tbmon-root [data-state="idle"] .tb-scan-heading h3{font-size:15px;color:#364150}
#tbmon-root .tb-scan-target{font-size:13px;line-height:21px;margin:10px 0 12px;overflow-wrap:anywhere;color:#46576d}
#tbmon-root .tb-scan-numbers{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:12px}
#tbmon-root .tb-scan-numbers>div{display:flex;flex-direction:column;gap:4px}
#tbmon-root .tb-scan-numbers>div+div{border-left:1px solid #dce4ef;padding-left:16px}
#tbmon-root .tb-scan-numbers span{font-size:12px;color:#59677a;line-height:20px}
#tbmon-root .tb-scan-numbers strong{font:600 30px/36px "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;color:#1e334c}
#tbmon-root .tb-scan-numbers strong small{font-size:12px;font-weight:400;color:#59677a}
#tbmon-root .tb-scan-progress{width:100%;height:6px;display:block;margin:0 0 10px;accent-color:#0066cc;border:0;border-radius:5px;overflow:hidden}
#tbmon-root .tb-scan-message{font-size:12px;line-height:20px;color:#4e5e72;margin:8px 0 0;overflow-wrap:anywhere}
#tbmon-root .tb-scan-cooldown{font-size:12px;line-height:20px;color:#7b551a;margin:6px 0 0}
#tbmon-root .tb-scan-footnote{font-size:11px;line-height:18px;color:#68768a;margin:6px 0 0}
#tbmon-root:not(.big) #tb-result-notice{margin:10px 14px 16px;padding:16px!important;border:1px solid #c9dfd5;border-radius:12px;background:#f4faf7}
#tbmon-root:not(.big) #tb-result-notice .tb-result-line{gap:8px;flex-wrap:wrap;align-items:flex-start}
#tbmon-root:not(.big) #tb-result-notice .tb-result-line>strong{font-size:17px;line-height:25px;color:#256149}
#tbmon-root:not(.big) #tb-result-notice .tb-result-line>span{flex-basis:100%;font-size:13px;line-height:21px}
#tbmon-root:not(.big) #tb-result-notice .tb-result-details{font-size:12px;line-height:21px}
#tbmon-root:not(.big) #tb-result-notice[data-result-state="error"]{background:#fff5f3;border-color:#e5b9ad}
#tbmon-root.tb-apple .tb-rail-result #tb-scan-status.tb-scan-card{margin:12px 0 0;padding:12px!important;border:1px solid #d7e0eb!important;background:#f5f8fc!important}
#tbmon-root.tb-apple .tb-rail-result .tb-scan-heading h3{font-size:16px;line-height:23px}
#tbmon-root.tb-apple .tb-rail-result .tb-scan-numbers{gap:10px}
#tbmon-root.tb-apple .tb-rail-result .tb-scan-numbers strong{font-size:24px;line-height:30px}
#tbmon-root.tb-apple .tb-rail-result .tb-scan-heading>.tb-btn{width:100%;margin-top:5px}
#tbmon-root.tb-apple .tb-rail-result .tb-scan-numbers>div+div{padding-left:10px}
@media(max-width:540px){#tbmon-root #tb-scan-status.tb-scan-card,#tbmon-root:not(.big) #tb-result-notice{margin:10px 10px 12px;padding:14px!important}}
`;
  CSS += '\n' + String.raw`#tbmon-root.plugin-ui{font:13px/1.6 Arial,'Microsoft YaHei UI','Microsoft YaHei','PingFang SC',sans-serif!important;color:#171d29!important;--ui-accent:#4b63ff;--ui-muted:#657087;font-variant-numeric:tabular-nums}
#tbmon-root.plugin-ui *{box-sizing:border-box}
#tbmon-root.plugin-ui button,#tbmon-root.plugin-ui input,#tbmon-root.plugin-ui select,#tbmon-root.plugin-ui textarea{font-family:inherit!important;font-size:13px!important}
#tbmon-root.plugin-ui button:disabled{opacity:.45!important;cursor:not-allowed!important}
#tbmon-root.plugin-ui :focus-visible{outline:2px solid #4b63ff!important;outline-offset:3px}
#tbmon-root.plugin-ui.big{inset:0!important;background:#fff!important;padding:0!important}
#tbmon-root.plugin-ui.big #tbmon-panel{inset:0!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:#fff!important;overflow:auto!important}
#tbmon-root.plugin-ui .tb-workbench{display:block!important;min-height:100%;background:#fff!important}
#tbmon-root.plugin-ui .tb-wb-main{width:100%!important;min-width:0!important;margin:0!important;padding:0!important;background:#fff!important;overflow:visible!important}
#tbmon-root.plugin-ui .tb-wb-header{padding:20px 16px 12px 36px!important;margin:0!important;background:#fafafa!important;border:0!important;display:flex!important;gap:16px!important;align-items:flex-start!important}
#tbmon-root.plugin-ui .tb-wb-header h1{font:700 23px/1.35 Arial,'Microsoft YaHei',sans-serif!important;letter-spacing:-.3px;margin:3px 0!important}
#tbmon-root.plugin-ui .tb-wb-header p,#tbmon-root.plugin-ui .tb-wb-breadcrumb{font-size:12px!important;color:#657087!important;line-height:1.6!important}
#tbmon-root.plugin-ui .jd-top-tabs{display:flex;gap:25px;overflow-x:auto;padding:0 16px 0 36px;background:#fafafa;border-bottom:1px solid #e9edf6}
#tbmon-root.plugin-ui .jd-top-tabs .tb-wb-nav{flex:none;width:auto!important;margin:0!important;padding:10px 0 12px!important;min-height:41px;border:0!important;border-bottom:2px solid transparent!important;border-radius:0!important;background:transparent!important;color:#657087!important;white-space:nowrap;font-weight:500!important}
#tbmon-root.plugin-ui .jd-top-tabs [aria-current=page]{color:#4b63ff!important;border-bottom-color:#4b63ff!important}
#tbmon-root.plugin-ui .jd-draft-note{margin:16px 16px 0 36px;padding:10px 12px;background:#f2f5fb;border:1px solid #e9edf6;color:#657087;font-size:12px}
#tbmon-root.plugin-ui .tb-big-content{padding:0 16px 26px 36px!important;background:#fff!important;overflow:visible!important;max-height:none!important;flex:none!important}
#tbmon-root.plugin-ui .tb-big-content>.tb-wb-feedback{margin:12px 0!important;padding:0!important;position:static!important}
#tbmon-root.plugin-ui .tb-home-toolbar{min-height:74px!important;gap:12px!important;padding:18px 0 19px!important;margin:0!important;border-bottom:1px solid #e9edf6!important;flex-wrap:wrap!important}
#tbmon-root.plugin-ui .tb-period-control{background:#f2f5fb!important;border:1px solid #dfe6f5!important;border-radius:12px!important;padding:3px!important;gap:2px!important}
#tbmon-root.plugin-ui .tb-period-control button{background:transparent!important;color:#657087!important;border:0!important;border-radius:8px!important}
#tbmon-root.plugin-ui .tb-period-control [aria-pressed=true]{background:#fff!important;color:#4b63ff!important}
#tbmon-root.plugin-ui .tb-btn{min-height:35px!important;background:#f2f5fb!important;border:1px solid #dfe6f5!important;border-radius:10px!important;color:#657087!important;box-shadow:none!important;padding:6px 12px!important}
#tbmon-root.plugin-ui .tb-btn.pri{background:#4b63ff!important;color:#fff!important;border-color:#4b63ff!important;border-radius:8px!important}
#tbmon-root.plugin-ui .tb-inp{min-height:35px!important;border:1px solid #dfe6f5!important;border-radius:10px!important;background:#fff!important;color:#171d29!important;max-width:100%}
#tbmon-root.plugin-ui #tbSearch{border:2px solid #4b63ff!important;border-radius:12px!important;min-width:0!important}
#tbmon-root.plugin-ui .tb-dashboard-grid{display:flex!important;flex-direction:column!important;gap:24px!important;margin-top:22px!important}
#tbmon-root.plugin-ui .tb-home-main{min-width:0!important;width:100%}
#tbmon-root.plugin-ui .tb-home-rail{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:24px!important;border-top:1px solid #e9edf6!important;padding-top:24px!important;width:100%!important}
#tbmon-root.plugin-ui .tb-monitor-cards{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:20px!important;margin:0 0 24px!important;border:0!important;border-radius:0!important;background:#fff!important}
#tbmon-root.plugin-ui .tb-monitor-card{min-width:0!important;min-height:116px!important;padding:8px 3px 16px!important;border:0!important;border-bottom:2px solid transparent!important;border-radius:0!important;background:#fff!important;box-shadow:none!important;text-align:left!important}
#tbmon-root.plugin-ui .tb-monitor-card.on{border-bottom-color:#4b63ff!important;background:#fff!important}
#tbmon-root.plugin-ui .tb-monitor-card strong{font-size:28px!important;font-weight:700!important;line-height:1.45!important;color:#171d29!important}
#tbmon-root.plugin-ui .tb-monitor-card small,#tbmon-root.plugin-ui .tb-monitor-card span{font-size:12px!important;color:#657087!important}
#tbmon-root.plugin-ui .tb-monitor-feed,#tbmon-root.plugin-ui .tb-rail-panel,#tbmon-root.plugin-ui .tb-product-panel,#tbmon-root.plugin-ui .tb-store-directory{border:0!important;border-radius:0!important;padding:22px 0 0!important;box-shadow:none!important;background:#fff!important;border-top:1px solid #e9edf6!important}
#tbmon-root.plugin-ui h2{font-size:17px!important;line-height:1.6!important;color:#171d29!important}
#tbmon-root.plugin-ui h3{font-size:16px!important;line-height:1.6!important}
#tbmon-root.plugin-ui .tb-tabs{gap:23px!important;overflow-x:auto!important;flex-wrap:nowrap!important;border-bottom:1px solid #e9edf6!important}
#tbmon-root.plugin-ui .tb-tab{flex:none!important;white-space:nowrap;border-radius:0!important;color:#657087!important;background:none!important}
#tbmon-root.plugin-ui .tb-tab.on{color:#4b63ff!important;border-bottom-color:#4b63ff!important}
#tbmon-root.plugin-ui table{font-size:13px!important;width:100%!important}
#tbmon-root.plugin-ui th{font-size:12px!important;color:#657087!important;background:#fafafa!important}
#tbmon-root.plugin-ui td{border-color:#e9edf6!important;overflow-wrap:anywhere}
#tbmon-root.plugin-ui .tb-event-title,#tbmon-root.plugin-ui .tb-product-name{font-size:14px!important}
#tbmon-root.plugin-ui .tb-adv-sec{border-color:#e9edf6!important}
#tbmon-root.plugin-ui .tb-empty{color:#657087!important;padding:32px 12px!important;background:#fff!important}
#tbmon-root.plugin-ui #tbmon-fab{background:#4b63ff!important;color:#fff!important;border-radius:10px!important;box-shadow:none!important}
#tbmon-root.plugin-ui:not(.big) #tbmon-panel{width:420px!important;max-width:calc(100vw - 20px)!important;border:1px solid #e9edf6!important;border-radius:8px!important;box-shadow:0 6px 24px #171d2918!important;background:#fff!important}
#tbmon-root.plugin-ui:not(.big) .tb-hd{background:#fafafa!important;color:#171d29!important}
#tbmon-root.plugin-ui #tb-scan-status.tb-scan-card{background:#f2f5fb!important;border:1px solid #dfe6f5!important;border-radius:10px!important}
@media(min-width:1500px){#tbmon-root.plugin-ui .tb-monitor-card strong{font-size:32px!important}}
@media(max-width:1050px){#tbmon-root.plugin-ui .tb-home-rail{grid-template-columns:1fr!important}#tbmon-root.plugin-ui .tb-wb-header .ops{flex-wrap:wrap!important}}
@media(max-width:600px){#tbmon-root.plugin-ui .tb-wb-header{padding:18px 20px 10px!important;flex-wrap:wrap!important}#tbmon-root.plugin-ui .tb-wb-header h1{font-size:18px!important}#tbmon-root.plugin-ui .jd-top-tabs{padding:0 20px;gap:23px}#tbmon-root.plugin-ui .tb-big-content{padding:0 20px 22px!important}#tbmon-root.plugin-ui .tb-big-content>.tb-wb-feedback{padding:0!important}#tbmon-root.plugin-ui .jd-draft-note{margin:14px 20px 0}#tbmon-root.plugin-ui .tb-monitor-cards{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px 12px!important}#tbmon-root.plugin-ui .tb-monitor-card strong{font-size:22px!important;white-space:normal!important;overflow-wrap:anywhere}#tbmon-root.plugin-ui .tb-monitor-card{min-height:104px!important}#tbmon-root.plugin-ui .tb-home-filters{width:100%!important}#tbmon-root.plugin-ui .tb-home-filters label{min-width:0!important;flex:1!important}#tbmon-root.plugin-ui .tb-home-toolbar .tb-home-period-note{display:none!important}#tbmon-root.plugin-ui .tb-panel-heading{flex-wrap:wrap!important}#tbmon-root.plugin-ui .tb-wb-settings .tb-adv-sec{grid-template-columns:1fr!important;padding:20px 0!important}#tbmon-root.plugin-ui .tb-filter-row{flex-wrap:wrap!important}#tbmon-root.plugin-ui .tb-filter-row>*{width:100%!important;min-width:0!important}#tbmon-root.plugin-ui .tb-wb-header .ops{width:100%!important}#tbmon-root.plugin-ui .tb-home-rail{display:flex!important;flex-direction:column!important}}
`;
  CSS += String.raw`
#tbmon-root.plugin-ui .tb-wb-header .tb-wb-breadcrumb{display:block!important}
#tbmon-root.plugin-ui .tb-wb-header p{display:block!important}
#tbmon-root.plugin-ui .tb-monitor-feed .tb-empty{min-height:180px!important}
#tbmon-root.plugin-ui .tb-queue{border:0!important;border-top:1px solid #e9edf6!important;border-radius:0!important;padding:22px 0!important;background:#fff!important}
`;
  if (typeof GM_addStyle === 'function') GM_addStyle(CSS);
  else { var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); }

  var root = document.createElement('div');
  root.id = 'tbmon-root';root.classList.add('plugin-ui');
  root.innerHTML = '<button type="button" id="tbmon-fab" aria-controls="tbmon-panel" aria-expanded="true">监控面板</button><div id="tbmon-panel"></div>';
  document.body.appendChild(root);
  var panel = root.querySelector('#tbmon-panel');

  var PLUGIN_VER = '0.4.10';
  var view = { tab: 'all', search: '', detail: null, showSet: false, showDiag: false, big: false, showAdv: false, repOpen: false, page: 1, storePage: 1, storeScope: 'latest', storeFilter: '', layout: 'table', section: 'overview', monitorType: 'all', monitorPeriod: 'today', monitorPage: 1, dismissedResultId: '', noticeError: '' };
  var toastTimer = null;
  function toast(msg) {
    var t = document.getElementById('tbmon-toast');
    if (!t) { t = document.createElement('div'); t.className = 'tb-toast';t.id='tbmon-toast';t.setAttribute('role','status');t.setAttribute('aria-live','polite');root.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  function allAnomalies() {
    var arr = [];
    Object.keys(data.items).forEach(function (id) {
      data.items[id].anomalies.forEach(function (a) { arr.push({ a: a, e: data.items[id], who: data.items[id].title || id, ref: id + '~item' }); });
    });
    Object.keys(data.stores).forEach(function (sid) {
      var s = data.stores[sid];
      s.anomalies.forEach(function (a) { arr.push({ a: a, e: s, who: s.name, ref: sid + '~store' }); });
      Object.keys(s.products).forEach(function (pid) {
        s.products[pid].anomalies.forEach(function (a) { arr.push({ a: a, e: s.products[pid], who: s.products[pid].title || pid, ref: sid + '~sp~' + pid }); });
      });
    });
    return arr.sort(function (x, y) { return y.a.t - x.a.t; });
  }

  function todayCount() {
    var d = dayStr();
    return allAnomalies().filter(function (x) { return dayStr(x.a.t) === d; }).length;
  }

  function money(value) { return typeof value==='number' && Number.isFinite(value) ? '¥'+value.toFixed(2) : '—'; }
  function sourceLabel(tag) { return tag==='manual'?'手动采集':tag==='auto'?'自动采集':tag||'未知来源'; }
  function priceHistory(snaps) {
    var ordered=(snaps||[]).filter(function(s){return s && Number.isFinite(s.t);}).slice().sort(function(a,b){return a.t-b.t;});
    var valid=ordered.filter(function(s){return typeof s.price==='number'&&Number.isFinite(s.price)&&s.price>=0;});
    if(!valid.length)return {points:[],segments:[],min:null,max:null};
    var first=ordered[0].t,last=ordered[ordered.length-1].t,span=last-first;
    var segments=[],segment=[];
    ordered.forEach(function(s){
      if(typeof s.price!=='number'||!Number.isFinite(s.price)||s.price<0){if(segment.length)segments.push(segment);segment=[];return;}
      segment.push({t:s.t,price:s.price,x:span?(s.t-first)/span:.5});
    });
    if(segment.length)segments.push(segment);
    return {points:segments.flat(),segments:segments,min:Math.min.apply(null,valid.map(function(s){return s.price;})),max:Math.max.apply(null,valid.map(function(s){return s.price;})),first:first,last:last};
  }
  function priceChart(snaps) {
    var model=priceHistory(snaps);
    if(!model.points.length)return '<div class="tb-chart-empty">还没有有效价格记录，采集后显示真实采集点。</div>';
    var W=760,H=244,L=72,R=26,T=24,B=42,plotW=W-L-R,plotH=H-T-B;
    var spread=model.max-model.min;
    var stepBase=(spread||Math.max(.02,model.max*.02))/3;
    var magnitude=Math.pow(10,Math.floor(Math.log10(stepBase)));
    var fraction=stepBase/magnitude;
    var step=(fraction<=1?1:fraction<=2?2:fraction<=2.5?2.5:fraction<=5?5:10)*magnitude;
    var tickLow=Math.floor(model.min/step)*step,tickHigh=Math.ceil(model.max/step)*step;
    if(tickHigh===tickLow){tickLow=Math.max(0,tickLow-step);tickHigh+=step;}
    var low=Math.max(0,tickLow-step*.1),high=tickHigh+step*.1,range=high-low||1;
    var ticksY=[];for(var v=tickLow;v<=tickHigh+step*.01;v+=step)ticksY.push(v);
    function x(point){return L+point.x*plotW;}
    function y(point){return T+(high-point.price)/range*plotH;}
    var svg='<svg class="tb-price-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="按真实采集时间绘制的页面展示价变化，缺失价格不连线" preserveAspectRatio="xMidYMid meet">';
    ticksY.forEach(function(v){var yy=T+(high-v)/range*plotH;svg+='<line x1="'+L+'" y1="'+yy+'" x2="'+(W-R)+'" y2="'+yy+'" class="tb-chart-grid"/><text x="'+(L-12)+'" y="'+(yy+4)+'" text-anchor="end" class="tb-chart-axis">'+money(v)+'</text>';});
    model.segments.forEach(function(segment){
      if(segment.length>1)svg+='<polyline class="tb-chart-line" points="'+segment.map(function(point){return x(point).toFixed(2)+','+y(point).toFixed(2);}).join(' ')+'"/>';
      segment.forEach(function(point){svg+='<circle cx="'+x(point).toFixed(2)+'" cy="'+y(point).toFixed(2)+'" r="3.5" class="tb-chart-point"><title>'+esc(new Date(point.t).toLocaleString('zh-CN'))+' · '+money(point.price)+'</title></circle>';});
    });
    var ticks=model.first===model.last?[model.first]:[model.first,(model.first+model.last)/2,model.last];
    ticks.forEach(function(t,i){var xx=model.first===model.last?L+plotW/2:L+(t-model.first)/(model.last-model.first)*plotW;svg+='<text x="'+xx+'" y="'+(H-12)+'" text-anchor="'+(ticks.length===1?'middle':i===0?'start':i===ticks.length-1?'end':'middle')+'" class="tb-chart-axis">'+esc(nowStr(t))+'</text>';});
    return '<div class="tb-price-plot">'+svg+'</svg></div><p class="tb-chart-note">按采集时间定位；连线仅连接采集点，不代表实际变价时刻。缺失价格不补值。</p>';
  }
  function priceDelta(change) {
    if(!change||!Number.isFinite(change.from)||!Number.isFinite(change.to))return null;
    var delta=Math.round((change.to-change.from)*100)/100;
    return {value:delta,percent:change.from>0?delta/change.from*100:null,direction:delta<0?'降价':delta>0?'涨价':'不变',text:(delta<0?'−':delta>0?'+':'')+money(Math.abs(delta))};
  }

  function matchSearch(s) {
    if (!view.search) return true;
    var q = view.search.toLowerCase();
    return String(s || '').toLowerCase().indexOf(q) >= 0;
  }
  // 实体过滤：文字命中 or 分组命中
  function matchEntity(e) {
    if (view.storeFilter) {
      if (e.kind==='store' && e.id!==view.storeFilter) return false;
      if (e.kind==='storeProduct' && e.storeId!==view.storeFilter) return false;
      if (e.kind==='item' && !(data.stores[view.storeFilter] && data.stores[view.storeFilter].products[e.id])) return false;
    }
    if (!view.search) return true;
    if (e.kind === 'storeProduct' && data.stores[e.storeId]) {
      var owner = data.stores[e.storeId];
      if (matchSearch(owner.name) || (owner.group && owner.group.toLowerCase() === view.search.toLowerCase())) return true;
    }
    if (e.group && e.group.toLowerCase() === view.search.toLowerCase()) return true;
    return matchSearch((e.title || e.name || '') + ' ' + (e.shop || '') + ' ' + e.id);
  }

  function itemCard(e) {
    var last = e.snaps && e.snaps.length ? e.snaps[e.snaps.length - 1] : {};
    var hot = e.anomalies && e.anomalies.length ? ' hot' : '';
    return '<div class="tb-card' + hot + '" data-detail="' + esc(e.id) + '~item">' +
      '<div class="tb-ttl">' + esc(e.title || e.id) + '</div>' +
      '<div class="tb-meta">' +
      (last.price != null ? '<span style="color:#ea580c;font-weight:600">¥' + last.price + '</span>' : '') +
      (last.salesText ? '<span>' + esc(last.salesText) + '</span>' : '') +
      '<span>快照 ' + (e.snaps ? e.snaps.length : 0) + ' 次</span>' +
      (e.anomalies && e.anomalies.length ? '<span class="tb-badge">异动 ' + e.anomalies.length + '</span>' : '') +
      '</div></div>';
  }

  function renderDetail() {
    var ref = view.detail.split('~');
    var e;
    if (ref[1] === 'store') e = data.stores[ref[0]];
    else if (ref[1] === 'sp' && ref[2] && data.stores[ref[0]]) e = data.stores[ref[0]].products[ref[2]];
    else e = data.items[ref[0]];
    if (!e) { view.detail = null; return '<div class="tb-empty">该记录已不存在，请返回列表。</div><button class="tb-btn" data-act="back">返回列表</button>'; }
    var back = '<button class="tb-btn" data-act="back">← 返回列表</button>';
    var open = '<button class="tb-btn" data-act="open" data-url="' + esc(e.url || '') + '">打开网页</button>';
    var rec = '<button class="tb-btn pri" data-act="rec">立即重采</button>';
    var manage = '<button class="tb-btn" data-act="adv">分组 / 管理</button>';
    var del = '<button class="tb-btn" data-act="del">移除监控</button>';

    if (e.kind === 'store') {
      var prods = scopedStoreProducts(e);
      var hasLatest = !!(e.lastResult && Array.isArray(e.lastResult.runIds));

      var h = '<section class="tb-detail-page tb-store-detail"><div class="tb-detail-toolbar"><div>'+back+'</div><div class="tb-row">'+open+rec+manage+del+'</div></div>';
      h += '<div class="tb-product-heading"><div><h2>'+esc(e.name)+'</h2><p>店铺商品与历史记录</p></div></div>';
      h += '<div class="tb-meta" style="margin-bottom:10px"><span>' + esc(storeCountLabel(e)) + '</span><span>异动 ' + e.anomalies.length + '</span><span>最近 ' + (e.lastCollect ? nowStr(e.lastCollect) : '-') + '</span></div>';
      if (e.anomalies.length) {
        h += '<div class="tb-day">最近异动</div>';
        e.anomalies.slice(-8).reverse().forEach(function (a) {
          h += '<div class="tb-alert">[' + nowStr(a.t) + '] ' + esc(a.text) + '</div>';
        });
      }
      h += '<div class="tb-row" style="margin:16px 0"><button class="tb-btn" data-act="storeScope" data-scope="latest" aria-pressed="' + (view.storeScope==='latest') + '">最近一轮商品</button><button class="tb-btn" data-act="storeScope" data-scope="history" aria-pressed="' + (view.storeScope==='history') + '">全部历史档案</button><button class="tb-btn" data-act="exportXlsx">带图 Excel</button><button class="tb-btn" data-act="compare">对比采集</button><button class="tb-btn" data-act="exportProducts">文字 CSV</button></div>';
      h += '<div class="tb-day">' + (view.storeScope==='latest' && hasLatest ? '最近一轮采到的商品' : '历史商品档案' + (!hasLatest?'（旧数据没有独立轮次明细）':'')) + ' · ' + prods.length + ' 件（点击看快照）</div>';
      prods = prods.filter(matchEntity).sort(function(a,b) { return b.anomalies.length-a.anomalies.length; });
      var storePages = Math.max(1,Math.ceil(prods.length/60));
      view.storePage = Math.max(1,Math.min(view.storePage || 1,storePages));
      h += '<div class="tb-row"><button class="tb-btn" data-act="prevStorePage" ' + (view.storePage===1?'disabled':'') + '>上一页</button><span>' + view.storePage + ' / ' + storePages + ' 页 · 筛选后' + prods.length + '件</span><button class="tb-btn" data-act="nextStorePage" ' + (view.storePage===storePages?'disabled':'') + '>下一页</button></div>';
      h += productTable(prods.slice((view.storePage-1)*60,view.storePage*60));
      h += '</section>';
      return h;
    }

    var snaps=(e.snaps||[]).slice().sort(function(a,b){return a.t-b.t;});
    var last=snaps.length?snaps[snaps.length-1]:{};
    var changes=(e.anomalies||[]).slice().sort(function(a,b){return b.t-a.t;});
    var priceChanges=changes.filter(function(c){return c.field==='price'&&priceDelta(c);});
    var scopedSnaps=last.scopeKey?snaps.filter(function(x){return x.scopeKey===last.scopeKey;}):snaps;var scopedChanges=last.scopeKey?priceChanges.filter(function(x){return x.scopeKey===last.scopeKey;}):priceChanges;var latestChange=scopedChanges[0],delta=priceDelta(latestChange),model=priceHistory(scopedSnaps);
    var owner=e.kind==='storeProduct'?(data.stores[e.storeId]||{}).name:e.shop;
    var html='<section class="tb-detail-page"><div class="tb-detail-toolbar"><div>'+back+'</div><div class="tb-row">'+open+rec+'<button class="tb-btn" data-act="exportAssets">素材 ZIP</button><button class="tb-btn" data-act="compare">对比采集</button><details class="tb-more"><summary>更多操作</summary><div>'+manage+del+'</div></details></div></div>';
    html+='<div class="tb-product-heading">'+productImage(e,'tb-heading-media')+'<div><h2>'+esc(e.title||e.id)+'</h2><p>'+esc(owner||'独立商品监控')+' <span>·</span> 商品ID <code>'+esc(e.id)+'</code></p></div></div>';
    html+='<div class="tb-detail-metrics"><div><span>最新展示价</span><strong>'+money(last.price)+'</strong><small>'+(last.t?nowStr(last.t):'尚未采集')+'</small></div>'+
      '<div><span>最近一次调价</span><strong class="'+(delta&&delta.value?'tb-price-signal':'')+'">'+(delta?delta.direction+' '+delta.text:'—')+'</strong><small>'+(delta?(delta.percent==null?'无可比百分比':(delta.percent>0?'+':'')+delta.percent.toFixed(2)+'%')+' · '+nowStr(latestChange.t):'暂无已记录调价')+'</small></div>'+
      '<div><span>评价数量（页面展示）</span><strong class="tb-metric-text">'+esc(last.commentText||'—')+'</strong><small>不是销量；未显示时记未知</small></div>'+
      '<div><span>历史快照</span><strong>'+snaps.length+'<em> 帧</em></strong><small>有效价格 '+model.points.length+' 条</small></div></div>';
    if(last.priceReason||last.regionalStockText)html+='<p class="tb-scan-message">'+(last.priceReason?'价格说明：'+esc(last.priceReason)+'；':'')+'地区库存原文：'+esc(last.regionalStockText||'未显示')+'。不是精确库存，也不代表全国有货/无货。</p>';
    if(last.promo)html+='<div class="tb-promo-line"><span>当前促销</span><p>'+esc(last.promo)+'</p></div>';
    html+='<div class="tb-price-layout"><section class="tb-price-panel"><div class="tb-detail-section-heading"><h3>价格变化</h3><span>页面展示价 · '+model.points.length+' 个采集点</span></div>'+priceChart(snaps)+
      '<div class="tb-price-range"><span>留存记录最低 <b>'+money(model.min)+'</b></span><span>留存记录最高 <b>'+money(model.max)+'</b></span></div></section>';
    html+='<aside class="tb-price-events"><div class="tb-detail-section-heading"><h3>调价记录</h3><span>'+priceChanges.length+' 条</span></div>';
    if(priceChanges.length)html+='<ol>'+priceChanges.slice(0,6).map(function(c){var d=priceDelta(c);return '<li><time>'+nowStr(c.t)+'</time><div><b>'+money(c.from)+'</b><span> → </span><b>'+money(c.to)+'</b></div><p>'+d.direction+' '+d.text+(d.percent==null?'':' · '+(d.percent>0?'+':'')+d.percent.toFixed(2)+'%')+'</p></li>';}).join('')+'</ol>';
    else html+='<div class="tb-event-empty">暂无已记录的调价。首次采集建立基线；未开启价格监控时不生成调价事件。</div>';
    html+='</aside></div>';
    var other=changes.filter(function(c){return c.field!=='price';});
    if(other.length)html+='<details class="tb-other-events"><summary>其他异动 · '+other.length+' 条</summary><div>'+other.slice(0,20).map(function(c){return '<p><time>'+nowStr(c.t)+'</time> '+esc(c.text)+'</p>';}).join('')+'</div></details>';
    html+='<section class="tb-snapshot-panel"><div class="tb-detail-section-heading"><h3>采集明细</h3><span>展示价按原始快照保留</span></div><div class="tb-table-wrap"><table class="tb-snapshot-table"><thead><tr><th>采集时间</th><th class="num">页面展示价</th><th>较上一条有效价格</th><th>评价展示</th><th>采集方式</th></tr></thead><tbody>';
    var prior=null,rows=[];
    snaps.forEach(function(snap){
      var valid=typeof snap.price==='number'&&Number.isFinite(snap.price),difference=valid&&prior!=null?Math.round((snap.price-prior)*100)/100:null;
      rows.push('<tr><td><time>'+esc(new Date(snap.t).toLocaleString('zh-CN'))+'</time></td><td class="num">'+money(snap.price)+'</td><td>'+(difference==null?'—':difference===0?'未变':(difference<0?'−':'+')+money(Math.abs(difference)))+'</td><td>'+esc(snap.commentText||'—')+'</td><td>'+esc(sourceLabel(snap.tag))+'</td></tr>');
      if(valid)prior=snap.price;
    });
    html+=rows.reverse().join('')+'</tbody></table></div>';
    if(!snaps.length)html+='<div class="tb-chart-empty">尚无快照，在目标商品页采集后查看。</div>';
    if(last.origPrice!=null)html+='<details class="tb-reference-price"><summary>识别参考信息</summary><p>页面其他识别金额：'+money(last.origPrice)+'。此字段不保证是原价或划线价。</p></details>';
    return html+'</section>'+renderDetailArchive(e)+'</section>';
  }

  function renderList() {
    var h = '';
    if (view.showSet) {
      h += '<div class="tb-set"><b>设置</b><br>自动巡检间隔（未启用） <input type="number" id="cfgInt" value="' + cfg.intervalMin + '"> 分钟<br>' +
        '价格变动阈值 <input type="number" step="0.01" id="cfgPrice" value="' + cfg.priceThreshold + '"> 元<br>' +
        '已售变动阈值 <input type="number" id="cfgSales" value="' + cfg.salesThreshold + '"><br>' +
        '保留快照 <input type="number" id="cfgKeep" value="' + cfg.keepSnaps + '"> 帧<br>' +
        '<label><input type="checkbox" id="cfgAuto" ' + (cfg.autoOnLoad ? 'checked' : '') + '> 自动定时巡检（当前未启用）</label><br>' +
        '<button class="tb-btn pri" data-act="saveSet">保存</button> <button class="tb-btn" data-act="clear">清空全部数据</button></div>';
    }
    if (view.showDiag) {
      h += '<div class="tb-set"><b>字段诊断（当前页）</b><br><span style="color:#737373">看这里抓到了什么；不对就把内容发我，我改选择器。</span><br>';
      if (!lastDiag) h += '<span style="color:#a3a3a3">先点「采集当前页」</span>';
      else {
        ['title', 'price', 'commentText', 'shop', 'img'].forEach(function (k) {
          h += '<div style="margin-top:6px"><b>' + k + '</b>（选中：' + esc(lastDiag.fields[k] == null ? '-' : String(lastDiag.fields[k]).slice(0, 90)) + '）</div>';
          (lastDiag.diag[k] || []).slice(0, 5).forEach(function (d) {
            h += '<div style="color:#737373;font-size:10px">· ' + esc(d.src) + ' → ' + esc(String(d.v).slice(0, 110)) + '</div>';
          });
        });
      }
      h += '</div>';
    }
    h += '<input class="tb-search" id="tbSearch" placeholder="搜索标题 / 店铺 / ID" value="' + esc(view.search) + '">';

    if (view.tab === 'all' || view.tab === 'anomaly') {
      var list = allAnomalies();
      if (view.tab === 'all') list = list.slice(0, 8);
      if (list.length) {
        h += '<div class="tb-day">' + (view.tab === 'all' ? '今日异动汇总日报（点任意一条直达详情）' : '历史异动总账') + '</div>';
        var lastDay = '';
        var seenAlert = {};
        list.forEach(function (x) {
          var day = dayStr(x.a.t);
          var k = day + '|' + x.e.id + '|' + x.a.field + '|' + x.a.text;
          if (seenAlert[k]) return;
          seenAlert[k] = 1;
          if (day !== lastDay) { h += '<div class="tb-day">' + day + '</div>'; lastDay = day; }
          h += '<div class="tb-alert" data-jump="' + esc(x.ref) + '">[' + nowStr(x.a.t) + '] ' + esc(x.who.slice(0, 18)) + ' · ' + esc(x.a.text) + '</div>';
        });
      } else {
        h += '<div class="tb-empty">暂无异动。先采集几帧快照。</div>';
      }
    }

    var items = Object.keys(data.items).map(function (k) { return data.items[k]; });
    var stores = Object.keys(data.stores).map(function (k) { return data.stores[k]; });
    if (view.tab === 'anomaly') {
      items = items.filter(function (e) { return e.anomalies.length; });
      stores = stores.filter(function (s) { return s.anomalies.length || Object.keys(s.products).some(function (p) { return s.products[p].anomalies.length; }); });
    }
    items = items.filter(matchEntity);
    stores = stores.filter(matchEntity);

    if (view.tab === 'all' || view.tab === 'item' || view.tab === 'anomaly') {
      h += '<div class="tb-group"><span>竞品单品</span><span>' + items.length + '</span></div>';
      h += items.length ? items.map(itemCard).join('') : '<div class="tb-empty">还没有单品。在商品详情页点「+ 当前单品」。</div>';
    }
    if (view.tab === 'all' || view.tab === 'store' || view.tab === 'anomaly') {
      h += '<div class="tb-group"><span>目标店铺</span><span>' + stores.length + '</span></div>';
      h += stores.length ? stores.map(function (s) {
        var n = Object.keys(s.products).length;
        var bad = s.anomalies.length + Object.keys(s.products).reduce(function (a, k) { return a + s.products[k].anomalies.length; }, 0);
        return '<div class="tb-card' + (bad ? ' hot' : '') + '" data-detail="' + esc(s.id) + '~store">' +
          '<div class="tb-ttl">' + esc(s.name) + '</div><div class="tb-meta"><span>' + esc(storeCountLabel(s)) + '</span>' +
          (bad ? '<span class="tb-badge">异动 ' + bad + '</span>' : '') +
          '<span>' + (s.lastCollect ? nowStr(s.lastCollect) : '-') + '</span></div></div>';
      }).join('') : '<div class="tb-empty">还没有店铺。在店铺页点「+ 当前店铺」。</div>';
    }
    return h;
  }

  function gridCard(e) {
    var last = e.snaps && e.snaps.length ? e.snaps[e.snaps.length - 1] : {};
    var hot = e.anomalies && e.anomalies.length ? ' hot' : '';
    var ref = (e.kind === 'storeProduct' ? e.storeId + '~sp~' + e.id : e.id + '~item');
    var img = e.img || last.img || '';
    // 标题太长时截断到 40 字，避免卡片被标题撑爆
    var ttl = String(e.title || e.id);
    if (ttl.length > 44) ttl = ttl.slice(0, 42) + '…';
    var promo = last.promo || '';if(last.regionalStockText)promo=(promo?promo+' · ':'')+last.regionalStockText;
    return '<div class="tb-gcard' + hot + '">' +
      '<div data-detail="' + esc(ref) + '" style="cursor:pointer">' +
      '<div class="tb-card-media">'+productImage(e,'')+'</div>' +
      '<div class="gc-body">' +
      '<div class="gc-ttl">' + esc(ttl) + '</div>' +
      '<div class="gc-price">' + (last.price != null ? '¥' + last.price : '<span style="color:#657087;font-size:12px">'+esc(last.priceReason||'价格未读取')+'</span>') + '</div>' +
      (promo ? '<div class="gc-promo" title="' + esc(promo) + '">' + esc(promo) + '</div>' : '') +
      '<div class="gc-meta"><span>' + esc(last.commentText || '评价未显示') + '</span><span>' + (e.anomalies && e.anomalies.length ? '<span class="tb-badge">异动 ' + e.anomalies.length + '</span>' : '快照 ' + (e.snaps ? e.snaps.length : 0)) + '</span></div>' +
      '</div></div>' +
      '<div class="gc-foot">' +
      (e.kind === 'storeProduct'
        ? '<button class="gc-btn" data-act="addAsItem" data-id="' + esc(e.id) + '" data-store="' + esc(e.storeId) + '">+ 加入单品监控</button>'
        : '<span class="gc-tag">在监控</span>') +
      '<button class="gc-link" data-act="open" data-url="' + esc(e.url || '') + '">打开网页 ↗</button>' +
      '</div></div>';
  }

  function renderAdv() {
    var h='<div class="tb-adv-sec"><h3>界面外观</h3><p>沿用运营之旅统一排版。可切换内容组织方式，数据与功能保持一致。</p><div class="tb-row"><select class="tb-inp" id="tbAppearance" aria-label="选择界面外观"><option value="apple" '+(cfg.appearance!=='classic'?'selected':'')+'>异动优先</option><option value="classic" '+(cfg.appearance==='classic'?'selected':'')+'>采集优先</option></select><button class="tb-btn" data-act="saveAppearance">应用外观</button></div></div>'+renderStoreRules()+renderBackupTools();

    // 1. 分组
    var gl = groupList();
    h += '<div class="tb-adv-sec"><h3>自定义分组</h3><p>把竞品归类，方便批量筛选查看</p>';
    h += '<div style="margin-bottom:8px">' + (gl.length ? gl.map(function (g) { return '<span class="gbadge" data-act="pickGroup" data-g="' + esc(g) + '">' + esc(g) + '</span>'; }).join(' ') : '<span style="color:#a3a3a3;font-size:11px">暂无分组</span>') + '</div>';
    h += '<div class="tb-row"><input id="newGroup" class="tb-inp" placeholder="输入新分组名" style="width:160px"><button class="tb-btn" data-act="addGroup">新建分组</button></div>';
    if (view.detail) {
      var dr = view.detail.split('~');
      var targetId = dr[1] === 'sp' ? dr[2] : dr[0];
      h += '<div style="margin-top:8px;font-size:11px;color:#737373">当前商品归属：</div>';
      h += gl.length ? gl.map(function (g) { return '<span class="gbadge" data-act="assignGroup" data-g="' + esc(g) + '" data-id="' + esc(targetId) + '" data-kind="' + esc(dr[1]) + '" data-store="' + esc(dr[0]) + '">' + esc(g) + '</span>'; }).join(' ') : '<span style="font-size:11px;color:#a3a3a3">先建分组</span>';
    }
    h += '</div>';

    // 2. 批量添加
    h += '<div class="tb-adv-sec"><h3>链接导入（尚未适配）</h3><p>当前请直接打开京东店铺页采集。京东分享短链与批量链接导入尚未启用。</p>' +
      '<textarea id="bulkLinks" rows="4" placeholder="https://mall.jd.com/index-店铺ID.html" style="width:100%;border:1px solid #ddd;border-radius:4px;padding:8px;font-size:11px;box-sizing:border-box;outline:none"></textarea>' +
      '<div class="tb-row" style="margin-top:8px"><button class="tb-btn pri" data-act="bulkAdd">解析并添加</button></div></div>';

    // 3. 监控字段
    h += '<div class="tb-adv-sec"><h3>监控字段</h3><p>关闭某项后，不再对比也不报这类异动</p><div class="tb-row">';
    [['comments','评价展示变化（非销量）'],['price', '价格'], ['sales', '销量（未采集）'], ['promo', '促销（未采集）'], ['title', '标题'], ['newItem', '上新'], ['offShelf', '历史下架/重现（当前不自动判定）']].forEach(function (x) {
      h += '<label style="font-size:11px;margin-right:12px;display:inline-block"><input type="checkbox" data-watch="' + x[0] + '" ' + (cfg.watch[x[0]] !== false ? 'checked' : '') + '> ' + x[1] + '</label>';
    });
    h += '</div><div class="tb-row" style="margin-top:9px"><button class="tb-btn" data-act="saveWatch">保存字段设置</button></div></div>';

    // 4. 异动推送
    h += '<div class="tb-adv-sec"><h3>异动推送</h3><p>发现异动时推送到桌面或群机器人</p>' +
      '<div class="tb-row" style="margin-bottom:8px"><label style="font-size:12px"><input type="checkbox" id="notifyScan" ' + (cfg.notify.scanDesktop?'checked':'') + '> 采集结束或暂停时发系统通知</label></div>' +
      '<div class="tb-row" style="margin-bottom:8px"><label style="font-size:11px"><input type="checkbox" id="notifyDesktop" ' + (cfg.notify.desktop ? 'checked' : '') + '> 桌面通知</label>' +
      '<button class="tb-btn" data-act="askNotify">授权通知</button></div>' +
      '<div class="tb-row"><select id="notifyType" class="tb-inp"><option value="wecom"' + (cfg.notify.webhookType === 'wecom' ? ' selected' : '') + '>企业微信</option><option value="feishu"' + (cfg.notify.webhookType === 'feishu' ? ' selected' : '') + '>飞书</option><option value="dingtalk"' + (cfg.notify.webhookType === 'dingtalk' ? ' selected' : '') + '>钉钉</option></select>' +
      '<input id="notifyWebhook" class="tb-inp" value="' + esc(cfg.notify.webhook) + '" placeholder="Webhook 地址 https://..." style="flex:1;min-width:200px"></div>' +
      '<div class="tb-row" style="margin-top:9px"><button class="tb-btn" data-act="saveNotify">保存推送设置</button></div></div>';

    // 5. 采集参数
    h += '<div class="tb-adv-sec"><h3>采集设置</h3><p>翻页间隔固定15秒，每轮最多10个新页面；下列有效设置为价格阈值与快照保留数。</p><div class="tb-row">' +
      '<label style="font-size:11px">巡检间隔（未启用） <input type="number" id="cfgInt" class="tb-inp" value="' + cfg.intervalMin + '" style="width:64px"> 分钟</label>' +
      '<label style="font-size:11px">价格阈值 <input type="number" step="0.01" id="cfgPrice" class="tb-inp" value="' + cfg.priceThreshold + '" style="width:72px"> 元</label>' +
      '<label style="font-size:11px">销量阈值（未启用） <input type="number" id="cfgSales" class="tb-inp" value="' + cfg.salesThreshold + '" style="width:64px"></label>' +
      '<label style="font-size:11px">保留 <input type="number" id="cfgKeep" class="tb-inp" value="' + cfg.keepSnaps + '" style="width:64px"> 帧快照</label></div>' +
      '<div class="tb-row" style="margin-top:9px"><label style="font-size:11px"><input type="checkbox" id="cfgAuto" ' + (cfg.autoOnLoad ? 'checked' : '') + '> 自动定时巡检（当前未启用）</label>' +
      '<button class="tb-btn pri" data-act="saveSet">保存</button></div></div>';

    // 6. 字段诊断
    h += '<div class="tb-adv-sec"><h3>字段诊断</h3><p>看看当前页面到底抓到了什么</p>';
    if (!lastDiag) h += '<span style="font-size:11px;color:#a3a3a3">先在店铺页点一次「采集当前页」</span>';
    else {
      ['title', 'price', 'commentText', 'shop', 'img'].forEach(function (k) {
        h += '<div style="font-size:11px;margin-top:3px"><span style="color:#737373;display:inline-block;width:52px">' + k + '</span>' + esc(lastDiag.fields[k] == null ? '-' : String(lastDiag.fields[k]).slice(0, 120)) + '</div>';
      });
    }
    h += '</div>';

    // 7. 危险操作
    h += '<div class="tb-adv-sec"><h3>数据</h3><p>清空后所有快照与异动记录都会消失，无法恢复</p><div class="tb-row"><button class="tb-btn" data-act="export">导出异动 CSV</button><button class="tb-btn" data-act="backup">导出原始备份</button><button class="tb-btn tb-dgr" data-act="clear">清空全部数据</button></div></div>';

    var container=document.createElement('div');container.innerHTML=h;
    container.querySelectorAll('.tb-adv-sec').forEach(function(section){
      var label=document.createElement('div');label.className='tb-setting-label';
      var controls=document.createElement('div');controls.className='tb-setting-controls';
      Array.from(section.childNodes).forEach(function(node){
        if(node.nodeType===1&&(node.tagName==='H3'||node.tagName==='P'))label.appendChild(node);else controls.appendChild(node);
      });
      section.appendChild(label);section.appendChild(controls);
    });
    return container.innerHTML;

  }

  function resultNotice() {
    var result = data.activity.length ? data.activity[data.activity.length-1] : null;
    if (!result || (view.dismissedResultId === result.id || result.acknowledgedAt) || fullBusy || storageFailure) return '';
    var title = result.kind==='page'?(result.audit&&result.audit.unresolved?'本页识别不完整':'当前页采集结束'):result.status==='review'?'扫描已结束':result.status==='error'?'采集异常中断':'本批已暂停';
    if(result.storeId&&result.storeId!==getStoreId(location.href,document))title='上次采集记录 · '+title;
    return '<section id="tb-result-notice" class="tb-result" data-result-state="' + esc(result.status) + '" role="status" aria-live="polite"><div class="tb-result-line"><strong>' + title + '</strong><span>' + esc(result.name) + ' · 本批保存 ' + result.batchCount + ' 件</span><time>' + nowStr(result.at) + '</time>' +
      '<button class="tb-result-close" data-act="dismissResult" aria-label="关闭采集结果提示">关闭</button></div>' +
      '<details class="tb-result-details"><summary>查看采集结果</summary><div><p>本批 <b>' + result.batchCount + '</b> 件 · 本轮去重 <b>' + result.runCount + '</b> 件 · 历史档案 <b>' + result.historyCount + '</b> 件</p>' +
      '<p>耗时 ' + Math.max(0,Math.round((result.durationMs||0)/1000)) + ' 秒。' + esc(result.reason) + '。未判定下架。</p>' +
      '<div class="tb-row"><button class="tb-btn" data-act="resultDetail" data-store="' + esc(result.storeId) + '">查看这家店</button><button class="tb-btn" data-act="tasks">全部采集记录</button></div></div></details>' +
      (view.noticeError?'<p class="tb-result-error">'+esc(view.noticeError)+'</p>':'')+(result.audit?renderJDAudit(result.audit):'')+(result.kind==='scan'&&result.storeId===fullRun.storeId?renderJDReport():'')+'</section>';
  }
  function collectionFeedback() {
    // One place for task feedback: completed result OR running/idle context, never both.
    if(fullBusy||storageFailure||((fullRun.active||fullRun.paused)&&scanBelongsToPage()))return scanStatus();
    return resultNotice() || scanStatus();
  }
  function renderTasks() {
    var rows = data.activity.slice().reverse();
    return renderQueue()+renderJDReport()+renderJDRunLog()+'<div class="tb-page-title"><div><h2>最近采集</h2><p>每条记录是一批实际采集结果，商品ID去重，不按采集次数相加。</p></div><button class="tb-btn" data-act="compare">对比两次采集</button><button class="tb-btn" data-act="products">返回商品</button></div>' +
      (rows.length ? '<div class="tb-table-wrap"><table class="tb-products-table"><thead><tr><th>店铺 / 结束时间</th><th class="num">本批</th><th class="num">本轮去重</th><th>结果</th><th>操作</th></tr></thead><tbody>' + rows.map(function(r) {
        return '<tr><td><strong>' + esc(r.name) + '</strong><small>' + nowStr(r.at) + '</small></td><td class="num">' + r.batchCount + ' 件</td><td class="num">' + r.runCount + ' 件</td><td>' + esc(r.reason) + '</td><td><button class="tb-btn" data-act="resultDetail" data-store="' + esc(r.storeId) + '">查看店铺</button></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="tb-empty">尚无采集记录。在店铺页采集后，这里会保留最近30批结果。</div>');
  }
  function productTable(products) {
    return '<div class="tb-table-wrap"><table class="tb-products-table tb-products-list"><thead><tr><th>商品 / 归属</th><th class="num">展示价</th><th class="num">评价展示</th><th>地区库存提示（原文）</th><th>最近读取</th><th class="num">异动</th><th>操作</th></tr></thead><tbody>' + products.map(function(e) {
      var last=e.snaps.length?e.snaps[e.snaps.length-1]:{};
      var ref=e.kind==='storeProduct'?e.storeId+'~sp~'+e.id:e.id+'~item';
      var owner=e.kind==='storeProduct'?(data.stores[e.storeId]||{}).name:e.shop;
      return '<tr><td><button class="tb-product-name" data-detail="' + esc(ref) + '">' + productImage(e,'tb-table-media') + '<span><strong>' + esc(e.title||e.id) + '</strong><small>' + esc(owner||'独立单品') + ' · <code>' + esc(e.id) + '</code></small></span></button></td>' +
        '<td class="num" data-label="展示价">' + (last.price==null?'—':'¥'+Number(last.price).toFixed(2)) + (last.priceReason?'<small>'+esc(last.priceReason)+'</small>':'')+'</td><td class="num" data-label="评价">' + esc(last.commentText||'—') + '</td><td data-label="地区库存提示">'+esc(last.regionalStockText||'未显示')+'</td><td data-label="读取">' + (last.t?nowStr(last.t):'—') + '</td><td class="num" data-label="异动">' + e.anomalies.length + '</td><td><button class="tb-btn" data-act="open" data-url="'+esc(e.url)+'">原网页</button></td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function monitorKind(a) {
    return a.field==='price'?'price':a.field==='comments'?'comments':a.field==='sales'?'sales':a.field==='new'?'new':a.field==='off'||a.field==='back'?'listing':'other';
  }
  function monitorEvents() {
    var seen=new Set(),today=dayStr();
    return allAnomalies().filter(function(x){
      if(view.monitorPeriod==='today'&&dayStr(x.a.t)!==today)return false;
      if(view.storeFilter){
        if(x.e.kind==='store'&&x.e.id!==view.storeFilter)return false;
        if(x.e.kind==='storeProduct'&&x.e.storeId!==view.storeFilter)return false;
        if(x.e.kind==='item'&&!(data.stores[view.storeFilter]&&data.stores[view.storeFilter].products[x.e.id]))return false;
      }
      var key=(x.a.itemId||x.e.id)+'|'+x.a.field+'|'+x.a.t+'|'+x.a.text;
      if(seen.has(key))return false;seen.add(key);return true;
    });
  }
  function renderClassicMonitorOverview() {
    var events=monitorEvents(),counts={price:0,comments:0,sales:0,new:0,listing:0,other:0};
    events.forEach(function(x){counts[monitorKind(x.a)]++;});
    var period=view.monitorPeriod==='today'?'今天':'全部留存';
    events.sort(function(a,b){var rank={unread:0,read:1,done:2};return rank[eventState(a).status]-rank[eventState(b).status]||b.a.t-a.a.t;});
    var selected=events.filter(function(x){return (view.monitorType==='all'||monitorKind(x.a)===view.monitorType)&&(!view.eventStatus||eventState(x).status===view.eventStatus);});
    var pages=Math.max(1,Math.ceil(selected.length/30));view.monitorPage=Math.max(1,Math.min(view.monitorPage||1,pages));
    var priceDown=events.filter(function(x){return x.a.field==='price'&&Number.isFinite(x.a.from)&&Number.isFinite(x.a.to)&&x.a.to<x.a.from;}).length;
    var cardSpecs=[['price','价格变化',counts.price+'','其中降价 '+priceDown+' 条',cfg.watch.price!==false],['other','主图 / 标题等变化',counts.other+'','列表观察到的字段变化',true],['new','首次发现',counts.new+'','首次发现，不确认上架日期',cfg.watch.newItem!==false],['comments','评价展示变化',counts.comments+'','评价不是销量',cfg.watch.comments!==false]];
    var h='<div class="tb-monitor-scope"><div class="tb-row"><button class="tb-btn" data-act="monitorPeriod" data-period="today" aria-pressed="'+(view.monitorPeriod==='today')+'">今天</button><button class="tb-btn" data-act="monitorPeriod" data-period="all" aria-pressed="'+(view.monitorPeriod==='all')+'">全部留存</button><select class="tb-inp" id="tbStoreFilter" aria-label="按店铺筛选异动"><option value="">全部店铺</option>'+Object.values(data.stores).map(function(st){return '<option value="'+esc(st.id)+'" '+(view.storeFilter===st.id?'selected':'')+'>'+esc(st.name)+'</option>';}).join('')+'</select></div><span>'+period+'记录 '+events.length+' 条异动</span></div>';
    h+='<div class="tb-monitor-cards">'+cardSpecs.map(function(c){return '<button class="tb-monitor-card" data-act="monitorType" data-type="'+c[0]+'" aria-pressed="'+(view.monitorType===c[0])+'"><span>'+c[1]+'</span><strong>'+c[2]+(c[0]==='listing'?'':'<small> 条</small>')+'</strong><p>'+esc(c[3])+'</p>'+(!c[4]&&c[0]!=='listing'?'<em>已关闭新事件生成</em>':'')+'</button>';}).join('')+'</div>';
    h+=renderQueue()+renderHealthSummary();
    h+='<div class="tb-row"><label>处理状态 <select id="tbEventStatus" class="tb-inp">'+[['','全部'],['unread','未读'],['read','已读'],['done','已处理']].map(function(x){return '<option value="'+x[0]+'" '+(view.eventStatus===x[0]?'selected':'')+'>'+x[1]+'</option>';}).join('')+'</select></label></div>';
    h+='<section class="tb-monitor-feed"><div class="tb-panel-heading"><div><h2>异动记录</h2><span>'+selected.length+' 条</span></div><div class="tb-row"><button class="tb-btn" data-act="export">导出当前异动</button><button class="tb-btn" data-act="products">查看全部商品</button></div></div><div class="tb-tabs">'+[['all','全部',events.length],['price','价格',counts.price],['comments','评价变化',counts.comments],['new','首次发现',counts.new],['listing','下架 / 重现',counts.listing],['other','主图 / 标题等',counts.other]].map(function(c){return '<button class="tb-tab '+(view.monitorType===c[0]?'on':'')+'" data-act="monitorType" data-type="'+c[0]+'">'+c[1]+' '+c[2]+'</button>';}).join('')+'</div>';
    if(selected.length)h+='<div class="tb-table-wrap"><table class="tb-event-table"><thead><tr><th>时间</th><th>监控项</th><th>商品 / 店铺</th><th>变化内容</th><th>操作</th></tr></thead><tbody>'+selected.slice((view.monitorPage-1)*30,view.monitorPage*30).map(function(x){
      var names={price:'价格变化',comments:'评价展示变化',sales:'历史销量记录',new:'首次发现',off:'历史疑似下架',back:'重新出现',title:'标题变化',promo:'促销变化',coverImage:'封面图变化',images:'主图变化',skuImage:'SKU图变化',skuPrice:'SKU价格',skuStock:'SKU可售状态'};
      var ref=x.a.itemId&&x.e.kind==='store'&&x.e.products[x.a.itemId]?x.e.id+'~sp~'+x.a.itemId:x.ref;
      var who=x.a.itemId&&x.e.kind==='store'&&x.e.products[x.a.itemId]?x.e.products[x.a.itemId].title:x.who;
      var owner=x.e.kind==='storeProduct'?(data.stores[x.e.storeId]||{}).name:x.e.kind==='store'?x.e.name:x.e.shop;
      var change=x.a.field==='price'&&priceDelta(x.a)?money(x.a.from)+' → '+money(x.a.to)+'（'+priceDelta(x.a).direction+' '+priceDelta(x.a).text+'）':x.a.text;
      return '<tr><td><time>'+nowStr(x.a.t)+'</time></td><td><span class="tb-event-kind">'+esc(names[x.a.field]||'其他')+'</span></td><td><strong>'+esc(who||x.e.id)+'</strong><small>'+esc(owner||'独立单品')+'</small></td><td>'+esc(change)+'</td><td><button class="tb-btn" data-detail="'+esc(ref)+'">查看详情</button>'+eventControls(x)+'</td></tr>';
    }).join('')+'</tbody></table></div>';
    else h+='<div class="tb-monitor-empty"><strong>'+period+'暂无这类已记录异动</strong><p>首次采集只建立基线；后续采集发现变化后会出现在这里。</p></div>';
    h+='<div class="tb-pagination"><span>第 '+view.monitorPage+' / '+pages+' 页 · 每页30条</span><div class="tb-row"><button class="tb-btn" data-act="monitorPrev" '+(view.monitorPage===1?'disabled':'')+'>上一页</button><button class="tb-btn" data-act="monitorNext" '+(view.monitorPage===pages?'disabled':'')+'>下一页</button></div></div></section>';
    h+='<details class="tb-monitor-capabilities"><summary>监控范围与口径</summary><div><p><b>京东列表已接入：</b>页面展示价、商品ID、标题、主图链接与评价展示；评价不是销量。首次发现不确认上架日期。</p><p><b>尚未自动判断：</b>商品下架仍不从列表缺失推断。销量、详情SKU价格/库存、详情图、促销、PLUS与券后价尚未采集；缺失不当作零或正常。</p><p>上新线索只表示该商品首次进入本地档案；没有从列表看到，不等于已下架。统计为留存事件条数，不是商品数或订单量。</p></div></details>';
    return '<div class="tb-monitor-home">'+(capacityUsage>=0.8?'<p role="status">本地存储已用 '+Math.round(capacityUsage*100)+'%，请到设置检查容量并导出备份。</p>':'')+h+'</div>';
  }
  function renderMonitorOverview() {
    var events=monitorEvents(),counts={price:0,comments:0,sales:0,new:0,listing:0,other:0};
    events.forEach(function(x){counts[monitorKind(x.a)]++;});
    var period=view.monitorPeriod==='today'?'今天':'全部留存';
    events.sort(function(a,b){var rank={unread:0,read:1,done:2};return rank[eventState(a).status]-rank[eventState(b).status]||b.a.t-a.a.t;});
    var selected=events.filter(function(x){return (view.monitorType==='all'||monitorKind(x.a)===view.monitorType)&&(!view.eventStatus||eventState(x).status===view.eventStatus);});
    var pages=Math.max(1,Math.ceil(selected.length/30));view.monitorPage=Math.max(1,Math.min(view.monitorPage||1,pages));
    var priceDown=events.filter(function(x){return x.a.field==='price'&&Number.isFinite(x.a.from)&&Number.isFinite(x.a.to)&&x.a.to<x.a.from;}).length;
    var cardSpecs=[['price','价格变化',counts.price+'','其中降价 '+priceDown+' 条',cfg.watch.price!==false],['other','主图 / 标题等变化',counts.other+'','列表观察到的字段变化',true],['new','首次发现',counts.new+'','首次发现，不确认上架日期',cfg.watch.newItem!==false],['comments','评价展示变化',counts.comments+'','评价不是销量',cfg.watch.comments!==false]];
    var h='<div class="tb-home-toolbar"><div class="tb-period-control"><button class="tb-btn" data-act="monitorPeriod" data-period="today" aria-pressed="'+(view.monitorPeriod==='today')+'">今天</button><button class="tb-btn" data-act="monitorPeriod" data-period="all" aria-pressed="'+(view.monitorPeriod==='all')+'">全部留存</button></div><div class="tb-home-filters"><label>店铺<select class="tb-inp" id="tbStoreFilter" aria-label="按店铺筛选异动"><option value="">全部店铺</option>'+Object.values(data.stores).map(function(st){return '<option value="'+esc(st.id)+'" '+(view.storeFilter===st.id?'selected':'')+'>'+esc(st.name)+'</option>';}).join('')+'</select></label><label>处理状态<select id="tbEventStatus" class="tb-inp">'+[['','全部'],['unread','未读'],['read','已读'],['done','已处理']].map(function(x){return '<option value="'+x[0]+'" '+(view.eventStatus===x[0]?'selected':'')+'>'+x[1]+'</option>';}).join('')+'</select></label></div><span class="tb-home-period-note">'+period+' · '+events.length+' 条异动</span></div><div class="tb-dashboard-grid"><div class="tb-home-main">';
    h+='<div class="tb-monitor-cards">'+cardSpecs.map(function(c){return '<button class="tb-monitor-card" data-act="monitorType" data-type="'+c[0]+'" aria-pressed="'+(view.monitorType===c[0])+'"><span>'+c[1]+'</span><strong>'+c[2]+(c[0]==='listing'?'':'<small> 条</small>')+'</strong><p>'+esc(c[3])+'</p>'+(!c[4]&&c[0]!=='listing'?'<em>已关闭新事件生成</em>':'')+'</button>';}).join('')+'</div>';
    h+='<section class="tb-monitor-feed"><div class="tb-panel-heading"><div><h2>异动记录</h2><span>'+selected.length+' 条</span></div><div class="tb-row"><button class="tb-btn" data-act="export">导出当前异动</button><button class="tb-btn" data-act="products">查看全部商品</button></div></div><div class="tb-tabs">'+[['all','全部',events.length],['price','价格',counts.price],['comments','评价变化',counts.comments],['new','首次发现',counts.new],['listing','下架 / 重现',counts.listing],['other','其他',counts.other]].map(function(c){return '<button class="tb-tab '+(view.monitorType===c[0]?'on':'')+'" data-act="monitorType" data-type="'+c[0]+'">'+c[1]+' '+c[2]+'</button>';}).join('')+'</div>';
    if(selected.length)h+='<div class="tb-table-wrap"><table class="tb-event-table"><thead><tr><th>时间</th><th>监控项</th><th>商品 / 店铺</th><th>变化内容</th><th>操作</th></tr></thead><tbody>'+selected.slice((view.monitorPage-1)*30,view.monitorPage*30).map(function(x){
      var names={price:'价格变化',comments:'评价展示变化',sales:'历史销量记录',new:'首次发现',off:'历史疑似下架',back:'重新出现',title:'标题变化',promo:'促销变化',coverImage:'封面图变化',images:'主图变化',skuImage:'SKU图变化',skuPrice:'SKU价格',skuStock:'SKU可售状态'};
      var ref=x.a.itemId&&x.e.kind==='store'&&x.e.products[x.a.itemId]?x.e.id+'~sp~'+x.a.itemId:x.ref;
      var who=x.a.itemId&&x.e.kind==='store'&&x.e.products[x.a.itemId]?x.e.products[x.a.itemId].title:x.who;
      var owner=x.e.kind==='storeProduct'?(data.stores[x.e.storeId]||{}).name:x.e.kind==='store'?x.e.name:x.e.shop;
      var change=x.a.field==='price'&&priceDelta(x.a)?money(x.a.from)+' → '+money(x.a.to)+'（'+priceDelta(x.a).direction+' '+priceDelta(x.a).text+'）':x.a.text;
      return '<tr><td><time>'+nowStr(x.a.t)+'</time></td><td><span class="tb-event-kind">'+esc(names[x.a.field]||'其他')+'</span></td><td><strong>'+esc(who||x.e.id)+'</strong><small>'+esc(owner||'独立单品')+'</small></td><td>'+esc(change)+'</td><td><button class="tb-btn" data-detail="'+esc(ref)+'">查看详情</button>'+eventControls(x)+'</td></tr>';
    }).join('')+'</tbody></table></div>';
    else h+='<div class="tb-monitor-empty"><div class="tb-empty-mark" aria-hidden="true">'+navIcon('tasks')+'</div><strong>'+period+'暂无这类已记录异动</strong><p>首次采集只建立基线；后续采集发现变化后会出现在这里。</p><div class="tb-row"><button class="tb-btn" data-act="products">查看商品档案</button><button class="tb-text-btn" data-act="compare">对比采集记录</button></div></div>';
    h+='<div class="tb-pagination"><span>第 '+view.monitorPage+' / '+pages+' 页 · 每页30条</span><div class="tb-row"><button class="tb-btn" data-act="monitorPrev" '+(view.monitorPage===1?'disabled':'')+'>上一页</button><button class="tb-btn" data-act="monitorNext" '+(view.monitorPage===pages?'disabled':'')+'>下一页</button></div></div></section>';
    h+='</div><aside class="tb-home-rail" aria-label="巡检与采集状态">'+renderHomeScope()+renderQueue()+renderHealthSummary()+'<section class="tb-rail-panel tb-rail-result"><h2>最近采集</h2>'+collectionFeedback()+'</section>';
    h+='<details class="tb-monitor-capabilities"><summary>监控范围与口径</summary><div><p><b>京东列表已接入：</b>页面展示价、商品ID、标题、主图链接与评价展示；评价不是销量。首次发现不确认上架日期。</p><p><b>尚未自动判断：</b>商品下架仍不从列表缺失推断。销量、详情SKU价格/库存、详情图、促销、PLUS与券后价尚未采集；缺失不当作零或正常。</p><p>上新线索只表示该商品首次进入本地档案；没有从列表看到，不等于已下架。统计为留存事件条数，不是商品数或订单量。</p></div></details>';
    return '<div class="tb-monitor-home">'+(capacityUsage>=0.8?'<p role="status">本地存储已用 '+Math.round(capacityUsage*100)+'%，请到设置检查容量并导出备份。</p>':'')+h+'</aside></div></div>';
  }
  function renderHomeScope(){
    var stores=view.storeFilter&&data.stores[view.storeFilter]?[data.stores[view.storeFilter]]:Object.values(data.stores),items=Object.values(data.items).filter(function(e){return !view.storeFilter||stores.some(function(st){return !!st.products[e.id];});}),ids=new Set(items.map(function(e){return e.id;})),last=0;
    stores.forEach(function(st){Object.keys(st.products).forEach(function(id){ids.add(id);});last=Math.max(last,st.lastCollect||0);});items.forEach(function(e){last=Math.max(last,((e.snaps||[]).slice(-1)[0]||{}).t||0);});
    return '<section class="tb-rail-panel tb-scope-panel"><div class="tb-rail-heading"><h2>监控范围</h2><button class="tb-text-btn" data-act="stores">管理</button></div><dl><div><dt>目标店铺</dt><dd>'+stores.length+'<small> 家</small></dd></div><div><dt>历史商品档案</dt><dd>'+ids.size+'<small> 件</small></dd></div></dl><p>最近观察 '+(last?nowStr(last):'尚未采集')+'</p><small>历史档案去重统计，不代表当前在售数。</small></section>';
  }
  function canonicalImage(value){try{var u=new URL(value,location.href);u.protocol='https:';if(/(^|\.)360buyimg\.com$/.test(u.hostname)){u.hostname='img.360buyimg.com';u.pathname=u.pathname.replace(/^\/n\d+\/(?=jfs\/)/,'/');}u.pathname=u.pathname.replace(/_(?:\d+x\d+|\d+x\d+q\d+)(?:\.[a-z]+)?$/i,'');['width','height','w','h','quality'].forEach(function(k){u.searchParams.delete(k);});return u.href;}catch(e){return '';}}
  function imageSet(values){return Array.from(new Set((values||[]).map(canonicalImage).filter(Boolean))).sort();}
  function applyDetailArchive(entity,cur,tag){
    if(!cur)return [];var old=entity.detailArchive,changes=[],t=Date.now();
    function event(field,text,from,to){if(!filterByWatch({field:field}))return;var a={field:field,text:text,from:from,to:to,t:t,label:tag==='manual'?'手动重采':'巡检',who:entity.title||entity.id,targetId:entity.id,storeId:entity.storeId||''};changes.push(a);entity.anomalies.push(a);}
    var images=Array.from(new Set((cur.images||[]).map(function(u){return usableImageURL(u);}).filter(Boolean)));if(old&&images.length&&old.images&&old.images.length&&JSON.stringify(imageSet(images))!==JSON.stringify(imageSet(old.images)))event('images','详情主图链接发生变化',old.images,images);
    if(old&&cur.skuKnown&&old.skuKnown)Object.keys(cur.skus||{}).forEach(function(id){var n=cur.skus[id],p=old.skus[id];if(!p)return;var name=n.label||id;
      if(Number.isFinite(p.price)&&Number.isFinite(n.price)&&p.price!==n.price)event('skuPrice','SKU '+name+'：'+p.price+' → '+n.price,p.price,n.price);
      if(typeof p.available==='boolean'&&typeof n.available==='boolean'&&p.available!==n.available)event('skuStock','SKU '+name+'：'+(n.available?'恢复可售':'不可售'),p.available,n.available);
      if((p.images||[]).length&&(n.images||[]).length&&JSON.stringify(imageSet(p.images))!==JSON.stringify(imageSet(n.images)))event('skuImage','SKU '+name+' 图片链接发生变化',p.images,n.images);
    });
    var stored={t:t,detailImages:(cur.detailImages||[]).length?cur.detailImages:old&&old.detailImages||[],detailObservedAt:(cur.detailImages||[]).length?t:old&&old.detailObservedAt||0,images:images.length?images:old&&old.images||[],imagesObservedAt:images.length?t:old&&old.imagesObservedAt||0,skus:cur.skuKnown?JSON.parse(JSON.stringify(cur.skus)):old&&old.skus||{},skuKnown:!!(cur.skuKnown||old&&old.skuKnown),skuObservedAt:cur.skuKnown?t:old&&old.skuObservedAt||0,lastReadSkuKnown:!!cur.skuKnown,error:cur.error||''};
    if(old&&changes.length){entity.detailHistory=entity.detailHistory||[];entity.detailHistory.push(old);entity.detailHistory=entity.detailHistory.slice(-5);}
    entity.detailArchive=stored;entity.anomalies=entity.anomalies.slice(-500);return changes;
  }
  function renderDetailArchive(e){if(!e.detailArchive)return '<section class="tb-snapshot-panel"><h3>详情规格（尚未采集）</h3><p>当前只读取列表主图，不读取SKU价格、精确库存或详情图。</p></section>';
var a=e.detailArchive;if(!a)return '<section class="tb-snapshot-panel"><h3>历史详情档案（本版不更新）</h3><p>尚未在商品详情页读取。列表采集不会获得完整SKU信息。</p></section>';return '<section class="tb-snapshot-panel"><h3>历史详情档案（本版不更新）</h3><p>主图 '+a.images.length+' 张 · '+(a.imagesObservedAt?nowStr(a.imagesObservedAt):'未读取')+'；SKU '+Object.keys(a.skus||{}).length+' 个 · '+(a.skuObservedAt?nowStr(a.skuObservedAt):'未读取')+'</p>'+(!a.lastReadSkuKnown?'<p>本次未读到SKU，以下可能是上次成功读取的数据。</p>':'')+'<div class="tb-row">'+a.images.slice(0,8).map(function(u){return '<img style="width:64px;height:64px;object-fit:contain" src="'+esc(u)+'" alt="采集主图">';}).join('')+'</div><details><summary>展开SKU明细（可售状态不是精确库存）</summary><div class="tb-table-wrap"><table><thead><tr><th>规格</th><th>展示价</th><th>状态</th></tr></thead><tbody>'+Object.values(a.skus||{}).map(function(v){return '<tr><td>'+esc(v.label||v.id)+'</td><td>'+money(v.price)+'</td><td>'+(v.available===true?'可售':v.available===false?'不可售':'未知')+'</td></tr>';}).join('')+'</tbody></table></div></details></section>';}
  function validateBackup(text){
    if(text.length>40*1024*1024)throw new Error('备份超过40MB，请拆分后恢复');
    var value=JSON.parse(text,function(k,v){if(['__proto__','prototype','constructor'].indexOf(k)>=0)throw new Error('备份包含不安全字段');return v;});
    if(value&&value.format==='tbmon-backup'){if(value.version!==1)throw new Error('不支持的备份版本');value=value.data;}
    function obj(v){return v&&typeof v==='object'&&!Array.isArray(v);}
    if(!obj(value)||!obj(value.items)||!obj(value.stores)||!obj(value.groups))throw new Error('这不是京东监控备份，缺少items/stores/groups');
    function check(e){if(e&&e.url){var u;try{u=new URL(e.url);}catch(err){throw new Error('备份包含无效链接');}if(!/^https?:$/.test(u.protocol))throw new Error('备份包含不支持的链接协议');if(!/(^|\.)jd\.com$/.test(u.hostname)||u.username||u.password||u.port)throw new Error('请使用京东版备份，不能混入其他平台链接');}if(!obj(e)||!Array.isArray(e.snaps)||!Array.isArray(e.anomalies))throw new Error('商品快照结构无效');['title','name','url','img','shop'].forEach(function(k){if(e[k]!=null&&typeof e[k]!=='string')throw new Error('备份文本字段格式无效');});if(e.detailArchive&&(!Array.isArray(e.detailArchive.images)||!obj(e.detailArchive.skus)||Object.values(e.detailArchive.skus).some(function(s){return !obj(s)||!Array.isArray(s.images); })))throw new Error('SKU档案结构无效');if(e.comparisonRuns!=null&&(!Array.isArray(e.comparisonRuns)||e.comparisonRuns.some(function(r){return !obj(r)||typeof r.id!=='string'||!Number.isFinite(r.at)||typeof r.storeId!=='string'||!Array.isArray(r.entries)||r.entries.some(function(v){return !obj(v)||v.id==null||(v.price!=null&&!Number.isFinite(v.price));});})))throw new Error('采集对比明细格式无效');if(e.detailArchive&&e.detailArchive.detailImages!=null&&!Array.isArray(e.detailArchive.detailImages))throw new Error('详情图格式无效');if(e.snaps.some(function(x){return !obj(x)||!Number.isFinite(x.t)||(x.price!=null&&!Number.isFinite(x.price));})||e.anomalies.some(function(x){return !obj(x)||!Number.isFinite(x.t)||typeof x.field!=='string';}))throw new Error('快照或异动记录无效');}
    Object.values(value.items).forEach(check);Object.values(value.stores).forEach(function(e){check(e);if(!obj(e.products))throw new Error('店铺商品结构无效');Object.values(e.products).forEach(check);});
    return normalizeData(value);
  }
  function mergeBackup(current,incoming){
    function merge(a,b){if(Array.isArray(a)&&Array.isArray(b)){var seen=new Set();return a.concat(b).filter(function(v){var k=JSON.stringify(v);if(seen.has(k))return false;seen.add(k);return true;}).sort(function(x,y){return (x.t||0)-(y.t||0);});}if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){var r=JSON.parse(JSON.stringify(a));Object.keys(b).forEach(function(k){r[k]=k in r?merge(r[k],b[k]):b[k];});return r;}return a===undefined?b:a;}
    return normalizeData(merge(current,incoming));
  }
  var pendingRestore=null,capacityText='点击检查可查看实际占用',capacityUsage=0;
  async function refreshCapacity(){if(typeof chrome==='undefined'||!chrome.storage||!chrome.storage.local.getBytesInUse)return;var bytes=await new Promise(function(resolve){chrome.storage.local.getBytesInUse(null,resolve);});var quota=chrome.storage.local.QUOTA_BYTES||10485760;capacityUsage=bytes/quota;capacityText=(bytes/1048576).toFixed(2)+' MB / '+(quota/1048576)+' MB'+(capacityUsage>=0.8?'，容量接近上限，建议导出备份':'');}
  function renderBackupTools(){return '<div class="tb-adv-sec"><h3>备份恢复与容量</h3><p>先读取备份并预览，再合并恢复。相同商品保留现有字段，补入历史记录。建议恢复前导出当前备份。</p><div class="tb-row"><input type="file" id="tbRestoreFile" accept=".json,application/json"><button class="tb-btn" data-tools="capacity">检查容量</button><span>'+esc(capacityText)+'</span></div>'+(pendingRestore?'<p>待恢复：独立商品 '+Object.keys(pendingRestore.items).length+' 件，店铺 '+Object.keys(pendingRestore.stores).length+' 家，店铺商品 '+Object.values(pendingRestore.stores).reduce(function(n,e){return n+Object.keys(e.products).length;},0)+' 件。</p><button class="tb-btn" data-tools="restore">确认合并恢复</button><button class="tb-btn" data-tools="cancelRestore">取消</button>':'')+'</div>';}
  panel.addEventListener('change',async function(e){if(e.target.id!=='tbRestoreFile'||!e.target.files[0])return;try{if(e.target.files[0].size>40*1024*1024)throw new Error('备份文件超过40MB');pendingRestore=validateBackup(await e.target.files[0].text());renderKeepingInputs();}catch(err){pendingRestore=null;toast('未导入：'+err.message);}});
  panel.addEventListener('click',async function(e){var b=e.target.closest('[data-tools]');if(!b)return;try{
    if(b.dataset.tools==='capacity'){if(typeof chrome!=='undefined'&&chrome.storage){var bytes=await new Promise(function(resolve){chrome.storage.local.getBytesInUse(null,resolve);});capacityText=(bytes/1048576).toFixed(2)+' MB / '+((chrome.storage.local.QUOTA_BYTES||10485760)/1048576)+' MB';}else capacityText='数据约 '+(new Blob([JSON.stringify(data)]).size/1048576).toFixed(2)+' MB；浏览器限额依环境';render();}
    if(b.dataset.tools==='cancelRestore'){pendingRestore=null;render();}
    if(b.dataset.tools==='restore'&&pendingRestore){if(fullBusy||jdPageBusy||dataResetBusy||storageFailure)throw new Error('请先停止采集并解决存储错误');var q=await extensionCall({type:'tbmon:queue',action:'status'});if(q.queue&&['running','paused'].indexOf(q.queue.status)>=0)throw new Error('请先结束巡检任务');if(!confirm('将备份历史合并到当前数据。建议已导出当前备份，是否继续？'))return;var beforeRestore=data;data=mergeBackup(data,pendingRestore);saveData();try{await flushStorage();}catch(err){data=beforeRestore;renderKeepingInputs();throw err;}pendingRestore=null;render();toast('备份已合并恢复');}
  }catch(err){toast(err.message);}});
  function eventKey(x){return JSON.stringify([x.e.kind,x.e.storeId||'',x.e.id,x.a.itemId||'',x.a.field,x.a.t,x.a.text]);}
  function eventState(x){return (data.eventState||{})[eventKey(x)]||{status:'unread',note:''};}
  function eventControls(x){var state=eventState(x),key=encodeURIComponent(eventKey(x));return '<select class="tb-inp" data-event-state="'+esc(key)+'" aria-label="异动处理状态">'+[['unread','未读'],['read','已读'],['done','已处理']].map(function(v){return '<option value="'+v[0]+'" '+(state.status===v[0]?'selected':'')+'>'+v[1]+'</option>';}).join('')+'</select><button class="tb-btn" data-event-note="'+esc(key)+'">备注</button>'+(state.note?'<small>'+esc(state.note)+'</small>':'');}
  panel.addEventListener('change',function(e){
    if(e.target.id==='tbEventStatus'){view.eventStatus=e.target.value;view.monitorPage=1;render();return;}
    if(e.target.hasAttribute('data-event-state')){if(storageFailure||dataResetBusy){toast(storageFailure||'正在清空数据');render();return;}var key=decodeURIComponent(e.target.dataset.eventState);data.eventState=data.eventState||{};var old=data.eventState[key]||{};if(['unread','read','done'].indexOf(e.target.value)<0)return;data.eventState[key]={status:e.target.value,note:old.note||'',updatedAt:Date.now()};saveData();render();}
  });
  panel.addEventListener('click',function(e){var b=e.target.closest('[data-event-note]');if(!b)return;if(storageFailure||dataResetBusy){toast(storageFailure||'正在清空数据');return;}var key=decodeURIComponent(b.dataset.eventNote);data.eventState=data.eventState||{};var old=data.eventState[key]||{status:'unread'},note=prompt('记录处理备注（最多500字）',old.note||'');if(note===null)return;data.eventState[key]={status:old.status,note:note.slice(0,500),updatedAt:Date.now()};saveData();render();});
  function renderStoreRules(){return '<div class="tb-adv-sec"><h3>按店提醒规则</h3><p>价格支持金额或百分比；重复相同变化在冷却期内只提醒一次。事件仍保留。</p>'+Object.values(data.stores).map(function(st){var r=(data.storeRules||{})[st.id]||{};return '<fieldset data-rule-form="'+esc(st.id)+'"><legend>'+esc(st.name)+'</legend><div class="tb-row"><label>价格门槛 <select class="tb-inp" name="mode">'+[['amount','金额'],['percent','百分比'],['either','满足任一'],['both','同时满足']].map(function(x){return '<option value="'+x[0]+'" '+((r.mode||'amount')===x[0]?'selected':'')+'>'+x[1]+'</option>';}).join('')+'</select></label>'+[['amount','金额（元）',cfg.priceThreshold],['percent','百分比（%）',1],['sales','销量变化（未启用）',cfg.salesThreshold],['cooldown','冷却（分钟）',60]].map(function(x){return '<label>'+x[1]+'<input class="tb-inp" style="width:90px" name="'+x[0]+'" type="number" min="0" step="0.01" value="'+(r[x[0]]==null?x[2]:r[x[0]])+'"></label>';}).join('')+'<button class="tb-btn" data-rule="'+esc(st.id)+'">保存规则</button></div></fieldset>';}).join('')+'</div>';}
  panel.addEventListener('click',function(e){var b=e.target.closest('[data-rule]');if(!b)return;if(storageFailure||dataResetBusy){toast(storageFailure||'正在清空数据');return;}try{var form=b.closest('[data-rule-form]'),r={mode:form.querySelector('[name="mode"]').value};['amount','percent','sales','cooldown'].forEach(function(k){var text=form.querySelector('[name="'+k+'"]').value;r[k]=Number(text);if(text===''||!Number.isFinite(r[k])||r[k]<0||r[k]>1000000)throw new Error('请输入有效的非负数值');});data.storeRules=data.storeRules||{};data.storeRules[b.dataset.rule]=r;saveData();toast('店铺规则已保存');}catch(err){toast(err.message);}});
  async function queueCapture(target) {return {ok:false,error:'京东采集适配待验证'};
    syncStorage();
    var entity=target.kind==='store'?data.stores[target.id]:data.items[target.id];
    if(!entity)throw new Error('目标已移除');
    var reason=collectionBlocked()?'页面需要验证':/^(passport|plogin)\.jd\.com$/.test(location.host)?'需要登录':'';
    function fail(text){entity.health=Object.assign({},entity.health,{status:reason?'blocked':'failed',lastAttempt:Date.now(),reason:text});saveData();return flushStorage().then(function(){return {ok:false,error:text};});}
    if(reason)return fail(reason);
    if(storageFailure||fullBusy)return fail(storageFailure||'页面正在采集');
    if(target.kind==='store') {
      if(!isStorePage(location.href)||getStoreId(location.href,document)!==target.id)return fail('店铺身份不一致，已停止巡检');
      var products=extractStoreProducts(document);if(!products.length)return fail('没有识别到商品，保留旧数据');
      var before=entity.lastCollect;await collectStore(false,true);await flushStorage();if(entity.lastCollect===before)return fail('本次店铺采集未成功保存');return {ok:true,status:'partial',count:products.length};
    }
    if(getItemId(location.href)!==target.id)return fail('商品身份不一致');
    var fields=extractFields(document,location.href).fields;if(!fields.title||fields.price==null)return fail('商品主要字段未加载');
    var beforeCount=entity.snaps.length,beforeTime=(entity.snaps.slice(-1)[0]||{}).t;await collectItem(false,true);await flushStorage();if(entity.snaps.length===beforeCount&&(entity.snaps.slice(-1)[0]||{}).t===beforeTime)return fail('本次商品采集未成功保存');return {ok:true,count:1};
  }
  var queueView=null;
  function renderQueue(){return '<section class="tb-queue"><h3>每日巡检（尚未启用）</h3><p>当前仅支持手动开始店铺自动翻页采集；不会每日定时访问店铺或商品详情。</p></section>';

    var q=queueView||{},status=q.status||'idle',running=status==='running',paused=status==='paused',active=running||paused;
    var labels={running:'正在巡检',paused:'已暂停',complete:'本轮完成',stopped:'本轮已结束',idle:'未开始'};
    if(!(typeof chrome!=='undefined'&&chrome.runtime&&chrome.runtime.id)&&!window.tbmonPreviewQueue)return '<details class="tb-monitor-capabilities"><summary>店铺巡检</summary><p>多目标巡检请使用Chrome扩展版。</p></details>';
    var targets=q.targets||[],available=Object.keys(data.stores).length+Object.keys(data.items).length,current=targets[q.index||0],daily=q.daily||{enabled:false,time:'09:00'};
    var primary=running?['pause','暂停巡检']:paused?['resume','继续巡检']:['start','开始巡检'];
    var h='<section class="tb-queue"><div class="tb-queue-head"><div class="tb-queue-title"><h3>店铺巡检</h3><span class="tb-queue-state" data-status="'+esc(status)+'">'+esc(labels[status]||'未开始')+'</span><span class="tb-queue-count">'+(targets.length?'已完成 '+(q.index||0)+' / '+targets.length+' 个目标':available+' 个监控目标')+'</span></div><div class="tb-queue-actions"><button class="tb-btn pri" data-queue="'+primary[0]+'" '+(!active&&!available?'disabled title="先添加监控店铺或单品"':'')+'>'+primary[1]+'</button>'+(q.tabId&&active?'<button class="tb-text-btn" data-queue="focus">打开巡检页</button>':'')+(active?'<details class="tb-more"><summary aria-label="更多巡检操作">更多</summary><div><button class="tb-btn" data-queue="stop">结束本轮</button></div></details>':'')+'</div></div>';
    h+='<p class="tb-queue-description">'+esc(q.reason||(running&&current?'正在检查：'+(current.name||current.id):available?'按顺序检查监控店铺与单品，遇到验证会暂停。':'在店铺或商品页面采集后，即可加入巡检。'))+'</p>';
    if(running&&targets.length)h+='<progress class="tb-queue-progress" max="'+targets.length+'" value="'+(q.index||0)+'" aria-label="巡检进度"></progress>';
    h+='<div class="tb-queue-foot"><details class="tb-queue-schedule" '+(view.queueScheduleOpen?'open':'')+'><summary>定时巡检<span>'+esc(daily.enabled?'每天 '+daily.time:'未开启')+'</span></summary><div class="tb-schedule-form"><label><input id="tbDailyEnabled" type="checkbox" '+(daily.enabled?'checked':'')+'> 每天自动巡检</label><label class="tb-time-label">执行时间<input class="tb-inp" id="tbDailyTime" type="time" value="'+esc(daily.time||'09:00')+'" aria-label="每日巡检时间"></label><button class="tb-btn" data-queue="daily">保存</button><small>浏览器运行时执行</small></div></details>';
    if(targets.length)h+='<details class="tb-queue-targets"><summary>查看目标 <span>'+targets.length+'</span></summary><div class="tb-queue-target-list">'+targets.map(function(t,i){var r=(q.results||[]).filter(function(x){return x.id===t.id;}).slice(-1)[0];return '<div><span>'+esc(t.name||t.id)+'</span><span>'+esc(i<(q.index||0)?'已检查':i===(q.index||0)&&paused?'待处理':'待检查')+'</span>'+(r&&r.reason?'<small>'+esc(r.reason)+'</small>':'')+'</div>';}).join('')+'</div></details>';
    if((q.history||[]).length)h+='<details class="tb-queue-targets"><summary>历史巡检 <span>'+q.history.length+'</span></summary>'+q.history.slice().reverse().map(function(run){return '<p>'+nowStr(run.startedAt)+' · '+run.index+' / '+run.total+' · '+esc(labels[run.status]||run.status)+'</p>';}).join('')+'</details>';
    if(q.notificationError)h+='<p class="tb-queue-description">系统通知未显示：'+esc(q.notificationError)+'。任务结果已保存在面板。</p>';
    return h+'</div></section>';
  }
  panel.addEventListener('toggle',function(e){if(e.target.classList&&e.target.classList.contains('tb-queue-schedule'))view.queueScheduleOpen=e.target.open;},true);
  panel.addEventListener('click',async function(e){var b=e.target.closest('[data-queue]');if(!b)return;try{var r=await extensionCall({type:'tbmon:queue',action:b.dataset.queue,daily:b.dataset.queue==='daily'?{enabled:panel.querySelector('#tbDailyEnabled').checked,time:panel.querySelector('#tbDailyTime').value}:undefined});queueView=r.queue;render();}catch(err){toast(err.message);}});
  function targetHealth(e) {
    var h=e.health||{},t=h.lastSuccess||e.lastCollect||((e.snaps||[]).slice(-1)[0]||{}).t||0;
    var stale=t&&Date.now()-t>24*3600000;
    return {time:t,label:h.status==='failed'?'采集失败':h.status==='blocked'?'需要人工验证':!t?'尚未采集':stale?'超过24小时未更新':h.status==='partial'?'已采集 · 局部覆盖':h.status==='success'?'已检查':'历史快照 · 覆盖未知',reason:h.reason||'历史数据未记录采集覆盖范围'};
  }
  function renderHealthSummary() {
    var targets=Object.values(data.stores).concat(Object.values(data.items));
    return '<details class="tb-monitor-capabilities"><summary>采集状态 · '+targets.length+' 个监控目标（超过24小时提示更新）</summary><div>'+targets.map(function(e){var h=targetHealth(e);return '<p><b>'+esc(e.name||e.title||e.id)+'</b> · '+esc(h.label)+' · '+(h.time?nowStr(h.time):'—')+'<br><small>'+esc(h.reason)+'</small></p>';}).join('')+'</div></details>';
  }
  function navIcon(kind) {
    var paths={overview:'M3 11l9-8 9 8 M5 10v10h14V10 M10 20v-6h4v6',products:'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',stores:'M3 10h18 M5 10v10h14V10 M3 10l2-6h14l2 6 M10 20v-6h4v6',tasks:'M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5',settings:'M4 7h16 M4 17h16 M9 4v6 M15 14v6'};
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[kind]+'"/></svg>';
  }
  function renderWorkbenchSidebar(section) {
 return '<nav class="jd-top-tabs" aria-label="监控工作台导航">'+[['overview','监控总览'],['products','商品档案'],['stores','店铺管理'],['tasks','采集记录'],['settings','设置与管理']].map(function(x){return '<button class="tb-wb-nav" data-act="'+(x[0]==='settings'?'adv':x[0])+'" aria-current="'+(section===x[0]?'page':'false')+'">'+x[1]+'</button>';}).join('')+'</nav>';
 }
  function renderStoreDirectory() {
    var stores=Object.values(data.stores);
    return '<div class="tb-store-directory"><div class="tb-panel-heading"><h2>监控中的店铺</h2><span>'+stores.length+' 家</span></div>' +
      (stores.length ? stores.map(function(st){
        var c=storeCounts(st);
        return '<article class="tb-store-entry"><div class="tb-store-identity">'+navIcon('stores')+'<div><h3>'+esc(st.name)+'</h3><small>最近更新 '+(c.at?nowStr(c.at):'尚未采集')+'</small></div></div><dl><div><dt>最近一轮</dt><dd>'+(c.run==null?'—':c.run)+'<span> 件</span></dd></div><div><dt>历史档案</dt><dd>'+c.history+'<span> 件</span></dd></div></dl><div class="tb-row"><button class="tb-btn" data-act="resultDetail" data-store="'+esc(st.id)+'">查看商品</button><button class="tb-btn" data-act="open" data-url="'+esc(st.url)+'">打开店铺</button></div></article>';
      }).join('') : '<div class="tb-empty">还没有监控店铺。在已适配的店铺页点“采集当前页”，即可加入这里。</div>') + '</div>';
  }
  function renderBig() {
    var itemN=Object.keys(data.items).length,storeN=Object.keys(data.stores).length;
    var section=view.showAdv?'settings':view.section||'products';
    var detailTitle=section==='products'&&view.detail?(view.detail.split('~')[1]==='store'?'店铺详情':'商品详情'):'';
    var titles={overview:'监控总览',products:'商品档案',stores:'店铺管理',tasks:'采集记录',compare:'采集对比',settings:'设置与管理'};
    var descriptions={overview:'先看竞争对手发生了什么变化，再进入商品核对。',products:'集中查看列表展示价、评价展示与最近一次变化。',stores:'按店铺管理目标，区分最近一轮与历史商品档案。',tasks:'查看每批采集结果、暂停原因和保存数量。',compare:'对照两次实际观察结果；列表缺席不代表下架。',settings:'管理分组、采集参数、提醒与本地数据。'};
    var content='';
    if(section==='overview')content=cfg.appearance==='classic'?renderClassicMonitorOverview():renderMonitorOverview();
    else if(section==='settings') content='<div class="tb-wb-settings">'+renderAdv()+'</div>';
    else if(section==='stores') content=renderStoreDirectory();
    else if(section==='tasks') content=renderTasks();
    else if(section==='compare')content=renderComparison();
    else if(view.detail) content=renderDetail();
    else {
      var products=Object.values(data.items);
      Object.values(data.stores).forEach(function(st){products=products.concat(Object.values(st.products));});
      products=products.filter(matchEntity);
      var unique=new Map();products.forEach(function(e){if(!unique.has(e.id)||e.kind==='item')unique.set(e.id,e);});
      products=Array.from(unique.values()).filter(function(e){return view.tab==='item'?e.kind==='item':view.tab==='store'?e.kind==='storeProduct':view.tab==='anomaly'?e.anomalies.length:true;});
      products.sort(function(a,b){return b.anomalies.length-a.anomalies.length;});
      var pages=Math.max(1,Math.ceil(products.length/60));view.page=Math.max(1,Math.min(view.page||1,pages));
      content='<section class="tb-product-panel"><div class="tb-panel-heading"><div><h2>商品列表</h2><span>'+products.length+' 条列表链接（ID去重）</span></div><div class="tb-row"><button class="tb-btn" data-act="layout">'+(view.layout==='table'?'图片视图':'表格视图')+'</button><details class="tb-more"><summary>导出</summary><div><button class="tb-btn" data-act="exportXlsx">导出带图 Excel</button><button class="tb-btn" data-act="exportAssets">导出素材 ZIP</button><button class="tb-btn" data-act="compare">对比两次采集</button><button class="tb-btn" data-act="exportProducts">导出文字 CSV</button><button class="tb-btn" data-act="export">导出异动记录</button></div></details></div></div>';
      content+='<div class="tb-filter-row"><input id="tbSearch" class="tb-inp" aria-label="搜索商品" placeholder="搜索商品、ID或分组" value="'+esc(view.search)+'"><select id="tbStoreFilter" class="tb-inp" aria-label="按店铺筛选"><option value="">全部店铺</option>'+Object.values(data.stores).map(function(st){return '<option value="'+esc(st.id)+'" '+(view.storeFilter===st.id?'selected':'')+'>'+esc(st.name)+'</option>';}).join('')+'</select>'+(view.search||view.storeFilter?'<button class="tb-btn" data-act="clearFilter">清除筛选</button>':'')+'</div>';
      content+='<div class="tb-tabs">'+['all:全部商品','anomaly:有异动','item:独立单品','store:店铺商品'].map(function(x){var parts=x.split(':');return '<button class="tb-tab '+(view.tab===parts[0]?'on':'')+'" data-tab="'+parts[0]+'">'+parts[1]+'</button>';}).join('')+'</div>';
      var slice=products.slice((view.page-1)*60,view.page*60);
      content+=products.length?(view.layout==='grid'?'<div class="tb-grid">'+slice.map(gridCard).join('')+'</div>':productTable(slice)):'<div class="tb-empty">当前范围没有商品。可调整筛选，或在目标页面开始采集。</div>';
      content+='<div class="tb-pagination"><span>'+products.length+' 件 · 第 '+view.page+' / '+pages+' 页</span><div class="tb-row"><button class="tb-btn" data-act="prevPage" '+(view.page===1?'disabled':'')+'>上一页</button><button class="tb-btn" data-act="nextPage" '+(view.page===pages?'disabled':'')+'>下一页</button></div></div></section>';
    }
    // One workspace shell. Navigation does not contain the shop objects or collection controls.
    var pageOps=(detailTitle||['overview','products'].indexOf(section)<0?'':'<button class="tb-btn" data-act="collect">采集当前页</button><button class="tb-btn pri" data-act="full" '+(fullBusy?'disabled':'')+'>'+(fullBusy?'正在采集':'自动翻页采集 / 续采')+'</button>')+'<button class="tb-btn" data-act="collapse">收起</button>';
    panel.innerHTML='<div class="tb-big tb-workbench '+(section==='overview'&&cfg.appearance!=='classic'?'tb-home-shell':'')+'">'+'<div class="tb-big-workspace tb-wb-main"><header class="tb-big-top tb-wb-header"><div><div class="tb-wb-breadcrumb">运营之旅 · 京东监控 / '+titles[section]+'</div><h1>'+(detailTitle||titles[section])+' · 京东监控</h1><p>'+(detailTitle?'按采集记录核对页面展示价与历史变化。':descriptions[section])+'</p></div><div class="ops">'+pageOps+'</div></header>'+renderWorkbenchSidebar(section)+'<div class="jd-draft-note" role="status">京东店铺列表采集 · 支持自动翻页，每页保存后间隔15秒；遇验证暂停，不打开详情。评价不计入销量。</div>' +
      '<main class="tb-big-content"><div class="tb-wb-feedback">'+((section!=='overview'||cfg.appearance==='classic')&&(((section==='products'||section==='overview')&&!view.detail)||fullBusy||storageFailure)?collectionFeedback():'')+renderFeatureJob()+'</div>'+content+'</main></div></div>';
    enhanceUi();
  }

  function scanStatus() {
    var sid=getStoreId(location.href,document),belongs=fullRun.storeId===sid,ownTask=fullBusy||belongs,taskStore=data.stores[fullRun.storeId],currentStore=data.stores[sid];
    var pageName=isStorePage(location.href)?(getStoreName(document)||sid||'店铺身份待加载'):'当前不是店铺列表页';
    var target=fullBusy&&taskStore?taskStore.name:pageName,paused=!fullBusy&&belongs&&(fullRun.active||fullRun.paused),stopping=fullBusy&&fullRun.stopRequested;
    var status=storageFailure?'error':fullBusy?(stopping?'stopping':'running'):paused?'paused':belongs&&fullRun.phase==='review'?'complete':'idle';
    var titles={error:'数据保存异常',running:'正在采集商品',stopping:'正在暂停采集',paused:'采集已暂停',complete:'本轮扫描已结束',idle:'等待开始采集'};
    var count=ownTask?Object.keys(fullRun.ids||{}).length:currentStore&&currentStore.lastResult?currentStore.lastResult.runCount:null;
    var countLabel=ownTask?'本轮已识别':'最近一轮',saved=Object.keys(((fullBusy?taskStore:currentStore)||{}).products||{}).length;
    var reason=storageFailure||(stopping?'正在收尾并保存本批数据，请稍候。':fullBusy?fullRun.reason||'正在读取当前页商品并逐页保存。':paused?fullRun.reason||'本轮进度已保留，可手动继续。':status==='complete'?fullRun.reason||'本批数据已保存，请核对覆盖范围。':'在当前店铺页开始采集，或打开已有目标继续。');
    var cooldown=Math.max(0,Math.ceil(((fullRun.cooldownUntil||0)-Date.now())/1000));var progress=ownTask&&fullRun.jdPager?'<p class="tb-scan-message">'+(fullRun.template==='scroll'?'滚动列表（非分页）':'当前第 '+(JDList.page(document)||fullRun.currentPage||'—')+' 页')+(fullRun.pageUpperBound?' · 可见页码上限 '+fullRun.pageUpperBound:'')+' · 已保存 '+Object.keys(fullRun.savedPages||{}).length+' 页 · 起始第 '+(fullRun.startPage||'—')+' 页</p>'+(fullRun.scope?'<p class="tb-scan-message">地区：'+esc(fullRun.scope.region)+' · 排序：'+esc(fullRun.scope.sort)+'；未知条件需人工核对。</p>':''):'';
    var actions=fullBusy?'<button class="tb-btn" data-act="pauseScan" '+(stopping?'disabled':'')+'>'+(stopping?'正在暂停…':'暂停采集')+'</button>':storageFailure?'<button class="tb-btn" data-act="backup">导出原始备份</button>':paused?'<button class="tb-btn pri" data-act="full" data-resume-scan="true" '+(cooldown?'disabled':'')+'>继续采集</button><button class="tb-text-btn" data-act="resetScan">结束本轮</button>':!ownTask&&(fullRun.active||fullRun.paused)?'<button class="tb-btn" data-act="full">采集当前店铺</button>':'';
    return '<section id="tb-scan-status" class="tb-scan-card" data-state="'+status+'" role="status" aria-live="polite" aria-busy="'+fullBusy+'"><div class="tb-scan-heading"><div><span class="tb-scan-eyebrow">'+(fullBusy||paused?'分批采集':'采集状态')+'</span><h3>'+titles[status]+'</h3></div>'+actions+'</div><p class="tb-scan-target" title="'+esc(target)+'">'+esc(target)+'</p><div class="tb-scan-numbers"><div><span>'+countLabel+'</span><strong>'+((count==null)?'—':count)+'<small> 件</small></strong></div><div><span>本地商品档案</span><strong>'+saved+'<small> 件</small></strong></div></div>'+(fullBusy?'<progress class="tb-scan-progress" aria-label="采集中，全店总量未知"></progress>':'')+'<p class="tb-scan-message">'+esc(reason)+'</p>'+(paused&&cooldown?'<p class="tb-scan-cooldown">分批休息中，约 '+cooldown+' 秒后可继续</p>':'')+progress+(status==='paused'||status==='complete'?renderJDReport():'')+'<p class="tb-scan-footnote">按列表链接ID去重，不等于商品款数或全规格数量，也不代表全店在售总数。'+(!ownTask&&(fullRun.active||fullRun.paused)?'另一店铺还有暂停任务。':'')+'</p></section>';
  }
  function updateScanStatus() {
    var old=panel.querySelector('#tb-scan-status');
    if(old){var focused=document.activeElement&&document.activeElement.getAttribute('data-act');old.outerHTML=scanStatus();enhanceUi();if(focused==='pauseScan'){var next=panel.querySelector('#tb-scan-status [data-act="pauseScan"]');if(next&&!next.disabled)next.focus();}}
  }
  function updateScanCooldown(){var label=panel.querySelector('.tb-scan-cooldown'),button=panel.querySelector('[data-resume-scan]');if(!label||!button)return;var left=Math.max(0,Math.ceil(((fullRun.cooldownUntil||0)-Date.now())/1000));label.textContent=left?'分批休息中，约 '+left+' 秒后可继续':'休息结束，可以继续采集';button.disabled=left>0;}
  function render() {
    root.classList.toggle('big', view.big);
    root.classList.toggle('tb-apple',cfg.appearance!=='classic');
    if (view.big) return renderBig();
    var itemN = Object.keys(data.items).length;
    var storeN = Object.keys(data.stores).length;
    var snapN = Object.keys(data.items).reduce(function (a, k) { return a + data.items[k].snaps.length; }, 0) +
      Object.keys(data.stores).reduce(function (a, k) {
        return a + Object.keys(data.stores[k].products).reduce(function (b, p) { return b + data.stores[k].products[p].snaps.length; }, 0);
      }, 0);
    panel.innerHTML =
      '<div class="tb-hd"><div><b>京东快照异动监控</b><br><span>本机存储 · 推送按设置启用</span></div><span>v' + PLUGIN_VER + '</span></div>' +
      '<div class="tb-stats"><div class="tb-stat"><b>' + itemN + '</b><i>单品</i></div>' +
      '<div class="tb-stat"><b>' + storeN + '</b><i>店铺</i></div>' +
      '<div class="tb-stat"><b>' + snapN + '</b><i>历史快照帧</i></div>' +
      '<div class="tb-stat"><b style="color:#ea580c">' + todayCount() + '</b><i>今日异动</i></div></div>' +
      '<div class="tb-ops">' +
      '<button class="tb-btn pri" data-act="collect">采集当前页</button>' +
      '<button class="tb-btn" data-act="addItem">+ 当前单品</button>' +
      '<button class="tb-btn" data-act="addStore">+ 当前店铺</button>' +
      '<button class="tb-btn pri" data-act="full">自动翻页采集 / 续采</button>' +
      '<button class="tb-btn" data-act="diag">字段诊断</button>' +
      '<button class="tb-btn" data-act="export">导出异动 CSV</button>' +
      '<button class="tb-btn" data-act="set">设置</button>' +
      '<button class="tb-btn pri" data-act="big">打开大屏</button>' +
      '<button class="tb-btn" data-act="adv">管理</button>' +
      '</div>' +
      collectionFeedback()+renderFeatureJob() + '<div class="tb-tabs">' +
      ['all:全部', 'anomaly:有异动', 'item:单品', 'store:竞店'].map(function (x) {
        var p = x.split(':');
        return '<button class="tb-tab ' + (view.tab === p[0] ? 'on' : '') + '" data-tab="' + p[0] + '">' + p[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="tb-body">' + (view.showAdv ? renderAdv() : (view.detail ? renderDetail() : renderList())) + '</div>';
    enhanceUi();
  }

  var lastRenderedBig=false,lastRenderedDetail=null;
  function enhanceUi(){panel.querySelectorAll('#cfgInt,#cfgSales,#cfgAuto,#bulkLinks,input[name="sales"],[data-watch="sales"],[data-watch="promo"],[data-watch="offShelf"],[data-type="sales"]').forEach(function(e){e.disabled=true;e.title='京东列表未提供或当前未启用';if(e.type==='checkbox')e.checked=false;});panel.querySelectorAll('[data-queue]').forEach(function(b){b.disabled=true;b.title='京东巡检适配待验证';});panel.querySelectorAll('[data-act]').forEach(function(b){if(['addItem','rec','queueStart','queueResume','saveQueueSchedule','saveTiming','batchAdd','bulkAdd','queueStart','queueContinue','queueScheduleSave'].includes(b.dataset.act)){b.disabled=true;b.title='京东商品详情与链接导入尚未适配；请在店铺列表页采集';}});
    if(!panel)return;
    if(JDList.modern(document))panel.querySelectorAll('[data-act="full"]').forEach(function(b){b.textContent=fullBusy?'正在采集…':'自动滚动采集 / 续采';b.title='保存当前已加载商品，再向下滚动加载；未确认末尾时保留进度并暂停';});
    panel.querySelectorAll('[data-act="addStore"]').forEach(function(b){var sid=getStoreId(location.href,document);b.disabled=!sid||fullBusy||jdPageBusy||!!storageFailure||dataResetBusy;b.title=!sid?'请在可识别的京东店铺列表页使用':'保存当前页商品，并建立当前店铺档案；不会自动翻页';b.textContent=sid&&data.stores[sid]?'更新当前店铺':'+ 当前店铺';});
    var fieldNames={tbRestoreFile:'选择监控JSON备份文件',newGroup:'新分组名称',bulkLinks:'京东店铺链接（导入尚未启用）',notifyType:'群机器人类型',notifyWebhook:'群机器人Webhook地址'};
    Object.keys(fieldNames).forEach(function(id){var e=panel.querySelector('#'+id);if(e)e.setAttribute('aria-label',fieldNames[id]);});
    panel.querySelectorAll('[data-detail],[data-jump],[data-act]').forEach(function(e){if(/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(e.tagName))return;e.setAttribute('role','button');e.setAttribute('tabindex','0');if(e.hasAttribute('data-detail')){var p=e.getAttribute('data-detail').split('~'),entity=p[1]==='store'?data.stores[p[0]]:p[1]==='sp'?(data.stores[p[0]]||{products:{}}).products[p[2]]:data.items[p[0]];if(entity)e.setAttribute('aria-label',(entity.kind==='store'?'查看店铺：':'查看商品：')+(entity.title||entity.name||entity.id));}});
    panel.querySelectorAll('[data-tab]').forEach(function(e){e.setAttribute('aria-pressed',String(e.getAttribute('data-tab')===view.tab));});
    panel.querySelectorAll('[data-act="collect"],[data-act="addItem"],[data-act="addStore"],[data-act="full"]').forEach(function(e){if(fullBusy){e.disabled=true;e.title='正在分批采集，可在采集状态区暂停';if(e.getAttribute('data-act')==='full')e.textContent='正在采集…';}});
    panel.querySelectorAll('thead th').forEach(function(e){e.setAttribute('scope','col');});
    panel.querySelectorAll('[data-act="exportXlsx"],[data-act="exportAssets"]').forEach(function(e){e.disabled=!!(featureJob&&featureJob.busy);if(e.disabled)e.title='已有导出任务，可在进度区取消';else e.removeAttribute('title');});
    if(view.big){panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','京东监控工作台');panel.setAttribute('tabindex','-1');if(!lastRenderedBig&&!panel.contains(document.activeElement))panel.focus();}
    else{panel.setAttribute('role','region');panel.setAttribute('aria-label','京东监控面板');panel.removeAttribute('aria-modal');panel.removeAttribute('tabindex');}
    if(view.big&&view.detail&&view.detail!==lastRenderedDetail){var heading=panel.querySelector('.tb-product-heading h2');if(heading){heading.tabIndex=-1;heading.focus();}}else if(view.big&&!view.detail&&lastRenderedDetail){var old=Array.from(panel.querySelectorAll('[data-detail]')).find(function(e){return e.getAttribute('data-detail')===lastRenderedDetail;});if(old)old.focus();else panel.focus();}
    lastRenderedBig=view.big;lastRenderedDetail=view.detail;
    var fab=root.querySelector('#tbmon-fab');if(fab)fab.setAttribute('aria-expanded',String(!root.classList.contains('closed')));
  }
  function scopedStoreProducts(st) {
    var ids = st.lastResult && st.lastResult.runIds;
    var keys = view.storeScope !== 'history' && Array.isArray(ids) ? ids : Object.keys(st.products);
    return keys.filter(function(id){return !!st.products[id];}).map(function(id){return st.products[id];});
  }
  function exportProductEntities() {
    var products = [], detail=view.detail ? view.detail.split('~') : null;
    if (detail && detail[1]==='store' && data.stores[detail[0]]) products=scopedStoreProducts(data.stores[detail[0]]);
    else if (detail) {
      var selected=detail[1]==='sp'?(data.stores[detail[0]]||{products:{}}).products[detail[2]]:data.items[detail[0]];
      if(selected)products=[selected];
    } else {
      if(view.tab!=='store') products=products.concat(Object.keys(data.items).map(function(id){return data.items[id];}));
      if(view.tab!=='item') Object.keys(data.stores).forEach(function(id){products=products.concat(Object.values(data.stores[id].products));});
    }
    var unique = new Map();
    products.filter(function(e){return detail&&detail[1]!=='store'?true:matchEntity(e);}).filter(function(e){return detail&&detail[1]!=='store'?true:view.tab!=='anomaly'||e.anomalies.length;}).forEach(function(e){if(!unique.has(e.id)||e.kind==='item')unique.set(e.id,e);});
    return Array.from(unique.values());
  }
  function exportProductRows(){return [['列表链接ID（SKU）','标题','店铺','列表展示价','评价展示（非销量）','最近读取时间','商品链接','地区','排序','采集页码','价格状态','价格说明','地区库存提示原文']].concat(exportProductEntities().map(function(e){var last=e.snaps.length?e.snaps[e.snaps.length-1]:{};return [e.id,e.title||'',e.kind==='storeProduct'?(data.stores[e.storeId]||{}).name||'':e.shop||'',last.price==null?'':last.price,last.commentText||'',last.t?new Date(last.t).toLocaleString('zh-CN'):'',e.url||'',last.scope?last.scope.region:'历史未记录',last.scope?last.scope.sort:'历史未记录',last.page||'',last.priceState==='no-quote'?'明确无报价':Number.isFinite(last.price)?'列表有价':'未知',last.priceReason||'',last.regionalStockText||'未显示'];}));}
  var shareImportBusy=false,featureJob=null;
  function renderFeatureJob(){if(!featureJob)return '';var progress=featureJob.busy?'<progress class="tb-export-progress" aria-label="'+esc(featureJob.stage==='package'?'正在生成导出文件':'图片读取进度')+'" '+(featureJob.stage!=='package'&&featureJob.total?'max="'+featureJob.total+'" value="'+featureJob.done+'"':'')+'></progress>':'';return '<section id="tb-feature-job" class="tb-result" role="status" aria-live="polite" tabindex="-1"><b>'+esc(featureJob.label)+'</b><span class="tb-status-text">'+esc(featureJob.text||'准备中')+'</span>'+(featureJob.busy?'<button class="tb-btn" data-act="cancelExport">取消导出</button>':'<button class="tb-text-btn" data-act="dismissExport">关闭提示</button>')+progress+'</section>';}
  function updateFeatureJob(text){if(!featureJob)return;var focused=document.activeElement&&document.activeElement.getAttribute('data-act')==='cancelExport';featureJob.text=text;var box=panel.querySelector('#tb-feature-job');if(box){box.outerHTML=renderFeatureJob();enhanceUi();}else renderKeepingInputs();if(focused){var next=panel.querySelector('[data-act="cancelExport"]')||panel.querySelector('#tb-feature-job');if(next)next.focus();}}
  function featureRecords(){return exportProductEntities().map(function(e){var snap=(e.snaps||[]).slice(-1)[0]||{};return {id:String(e.id),title:e.title||'',shop:e.kind==='storeProduct'?(data.stores[e.storeId]||{}).name||'':e.shop||'',price:snap.price,priceState:snap.priceState||null,priceReason:snap.priceReason||'',regionalStockText:snap.regionalStockText||'',salesText:'',commentText:snap.commentText||'',scope:snap.scope||null,page:snap.page||null,observedAt:snap.t,url:e.url||'',candidates:productImageCandidates(e),archive:e.detailArchive||{}};});}
  function cancelledExport(){if(featureJob&&featureJob.cancelled){var e=new Error('导出已取消');e.cancelled=true;throw e;}}
  async function fetchExportImage(candidates,thumbnail){
    cancelledExport();var lastError=new Error('没有有效的图片地址');
    for(var i=0;i<candidates.length;i++){try{cancelledExport();var url=candidates[i],raw=featureJob.cache.get(url);
      if(!raw){if(/^data:image\//.test(url)){var match=url.match(/^data:image\/(png|jpeg|webp|gif);base64,(.+)$/);if(!match)throw Error('此图片需重新采集为CDN地址');raw={extension:match[1],data:match[2],size:Math.floor(match[2].length*3/4)};}else{if(!(typeof chrome!=='undefined'&&chrome.runtime&&chrome.runtime.id)){var response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error('图片HTTP '+response.status);var blob=await response.blob();if(blob.size>8*1024*1024)throw Error('图片超过8MB');raw={extension:blob.type.split('/')[1],data:await blobBase64(blob),size:blob.size};}else {if(featureJob.requests){await new Promise(function(resolve){setTimeout(resolve,250);});cancelledExport();}featureJob.requests=(featureJob.requests||0)+1;raw=(await extensionCall({type:'tbmon:image',url:url})).image;}}
        if(!raw||!raw.data)throw Error('图片未返回数据');if(raw.size>8*1024*1024)throw Error('图片超过8MB');featureJob.bytes+=raw.size;if(featureJob.bytes>80*1024*1024){var limitError=Error('本次素材超过80MB，请缩小导出范围');limitError.fatal=true;throw limitError;}featureJob.cache.set(url,raw);
      }
      cancelledExport();if(!thumbnail)return raw;
      var bytes=Uint8Array.from(atob(raw.data),function(c){return c.charCodeAt(0);}),image=await createImageBitmap(new Blob([bytes],{type:'image/'+raw.extension}));
      try{var scale=Math.min(1,96/image.width,96/image.height),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);return {data:canvas.toDataURL('image/png').split(',')[1],extension:'png',width:Math.round(canvas.width*Math.min(1,74/canvas.width,74/canvas.height)),height:Math.round(canvas.height*Math.min(1,74/canvas.width,74/canvas.height)),fallback:i>0};}finally{image.close();}
    }catch(err){if(err.cancelled||err.fatal)throw err;lastError=err;}}
    throw lastError;
  }
  function blobBase64(blob){return new Promise(function(resolve,reject){var reader=new FileReader();reader.onload=function(){resolve(String(reader.result).split(',')[1]);};reader.onerror=reject;reader.readAsDataURL(blob);});}
  function downloadBytes(bytes,type,name){var blob=new Blob([bytes],{type:type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},60000);}
  async function startFeatureExport(kind){
    if(featureJob&&featureJob.busy){toast('已有导出任务，请等待或取消');return;}
    var records=featureRecords();if(!records.length){toast('当前筛选没有商品');return;}
    if(typeof ExcelJS==='undefined'||typeof JSZip==='undefined'){toast('请重新加载扩展；油猴请安装本版完整版脚本');return;}
    featureJob={busy:true,label:kind==='xlsx'?'带图 Excel':'素材 ZIP',text:'准备 '+records.length+' 件商品',cache:new Map(),bytes:0,cancelled:false};renderKeepingInputs();
    try{var progress=function(done,total,phase){featureJob.done=done;featureJob.total=total;featureJob.stage=phase||'images';updateFeatureJob(phase==='package'?'正在生成文件，图片已处理完成':'读取图片 '+done+' / '+total);},result=kind==='xlsx'?await TBFeatures.workbook(ExcelJS,records,fetchExportImage,progress):await TBFeatures.materials(JSZip,records,fetchExportImage,progress);cancelledExport();
      downloadBytes(result.bytes,kind==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/zip','京东'+(kind==='xlsx'?'带图商品表':'竞品素材')+'_'+dayStr()+'.'+(kind==='xlsx'?'xlsx':'zip'));featureJob.busy=false;updateFeatureJob('已生成 · 商品 '+records.length+' 件 · 图片成功 '+result.success+(kind==='zip'?'，下载失败 '+result.failed+'；未采集类别 '+result.missing+'，超限未打包 '+result.omitted+'（详见清单）':'，失败或缺失 '+result.failed));
    }catch(err){featureJob.busy=false;updateFeatureJob(err.message||'导出失败');}finally{featureJob.cache.clear();}
  }
  function comparisonTargets(){return Object.values(data.stores).map(function(e){return {ref:e.id+'~store',name:e.name};}).concat(Object.values(data.items).map(function(e){return {ref:e.id+'~item',name:e.title};}));}
  function comparisonRuns(ref){var parts=(ref||'').split('~'),e=parts[1]==='store'?data.stores[parts[0]]:parts[1]==='sp'?(data.stores[parts[0]]||{products:{}}).products[parts[2]]:data.items[parts[0]];if(!e)return [];if(e.kind==='store')return (e.comparisonRuns||[]).slice().sort(function(a,b){return a.at-b.at;});return (e.snaps||[]).map(function(s,i){return {id:'snap-'+s.t+'-'+i,at:s.t,storeId:'item-'+e.id,scope:'该商品的列表快照',scopeKey:'item:'+e.id+'|'+(s.scopeKey||'unknown'),context:s.scope||null,entries:[{id:e.id,title:s.title||e.title,price:s.price,salesText:'',commentText:s.commentText||'',observedAt:s.t}]};});}
  function selectedComparison(){var runs=comparisonRuns(view.compareRef),a=runs.find(function(r){return r.id===view.compareA;}),b=runs.find(function(r){return r.id===view.compareB;});if(a&&b&&a.scopeKey&&a.scopeKey===b.scopeKey&&(!a.context||!b.context||!a.context.verified||!b.context.verified)&&view.compareScopeConfirm!==a.id+'|'+b.id)throw Error('范围仍有未自动确认项，请核对地区、筛选、排序及账号展示条件，再勾选确认');if(a&&b&&(!a.scopeKey||!b.scopeKey||a.scopeKey!==b.scopeKey))throw Error('两条记录的页码范围不同或旧记录范围不明，请选择相同页码范围的两次采集');return TBFeatures.compare(a,b);}
  function renderComparison(){var targets=comparisonTargets();if(!view.compareRef&&targets.length)view.compareRef=targets[0].ref;var runs=comparisonRuns(view.compareRef);if(!runs.some(function(r){return r.id===view.compareA;}))view.compareA=runs.length>1?runs[runs.length-2].id:'';if(!runs.some(function(r){return r.id===view.compareB;}))view.compareB=runs.length?runs[runs.length-1].id:'';
    var selectedA=runs.find(function(r){return r.id===view.compareA;}),selectedB=runs.find(function(r){return r.id===view.compareB;});if(selectedA&&selectedB&&selectedA.at>selectedB.at){var swap=view.compareA;view.compareA=view.compareB;view.compareB=swap;}
    function select(id,value){return '<select class="tb-inp" id="'+id+'">'+runs.map(function(r){return '<option value="'+esc(r.id)+'" '+(value===r.id?'selected':'')+'>'+esc(new Date(r.at).toLocaleString('zh-CN'))+' · '+r.entries.length+' 件 · '+esc(r.scope)+'</option>';}).join('')+'</select>';}
    var h='<section class="tb-product-panel tb-comparison"><div class="tb-panel-heading"><h2>对比两次采集</h2><button class="tb-btn" data-act="products">返回商品</button></div><div class="tb-row tb-compare-form"><label>监控对象 <select id="tbCompareTarget" class="tb-inp">'+(view.compareRef&&view.compareRef.includes('~sp~')?'<option value="'+esc(view.compareRef)+'">当前店铺商品</option>':'')+targets.map(function(t){return '<option value="'+esc(t.ref)+'" '+(t.ref===view.compareRef?'selected':'')+'>'+esc(t.name||t.ref)+'</option>';}).join('')+'</select></label><label>采集 A '+select('tbCompareA',view.compareA)+'</label><label>采集 B '+select('tbCompareB',view.compareB)+'</label></div>';
    if(runs.length<2)return h+'<p class="tb-monitor-empty">需要两次实际采集记录。旧店铺记录未保存当次明细，请更新后采集两次。单品可直接比较留存快照。</p></section>';
    h+='<label class="tb-row"><input type="checkbox" id="jdCompareScopeConfirm" '+(view.compareScopeConfirm===view.compareA+'|'+view.compareB?'checked':'')+'> 我已核对两次采集的地区、筛选、排序及账号展示条件相同（未知项不能自动确认）</label>';
    try{var result=selectedComparison(),rows=result.rows,pages=Math.max(1,Math.ceil(rows.length/50));view.comparePage=Math.max(1,Math.min(view.comparePage||1,pages));h+='<p>范围：'+esc(result.a.scope)+'。A '+result.a.entries.length+' 件，B '+result.b.entries.length+' 件；两次共同观察 '+result.common+' 件，记录到差异 '+rows.length+' 件。</p><p>“本次未观察到”不代表下架；首次出现不确认上架时间。价格与评价均为页面展示值；评价不是销量。请保持相同筛选和排序。</p><button class="tb-btn" data-act="exportCompare">导出对比 CSV</button><div class="tb-table-wrap"><table class="tb-products-table"><thead><tr><th>商品</th><th>类别</th><th>变化</th></tr></thead><tbody>'+rows.slice((view.comparePage-1)*50,view.comparePage*50).map(function(r){return '<tr><td>'+esc(r.title||r.id)+'<small>'+esc(r.id)+'</small></td><td>'+({added:'本次出现',missing:'本次未观察到',changed:'字段变化'}[r.kind])+'</td><td>'+esc(r.text)+'</td></tr>';}).join('')+'</tbody></table></div>'+(rows.length?'':'<p>共同观察的商品没有记录到字段变化。</p>')+'<div class="tb-pagination"><span>'+view.comparePage+' / '+pages+' 页</span><div><button class="tb-btn" data-act="comparePrev" '+(view.comparePage===1?'disabled':'')+'>上一页</button><button class="tb-btn" data-act="compareNext" '+(view.comparePage===pages?'disabled':'')+'>下一页</button></div></div>';}catch(err){h+='<p>'+esc(err.message)+'</p>';}return h+'</section>';
  }
  panel.addEventListener('change',function(e){if(e.target.id==='jdCompareScopeConfirm'){view.compareScopeConfirm=e.target.checked?view.compareA+'|'+view.compareB:'';render();return;}if(e.target.id==='tbCompareTarget'){view.compareRef=e.target.value;view.compareA='';view.compareB='';view.comparePage=1;render();}else if(e.target.id==='tbCompareA'||e.target.id==='tbCompareB'){view[e.target.id==='tbCompareA'?'compareA':'compareB']=e.target.value;view.comparePage=1;render();}});

  function exportProductTable() {
    var rows=exportProductRows();
    var csv='\ufeff'+rows.map(function(row){return row.map(function(v){return '"'+csvCell(v)+'"';}).join(',');}).join('\r\n');
    var link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    link.download='京东商品表_'+dayStr()+'.csv';document.body.appendChild(link);link.click();link.remove();
    setTimeout(function(){URL.revokeObjectURL(link.href);},1000);toast('已导出当前范围 '+(rows.length-1)+' 条列表链接（ID去重）');
  }
  function exportBackup() {
    var raw = typeof GM_getValue === 'function' ? GM_getValue(DATA_KEY) : localStorage.getItem(DATA_KEY);
    var blob = new Blob([typeof raw === 'string' ? raw : JSON.stringify(raw || data)], {type:'application/json;charset=utf-8'});
    var link = document.createElement('a'); link.href = URL.createObjectURL(blob);
    link.download = '京东监控原始备份_' + dayStr() + '.json';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function() { URL.revokeObjectURL(link.href); },1000);
  }
  function csvCell(v) {
    var text = String(v == null ? '' : v);
    if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return text.replace(/"/g, '""');
  }
  function exportEventRows(){var rows=[['类型','对象','ID','时间','字段','变动','变化后数值','变化前数值','处理状态','备注']];var events=view.section==='overview'?monitorEvents().filter(function(x){return (view.monitorType==='all'||monitorKind(x.a)===view.monitorType)&&(!view.eventStatus||eventState(x).status===view.eventStatus);}):allAnomalies();events.forEach(function(x){var a=x.a,e=x.e,state=eventState(x);rows.push([e.kind==='store'?'店铺':e.kind==='storeProduct'?'店铺商品':'单品',e.title||e.name,e.id,new Date(a.t).toLocaleString('zh-CN'),a.field,a.text,a.to==null?'':JSON.stringify(a.to),a.from==null?'':JSON.stringify(a.from),{unread:'未读',read:'已读',done:'已处理'}[state.status]||'未读',state.note||'']);});return rows;}
  function exportExcel() {
    var rows=exportEventRows();
    var csv = '﻿' + rows.map(function (r) {
      return r.map(function (v) { return '"' + csvCell(v) + '"'; }).join(',');
    }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = '京东异动_' + dayStr() + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('已导出 ' + (rows.length - 1) + ' 条异动');
  }

  /* ==================== 事件 ==================== */
  root.querySelector('#tbmon-fab').addEventListener('click', function () { root.classList.toggle('closed');this.setAttribute('aria-expanded',String(!root.classList.contains('closed'))); });
  // Retry only known saved candidates, with a visible final error state.
  root.addEventListener('error',function(ev){var t=ev.target;if(!t||t.tagName!=='IMG')return;var urls=[];try{urls=JSON.parse(t.getAttribute('data-image-candidates')||'[]');}catch(err){}var index=Number(t.getAttribute('data-image-index')||0)+1;
    if(index<urls.length){t.setAttribute('data-image-index',String(index));t.src=urls[index];return;}
    var ph=document.createElement('span');ph.className='tb-image-empty';ph.textContent='图片加载失败';var small=document.createElement('small');small.textContent='请重新采集更新图片地址';ph.appendChild(small);if(t.parentNode)t.parentNode.replaceChild(ph,t);
  },true);
  root.addEventListener('keydown',function(e){
    if((e.key==='Enter'||e.key===' ')&&!e.repeat){var target=e.target;if(target.matches('[role="button"][tabindex="0"]')&&!/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(target.tagName)){e.preventDefault();target.click();}}
  });
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&view.big){var menu=panel.querySelector('.tb-more[open]');if(menu){e.preventDefault();menu.open=false;menu.querySelector('summary').focus();return;}view.big=false;view.detail=null;render();root.querySelector('#tbmon-fab').focus();return;}
    if(e.key==='Tab'&&view.big&&!e.ctrlKey&&!e.altKey&&!e.metaKey){var controls=Array.from(panel.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex="0"]')).filter(function(el){return el.getClientRects().length&&!el.closest('[hidden]');});if(!controls.length){e.preventDefault();panel.focus();return;}var active=document.activeElement,index=controls.indexOf(active);if(index<0){e.preventDefault();controls[e.shiftKey?controls.length-1:0].focus();}else if(e.shiftKey&&index===0){e.preventDefault();controls[controls.length-1].focus();}else if(!e.shiftKey&&index===controls.length-1){e.preventDefault();controls[0].focus();}}
  });
  root.addEventListener('click',function(e){var summary=e.target.closest('summary'),owner=summary&&summary.parentElement;if(owner&&owner.classList.contains('tb-more'))panel.querySelectorAll('.tb-more[open]').forEach(function(menu){if(menu!==owner)menu.open=false;});var action=e.target.closest('[data-act]'),menu=action&&action.closest('.tb-more');if(menu)menu.open=false;},true);
  document.addEventListener('click',function(e){if(!e.target.closest('.tb-more'))panel.querySelectorAll('.tb-more[open]').forEach(function(m){m.open=false;});});

  panel.addEventListener('click', async function (ev) {
    var el = ev.target;
    var tab = el.closest('[data-tab]');
    if (tab) { view.section='products'; view.page = 1; view.tab = tab.getAttribute('data-tab'); view.detail = null; render(); return; }
    var card = el.closest('[data-detail]');
    if (card) { view.section = 'products'; view.storeScope='latest';view.storePage = 1; view.detail = card.getAttribute('data-detail'); render(); return; }
    var jump = el.closest('[data-jump]');
    if (jump) {
      var parts = jump.getAttribute('data-jump').split('~');
      view.detail = jump.getAttribute('data-jump');
      render(); return;
    }
    var actEl = el.closest('[data-act]');
    if (!actEl) return;
    var act = actEl.getAttribute('data-act');
    if (dataResetBusy) { toast('正在清空数据，请稍候'); return; }
    if (storageFailure && ['bulkAdd','del','clear','addAsItem','assignGroup','addGroup'].indexOf(act) >= 0) { toast(storageFailure); return; }
    if(jdPageBusy&&['clear','del','resetScan','restore'].indexOf(act)>=0){toast('正在保存当前页，请稍候再操作');return;}
    if(itemBusy&&['full','clear','del'].indexOf(act)>=0){toast('正在读取商品，请稍候再操作');return;}
    if (fullBusy && ['del','clear','resetScan','bulkAdd'].indexOf(act) >= 0) { toast('请先暂停全店采集'); return; }
    if(act==='exportRunReport'){downloadBytes(JSON.stringify({format:'jd-monitor-run-report',version:PLUGIN_VER,exportedAt:Date.now(),storeId:fullRun.storeId||'',phase:fullRun.phase,reason:fullRun.reason,scope:fullRun.scope||null,startPage:fullRun.startPage||null,pendingPage:fullRun.pendingPage||null,savedPages:Object.keys(fullRun.savedPages||{}),pageSignatures:fullRun.savedPages||{},dynamicPages:fullRun.dynamicPages||{},visiblePageUpperBound:fullRun.pageUpperBound||null,partialPages:fullRun.partialPages||{},lastAudit:fullRun.lastAudit||null,unique:Object.keys(fullRun.ids||{}).length,summary:fullRun.summary||null},null,2),'application/json','京东采集报告_'+dayStr()+'.json');return;}
    if(act==='exportRunLog'){downloadBytes(JSON.stringify({format:'jd-monitor-run-log',version:PLUGIN_VER,exportedAt:Date.now(),storeId:fullRun.storeId||'',phase:fullRun.phase||'',reason:fullRun.reason||'',startedAt:fullRun.startedAt||null,pages:Object.keys(fullRun.savedPages||{}),pageSignatures:fullRun.savedPages||{},dynamicPages:fullRun.dynamicPages||{},unique:Object.keys(fullRun.ids||{}).length,scope:fullRun.scope||null,startPage:fullRun.startPage||null,pendingPage:fullRun.pendingPage||null,lastAudit:fullRun.lastAudit||null,partialPages:fullRun.partialPages||{},summary:fullRun.summary||null,logs:fullRun.logs||[]},null,2),'application/json','京东采集日志_'+dayStr()+'.json');return;}
    if(act==='saveAppearance'){cfg.appearance=panel.querySelector('#tbAppearance').value;saveCfg();try{await flushStorage();renderKeepingInputs();toast('外观已切换');}catch(err){toast(err.message);}return;}
    if(act==='exportXlsx'||act==='exportAssets'){await startFeatureExport(act==='exportXlsx'?'xlsx':'zip');return;}
    if(act==='dismissExport'){if(featureJob&&!featureJob.busy){featureJob=null;renderKeepingInputs();}return;}
    if(act==='cancelExport'){if(featureJob){featureJob.cancelled=true;updateFeatureJob('正在取消，等待当前图片请求结束');}return;}
    if(act==='compare'){view.compareRef=view.detail||(view.storeFilter?view.storeFilter+'~store':view.compareRef);view.compareA='';view.compareB='';view.comparePage=1;view.section='compare';view.detail=null;view.showAdv=false;view.big=true;render();return;}
    if(act==='comparePrev'||act==='compareNext'){view.comparePage=Math.max(1,(view.comparePage||1)+(act==='comparePrev'?-1:1));render();return;}
    if(act==='exportCompare'){try{var c=selectedComparison(),rows=[['范围',c.a.scope],['采集A',new Date(c.a.at).toLocaleString('zh-CN')],['采集B',new Date(c.b.at).toLocaleString('zh-CN')],['商品ID','标题','类别','变化']].concat(c.rows.map(function(r){return [r.id,r.title,r.kind,r.text];}));downloadBytes('\ufeff'+rows.map(function(r){return r.map(function(v){return '"'+csvCell(v)+'"';}).join(',');}).join('\r\n'),'text/csv;charset=utf-8','京东采集对比_'+dayStr()+'.csv');}catch(err){toast(err.message);}return;}
    if(shareImportBusy&&['clear','del'].indexOf(act)>=0){toast('正在解析分享链接，请稍候');return;}
    if (act === 'collect') collectCurrent(true, true);
    else if (act === 'addItem') collectItem(true, true);
    else if (act === 'addStore') collectStore(true, true);
    else if (act === 'full') collectStoreFull();
    else if (act === 'pauseScan') { jdResumeRequested=false;requestJDPause('已手动暂停；已保存数据保留');toast('正在暂停，将保存当前进度'); }
    else if (act === 'resetScan') { fullRun = {active:false,storeId:fullRun.storeId,phase:'closed',reason:'本轮已手动结束；已保存的商品档案仍保留'}; persistTask(); render(); }
    else if (act === 'diag') { view.detail = null; view.showAdv = false; view.showDiag = !view.showDiag; render(); }
    else if (act === 'overview') { view.section='overview';view.detail=null;view.showAdv=false;render(); }
    else if (act === 'monitorType') { view.monitorType=actEl.getAttribute('data-type');view.monitorPage=1;render(); }
    else if (act === 'monitorPeriod') { view.monitorPeriod=actEl.getAttribute('data-period');view.monitorPage=1;render(); }
    else if (act === 'monitorPrev') { view.monitorPage=Math.max(1,view.monitorPage-1);render(); }
    else if (act === 'monitorNext') { view.monitorPage++;render(); }
    else if (act === 'stores') { view.section='stores';view.detail=null;view.showAdv=false;render(); }
    else if (act === 'tasks') { view.section='tasks'; view.detail=null; view.big=true; view.showAdv=false; render(); }
    else if (act === 'products') { view.section='products'; view.detail=null; view.showAdv=false; render(); }
    else if (act === 'layout') { view.layout=view.layout==='table'?'grid':'table'; render(); }
    else if (act === 'dismissResult') { var result=data.activity[data.activity.length-1]; if(result){view.dismissedResultId=result.id;result.acknowledgedAt=Date.now();saveData();} render(); }
    else if (act === 'resultDetail') { view.section='products';view.showAdv=false;view.storeScope='latest';view.storeFilter='';view.search='';view.detail=actEl.getAttribute('data-store')+'~store';render(); }
    else if (act === 'toggleRep') { view.repOpen = !view.repOpen; render(); }
    else if (act === 'set') { view.showAdv = !view.showAdv; render(); }
    else if (act === 'addAsItem') {
      // 把店铺里的某个商品提升为独立竞品单品监控
      var pid = actEl.getAttribute('data-id');
      var found = null, fromStore = null;
      var selectedStore = actEl.getAttribute('data-store');
      fromStore = data.stores[selectedStore];
      found = fromStore && fromStore.products[pid];
      if (!found) { toast('商品不存在'); return; }
      if (data.items[pid]) { toast('已在单品监控中'); return; }
      var last = found.snaps && found.snaps.length ? found.snaps[found.snaps.length - 1] : {};
      data.items[pid] = {
        id: pid, kind: 'item', title: found.title, shop: fromStore ? fromStore.name : '',
        url: found.url, img: found.img || last.img || '', snaps: JSON.parse(JSON.stringify(found.snaps)), anomalies: []
      };
      saveData(); render(); toast('已加入单品监控：' + String(found.title || pid).slice(0, 20));
    }
    else if (act === 'adv') { view.showAdv = true; render(); }
    else if (act === 'storeScope') { view.storeScope=actEl.getAttribute('data-scope');view.storePage=1;render(); }
    else if (act === 'exportProducts') exportProductTable();
    else if (act === 'prevStorePage') { view.storePage = Math.max(1,view.storePage-1); render(); }
    else if (act === 'nextStorePage') { view.storePage++; render(); }
    else if (act === 'prevPage') { view.page = Math.max(1, view.page - 1); render(); }
    else if (act === 'nextPage') { view.page++; render(); }
    else if (act === 'clearFilter') { view.page=1;view.storeFilter='';view.search = ''; render(); }
    else if (act === 'addGroup') {
      var gi = panel.querySelector('#newGroup');
      if (gi) { createGroup(gi.value); }
    }
    else if (act === 'assignGroup') {
      assignGroup(actEl.getAttribute('data-kind'), actEl.getAttribute('data-id'), actEl.getAttribute('data-g'), actEl.getAttribute('data-store'));
      toast('已归入分组：' + actEl.getAttribute('data-g'));
    }
    else if (act === 'pickGroup') {
      view.section='products';view.storeFilter='';view.tab='all';
      view.search = actEl.getAttribute('data-g');
      view.page = 1; view.detail = null; view.showAdv = false; render(); toast('已筛选分组：' + view.search);
    }
    else if (act === 'bulkAdd') {
      var ta = panel.querySelector('#bulkLinks');
      if (!ta) return;
      if(shareImportBusy){toast('正在解析，请稍候');return;}
      var urls=TBFeatures.links(ta.value);if(urls.length>100){toast('一次最多添加100个链接，请分批');return;}
      shareImportBusy=true;actEl.disabled=true;
      var okItem=0,okStore=0,dup=0,bad=0,errors=[];
      try{for(var li=0;li<urls.length;li++){
        actEl.textContent='解析 '+(li+1)+' / '+urls.length;
        var u=urls[li],p=parseLink(u);
        if(!p){try{var candidate=new URL(u.indexOf('//')===0?'https:'+u:/^https?:/i.test(u)?u:'https://'+u);if(candidate.hostname==='m.tb.cn'||candidate.hostname==='s.click.taobao.com'){var resolved=await extensionCall({type:'tbmon:resolveShare',url:candidate.href});p=parseLink(resolved.url);}}catch(err){errors.push(err.message);}}
        if(!p){bad++;continue;}
        if(p.type==='item'){if(data.items[p.id]){dup++;continue;}data.items[p.id]={id:p.id,kind:'item',title:p.id,shop:'',url:p.url,img:'',snaps:[],anomalies:[]};okItem++;}
        else{if(data.stores[p.id]){dup++;continue;}data.stores[p.id]={id:p.id,kind:'store',name:p.id.split('|').pop(),url:p.url,products:{},anomalies:[],snaps:[],lastCollect:0};okStore++;}
      }}finally{shareImportBusy=false;actEl.disabled=false;actEl.textContent='解析并添加';}
      saveData();try{await flushStorage();}catch(err){toast(err.message);return;}render();
      toast('导入完成：单品 ' + okItem + ' · 店铺 ' + okStore + ' · 重复 ' + dup + ' · 无效 ' + bad+(errors.length?' · '+errors[0]:''));
    }
    else if (act === 'askNotify') {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id) { toast('扩展通知权限已随安装申请，请在系统通知设置中允许浏览器通知'); return; }
      if (typeof Notification === 'undefined') { toast('浏览器不支持桌面通知'); return; }
      Notification.requestPermission().then(function (r) { toast(r === 'granted' ? '通知已授权' : '通知未授权'); });
    }
    else if (act === 'saveNotify') {
      var hookValue = norm(panel.querySelector('#notifyWebhook').value);
      if (hookValue && !/^https:\/\/(qyapi\.weixin\.qq\.com\/cgi-bin\/webhook\/send|open\.feishu\.cn\/open-apis\/bot\/v2\/hook\/|oapi\.dingtalk\.com\/robot\/send)/.test(hookValue)) { toast('请输入官方HTTPS群机器人Webhook地址'); return; }
      cfg.notify={scanDesktop:panel.querySelector('#notifyScan').checked,desktop:panel.querySelector('#notifyDesktop').checked,webhookType:panel.querySelector('#notifyType').value,webhook:hookValue};
      saveCfg();
      try { await flushStorage(); if (!storageFailure) toast('推送设置已保存'); } catch(e) { storageError(e.message); }
    }
    else if (act === 'saveWatch') {
      panel.querySelectorAll('[data-watch]').forEach(function (c) { cfg.watch[c.getAttribute('data-watch')] = c.checked; });
      saveCfg();
      try { await flushStorage(); if (!storageFailure) toast('字段设置已保存'); } catch(e) { storageError(e.message); }
    }
    else if (act === 'big') { view.showAdv=false;view.section='overview'; view.big = true; view.detail = null; render(); }
    else if (act === 'collapse') { view.big = false; view.detail = null; render();root.querySelector('#tbmon-fab').focus(); }
    else if (act === 'export') exportExcel();
    else if (act === 'backup') exportBackup();
    else if (act === 'back') { view.detail = null; render(); }
    else if (act === 'open') { try{var link=new URL(actEl.getAttribute('data-url')||location.href);if(!/^https?:$/.test(link.protocol))throw new Error('链接协议不受支持');window.open(link.href,'_blank','noopener');}catch(err){toast(err.message);} }
    else if (act === 'rec') {
      if (!view.detail) return;
      var rf = view.detail.split('~');
      var target = rf[1] === 'store' ? data.stores[rf[0]] :
        rf[1] === 'sp' ? (data.stores[rf[0]] || {products:{}}).products[rf[2]] : data.items[rf[0]];
      if (!target) return;
      var same = rf[1] === 'store' ? isStorePage(location.href) && getStoreId(location.href, document) === target.id :
        isItemPage(location.href) && getItemId(location.href) === target.id;
      if (same) { if(rf[1]==='sp')await collectItem(true,true,target);else collectCurrent(true,true); }
      else { window.open(target.url, '_blank', 'noopener'); toast('已打开目标网页，请在新页面点采集当前页'); }

    }
    else if (act === 'del') {
      if (!view.detail) return;
      var d = view.detail.split('~');
      if (!confirm('确认移除该监控？历史快照会一并删除。')) return;
      if (d[1] === 'store') delete data.stores[d[0]];
      else if (d[1] === 'sp' && d[2] && data.stores[d[0]]) delete data.stores[d[0]].products[d[2]];
      else delete data.items[d[0]];
      saveData(); view.detail = null; render();
    }
    else if (act === 'saveSet') {
      var numeric = ['cfgInt','cfgPrice','cfgSales','cfgKeep'].map(function(id) { return Number(panel.querySelector('#'+id).value); });
      if (numeric.some(function(v) { return !Number.isFinite(v) || v <= 0; })) { toast('参数必须是有效正数'); return; }
      cfg.intervalMin = Math.max(1, parseInt(panel.querySelector('#cfgInt').value, 10) || 10);
      cfg.priceThreshold = parseFloat(panel.querySelector('#cfgPrice').value) || 0.01;
      cfg.salesThreshold = parseInt(panel.querySelector('#cfgSales').value, 10) || 2;
      cfg.keepSnaps = Math.max(2, parseInt(panel.querySelector('#cfgKeep').value, 10) || 30);
      cfg.autoOnLoad = panel.querySelector('#cfgAuto').checked;
      saveCfg();
      try { await flushStorage(); if (!storageFailure) toast('设置已保存'); } catch(e) { storageError(e.message); }
    }
    else if (act === 'clear') {
      var queueState;try{queueState=await extensionCall({type:'tbmon:queue',action:'status'});}catch(err){toast(err.message);return;}
      if(queueState.queue&&['running','paused'].indexOf(queueState.queue.status)>=0){toast('请先结束巡检队列，再清空数据');return;}
      if (!confirm('清空所有监控、快照和异动记录？不可恢复。')) return;
      if (fullBusy) { toast('请先暂停采集再清空'); return; }
      dataResetBusy = true;
      var previousData=data;
      data = { items: {}, stores: {}, groups: {} }; saveData({reset:true});
      try { await flushStorage();fullRun={active:false,storeId:fullRun.storeId};persistTask(); } catch(e) { data=previousData;storageError(e.message); }
      dataResetBusy = false; syncStorage();
      view.detail = null; render();
    }
  });

  panel.addEventListener('change',function(ev){
    if(ev.target.id==='tbStoreFilter'){view.storeFilter=ev.target.value;view.page=1;view.monitorPage=1;render();}
  });

  panel.addEventListener('input', function (ev) {
    if (ev.target.id === 'tbSearch') {
      view.search = ev.target.value; view.page = 1;
      var pos = ev.target.selectionStart;
      render();
      var box = panel.querySelector('#tbSearch');
      if (box) { box.focus(); try { box.setSelectionRange(pos, pos); } catch (e) { } }
    }
  });

  function renderKeepingInputs(){
    var active=document.activeElement,activeId=active&&active.id,start=active&&active.selectionStart,end=active&&active.selectionEnd;
    var fields=Array.from(panel.querySelectorAll('input[id],textarea[id],select[id]')).filter(function(e){return e.type!=='file';}).map(function(e){return {id:e.id,value:e.value,checked:e.checked};});
    render();fields.forEach(function(f){var e=panel.querySelector('#'+f.id);if(e){e.value=f.value;if(e.type==='checkbox')e.checked=f.checked;}});
    if(activeId){var e=panel.querySelector('#'+activeId);if(e){e.focus();if(typeof start==='number'&&e.setSelectionRange)try{e.setSelectionRange(start,end);}catch(err){}}}
  }
  /* ==================== 定时 ==================== */
  if(typeof chrome!=='undefined'&&chrome.runtime&&chrome.runtime.id){
    refreshCapacity().then(function(){if(view.showAdv||capacityUsage>=0.8)renderKeepingInputs();}).catch(function(e){console.error(e);});
    setInterval(function(){refreshCapacity().then(function(){if(view.showAdv||capacityUsage>=0.8)renderKeepingInputs();}).catch(function(e){console.error(e);});},60000);
    extensionCall({type:'tbmon:queue',action:'status'}).then(function(r){queueView=r.queue;renderKeepingInputs();}).catch(function(e){console.error(e);});
    if(chrome.storage&&chrome.storage.onChanged)chrome.storage.onChanged.addListener(function(changes,area){if(area==='local'&&changes.tbmon_v2_queue){queueView=changes.tbmon_v2_queue.newValue;renderKeepingInputs();}});
  }
  var observedPageUrl = location.href;
  setInterval(function () {
    updateScanCooldown();
    if (observedPageUrl !== location.href) { observedPageUrl = location.href; lastDiag = null; if (!fullBusy) fullRun = loadTask(getStoreId(location.href,document)); updateScanStatus(); }
  }, 1000);
  console.log('[京东快照监控] v0.4.10 已注入', location.href);
  render();
  if (!scanBelongsToPage() && cfg.autoOnLoad && !document.hidden &&
      (isItemPage(location.href) || isStorePage(location.href))) {
    var id = getItemId(location.href);
    if ((id && data.items[id]) || (isStorePage(location.href) && data.stores[getStoreId(location.href, document)])) {
      setTimeout(function () { collectCurrent(false, false); }, 3000);
    }
  }
  // 扩展由后台时钟负责；油猴版仅对当前可见页定时读取 DOM。
  if (!(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id)) {
  var lastAutoCollect = Date.now();
  setInterval(function () {
    if (Date.now()-lastAutoCollect < cfg.intervalMin*60000) return;
    if (!cfg.enabled || document.hidden || fullBusy || scanBelongsToPage()) return;
    lastAutoCollect = Date.now();
    if (isItemPage(location.href) || isStorePage(location.href)) collectCurrent(false, false);
  }, 15000);
  }

})();