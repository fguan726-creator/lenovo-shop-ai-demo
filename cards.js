import {money} from './answers.js?v=441dfa706759';
import {models} from './models.js?v=2b85fea93684';
import {isPair,keyOf,label,prefsOf} from './guide.js?v=972fd8d2ec80';

export function element(tag,cls,text) {
  const node=document.createElement(tag);
  node.className=cls;
  if (text) node.textContent=text;
  return node;
}
export function icon(name) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  const use=document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','#'+name);
  svg.append(use);
  return svg;
}
export function button(cls,text,onClick) {
  const node=element('button',cls,text);
  node.onclick=onClick;
  return node;
}

export function shoppingCards({root,open,ask,toggle,view,filter,page,showList,more:onMore}) {
  const isSaved=p=>view().saved.some(item=>item.key===keyOf(p));
  const comparePair=items=>ask(label(items[0])+' 和 '+label(items[1])+' 怎么选？',{pair:items});
  function saveButton(p) {
    const save=button('save','',()=>toggle(p));
    save.dataset.key=keyOf(p);
    save.dataset.title=label(p);
    save.append(icon('bookmark'));
    return save;
  }
  function row(list,p) {
    const line=element('div','line');
    const detail=models[p.model] && p.model!==page?.model;
    const entry=button('row','',()=>open(p));
    entry.title=(detail?'查看详情 · ':'定位商品 · ')+p.title;
    const img=element('img','');
    img.alt='';
    img.src=p.image;
    const info=element('span','');
    info.append(element('strong','',p.title),element('small','',(models[p.model]?'已售罄 · ':'')+(p.desc||p.area)));
    entry.append(img,info,element('b','',money(p.price)),detail?element('em','','查看详情'):icon('pin'));
    line.append(entry,saveButton(p));
    list.append(line);
  }
  function collection() {
    const container=root.getElementById('collection');
    if (container.hidden) return;
    const {saved}=view();
    const {limit,use}=prefsOf(view());
    const head=element('div','collection-head');
    head.append(element('strong','','我的选购清单'),element('span','',saved.length+' / 3'));
    const description=[limit && '预算 '+money(limit),use,'仅本次会话保留'].filter(Boolean);
    container.replaceChildren(head,element('small','fine',description.join(' · ')));
    const list=element('div','results');
    const actions=element('div','actions');
    if (!saved.length) list.append(element('p','empty','点商品旁的书签，先把心仪的款式留在这里。'));
    for (const item of saved) row(list,item);
    if (saved.length===2) actions.append(button('primary','对比这两款',()=>comparePair(saved)));
    if (saved.length===3) {
      const chosen=new Set();
      const run=button('primary','选择两款对比',()=>comparePair([...chosen]));
      run.disabled=true;
      [...list.children].forEach((line,i)=>{
        const pick=button('pick',String(i+1),()=>{
          if (chosen.has(saved[i])) chosen.delete(saved[i]);
          else if (chosen.size<2) chosen.add(saved[i]);
          pick.setAttribute('aria-pressed',chosen.has(saved[i]));
          run.disabled=chosen.size!==2;
          run.textContent=run.disabled?'选择两款对比':'对比选中商品';
          for (const item of list.querySelectorAll('.pick')) item.disabled=chosen.size===2 && item.getAttribute('aria-pressed')!=='true';
        });
        pick.setAttribute('aria-pressed','false');
        pick.setAttribute('aria-label','选择 '+label(saved[i]));
        line.prepend(pick);
      });
      actions.append(run);
    }
    actions.append(button('more','返回对话',()=>showList(false)));
    container.append(list,actions);
  }
  function refresh(rebuild=false) {
    if (rebuild) collection();
    const saved=view().saved;
    root.querySelector('#saved b').textContent='清单'+(saved.length?' '+saved.length:'');
    for (const node of root.querySelectorAll('button[data-pair]')) {
      const keys=JSON.parse(node.dataset.pair);
      const missing=keys.filter(key=>!saved.some(item=>item.key===key));
      node.hidden=!missing.length;
      node.textContent=missing.length+saved.length>3?'管理清单':'记住这两款';
    }
    for (const node of root.querySelectorAll('button.save')) {
      const active=saved.some(p=>p.key===node.dataset.key);
      node.setAttribute('aria-pressed',active);
      node.title=(active?'移出清单 · ':'加入清单 · ')+node.dataset.title;
      node.setAttribute('aria-label',node.title);
    }
  }
  function comparison(article,{items,pick}) {
    const grid=element('div','comparison');
    const air=isPair(items);
    for (const item of items) {
      const p=models[item.model] || item;
      const col=element('section','column'+(pick && pick===p.model?' preferred':''));
      const go=button('product-head','',()=>open(item));
      const img=element('img','');
      img.src=p.image;
      img.alt='';
      const info=element('span','');
      info.append(element('strong','',label(p)),element('b','',money(p.price)));
      go.append(img,info);
      const line=element('div','line');
      line.append(go,saveButton(item));
      col.append(line);
      if (air) {
        for (const [name,key] of [['屏幕','屏幕尺寸'],['重量','重量'],['处理器','CPU型号'],['电池','电池类型']]) {
          const fact=element('div','fact');
          fact.append(element('span','',name),element('strong','',p.specs[key]));
          col.append(fact);
        }
      } else col.append(element('div','summary',(p.model?'已售罄 · ':'')+(p.desc||p.area)));
      grid.append(col);
    }
    article.append(grid);
    if (air) article.append(element('small','fine','两款快照均已售罄 · 内存均为 12GB，硬盘均为 512GB'));
  }
  function price(article,{items,coupon}) {
    const p=items[0];
    const region=element('div','estimate');
    const toggleCoupon=button('coupon','假设可用 '+money(coupon)+' 券',()=>{
      toggleCoupon.setAttribute('aria-pressed',toggleCoupon.getAttribute('aria-pressed')!=='true');
      update();
    });
    const value=element('strong','amount');
    value.setAttribute('aria-live','polite');
    const caption=element('span','');
    const update=()=>{
      const use=toggleCoupon.getAttribute('aria-pressed')==='true';
      caption.textContent=use?'券后试算':'页面标价';
      value.textContent=money(p.price-(use?coupon:0));
    };
    toggleCoupon.setAttribute('aria-pressed','false');
    const left=element('div','');
    left.append(caption,value);
    region.append(left);
    if (coupon) region.append(toggleCoupon);
    article.append(region,element('small','fine','标价 '+money(p.price)+' · 不计补贴和以旧换新，实际价格以结算为准'));
    update();
  }

  function render(article,result) {
    const {kind,items,remaining}=result;
    const actions=element('div','actions');
    if (kind==='list') {
      actions.append(button('primary','查看选购清单',()=>showList(true)));
      article.append(actions);
      return;
    }
    if (!items.length) return;
    let shown=items;
    const list=element('div','results');
    if (kind==='compare') comparison(article,result);
    else if (kind==='price') price(article,result);
    else {
      items.forEach(p=>row(list,p));
      article.append(list);
    }
    if (kind==='recommend' && items.length>1) {
      for (const q of ['更看重轻便','更看重大屏']) actions.append(button('more',q,()=>ask(q)));
    }
    if (items.length>1 && kind!=='compare') {
      actions.append(button('primary','对比前两款',()=>comparePair(items.slice(0,2))));
    }
    if (kind==='compare') {
      const both=button('primary','记住这两款',()=>{
        const missing=items.filter(p=>!isSaved(p));
        if (missing.length+view().saved.length<=3) missing.forEach(toggle);
        showList(true);
      });
      both.dataset.pair=JSON.stringify(items.map(keyOf));
      actions.append(both);
    }
    if (items.length===1 && items[0].model) {
      const p=items[0];
      const other=p.model==='air14'?models.air16:models.air14;
      actions.append(button('more','和 '+label(other)+' 比一比',()=>comparePair([p,other])));
      if (page) actions.append(button('more','查看 '+label(other)+' 详情',()=>open(other)));
      if (kind!=='price') actions.append(button('more','算到手价',()=>ask('算算 '+label(p)+' 的到手价',{target:p})));
    }
    if (items.some(p=>p.model) && kind!=='alternatives') {
      const p=items.find(p=>p.model);
      actions.append(button('more','看相近机型',()=>ask(label(p)+' 售罄了，有哪些相近的笔记本？',{target:p})));
    }
    if (!page && kind!=='price') {
      const locate=button('locate',items.length>1?'在页面标出':'在页面查看',()=>filter(shown));
      locate.prepend(icon('pin'));
      actions.append(locate);
    }
    if (remaining?.length) {
      const more=button('more','其余 '+remaining.length+' 款',()=>{
        remaining.forEach(p=>row(list,p));
        more.remove();
        shown=items.concat(remaining);
        onMore(items,shown);
        refresh();
        list.children[items.length].querySelector('.row').focus({preventScroll:true});
        const history=root.getElementById('history');
        history.scrollTop+=list.children[items.length].getBoundingClientRect().top-history.getBoundingClientRect().top-12;
      });
      actions.append(more);
    }
    article.append(actions);
    refresh();
  }
  return {render,refresh,collection};
}
