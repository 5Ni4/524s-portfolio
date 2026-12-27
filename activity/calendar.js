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
  const byDate = new Map();
  for(const row of all('#archive li')){
    const date=row.querySelector('time').dateTime;
    if(!byDate.has(date)) byDate.set(date,[]);
    byDate.get(date).push(row);
  }
  const dates=[...byDate.keys()].sort();
  const months=[...new Set(dates.map(d=>d.slice(0,7)))];
  const options=one('#month'), grid=one('#days'), items=one('#month-items');
  const compact=window.matchMedia('(max-width: 779px)');
  const yearOf=m=>m.slice(0,4);
  const monthOf=m=>Number(m.slice(5,7));
  const full=m=>yearOf(m)+'年'+monthOf(m)+'月';
  const monthHash=m=>'#calendar-'+m;
  const memory=new Map();
  let current='', mode='', filter='';
  for(const m of months.slice().reverse()) options.add(new Option(full(m),m));
  function targetFor(year){
    if (current && year===yearOf(current)) return current;
    if (memory.has(year)) return memory.get(year);
    const sameMonth=year+current.slice(4);
    return months.includes(sameMonth) ? sameMonth : months.filter(m=>yearOf(m)===year).at(-1);
  }
  function adjacent(button,m,step){
    button.disabled=!m;
    button.querySelector('span').textContent=m ? (yearOf(m)===yearOf(current)?monthOf(m)+'月':full(m)) : '';
    button.setAttribute('aria-label',m ? full(m)+'の記録へ' : step<0?'最初の月':'最後の月');
    button.onclick=()=>{if(m) location.hash=monthHash(m)};
  }
  // Share the exact public URL, accessible name and new-tab behavior with the list.
  function calendarLink(row, cls, fallback){
    const link = row?.querySelector('a.record');
    if (!link) return elem(fallback, cls);
    const copy = link.cloneNode(false);
    copy.className = cls;
    return copy;
  }
  function eventLabel(row){
    const label=calendarLink(row,'entry','div'), text=elem('div','name');
    // Optional line breaks keep the original spelling intact.
    const parts=row.querySelector('.event').textContent.split(/(?=MeetupOsaka|Catchup|Calendar 20)/);
    parts.forEach((part,i)=>{
      if(i)text.append(elem('wbr'));
      part.split(/(#\d+-[A-Za-z]+|AI駆動開発|大阪支部)/).forEach((chunk,n)=>{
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
    filter=day;
    for(const button of all('button.day-pick')){
      button.setAttribute('aria-pressed',String(button.dataset.date===day));
    }
    const selected=day?[day]:dates.filter(date=>date.startsWith(current));
    const rows=selected.flatMap(d=>byDate.get(d)).map(row=>row.cloneNode(true));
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
            showRows(filter===date?'':date);
            const first=items.firstElementChild;
            if(first&&first.getBoundingClientRect().bottom>window.innerHeight-12)
              first.scrollIntoView({block:'end',behavior:'instant'});
          };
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
    const hash=location.hash;
    const requested=hash.slice('#calendar-'.length);
    const calendar=hash==='#calendar'||(hash.startsWith('#calendar-')&&months.includes(requested));
    const year=years.find(a=>a.hash===hash)?.dataset.year||years[0].dataset.year;
    current=calendar&&months.includes(requested)?requested:targetFor(year);
    const activeYear=yearOf(current);
    mode=calendar?'calendar':'list';
    memory.set(activeYear,current);
    document.body.dataset.mode=mode;
    for(const a of years){
      if(a.dataset.year===activeYear) a.setAttribute('aria-current','true');
      else a.removeAttribute('aria-current');
    }
    for(const b of modes) b.setAttribute('aria-pressed',String(b.dataset.view===mode));
    for(const s of sections) s.hidden=s.id!=='y'+activeYear;
    one('#archive').hidden=calendar;
    one('#calendar').hidden=!calendar;
    spot.setAttribute('src', calendar ? art[current] || cover : cover);
    if(calendar)draw();
    document.title='活動の記録 ｜ '+(calendar?full(current):activeYear+'年')+' ｜ R-524';
    window.scrollTo(0,0);
  }
  for(const a of years) a.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    e.preventDefault();
    if(a.dataset.year===yearOf(current))return;
    location.hash=mode==='calendar'?monthHash(targetFor(a.dataset.year)):a.hash;
  });
  for(const b of modes) b.addEventListener('click',()=>{
    if(mode===b.dataset.view)return;
    location.hash=b.dataset.view==='calendar'?monthHash(current):'#y'+yearOf(current);
  });
  options.addEventListener('change',()=>{location.hash=monthHash(options.value)});
  one('#reset-day').addEventListener('click',()=>{
    const old=filter;showRows();
    grid.querySelector('button[data-date="'+old+'"]')?.focus({preventScroll:true});
    one('.months').scrollIntoView({block:'start'});
  });
  compact.addEventListener('change',()=>{if(filter)showRows()});
  window.addEventListener('hashchange',route);
  document.body.classList.add('js');
  one('.switch').hidden=false;
  route();
})();
