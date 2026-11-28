"""The owner's pool of iconic Canadian landmarks: the one hand-made list in the project.

Which landmarks are candidates is an editorial choice by the project owner; the map draws the ten
whose English Wikipedia articles had the most page views in a year (build/landmark_rank.py).
Everything else about each one (its name on Wikidata, its position, what kind of thing it is)
comes from Wikidata (CC0) through sources/wikidata_landmarks.py; the art is drawn in code
(web/js/render/art). Here each row holds only the Wikidata item, the owner's short display name
and the id of the art that draws it. Each item was checked by hand against its Wikidata label and
coordinate (2026-11-28).

SIGNATURES: (city id in cities.json, Wikidata item, display name, art id), drawn on the city's own
tile, one per city.
SITES: (province or territory SGC code, Wikidata item, display name, art id[, wonder id]), drawn
on their own hex. Order is priority: when two want the same hex, the earlier one keeps it. A fifth
element names the wonders.json wonder that is the same place: the wonder takes the art.
"""

EDITORIAL = ("The pool of candidate landmarks is an editorial selection made by hand for this "
             "map; the ten drawn are the candidates whose English Wikipedia articles were read "
             "the most in a year. Names, positions and kinds come from Wikidata, page views "
             "from Wikimedia; the art is drawn for the map.")

SIGNATURES = [
    ("505", "Q1589289", "Parliament Hill", "parliamentHill"),
    ("535", "Q134883", "CN Tower", "cnTower"),
    ("462", "Q285467", "Olympic Stadium", "olympicStadium"),
    ("933", "Q1032014", "Canada Place", "canadaPlace"),
    ("421", "Q745964", "Château Frontenac", "chateauFrontenac"),
    ("825", "Q1026689", "Calgary Tower", "calgaryTower"),
    ("835", "Q4711758", "Alberta Legislature", "albertaLegislature"),
    ("602", "Q630212", "Canadian Museum for Human Rights", "humanRightsMuseum"),
    ("205", "Q1725585", "Town Clock", "townClock"),
    ("001", "Q218501", "Cabot Tower", "cabotTower"),
    ("935", "Q3365509", "B.C. Parliament Buildings", "bcParliament"),
    ("705", "Q3579114", "Saskatchewan Legislative Building", "saskLegislature"),
    ("725", "Q14874939", "Bessborough Hotel", "bessborough"),
    ("105", "Q2113954", "Province House", "provinceHouse"),
    ("320", "Q13473018", "New Brunswick Legislative Building", "nbLegislature"),
    ("990", "Q7393932", "SS Klondike", "ssKlondike"),
    ("995", "Q22647712", "Houseboats on Yellowknife Bay", "yellowknifeBay"),
    ("6204003", "Q7589398", "St. Jude's Cathedral", "stJudes"),
    ("580", "Q4906071", "Big Nickel", "bigNickel"),
    ("715", "Q6722391", "Mac the Moose", "macTheMoose"),
]

