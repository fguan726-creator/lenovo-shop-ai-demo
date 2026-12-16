import {button,element,icon,shoppingCards} from './cards.js?v=fd9e601541c9';
import {models} from './models.js?v=2b85fea93684';
import {decide, keyOf, scene, nextHint} from './guide.js?v=972fd8d2ec80';
import {shoppingSession} from './session.js?v=5acfee283107';

const productPage = models[document.body.dataset.product];

const host = document.querySelector('#shop-guide');
const root = host.shadowRoot;
const get = id => root.getElementById(id);
const prompt = get('prompt'), submit = get('submit'), historyBox = get('history');
const bar = get('bar'), chat = get('chat'), veil = get('veil');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const state = {selected:null, previous:[], stream:null, speech:null};
// Refraction is confined to a narrow rounded rim. Rebuild only when the field changes size.
if (CSS.supports('backdrop-filter','url(#glass-lens)') && 'ResizeObserver' in window) {
  const map = get('lens-map');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (ctx) new ResizeObserver(() => {
    const w = bar.offsetWidth, h = bar.offsetHeight;
    if (!w || !h || (w === canvas.width && h === canvas.height)) return;
    canvas.width = w;
    canvas.height = h;
    const radius = Math.min(29,h/2);
    const pixels = ctx.createImageData(w,h);
    for (let y=0;y<h;y++) {
      const dy = y+.5 - Math.max(radius,Math.min(h-radius,y+.5));
      for (let x=0;x<w;x++) {
        const dx = x+.5 - Math.max(radius,Math.min(w-radius,x+.5));
        const distance = Math.hypot(dx,dy);
        const edge = Math.max(0,1-(radius-distance)/10);
        const strength = distance ? -120*edge*edge/distance : 0;
        const i = (y*w+x)*4;
        pixels.data[i] = 128 + dx*strength;
        pixels.data[i+1] = 128 + dy*strength;
        pixels.data[i+3] = 255;
      }
    }
    ctx.putImageData(pixels,0,0);
    map.setAttribute('href',canvas.toDataURL());
    bar.classList.add('lens');
  }).observe(bar);
}
const focus = node => node.focus({preventScroll:true});
function cue(text) { get('notice').textContent = text; }

function readProduct(card) {
  const section = card.closest('.product-zone');
  const value = selector => card.querySelector(selector)?.textContent.trim() || '';
  const floor = section ? Number(section.id.split('-')[1]) : -1;
  return {
    node:card, floor, title:card.title || value('.pro-detail-txt'),
    model:card.querySelector('.product-des-title')?.getAttribute('href')?.match(/^(air14|air16)\.html$/)?.[1],
    desc:section ? value('.product-des-subtitle') : value('.pro-icon-txt'),
    area:section ? section.querySelector('.level-name-left').textContent.trim() : '联想秒杀',
    price:Number(value(section ? '.price_box_price' : '.pro-price').replace(/,/g,'')),
    image:card.querySelector('img')?.getAttribute('src'),
    tab:document.querySelector('.middle-countdown-li.active')?.dataset.tab
  };
}
const catalogue = Array.from(document.querySelectorAll('.product-zone .product-des-title'), link => readProduct(link.closest('li')));
function snapshot() {
  if (productPage) return {all:Object.values(models), visible:[productPage]};
  const sale = Array.from(document.querySelectorAll('.middle-product-list-li'), readProduct);
  const all = [...catalogue,...sale].filter(p => Number.isFinite(p.price) && p.price > 0);
  const visible = all.filter(p => {
    const box = p.node.getBoundingClientRect();
    const width = Math.min(innerWidth,box.right)-Math.max(0,box.left);
    const height = Math.min(innerHeight,box.bottom)-Math.max(60,box.top);
    return width > 0 && height > 0 && width*height > box.width*box.height*.32;
  });
  return {all,visible,selected:state.selected,previous:state.previous};
}

