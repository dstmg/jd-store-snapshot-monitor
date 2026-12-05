(function (scope) {
  'use strict';
  var unsafe = ['__proto__', 'prototype', 'constructor'];
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function object(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function diff(before, after, path, out) {
    path = path || []; out = out || [];
    if (same(before, after)) return out;
    if (object(before) && object(after)) {
      Array.from(new Set(Object.keys(before).concat(Object.keys(after)))).forEach(function (k) {
        if (unsafe.indexOf(k) < 0) diff(before[k], after[k], path.concat(k), out);
      });
    } else out.push({ path: path, before: clone(before), value: clone(after), remove: after === undefined });
    return out;
  }
  function mergeAdded(current, value) {
    if (object(current) && object(value)) {
      var result = clone(current);
      Object.keys(value).forEach(function (k) { if (unsafe.indexOf(k) < 0) result[k] = mergeAdded(result[k], value[k]); });
      return result;
    }
    if (Array.isArray(current) && Array.isArray(value)) return mergeArray(current, [], value);
    return clone(value);
  }
  function mergeArray(current, before, after, field) {
    if (field === 'activity'||field==='comparisonRuns') {
      var records = new Map(), prior = new Map((before || []).map(function(x) { return [x.id,JSON.stringify(x)]; }));
      (current || []).forEach(function(x) { records.set(x.id,clone(x)); });
      (after || []).forEach(function(x) {
        if (prior.get(x.id) !== JSON.stringify(x)) records.set(x.id,Object.assign({},records.get(x.id)||{},clone(x)));
      });
      return Array.from(records.values()).sort(function(a,b) { return (a.at||0)-(b.at||0); });
    }
    var old = new Set((before || []).map(JSON.stringify));
    var added = (after || []).filter(function (x) { return !old.has(JSON.stringify(x)); });
    var result = clone(current || []), seen = new Set(result.map(JSON.stringify));
    added.forEach(function (x) {
      var key = JSON.stringify(x);
      if (!seen.has(key)) { result.push(clone(x)); seen.add(key); }
    });
    return result.sort(function (a, b) { return (a.t || 0) - (b.t || 0); });
  }
  function apply(current, operations, keep) {
    var result = clone(current);
    (operations || []).forEach(function (op) {
      if (!Array.isArray(op.path) || op.path.some(function (p) { return typeof p !== 'string' || unsafe.indexOf(p) >= 0; })) return;
      if (!op.path.length) { result = op.remove ? {} : clone(op.value); return; }
      var node = result;
      for (var i = 0; i < op.path.length - 1; i++) {
        // Do not resurrect an entity deleted by another tab.
        if (!object(node) || !object(node[op.path[i]])) return;
        node = node[op.path[i]];
      }
      if (!object(node)) return;
      var key = op.path[op.path.length - 1], value = node[key];
      if (op.remove) { delete node[key]; return; }
      if (op.before !== undefined && value === undefined) return;
      if (Array.isArray(value) && Array.isArray(op.value)) {
        node[key] = same(value, op.before) ? clone(op.value) : mergeArray(value, op.before, op.value, key);
        if (key === 'snaps') node[key] = node[key].slice(-Math.max(2, keep || 30));
        if (key === 'activity') node[key] = node[key].slice(-30);
        if(key==='comparisonRuns')node[key]=node[key].slice(-10);
        if (key === 'anomalies') node[key] = node[key].slice(-500);
      } else node[key] = op.before === undefined ? mergeAdded(value, op.value) : clone(op.value);
    });
    return result;
  }
  var api = { clone: clone, diff: diff, apply: apply };
  scope.TBStorage = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
