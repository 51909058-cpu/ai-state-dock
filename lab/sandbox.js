// Page-local storage & calendar, independent of the main room and system clock.
const labMemory=new Map();
const localStorage={getItem:k=>labMemory.get(k)??null,setItem:(k,v)=>labMemory.set(k,String(v)),removeItem:k=>labMemory.delete(k)};
let labOffset=0;
function setLabTime(date){labOffset=+date-window.Date.now()}
setLabTime(new window.Date(2026,11,16,14));
const Date=class extends window.Date{
 constructor(...args){super(...(args.length?args:[Date.now()]))}
 static now(){return window.Date.now()+labOffset}
};
