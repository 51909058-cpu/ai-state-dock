// Display workers opt in only via the local preview service.
const bayQuery=new URLSearchParams(location.search);
const enableBayStation=false;
let baySeatMode=enableBayStation&&(location.pathname==='/studio/preview'||location.protocol==='file:')&&
  bayQuery.get('display')!=='1'&&bayQuery.get('bay')==='1';
let baySeat;

function mountBayEntry(){
  if(!enableBayStation)return;
  if(displayWorker||(!previewOnly&&location.protocol!=='file:'))return;
  const entry=document.querySelector('#bay-entry');
  entry.hidden=false;
  if(baySeatMode)entry.textContent='返回常规工作间';
  entry.onclick=()=>{
    const url=new URL(location.href);
    if(baySeatMode)url.searchParams.delete('bay');
    else url.searchParams.set('bay','1');
    location.assign(url);
  };
}

async function openBaySeat(loadImage){
  const plate=document.createElement('canvas');
  plate.width=800;plate.height=480;
  const patches=new Map();
  const base=await loadImage(BAY_SEAT.base);
  await Promise.all(Object.entries(BAY_SEAT.patches).map(async ([id,patch])=>{
    if(patch)patches.set(+id,[await loadImage(patch[2]),patch[0],patch[1]]);
  }));
  baySeat={plate,base,patches,driver:createBayDriver(BAY_SEAT),ticks:0};
  if(displayWorker)return;
  document.body.classList.add('bay-station');
  document.querySelector('#bay-controls').hidden=false;
  document.querySelector('#pace-setting').hidden=true;
  roomControl.disabled=true;
  skyControl.value='morning';
  applyRoster(['deepseek'],true);
  const [character,state]=controls.children[0].querySelectorAll('select');
  character.disabled=true;
  function change(value){
    if(demoStart!==null)setDemo(false);
    state.value=value;
    state.dispatchEvent(new Event('change'));
  }
  for(const button of document.querySelectorAll('[data-bay]')){
    button.onclick=()=>change(button.dataset.bay);
  }
  change('coding');
}

function baySeatPlate(dt){
  const seat=baySeat,driver=seat.driver;
  seat.ticks+=dt*24;
  while(seat.ticks>=1){driver.step();seat.ticks--;}
  const id=BAY_SEAT.seq[driver.f];
  if(id!==seat.last){
    const ctx=seat.plate.getContext('2d');
    ctx.drawImage(seat.base,0,0);
    const patch=seat.patches.get(id);
    if(patch)ctx.drawImage(...patch);
    seat.last=id;
  }
  return seat.plate;
}

function syncBaySeat(slot,state){
  const seat=baySeat;
  const signal=WORK.has(state)?'busy':state==='expired'?'offline':
    ['waiting','error','done'].includes(state)?state:'idle';
  if(signal!==seat.driver.state){
    seat.driver.accept({source:'deepseek',state:signal,text:modes[state][0],priority:0,ts:seat.driver.ts+1});
  }
  if(seat.status!==state){
    for(const button of document.querySelectorAll('[data-bay]')){
      button.setAttribute('aria-pressed',String(state===button.dataset.bay));
    }
    seat.status=state;
  }
  // The film uses the physical 800×480 plate. Studio hit testing uses 960×576.
  const x=WIDTH/800,y=HEIGHT/480,key=rosterKey(slot);
  slot.drawnX=193*x;slot.drawnTop=155*y;slot.drawnBottom=331*y;
  slot.drawnHeight=slot.drawnBottom-slot.drawnTop;
  hitAreas.push({key,x:145*x,y:158*y,width:99*x,height:173*y},
                {key,x:105*x,y:266*y,width:54*x,height:49*y});
}

const baySend=document.querySelector('#bay-send');
function showBaySwitch(active){
  if(!enableBayStation){baySend.hidden=true;return;}
  baySend.hidden=!active&&!baySeatMode;
  baySend.textContent=active?'恢复常规房间投送':'投送海湾工位';
  baySend.setAttribute('aria-pressed',String(active));
}
async function sendBay(value){
  const r=await fetch('/studio/preview/bay',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(value||{enabled:false}),signal:AbortSignal.timeout(3000)});
  if(!r.ok)throw Error('bay sync');
}
function mountBaySync(){
  const note=document.querySelector('#bay-note');
  let busy=false,last;
  async function sync(toggle=false){
    if(busy)return;
    busy=baySend.disabled=true;
    try{
      const r=await fetch('/studio/preview/settings-v2',{cache:'no-store',signal:AbortSignal.timeout(3000)});
      const data=await r.json();
      if(!('bay' in data))throw Error('old');
      let current=data.bay;
      const next={state:baySeat.status||slots[0].state,sky:skyControl.value};
      if(toggle){
        current=current?null:next;
        await sendBay(current);
      }else if(current&&last&&JSON.stringify(next)!==last){
        await sendBay(next);
      }else if(current&&(!last||current.state!==next.state||current.sky!==next.sky)){
        if(demoStart===null)setResidentState(slots[0],current.state);
        skyControl.value=current.sky;
        next.state=current.state;next.sky=current.sky;
        renderControls();
      }
      last=JSON.stringify(next);
      showBaySwitch(!!current);
      note.textContent=current?(data.displaying?'后台投送中 · 关掉本页仍保留工位':'已选择海湾工位 · 等待后台启动'):'本页模拟 · 不改变常用房间';
    }catch{note.textContent='投送服务未就绪，请重新启动测试托盘';}
    finally{busy=baySend.disabled=false;}
  }
  baySend.onclick=()=>sync(true);
  sync();setInterval(()=>sync(),550);
}
