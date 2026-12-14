'use strict';

// Match the public homepage's observed Swiper 3.4.2 configuration.
const hero = document.querySelector('.swiper-moto');
const heroSwiper = new Swiper(hero, {
  prevButton: '.swiper-button-prev', nextButton: '.swiper-button-next',
  observer: true, observeParents: true, lazyLoading: true,
  paginationClickable: true, lazyLoadingInPrevNext: true,
  lazyLoadingInPrevNextAmount: 1, effect: 'slide',
  paginationBulletRender: (swiper, index, className) =>
    '<span class="swiper-pagination-my_bullet ' + className + '"></span>',
  autoplay: 5000, autoplayDisableOnInteraction: false,
  loop: true, pagination: '.point'
});

document.querySelectorAll('.banner-img-left .swiper-container').forEach(carousel => {
  new Swiper(carousel, {
    autoplay: 5000, pagination: carousel.querySelector('.swiper-pagination'),
    paginationClickable: true, autoplayDisableOnInteraction: false, loop: false
  });
  if (carousel.querySelectorAll('.swiper-slide').length === 1)
    carousel.querySelector('.swiper-pagination').style.display = 'none';
});
document.querySelectorAll('.swiper-pagination span').forEach(dot => {
  dot.addEventListener('mouseenter', () => dot.click());
});
function activateByKeyboard(element, callback) {
  element.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault(); callback(event);
    }
  });
}
document.querySelectorAll('.list_name').forEach(category => {
  category.addEventListener('mouseenter', () => {
    category.querySelector('.list_cont').style.top = (scrollY < 50 ? -1 : scrollY - 34) + 'px';
  });
});

let flashTab = 0;
const flashTabs = [...document.querySelectorAll('.middle-countdown-li')];
function updateCountdown() {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const target = flashTab === 2 ? midnight + 12 * 60 * 60 * 1000 : midnight;
  const remaining = Math.max(0, Math.floor((target - now.getTime()) / 1000));
  const values = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60];
  const countdown = document.querySelector('.left-countdown-wrap');
  countdown.style.display = flashTab === 0 ? '' : 'none';
  countdown.querySelectorAll('i').forEach((part, i) => { part.textContent = String(values[i]).padStart(2, '0'); });
}
function selectFlash(index) {
  flashTab = index;
  flashTabs.forEach((tab, i) => {
    tab.classList.toggle('active', i === index);
    tab.setAttribute('aria-selected', String(i === index));
  });
  const list = document.querySelector('.middle-product-list-ul');
  list.replaceChildren(document.querySelector(`#flash-products-${index}`).content.cloneNode(true));
  document.querySelector('.left-round').textContent = index === 1 ? '00:00' : '12:00';
  document.querySelector('.flash-countdown-txt').textContent = index === 0 ? '距结束还剩' : '明日开始';
  updateCountdown();
}
flashTabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectFlash(i));
  activateByKeyboard(tab, () => selectFlash(i));
});
selectFlash(0);
setInterval(updateCountdown, 1000);

const headerSpacer = document.querySelector('.header-spacer');
const floorNav = document.querySelector('#J-floor-nav-box');
const floorLinks = [...floorNav.querySelectorAll('a')];
const sections = floorLinks.map(link => document.querySelector(link.getAttribute('href')));
const sidebar = document.querySelector('.sort');
let headerHasScrolled = false;
function syncScroll() {
  const scrolled = window.scrollY > 40;
  if (window.scrollY > 0) headerHasScrolled = true;
  document.querySelector('#head_bubble').style.top = headerHasScrolled ? '33px' : '32px';
  headerSpacer.classList.toggle('is-stuck', scrolled);
  document.querySelector('.header_box').classList.toggle('header_min', scrolled);
  document.querySelector('.ul_r_box .phone').style.marginTop = scrolled ? '11px' : '0px';
  document.querySelector('#head_bubble_sticky').style.top = scrolled ? '42px' : '32px';
  sidebar.classList.toggle('show-table', window.scrollY > 100);
  scheduleFloorNav();
}
let floorNavTimer;
function scheduleFloorNav() {
  clearTimeout(floorNavTimer);
  floorNavTimer = setTimeout(() => {
    const clientWidth = document.documentElement.clientWidth;
    const clientHeight = document.documentElement.clientHeight;
    const firstTop = sections[0].getBoundingClientRect().top + scrollY;
    const show = clientWidth >= 1300 && scrollY + 200 >= firstTop &&
      document.querySelector('.footer').getBoundingClientRect().top > clientHeight;
    floorNav.style.display = show ? 'block' : 'none';
    let current = -1;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= 56) current = i;
    });
    if (scrollY + clientHeight >= document.documentElement.scrollHeight) current = sections.length - 1;
    floorLinks.forEach((link, i) => link.classList.toggle('active', show && i === current));
  }, 30);
}
window.addEventListener('scroll', syncScroll, { passive: true });
window.addEventListener('resize', () => { headerHasScrolled = true; syncScroll(); });
floorLinks.forEach((link, i) => link.addEventListener('click', event => {
  event.preventDefault();
  jQuery('html,body').stop().animate({ scrollTop: sections[i].getBoundingClientRect().top + scrollY - 50 }, 500);
}));
document.querySelectorAll('#goTop a').forEach(link => link.addEventListener('click', event => {
  event.preventDefault();
  window.scrollTo({ top: 0 });
}));
syncScroll();


document.querySelectorAll('a[href="#"]').forEach(link => link.addEventListener('click', e => e.preventDefault()));
document.querySelectorAll('.searc,.search_btn,.serch_box_img').forEach(el => el.addEventListener('click', () => {
  document.querySelector('#shop-guide').shadowRoot.querySelector('textarea').focus({preventScroll:true});
}));
