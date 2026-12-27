// Run the real display and panel handlers with a simulated service and four residents.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const room = path.resolve(__dirname,'../output/companion-studio/room');
const replies = [], calls = [], selections = [];
const page = vm.createContext({
  AbortSignal, performance, queueMicrotask,
  document: {
    querySelector: () => ({ setAttribute(){} }),
    createElement: () => ({ getContext(){}, toBlob(cb){ cb({size:1024}); } })
  },
  async fetch(url){
    calls.push(url);
    const response = replies.shift();
    return {status:response.status || 200, ok:!response.status, json:async()=>response};
  },
  previewOnly:false, liveMode:true, connected:true, realtimeTrial:false, demoStart:null,
  replayServer:false, apartment:'quad', skyControl:{value:'day'}, WIDTH:800,
  slots:[...'ABCD'].map((id,i)=>({id,drawnX:i*100})),
  roomPlan:()=>4, rosterKey:s=>s.id, selectedResident:'A', livingPlus:{},
  residentAt:()=> 'A', refreshPresence(){}, renderAt(){},
  chooseResident(key){ page.selectedResident=key; selections.push(key); }
});
const run = code => vm.runInContext(code,page);
for(const file of ['panel-input.js','display.js']){
  run(fs.readFileSync(path.join(room,file),'utf8'));
}
run('mirrorFrame=()=>[]');

async function check(){
  replies.push({publisher:'owner',key:''});
  await page.beginDisplay();
  const one={sequence:10,action:'next',event_id:1};
  const two={...one,event_id:2};
  // First WebSocket message beats its frame receipt. The second comes after it.
  assert.equal(page.queueDisplayInput(one),false);
  replies.push({sequence:10,touches:[]});
  await page.captureDisplay(100,[]);
  assert.equal(page.queueDisplayInput(two),true);
  replies.push({sequence:11,touches:[one,two]});
  await page.captureDisplay(200,[]);
  assert.deepEqual(selections,['B','C']);

  // Reverse delivery order, same exact coordinates twice.
  const finger={sequence:11,x:100,y:80,event_id:3}, again={...finger,event_id:4};
  replies.push({sequence:12,touches:[finger,again]});
  await page.captureDisplay(300,[]);
  assert.equal(page.queueDisplayInput(finger),false);
  assert.equal(page.queueDisplayInput(again),false);
  assert.deepEqual(selections,['B','C','A','A']);
  const legacy={sequence:12,action:'next'};
  assert.equal(page.queueDisplayInput(legacy),true);
  assert.equal(page.queueDisplayInput(legacy),false);

  // A missed lease may recover after a restart. A live peer blocks further retries.
  replies.push({status:409},{publisher:'restored',key:''});
  await page.captureDisplay(400,[]);
  assert.equal(run('displaySession'),'restored');
  replies.push({status:409},{status:409});
  await page.captureDisplay(500,[]);
  assert.equal(run('displayConflictBlocked && !displayWanted && !displaySession'),true);
  const count = calls.length;
  await page.captureDisplay(600,[]);
  assert.equal(calls.length,count);
  assert.equal(page.queueDisplayInput(one),false);
  assert.equal(run('pendingDisplayInputs.length'),0);
  console.log('PASS identical presses, both delivery orders, legacy events, recovery, conflict stop');
}
check().catch(error=>{console.error(error);process.exitCode=1;});
