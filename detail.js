const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
function activate(node, label, action) {
  node.tabIndex = 0;
  node.setAttribute('role','button');
  node.setAttribute('aria-label',label);
  node.addEventListener('click',action);
  node.addEventListener('keydown',event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      node.click();
    }
  });
}
let noteTimer;
function note(text) {
  clearTimeout(noteTimer);
  const box = one('#detail-note');
  box.textContent = text;
  box.hidden = false;
  noteTimer = setTimeout(() => box.hidden = true,2600);
}
const photos = all('#detail_playPicture li');
const hero = one('#winpic');
hero.alt = one('#span_product_name').textContent;
let selected = 0;
function select(index) {
  selected = Math.max(0, Math.min(photos.length - 1, index));
  photos.forEach((li,i) => {
    li.classList.toggle('checked',i === selected);
    li.setAttribute('aria-pressed',i === selected);
  });
  const first = Math.floor(selected / 5) * 5;
  const offset = photos[first].offsetLeft - photos[0].offsetLeft;
  one('#detail_playPicture ul').style.transform = 'translateX(-' + offset + 'px)';
  hero.src = photos[selected].querySelector('img').dataset.large;
  for (const [id,disabled] of [['left',selected===0],['right',selected===photos.length-1]]) {
    const arrow = one('#play_picture_' + id + 'btn');
    arrow.setAttribute('aria-disabled',disabled);
    arrow.style.opacity = disabled ? '.3' : '1';
  }
}
photos.forEach((li,i) => activate(li,'查看商品图 ' + (i+1),() => select(i)));
activate(one('#play_picture_leftbtn'),'上一张',() => select(selected-1));
activate(one('#play_picture_rightbtn'),'下一张',() => select(selected+1));
select(0);

const slider = one('#image-wrap .swiper-wrapper');
const next = one('.cnxh-wrap .swiper-button-next');
const prev = one('.cnxh-wrap .swiper-button-prev');
let slide = 0;
function move(direction) {
  const limit = Math.max(slider.children.length-5,0);
  slide = Math.max(0,Math.min(limit,slide+direction*5));
  slider.style.transform = 'translateX(-' + slide * slider.firstElementChild.getBoundingClientRect().width + 'px)';
  prev.classList.toggle('swiper-button-disabled',!slide);
  next.classList.toggle('swiper-button-disabled',slide===limit);
}
activate(prev,'上一组商品',()=>move(-1));
activate(next,'下一组商品',()=>move(1));
let start;
slider.addEventListener('pointerdown',e=>start=e.clientX);
slider.addEventListener('pointerup',e=>{
  if (Math.abs(start-e.clientX)>40) {
    move(Math.sign(start-e.clientX));
    slider.addEventListener('click',event=>event.preventDefault(),{once:true});
  }
});

const tabs = all('.detail-all-tab-container li:not(#tab_ljgm)');
const panels = ['#box_information','#box_configuration','#box_comment'].map(one);
function display(index) {
  tabs.forEach((tab,i)=>{
    tab.classList.toggle('checked',index===i);
    tab.setAttribute('aria-pressed',index===i);
    panels[i].hidden = i!==index;
  });
  const top = scrollY + panels[index].getBoundingClientRect().top - one('.detail-all-tab-container').offsetHeight - 60 - one('#prototype-notice').offsetHeight;
  window.scrollTo({top,behavior:'instant'});
}
tabs.forEach((tab,i)=>activate(tab,tab.textContent.trim(),()=>display(i)));
activate(one('.total-evaluate-wrap'),'查看累计评价',()=>display(2));
const qty = one('#buy_number');
function quantity(delta) {
  qty.value = Math.min(99,Math.max(1,(parseInt(qty.value,10)||1)+delta));
}
qty.onchange = ()=>quantity(0);
activate(one('#reduce_buy_number'),'减少数量',()=>quantity(-1));
activate(one('#add_buy_number'),'增加数量',()=>quantity(1));
activate(one('.sort-list li:last-child a'),'回到顶部',()=>window.scrollTo({top:0,left:0}));
activate(one('#a_goodsCompare'),'对比',()=>document.dispatchEvent(new Event('compare-products')));
const aiEntry = one('.aiAssistant');
if (aiEntry) activate(aiEntry,'联想乐享',()=>document.dispatchEvent(new Event('ask-product')));
const header = one('.header_2018');
const navigation = one('.header_box');
function followScroll() {
  const compact = window.scrollY > 40;
  header.classList.toggle('compact',compact);
  navigation.classList.toggle('header_min',compact);
}
window.addEventListener('scroll',followScroll,{passive:true});
followScroll();
for (const el of all('.button-pay:not(.button-gray),.price-reminder,.good-do a:not(#a_goodsCompare),.go-to-customer-service-wrap,.hd-login-regist,.address,.old-for-new,.cxy_more,.sort-list li:not(:last-child) a:not([href]):not(.aiAssistant)')) {
  el.onclick = e => {
    e.preventDefault();
    note('本地体验版，未连接商城服务');
  };
}
for (const el of all('.guige-item-detail span:not(.active)')) {
  el.onclick = ()=>note('仅展示当前型号的配置快照');
}
one('.searc').onkeydown = e=>{
  if(e.key==='Enter') note('可在底部输入框询问这款商品');
};
