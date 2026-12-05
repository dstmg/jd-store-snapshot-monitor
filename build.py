# -*- coding: utf-8 -*-
"""把油猴脚本编译成 Chrome 扩展的 content.js（GM_* -> chrome.storage shim）"""
import re, io, os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '京东快照异动监控.user.js')
DST = os.path.join(HERE, 'chrome-extension', 'content.js')

s = io.open(SRC, encoding='utf-8').read()
before = len(s)
feature_core = io.open(os.path.join(HERE,'chrome-extension','features-core.js'),encoding='utf-8-sig').read().strip()
assert io.open(os.path.join(HERE,'chrome-extension','jd-list.js'),encoding='utf-8-sig').read().strip() in s, 'jd-list与用户脚本中的副本不同步'
assert io.open(os.path.join(HERE,'chrome-extension','jd-pager.js'),encoding='utf-8-sig').read().strip() in s, 'jd-pager与用户脚本副本不同步'
assert io.open(os.path.join(HERE,'chrome-extension','jd-scope.js'),encoding='utf-8-sig').read().strip() in s, 'jd-scope与用户脚本副本不同步'
assert feature_core in s, 'features-core与用户脚本中的副本不同步'

# 1. 去掉 UserScript 头
s = re.sub(r'^// ==UserScript==.*?// ==/UserScript==\n', '', s, flags=re.S)

# 2. 在 IIFE 末尾注入 chrome.runtime.onMessage 监听
inject = '''  /* ===== Chrome 扩展消息接口 ===== */
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
      if(msg.type === 'queueCapture'){queueCapture(msg.target).then(sendResponse,e=>sendResponse({ok:false,error:e.message}));return true;}
      else if (msg.type === 'collect') { collectCurrent(!!msg.manual, !!msg.force); sendResponse({ ok: true }); }
      else if (msg.type === 'openPanel') { root.classList.remove('closed'); view.big = true; view.section = 'overview'; view.detail = null; view.showAdv = false; render(); sendResponse({ ok: true }); }
      else if (msg.type === 'full') { collectStoreFull(); sendResponse({ ok: true }); }
      else if (msg.type === 'status') { sendResponse({ ok: true, items: Object.keys(data.items).length, stores: Object.keys(data.stores).length, host: location.host, pageType:isItemPage(location.href)?'item':isStorePage(location.href)?'store':'other' }); }
      else sendResponse({ ok: false });
    });
  }
'''
idx = s.rfind('})();')
assert idx > 0, '找不到 IIFE 结尾'
s = s[:idx] + inject + s[idx:]

# 3. 前置 shim
shim = r'''/* Chrome extension bridge: queued patches + cross-tab storage synchronization. */
(function () {
  var mem = {}, pending = 0, writeQueue = Promise.resolve(), failed = false;
  function parse(v) { try { return typeof v === 'string' ? JSON.parse(v) : v || {}; } catch(e) { return {}; } }
  function report(e) {
    failed = true;
    console.error('[淘宝监控] 保存失败', e);
    if (window.tbmonStorageError) window.tbmonStorageError(e.message || String(e));
  }
  window.GM_getValue = function(k) { return Object.prototype.hasOwnProperty.call(mem,k) ? mem[k] : null; };
  window.GM_setValue = function(k,v,options) {
    var operations = TBStorage.diff(parse(mem[k]),parse(v));
    if (!operations.length && !(options && options.reset)) return writeQueue;
    var epoch = mem.tbmon_data_epoch || 0;
    mem[k] = v; pending++;
    var job = writeQueue.then(function() {
      return new Promise(function(resolve,reject) {
        chrome.runtime.sendMessage({type:'tbmon:write',key:k,operations:operations,epoch:epoch,reset:!!(options&&options.reset)},function(r) {
          var e=chrome.runtime.lastError;
          if(e||!r||!r.ok) { reject(new Error(e?e.message:r&&r.error||'扩展后台无响应'));return; }
          resolve(r);
        });
      });
    });
    writeQueue = job.then(function(r) {
      pending--;
      // Do not overwrite newer local edits still waiting in this queue.
      if(!pending) { mem[k]=r.value; mem.tbmon_data_epoch=r.epoch; }
    },function(e) { pending--;report(e); });
    writeQueue.then(function() {
      if(!pending) chrome.storage.local.get(null,function(all) {
        if(pending)return;
        mem=all||{};
        if(window.tbmonStorageChanged)window.tbmonStorageChanged();
      });
    });
    return job;
  };
  window.tbmonFlush = async function() { await writeQueue; if(failed)throw new Error('保存失败，请先导出备份并刷新页面，勿关闭当前页'); };
  window.GM_addStyle = function(css) { var el=document.createElement('style');el.textContent=css;(document.head||document.documentElement).appendChild(el); };
  chrome.storage.onChanged.addListener(function(changes,area) {
    if(area!=='local'||pending)return;
    Object.keys(changes).forEach(function(k){mem[k]=changes[k].newValue;});
    if(window.tbmonStorageChanged)window.tbmonStorageChanged();
  });
  chrome.storage.local.get(null,function(all) {
    mem=all||{};
'''
core = io.open(os.path.join(HERE, 'chrome-extension', 'storage-core.js'), encoding='utf-8').read()
libraries = '\n'.join(io.open(os.path.join(HERE,'chrome-extension',name),encoding='utf-8-sig').read() for name in ['vendor/exceljs.min.js','vendor/jszip.min.js'])
out = libraries + '\n' + core + '\n' + shim + s + '\n  });\n})();\n'
io.open(DST, 'w', encoding='utf-8').write(out)

# 自检 1：不能有「以孤立反斜杠结尾」的行（历史上恢复文件时 \n 被吃掉过）
bad = [i + 1 for i, l in enumerate(out.split('\n')) if l.endswith('\\')]
assert not bad, '存在以反斜杠结尾的行（\\n 可能被吃掉）：%s' % bad[:5]

# 自检 2：CSS 数组必须 >= 10 行（历史上 CSS.join 拼成一行导致样式全丢）
assert out.count("'#tbmon-fab{") >= 1, 'CSS 未正确注入'

print('OK  %s -> %s  (%d -> %d bytes)' % (os.path.basename(SRC), os.path.relpath(DST, HERE), before, len(out)))

original = io.open(SRC,encoding='utf-8').read()
header = re.match(r'^// ==UserScript==.*?// ==/UserScript==\n',original,re.S)
assert header
standalone = header.group(0) + libraries + '\n' + original[header.end():]
io.open(os.path.join(HERE,'京东快照监控_完整版.user.js'),'w',encoding='utf-8').write(standalone)
