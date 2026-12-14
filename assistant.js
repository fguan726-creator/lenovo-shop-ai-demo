import {reply, money} from './answers.js';
import {models} from './models.js';
import {hintFor, preferences, productReply} from './shopping.js';
import {shoppingSession} from './session.js';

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
function element(tag, cls, text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text) node.textContent = text;
  return node;
}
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
  for (const card of highlighted) card.classList.remove('guide-found');
  highlighted = [];
}
function locate(items) {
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
  clearTimer = setTimeout(clearHighlight,6500);
  cue('已在页面标出' + first.title);
}
function reference(product) {
  state.selected = product;
  const context = get('context');
  context.hidden = !product;
  context.querySelector('span').textContent = product ? '正在问 · ' + product.title : '';
  if (product) focus(prompt);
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
  prompt.placeholder = productPage ? '关于 ' + productPage.title.slice(6) + '，想了解什么？' :
    state.selected ? '想了解这款商品的什么信息？' : historyBox.childElementCount ? '继续提问' : '想了解什么，问问 AI';
}
function expand() {
  if (!historyBox.childElementCount || (!chat.hidden && !chat.inert)) return;
  for (const node of [chat,veil]) node.getAnimations().forEach(a => a.cancel());
  chat.inert = false;
  chat.hidden = false;
  bar.classList.remove('unread');
  scrollEnd();
}
function collapse() {
  if (chat.hidden || chat.inert) return;
  if (chat.contains(root.activeElement)) focus(prompt);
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
  expand();
};
get('fold').onclick = collapse;
let lastY = scrollY;
window.addEventListener('scroll', () => {
  if (Math.abs(scrollY-lastY) < 4) return;
  lastY = scrollY;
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
prompt.oninput = () => { resizePrompt(); expand(); };
prompt.onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    if (!state.stream) send();
  }
};
function pinIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  const use = document.createElementNS(svg.namespaceURI,'use');
  use.setAttribute('href','#pin');
  svg.append(use);
  return svg;
}
function addRows(results,items) {
  for (const p of items) {
    const row = element('button','row');
    const detail = models[p.model] && p.model !== productPage?.model;
    row.title = detail ? '查看详情 · ' + p.title : '定位到' + p.area + ' · ' + p.title;
    const image = element('img','');
    image.alt = '';
    image.onerror = () => image.hidden = true;
    image.src = p.image;
    const info = element('span','');
    info.append(element('strong','',p.title),element('small','',p.area + (p.desc ? ' · '+p.desc : '')));
    row.append(image,info,element('b','',money(p.price)),detail ? element('em','','查看详情') : pinIcon());
    row.onclick = () => detail ? window.open(p.model+'.html','_blank','noopener') : locate([p]);
    results.append(row);
  }
}
function renderProducts(article,{items,remaining}) {
  if (!items.length) return;
  const results = element('div','results');
  addRows(results,items);
  const actions = element('div','actions');
  const action = element('button','locate',items.length > 1 ? '在页面标出这 ' + items.length + ' 款' : '在页面查看');
  action.prepend(pinIcon());
  let shown = items;
  action.onclick = () => locate(shown);
  if (!productPage) actions.append(action);
  else if (items.length===1 && items[0].model===productPage.model) {
    const other = Object.values(models).find(p=>p.model!==productPage.model);
    const compare = element('button','more','和 '+other.title.slice(6)+' 比一比');
    compare.onclick = () => compareProducts();
    const view = element('button','more','查看 '+other.title.slice(6)+' 详情');
    view.onclick = () => window.open(other.model+'.html','_blank','noopener');
    actions.append(compare,view);
  }
  if (remaining?.length) {
    const more = element('button','more','查看其余 ' + remaining.length + ' 款');
    more.onclick = () => {
      addRows(results,remaining);
      more.remove();
      shown = items.concat(remaining);
      action.replaceChildren(pinIcon(),'在页面标出这 ' + shown.length + ' 款');
      if (state.previous === items) state.previous = shown;
      const firstNew = results.children[items.length];
      historyBox.scrollTop += firstNew.getBoundingClientRect().top - historyBox.getBoundingClientRect().top - 16;
      focus(firstNew);
    };
    actions.append(more);
  }
  article.append(results,actions);
}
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
    renderProducts(job.article,job.result);
    if (job.result.items.length) state.previous = job.result.items;
    if (chat.inert || chat.hidden) bar.classList.add('unread');
    cue(job.result.text);
  }
  const result = stopped ? {text:job.answer.textContent,items:[]} : job.result;
  const entry = session.add({question:job.question,result:JSON.parse(JSON.stringify(result,(key,value)=>key==='node'?undefined:value))});
  job.article.dataset.turn = entry.id;
  resizePrompt();
  scrollEnd();
}
function send() {
  const question = prompt.value.trim();
  if (!question || state.stream) return;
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
    const {turns,visits} = session.state();
    const prefs = preferences([...turns.map(t=>t.question),question]);
    const last = models[visits[0]];
    const resume = !ctx.selected && last && /刚才|刚看|刚刚|上次看|之前看/.test(question);
    result = productPage || resume ? productReply(question,productPage || last,visits,prefs) : reply(question,ctx);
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
  stickToEnd = true;
  chat.hidden = true;
  bar.classList.remove('unread');
  prompt.value = '';
  clearHighlight();
  reference(null);
  dismissHint();
}
get('new').onclick = () => {
  resetView();
  session.reset();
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
window.addEventListener('resize',resizePrompt);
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
function updateHint({turns,visits}) {
  if (!productPage || hint.hidden) return;
  hint.textContent = hintFor(productPage,visits,preferences(turns.map(t=>t.question)));
}
function sync(view, cleared) {
  if (cleared) resetView();
  updateHint(view);
  const known = new Map([...historyBox.children].map(node => [node.dataset.turn,node]));
  for (const {id,question,result} of view.turns) {
    if (known.has(id)) continue;
    const article = element('article','');
    article.dataset.turn = id;
    article.append(element('div','question',question),element('div','answer',result.text));
    const items = result.items.map(resolveProduct);
    renderProducts(article,{items,remaining:result.remaining?.map(resolveProduct)});
    if (items.length) state.previous = items;
    const next = [...historyBox.children].find(node=>node.dataset.turn>id);
    historyBox.insertBefore(article,next || state.stream?.article || null);
  }
  resizePrompt();
  scrollEnd();
}
const session = shoppingSession(sync,productPage?.model);
function askProduct() {
  dismissHint();
  focus(prompt);
  expand();
}
function compareProducts() {
  askProduct();
  if (state.stream || prompt.value.trim()) return;
  prompt.value = 'Air14 和 Air16 怎么选？';
  send();
}
if (productPage) {
  document.addEventListener('ask-product',askProduct);
  document.addEventListener('compare-products',compareProducts);
  prompt.addEventListener('focus',dismissHint);
  prompt.addEventListener('input',dismissHint);
  hint.onclick = askProduct;
  hint.hidden = false;
  updateHint(session.state());
  hintTimer = setTimeout(dismissHint,4300);
} else if (location.hash) {
  const found = catalogue.find(p=>encodeURIComponent(p.title)===location.hash.slice(1));
  if (found) requestAnimationFrame(()=>locate([found]));
}
resizePrompt();
