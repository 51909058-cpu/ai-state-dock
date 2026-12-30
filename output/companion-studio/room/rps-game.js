// One short, silent round. Gesture order is also physical key order.
// The resident commits before any player input. Only revealed rounds count.
const rps=(()=>{
 const names=['石头','剪刀','布'],weights={
   gpt:[34,33],deepseek:[40,25],claude:[30,30],gemini:[25,25],grok:[50,30],
   kimi:[34,33],glm:[34,33],qwen:[25,45],doubao:[30,25],minimax:[20,50]
 };
 const lines={
  "gpt": {
    "开局": "好啊，来一局？别趁机偷看我手势。",
    "赢": "承让。……咳，龙尾晃一下纯属巧合。",
    "输": "这回算你眼快。我收好折鹤，再来一把？",
    "平": "哎呀，撞手了。看来你我挺有默契的。",
    "彩蛋": "三局打完啦，刚才那手我确实挺得意。"
  },
  "deepseek": {
    "开局": "来来来，看我这波稳赢起手式！",
    "赢": "哈哈稳住！这把够不够添勺卤肉汁？",
    "输": "手滑手滑！鱼鳍太短没收住，不算！",
    "平": "咦？你是不是偷偷复制我的出招表？",
    "彩蛋": "行吧，今天这波算你克制大肥鱼……",
    "装扮_DSH": "工具卷齐活，猜拳照样先做个最小验证。",
    "装扮_礼服": "礼服袖子太长挡手啦！这局得重来。"
  },
  "claude": {
    "开局": "一二三，同时落手。可别慢半拍呀。",
    "赢": "合作愉快。这一局的节奏我拿捏住了。",
    "输": "有意思，我记下规律了，下局再试试？",
    "平": "刚好打平。像两页纸对得齐齐整整。",
    "彩蛋": "你连出两次一样的，我可记在心上啦。"
  },
  "gemini": {
    "开局": "喵呜，准备好没？我的爪爪要出招咯！",
    "赢": "耶！极其漂亮！快给我盖颗大金星！",
    "输": "呜哇，扑空啦！再让我试一次嘛！",
    "平": "碰上啦！这下刚好击了个猫爪掌！",
    "彩蛋": "我才不是只会出布！下次……换半只爪？",
    "装扮_睡衣": "星光晃得我出慢了，刚好跟你撞上掌！"
  },
  "grok": {
    "开局": "放马过来，本小姐可不兴让着你。",
    "赢": "哼，赢得干脆利落！服不服气？",
    "输": "作弊！刚才小蝙蝠挡住本小姐视线了！",
    "平": "居然敢跟我撞同一手？再来，分胜负！",
    "彩蛋": "……这把算你侥幸，下回别想赢本小姐！"
  },
  "kimi": {
    "开局": "跟着三拍来，别抢在落音之前呀。",
    "赢": "嗯，这拍落得刚好。",
    "输": "你比我的节拍快了半步，算你赢。",
    "平": "同一拍，听起来像小小的合奏。",
    "彩蛋": "这三局的顺序我记进谱夹背面啦。"
  },
  "glm": {
    "开局": "小狐狸登记开局，不许中途改手哦。",
    "赢": "胜负已入档，本局结果盖章生效！",
    "输": "哇，失算了……这笔先记在待复盘栏。",
    "平": "打平！按规定不算分，重填一格。",
    "彩蛋": "刚才连出两回了，按规矩该换一项。"
  },
  "qwen": {
    "开局": "来切磋一局？熟客可没说能赢本小姐。",
    "赢": "承让啦，熟客份的奶茶先记我账上。",
    "输": "哎呀失手了！三局两胜才算数，可好？",
    "平": "撞手了？那这一把暂且记个平账。",
    "彩蛋": "行吧，这两局算我得意，下回请你喝。"
  },
  "doubao": {
    "开局": "最公平最直白的一局！一二三——出！",
    "赢": "耶！今日欧气满格，这一把我拿下啦！",
    "输": "哎哟喂！刚才肯定是我数拍子分心了！",
    "平": "哇咱俩神同步！这默契没谁啦！",
    "彩蛋": "连平两把！要不直接算咱俩一起赢？"
  },
  "minimax": {
    "开局": "机位就绪！倒数三拍，准备亮拳！",
    "赢": "咔嚓！绝杀镜头，这帧直接进正片！",
    "输": "卡！这条算 NG，我得重摆个手势！",
    "平": "哇同框了，刚好凑成一张双人定格！",
    "彩蛋": "第三局啦，这可算本场的压轴彩蛋！"
  }
};
 const history=new Map();
 let generation=0;
 const counter=x=>(x+2)%3;
 function pick(id,h){
   const {npc,player,samePlayer,sameNpc,result}=h;
   if(id==='glm'&&sameNpc>=2)return (npc+1+Math.floor(Math.random()*2))%3;
   if(id==='claude'&&samePlayer>=2&&Math.random()<.6)return counter(player);
   if(id==='gpt'&&result==='赢'&&Math.random()<.4)return counter(npc);
   if(id==='deepseek'&&result==='输'&&Math.random()<.25)return player;
   if(id==='kimi'&&npc!=null)return Math.random()<.25?(npc+1)%3:Math.floor(Math.random()*3);
   const [rock,cut]=weights[id],n=Math.random()*100;
   return n<rock?0:n<rock+cut?1:2;
 }
 const outcome=(npc,player)=>npc===player?'平':counter(player)===npc?'赢':'输';
 function start(c){
   const id=c.s.id,key=rosterKey(c.s),h=history.get(key)||{};
   c.round={id,key,h,generation,npc:pick(id,h),phase:'pick',plan:roomPlan()};
   c.text=c.skin==='dsh'?lines[id].装扮_DSH:lines[id].开局;
 }
 function choose(c,move,t){
   const q=c.round;
   if(q.phase!=='pick'||!Number.isInteger(move)||move<0||move>2||t>=c.end)return false;
   q.player=move;q.phase='beat';q.reveal=t+900;c.end=q.reveal+2550;
   c.text='石头、剪刀、布！';
   return true;
 }
 function tick(c,t){
   const q=c.round;
   if(q.phase!=='beat'||t<q.reveal)return;
   const {id,h,player,npc}=q,result=outcome(npc,player);
   q.phase='result';q.result=result;
   // outcome() is from the resident's perspective. The journal is yours.
   dailyJournal.record(result==='输'?'win':result==='赢'?'loss':'draw');
   residentLife.signal(deskPersona(c.s),result==='赢'?'rpsWin':result==='输'?'rpsLose':'draw');
   const repeat=result===h.result,count=(h.count||0)+1;
   history.set(q.key,{npc,player,result,count,samePlayer:player===h.player?h.samePlayer+1:1,
     sameNpc:npc===h.npc?h.sameNpc+1:1});
   const extra={
     gpt:count===3,deepseek:repeat&&result==='输',claude:h.samePlayer>=2,
     gemini:result==='输'&&npc===2,grok:repeat&&result==='输',kimi:count===3,
     glm:h.sameNpc>=2,qwen:repeat&&result==='赢',doubao:repeat&&result==='平',minimax:count===3
   };
   const l=lines[id];
   c.text=c.skin==='gemini-starlight'&&result==='平'?l.装扮_睡衣:
     c.skin==='deepseek-amber'&&result==='输'?l.装扮_礼服:
     extra[id]?l.彩蛋:l[result];
 }
 // Closed paths instead of platform-specific emoji. Dark rims survive JPEG.
 const signs=[
   'M-10 2V-4Q-10-9-5-7Q-2-11 1-8Q5-10 6-6Q11-7 11-2V4Q10 11 0 11Q-8 11-10 2Z M-5-7V-3 M1-8V-3 M6-6V-2 M-10 0Q-8-4 1-2Q4 2-3 3',
   'M-8 2Q-9-3-5-3L-9-11Q-9-15-5-13L0-5L4-13Q9-15 8-10L5-2Q11-2 9 5Q8 11 0 11Q-8 11-8 2Z M-5-3L2 0Q4 4-3 3 M5-2Q0-1 4 3',
   'M-8 5L-13-2Q-13-6-10-5L-6-1L-8-10Q-7-14-4-11L-2-4L-2-13Q0-16 2-13L2-4L4-11Q7-13 8-10L6-2L9-7Q13-8 12-4L9 5Q7 11 0 11Q-6 11-8 5Z M-6-1Q-1 0 0 5'
 ].map(s=>new Path2D(s));
 function hand(x,i,size){
   g.save();g.translate(x,0);g.scale(size,size);
   g.lineJoin=g.lineCap='round';g.lineWidth=1.65;g.strokeStyle='#502f3d';g.fillStyle='#ffda8b';
   g.fill(signs[i]);g.stroke(signs[i]);g.restore();
 }
 function paint(c,t){
   const q=c.round,done=q.phase==='result',beat=q.phase==='beat';
   const x=Math.max(89,Math.min(WIDTH-89,c.s.drawnX)),y=Math.max(24,c.s.drawnTop-27);
   g.save();g.translate(x,y);g.textAlign='center';g.textBaseline='middle';
   const width=done?168:128;
   rect(g,-width/2,-20,width,40,17,'#292337f5','#ffdc90',1.6);
   g.font='bold 13px "Microsoft YaHei",sans-serif';g.fillStyle='#fff4d8';
   if(done){
     g.fillText('你',-68,0);hand(-44,q.player,1);
     g.fillText('她',68,0);hand(44,q.npc,1);
     g.fillStyle=q.result==='输'?'#90efcb':'#ffe2aa';
     g.fillText(({赢:'你输了',输:'你赢了',平:'平局'})[q.result],0,0);
   }else{
     const age=beat?t-q.reveal+900:t-c.at,period=beat?300:420;
     const phase=Math.floor(age/period)%3;
     for(let j=0;j<3;j++){
       g.globalAlpha=phase===j?1:.46;
       hand(-44+j*30,j,j===phase?1.05+.15*Math.sin(Math.PI*(age%period)/period):.72);
     }
     g.globalAlpha=1;g.fillStyle='#fff4d8';
     g.fillText(beat?3-phase:Math.ceil((c.end-t)/1000)+'s',45,0);
   }
   g.restore();
 }
 return {start,choose,tick,paint,pick,outcome,names,get generation(){return generation},reset(){history.clear();generation++}};
})();
