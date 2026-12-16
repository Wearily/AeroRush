// Each circuit owns its closed spline, travel stops and event distances.
// Event lengths and starts are fractions of that circuit's measured arc length.
export const worlds=[
 {id:'vista',name:'Aqua Vista',tag:'Coast • Reef • Two forks',color:'#02dfff',
  anchors:[[0,0],[6,-67],[62,-150],[195,-167],[300,-254],[430,-285],[590,-215],[611,-72],[552,47],[589,199],[504,304],[365,322],[241,426],[86,409],[-44,305],[-42,173],[1,87]],
  linkGP:[['Crystal Coast GP',5],['Reef Endurance GP',4]],
  races:[['Vista Grand Prix',0,3],['Reef Rush',.288,.42],['Orchid Sprint',.69,.44],['Island Loop',0,2]]},
 {id:'peaks',name:'Cloudline Peaks',tag:'Alpine climbs • Switchbacks',color:'#c6ff37',
  anchors:[[0,0],[0,-132],[69,-235],[208,-276],[315,-217],[307,-122],[200,-41],[235,45],[367,42],[492,-60],[569,-24],[602,130],[528,223],[404,209],[323,267],[344,357],[463,422],[426,498],[262,507],[91,435],[27,342],[87,231],[62,157],[0,99]],
  stops:[['Cloudline Peaks',0],['Windmill Ridge',.21],['Silver Falls',.41],['Summit Pass',.68],['Balloon Vale',.84]],
  linkGP:[['Windmill Ridge GP',4],['Cloudline Grand Prix',3]],
  races:[['Summit Circuit',0,2],['Silver Ascent',.14,.53],['Cloudbreak Downhill',.67,.34]]},
 {id:'marina',name:'Sunset Marina',tag:'Harbour lights • Fast sweepers',color:'#ff98dd',
  anchors:[[0,0],[0,-162],[71,-242],[258,-255],[419,-172],[526,-209],[628,-190],[679,-61],[627,48],[436,92],[377,179],[490,331],[418,417],[232,398],[72,281],[4,173]],
  stops:[['Sunset Marina',0],['Prism Quay',.19],['Neon Bay',.4],['Sail Gardens',.62],['Pearl Bridge',.85]],
  linkGP:[['Prism Quay GP',5],['Sunset Endurance GP',4]],
  races:[['Twilight Grand Prix',0,2],['Harbour Dash',.82,.47],['Marina Loop',0,3]]},
 {id:'lotus',name:'Lotus Lagoon',tag:'Water gardens • Low bridges • Esses',color:'#ffb2ef',
  anchors:[[0,0],[0,-105],[67,-192],[191,-180],[287,-105],[405,-172],[527,-222],[623,-150],[610,-39],[507,28],[390,30],[354,115],[470,188],[539,291],[454,389],[302,366],[207,269],[187,148],[110,110],[29,145],[-34,83]],
  islands:[[106,-61,49],[500,-97,52],[249,48,38],[336,249,53],[-115,-214,85],[440,-380,98],[763,143,105],[88,411,59]],
  stops:[['Lotus Lagoon',0],['Petal Cove',.185],['Glasshouse',.38],['Lily Bend',.58],['Bamboo Rise',.79]],
  linkGP:[['Waterlily Grand Prix',5],['Glasshouse GP',4]],
  races:[['Petal Sprint',.02,.44],['Lily Circuit',0,3],['Lagoon Cup',.57,2]]},
 {id:'aurora',name:'Aurora Sound',tag:'Polar night • Ice arches • High banks',color:'#80ffe1',
  anchors:[[0,0],[8,-172],[104,-278],[260,-285],[368,-185],[471,-176],[599,-247],[692,-156],[654,-17],[532,105],[552,250],[614,366],[518,457],[340,431],[233,336],[264,209],[379,107],[307,20],[182,53],[117,205],[3,260],[-60,170]],
  islands:[[160,-119,66],[521,-59,59],[431,279,72],[-160,-311,104],[594,-423,95],[860,153,84],[101,495,77],[-190,318,66]],
  stops:[['Aurora Sound',0],['Polar Skylight',.2],['Icefall',.4],['Halo Pass',.61],['North Star',.8]],
  linkGP:[['Icefall Grand Prix',5],['Midnight Sun GP',4]],
  races:[['Polar Run',.16,.51],['Halo Circuit',0,3],['Northern Lights GP',.64,2]]}
]
const query=new URLSearchParams(globalThis.location?.search)
const invited=/^#r(\d)\d[\w-]{16}$/.exec(globalThis.location?.hash)
export const world=(invited&&worlds[+invited[1]])||worlds.find(w=>w.id===query.get('world'))||worlds[0]
export const vista=world.id==='vista',dusk=world.id==='marina'
export const polar=world.id==='aurora',lotus=world.id==='lotus'
