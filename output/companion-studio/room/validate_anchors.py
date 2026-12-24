"""Build-time checks for coordinates in room paintings. No browser required."""
import json
from math import isfinite,dist
from pathlib import Path

def unique(pairs):
    result = {}
    for k,v in pairs:
        if k in result:
            raise ValueError(f"Duplicate anchor field {k!r}")
        result[k] = v
    return result

def load_anchors(path):
    model = json.loads(path.read_text(encoding="utf-8-sig"),object_pairs_hook=unique)
    prefix = "anchors"
    def check(condition, message):
        if not condition:
            raise ValueError(f"{prefix} / {message}")

    def positive(x):
        return type(x) in (int,float) and isfinite(x) and x>0

    def point(v, label):
        check(isinstance(v,list) and len(v)>=2 and all(positive(n) for n in v)
              and v[0] < width and v[1] < height, f"Invalid {label} {v}")

    def screen(v):
        point(v,"screen")
        check(len(v)==4 and v[0]+v[2]<=width and v[1]+v[3]<=height, "Screen outside painting")

    check(model.get("version")==1 and model["master"]==[1619,971], "Wrong master scale")
    width,height=model["master"]
    check(set(model["rooms"])=={"courtyard","attic","bay","gemini","glm","qwen","kimi","grok","doubao","minimax","duo","quad"},"Room set changed")
    for name,r in model["rooms"].items():
        prefix = name
        capacity={"duo":2,"quad":4}.get(name,1)
        seats,stations=r["seats"],r["stations"]
        check({k for k,v in seats.items() if v["role"]=="desk"}=={f"desk{i}" for i in range(capacity)},"Desk assignments")
        check("seat0" in seats and {"water","south"} <= stations.keys(),"Missing required site")
        points=r["waypoints"].copy()
        used=set()
        cuts=set()
        check(not r["targets"].keys() & (seats.keys() | stations.keys() | points.keys()),"Ambiguous target")
        for k,v in {**seats,**stations}.items():
            prefix=f"{name}/{k}"
            check(k not in points and not (k in seats and k in stations),"Ambiguous destination")
            point(v["floor"],"floor")
            check(len(v["floor"])==2,"Expected one floor point")
            points[k]=v["floor"]
            actions=set(v["actions"])
            check(actions and len(actions)==len(v["actions"]),"Action list")
            if "backCut" in v:
                check(type(v["backCut"]) is int and v["backCut"]>=0,"Invalid chair cut")
                check(v["backCut"] not in cuts,"Duplicate chair cut")
                cuts.add(v["backCut"])
            if "surface" in v:
                point(v["surface"],"surface")
                check(len(v["surface"])==(3 if v.get("role")=="desk" else 2),"Surface dimensions")
            if k in stations:
                check(not actions & used,"Ambiguous standing action")
                check("signature" in actions or "surface" in v,"Missing interaction surface")
                used.update(actions)
                continue
            point(v["support"],"support")
            check(len(v["support"])==2,"Expected one cushion point")
            if name=="courtyard" and k=="desk0":
                point(v.get("entry"),"side approach")
                check(dist(v["floor"],v["entry"])<105 and dist(v["entry"],v["support"])<205, "Pearl side entry")
            elif name=="bay" and k=="desk0":
                point(v.get("entry"),"side approach")
                check(dist(v["floor"],v["entry"])<132 and dist(v["support"],v["entry"])<185 and v["entry"][0]<v["floor"][0]-40,"Bay side entry")
            else:
                check(dist(v["support"],v["floor"])<185,"Seat too far from feet")
            check(v["view"] in {"left","right","front","back","desk-left","desk-right","away-right","away-left"},"Seat direction")
            check(v["layer"] in {"profile","cushion","armrest","side","table","backrest","stool"},"Visibility")
            check(.5<v["pivot"]<=1,"Sprite registration")
            if "backrest" in v:
                parts=v["backrest"]
                check(isinstance(parts,list) and len(parts)>0,"Empty backrest")
                for part in parts:
                    check(isinstance(part,list) and len(part)>=3,"Backrest polygon")
                    for xy in part:
                        point(xy,"backrest vertex")
                        check(len(xy)==2 and dist(xy,v["support"])<220,"Backrest outside chair")
                    area=sum(x*b-y*a for (x,y),(a,b) in zip(part,part[1:]+part[:1]))
                    check(abs(area)>1,"Degenerate backrest")
                if v["layer"]=="profile":
                    check(len(parts)>=3,"Missing spindle gaps")
            if name=="bay" and k=="desk0":
                check(v.get('dock')=='bay-chair' and len(v.get('backrest',[]))==11,"Bay rail count")
                check(len(v.get("farArm",[]))==3 and all(len(p)>=4 for p in v["farArm"]),"Bay far arm")
                check(v["floor"][0]>v["support"][0]+110 and v["floor"][1]>v["support"][1],"Bay side entry")
                check(len(v.get("slide",[]))==2 and v["slide"][0]==0 and 0<v["slide"][1]<45,"Bay slide")
                axis=v["support"][0]
                check(v["view"]=="back" and axis==v["surface"][0] and abs(axis-v["screen"][0]-v["screen"][2]/2)<2,"Bay facing monitor")
                check(all(p[0]<axis for arm in v["farArm"] for p in arm) and all(p[0]>axis for arm in v["backrest"][8:] for p in arm),"Bay arm order")
                for part in v["farArm"]:
                    for p in part:point(p,"far arm")
            if v["role"]=="desk":
                check(("backrest" in v)==(v["layer"]!="stool"),"Desk backrest mismatch")
                if v["layer"]=="backrest":
                    check(("backDepth" in v) != ("backCut" in v),"Missing or ambiguous chair depth")
                    if "backDepth" in v:
                        check(v["floor"][1]<v["backDepth"]<height,"Chair must cover the arriving resident")
                check("screen" in v,"Missing screen")
                screen(v["screen"])
            if name=="courtyard" and k=="desk0":
                check("seatEdge" in v,"Missing seat edge")
                point(v["seatEdge"],"seat edge")
                ex,ey=v["seatEdge"]
                axis,seat_y=v["support"]
                check(75<=ex-axis<=110 and 26<=ey-seat_y<=48,"Seat edge out of reach")
                check(len(v["backrest"])==10,"Missing spindle gaps")
                check(v.get("dock")=="pearl-chair" and v["view"]=="back" and axis==v["surface"][0] and abs(axis-v["screen"][0]-v["screen"][2]/2)<1,"Pearl facing monitor")
                check(v["entry"][0]>ex+10 and seat_y<v["entry"][1]<v["floor"][1],"Pearl side entry")
            if "tray" in v:
                check(len(v["tray"])==2 and all(positive(n) for n in v["tray"]),"Tray size")
            if name in {"doubao","minimax"} and k=="desk0":
                check(v.get('dock')=='stool' and v.get('view')=='away-left',"Side stool alignment")
                check(("tray" in v)==(name=="doubao"),"Mixer mount")
            if v["role"]=="desk":
                check(len(v.get("surface",[]))==3 and {"work","pcgame","deskWait"}<=actions,"Keyboard or work activity missing")
            if v["layer"]=="profile":
                check(v["view"].startswith("desk-") and len(v["tray"])==2,"Profile desk orientation/tray")
            if "board" in actions:
                check("surface" in v and "cardTable" in r["targets"],"Card landing missing")
            if "discuss" in actions:
                check("discussionSurface" in r["targets"],"Missing discussion surface")
            if "watch" in actions:
                check("tv" in r["targets"],"Missing television")
        prefix=name
        check({"signature","tea","rice","water"}<=used,"No destination for a required action")
        for target,v in r["targets"].items():
            if target=="tv":
                screen(v)
            else:
                point(v,target)
                check(len(v)==3 and v[2]<height,"Surface depth")
        if name=="duo":
            check(r["groups"].get("mail")==r["groups"]["chat"],"Missing postal seats")
            for side,seat in zip(("Left","Right"),r["groups"]["mail"]):
                hand=r["targets"].get("mail"+side,[])
                check(len(hand)==3 and dist(hand[:2],seats[seat]["support"])<60,"Postal hand outside reach")
                check(seats[seat]["floor"][1]<hand[2]<750,"Incorrect letter depth")
        if name=="quad":
            check(r["groups"].get("voyage")==r["groups"]["watch"] and "tv" in r["targets"],"Missing flight screen or crew")
        for group,ids in r.get("groups",{}).items():
            if group=="console":
                ids=r["groups"]["watch"]
            act="discuss" if group=="discussion" else group
            check(len(set(ids))==len(ids) and all(i in seats and act in seats[i]["actions"] for i in ids),f"Bad {group} seating")
        if name in {"courtyard","duo","quad"}:
            spots=r.get("quotaSofa",[])
            check(len(spots)==capacity and len(set(spots))==capacity and
                  all(i in seats and "rest" in seats[i]["actions"] and "quota" in seats[i]["actions"]
                      and i in r.get("restSeats",["seat0"]) for i in spots),"Invalid quota sofa")
        for i in r.get("restSeats",[]):
            check(i in seats and "rest" in seats[i]["actions"],"Invalid rest seat")
        for k,pt in points.items():
            point(pt,k)
            check(len(pt)==2,f"Expected one point at {k}")
        check(len(set(tuple(p) for p in points.values()))==len(points),"Overlapping floor nodes")
        check(len(set(tuple(v["support"]) for v in seats.values()))==len(seats),"Two seats share one cushion point")
        graph={k:set() for k in points}
        for edge in r["paths"].split():
            a,b=edge.split("-")
            check(a!=b and a in graph and b in graph,f"Bad path {edge}")
            graph[a].add(b)
            graph[b].add(a)
        seen=set()
        stack=["west"]
        while stack:
            k=stack.pop()
            if k in seen:
                continue
            seen.add(k)
            if k not in seats:
                stack.extend(graph[k])
        check(seen==points.keys(),f"Unreachable without crossing a seat {set(points)-seen}")
    return model

if __name__ == "__main__":
    rooms=load_anchors(Path(__file__).with_name("anchors.json"))["rooms"]
    print(len(rooms),"rooms,",sum(len(r["seats"]) for r in rooms.values()),"seats,",sum(len(r["stations"]) for r in rooms.values()),"stations")

