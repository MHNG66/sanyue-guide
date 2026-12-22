import { createShareQr } from './share-qr.js';
import {mountCover, mountDays, dayScene, transitionDay, moveNav} from './motion.js?v=3';
import {cash, price, priceButton, total, eventPrices, dayFooter, updateSummary, initBudget, renderBudget, clearCategory} from './budget.js?v=3';
import {days, notes} from './itinerary.js?v=2';
import {trains, bookingNotes} from './logistics.js?v=2';
import {mountainMaps} from './maps.js';
import {mountainPhotos} from './mountain-photos.js';

const icons = {
  wallet:'<path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a3 3 0 0 1-3-3V7M21 13h-5a1.5 1.5 0 0 0 0 3h5"/>',
  edit:'<path d="m15 5 4 4M4 20l4-1 13-13a2.8 2.8 0 0 0-4-4L4 15l-1 5ZM12 20h9"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
  food:'<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18m12 0V3c-3 2-4 5-4 9h4"/>',
  train:'<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 10h14M9 18l-3 3m9-3 3 3M9 14h.01m6 0h.01"/>',
  qr:'<path d="M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12-3v3h3v3h3v3m-6 0v-3m6-6v3m-9 0v6m0-9h1"/>',
  hotel:'<path d="M3 18V7m0 8h18v3m-18-3v5m18-5v5M7 15v-4h11a3 3 0 0 1 3 3v1M5 11h2"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  mountain:'<path d="m2 20 7-11 4 6 4-10 5 15H2ZM8 11l2 2 1-1"/>',
  image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1"/><path d="m5 18 5-5 3 3 3-5 4 7"/>',
  zoom:'<circle cx="10" cy="10" r="5"/><path d="m14 14 6 6M8 10h4m-2-2v4"/>',
};

const mountainInfo = {
  song:{name:'嵩山 · 太室山',pace:'徒步往返约 6–7 小时',time:'12:00 按进度折返',subtitle:'嵩阳书院附近登山口 → 老母洞 → 峻极宫 → 峻极峰',description:'从太室山登山口沿开放步道上山，原路下撤。到折返时间可在峻极宫附近停下来休息，再原路下山。',notice:'嵩阳书院是附近的地标。进山以太室山检票入口为准。',official:'https://www.dengfeng.gov.cn/jdmp.jhtml'},
  heng:{name:'北岳恒山',pace:'索道往返 · 庙群缓行',time:'12:00 开始下撤',subtitle:'岳门湾 → 恒山索道 → 魁星阁附近 → 恒宗庙群',description:'在恒山游客中心换摆渡车去岳门湾，坐索道上山逛庙群。天气和体力都合适，再沿开放路线往天峰岭。',notice:'庙群个别标点按片区标示，现场跟着路牌走。下山后回县城取行李，再到游客中心坐 901-1 回大同。',official:'https://www.byhs.net.cn/Travel_Guide/12.html'},
  hua:{name:'华山 · 西上西下',pace:'西峰索道往返 · 南峰可选',time:'14:30 往西峰索道下撤',subtitle:'华山游客中心 → 西线景交 → 西峰索道 → 西峰',description:'先坐西线景交，再坐西峰索道，走到西峰后原路下山。午饭后体力和能见度都好，可以加走南峰往返。',notice:'景交线用于识别进山方向。出发前查看西峰索道和天气公告。若 5 月 24 日预计停运，且 5 月 23 日天气稳定，可把两天对调。',official:'http://www.chinahuashan.com/'},
};
const hikingDays = new Map(days.flatMap((day,index) => day.activity === 'hike' ? [[day.mountain,index]] : []));

const photos = Object.assign({}, ...await Promise.all(['dengfeng','hengshan','huashan'].map(async area => {
  try {
    const response = await fetch('media/' + area + '-food.json');
    return response.ok ? await response.json() : {};
  } catch { return {}; }
})));

const $ = selector => document.querySelector(selector);
const view = $('#view');
const workspace = $('#workspace');
const sheet = $('#sheet');
const sheetContent = $('#sheet-content');
const desktop = window.matchMedia('(min-width: 841px)');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const foodGroups = ['全部','桐乡','郑州 / 登封','大同 / 浑源','华阴'];
const kinds = {walk:'徒步',cable:'索道',shuttle:'景交',optional:'可选步道',approach:'接驳步行'};
const dayLabels = {rail:'交通日',walk:'轻量游览',hike:'登山日',rest:'机动休息'};
const state = {day:0, map:'song', section:'day', food:'全部', mapView:'overview', point:0, zoom:1, x:0, y:0};
let drag, traceObserver;
let budgetDay=0;
let sheetInvoker;

