// node output/companion-studio/tests/life-collection.cjs [room.html]
// Exercise the real buttons, scene hit targets, RPS and local ledger offline.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const file=path.resolve(process.argv[2]||path.join(__dirname,'../room/AI-2.5D-工作间.html'));
const url=pathToFileURL(file).href;
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true});
  try{
    const p=await browser.newPage({offline:true,viewport:{width:1360,height:900}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',req=>{if(/^https?:/i.test(req.url()))errors.push('unexpected network request')});
    await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
    async function open(lang){
      await p.goto(url+'?lang='+lang,{timeout:60000});
      await p.waitForSelector('#stage[data-ready=true]',{timeout:45000});
    }
    await open('zh');
    const summary=await p.evaluate(()=>{
      let now=performance.now(),checks=0;
      Object.defineProperty(performance,'now',{value:()=>now});
      const check=(ok,label)=>{if(!ok)throw Error(label);checks++};
      const frame=(delay=60)=>renderAt(now+=delay);
      const button=k=>document.querySelector('[data-lc="'+k+'"]');
      const tap=k=>{
        const b=button(k);
        if(!b||b.disabled)throw Error('no available control '+k);
        b.click();
      };
      const place=ids=>{
        loadSlotOutfits({});loadOutfits({});
        applyRoster(ids,true);
        for(const s of slots)if(s.id)setResidentState(s,'idle');
        frame();frame();
        return slots[0];
      };
      const games={
        gpt(){for(let n=0;n<3;n++)tap('fold')},
        claude(i){tap('word'+[1,2,0,1][i])},
        deepseek(i){
          tap('pick'+(i&1));
          if((button('egg').getAttribute('aria-pressed')==='true')!==(i>1))tap('egg');
          tap('serve');
        },
        dsh(){
          for(let k=0;k<3;k++)if(button('lamp'+k)?.getAttribute('aria-pressed')==='false')tap('lamp'+k);
        },
        gemini(){
          for(let n=0;n<5;n++)document.querySelector('.lc-light').click();
        },
        glm(){tap('sweet2');tap('sweet0');tap('sweet1');tap('sweet2')},
        qwen(i){tap('pick'+[0,1,2].find(k=>button('pick'+k).textContent==='凉天秋风'[i]))},
        kimi(i){
          for(const k of [[0,1,2],[2,0,2],[1,2,0],[0,1,0,2]][i])tap('note'+k);
        },
        grok(i){
          let left=[4,5,7,8][i];
          while(left>0){tap('pick'+(Math.min(3,left)-1));left-=3}
        },
        doubao(){for(const k of [1,2,0,2,0])tap('press'+k)},
        minimax(){for(const k of [3,0,1,2,3])tap('shot'+k)}
      };
      const ids=Object.keys(games);
      for(const id of ids){
        const slot=place([id]);
        check(deskPersona(slot)===id,'wrong persona '+id);
        slot.message={text:'private-collection-sentinel'};
        lifeBook.open(id,'play');
        for(let k=0;k<4;k++){
          tap('piece'+k);
          games[id](k);
          check(button('redo')&&residentLife.collect(id,'private',0)===k+1,id+' complete '+k);
          check(residentLife.collect(id,'pieces',0)===(2<<k)-1,id+' stamp '+k);
          tap('piece'+k);
          check(document.querySelector('.lc-hint').textContent.startsWith('“'),id+' keepsake text');
        }
        check(residentLife.snapshot(id).games===4,id+' double award on read');
        check(residentLife.collect(id,'match',0)===0,id+' match must be opt-in');
      }
      // Fixed shuffle leaves the 4 pairs at k and k+4.
      const rng=Math.random;
      Math.random=()=>.999;
      tap('match');
      tap('card0');tap('card1');
      check(document.querySelectorAll('.lc-face').length===2,'mismatch not visible');
      tap('card0');
      check(document.querySelectorAll('.lc-face').length===1,'mismatch did not clear');
      tap('card4');
      for(let k=1;k<4;k++){tap('card'+k);tap('card'+(k+4))}
      check(document.querySelectorAll('.lc-pair:disabled').length===8,'matching deck');
      tap('deal');
      check(residentLife.collect('minimax','match',0)===1,'match reset must not award');
      Math.random=()=>0;
      const rooms=[...ids.map(id=>[id]),['gpt','glm'],['gpt','glm','claude','gemini']];
      for(const list of rooms){
        const s=place(list),id=list[0],before=residentLife.collect(id,'seek',0);
        const sofas=Object.entries(roomPlan().anchors.seats).filter(([,site])=>site.role==='sofa');
        for(const [index,slot] of slots.entries())if(slot.id){
          const node=sofas[index][0],[x,y]=POINTS[node];
          Object.assign(slot.position,{node,goal:node,x,y,sit:1,path:[],activity:'rest',direction:'front',
            facing:1,testingActivity:true,lastState:'idle',nextAt:1e7});
        }
        frame();
        lifeBook.open(id,'play');tap('seek');tap('seekStart');
        const marker=button('spot-rest').style;
        check(!residentAt(WIDTH*parseFloat(marker.left)/100,HEIGHT*parseFloat(marker.top)/100),
          id+' search marker covers seated resident');
        tap('spot-rest');
        check(residentLife.collect(id,'seek',0)===before,'wrong answer counted');
        const desk=roomTargets(s).find(p=>p.action==='pcgame'&&p.show);
        check(lifeCollection.tap(desk.cx,desk.cy),id+' desk');
        check(!lifeCollection.tap(desk.cx,desk.cy)&&!s.directive,id+' double tap');
        check(residentLife.collect(id,'seek',0)===before+1,id+' missing cookie');
        tap('seekClose');
      }
      Math.random=rng;
      const s=place(['gpt']);
      for(const state of ['waiting','error','coding','done','expired','unknown']){
        lifeBook.open('gpt','play');tap('seek');tap('seekStart');
        check(!!button('seekClose'),'search not started '+state);
        setResidentState(s,state);frame();
        check(!document.querySelector('.lc-search'),'search should yield to '+state);
        lifeBook.open('gpt','play');tap('seek');tap('seekStart');
        check(!document.querySelector('.lc-search'),'search should stay disabled for '+state);
        setResidentState(s,'idle');frame();
      }
      const r=place(['grok']);
      Object.assign(r.position,{lastState:'idle',activity:'pause',path:[],node:'south',goal:'south',
        x:POINTS.south[0],y:POINTS.south[1],sit:0,nextAt:1e8,testingActivity:true});
      selectedResident=rosterKey(r);
      frame(4200);
      for(const playerWins of [true,true,true,false]){
        lifeBook.open('grok','play');tap('rps');tap('rpsStart');
        const q=livingPlus.current?.round;
        check(q?.phase==='pick','missing live RPS');
        livingPlus.playKey((q.npc+(playerWins?2:1))%3);
        frame(930);frame(2600);frame(700);
      }
      const result=residentLife.snapshot('grok');
      check(result.playerBest===3&&result.playerStreak===0&&result.streak===1&&result.best===1,'RPS perspective');
      lifeBook.open('grok','play');tap('rps');
      check(document.querySelector('.lc-record').textContent.includes('最长连胜 3'),'streak display');
      const value=localStorage.getItem('qiguang.life.v1');
      check(value&&!value.includes('private-collection-sentinel'),'leaked task');
      for(const id of ids){
        const data=JSON.parse(value).residents[id].collection;
        check(Object.keys(data).sort().join(',')==='match,pieces,private,seek','invalid schema');
        check(Object.values(data).every(Number.isSafeInteger),'non-numeric collection');
      }
      return {checks,residents:ids.length,keepsakes:ids.length*4,rooms:rooms.length};
    });
    await open('en');
    await p.setViewportSize({width:360,height:780});
    assert.equal(await p.evaluate(()=>{
      applyRoster(['qwen'],true);
      renderAt(performance.now());
      lifeBook.open('qwen','play');
      return residentLife.collect('qwen','pieces',0);
    }),15);
    const control=k=>p.locator('[data-lc="'+k+'"]');
    assert.equal(await control('match').innerText(),'Match');
    await control('piece0').click();
    await control('redo').click();
    await p.locator('.lc-stage button').filter({hasText:/^room$/}).click({timeout:4000});
    assert.equal(await p.locator('.lc-notice').innerText(),'Added to your shelf');
    assert.ok(await p.evaluate(()=>document.querySelector('.lc').scrollWidth<=document.querySelector('.lc').clientWidth+1));
    await p.evaluate(()=>{
      residentLife.clear('qwen');
      applyRoster(['gpt'],true);
      renderAt(performance.now());
      lifeBook.open('gpt','play');
      Math.random=()=>0;
    });
    assert.equal(await p.evaluate(()=>residentLife.collect('qwen','pieces',0)),0);
    await p.setViewportSize({width:1360,height:900});
    await control('seek').click();await control('seekStart').click();
    await control('spot-rest').focus();await p.keyboard.press('Enter');
    assert.match(await p.innerText('.lc-clue span[role=status]'),/Try again/);
    const pt=await p.evaluate(()=>{
      const b=canvas.getBoundingClientRect(),p=roomTargets(slots[0]).find(p=>p.show&&p.action==='pcgame');
      return [b.left+(p.x+p.w*.14)/WIDTH*b.width,b.top+p.cy/HEIGHT*b.height];
    });
    await p.mouse.click(...pt);
    assert.match(await p.innerText('.lc-clue span[role=status]'),/Cookie found/);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.lc-search').count(),0);
    assert.deepEqual(errors,[]);
    console.log({...summary,locales:2,input:['pointer','keyboard']});
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
