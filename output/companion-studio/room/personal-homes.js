// Trace painted features in the 800×480 preview. Anchors, aisles and furniture
// footprints use the common survey coordinates in anchors.json.
const homeSurvey={
 glm:{
   lamp:[292,60],fill:[121,47],box:[5,49,284,230],vista:'town',
   glass:[[[166,66],[236,81],[236,282],[187,282],[187,252],[166,246]],
     [[46,76],[144,50],[144,159],[47,167]],[[250,92],[294,87],[294,217],[250,212]]]
 },
 qwen:{
   lamp:[306,51],fill:[687,45],box:[321,12,394,173],vista:'bamboo',
   glass:[[[510,109],[535,57],[541,35],[692,9],[692,194],[511,175]],
    [[327,80],[461,80],[463,146],[328,146]]]
 },
 kimi:{
   lamp:[117,217],fill:[590,151],box:[268,0,398,212],vista:'roofs',
   glass:[[[269,80],[324,0],[663,0],[593,116],[578,199],[541,203],[520,149],
     [493,176],[500,206],[446,206],[429,143],[487,90],[492,72],[481,65],
     [366,151],[374,168],[411,149],[389,208],[312,206],[300,165],[279,162]]]
 },
 grok:{
   lamp:[715,182],fill:[423,213],box:[89,36,163,172],vista:'roofs',
   glass:[[[117,76],[133,69],[147,83],[147,140],[117,144]],[[155,82],[179,72],[179,140],[155,138]],
      [[187,81],[206,70],[209,81],[209,144],[187,140]],[[215,82],[239,74],[240,140],[215,144]]],
   near:[[331,[[109,234],[120,229],[134,231],[144,238],[147,249],[145,277],[140,301],[132,305],[128,281],[116,279]]],
      [331,[[197,229],[207,226],[228,229],[237,233],[237,242],[233,251],[235,276],[236,296],[225,298],[222,269],[222,255],[201,252]]]]
 },
 doubao:{
   lamp:[684,171],fill:[376,87],box:[0,0,800,176],vista:'garden',
   glass:[[[258,68],[350,68],[350,106],[258,106]],[[309,29],[343,28],[346,57],[309,57]],
    [[700,76],[741,74],[753,96],[745,168],[704,151]],[[85,52],[105,32],[155,42],[150,112],[130,110]]],
   // The red pop filter physically overlaps the top right of the display.
   screen:[[568,196],[654,196],[653,204],[655,214],[660,219],[666,221],[672,220],[672,252],[568,252]]
 },
 minimax:{
   lamp:[234,116],fill:[597,76],box:[0,0,240,84],vista:'town',
   // Rain falls on the high studio windows, never on the cyclorama.
   glass:[[[0,0],[65,24],[65,65],[0,47]],[[78,27],[109,39],[109,59],[78,55]],
     [[158,33],[229,68],[228,77],[158,76]]],
   // Foreground lenses and tripod are also excluded from the walk polygon.
   near:[[470,[[0,178],[105,178],[125,188],[183,176],[183,235],[122,216],[70,226],[99,287],[158,442],[127,448],[88,356],[55,437],[0,477]]],
     [430,[[712,222],[744,220],[744,208],[780,210],[800,218],[800,416],[749,382],[758,350],[707,348],[699,332],[717,310]]]]
 }
};
const surveyPoint=([x,y])=>[x*ROOM_ANCHORS.master[0]/800,y*ROOM_ANCHORS.master[1]/480];
for(const [key,site] of Object.entries(homeSurvey)){
 const art='layout-v2-'+key,r=ROOM_ANCHORS.rooms[key];
 const [x,y,w,h]=site.box;
 const layout={art,lamp:surveyPoint(site.lamp),fillLamp:surveyPoint(site.fill),
   window:[...surveyPoint([x,y]),...surveyPoint([w,h])],vista:site.vista,panes:site.glass.map(p=>p.map(surveyPoint)),
   obstacles:r.blocks,foreground:(site.near||[]).map(([z,p])=>[surveyPoint([0,z])[1],p.map(surveyPoint)])};
 if(site.screen)layout.monitorMasks=[site.screen.map(surveyPoint)];
 soloLayouts[key]=layout;
 walkableGround[art]=[r.ground];
}