let highlighted = [], clearTimer;
function clearHighlight() {
  clearTimeout(clearTimer);
  get('restore').hidden=true;
  document.querySelectorAll('.guide-muted').forEach(n=>n.classList.remove('guide-muted'));
  for (const card of highlighted) card.classList.remove('guide-found');
  highlighted = [];
}
function locate(items,filter=false) {
  collapse();
  clearHighlight();
  const first = items[0];
  if (productPage) {
    if (first.model === productPage.model) document.querySelector('#detail_main').scrollIntoView();
    else window.open('./#' + encodeURIComponent(first.title),'_blank','noopener');
    return;
  }
  if (first.floor === -1 && !first.node?.isConnected) {
    document.querySelector('.middle-countdown-li[data-tab="' + first.tab + '"]')?.click();
    for (const item of items) {
      const match = Array.from(document.querySelectorAll('.middle-product-list-li'),readProduct)
        .find(p => p.title === item.title && p.price === item.price);
      if (match) item.node = match.node;
    }
  }
  highlighted = items.map(p => p.node).filter(node => node?.isConnected);
  if (!highlighted.length) { cue('商品已切换，请重新提问'); return; }
  for (const card of highlighted) card.classList.add('guide-found');
  const rect = highlighted[0].getBoundingClientRect();
  const top = scrollY + rect.top - (innerHeight-rect.height)/2 - (scrollY <= 40 ? 50 : 0);
  const left = rect.left < 0 || rect.right > innerWidth ? scrollX+rect.left-(innerWidth-rect.width)/2 : scrollX;
  window.scrollTo({top,left,behavior:reduced.matches ? 'instant' : 'smooth'});
  if (filter && first.floor!==-1) {
    const floors=new Set(items.map(p=>p.floor));
    for (const p of catalogue) if (floors.has(p.floor) && !highlighted.includes(p.node)) p.node.classList.add('guide-muted');
    get('restore').textContent='已标出 '+highlighted.length+' 款  ·  恢复全部';
    get('restore').hidden=false;
  } else clearTimer = setTimeout(clearHighlight,6500);
  cue('已在页面标出' + first.title);
}
function reference(product) {
  state.selected = product;
  const context = get('context');
  context.hidden = !product;
  context.querySelector('span').textContent = product ? '正在问 · ' + product.title : '';
  if (product) { focus(prompt); showQuestions(); }
  resizePrompt();
}
for (const product of catalogue) {
  const button = element('button','guide-ask','问这款');
  button.setAttribute('aria-label','问这款 ' + product.title);
  button.addEventListener('click', () => reference(product));
  product.node.append(button);
}
get('context').querySelector('button').onclick = () => { reference(null); focus(prompt); };

function resizePrompt() {
  prompt.style.height = '24px';
  prompt.style.height = Math.max(24,prompt.scrollHeight) + 'px';
  submit.disabled = !state.stream && !prompt.value.trim();
  if (!prompt.value) refreshScene();
  else hideQuestions();
}
function expand() {
  get('restore').hidden=true;
  if (!historyBox.childElementCount || (!chat.hidden && !chat.inert)) return;
  for (const node of [chat,veil]) node.getAnimations().forEach(a => a.cancel());
  chat.inert = false;
  chat.hidden = false;
  scrollEnd();
}
function collapse() {
  hideQuestions();
  dismissHint();
  if (document.querySelector('.guide-muted')) get('restore').hidden=false;
  if (root.activeElement===prompt) prompt.blur();
  if (chat.hidden || chat.inert) return;
  if (chat.contains(root.activeElement)) root.activeElement.blur();
  chat.inert = true;
  if (reduced.matches) chat.hidden = true;
  else {
    veil.animate([{opacity:1},{opacity:0}],{duration:145});
    const exit = chat.animate([{opacity:1},{opacity:0,transform:'translateY(12px)'}],{duration:145,easing:'ease-in'});
    exit.onfinish = () => { if (chat.inert) chat.hidden = true; };
  }
}
bar.onclick = event => {
  if (event.target.closest('button') || state.speech) return;
  focus(prompt);
  showQuestions();
};
get('fold').onclick = collapse;
let lastY = scrollY;
window.addEventListener('scroll', () => {
  if (Math.abs(scrollY-lastY) < 4) return;
  lastY = scrollY;
  scheduleScene();
  dismissHint();
  collapse();
},{passive:true});
document.addEventListener('click', event => {
  if (!event.composedPath().includes(host) && !event.target.closest('.guide-ask')) collapse();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || host.inert) return;
  if (state.speech) finishSpeech(false);
  else collapse();
});
const dialogs = [...document.querySelectorAll('.sign-in-box,.privacyDialogBox')];
function avoidDialogs() {
  host.inert = dialogs.some(dialog => dialog.getClientRects().length > 0);
  if (host.inert && state.speech) finishSpeech(false);
}
const observer = new MutationObserver(avoidDialogs);
dialogs.forEach(dialog => observer.observe(dialog,{attributes:true,attributeFilter:['class','style']}));
avoidDialogs();

