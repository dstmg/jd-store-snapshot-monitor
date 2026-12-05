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
if(typeof module!=='undefined')module.exports=tbmonReadPublicProduct;
