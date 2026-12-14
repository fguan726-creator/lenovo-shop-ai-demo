// Deliberately local. Result objects retain the exact card references for navigation.
export const money = amount => '¥' + Number(amount.toFixed(2)).toLocaleString('zh-CN', {maximumFractionDigits: 2});
const normalize = str => str.toLowerCase().replace(/[\s,，]/g, '');
const digits = {一:1,二:2,两:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
export function budget(text) {
  const q = normalize(text);
  const units = q.match(/(?:^|[^a-z\d])(\d+(?:\.\d+)?|[一二两三四五六七八九十])([千万k])/);
  if (units) return Number(digits[units[1]] || units[1]) * (units[2] === '万' ? 10000 : 1000);
  const numeric = q.match(/(?:预算|不超|低于|最多|不到|￥|¥)(\d+(?:\.\d+)?)|(?:^|[^a-z\d])(\d+(?:\.\d+)?)(?=元|块|以内|以下|左右|之内)/);
  return numeric ? Number(numeric[1] || numeric[2]) : null;
}

const groups = [
  [/秒杀|抢购/,[-1]], [/平板|y700(?!0)|y900(?!0)/,[4]], [/手机|moto|razr/,[3]],
  [/台式|一体机|主机/,[1]], [/显示器|显示屏|外接屏/,[8]], [/thinkplus/,[10]],
  [/thinkpad|thinkbook/,[2]], [/键盘|鼠标|耳机|背包|双肩包|电源|充电|硬盘|适配器|手柄|配件|选件/,[5,6,9,10]],
  [/保修|延保|清洁|换新服务|服务/,[6]], [/手表|投影|眼镜|智能|学习机|吹风机/,[7]],
  [/周边/,[9]], [/笔记本|轻薄本|游戏本|商务本|电脑|办公本|本子/,[0,2]]
];
const specific = /鼠标|键盘|耳机|背包|双肩包|电源|充电|硬盘|适配器|手柄|延保|清洁|投影|眼镜|学习机|吹风机|手表|一体机|拯救者|小新|thinkpad|thinkbook|yoga|lecoo|moto|razr/;
const short = p => p.title.replace(/^【.*?】/,'').split(/ 酷睿| 高通| 处理器| Android/)[0].slice(0,26);
const cheap = (a,b) => a.price - b.price;
const noResult = text => ({text, items:[]});

export function reply(input, {all, visible=[], selected, previous=[]}) {
  const q = normalize(input);
  if (/下单|加入购物车|支付|查订单|登录|退货|发短信|领券/.test(q))
    return noResult('这是本地体验版，不能办理交易或查询账户。可以帮你查找页面上的商品、比较价格和配置。');
  if (/你好|你是谁|怎么用|能做什么|^hi$|^hello/.test(q))
    return noResult('告诉我预算和用途，或者在商品上点「问这款」。你可以试试“一万元以内有哪些笔记本？”，再问“前两款差多少？”。');
  const limit = budget(q);
  const category = groups.find(([pattern]) => pattern.test(q))?.[1];
  const compare = /比较|对比|区别|差别|差多少|哪[个款台]好|怎么选|不同|对照/.test(q);
  const lower = /便宜点|更便宜|再便宜|便宜些|低一点/.test(q);
  const game = /游戏|电竞|打游|玩游|高刷/.test(q);
  const office = /轻便|便携|轻薄|出差|办公|上学|通勤/.test(q);
  const editing = /剪辑|视频编辑|设计师|建模/.test(q);
  const focus = q.match(specific)?.[0];
  const codes = q.match(/(?:[a-z]{1,10}\d{1,5}[a-z]*\+?)(?![a-z])/g) || [];
  const models = codes.filter(code => all.some(p => normalize(p.title).includes(code)));
  if (codes.length && !models.length) return noResult('页面上没有找到这个型号。可以在商品卡片上点「问这款」，我会按你选中的商品来介绍。');
  const source = visible.length && (!previous.length || /这[几些两三款个台]|当前|屏幕|这里|眼前|在看/.test(q)) ? visible : previous;
  let pool;
  let label = '';
  const order = q.match(/第([一二三四五六七八九1-9])/);
  if (selected) {
    pool = [selected];
    if (compare) pool.push(...previous.filter(p => p !== selected).slice(0,1));
    label = '你选中的商品';
  } else if (models.length) {
    pool = all.filter(p => models.some(code => normalize(p.title).includes(code)));
    if (/至尊版/.test(q)) pool = pool.filter(p => p.title.includes('至尊版'));
    if (category?.includes(-1) || /秒杀/.test(q)) pool = pool.filter(p => p.floor === -1);
    else if (visible.some(p => pool.includes(p)) && models.length === 1) pool = pool.filter(p => visible.includes(p));
    else if (pool.some(p => p.floor >= 0)) pool = pool.filter(p => p.floor >= 0);
  } else if (order && source.length) {
    pool = [source[(digits[order[1]] || Number(order[1])) - 1]].filter(Boolean);
  } else if (lower && previous.length) {
    const floors = new Set(previous.map(p => p.floor));
    pool = all.filter(p => floors.has(p.floor) && p.price < Math.min(...previous.map(i => i.price))).sort((a,b) => b.price-a.price);
    label = '同楼层更便宜的商品';
  } else if (category || focus) {
    pool = all.filter(p => category ? category.includes(p.floor) : p.floor >= 0);
    if (category?.includes(0)) pool = pool.filter(p => !p.title.includes('主机'));
    if (focus && category?.[0] !== -1) {
      const term = {手表:'watch',背包:'双肩包'}[focus] || focus;
      pool = pool.filter(p => normalize(p.title).includes(term));
    }
  } else if (source.length && (compare || limit !== null || /这|它|介绍|哪|价格|多少|推荐|便宜|参数|配置|定位|看看|贵|优惠|续航|内存|重量/.test(q) || game || office || editing)) {
    pool = source;
    label = source === visible ? '当前屏幕里的商品' : '刚才的商品';
  } else if (visible.length && /这|当前|看看|介绍|哪款|多少|便宜|最贵|推荐|定位|比较|对比/.test(q)) {
    pool = visible;
    label = '当前屏幕里的商品';
  } else if (game || office || editing) {
    pool = all.filter(p => [0,2].includes(p.floor) && !p.title.includes('主机'));
  } else if (/页面|首页|有什么|哪些|分类|活动|优惠/.test(q)) {
    return noResult('首页有秒杀和 11 个商品楼层，包括笔记本、手机、平板和显示器等。你可以问“现在有哪些秒杀商品？”，也可以告诉我想找的品类和预算。');
  } else {
    return noResult('想看哪类商品？可以输入“帮我找 5000 元以内的笔记本”，或滚动到商品区问“这几款有什么区别？”。');
  }
  if (limit !== null) pool = pool.filter(p => p.price <= limit);
  if (!pool.length) return noResult(lower ? '同楼层里没有更低标价的商品了。试试其他品类或调整预算。' :
    '这页没有找到' + (limit !== null ? money(limit) + ' 以内' : '') + '符合条件的商品。可以换个型号或调整筛选条件。');
  const score = p => {
    const desc = p.title + p.desc;
    if (game) return Number(/游戏|电竞|拯救者|高刷|独显|RTX/i.test(desc));
    if (office) return Number(/轻薄|轻量|轻颜|超轻|便携|商务|商旅/.test(desc));
    if (editing) return Number(/独显|RTX|32G/i.test(desc));
    return 0;
  };
  pool = [...pool];
  if (/最贵|价格最高/.test(q)) pool.sort((a,b) => b.price-a.price);
  else if (/便宜|最低/.test(q) && !lower) pool.sort(cheap);
  else if (!compare && !selected && !models.length && (limit !== null || game || office || editing || category))
    pool.sort((a,b) => score(b)-score(a) || cheap(a,b));
  const count = /最便宜|最低价|最贵|推荐一[款台]|选一[个台款]/.test(q) ? 1 : /两[款台个]|前[两2]/.test(q) ? 2 : 3;
  const items = pool.slice(0,count);
  if (!selected && !models.length && !category && /这[个台款]/.test(q) && pool.length > 1) {
    return {text:'你指的是哪一款？可以在商品卡片上点「问这款」，我再为你介绍。',items:[]};
  }
  const [a,b] = items;
  const range = limit !== null ? '预算 ' + money(limit) + ' 以内，' : label ? label + '，' : '';
  let text;
  if (compare && b) {
    const gap = Math.abs(a.price-b.price);
    text = gap < .001 ? '前两款标价相同。' : '前两款相差 ' + money(gap) + '，' + short(a.price < b.price ? a : b) + ' 更便宜。';
    if (items.length === 2 && items.some(p => p.title.includes('Air16')) && items.some(p => p.title.includes('Air14')))
      text += '\n经常背着电脑通勤，可以选标注约 990g 的 Air14。更喜欢大屏，Air16 价格更低，也更符合这个需求。';
    else text += '\n' + items.map(p => short(p) + '：' + (p.desc || '页面未列出更多配置').slice(0,48)).join('。\n') + '。';
  } else if (!b) {
    text = short(a) + ' 的' + (a.floor === -1 ? '秒杀价' : '页面标价') + '是 ' + money(a.price) + '。';
    if (a.desc) text += '\n' + a.desc.slice(0,95) + (a.desc.length > 95 ? '…' : '。');
    if (compare) text += '还想和哪款比较？';
  } else {
    text = range + '找到 ' + pool.length + ' 款' + (pool.length > items.length ? '，先看这 ' + items.length + ' 款' : '商品') + '。';
    if (score(a) && a.desc) text += '\n' + (game ? '关注游戏体验' : office ? '日常通勤' : '用来剪辑') + '，可以先看 ' + short(a) + '，页面标注了“' + a.desc.slice(0,42) + '”。';
    else if (lower) text += '其中 ' + short(a) + ' 比刚才最低的一款省 ' + money(Math.min(...previous.map(i=>i.price))-a.price) + '。';
    else text += '\n' + short(a) + ' 标价 ' + money(a.price) + (a.desc ? '，' + a.desc.slice(0,42) : '') + '。';
  }
  if (/续航|跑分|重量|库存|发货|实时|到手价/.test(q)) text += '\n这里只能核对卡片上的信息，未列出的细节需要查看商品详情。';
  const remaining = count === 3 && pool.length > count ? pool.slice(count) : [];
  return {text,items,remaining};
}