let stickToEnd = true;
function scrollEnd() {
  if (!chat.hidden && !chat.inert && stickToEnd) historyBox.scrollTop = historyBox.scrollHeight;
}
historyBox.addEventListener('scroll', () => {
  if (!chat.hidden && !chat.inert) stickToEnd = historyBox.scrollHeight-historyBox.scrollTop-historyBox.clientHeight < 24;
});
prompt.oninput = () => {
  dismissHint();
  if (!get('collection').hidden) showList(false);
  resizePrompt();
  if (!prompt.value) showQuestions();
  else expand();
};
prompt.onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    if (!state.stream) send();
  }
};
function finishStream(stopped = false) {
  const job = state.stream;
  if (!job) return;
  clearInterval(job.timer);
  state.stream = null;
  submit.classList.remove('busy');
  submit.title = '发送';
  submit.setAttribute('aria-label','发送');
  job.answer.classList.remove('typing');
  if (stopped) job.answer.append(' · 已停止');
  else {
    job.answer.textContent = job.result.text;
    if (job.result.save) {
      const rejected=job.result.save.filter(p=>!saveItem(p));
      job.result.text = rejected.length?'清单最多保留三款，可以先移除一款。':'已加入本次选购清单。';
      job.answer.textContent=job.result.text;
      delete job.result.save;
    }
    cards.render(job.article,job.result);
    if (job.result.items.length) state.previous = job.result.items;
    cue(job.result.text);
  }
  const result = stopped ? {text:job.answer.textContent,items:[]} : job.result;
  const entry = session.add({question:job.question,result:JSON.parse(JSON.stringify(result,(key,value)=>key==='node'?undefined:value))});
  job.article.dataset.turn = entry.id;
  resizePrompt();
  scrollEnd();
}
function send(action) {
  const question = prompt.value.trim();
  if (!question || state.stream) return;
  dismissHint();
  hideQuestions();
  if (!get('collection').hidden) showList(false);
  const ctx = snapshot();
  const article = element('article','');
  const answer = element('div','answer typing');
  article.append(element('div','question',question),answer);
  historyBox.append(article);
  stickToEnd = true;
  expand();
  let result;
  try {
    if (!ctx.all.length) throw new Error('Product data missing');
    result = decide(question,ctx,session.state(),productPage,action);
    if (!productPage) result.items = result.items.map(resolveProduct);
  } catch (error) {
    console.error(error);
    answer.classList.remove('typing');
    answer.textContent = '商品信息暂时无法读取，请重新发送。';
    scrollEnd();
    return;
  }
  prompt.value = '';
  reference(null);
  const job = {article,answer,result,question};
  state.stream = job;
  submit.disabled = false;
  submit.classList.add('busy');
  submit.title = '停止生成';
  submit.setAttribute('aria-label','停止生成');
  scrollEnd();
  focus(prompt);
  let position = 0;
  job.timer = setInterval(() => {
    position += reduced.matches ? result.text.length : 2;
    if (position >= result.text.length) finishStream();
    else {
      answer.textContent = result.text.slice(0,position);
      scrollEnd();
    }
  },42);
}
submit.onclick = () => state.stream ? finishStream(true) : send();
function resetView() {
  if (state.stream) {
    clearInterval(state.stream.timer);
    state.stream = null;
    submit.classList.remove('busy');
    submit.title = '发送';
    submit.setAttribute('aria-label','发送');
  }
  if (state.speech) finishSpeech(false);
  state.previous = [];
  get('notice').textContent = '';
  historyBox.replaceChildren();
  historyBox.hidden=false;
  get('collection').hidden=true;
  hideQuestions();
  stickToEnd = true;
  chat.hidden = true;
  prompt.value = '';
  clearHighlight();
  reference(null);
  dismissHint();
}
get('new').onclick = () => {
  resetView();
  session.reset();
  cards.refresh(true);
  cue('已新建会话');
  focus(prompt);
};

