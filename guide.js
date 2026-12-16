import {budget, money, reply} from './answers.js?v=441dfa706759';
import {models} from './models.js?v=2b85fea93684';
import {notebooks} from './notebooks.js?v=39dbf6cbcfe9';
import {hintFor, preferences, productReply} from './shopping.js?v=f6485c7f0259';

const floors = [
  ['告诉我预算，帮你挑台电脑','笔记本'], ['想配一台什么样的主机？','台式机'],
  ['通勤还是办公？帮你选电脑','ThinkPad'], ['想换什么样的手机？','手机'],
  ['学习还是娱乐？帮你选平板','平板'], ['想给电脑添点什么？','配件'],
  ['想了解哪项服务？','服务'], ['想看看哪些智能产品？','智能产品'],
  ['办公还是游戏？帮你挑显示器','显示器'], ['想找哪款周边？','周边'],
  ['想了解哪款 thinkplus 产品？','thinkplus']
];
export const keyOf = p => p.model || [p.floor,p.title,p.price].join(':');
export const label = p => p.model ? models[p.model].title.slice(6) : p.title;
export const prefsOf = view => preferences(view.turns.map(t=>t.question));
export const isPair = items => items.length===2 && items.every(p=>models[p.model]) && items[0].model!==items[1].model;
const pairQuestion = 'Air14 和 Air16 怎么选？';
const alternativeQuestion = '售罄了，有哪些相近的笔记本？';
const priceQuestion = '帮我算算这款的到手价';

export function scene(floor, target, view) {
  const [placeholder,category] = floors[floor] || [];
  let copy, questions;
  if (target) {
    copy = target.model ? '想了解 '+label(target)+' 的哪一点？' : '这款想了解什么？';
    questions = target.model
      ? ['这款适合通勤吗？',priceQuestion,alternativeQuestion,'这款续航多久？','这款屏幕怎么样？','记住这款']
      : ['介绍一下这款','这款多少钱？','记住这款','查看选购清单'];
    if (target.model) questions.splice(view.visits.length<2?3:0,0,pairQuestion);
  } else if (floor === -1) {
    copy = '这场秒杀，想看哪一款？';
    questions = ['有哪些秒杀商品？','秒杀里哪款最便宜？','眼前这两款差多少？'];
  } else if (category) {
    copy = placeholder;
    questions = ['眼前这几款有什么区别？',category+'里哪款最便宜？','有哪些'+category+'？'];
    if (floor===0) questions = [pairQuestion,'5000 元内的通勤本','看看拯救者系列'];
    if (floor===7) questions = ['这几款有什么区别？','智能手表怎么选？','眼前哪款最便宜？'];
  } else {
    copy = '今天想找点什么？';
    questions = ['5000 元内的通勤本','看看秒杀商品',pairQuestion,'有哪些平板？','帮我挑一台显示器'];
  }
  if (view.saved.length) questions.unshift('查看选购清单');
  const asked = new Set(view.turns.map(t=>t.question));
  const extra=target ? ['这款的配置怎么样？','这款有哪些特点？'] : ['推荐一款轻薄本','看看手机','有哪些显示器？'];
  const options = [...new Set([...questions,...extra])];
  return {copy,questions:options.filter(q=>q==='查看选购清单'||!asked.has(q)).slice(0,3)};
}

export function nextHint(p,view) {
  if (!p || view.hints.length>=3) return null;
  const prefs = prefsOf(view);
  const paired = view.visits.some(id=>id!==p.model);
  const hint = paired ? {id:'compare',text:hintFor(p,view.visits,prefs)+'，怎么选？',question:pairQuestion}
    : prefs.limit ? {id:'budget',text:hintFor(p,[],prefs)+'，看看配置？',question:'这款适合我吗？'}
    : {id:'stock',text:label(p)+' 已售罄，看看相近的笔记本？',question:alternativeQuestion};
  return view.hints.includes(hint.id) ? null : hint;
}

export function compare(items,{limit,use}) {
  const [a,b] = items;
  const gap = Math.abs(a.price-b.price);
  let text = gap ? label(a)+' 比 '+label(b)+(a.price>b.price?' 贵 ':' 便宜 ')+money(gap)+'。' : '两款标价相同。';
  if (isPair(items)) {
    if (limit && limit<models.air16.price) text+='两款都超过预算。';
    else if (limit && limit<models.air14.price) text+='按标价，只有 Air16 在预算内。';
    else if (use==='性能') text+='缺少游戏和渲染实测，不能仅凭参数判断表现。';
    else if (use==='大屏') text+='常看表格或分屏，优先看 16 英寸的 Air16。';
    else if (use==='通勤') text+='经常通勤，优先看 Air14，每天少背约 290g。';
    else text+='常出差选轻约 290g 的 Air14，偏爱大屏选 Air16。';
  }
  let pick;
  if (isPair(items) && (!limit || limit>=models.air16.price) && use!=='性能') {
    if ((limit && limit<models.air14.price) || use==='大屏') pick='air16';
    else if (use==='通勤') pick='air14';
  }
  return {kind:'compare',text,items,pick};
}

