import {costs} from './cost-data.js?v=3';
import {days} from './itinerary.js?v=2';

const categories={
  rail:['铁路','#80ceff'],stay:['住宿','#73ebbc'],ticket:['门票与景交','#ffbe78'],
  meal:['餐饮','#f89599'],local:['其他交通','#bcb2ff'],extra:['补给与备用','#e4e88d']
};
const types=Object.keys(categories);
const optionNames=[...new Set(costs.filter(r=>r.optional).map(r=>r.optional))];
const KEY='sanyue:2027-05:costs:v1';
const toCents=n=>Math.round(n*100);
const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=99999999;
const priceText=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
export const cash=cents=>'¥'+priceText.format(cents/100);
const initial=()=>({changes:{},enabled:[],custom:[],limit:0});
let wallet=initial(),persistent=true;
try {
  const saved=JSON.parse(localStorage.getItem(KEY)||'null');
  if(saved){
    for(const r of costs) if(valid(saved.changes?.[r.id])) wallet.changes[r.id]=saved.changes[r.id];
    if(Array.isArray(saved.enabled)) wallet.enabled=optionNames.filter(name=>saved.enabled.includes(name));
    if(valid(saved.limit)) wallet.limit=saved.limit;
    if(Array.isArray(saved.custom)) for(const r of saved.custom){
      if(!r || !/^user-\d+$/.test(r.id) || typeof r.name!=='string' || !r.name.trim() || !valid(r.cents)
          || !Number.isInteger(r.day) || !days[r.day-1] || !types.includes(r.cat) || wallet.custom.some(x=>x.id===r.id)) continue;
      wallet.custom.push({id:r.id,day:r.day,cat:r.cat,name:r.name.slice(0,36),cents:r.cents});
    }
  }
} catch {persistent=false}
function save() {
  try {localStorage.setItem(KEY,JSON.stringify(wallet)); persistent=true}
  catch {persistent=false}
}
export const allCosts=()=>[...costs,...wallet.custom];
const find=id=>costs.find(r=>r.id===id)||wallet.custom.find(r=>r.id===id);
export const enabled=r=>!r.optional || wallet.enabled.includes(r.optional);
const value=r=>r.cents??wallet.changes[r.id]??toCents(r.amount);
export const price=id=>value(find(id));
const sum=items=>items.reduce((n,r)=>n+value(r),0);
export const total=(day=0,cat='')=>sum(allCosts().filter(r=>(!day||r.day===day)&&(!cat||cat===r.cat)&&enabled(r)));
const original=costs.reduce((n,r)=>n+(r.optional?0:toCents(r.amount)),0);
const optionSum=name=>sum(costs.filter(r=>r.optional===name));
const dayName=n=>days[n-1].date+' · '+days[n-1].area;
const hasModifications=()=>Boolean(wallet.custom.length || Object.keys(wallet.changes).length || wallet.enabled.length);
const note=()=>persistent?'修改只保存在当前浏览器，其他访客看不到。':'浏览器存储不可用，本次修改将在刷新后丢失。';
const dates=days.map((_,i)=>i+1);
const pencil='<span data-icon="edit"></span>';
let esc,icon,openSheet,refresh;
let selectedType='',lastTotal,flashId,timer;
const sheet=document.querySelector('#sheet');
const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
function toast(message){
  const el=document.querySelector('#toast');
  el.textContent=persistent?message:note();
  el.hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>el.hidden=true,persistent?2700:5200);
}
export function priceButton(id, label='',compact=false) {
  const r=find(id);
  if(!r) return '';
  return `<button type="button" class="price-tag${compact?' short':''}${!enabled(r)?' excluded':''}" data-edit="${id}" aria-label="编辑${esc(r.name)}预估费用 ${cash(value(r))}">${label?'<span>'+esc(label)+'</span>':''}<b>${cash(value(r))}</b>${pencil}</button>`;
}
export function eventPrices(day,index) {
  const rows=costs.filter(r=>r.day===day&&r.event===index);
  if(!rows.length) return '';
  const group=rows[0].optional;
  return '<div class="event-prices">'+(group&&!wallet.enabled.includes(group)?'<span class="excluded-text">可选 · 暂未计入</span>':'')+
    rows.map(r=>priceButton(r.id,rows.length===1?'':r.name)).join('')+'</div>';
}
export function dayFooter(day) {
  const more=allCosts().filter(r=>r.day===day && (r.cents!=null || (r.event==null && !['stay','meal','rail'].includes(r.cat))));
  return `<section class="card day-costs">
    ${more.length?'<div class="event-prices">'+more.map(r=>priceButton(r.id,r.name)).join('')+'</div>':''}
    <div><a href="#budget-${day}">当天小计 <b>${cash(total(day))}</b> ${pencil}</a><a href="#budget">全程预计 <b>${cash(total())}</b></a></div>
  </section>`;
}
export function updateSummary(){
  document.querySelectorAll('[data-total]').forEach(el=>el.textContent=cash(total()));
}
function ring(){
  const whole=total();
  let position=0;
  const segments=types.map(cat=>{
    const fraction=whole?total(0,cat)/whole:0;
    if(!fraction)return '';
    const size=Math.max(.16,fraction*360-3.2);
    const circle=`<circle cx="80" cy="80" r="64" pathLength="360" stroke="${categories[cat][1]}" stroke-dasharray="${size} ${360-size}" stroke-dashoffset="${-position}" opacity="${!selectedType||selectedType===cat?1:.32}"/>`;
    position+=fraction*360;
    return circle;
  }).join('');
  return `<div class="ring" aria-hidden="true"><svg viewBox="0 0 160 160" fill="none" stroke-width="14"><circle cx="80" cy="80" r="64" stroke="#fff2"/>${segments}</svg>
    <span><b>${allCosts().filter(enabled).length}</b>笔开销</span></div>`;
}
function limitText(amount,limit) {
  return limit ? (limit>=amount?'还余 '+cash(limit-amount):'超出 '+cash(amount-limit)) : '设预算上限';
}
function overview(){
  const gross=total(),diff=gross-original,limit=wallet.limit;
  const choices=types.map(cat=>`<button type="button" class="ledger-type" aria-pressed="${selectedType===cat}" data-category="${cat}">
    <span><i style="--key:${categories[cat][1]}"></i>${categories[cat][0]}</span><strong>${cash(total(0,cat))}</strong></button>`).join('');
  return `<section class="balance" aria-label="全程花费概况">
    <div class="balance-main"><div class="balance-copy">
      <span class="balance-kicker">全程预计 · 1 人 / 9 天</span>
      <h3 class="balance-number" data-gross>${cash(gross)}</h3>
      <p>${diff===0?'日均 '+cash(Math.round(gross/9)):'比原估算'+(diff>0?'多 ':'少 ')+cash(Math.abs(diff))}</p>
      <button type="button" data-limit class="limit-tag ${limit&&gross>limit?'over':''}">${limit?'上限 '+cash(limit)+' · ':''}${limitText(gross,limit)} ${pencil}</button>
    </div>${ring()}</div>
    <div class="breakdown" role="group" aria-label="全程分类金额，点选筛选明细">${choices}</div>
  </section>`;
}
function optionalGroups(day) {
  const groups=optionNames.filter(name=>costs.some(r=>r.optional===name&&(!day||r.day===day)));
  return groups.map(name=>{
    const on=wallet.enabled.includes(name);
    return `<button type="button" role="switch" aria-checked="${on}" data-option="${esc(name)}" class="option-switch">
      <span>${esc(name)} <b>${cash(optionSum(name))}</b><small>${on?'已计入':'未计入'}</small></span><i></i></button>`;
  }).join('');
}
function ledgerDay(day,rows) {
  const filtered=rows.filter(r=>r.day===day);
  if(!filtered.length)return '';
  const ledger=filtered.map(r=>{
    const changed=wallet.changes[r.id]!=null;
    const meta=[r.cents!=null?'手动添加':r.note,changed?'原估 '+cash(toCents(r.amount)):'',!enabled(r)?'未计入':''].filter(Boolean).join(' · ');
    return `<button type="button" class="ledger-line ${enabled(r)?'':'excluded'} ${r.id===flashId?'just-changed':''}" data-edit="${r.id}">
       <i style="--key:${categories[r.cat][1]}"></i><span>${esc(r.name)}${meta?'<small>'+esc(meta)+'</small>':''}</span>
       <strong>${cash(value(r))}${pencil}</strong></button>`;
  }).join('');
  return `<section class="ledger-day card" data-ledger-day="${day}">
    <div class="ledger-heading"><h4>${dayName(day)}</h4><b>${cash(sum(filtered.filter(enabled)))}</b></div>
    ${ledger}<div class="ledger-actions"><a href="#day-${day}">查看当天行程</a><button type="button" data-add="${day}">＋ 加一笔</button></div>
  </section>`;
}
export function renderBudget(view,day) {
  const current=allCosts().filter(r=>(!day||r.day===day)&&(!selectedType||r.cat===selectedType));
  const max=Math.max(1,...dates.map(n=>total(n)));
  const bar=dates.map(n=>`<a href="#budget-${n}" ${n===day?'aria-current="page"':''} aria-label="${dayName(n)} ${cash(total(n))}">
    <i style="--size:${total(n)*100/max}%;--delay:${n*30}ms"></i>${days[n-1].date.slice(-2)}</a>`).join('');
  const groups=optionalGroups(day);
  view.innerHTML=`<div class="section-head ledger-head"><div><h2>旅行预算</h2><p>点金额改价，点分类查看明细。</p></div>
    <button type="button" data-add="${day||1}" class="button light">＋ 加一笔</button></div>
    ${overview()}
    <p class="save-status">${icon('lock')}${note()}</p>
    <div class="ledger-layout">
      <div class="ledger-tools">
        <section class="day-bars card"><div><h3>每日花费</h3><a href="#budget" ${!day?'aria-current="page"':''}>全部日期</a></div>
         <nav aria-label="切换五月日期">${bar}</nav></section>
        ${groups?'<section class="card optional-groups"><h3>可选行程</h3>'+groups+'</section>':''}
        <div class="ledger-info"><button data-export type="button">导出明细</button><button type="button" data-reset ${hasModifications()||wallet.limit?'':'disabled'}>恢复原估算</button></div>
      </div>
      <div class="ledger-list">
        <div class="ledger-sub"><div><h3>${day?'5 月 '+days[day-1].date.slice(-2)+' 日':'全程'}${selectedType?' · '+categories[selectedType][0]:'明细'}</h3>
        <span>${current.filter(enabled).length} 笔计入 · ${cash(sum(current.filter(enabled)))}</span></div>
        ${selectedType?'<button type="button" data-category="">清除分类 ×</button>':''}</div>
        ${dates.map(d=>ledgerDay(d,current)).join('')||'<p class="notice">这一天没有该分类的开销。</p>'}
      </div>
    </div>
    <details class="data-notes"><summary>原始估价与计算说明</summary><ul>
      <li>原始合计 ${cash(original)}，按一人住单间、成人全票、铁路二等座计算。5 月的实际车票、房价和消费以订单为准。</li>
      <li>餐费按一人份预留，含早房可把对应早餐改成 0 元。短途车费按单人乘车预估，步行段不收费。</li>
      <li>景区交通包括索道和景交。往返套票可按两程分摊，购买联票时请把已含的项目改成 0 元。可选活动按组计入。</li>
      <li>首日含全程备用金，只算一次。若已把临时开销记入明细，可相应调低这笔金额。</li>
      <li>铁路参考 12306 样本，住宿参考各酒店房型。<a href="#stays">查看住行资料</a> · <a href="https://www.byhs.net.cn/Travel_Guide/1.html" target="_blank" rel="noopener noreferrer">恒山票务</a> · <a href="https://www.byhs.net.cn/Travel_Guide/12.html" target="_blank" rel="noopener noreferrer">恒山景交</a> · <a href="http://www.chinahuashan.com/" target="_blank" rel="noopener noreferrer">华山景区</a></li>
    </ul></details>`;
  const el=view.querySelector('[data-gross]');
  el.classList.toggle('long-sum',total()>999999);
  if(lastTotal!==total() && window.requestAnimationFrame && !motion.matches) {
    const start=lastTotal??0,finish=total(),then=performance.now();
    function update(now) {
      if(!el.isConnected)return;
      const t=Math.min(1,Math.max(0,(now-then)/640));
      el.textContent=cash(Math.round(start+(finish-start)*(1-(1-t)**4)));
      if(t<1)requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  }
  lastTotal=total();
  flashId='';
}
export function clearCategory(){selectedType=''}


function commit(message,focus){
  save();
  const y=window.scrollY||0;
  if(sheet.open) sheet.close();
  refresh();
  if(focus) document.querySelector(focus)?.focus({preventScroll:true});
  window.scrollTo({top:y,behavior:'instant'});
  toast(message);
}
function parseAmount(input) {
  let text=input.value.trim().replace(/，|。|,/g,'.').replace(/[０-９]/g,ch=>String.fromCharCode(ch.charCodeAt(0)-65248));
  if(!/^(?:\d{1,6}(?:\.\d{0,2})?|\.\d{1,2})$/.test(text))return null;
  const amount=toCents(Number(text));
  return valid(amount)?amount:null;
}
function editor(button,item,mode) {
  const isNew=mode==='add',limit=mode==='limit',custom=isNew||item?.cents!=null;
  const before=item?value(item):limit?wallet.limit:0;
  const day=item?.day||Number(button.dataset.add)||1;
  const opt=item?.optional,discount=item&&enabled(item)?before:0;
  const groupSum=opt&&!enabled(item)?optionSum(opt)-before:0;
  const heading=limit?'全程预算上限':isNew?'加一笔':item.name;
  const dateOptions=dates.map(n=>`<option value="${n}" ${day===n?'selected':''}>${dayName(n)}</option>`).join('');
  const catOptions=types.map(cat=>`<option value="${cat}" ${(item?.cat||'extra')===cat?'selected':''}>${categories[cat][0]}</option>`).join('');
  openSheet(`<form class="editor" novalidate>
    <span class="edit-meta">${limit?'预算提醒':custom?'个人明细':dayName(day)+' / '+categories[item.cat][0]}</span>
    <h2 id="sheet-title">${esc(heading)}</h2>
    ${custom?`<label>项目<input class="custom-input" name="name" required maxlength="36" placeholder="例如 登山杖" value="${esc(item?.name||'')}"></label>
    <div class="selects"><label>日期<select name="day">${dateOptions}</select></label><label>分类<select name="category">${catOptions}</select></label></div>`:''}
    <p class="editor-note">${limit?'填写可接受的总金额，设为 0 可取消上限。':esc(item?.note||'')}</p>
    <label class="cash-field"><span>¥</span><input type="text" inputmode="decimal" name="amount" autocomplete="off" maxlength="10" aria-label="金额，单位元" placeholder="0.00" enterkeyhint="done" value="${isNew||(limit&&!before)?'':before/100}"></label>
    ${!custom&&!limit?'<button type="button" data-revert>填回原估价 '+cash(toCents(item.amount))+'</button>':''}
    ${opt&&!enabled(item)?'<label class="include-option"><input type="checkbox" name="include">同时计入'+esc(opt)+'整组费用</label>':''}
    <p class="input-error" role="alert" hidden></p>
    <div class="forecast" aria-live="polite"><span><em data-preview-label>当天小计</em><b data-preview-day></b></span><span>全程预计<b data-preview-trip></b></span></div>
    <button type="submit" class="button save-edit">保存修改</button>
    ${custom&&!isNew?'<button type="button" data-remove>删除这笔开销</button>':''}
    <small>${note()}</small>
  </form>`,button);
  const form=sheet.querySelector('form'),field=form.querySelector('[name="amount"]'),error=form.querySelector('.input-error');
  const entered=()=>form.querySelector('[name="name"]')?.value.trim();
  const which=()=>Number(form.querySelector('[name="day"]')?.value || day);
  const active=()=>!item||enabled(item)||form.querySelector('[name="include"]')?.checked;
  const elem=selector=>form.querySelector(selector);
  const preview=()=>{
    let amount=parseAmount(field);
    const include=active();
    const next=amount==null?0:include?amount+groupSum:0;
    const gross=limit?total():total()-discount+next;
    const subtotal=total(which())-(day===which()?discount:0)+next;
    elem('[data-preview-label]').textContent=limit?'与上限相比':!include?'当天小计 · 未计入':'当天小计';
    elem('[data-preview-day]').textContent=amount==null?'—':limit?(amount?limitText(gross,amount):'未设上限'):cash(subtotal);
    elem('[data-preview-trip]').textContent=amount==null?'—':cash(gross);
    error.hidden=amount!=null||field.value==='';
    error.textContent='请输入 0 至 999999.99 元，最多两位小数。';
    const box=elem('.forecast');
    if(!motion.matches && box.animate) box.animate([{backgroundColor:'#c4efde'},{backgroundColor:'#edf5ef'}],{duration:380});
  };
  form.addEventListener('input',preview);
  form.addEventListener('change',preview);
  elem('[data-revert]')?.addEventListener('click',()=>{field.value=item.amount;preview()});
  elem('[data-remove]')?.addEventListener('click',()=>{
    wallet.custom=wallet.custom.filter(r=>r.id!==item.id);
    commit('已删除 · 全程 '+cash(total()));
  });
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const amount=parseAmount(field);
    if(custom&&!entered()){
      error.textContent='请填入项目名称。'; error.hidden=false;elem('[name="name"]').focus();return;
    }
    if(amount==null){
      preview();error.hidden=false;field.focus();return;
    }
    if(limit) wallet.limit=amount;
    else if(custom) {
      const row={id:item?.id||'user-'+Date.now(),name:entered(),cents:amount,cat:elem('[name="category"]').value,day:which()};
      if(isNew)wallet.custom.push(row);
      else Object.assign(item,row);
      flashId=row.id;
      if(selectedType && selectedType!==row.cat) selectedType='';
    } else {
      if(amount===toCents(item.amount))delete wallet.changes[item.id];
      else wallet.changes[item.id]=amount;
      if(opt&&!enabled(item)&&active()) wallet.enabled.push(opt);
      flashId=item.id;
    }
    const message=limit?(amount?'已设置预算上限':'已取消上限'):opt&&!enabled(item)?'已改价 · '+opt+'暂未计入':'已保存 · 全程 '+cash(total());
    commit(message,item?'[data-edit="'+item.id+'"]':'');
  });
  preview();
  const target=isNew?elem('[name="name"]'):field;
  target.focus({preventScroll:true});
  target.select?.();
}
function download(){
  const quote=v=>'"'+String(v).replace(/^(\s*[=+@-])/,"'$1").replaceAll('"','""')+'"';
  const lines=[['日期','分类','项目','原估(元)','当前(元)','是否计入','计入金额(元)','备注']];
  for(const day of dates)for(const r of allCosts().filter(r=>r.day===day))lines.push([
    '2027-05-'+days[day-1].date.slice(3),categories[r.cat][0],r.name,r.amount??'',value(r)/100,enabled(r)?'是':'否',enabled(r)?value(r)/100:0,r.note||'手动添加'
  ]);
  lines.push(['全程预计','','',original/100,'','',total()/100,'']);
  const obj=URL.createObjectURL(new Blob(['\uFEFF'+lines.map(arr=>arr.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}));
  const a=document.createElement('a');
  a.href=obj;a.download='三岳行-9天预算明细.csv';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(obj),10000);
}
export function initBudget(context) {
  ({esc,icon,openSheet,refresh}=context);
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    if(d.edit) editor(b,find(d.edit),'edit');
    else if(d.add) editor(b,null,'add');
    else if('limit' in d) editor(b,null,'limit');
    else if(d.option) {
      const index=wallet.enabled.indexOf(d.option);
      if(index===-1)wallet.enabled.push(d.option);else wallet.enabled.splice(index,1);
      const selector='[data-option="'+d.option+'"]';
      commit(d.option+(index===-1?'已计入':'已移出')+' · 全程 '+cash(total()),selector);
      document.querySelector(selector)?.classList.add('toggled');
    } else if('category' in d) {
      selectedType=selectedType===d.category?'':d.category;
      refresh();
      if(d.category)document.querySelector('[data-category="'+d.category+'"]')?.focus({preventScroll:true});
      const target=document.querySelector('.ledger-sub');
      if(target.getBoundingClientRect().top>window.innerHeight*.75 || !d.category) target.scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
    } else if('reset' in d) {
      openSheet(`<div class="editor"><span class="edit-meta">恢复原估算</span><h2 id="sheet-title">恢复到 ${cash(original)}？</h2>
      <p>当前浏览器里的改价、手动开销和预算上限将清除，可选行程会重新关闭。</p>
      <button type="button" class="button save-edit" data-confirm-reset>确认恢复</button><button type="button" data-close>取消</button></div>`,b);
    } else if('confirmReset' in d){
      wallet=initial();selectedType='';commit('已恢复原估算 '+cash(total()));
    } else if('export' in d)download();
  });
}
