(() => {
  'use strict';
  const one = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const elem = (tag, cls='', text='') => {
    const node = document.createElement(tag);
    if (cls) node.className=cls;
    node.textContent=text;
    return node;
  };
  const years=all('nav a'), modes=all('.switch button'), sections=all('#archive section');
  const spot=one('#spot'), art=JSON.parse(one('#illustrations').textContent);
  const cover = spot.getAttribute('src');
  const records=all('#archive li').map(row=>({
    row, date:row.querySelector('time').dateTime,
    roles:row.querySelector('.role').textContent.split('・'),
  }));
  // Keep these roles on the individual records, outside the shared filters.
  const detailOnly=new Set(['企画','司会']);
  const available=new Set(records.flatMap(record=>record.roles).filter(role=>!detailOnly.has(role)));
  const preferred=['登壇','運営','参加','会場','出展','執筆'];
  const categories=[...new Set([...preferred,...available])].filter(role=>available.has(role));
  const count=one('#result-count'), byDate=new Map();
  let dates=[], selectedRoles=[], lastURL='';
  const options=one('#month'), grid=one('#days'), items=one('#month-items');
  const frame=one('.grid-frame'), empty=one('#empty-month'), showAll=one('#show-all');
  const compact=window.matchMedia('(max-width: 779px)');
  const yearOf=m=>m.slice(0,4);
  const monthOf=m=>Number(m.slice(5,7));
  const full=m=>yearOf(m)+'年'+monthOf(m)+'月';
  const monthHash=m=>'#calendar-'+m;
  // Month navigation follows the calendar, independently of matching events.
  const months=years.slice().reverse().flatMap(a=>Array.from({length:12},(_,i)=>
    a.dataset.year+'-'+String(i+1).padStart(2,'0')));
  const totals=new Map(), matches=new Map();
  for(const {date} of records){
    const month=date.slice(0,7);
    totals.set(month,(totals.get(month)||0)+1);
  }
  const memory=new Map();
  let current='', mode='', selectedDay='';
  for(const role of categories){
    const button=elem('button','',role);
    button.type='button';
    button.dataset.category=role;
    count.before(button);
  }
  const buttons=all('button[data-category]');
  for(const button of buttons)button.addEventListener('click',()=>{
    const role=button.dataset.category;
    const next=new Set(selectedRoles);
    if(!role)next.clear();
    else if(next.has(role))next.delete(role);
    else next.add(role);
    if(next.size===categories.length)next.clear();
    const url=new URL(location.href);
    url.searchParams.delete('role');
    for(const key of categories)if(next.has(key))url.searchParams.append('role',key);
    if(url.href===location.href)return;
    url.hash=mode==='calendar'?monthHash(current):'#y'+yearOf(current);
    history.pushState(null,'',url);
    route();
  });
  // Build both views from the same matching rows, once per activity even for combined roles.
  function applyRoles(){
    const params=new URLSearchParams(location.search).getAll('role');
    selectedRoles=categories.filter(role=>params.includes(role));
    for(const button of buttons){
      const role=button.dataset.category;
      button.setAttribute('aria-pressed',String(role?selectedRoles.includes(role):!selectedRoles.length));
    }
    byDate.clear();
    matches.clear();
    let previous='';
    for(const {date,row,roles} of records){
      row.hidden=selectedRoles.length>0 && !roles.some(role=>selectedRoles.includes(role));
      if(row.hidden)continue;
      const month=date.slice(0,7);
      matches.set(month,(matches.get(month)||0)+1);
      row.classList.toggle('month',yearOf(previous)===yearOf(month) && previous!==month);
      row.classList.toggle('first',yearOf(previous)!==yearOf(month));
      previous=month;
      if(!byDate.has(date))byDate.set(date,[]);
      byDate.get(date).push(row);
    }
    dates=[...byDate.keys()].sort();
    options.replaceChildren(...months.slice().reverse().map(m=>
      new Option(full(m)+'　'+(matches.get(m)||0)+'件',m)));
  }
  function targetFor(year){
    if(mode==='calendar'){
      const sameMonth=year+(current.slice(4)||'-12');
      return months.includes(sameMonth) ? sameMonth : undefined;
    }
    // A list still links to years with results. Returning to the calendar restores its month.
    const latest=dates.findLast(d=>yearOf(d)===year);
    return latest && (memory.get(year)||latest.slice(0,7));
  }
  function adjacent(button,m,step){
    button.disabled=!m;
    button.querySelector('span').textContent=m ? (yearOf(m)===yearOf(current)?monthOf(m)+'月':full(m)) : '';
    button.setAttribute('aria-label',m ? full(m)+'へ' : step<0?'最初の月':'最後の月');
    button.onclick=()=>{if(m) location.hash=monthHash(m)};
  }
  // Share the public URL and new-tab behavior with the list.
  function calendarLink(row, cls, fallback){
    const link = row?.querySelector('a.record');
    if (!link) return elem(fallback, cls);
    const copy = link.cloneNode(false);
    copy.className = cls;
    return copy;
  }
  // Only label calendar copies. The original list and date links keep the full name.
  function calendarName(row, target){
    const source=row.querySelector('.event');
    const short=source.dataset.calendarName;
    if(!short)return source.textContent;
    if(target.matches('a')){
      const date=row.querySelector('time').dateTime.replaceAll('-','/');
      const role=row.querySelector('.role').textContent;
      target.setAttribute('aria-label',[date,short,role,target.title].join(' '));
    }
    target.title=source.textContent;
    return short;
  }
  function eventLabel(row){
    const label=calendarLink(row,'entry','div'), text=elem('div','name');
    // Optional line breaks keep the original spelling intact.
    const parts=calendarName(row,label).split(/(?=MeetupOsaka|Catchup|Calendar 20)/);
    parts.forEach((part,i)=>{
      if(i)text.append(elem('wbr'));
      part.split(/(#\d+-[A-Za-z]+|AI駆動開発|大阪支部|Claude Code|Gemini CLI|Build with AI|Build Week|合同勉強会)/).forEach((chunk,n)=>{
        text.append(n%2?elem('span','unit',chunk):chunk);
      });
    });
    const roles=elem('div','roles');
    row.querySelector('.role').textContent.split('・').forEach(role=>{
      const tag=elem('span','tag',role);
      tag.dataset.role=role;
      roles.append(tag);
    });
    label.append(text,roles);
    const slides=row.querySelector('a.slides');
    return slides ? [label, slides.cloneNode(true)] : [label];
  }
  function showRows(day=''){
    selectedDay=day;
    for(const button of all('button.day-pick')){
      button.setAttribute('aria-pressed',String(button.dataset.date===day));
    }
    const selected=day?[day]:dates.filter(date=>date.startsWith(current));
    const rows=selected.flatMap(d=>byDate.get(d)).map(row=>{
      const copy=row.cloneNode(true);
      copy.querySelector('.event').textContent=calendarName(row,copy.querySelector('.record'));
      return copy;
    });
    items.replaceChildren(...rows);
    one('.filter').hidden=!day;
    const title=day ? monthOf(day)+'月'+Number(day.slice(-2))+'日' : full(current);
    one('#day-name').textContent=title;
    one('#notice').textContent=title+'の記録 '+rows.length+'件';
    items.setAttribute('aria-label',title+'の記録');
  }
  function draw(){
    const y=Number(yearOf(current)), m=monthOf(current), monthIndex=months.indexOf(current);
    adjacent(one('#prev'),months[monthIndex-1],-1);
    adjacent(one('#next'),months[monthIndex+1],1);
    one('#heading').textContent=full(current);
    one('#month-caption').textContent=full(current)+'の活動の記録';
    options.value=current;
    const total=totals.get(current)||0;
    empty.hidden=matches.has(current);
    if(!empty.hidden){
      one('#empty-message').textContent=total?'選んだカテゴリの記録はありません':'この月の記録はありません';
      showAll.hidden=!total;
      showAll.textContent='この月の全'+total+'件を見る';
    }
    const first=new Date(Date.UTC(y,m-1,1)).getUTCDay();
    const last=new Date(Date.UTC(y,m,0)).getUTCDate();
    const weeks=Math.ceil((first+last)/7);
    const body=document.createDocumentFragment();
    for(let i=0;i<weeks;i++){
      const tr=elem('tr');
      for(let col=0;col<7;col++){
        const d=i*7+col-first+1, cell=elem('td');
        tr.append(cell);
        if(d<1||d>last){cell.className='outside';continue}
        const date=current+'-'+String(d).padStart(2,'0'), rows=byDate.get(date)||[];
        cell.dataset.date=date;
        const number=elem('time','day',String(d));
        number.dateTime=date;
        if(!rows.length){cell.append(number);continue}
        cell.className=rows.length===1?'marked single':'marked multiple';
        const hasSlides=rows.some(row=>row.querySelector('a.slides'));
        const button=calendarLink(rows.length===1 && !hasSlides ? rows[0] : null,'day-pick','button');
        button.dataset.date=date;
        button.append(number.cloneNode(true));
        if(rows.length>1){
          const trail=elem('span','dots');trail.setAttribute('aria-hidden','true');
          rows.forEach(()=>trail.append(elem('i')));
          button.append(trail);
        }
        // On small screens, show the agenda first when a day has multiple destinations.
        if (button.tagName==='BUTTON'){
          button.type='button';
          button.setAttribute('aria-controls','month-items');
          const detail=hasSlides?'、登壇資料あり':'';
          if(hasSlides)button.classList.add('has-slides');
          button.setAttribute('aria-label',m+'月'+d+'日（'+'日月火水木金土'[col]+'）の記録 '+rows.length+'件'+detail);
          button.onclick=()=>{
            showRows(selectedDay===date?'':date);
            const first=items.firstElementChild;
            if(first&&first.getBoundingClientRect().bottom>window.innerHeight-12)
              first.scrollIntoView({block:'end',behavior:'instant'});
          };
        }else{
          const name=rows[0].querySelector('.event').textContent;
          const role=rows[0].querySelector('.role').textContent;
          button.setAttribute('aria-label',y+'年'+m+'月'+d+'日 '+name+' '+role+' '+button.title);
        }
        const desktop=elem('div','day-block');
        desktop.append(number,...rows.flatMap(eventLabel));
        cell.append(button,desktop);
      }
      body.append(tr);
    }
    grid.replaceChildren(body);
    showRows();
  }
  function route(){
    if(lastURL===location.href)return;
    if(!lastURL || new URL(lastURL).search!==location.search)applyRoles();
    const hash=location.hash;
    const requested=hash.slice('#calendar-'.length);
    const calendar=hash==='#calendar'||/^#calendar-\d{4}-\d{2}$/.test(hash);
    const keepPosition=calendar && mode==='calendar';
    mode=calendar?'calendar':'list';
    const year=calendar&&requested?yearOf(requested):hash.match(/^#y(\d{4})$/)?.[1]||years[0].dataset.year;
    current=calendar&&months.includes(requested)?requested:targetFor(year)||dates.at(-1).slice(0,7);
    const activeYear=yearOf(current);
    if((calendar && requested && requested!==current) || year!==activeYear){
      history.replaceState(null,'',calendar?monthHash(current):'#y'+activeYear);
    }
    lastURL=location.href;
    if(calendar)memory.set(activeYear,current);
    document.body.dataset.mode=mode;
    for(const a of years){
      const month=targetFor(a.dataset.year);
      if(month){
        a.href=calendar?monthHash(month):'#y'+a.dataset.year;
        a.removeAttribute('aria-disabled');
      }else{
        a.removeAttribute('href');
        a.setAttribute('aria-disabled','true');
      }
      if(a.dataset.year===activeYear) a.setAttribute('aria-current','true');
      else a.removeAttribute('aria-current');
    }
    for(const b of modes) b.setAttribute('aria-pressed',String(b.dataset.view===mode));
    for(const s of sections) s.hidden=s.id!=='y'+activeYear;
    const period=calendar?full(current):activeYear+'年';
    const total=calendar ? matches.get(current)||0 :
      dates.filter(d=>d.startsWith(activeYear)).reduce((n,d)=>n+byDate.get(d).length,0);
    const scope=selectedRoles.length?selectedRoles.join('・'):'すべて';
    count.replaceChildren(elem('span','sr-only',period+' '+scope+' '),elem('b','',String(total)),'件');
    one('#archive').hidden=calendar;
    one('#calendar').hidden=!calendar;
    spot.setAttribute('src', calendar ? art[current] || cover : cover);
    if(calendar)draw();
    document.title='活動の記録 ｜ '+period+(selectedRoles.length?' '+scope:'')+' ｜ R-524';
    if(!keepPosition)window.scrollTo(0,0);
    else if(one('.months').getBoundingClientRect().top<one('.toolbar').getBoundingClientRect().bottom){
      one('.months').scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  for(const a of years) a.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    e.preventDefault();
    if(!a.hasAttribute('href')||a.dataset.year===yearOf(current))return;
    location.hash=a.hash;
  });
  for(const b of modes) b.addEventListener('click',()=>{
    if(mode===b.dataset.view)return;
    location.hash=b.dataset.view==='calendar'?monthHash(current):'#y'+yearOf(current);
  });
  options.addEventListener('change',()=>{location.hash=monthHash(options.value)});
  showAll.addEventListener('click',()=>{
    const reset=one('[data-category=""]');
    reset.focus({preventScroll:true});
    reset.click();
  });
  // Leave vertical scrolling, zooming and screen-edge back gestures to the browser.
  let start=null;
  frame.addEventListener('touchstart',e=>{
    const point=e.touches[0];
    start=compact.matches && e.touches.length===1 && point.clientX>24 && point.clientX<innerWidth-24
      ? point : null;
  },{passive:true});
  frame.addEventListener('touchcancel',()=>{start=null});
  frame.addEventListener('touchend',e=>{
    if(!start)return;
    const point=e.changedTouches[0];
    const dx=point.clientX-start.clientX, dy=point.clientY-start.clientY;
    start=null;
    if(Math.abs(dx)<48 || Math.abs(dx)<1.6*Math.abs(dy))return;
    if(e.cancelable)e.preventDefault();
    one(dx<0?'#next':'#prev').click();
  },{passive:false});
  one('#reset-day').addEventListener('click',()=>{
    const old=selectedDay;showRows();
    grid.querySelector('button[data-date="'+old+'"]')?.focus({preventScroll:true});
    one('.months').scrollIntoView({block:'start'});
  });
  compact.addEventListener('change',()=>{if(selectedDay)showRows()});
  // A changed fragment is handled after the browser finishes its anchor scroll.
  window.addEventListener('popstate',()=>{
    if(new URL(lastURL).hash===location.hash)route();
  });
  window.addEventListener('hashchange',route);
  document.body.classList.add('js');
  one('.switch').hidden=false;
  one('.categories').hidden=false;
  route();
})();