for (let i=0;i<38;i++) {
  const bar = element('i','');
  bar.style.animationDelay = -(i*7%19)*.07 + 's';
  get('wave').append(bar);
}
function finishSpeech(accept) {
  const sample = state.speech;
  if (!sample) return;
  clearTimeout(sample.timer);
  state.speech = null;
  get('speech').hidden = true;
  if (accept) {
    prompt.value = (sample.draft + sample.text).slice(0,prompt.maxLength);
    expand();
  }
  resizePrompt();
  focus(prompt);
}
get('voice').onclick = () => {
  hideQuestions();
  dismissHint();
  const sample = productPage || state.selected ? '介绍一下这款商品' : state.previous.length > 1 ? '前两款有什么区别？' :
    snapshot().visible.length > 1 ? '这几款有什么区别？' : '帮我找一万元以内的笔记本';
  get('speech').hidden = false;
  state.speech = {text:sample,draft:prompt.value,timer:setTimeout(() => finishSpeech(true),3200)};
  cue('语音输入演示，不会录音，将填入示例问题');
  focus(get('accept'));
};
get('cancel').onclick = () => finishSpeech(false);
get('accept').onclick = () => finishSpeech(true);
window.addEventListener('resize',()=>{ resizePrompt(); scrollEnd(); });
function resolveProduct(p) {
  if (productPage) return p;
  return catalogue.find(item => p.model ? item.model === p.model : item.title === p.title && item.price === p.price) || p;
}
const hint = get('hint');
let hintTimer;
function dismissHint() {
  hint.hidden = true;
  clearTimeout(hintTimer);
}
function sync(view, cleared) {
  if (cleared) resetView();
  cards.refresh(true);
  const known = new Map([...historyBox.children].map(node => [node.dataset.turn,node]));
  for (const {id,question,result} of view.turns) {
    if (known.has(id)) continue;
    const article = element('article','');
    article.dataset.turn = id;
    article.append(element('div','question',question),element('div','answer',result.text));
    const items = result.items.map(resolveProduct);
    cards.render(article,{...result,items,remaining:result.remaining?.map(resolveProduct)});
    if (items.length) state.previous = items;
    const next = [...historyBox.children].find(node=>node.dataset.turn>id);
    historyBox.insertBefore(article,next || state.stream?.article || null);
  }
  resizePrompt();
  scrollEnd();
}
const session = shoppingSession(sync,productPage?.model);
const questions=get('suggestions');
const shelf=get('collection');
let currentFloor, sceneTimer;
const cards=shoppingCards({root,page:productPage,ask,showList,view:session.state,
  more(items,shown){ if (state.previous===items) state.previous=shown; },
  filter:items=>locate(items,true),toggle:toggleSaved,open(p){
    if (p.model && p.model!==productPage?.model) window.open(p.model+'.html','_blank','noopener');
    else locate([resolveProduct(p)]);
  }});