function esc(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function web(value) {
  if (!value) return '';
  try { return ['https:','http:'].includes(new URL(value).protocol) ? esc(value) : ''; }
  catch { return ''; }
}
function src(file) { return 'media/' + encodeURIComponent(file || ''); }
function icon(name) { return '<span data-icon="' + name + '" aria-hidden="true"></span>'; }
function paintIcons(root = document) {
  root.querySelectorAll('[data-icon]:empty').forEach(node => {
    const paths = icons[node.dataset.icon];
    if (paths) node.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  });
}
function external(url, label, style = '') {
  const href = web(url);
  return href ? '<a class="' + style + '" target="_blank" rel="noopener noreferrer" href="' + href + '">' + esc(label) + '</a>' : '';
}
function navigation(name,address) {
  return 'https://map.baidu.com/search/' + encodeURIComponent(name + (address ? ' ' + address : ''));
}
function key(name) { return String(name).replace(/[\s（）().·]/g, '').toLowerCase(); }
const photoIndex = new Map(Object.entries(photos).map(([name,photo]) => [key(name),photo]));
function photoFor(name) { return photos[name] ?? photoIndex.get(key(name)); }
function imageMarkup(photo, alt, extra = '') {
  return photo?.file ? '<img src="' + src(photo.file) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async" ' + extra + '>'
    : '<span class="photo-missing" aria-label="该分店照片待确认">' + icon('image') + '</span>';
}
function dateName(date) { const [m,d] = date.split('.'); return Number(m) + '月' + Number(d) + '日'; }
function railMeal(name) { return /12306.*餐饮|列车餐车/.test(name); }
function sectionHead(heading, detail, action = '') {
  return '<div class="section-head"><div><h2>' + heading + '</h2><p>' + detail + '</p></div>' + action + '</div>';
}
function credit(photo, label = '') {
  if (!photo) return '';
  return '<div class="photo-credit">' + (label ? esc(label) + ' · ' : '') +
    external(photo.source, photo.credit || photo.label || '照片来源') +
    (photo.license ? ' · ' + external(photo.licenseUrl,photo.license) : '') + '</div>';
}
function groupFor(name, address, area) {
  const place = name + address;
  if (/桐乡|杭嘉湖|河畔花园/.test(place)) return '桐乡';
  if (/郑州|二七广场|登封/.test(place)) return '郑州 / 登封';
  if (/大同|浑源|恒山村/.test(place)) return '大同 / 浑源';
  if (/华阴|太华南|岳庙|华岳/.test(place) || area === '华阴') return '华阴';
  if (area === '登封') return '郑州 / 登封';
  return '大同 / 浑源';
}
const restaurants = new Map();
const lodgingNames = new Set(days.map(day => day.hotel?.name));
for (const [index, day] of days.entries()) {
  for (const [time,label,name,food,address,source] of day.meals) {
    if (lodgingNames.has(name) || railMeal(name) || restaurants.has(key(name))) continue;
    restaurants.set(key(name),{name,food,address,source,group:groupFor(name,address,day.area), day:index + 1});
  }
}
const hotels = new Map();
for (const [index,day] of days.entries()) {
  if (!day.hotel) continue;
  const data = hotels.get(day.hotel.name) || {...day.hotel, nights:[], first:index+1};
  data.nights.push(dateName(day.date));
  hotels.set(day.hotel.name,data);
}

function scene(i) {
  return dayScene(i,dayLabels[days[i].activity],cash(total(i+1)));
}
function renderDay() {
  const previousOffset = view.querySelector('.date-chips')?.scrollLeft ?? 0;
  const day = days[state.day];
  const dayIndex = state.day + 1;
  const chips = days.map((item,index) => '<a class="chip date-chip' + (index === state.day ? ' active' : '') +
    '" href="#day-' + (index+1) + '" ' + (index === state.day ? 'aria-current="page"' : '') +
    '><strong>' + esc(item.date) + '</strong><small class="' + (item.activity === 'hike' ? 'is-mountain' : '') +
    '">' + esc(item.activity === 'hike' ? mountainInfo[item.mountain].name.split(' · ')[0] : item.weekday) + '</small></a>').join('');
  const events = day.events.map(([time,title,detail],i) => '<li class="time-event"><time>' + esc(time) + '</time><div><strong>' +
    esc(title) + '</strong><p>' + esc(detail.replace(/^(?:二等座样本|太室山票参考) ¥[\d.]+。/,'') || '二等座，票价以开售为准。') +
    '</p>' + eventPrices(dayIndex,i) + '</div></li>').join('');
  const meals = day.meals.map(([time,label,name,food],index) => {
    const photo = photoFor(name);
    return '<div class="meal-wrap"><button class="meal-card" type="button" data-meal="' + index + '"><span class="meal-pic">' +
      (railMeal(name) ? '<span class="photo-missing rail-meal" aria-label="列车用餐">' + icon('train') + '</span>' : imageMarkup(photo, name + ' · ' + (photo?.label || '照片'))) +
      '</span><span class="meal-content"><span class="meal-meta">' +
      esc(label) + ' · ' + esc(time) + '</span><span class="meal-name">' + esc(name) + '</span><span class="meal-food">' + esc(food) + '</span></span></button>' + priceButton('d'+dayIndex+'-m'+index,'',true) + '</div>';
  }).join('');
  const timingNote = day.activity === 'rail' ? '<p class="notice">轨道交通使用现行班次作参考，出发前以 12306 与客运订单为准。</p>' : '';
  const info = day.mountain && mountainInfo[day.mountain];
  const call = day.activity === 'hike' && info ? '<div class="card mountain-call"><div><strong>' + esc(info.name) + '</strong><span class="call-meta">' +
    esc(info.time) + '</span></div><a class="button primary" href="#map-' + day.mountain + '">' + icon('map') + '打开路线</a></div>' : '';
  const imageName = day.activity === 'hike' ? day.mountain : day.activity === 'rest' ? 'xiyue' : state.day === 3 ? 'hanging' : '';
  const image = mountainPhotos[imageName];
  const picture = image ? '<figure class="card landmark">' + imageMarkup(image,image.description) + credit(image, imageName==='heng'?'北岳恒山':imageName==='hanging'?'悬空寺':image.description) + '</figure>' : '';
  const hotelCard = day.hotel ? renderHotel(day.hotel, '今晚住宿') :
    '<section class="card card-pad"><h3 class="card-title">' + icon('hotel') + '今晚住宿</h3><p class="hotel-name">回到桐乡</p></section>';
  const hikeLinks = [...hikingDays].map(([mountain,index]) => '<a href="#map-' + mountain + '">' + icon('mountain') +
    '<span><strong>' + esc(mountainInfo[mountain].name.split(' · ')[0]) + '</strong><small>' + dateName(days[index].date) + '</small></span></a>').join('');
  view.innerHTML = sectionHead('每日行程','左右滑动换天，点金额可改预算。','<a class="day-total" href="#budget">全程预计 <b>'+cash(total())+'</b></a>') +
    '<nav class="hike-shortcuts" aria-label="直达三座山的路线">' + hikeLinks + '</nav>' +
    '<nav class="chips date-chips" aria-label="选择行程日期" style="--at:'+state.day+'">' + chips + '</nav>' +
    '<div class="day-pane"><div class="day-head">' + scene(state.day) + '</div><p class="day-summary">' + esc(day.summary) + '</p>' +
    '<div class="day-grid"><div class="stack">' + call +
    '<section class="card card-pad"><h3 class="card-title">' + icon('clock') + '当天安排</h3><ol class="timeline">' + events + '</ol>' + timingNote + '</section>' +
    picture + hotelCard + '</div><section class="card card-pad food-section"><h3 class="card-title">' + icon('food') +
    '今天吃什么</h3><div class="food-stack">' + meals + '</div></section></div>' + dayFooter(dayIndex) +
    '<div class="day-paging"><div>' + (dayIndex > 1 ? '<a class="button light" href="#day-' + (dayIndex-1) + '">上一天</a>' : '') +
    '</div><div>' + (dayIndex < days.length ? '<a class="button light" href="#day-' + (dayIndex+1) + '">下一天</a>' : '<a class="button light" href="#day-1">回到出发日</a>') + '</div></div></div>';
  const selected = view.querySelector('.date-chip.active');
  const strip = selected.parentElement;
  strip.scrollLeft = previousOffset;
  const chipBox = selected.getBoundingClientRect(), stripBox = strip.getBoundingClientRect();
  if (chipBox.left < stripBox.left || chipBox.right > stripBox.right) {
    strip.scrollLeft += (chipBox.left + chipBox.right - stripBox.left - stripBox.right) / 2;
  }
}
function renderHotel(hotel,heading='') {
  const photo = photoFor(hotel.name);
  const nights=heading?[state.day]:days.flatMap((d,i)=>d.hotel?.name===hotel.name?[i]:[]);
  const nightly=nights.map(i=>priceButton('d'+(i+1)+'-h',days[i].date)).join('');
  return '<section class="card hotel-card">' +
    (photo?.file && !heading ? '<div class="hotel-photo">' + imageMarkup(photo,hotel.name) + credit(photo) + '</div>' : '') +
    '<div class="card-pad">' + (heading ? '<h3 class="card-title">' + icon('hotel') + heading + '</h3>' : '') +
    '<p class="hotel-name">' + esc(hotel.name) + '</p><p class="hotel-text">' + esc(hotel.address) + '</p><p class="hotel-text">' +
    '房价参考 '+esc(hotel.price) + '</p><div class="event-prices">' + nightly + '</div><div class="hotel-actions">' +
    external(navigation(hotel.name,hotel.address),'地图导航','button light') +
    external(hotel.source,'查看房型','button light') +
    (heading && photo?.file ? '<button class="button light" type="button" data-hotel="' + esc(hotel.name) + '">看照片</button>' : '') + '</div></div></section>';
}
function renderFood() {
  const filters = foodGroups.map(group => '<button type="button" class="chip' + (group === state.food ? ' active' : '') +
    '" data-filter="' + esc(group) + '" aria-pressed="' + (group === state.food) + '">' + esc(group) + '</button>').join('');
  const list = [...restaurants.values()].filter(restaurant => state.food === '全部' || restaurant.group === state.food);
  view.innerHTML = sectionHead('餐馆相册','点开照片看同一家店的门头、店内或实拍菜品，也可以直接打开地图。') +
    '<div class="chips" aria-label="按地区筛选">' + filters + '</div><div class="food-grid">' +
    list.map(restaurant => {
      const {name,food,group,day} = restaurant;
      const photo = photoFor(name);
      return '<button type="button" class="card food-card" data-restaurant="' + esc(key(name)) + '"><span class="album-pic">' +
        imageMarkup(photo,name + ' · ' + (photo?.label || '照片')) + '</span><span class="album-text"><span class="album-meta">' + esc(group) +
        ' · ' + dateName(days[day-1].date) + '</span><strong>' + esc(name) + '</strong><span>' + esc(food) + '</span>' +
        '<small>' + esc(photo?.label || '分店照片待确认') + '</small></span></button>';
    }).join('') + '</div>';
}
function renderStays() {
  const cards = trains.map(train => '<article class="card card-pad train-card"><div class="card-title">' + icon('train') +
    esc(train.date) + '<span class="train-price">' + cash(train.segments.reduce((sum,seg)=>sum+price('d'+train.day+'-'+seg.code),0)) + '</span></div><ol>' + train.segments.map(segment =>
    '<li><strong>' + esc(segment.code) + '</strong><span>' + esc(segment.start) + ' ' + esc(segment.from) +
    ' <i>至</i> ' + esc(segment.end) + ' ' + esc(segment.to) + '</span>' + priceButton('d'+train.day+'-'+segment.code,'',true) + '</li>').join('') + '</ol><p>' + esc(train.note) +
    '</p><div class="source-links">' + external(train.source,'车次来源') + ' <a href="#day-' + train.day + '">当天行程</a></div></article>').join('');
  view.innerHTML = sectionHead('住宿与车票','四个长途乘车日，四家酒店。全程按一人一间房安排。') +
    '<a class="budget-strip" href="#budget"><strong>'+cash(total())+'</strong><span>全程预计 · 铁路 '+cash(total(0,'rail'))+' · 住宿 '+cash(total(0,'stay'))+' · 查看明细</span></a>' +
    '<h3 class="subheading">高铁</h3><div class="room-grid">' + cards + '</div><h3 class="subheading">' + days.filter(day => day.hotel).length + ' 晚住宿</h3><div class="room-grid">' +
    [...hotels.values()].map(hotel => renderHotel(hotel)).join('') + '</div><h3 class="subheading">出发前核对</h3><div class="room-grid">' +
    bookingNotes.map(note => '<article class="card card-pad"><h4 class="booking-title">' + esc(note.title) + '</h4><p class="hotel-text">' +
    esc(note.body) + '</p><div class="source-links">' + external(note.source,'查阅来源') + '</div></article>').join('') +
    '</div><details class="data-notes"><summary>时刻和价格说明</summary><ul>' + notes.map(note => '<li>' + esc(note) + '</li>').join('') + '</ul></details>';
}

function mapData() {
  const map = mountainMaps[state.map];
  return state.mapView === 'ridge' && map.detailMap ? map.detailMap : map;
}
function mapSvg(map) {
  const duration=2350/map.legs.length;
  const paths = map.legs.map((leg,i) => {
    const coordinates = leg.coords.map(([x,y]) => x + ',' + y).join(' ');
    return '<polyline class="trail-halo path-' + esc(leg.kind) + '" points="' + coordinates + '"/><polyline class="trail path-' +
      esc(leg.kind) + '" points="' + coordinates + '"/>' +
      '<polyline class="trail-spark" pathLength="100" style="--start:'+Math.round(i*duration)+'ms;--time:'+Math.round(duration)+'ms" points="' + coordinates + '"/>';
  }).join('');
  const pins = map.points.map((point,index) => '<g role="button" tabindex="0" aria-label="' + esc(point.name) +
    '" class="map-pin" data-point="' + index + '" transform="translate(' + point.x + ' ' + point.y + ')">' +
    '<circle r="48" class="hit"/><circle r="28" class="marker"/><text text-anchor="middle" dy=".34em">' + (index + 1) + '</text></g>').join('');
  return '<svg id="satellite" viewBox="0 0 ' + map.width + ' ' + map.height + '" xmlns="http://www.w3.org/2000/svg" ' +
    'aria-label="真实卫星影像与标注路线" style="aspect-ratio:' + map.width + '/' + map.height + '">' +
    '<image width="' + map.width + '" height="' + map.height + '" href="' + src(map.image) + '"/>' + paths + pins + '</svg>';
}
function renderMap() {
  const info = mountainInfo[state.map], map = mapData(), photo = mountainPhotos[state.map];
  const hikeIndex = hikingDays.get(state.map);
  const hikeDate = days[hikeIndex];
  const tabs = Object.entries(mountainInfo).map(([id, mountain]) => '<a class="chip' + (state.map === id ? ' active' : '') +
    '" href="#map-' + id + '" ' + (state.map === id ? 'aria-current="page"' : '') + '>' +
    esc(mountain.name.split(' · ')[0]) + ' · ' + dateName(days[hikingDays.get(id)].date) + '</a>').join('');
  const steps = map.points.map((point,index) => '<button type="button" class="step" data-point="' + index +
    '" aria-pressed="false"><span class="step-no">' + (index+1) + '</span><span><strong>' + esc(point.name) +
    '</strong><small>' + esc(point.detail) + '</small></span></button>').join('');
  const legend = [...new Set(map.legs.map(leg => leg.kind))].map(kind => '<span class="legend-item"><i class="legend-line legend-' +
    esc(kind) + '"></i>' + esc(kinds[kind] || kind) + '</span>').join('');
  const switcher = mountainMaps[state.map].detailMap ? '<div class="map-switch" aria-label="地图范围"><button type="button" data-map-view="overview" aria-pressed="' +
    (state.mapView === 'overview') + '">全程</button><button type="button" data-map-view="ridge" aria-pressed="' +
    (state.mapView === 'ridge') + '">西峰与南峰</button></div>' : '';
  const mapSources = map.sources.map(item => external(item.url,item.label)).join('');
  view.innerHTML = sectionHead('三岳登山路线','点地图编号看下一步，或在步骤里选位置。影像可放大，现场按开放步道和路牌走。') +
    '<nav class="chips" aria-label="选择山岳">' + tabs + '</nav><div class="route-title card">' +
    '<div class="route-title-copy"><div class="day-meta">' + dateName(hikeDate.date) + ' ' + esc(hikeDate.weekday) + '<span></span>登山日</div><h3>' + esc(info.name) +
    '</h3><p>' + esc(info.subtitle) + '</p><div class="route-facts"><span>' + icon('mountain') + esc(info.pace) +
    '</span><span>' + icon('clock') + esc(info.time) + '</span></div><a href="#budget-' + (hikeIndex+1) + '" class="price-tag peak-cost">' +
    icon('wallet') + (state.map==='song'?'景区门票':'门票、索道和景交') + ' <b>' + cash(total(hikeIndex+1,'ticket')) + '</b></a></div><div class="route-portrait">' + imageMarkup(photo,photo.description) +
    credit(photo,state.map==='heng'?'北岳恒山':photo.description) + '</div></div><div class="route-layout"><section class="card map-card">' +
    '<div class="map-bar"><strong>' + icon('map') + '卫星路线</strong>' + switcher + '</div><div class="map-frame">' + mapSvg(map) +
    '<div class="map-tools" aria-label="地图缩放"><button type="button" data-zoom="in" aria-label="放大地图">+</button><button type="button" data-zoom="out" aria-label="缩小地图">−</button>' +
    '<button type="button" data-zoom="reset" aria-label="复位地图">' + icon('map') + '</button></div><div class="map-north" aria-label="北方朝上">N<span>↑</span></div></div>' +
    '<div class="map-legend">' + legend + '</div><div class="map-attribution">' + external(map.source,map.attribution) +
    ' · ' + external(map.licenseUrl,'底图许可') + ' · ' + external(map.geometryCreditUrl,map.geometryCredit) + '</div></section>' +
    '<section class="card card-pad route-details"><h3 class="card-title">' + icon('pin') + '按路标走</h3><p class="route-description">' +
    esc(info.description) + '</p><div class="steps">' + steps + '</div><p class="notice">' + esc(info.notice) + '</p>' +
    '<a class="button light map-return" href="#day-' + (hikeIndex+1) + '">查看这天的行程</a></section></div>' +
    '<details class="data-notes"><summary>地图、路线和景区来源</summary><div class="source-links">' + mapSources +
    external(info.official,'景区信息') + '</div></details>';
  applyMapBox();
  markPoint(state.point,false);
  if (window.IntersectionObserver && !reduceMotion.matches) {
    const frame = view.querySelector('.map-frame');
    const watch = traceObserver = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) {
        frame.classList.add('trace');
        watch.disconnect();
      } else if (!frame.isConnected) watch.disconnect();
    }, {threshold:.25});
    watch.observe(frame);
  }
}
function markPoint(index,zoomTo) {
  const map = mapData();
  if (!map.points[index]) return;
  state.point = index;
  view.querySelectorAll('[data-point]').forEach(element => {
    const selected = Number(element.dataset.point) === index;
    element.classList.toggle('selected',selected);
    element.setAttribute('aria-pressed',String(selected));
  });
  if (zoomTo) {
    state.zoom = Math.max(state.zoom,1.65);
    state.x = map.points[index].x - map.width / state.zoom / 2;
    state.y = map.points[index].y - map.height / state.zoom / 2;
    applyMapBox();
  }
}
function applyMapBox() {
  const svg = $('#satellite');
  if (!svg) return;
  const map = mapData(), w = map.width / state.zoom, h = map.height / state.zoom;
  state.x = Math.max(0,Math.min(map.width-w,state.x));
  state.y = Math.max(0,Math.min(map.height-h,state.y));
  svg.setAttribute('viewBox',[state.x,state.y,w,h].join(' '));
  svg.classList.toggle('pannable',state.zoom > 1);
  const minus = view.querySelector('[data-zoom="out"]'), plus = view.querySelector('[data-zoom="in"]');
  minus.disabled = state.zoom <= 1;
  plus.disabled = state.zoom >= 4.2;
}
function changeZoom(control) {
  const map = mapData(), old = state.zoom;
  state.zoom = control === 'reset' ? 1 : Math.min(4.2,Math.max(1, old * (control === 'in' ? 1.4 : 1/1.4)));
  state.x += (map.width / old - map.width / state.zoom) / 2;
  state.y += (map.height / old - map.height / state.zoom) / 2;
  applyMapBox();
}
function resetMap() {
  Object.assign(state,{mapView:'overview',point:0,zoom:1,x:0,y:0});
}
function readHash() {
  const hash = location.hash.slice(1);
  const date = /^day-(\d+)$/.exec(hash);
  const map = /^map-(song|heng|hua)$/.exec(hash);
  if (date) {
    state.day = Math.max(0,Math.min(days.length - 1,Number(date[1])-1));
    state.section = 'day';
  } else if (map) {
    if (state.map !== map[1]) resetMap();
    state.map = map[1];
    state.section = 'map';
  } else if (/^budget(-[1-9])?$/.test(hash)) {
    budgetDay = Number(hash.split('-')[1]||0);
    state.section = 'budget';
  } else if (hash === 'food' || hash === 'stays') state.section = hash;
  else state.section = 'day';
}
function paint() {
  traceObserver?.disconnect();
  if (state.section === 'map') renderMap();
  else if (state.section === 'food') renderFood();
  else if (state.section === 'stays') renderStays();
  else if (state.section === 'budget') renderBudget(view,budgetDay);
  else renderDay();
  document.querySelectorAll('[data-section]').forEach(link => {
    const section = link.dataset.section;
    if (section === 'day') link.href = '#day-' + (state.day + 1);
    if (section === 'map') link.href = '#map-' + state.map;
    if (section === state.section) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  paintIcons(view);
  moveNav();
  updateSummary();
}
function go(hash,{initial=false,swipe=false,progress=0,filter=false}={}) {
  const oldScene=view.querySelector('.day-head');
  const oldDay = state.day;
  const oldSection = state.section;
  const dayIsAtTop = swipe && oldScene?.getBoundingClientRect().top >= 60;
  if (location.hash !== hash && !initial) history.pushState(null,'',hash || location.pathname + location.search);
  readHash();
  if (state.section !== 'budget' || oldSection !== 'budget' || hash==='#budget') clearCategory();
  paint();
  if (!initial && !reduceMotion.matches) {
    if (oldSection === 'day' && state.section === 'day' && oldDay !== state.day) {
      transitionDay(view,oldScene,oldDay,state.day,progress);
      view.querySelector('.day-pane').classList.add(state.day > oldDay ? 'day-enter-next' : 'day-enter-previous');
    } else if (oldSection !== state.section) {
      view.firstElementChild.classList.add('section-enter');
    }
  }
  if (/^#(day-|map-|food|stays|budget)/.test(location.hash)) {
    if(filter) {
      const sub=view.querySelector('.ledger-sub');
      if(sub.getBoundingClientRect().top>window.innerHeight*.75 || sub.getBoundingClientRect().top<70) sub.scrollIntoView({block:'start',behavior:reduceMotion.matches?'instant':'smooth'});
      return;
    }
    if (dayIsAtTop) return;
    const target = swipe ? view.querySelector('.day-head') : workspace;
    target.scrollIntoView({behavior:initial || reduceMotion.matches ? 'instant' : 'smooth',block:'start'});
  } else if (!hash) window.scrollTo({top:0,behavior:'smooth'});
}
function openSheet(content,invoker) {
  sheetInvoker = invoker;
  sheetContent.innerHTML = content;
  sheet.scrollTop=0;
  paintIcons(sheetContent);
  if (!sheet.open) sheet.showModal();
  sheet.querySelector('[data-close]').focus();
}
function showPlace(record,invoker,meta = '') {
  const {name,food,address,source} = record, photo = photoFor(name);
  const charges=days.flatMap((day,i)=>day.meals.flatMap((row,m)=>row[2]===name && !lodgingNames.has(name)
    ? [priceButton('d'+(i+1)+'-m'+m,day.date+' '+row[1])] : []));
  const caveat = photo?.label?.includes('历史') ? '<p class="notice">这张照片记录的是历史门店，建议出发前核对目前营业和地址。</p>' : '';
  const photoSection = photo?.file ? '<div class="dialog-photo">' + imageMarkup(photo,name + ' · ' + photo.label,'fetchpriority="high"') +
    credit(photo) + '</div>' : '';
  openSheet(photoSection + '<div class="dialog-body">' + (meta ? '<p class="meal-meta">' + esc(meta) + '</p>' : '') +
    '<h2 id="sheet-title">' + esc(name) + '</h2>' + (food ? '<p>' + esc(food) + '</p>' : '') + '<p>' + esc(address) + '</p>' + caveat + (charges.length?'<div class="event-prices">'+charges.join('')+'</div>':'') +
    (railMeal(name) ? '' : (photo?.file ? '' : '<p>该门店的实拍照片有待确认。</p>') + external(navigation(name,address),'打开地图','button light')) +
    '<div class="source-links">' + external(source,'地点与餐饮资料') + '</div></div>',invoker);
}
function showQr(invoker) {
  const url = new URL('.', window.location.href);
  const text = esc(url.href);
  const image = createShareQr(url.href);
  openSheet(
    '<div class="qr-modal"><h2 id="sheet-title">用手机打开三岳行</h2>' +
    '<p>用手机相机扫码，或长按图片保存后用微信识别。</p>' +
    '<img alt="三岳行手机攻略二维码" src="' + image + '">' +
    '<a class="button light" href="' + image + '" download="三岳行-扫码攻略.png">保存二维码</a>' +
    '<p class="share-address"><a href="' + text + '">' + text + '</a></p></div>',
    invoker
  );
}

document.addEventListener('click',event => {
  const q = event.target.closest('[data-qr]');
  if (q) { showQr(q); return; }
  const close = event.target.closest('[data-close]');
  if (close || event.target === sheet) { sheet.close(); return; }
  const meal = event.target.closest('[data-meal]');
  if (meal) {
    const [time,label,name,food,address,source] = days[state.day].meals[Number(meal.dataset.meal)];
    showPlace({name,food,address,source},meal,label + ' · ' + time);
    return;
  }
  const place = event.target.closest('[data-restaurant]');
  if (place) { showPlace(restaurants.get(place.dataset.restaurant),place); return; }
  const hotel = event.target.closest('[data-hotel]');
  if (hotel) { showPlace(hotels.get(hotel.dataset.hotel),hotel,'住宿'); return; }
  const filter = event.target.closest('[data-filter]');
  if (filter) {
    state.food = filter.dataset.filter;
    paint();
    [...view.querySelectorAll('[data-filter]')].find(element => element.dataset.filter === state.food)?.focus({preventScroll:true});
    return;
  }
  const pin = event.target.closest('[data-point]');
  if (pin && state.section === 'map') { markPoint(Number(pin.dataset.point),true); return; }
  const mapView = event.target.closest('[data-map-view]');
  if (mapView) {
    resetMap();
    state.mapView = mapView.dataset.mapView;
    paint();
    view.querySelector('[data-map-view="' + state.mapView + '"]')?.focus({preventScroll:true});
    return;
  }
  const zoom = event.target.closest('[data-zoom]');
  if (zoom) { changeZoom(zoom.dataset.zoom); return; }
  const anchor = event.target.closest('a[href^="#"]');
  if (!anchor || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const href = anchor.getAttribute('href');
  if (href === '#workspace' || href === '#credits') return;
  if (!/^#(?:day-\d+|map-(?:song|heng|hua)|food|stays|budget(?:-[1-9])?)?$/.test(href)) return;
  event.preventDefault();
  const currentDay = state.day;
  const dateClick = Boolean(anchor.closest('.date-chips'));
  const barClick = Boolean(anchor.closest('.day-bars'));
  go(href === '#' ? '' : href,{swipe:dateClick,filter:barClick});
  if (anchor.closest('.date-chips') || anchor.closest('.day-paging')) {
    const active = view.querySelector('.date-chip.active');
    if (active && (!desktop.matches || currentDay !== state.day)) active.focus({preventScroll:true});
  }
});
sheet.addEventListener('close',() => sheetInvoker?.focus());
document.addEventListener('keydown',event => {
  const pin = event.target.closest('g[data-point]');
  if (!pin || !['Enter',' '].includes(event.key)) return;
  event.preventDefault();
  markPoint(Number(pin.dataset.point),true);
});
view.addEventListener('pointerdown',event => {
  const svg = event.target.closest('#satellite.pannable');
  if (!svg || event.target.closest('.map-pin')) return;
  const bounds = svg.getBoundingClientRect();
  const map = mapData();
  drag = {id:event.pointerId, startX:event.clientX, startY:event.clientY, x:state.x, y:state.y,
    xScale:map.width/state.zoom / bounds.width,yScale:map.height/state.zoom / bounds.height};
  svg.setPointerCapture(event.pointerId);
});
view.addEventListener('pointermove',event => {
  if (!drag || drag.id !== event.pointerId) return;
  state.x = drag.x - (event.clientX - drag.startX) * drag.xScale;
  state.y = drag.y - (event.clientY - drag.startY) * drag.yScale;
  applyMapBox();
});
for (const eventName of ['pointerup','pointercancel','lostpointercapture']) {
  view.addEventListener(eventName,event => {
    if (drag?.id === event.pointerId) drag = null;
  });
}
window.addEventListener('popstate',() => go(location.hash,{initial:true}));
window.addEventListener('hashchange',() => {
  if (/^#(day-|map-|food|stays|budget)/.test(location.hash)) go(location.hash,{initial:true});
});
mountCover();
mountDays(view,()=>state.day,scene,go);
initBudget({esc,icon,openSheet,refresh:paint});
paintIcons();
go(location.hash,{initial:true});
