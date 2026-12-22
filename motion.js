import {mountainPhotos as photos} from './mountain-photos.js';
import {days} from './itinerary.js?v=2';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const peaks = [['song','嵩山','05.18'],['heng','恒山','05.21'],['hero','华山','05.24']];
const captions = {song:'嵩山',heng:'恒山',hero:'华山',hua:'华山',academy:'嵩阳书院',xiyue:'西岳庙',hanging:'悬空寺'};
const backdrops = ['academy','song','heng','hanging','heng','hero','xiyue','hua','hero'];
const tones = {hero:'#005959',song:'#334c87',heng:'#235445',academy:'#325341',hanging:'#874525',xiyue:'#942d30',hua:'#2d4c72'};
const clamped = n => Math.max(0,Math.min(n,1));
const frame = fn => typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : fn();
const slides = new WeakMap();
const activeScene = host => host.querySelector('.scene:not([inert])')||host.firstElementChild;

// Two photos overlap. A feathered mask sweeps across them at the pointer's speed.
function mix(host, from, to, amount, direction) {
  if (!host || !from || !to) return;
  const t = clamped(amount);
  host.style.setProperty('--mix', (direction>0?1-t:t)*100+'%');
  host.style.setProperty('--beam', Math.sin(Math.PI*t));
  from.style.setProperty('--shift', -direction*t*5+'%');
  to.style.setProperty('--shift', direction*(1-t)*5+'%');
  from.style.setProperty('--alpha',clamped(1-t*1.8));
  to.style.setProperty('--alpha',clamped(t*1.8-.8));
  const stop = t*176-38;
  const soft = 'linear-gradient(to '+(direction>0?'left':'right')+',black '+(stop-38)+'%,transparent '+(stop+38)+'%)';
  to.style.setProperty('--reveal',soft);
  to.style.setProperty('--layer', t===0?0:Math.min(1,t*3.5));
  from.style.setProperty('--layer', 1);
  from.style.removeProperty('--reveal');
}
function finish(host, start, end, onFrame, done) {
  const id = {};
  slides.set(host,id);
  if (reduce.matches || !window.requestAnimationFrame || start === end) {
    onFrame(end); done(); return;
  }
  const began = performance.now();
  const easing = tick => {
    if (slides.get(host) !== id || !host.isConnected) return;
    const t = clamped((tick-began)/(210+360*Math.abs(end-start)));
    onFrame(start+(end-start)*(1-(1-t)**3.6));
    if (t<1) frame(easing); else done();
  };
  frame(easing);
}

export function dayScene(index, label, cash) {
  const day = days[index], key = backdrops[index], photo = photos[key];
  return `<div class="scene" style="--tone:${tones[key]}">
    <div class="scene-image" style="background-image:url(media/${photo.file})"></div>
    <div class="scene-ink">
      <div class="scene-top"><div class="day-meta">5月${day.date.slice(3)}日 ${day.weekday}<span></span>${day.area}<span></span>${label}</div>
      <a class="scene-credit" href="${photo.source}" rel="noopener noreferrer" target="_blank" aria-label="查看${captions[key]}照片来源">${captions[key]}实拍</a></div>
      <h3>${day.title}</h3>
      <div class="scene-base"><a class="scene-price" href="#budget-${index+1}">当天预计 <b>${cash}</b><span data-icon="edit"></span></a>
        <span class="swipe-label">左右滑动换天</span></div>
    </div>
  </div>`;
}
function heroScene(i) {
  const id=peaks[i][0];
  const bg=document.createElement('div');
  bg.className='scene';
  bg.style.setProperty('--tone',tones[id]);
  bg.innerHTML='<div class="scene-image" style="background-image:url(media/'+photos[id].file+')"></div>';
  return bg;
}
function prepare(host, next) {
  slides.delete(host);
  const prior=activeScene(host);
  host.querySelectorAll('.scene').forEach(el=>{if(el!==prior) el.remove()});
  prior.removeAttribute('aria-hidden');
  prior.removeAttribute('inert');
  next.setAttribute('aria-hidden','true');
  next.setAttribute('inert','');
  host.append(next);
  return prior;
}
function clean(host,remains) {
  host.replaceChildren(remains);
  remains.removeAttribute('aria-hidden');
  remains.removeAttribute('inert');
  for(const prop of ['--shift','--alpha','--layer','--reveal']) remains.style.removeProperty(prop);
  host.style.removeProperty('--mix');
  host.style.removeProperty('--beam');
}