function setFloor() {
  if (productPage) return;
  const y=innerHeight*.44;
  const section=Array.from(document.querySelectorAll('.product-zone,#flash-sale')).find(node=>{
    const r=node.getBoundingClientRect();
    return r.top<=y && r.bottom>=y;
  });
  currentFloor=section?.id==='flash-sale'?-1:section?Number(section.id.split('-')[1]):undefined;
}
function scheduleScene() {
  clearTimeout(sceneTimer);
  sceneTimer=setTimeout(()=>{setFloor();refreshScene();},140);
}
function currentScene() {
  return scene(currentFloor,state.selected || productPage,session.state());
}
function refreshScene() {
  if (prompt.value || state.speech) return;
  const copy=currentScene().copy;
  if (copy!==prompt.placeholder) {
    prompt.placeholder=copy;
    if (!reduced.matches) prompt.animate([{opacity:.25},{opacity:1}],{duration:250});
  }
}
function hideQuestions() { questions.hidden=true; }
function showQuestions() {
  dismissHint();
  if (state.speech) return;
  if (!shelf.hidden) showList(false);
  expand();
  if (state.stream || prompt.value) return;
  setFloor();
  refreshScene();
  const options=currentScene().questions;
  questions.replaceChildren(...options.map(q=>{
    const chip=button('suggest',q,()=>q==='查看选购清单'?showList(true):ask(q));
    chip.append(icon('arrow'));
    return chip;
  }));
  questions.hidden=!options.length;
  scrollEnd();
}
function ask(question,action={}) {
  if (state.stream) return;
  if (prompt.value.trim()) {
    focus(prompt);
    cue('请先发送或清空草稿。');
    return;
  }
  prompt.value=question;
  send(action);
}
function saveItem(p) {
  const key=keyOf(p);
  if (session.state().saved.some(item=>item.key===key)) return true;
  if (session.state().saved.length>=3) return false;
  const {node,...data}=p;
  session.add({save:{...data,key}});
  cards.refresh(true);
  return true;
}
function toggleSaved(p) {
  const key=keyOf(p);
  if (session.state().saved.some(item=>item.key===key)) {
    session.add({drop:key});
    cards.refresh(true);
    cue('已移出选购清单');
  } else if (!saveItem(p)) {
    showList(true);
    shelf.querySelector('.fine').textContent='清单已满，移除一款后再添加。';
  } else cue('已加入选购清单');
}
function showList(open) {
  dismissHint();
  hideQuestions();
  historyBox.hidden=open;
  shelf.hidden=!open;
  if (open) {
    cards.refresh(true);
    chat.inert=false;
    chat.hidden=false;
    get('restore').hidden=true;
  } else if (!historyBox.childElementCount) chat.hidden=true;
  else scrollEnd();
}
get('saved').onclick=()=>showList(shelf.hidden);
get('restore').onclick=clearHighlight;
prompt.onfocus=()=>{ if (!state.stream) showQuestions(); };
window.addEventListener('resize',scheduleScene);
setFloor();
function askProduct() {
  focus(prompt);
  showQuestions();
}
function showHint() {
  if (document.hidden || !chat.hidden || !questions.hidden || prompt.value || state.speech || host.inert) return;
  const suggestion=nextHint(productPage,session.state());
  if (!suggestion) return;
  hint.textContent=suggestion.text;
  hint.hidden=false;
  hint.onclick=()=>ask(suggestion.question);
  session.add({hint:suggestion.id});
  hintTimer=setTimeout(dismissHint,4300);
}
if (productPage) {
  document.addEventListener('ask-product',askProduct);
  document.addEventListener('compare-products',()=>ask('Air14 和 Air16 怎么选？'));
  const scheduleHint=()=>{
    dismissHint();
    if (!document.hidden) {
      if (session.state().visits[0]!==productPage.model) session.add({visit:productPage.model});
      hintTimer=setTimeout(showHint,380);
    }
  };
  document.addEventListener('visibilitychange',scheduleHint);
  scheduleHint();
} else if (location.hash) {
  const found = catalogue.find(p=>encodeURIComponent(p.title)===location.hash.slice(1));
  if (found) requestAnimationFrame(()=>locate([found]));
}
resizePrompt();