SITES = [
    # British Columbia
    ("59", "Q1206060", "Whistler Blackcomb", "whistler"),
    ("59", "Q862283", "Capilano Suspension Bridge", "capilanoBridge"),
    ("59", "Q336701", "Butchart Gardens", "butchartGardens"),
    ("59", "Q6672263", "Long Beach", "longBeach", "park-pacific-rim-national-park-reserve"),
    ("59", "Q240832", "SGang Gwaay", "sgangGwaay"),
    ("59", "Q1161258", "Mount Robson", "mountRobson"),
    ("59", "Q316177", "Emerald Lake", "emeraldLake", "park-yoho-national-park"),
    ("59", "Q525072", "Okanagan Lake", "okanaganLake"),
    ("59", "Q85766183", "Hell's Gate", "hellsGate"),
    # Alberta
    ("48", "Q1367398", "Lake Louise", "lakeLouise"),
    ("48", "Q806429", "Banff Springs Hotel", "banffSprings", "park-banff-national-park"),
    ("48", "Q1072342", "Moraine Lake", "moraineLake"),
    ("48", "Q391165", "Athabasca Glacier", "athabascaGlacier"),
    ("48", "Q1683312", "Spirit Island", "spiritIsland", "park-jasper-national-park"),
    ("48", "Q3569942", "World's Largest Dinosaur", "drumheller"),
    ("48", "Q683110", "Head-Smashed-In Buffalo Jump", "buffaloJump"),
    ("48", "Q3145638", "Prince of Wales Hotel", "princeOfWales",
     "park-waterton-lakes-national-park"),
    # Saskatchewan (the grain elevators the owner listed here stand in Inglis, Manitoba)
    ("46", "Q14875037", "Inglis Grain Elevators", "grainElevator"),
    ("47", "Q3566179", "Wanuskewin", "wanuskewin"),
    ("47", "Q4813175", "Athabasca Sand Dunes", "sandDunes"),
    ("47", "Q7276108", "RCMP Depot", "rcmpDepot"),
    # interprovincial park; Wikidata's point is just west of 110° W, in Alberta
    ("48", "Q3364396", "Cypress Hills", "cypressHills"),
    # Manitoba
    ("46", "Q744553", "Churchill polar bears", "churchill"),
    ("46", "Q3058447", "Esplanade Riel", "esplanadeRiel"),
    ("46", "Q795190", "Riding Mountain", "ridingMountain"),
    ("46", "Q178617", "Lower Fort Garry", "lowerFortGarry"),
    # Ontario
    ("35", "Q34221", "Niagara Falls", "niagaraFalls"),
    ("35", "Q4929499", "Blue Mountain", "blueMountain"),
    ("35", "Q636823", "Thousand Islands", "thousandIslands"),
    ("35", "Q1543478", "Algonquin Park", "algonquin"),
    ("35", "Q649323", "Flowerpot Island", "flowerpotIsland",
     "park-fathom-five-national-marine-park"),
    ("35", "Q7539870", "Sleeping Giant", "sleepingGiant"),
    ("35", "Q7704400", "Terry Fox Monument", "terryFox"),
    ("35", "Q651323", "Rideau Canal", "rideauCanal"),
    ("35", "Q1046446", "Casa Loma", "casaLoma"),
    ("35", "Q1153938", "Point Pelee", "pointPelee"),
    ("35", "Q1284782", "Wawa Goose", "wawaGoose"),
    ("35", "Q4691624", "Agawa Canyon", "agawaCanyon"),
    ("35", "Q4966081", "Bridal Veil Falls", "bridalVeilFalls"),
    # Quebec
    ("24", "Q1946396", "Montmorency Falls", "montmorencyFalls"),
    ("24", "Q2466817", "Percé Rock", "perceRock"),
    ("24", "Q3322162", "Mont-Tremblant", "montTremblant"),
    ("24", "Q887686", "Notre-Dame Basilica", "notreDame"),
    ("24", "Q864789", "Biosphère", "biosphere"),
    ("24", "Q3364513", "Saguenay Fjord", "saguenayFjord"),
    ("24", "Q862157", "Mingan Archipelago", "minganMonoliths"),
    ("24", "Q1348763", "Îles-de-la-Madeleine", "magdalenCliffs"),
    ("24", "Q12060663", "Hôtel de Glace", "iceHotel"),
    # New Brunswick
    ("13", "Q1627589", "Hopewell Rocks", "hopewellRocks"),
    ("13", "Q99290", "Hartland Covered Bridge", "hartlandBridge"),
    ("13", "Q1474238", "Fundy tides", "fundyTides"),
    ("13", "Q2967745", "Reversing Falls", "reversingFalls"),
    # Nova Scotia
    ("12", "Q1821453", "Peggy's Cove Lighthouse", "peggysCove"),
    ("12", "Q540062", "Fortress of Louisbourg", "louisbourg"),
    ("12", "Q2714647", "Bluenose II", "bluenose"),
    ("12", "Q642700", "Cabot Trail", "cabotTrail", "park-cape-breton-highlands-national-park"),
    # Prince Edward Island
    ("11", "Q1109932", "Green Gables", "greenGables"),
    ("11", "Q865076", "Confederation Bridge", "confederationBridge"),
    ("11", "Q5035107", "Cape Tryon Lighthouse", "capeTryon"),
    # Newfoundland and Labrador
    ("10", "Q621794", "Cape Spear Lighthouse", "capeSpear"),
    ("10", "Q189113", "L'Anse aux Meadows", "lanseAuxMeadows"),
    ("10", "Q1149609", "Western Brook Pond", "westernBrookPond"),
    ("10", "Q1732099", "Iceberg Alley, Twillingate", "icebergAlley"),
    ("10", "Q152688", "Torngat Mountains", "torngat"),
    # Yukon
    ("60", "Q120306", "Mount Logan", "mountLogan"),
    ("60", "Q372324", "Dawson City", "dawsonCity"),
    ("60", "Q2377153", "Sign Post Forest", "signPostForest"),
    ("60", "Q3214863", "Emerald Lake, Yukon", "yukonEmeraldLake"),
    # Northwest Territories
    ("61", "Q38604", "Virginia Falls", "virginiaFalls"),
    ("61", "Q664008", "Tuktoyaktuk pingos", "pingos"),
    ("61", "Q5525", "Great Bear Lake", "greatBearLake"),
    # Nunavut
    ("62", "Q1853477", "Mount Thor", "mountThor"),
    ("62", "Q1021766", "Rankin Inlet inuksuk", "inuksuk"),
    ("62", "Q795332", "Sirmilik", "sirmilik"),
]