// Share gesture intent between the cover and the daily view, leaving vertical scrolling native.
function pan(surface, getContext) {
  let g;
  surface.addEventListener('pointerdown', e=>{
    if (!e.isPrimary || e.button>0 || e.target.closest('a,button,input,select,summary,[data-point]')) return;
    if (e.pointerType==='touch' && (e.clientX<20 || e.clientX>window.innerWidth-20)) return;
    const context = getContext(e);
    if (!context) return;
    g={...context,id:e.pointerId,x:e.clientX,y:e.clientY,started:performance.now(),axis:'',t:0};
  });
  surface.addEventListener('pointermove',e=>{
    if (!g || g.id!==e.pointerId) return;
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if (!g.axis && Math.max(Math.abs(dx),Math.abs(dy))>7) {
      if (Math.abs(dx)<=Math.abs(dy)*1.15) {g=null;return}
      g.axis='x';
      surface.setPointerCapture?.(g.id);
    }
    if(!g.axis) return;
    const dir=dx<0?1:-1;
    if(g.dir!==dir) { g.dir=dir; g.step=g.create(dir); }
    if(!g.step) return;
    g.t=clamped(Math.abs(dx)/Math.min(620,Math.max(180,(g.host.clientWidth||window.innerWidth)*.77)));
    if(!reduce.matches) g.step.paint(g.t);
  });
  function release(e) {
    // Touch browsers can first capture the child that was hit, then transfer capture to us.
    if (e.type==='lostpointercapture' && e.target!==surface) return;
    if (!g || g.id!==e.pointerId) return;
    const {x,y,dir,started,t,step}=g;
    g=null;
    if(!step) return;
    const dx=e.clientX-x;
    const fast = Math.abs(dx)/Math.max(1,performance.now()-started)>.48;
    const commit=e.type==='pointerup' && Math.sign(dx)===-dir &&
      Math.abs(dx)>Math.abs(e.clientY-y)*1.15 && (t>.3 || (fast && Math.abs(dx)>34) || Math.abs(dx)>84);
    step.end(commit,t);
  }
  for(const ev of ['pointerup','pointercancel','lostpointercapture']) surface.addEventListener(ev,release);
}

export function mountCover() {
  const hero=document.querySelector('.hero'),host=document.querySelector('#hero-image');
  const selector=document.querySelector('#vistas'),credit=document.querySelector('#hero-credit');
  let index=2;
  host.append(heroScene(index));
  selector.innerHTML='<i class="lens"></i>'+peaks.map(([key,name,date],i)=>
    `<button type="button" data-peak="${i}"><span style="background-image:url(media/${photos[key].file})"></span><span>${name}<small>${date}</small></span></button>`).join('');
  function update() {
    const [key,name]=peaks[index], photo=photos[key];
    selector.style.setProperty('--pos',index);
    selector.querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',i===index));
    credit.href=photo.source;
    credit.textContent=name+'实拍 · '+photo.credit+' · '+photo.license;
  }
  function create(dir,chosen=(index+dir+3)%3) {
    const next=heroScene(chosen), prior=prepare(host,next);
    const paint=t=>{
      mix(host,prior,next,t,dir);
      selector.style.setProperty('--pos',index+(chosen-index)*t);
    };
    paint(0);
    return {paint,end:(commit,t)=>finish(host,t,commit?1:0,paint,()=>{
      if(commit) index=chosen;
      clean(host,commit?next:prior);
      update();
    })};
  }
  update();
  selector.addEventListener('click',e=>{
    const btn=e.target.closest('[data-peak]');
    if(!btn) return;
    const choice=Number(btn.dataset.peak);
    create(choice>index?1:-1,choice).end(true,0);
  });
  pan(hero,()=>({host,create}));
  let waiting=false;
  function parallax() {
    waiting=false;
    const t=reduce.matches ? 0 : clamped((window.scrollY||0)/(hero.offsetHeight||500));
    hero.style.setProperty('--fall',t);
    document.querySelector('.topbar').style.setProperty('--depth',t);
  }
  window.addEventListener('scroll',()=>{if(!waiting){waiting=true;frame(parallax)}},{passive:true});
  parallax();
}
export function mountDays(view,current,scene,go) {
  pan(view,e=>{
    const pane=e.target.closest('.day-pane');
    if(!pane || (e.pointerType==='mouse'&&!e.target.closest('.day-head'))) return;
    const host=pane.querySelector('.day-head');
    const from=current();
    return {host,create:dir=>{
      const choice=from+dir;
      const grid=pane.querySelector('.day-grid');
      const strip=view.querySelector('.date-chips');
      if(choice<0 || choice>=days.length) {
        slides.delete(host);clean(host,activeScene(host));
        grid.style.removeProperty('opacity');
        strip.style.setProperty('--at',from);
        return null;
      }
      const box=document.createElement('div');
      box.innerHTML=scene(choice);
      box.querySelector('[data-icon]')?.replaceChildren(...[...host.querySelector('[data-icon]')?.childNodes||[]].map(n=>n.cloneNode(true)));
      const next=box.firstElementChild;
      const prior=prepare(host,next);
      const paint=t=>{
        mix(host,prior,next,t,dir);
        strip.style.setProperty('--at',from+dir*t);
        grid.style.opacity=1-t*.68;
      };
      paint(0);
      return {paint,end:(commit,t)=>{
        if(commit) go('#day-'+(choice+1),{swipe:true,progress:t});
        else finish(host,t,0,paint,()=>clean(host,prior));
      }};
    }};
  });
}
export function transitionDay(view,old,from,to,start=0) {
  const host=view.querySelector('.day-head');
  if(!old || !host || reduce.matches) return;
  const next=host.firstElementChild, prior=activeScene(old);
  if(!prior) return;
  host.prepend(prior);
  prior.setAttribute('aria-hidden','true');prior.setAttribute('inert','');
  const strip=view.querySelector('.date-chips');
  const paint=t=>{
    mix(host,prior,next,t,to>from?1:-1);
    strip.style.setProperty('--at',from+(to-from)*t);
  };
  paint(start);
  finish(host,start,1,paint,()=>clean(host,next));
}
export function moveNav() {
  const nav=document.querySelector('.mobile-nav');
  const index=[...nav.querySelectorAll('a')].findIndex(a=>a.hasAttribute('aria-current'));
  nav.style.setProperty('--tab',Math.max(0,index));
}