function alternatives(p,limit) {
  const available = notebooks.filter(item=>!item.model)
    .sort((a,b)=>Math.abs(a.price-p.price)-Math.abs(b.price-p.price));
  const matches = available.filter(item=>!limit || item.price<=limit);
  const items = matches.length ? matches.slice(0,2) : available.slice(0,1);
  const text = matches.length ? label(p)+' 已售罄。按标价接近程度，看看其他笔记本。'
    : '其他笔记本里没有 '+money(limit)+' 以内的选择。最近的是 '+items[0].title+'，超出预算 '+money(items[0].price-limit)+'。';
  return {kind:'alternatives',text:text+'以下为首页快照，库存未核实。',items};
}

export function decide(question,ctx,view,page,action={}) {
  const prefs = preferences([...view.turns.map(t=>t.question),question]);
  const q = question.toLowerCase().replace(/\s/g,'');
  const selected = ctx.selected || page;
  const last = models[view.visits[0]];
  const named = Object.values(models).filter(p=>q.includes(p.model)).sort((a,b)=>q.indexOf(a.model)-q.indexOf(b.model));
  const target = action.target || named[0] || selected || ctx.previous[0] || last;
  if (/下单|领券|登录|支付|订单|退款|加入购物车|通知我|发短信|退货/.test(q))
    return {text:'演示未连接商城，无法办理交易、查询账户或发送通知。',items:[]};
  if (action.pair) return compare(action.pair,prefs);
  if (/清单|记住|收藏|存下|保存|留下/.test(q)) {
    if (/对比|比较/.test(q) && view.saved.length>=2) return compare(view.saved.slice(0,2),prefs);
    const items = /记住|收藏|存下|保存|留下|加入/.test(q) ?
      named.length ? named : /两|这几|这些/.test(q) ? ctx.previous.slice(0,/两/.test(q)?2:3) : target?[target]:[] : [];
    return {kind:'list',items:[],save:items,text:items.length?'已整理到本次选购清单。':'本次选购清单'};
  }
  if (target?.model && /相近|相似|替代|换一款|其他笔记本|别的款|类似|有货的/.test(q))
    return alternatives(target,prefs.limit);
  if (target?.model && /算价|算算|到手价|用券|优惠后|券后/.test(q)) {
    const p = models[target.model];
    const coupon = notebooks.find(n=>n.model===p.model)?.coupon || 0;
    return {kind:'price',items:[p],coupon,text:label(p)+' 已售罄。按首页快照试算，暂不能核实领券资格。'};
  }
  if (named.length===2) return compare(named,prefs);
  if (!selected && !named.length && ctx.previous.length>=2 && /前两款|这两款|这两台/.test(q) && /对比|比较|怎么选|差多少|区别|哪个|哪个更/.test(q))
    return compare(ctx.previous.slice(0,2),prefs);
  const resume = !selected && last && /刚才|刚看|刚刚|上次看|之前看/.test(q);
  if (selected?.model || resume || named.length) {
    const result = productReply(q,models[selected?.model] || named[0] || last,view.visits,prefs);
    if (isPair(result.items)) {
      const card=compare(result.items,prefs);
      if (/还没有另一款/.test(result.text)) card.text='还没看到另一款的浏览记录，先用这两款做参考。'+card.text;
      return card;
    }
    return result;
  }
  const intent = /通勤|出差|轻便|办公|大屏|分屏|游戏本|轻薄本/.test(q);
  const laptop = !selected && !/显示器|台式|平板|手机|游戏机|耳机|鼠标|手表|配件|秒杀|think|拯救者|第|前两|这几|这两/.test(q)
    && (intent || /笔记本/.test(q) || (budget(q) && !ctx.visible.length));
  const query = laptop ? question+' 笔记本'+(budget(q)==null && prefs.limit?' 预算'+prefs.limit:'') : question;
  const result = reply(query,ctx);
  if (isPair(result.items) && /对比|差多少|区别|怎么选|比较/.test(q)) return compare(result.items,prefs);
  if (laptop && result.items.some(item=>item.model)) {
    const prefer = prefs.use==='通勤'?'air14':prefs.use==='大屏'?'air16':null;
    const pick = result.items.find(p=>p.model===prefer);
    if (pick) {
      result.items = [pick,...result.items.filter(p=>p!==pick)];
      result.text = (prefs.limit?money(prefs.limit)+' 以内，':'')+(prefer==='air14'?'通勤优先看 Air14，机身约 990g。':'分屏办公优先看 Air16，屏幕有 16 英寸。');
    }
    result.kind='recommend';
  }
  return result;
}
