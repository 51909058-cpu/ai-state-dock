labQuiet(){nextPair=Infinity},
labReset(){
 cool.clear();seenWindow.clear();prop=duet=null;nextPair=Infinity;
},
labPair(i){
 const script=duets.scripts[i];
 duet={a:slots[0],b:slots[1],script,at:now,end:now+duets.replyDelayMs+duets.displayDurationMs};
},
labWeather(s,k){bubble(s,'weather',weather.lines[title(s)][k],4200)},
labTea(s){bubble(s,'spoon',extras.claudeDressIdleLine)},
labCalm(s){bubble(s,'calm',events.angryCooldown[title(s)])},
