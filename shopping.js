import {budget, money} from './answers.js?v=441dfa706759';
import {models} from './models.js?v=2b85fea93684';

export function preferences(questions) {
  let limit = null, use = '';
  for (const q of questions) {
    limit = /不限预算|不考虑价格|预算不限/.test(q) ? null : budget(q) ?? limit;
    if (/出差|通勤|轻便|便携|随身|背着/.test(q)) use = '通勤';
    else if (/大屏|表格|分屏/.test(q)) use = '大屏';
    else if (/游戏|剪辑|建模/.test(q)) use = '性能';
  }
  return {limit,use};
}

const label = p => p.title.replace('Lecoo ','');
const other = p => p.model === 'air14' ? models.air16 : models.air14;
export function hintFor(p, visited, {limit,use}) {
  const alt = other(p);
  if (visited.includes(alt.model)) return label(p) + ' 比刚看的 ' + label(alt) +
    (p.price < alt.price ? ' 便宜 ' : ' 贵 ') + money(Math.abs(p.price-alt.price));
  if (limit) return label(p) + ' 标价 ' + money(p.price) +
    (p.price <= limit ? '，在你的预算内' : '，超出预算 ' + money(p.price-limit));
  if (use === '通勤') return label(p)+' 重'+p.specs.重量+'，可以问我通勤怎么选';
  return '正在看 ' + label(p) + '，可以直接问「这款怎么样？」';
}

export function productReply(question, current, visited, prefs) {
  const q = question.toLowerCase().replace(/\s+/g,'');
  if (/下单|领券|登录|支付|订单|退款|加入购物车|通知我/.test(q))
    return {text:'本地体验版未连接商城服务，无法提交交易或到货通知。',items:[]};
  const sibling = other(current);
  const both = q.includes('air14') && q.includes('air16');
  const compare = both || /比|区别|差别|差多少|怎么选|哪个|哪款|哪台|两款|两台|另一款|更便宜|更轻/.test(q.replace(/性价比|屏占比|比例/g,''));
  const p = !compare && q.includes(sibling.model) ? sibling : current;
  const alt = other(p);
  const s = p.specs;
  const {limit,use} = prefs;
  const budgetLine = !limit ? '' : p.price <= limit ? '在 '+money(limit)+' 预算内。' :
    '超过 '+money(limit)+' 预算 '+money(p.price-limit)+'。';
  const lines = [];
  if (compare) {
    const hasOther = visited.includes(alt.model);
    if (!hasOther && /刚|上[一款台]|之前/.test(q)) lines.push('还没有另一款浏览记录，先用 '+label(alt)+' 做参考。');
    lines.push('当前这款 '+label(p)+' 比 '+label(alt)+(p.price<alt.price?' 便宜 ':' 贵 ')+money(Math.abs(p.price-alt.price))+'。'+budgetLine);
    for (const item of [p,alt]) lines.push(label(item)+' · '+item.desc+' · '+item.specs.电池类型+' · '+money(item.price));
    if (limit && limit < models.air16.price) lines.push('两款都超过预算。');
    else if (limit && limit < models.air14.price) lines.push('按你的预算，只有 Air16 符合。');
    else if (use==='性能') lines.push('两款都是 12GB 内存，页面没有足够的游戏或渲染实测数据。');
    else lines.push(use==='大屏'?'常用分屏或表格，优先看 16 英寸的 Air16。':'经常通勤可选 Air14，约轻 290g。更看重屏幕大小可选 Air16。');
    lines.push('两款在商详快照中均已售罄。');
  } else {
    lines.push(label(p)+' 标价 '+money(p.price)+'，商详快照显示已售罄。'+budgetLine);
    if (/续航|电池|用多久/.test(q)) lines.push('电池容量 '+s.电池类型+'，页面标注续航'+s.续航时间+'，实际时长随使用场景变化。');
    else if (/屏幕|分辨率|刷新率|色域/.test(q)) lines.push([s.屏幕尺寸,s.显示比例,s.屏幕分辨率,s.色域,s.屏幕刷新率].join(' · '));
    else if (/库存|到货|发货|补货|还有货|优惠|到手价/.test(q)) lines.push('无法核实实时库存、到货时间或优惠，请以商城实时信息为准。');
    else if (/跑分|帧率|摄像头|网卡|雷电|扩展|能升级/.test(q)) lines.push('这项信息在当前配置表里没有列出。');
    else {
      lines.push(p.desc+'，'+s.内存容量+' 内存，'+s.硬盘容量+' 硬盘，厚度'+s.厚度+'。');
      if (use==='性能') lines.push('页面缺少游戏或剪辑实测数据，无法判断实际表现。');
      else if (use==='通勤') lines.push(p.model==='air14'?'机身不到 1kg，通勤携带更轻松。':'经常通勤的话，Air14 约轻 290g，可以一起看。');
      else lines.push(p.model==='air14'?'优势是轻便，适合经常背着电脑出门。':'16 英寸屏幕更方便并排看文档和表格。');
    }
  }
  return {text:lines.join('\n'),items:compare?[p,alt]:[p],remaining:[]};
}
