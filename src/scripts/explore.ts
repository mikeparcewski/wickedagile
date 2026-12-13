import { connectionPaths } from '../lib/connection-paths.mjs';

type Point = { x:number; y:number };
type Item = { id:string; kind:string; label:string; title:string; summary:string; url?:string };
type Edge = { a:string; b:string; note:string };
const room = document.querySelector<HTMLElement>('[data-connection-room]');
const raw = document.getElementById('connection-data');
if (room && raw) {
  const {nodes,edges,journeys,kinds} = JSON.parse(raw.textContent!) as {nodes:Item[];edges:Edge[];journeys:{from:string;to:string;name:string}[];kinds:Record<string,{singular:string}>};
  const byId = new Map(nodes.map(n=>[n.id,n]));
  const get = <T extends Element>(selector:string) => room.querySelector<T>(selector)!;
  const stage = get<HTMLElement>('.connection-canvas'), svg = get<SVGSVGElement>('.connection-lines');
  const storyDialog=get<HTMLDialogElement>('[data-story-dialog]'),ideaDialog=get<HTMLDialogElement>('[data-idea-dialog]');
  const nodeButtons = new Map([...room.querySelectorAll<HTMLButtonElement>('[data-node]')].map(b=>[b.dataset.node!,b]));
  const NS='http://www.w3.org/2000/svg';
  const makeSVG=(tag:string)=>document.createElementNS(NS,tag);
  const colors:Record<string,string>={idea:'var(--idea)',essay:'var(--essay)',tool:'var(--tool)',bit:'var(--bit)'};
  const query=new URLSearchParams(location.search);
  let from=byId.has(query.get('from')||'')?query.get('from')!:'confidence';
  let to=byId.has(query.get('to')||'')?query.get('to')!:'factory';
  if(from===to)to=from==='factory'?'confidence':'factory';
  const requestedRoute=Number.parseInt(query.get('route')||'0',10);
  let routeIndex=Number.isFinite(requestedRoute)?Math.max(0,requestedRoute):0, step=0, picking:'from'|'to'='to';
  let routes:string[][]=[], path:string[]=[], positions=new Map<string,Point>(), target=new Map<string,Point>();
  let width=0,height=460,compact=false,frame=0,renderVersion=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const status=get<HTMLElement>('.connection-status');
  const edgeGradients:Element[]=[];
  const edgeElements=edges.map((edge,index)=>{
    const gradient=makeSVG('linearGradient');gradient.id=`connection-color-${index}`;gradient.setAttribute('gradientUnits','userSpaceOnUse');edgeGradients.push(gradient);
    for(const [id,offset] of [[edge.a,'0%'],[edge.b,'100%']]){const stop=makeSVG('stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color',colors[byId.get(id)!.kind]);gradient.append(stop);}
    svg.querySelector('defs')!.append(gradient);
    const line=makeSVG('path') as SVGPathElement;line.classList.add('connection-edge');line.setAttribute('stroke',`url(#${gradient.id})`);line.dataset.a=edge.a;line.dataset.b=edge.b;get('[data-edge-layer]').append(line);return line;
  });
  const inPath=(a:string,b:string)=>path.some((id,i)=>i<path.length-1&&((id===a&&path[i+1]===b)||(id===b&&path[i+1]===a)));
  function curve(a:Point,b:Point,active:boolean,index=0){
    if(compact&&active){
      if(Math.abs(b.y-a.y)>Math.abs(b.x-a.x)){const y=(a.y+b.y)/2,bend=a.x<width/2?-24:24;return `M${a.x},${a.y} C${a.x+bend},${y} ${b.x+bend},${y} ${b.x},${b.y}`;}
      const x=(a.x+b.x)/2;return `M${a.x},${a.y} C${x},${a.y-12} ${x},${b.y-12} ${b.x},${b.y}`;
    }
    if(active){const x=(a.x+b.x)/2;return `M${a.x},${a.y} C${x},${a.y} ${x},${b.y} ${b.x},${b.y}`;}
    const bend=(index%2?1:-1)*Math.min(75,Math.abs(b.x-a.x)*.12+20);
    return `M${a.x},${a.y} Q${(a.x+b.x)/2},${(a.y+b.y)/2+bend} ${b.x},${b.y}`;
  }
  function draw(){
    for(const [id,p] of positions){const b=nodeButtons.get(id)!;b.style.left=p.x+'px';b.style.top=p.y+'px';}
    edges.forEach((edge,i)=>{const line=edgeElements[i],a=positions.get(edge.a),b=positions.get(edge.b),active=inPath(edge.a,edge.b);line.classList.toggle('is-path',active);line.style.display=compact&&!active?'none':'';if(a&&b){line.setAttribute('d',curve(a,b,active,i));const g=edgeGradients[i];g.setAttribute('x1',String(a.x));g.setAttribute('y1',String(a.y));g.setAttribute('x2',String(b.x));g.setAttribute('y2',String(b.y));}});
  }
  function layout(animate=true){
    cancelAnimationFrame(frame);get('[data-pulse-layer]').replaceChildren();
    width=stage.clientWidth;height=stage.clientHeight;compact=width<=900||height<340;room!.dataset.compact=String(compact);
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    target=new Map();
    const columns=compact&&width<550?2:path.length,rows=Math.ceil(path.length/columns);
    path.forEach((id,i)=>{
      const t=path.length>1?i/(path.length-1):.5;
      if(compact){
        const row=Math.floor(i/columns),col=row%2?columns-1-i%columns:i%columns;
        const x=columns===2?width*(col===0?.25:.75):52+(i+.5)*(width-104)/columns;
        const y=rows===1?height*.5-8:24+row*(height-78)/(rows-1);
        target.set(id,{x,y});
      }else target.set(id,{x:82+t*(width-164),y:height*.51+Math.sin(t*Math.PI*2)*Math.min(30,height*.06)});
    });
    const rest=nodes.filter(n=>!path.includes(n.id));const split=Math.ceil(rest.length/2);
    [rest.slice(0,split),rest.slice(split)].forEach((row,r)=>row.forEach((n,i)=>target.set(n.id,{x:48+(i+.5)*(width-96)/row.length,y:(r===0?height*.18:height-92)+((i%3)-1)*Math.min(12,height*.025)})));
    nodeButtons.forEach((button,id)=>{const active=path.includes(id);button.hidden=compact&&!active;button.dataset.onpath=String(active);button.style.width=(compact?Math.min(132,width<550?width*.46:(width-48)/columns):Math.min(148,(width-96)/Math.max(split,1)))+'px';button.querySelector('.connection-node-role')!.textContent=id===from?'start':id===to?'arrive':active?'a connection':'';button.setAttribute('aria-label',`${byId.get(id)!.title}. Choose as ${picking}.`);});
    room.querySelectorAll<HTMLElement>('[data-nearby]').forEach(b=>b.hidden=path.includes(b.dataset.nearby!));
    const start=new Map(positions);if(!positions.size||!animate||reduced.matches){positions=new Map(target);draw();return;}
    const at=performance.now();const version=++renderVersion;
    function tick(now:number){if(version!==renderVersion)return;const t=Math.min(1,(now-at)/650),e=1-Math.pow(1-t,3);for(const[id,end]of target){const begin=start.get(id)||end;positions.set(id,{x:begin.x+(end.x-begin.x)*e,y:begin.y+(end.y-begin.y)*e});}draw();if(t<1)frame=requestAnimationFrame(tick);}
    frame=requestAnimationFrame(tick);
  }
  function pulse(){
    cancelAnimationFrame(frame);positions=new Map(target);draw();
    const layer=get('[data-pulse-layer]');layer.replaceChildren();if(reduced.matches)return;
    path.slice(0,-1).forEach((id,i)=>{const line=makeSVG('path');line.setAttribute('d',curve(positions.get(id)!,positions.get(path[i+1])!,true));line.setAttribute('pathLength','1');line.setAttribute('class','connection-pulse');(line as SVGElement).style.animationDelay=(i*.22)+'s';layer.append(line);});
  }
  function setPicking(value:'from'|'to'){
    picking=value;get('[data-picking]').textContent=value==='from'?'start':'end';
    room.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pick===value)));
    nodeButtons.forEach((b,id)=>b.setAttribute('aria-label',`${byId.get(id)!.title}. Choose as ${picking}.`));
  }
  function showStep(announce=true){
    const id=path[step],node=byId.get(id)!;
    get<HTMLElement>('[data-current-card]').dataset.kind=node.kind;get('[data-current-kind]').textContent=`${String(step+1).padStart(2,'0')} / ${kinds[node.kind].singular}`;
    get('#connection-story-title').textContent=node.title;get('[data-current-description]').textContent=node.summary;
    const link=get<HTMLAnchorElement>('[data-current-link]');link.hidden=!node.url;if(node.url){link.href=node.url;link.textContent=node.kind==='essay'?'Read the essay on Medium ↗':node.kind==='bit'?'Play the full factory ↗':'Explore it at Wicked Labs ↗';}
    const next=path[step+1];get('[data-bridge-heading]').textContent=next?'The connection I see':'A thought to take with you';
    get('.connection-bridge-note').textContent=next?edges.find(e=>(e.a===id&&e.b===next)||(e.b===id&&e.a===next))!.note:'One thought can take several forms. Try another path and see what comes into focus.';
    get('.connection-next').innerHTML=next?`Follow it <span aria-hidden="true">→</span>`:`Walk this path again <span aria-hidden="true">↺</span>`;
    room.querySelectorAll<HTMLButtonElement>('[data-stop]').forEach(b=>{if(Number(b.dataset.stop)===step)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
    nodeButtons.forEach((b,n)=>b.dataset.current=String(n===id));
    if(announce){status.textContent=`Stop ${step+1} of ${path.length}: ${node.title}.`;if(storyDialog.open)get('.connection-copy-feedback').textContent=status.textContent;}
  }
  function render(animate=true,announce=true){
    routes=connectionPaths(nodes,edges,from,to);routeIndex%=routes.length;path=routes[routeIndex];step=Math.min(step,path.length-1);
    room!.dataset.from=from;room!.dataset.to=to;get<HTMLButtonElement>('[data-alternate]').disabled=routes.length<2;
    room!.querySelectorAll<HTMLButtonElement>('[data-journey]').forEach(b=>{const j=journeys[Number(b.dataset.journey)];b.setAttribute('aria-pressed',String(j.from===from&&j.to===to));});
    get('[data-path-count]').textContent=`${routeIndex+1} of ${routes.length} ways through`;
    const stops=get('.connection-stops');stops.replaceChildren();
    path.forEach((id,i)=>{const li=document.createElement('li'),b=document.createElement('button'),n=byId.get(id)!;b.type='button';b.dataset.stop=String(i);b.dataset.kind=n.kind;const number=document.createElement('span');number.textContent=String(i+1).padStart(2,'0');b.append(number,document.createTextNode(n.label));b.addEventListener('click',()=>{step=i;showStep();});li.append(b);stops.append(li);});
    // Keep a normal homepage visit clean; only persist a visitor’s chosen connection.
    if(announce)history.replaceState(null,'',connectionURL(false));
    showStep(false);layout(animate);room.dataset.path=path.join(',');
    if(announce)status.textContent=`${byId.get(from)!.title} to ${byId.get(to)!.title}. ${path.length} stops. Path ${routeIndex+1} of ${routes.length}.`;
  }
  function connectionURL(anchor=true){
    const url=new URL(location.href);url.pathname='/';url.searchParams.set('from',from);url.searchParams.set('to',to);
    if(routeIndex)url.searchParams.set('route',String(routeIndex));else url.searchParams.delete('route');
    if(anchor)url.hash='thinking';return url;
  }
  function choose(id:string,slot=picking){
    if(slot==='from'){if(id===to)to=from;from=id;}else{if(id===from)from=to;to=id;}
    routeIndex=0;step=0;setPicking(slot==='from'?'to':'from');render();if(ideaDialog.open)ideaDialog.close();
  }
  function journey(index:number){const j=journeys[index%journeys.length];from=j.from;to=j.to;routeIndex=0;step=0;setPicking('to');render();}
  get<HTMLElement>('.connection-interface').hidden=false;
  get('[data-open-story]').addEventListener('click',()=>storyDialog.showModal());
  get('[data-open-picker]').addEventListener('click',()=>ideaDialog.showModal());
  for(const dialog of [storyDialog,ideaDialog]){
    dialog.querySelector('[data-close-dialog]')!.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{const r=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))dialog.close();});
    dialog.addEventListener('keydown',event=>{
      if(event.key!=='Tab')return;
      const focusable=[...dialog.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],[tabindex="0"]')].filter(el=>el.getClientRects().length>0);
      const first=focusable[0],last=focusable.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    });
  }
  get('[data-alternate]').addEventListener('click',()=>{routeIndex=(routeIndex+1)%routes.length;step=0;render();});
  get('[data-pulse]').addEventListener('click',()=>{pulse();status.textContent='Following the thought from '+byId.get(from)!.title+' to '+byId.get(to)!.title+'.';});
  get('.connection-next').addEventListener('click',()=>{step=(step+1)%path.length;showStep();pulse();});
  room.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach(b=>b.addEventListener('click',()=>setPicking(b.dataset.pick as 'from'|'to')));
  room.querySelectorAll<HTMLButtonElement>('[data-nearby]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.nearby!)));
  room.querySelectorAll<HTMLButtonElement>('[data-journey]').forEach(b=>b.addEventListener('click',()=>journey(Number(b.dataset.journey))));
  get('[data-share]').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(connectionURL().href);status.textContent='Connection copied. The link opens these two thoughts and this path.';}catch{status.textContent='Copy this address to share the connection: '+connectionURL().href;}get('.connection-copy-feedback').textContent=status.textContent;});
  let drag:{id:string;x:number;y:number;origin:Point;moved:boolean;pointer:number}|null=null,suppressClick=false;
  nodeButtons.forEach((b,id)=>{
    b.addEventListener('click',()=>{if(suppressClick){suppressClick=false;return;}choose(id);});
    b.addEventListener('pointerdown',event=>{if(event.button!==0)return;drag={id,x:event.clientX,y:event.clientY,origin:{...positions.get(id)!},moved:false,pointer:event.pointerId};b.setPointerCapture(event.pointerId);});
    b.addEventListener('pointermove',event=>{if(!drag||drag.id!==id)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(Math.hypot(dx,dy)<5&&!drag.moved)return;drag.moved=true;cancelAnimationFrame(frame);renderVersion++;get('[data-pulse-layer]').replaceChildren();const margin=b.offsetWidth/2+2;const point={x:Math.min(width-margin,Math.max(margin,drag.origin.x+dx)),y:Math.min(height-(compact?52:76),Math.max(compact?20:45,drag.origin.y+dy))};positions.set(id,point);target.set(id,point);draw();});
    const release=()=>{if(!drag||drag.id!==id)return;suppressClick=drag.moved;if(drag.moved)status.textContent=byId.get(id)!.title+' moved. Its connections stay attached.';drag=null;};
    b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);
    b.addEventListener('pointerenter',()=>{if(drag)return;const near=new Set(edges.filter(e=>e.a===id||e.b===id).flatMap(e=>[e.a,e.b]));nodeButtons.forEach((el,n)=>{el.classList.toggle('is-neighbor',near.has(n));el.classList.toggle('is-dimmed',!near.has(n)&&!path.includes(n));});edgeElements.forEach((el,i)=>{el.classList.toggle('is-near',edges[i].a===id||edges[i].b===id);el.classList.toggle('is-muted',edges[i].a!==id&&edges[i].b!==id&&!inPath(edges[i].a,edges[i].b));});});
    b.addEventListener('pointerleave',()=>{nodeButtons.forEach(el=>el.classList.remove('is-neighbor','is-dimmed'));edgeElements.forEach(el=>el.classList.remove('is-near','is-muted'));});
  });
  room.dataset.ready='true';render(false,false);
  let resizeFrame=0;new ResizeObserver(()=>{if(Math.abs(stage.clientWidth-width)<1&&Math.abs(stage.clientHeight-height)<1)return;cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>layout(false));}).observe(stage);
  new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)get('[data-pulse-layer]').replaceChildren();}).observe(stage);
}
