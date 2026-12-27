export type HkRegionName = "香港島" | "九龍" | "新界及離島";
export type HkRegionTone = "apricot" | "sage" | "ocean";

export type HkDistrictInfo = {
  slug: string;
  name: string;
  nameEn: string;
  region: HkRegionName;
  tone: HkRegionTone;
  description: string;
  netCodes: string[];
};

export type HkSchoolNetInfo = {
  code: string;
  district: string;
  districtSlug: string;
  region: HkRegionName;
  tone: HkRegionTone;
  areaLabel: string;
  estates: string;
  description: string;
  nearbyNets: string[];
};

export const HK_DISTRICTS: ReadonlyArray<HkDistrictInfo> = [
  // ================= 香港島 =================
  {
    slug: "central-and-western",
    name: "中西區",
    nameEn: "Central and Western",
    region: "香港島",
    tone: "apricot",
    description:
      "涵蓋中環、上環、西環、半山及山頂，為香港歷史最悠久的傳統名校區之一，雲集多所百年資助、官立及直資中小學與優質幼稚園。",
    netCodes: ["11"],
  },
  {
    slug: "wan-chai",
    name: "灣仔區",
    nameEn: "Wan Chai",
    region: "香港島",
    tone: "apricot",
    description:
      "涵蓋灣仔、銅鑼灣、跑馬地、大坑及渣甸山，屬港島核心名校網地段，區內匯聚眾多傳統英文中學、直屬小學及知名幼稚園。",
    netCodes: ["12"],
  },
  {
    slug: "eastern",
    name: "東區",
    nameEn: "Eastern",
    region: "香港島",
    tone: "apricot",
    description:
      "涵蓋北角、鰂魚涌、太古、西灣河、筲箕灣、柴灣及杏花邨，社區配套完善，提供多元化的官津、直資及國際學校選擇。",
    netCodes: ["14", "16"],
  },
  {
    slug: "southern",
    name: "南區",
    nameEn: "Southern",
    region: "香港島",
    tone: "apricot",
    description:
      "涵蓋香港仔、鴨脷洲、薄扶林、淺水灣及赤柱，校園環境清幽寬敞，匯聚多所知名國際學校、直資一條龍及資助中小學。",
    netCodes: ["18"],
  },

  // ================= 九龍 =================
  {
    slug: "yau-tsim-mong",
    name: "油尖旺區",
    nameEn: "Yau Tsim Mong",
    region: "九龍",
    tone: "sage",
    description:
      "涵蓋尖沙咀、油麻地、佐敦、旺角、大角咀及奧運一帶，交通四通八達，區內設有多所傳統名校、直資中小學及熱門官津小學。",
    netCodes: ["31", "32"],
  },
  {
    slug: "sham-shui-po",
    name: "深水埗區",
    nameEn: "Sham Shui Po",
    region: "九龍",
    tone: "sage",
    description:
      "涵蓋深水埗、長沙灣、荔枝角、美孚、石硤尾及又一村，既有傳統直資名校與國際學校，亦有多所深受區內家長歡迎的官津中小學。",
    netCodes: ["40"],
  },
  {
    slug: "kowloon-city",
    name: "九龍城區",
    nameEn: "Kowloon City",
    region: "九龍",
    tone: "sage",
    description:
      "涵蓋九龍塘、何文田、九龍城、土瓜灣、紅磡、黃埔及啟德，被譽為全港最具代表性的名校重鎮，囊括 41、34、35 三大熱門校網。",
    netCodes: ["34", "35", "41"],
  },
  {
    slug: "wong-tai-sin",
    name: "黃大仙區",
    nameEn: "Wong Tai Sin",
    region: "九龍",
    tone: "sage",
    description:
      "涵蓋黃大仙、樂富、新蒲崗、鑽石山、慈雲山及彩虹，區內設有多所辦學歷史悠久的資助及直資中小學，升學配套成熟。",
    netCodes: ["43", "45"],
  },
  {
    slug: "kwun-tong",
    name: "觀塘區",
    nameEn: "Kwun Tong",
    region: "九龍",
    tone: "sage",
    description:
      "涵蓋觀塘、九龍灣、牛頭角、藍田、油塘及秀茂坪，為九龍人口大區，學校數量豐富，涵蓋多所優質官立、資助及直資學校。",
    netCodes: ["46", "48"],
  },

  // ================= 新界及離島 =================
  {
    slug: "kwai-tsing",
    name: "葵青區",
    nameEn: "Kwai Tsing",
    region: "新界及離島",
    tone: "ocean",
    description:
      "涵蓋葵涌、葵芳、荔景、大窩口及青衣，區內擁有多所歷史悠久的傳統英文中學及辦學紮實的官津小學與幼稚園。",
    netCodes: ["64", "65", "66"],
  },
  {
    slug: "tsuen-wan",
    name: "荃灣區",
    nameEn: "Tsuen Wan",
    region: "新界及離島",
    tone: "ocean",
    description:
      "涵蓋荃灣市中心、荃灣西、深井及馬灣，社區發展成熟，區內匯聚多所熱門官立及資助英文中學與口碑優良的小學。",
    netCodes: ["62"],
  },
  {
    slug: "tuen-mun",
    name: "屯門區",
    nameEn: "Tuen Mun",
    region: "新界及離島",
    tone: "ocean",
    description:
      "涵蓋屯門市中心、兆康、黃金海岸、蝴蝶灣及藍地，校舍空間充裕，設有官津中小學、國際學校及完善的幼稚園網絡。",
    netCodes: ["70", "71"],
  },
  {
    slug: "yuen-long",
    name: "元朗區",
    nameEn: "Yuen Long",
    region: "新界及離島",
    tone: "ocean",
    description:
      "涵蓋元朗市中心、朗屏、天水圍、洪水橋、錦田及八鄉，近年多個大型新屋苑落成，區內擁有多所熱門官津及直資一條龍學校。",
    netCodes: ["72", "73", "74"],
  },
  {
    slug: "north",
    name: "北區",
    nameEn: "North",
    region: "新界及離島",
    tone: "ocean",
    description:
      "涵蓋上水、粉嶺、聯和墟、沙頭角及打鼓嶺，區內有多所成績出眾的資助中學及重視兩文三語與體藝發展的小學。",
    netCodes: ["80", "81", "83"],
  },
  {
    slug: "tai-po",
    name: "大埔區",
    nameEn: "Tai Po",
    region: "新界及離島",
    tone: "ocean",
    description:
      "涵蓋大埔墟、太和、大埔中心、白石角及康樂園，環境宜居，匯聚多所知名資助英文中學、人氣小學及國際學校。",
    netCodes: ["84"],
  },
  {
    slug: "sha-tin",
    name: "沙田區",
    nameEn: "Sha Tin",
    region: "新界及離島",
    tone: "ocean",
    description:
      "涵蓋沙田、大圍、火炭、第一城及馬鞍山，為新界區著名的教育強區，雲集多所全港頂尖資助中學、直資一條龍及熱門小學。",
    netCodes: ["88", "89", "91"],
  },
  {
    slug: "sai-kung",
    name: "西貢區",
    nameEn: "Sai Kung",
    region: "新界及離島",
    tone: "ocean",
    description:
      "涵蓋將軍澳、坑口、寶琳、調景嶺、康城、清水灣及西貢市，年輕家庭聚居，設有眾多直資一條龍名校、國際學校及優質官津小學。",
    netCodes: ["95"],
  },
  {
    slug: "islands",
    name: "離島區",
    nameEn: "Islands",
    region: "新界及離島",
    tone: "ocean",
    description:
      "涵蓋東涌、大嶼山、愉景灣、長洲、南丫島及坪洲，校園氛圍開闊多元，提供本地官津中小學、直資及國際課程選擇。",
    netCodes: ["96", "97", "98", "99"],
  },
];

export const HK_SCHOOL_NETS: ReadonlyArray<HkSchoolNetInfo> = [
  // ================= 香港島（5 個校網） =================
  {
    code: "11",
    district: "中西區",
    districtSlug: "central-and-western",
    region: "香港島",
    tone: "apricot",
    areaLabel: "中環・上環・西環・山頂",
    estates: "中環、上環、西營盤、堅尼地城、中半山、西半山、山頂",
    description:
      "全港四大傳統名校網之一，網內涵蓋中西區多所百年歷史的資助及官立小學，升中聯繫涵蓋多所港島頂尖傳統中學。",
    nearbyNets: ["12", "14", "18", "41"],
  },
  {
    code: "12",
    district: "灣仔區",
    districtSlug: "wan-chai",
    region: "香港島",
    tone: "apricot",
    areaLabel: "灣仔・銅鑼灣・跑馬地",
    estates: "灣仔、銅鑼灣、跑馬地、大坑、渣甸山、掃桿埔、肇輝臺",
    description:
      "港島極具人氣的傳統名校網，網內小學與多所歷史悠久的直屬及聯繫英文中學銜接，備受重視英語及全人發展的家長青睞。",
    nearbyNets: ["11", "14", "16", "41"],
  },
  {
    code: "14",
    district: "東區",
    districtSlug: "eastern",
    region: "香港島",
    tone: "apricot",
    areaLabel: "北角・鰂魚涌・太古",
    estates: "北角、炮台山、天后、寶馬山、鰂魚涌、太古城、康怡花園、西灣河、鯉景灣",
    description:
      "覆蓋太古城、康怡及北角半山等大型中產屋苑，網內多所資助及官立小學辦學口碑極佳，升中表現穩健。",
    nearbyNets: ["12", "16", "11", "18"],
  },
  {
    code: "16",
    district: "東區",
    districtSlug: "eastern",
    region: "香港島",
    tone: "apricot",
    areaLabel: "筲箕灣・柴灣・杏花邨",
    estates: "筲箕灣、愛秩序灣、杏花邨、柴灣、小西灣、藍灣半島",
    description:
      "覆蓋港島東端多個大型屋苑及海濱社區，網內小學選擇豐富，官立與宗教辦學資助小學並重。",
    nearbyNets: ["14", "12", "18", "48"],
  },
  {
    code: "18",
    district: "南區",
    districtSlug: "southern",
    region: "香港島",
    tone: "apricot",
    areaLabel: "香港仔・鴨脷洲・薄扶林",
    estates: "香港仔、鴨脷洲、海怡半島、黃竹坑、薄扶林、貝沙灣、淺水灣、赤柱",
    description:
      "覆蓋港島南區住宅地段，校園環境開揚，網內小學涵蓋官立、天主教及基督教資助學校，重視愉快學習與多元發展。",
    nearbyNets: ["11", "12", "14", "16"],
  },

  // ================= 九龍（10 個校網） =================
  {
    code: "31",
    district: "油尖旺區",
    districtSlug: "yau-tsim-mong",
    region: "九龍",
    tone: "sage",
    areaLabel: "尖沙咀・油麻地・佐敦",
    estates: "尖沙咀、佐敦、油麻地、京士柏、九龍站、西九龍、海泓道一帶",
    description:
      "九龍西核心熱門校網之一，網內雲集多所深具口碑的天主教、基督教及官立名校，交通極為便利。",
    nearbyNets: ["32", "34", "35", "41"],
  },
  {
    code: "32",
    district: "油尖旺區",
    districtSlug: "yau-tsim-mong",
    region: "九龍",
    tone: "sage",
    areaLabel: "旺角・大角咀",
    estates: "旺角、太子、大角咀、奧運站、維港灣、一號銀海、凱帆軒",
    description:
      "涵蓋奧運站及大角咀一帶大型私人屋苑，網內多所天主教及資助小學近年升中成績亮眼，深受年輕家庭歡迎。",
    nearbyNets: ["31", "40", "34", "41"],
  },
  {
    code: "34",
    district: "九龍城區",
    districtSlug: "kowloon-city",
    region: "九龍",
    tone: "sage",
    areaLabel: "何文田・土瓜灣・啟德",
    estates: "何文田、土瓜灣、馬頭圍、馬頭角、嘉道理山、啟德發展區",
    description:
      "全港四大名校網之一，隨啟德新發展區落成更添活力，網內擁有眾多歷史悠久的傳統名校及優質官津小學。",
    nearbyNets: ["41", "35", "31", "43"],
  },
  {
    code: "35",
    district: "九龍城區",
    districtSlug: "kowloon-city",
    region: "九龍",
    tone: "sage",
    areaLabel: "紅磡・黃埔",
    estates: "紅磡、黃埔花園、海逸豪園、海濱南岸、紅磡灣",
    description:
      "覆蓋黃埔及紅磡臨海屋苑，網內小學全數隸屬九龍城升中網，提供多所重視英語及全人培育的資助與官立小學。",
    nearbyNets: ["34", "41", "31", "48"],
  },
  {
    code: "40",
    district: "深水埗區",
    districtSlug: "sham-shui-po",
    region: "九龍",
    tone: "sage",
    areaLabel: "深水埗・長沙灣・美孚",
    estates: "深水埗、長沙灣、荔枝角、美孚新邨、石硤尾、又一村、南昌站",
    description:
      "涵蓋美孚新邨、長沙灣及又一村一帶，網內小學數目眾多，涵蓋多所資助名校及辦學理念鮮明的官立與宗教小學。",
    nearbyNets: ["32", "41", "65", "31"],
  },
  {
    code: "41",
    district: "九龍城區",
    districtSlug: "kowloon-city",
    region: "九龍",
    tone: "sage",
    areaLabel: "九龍塘・九龍城・筆架山",
    estates: "九龍塘、九龍城、筆架山、廣播道、畢架山、衙前圍",
    description:
      "全港最炙手可熱的傳統名校網，匯聚多所享譽全港的男校、女校及男女名校，設有多條直屬及聯繫升中路徑。",
    nearbyNets: ["34", "35", "31", "43"],
  },
  {
    code: "43",
    district: "黃大仙區",
    districtSlug: "wong-tai-sin",
    region: "九龍",
    tone: "sage",
    areaLabel: "黃大仙・樂富・新蒲崗",
    estates: "黃大仙、樂富、橫頭磡、竹園、新蒲崗、東頭邨、譽・港灣",
    description:
      "覆蓋黃大仙及樂富核心地段，鄰近九龍城及啟德，網內設有多所深受家長信賴的天主教、基督教及傳統辦學團體小學。",
    nearbyNets: ["45", "41", "34", "46"],
  },
  {
    code: "45",
    district: "黃大仙區",
    districtSlug: "wong-tai-sin",
    region: "九龍",
    tone: "sage",
    areaLabel: "慈雲山・鑽石山・彩虹",
    estates: "慈雲山、鑽石山、斧山、牛池灣、彩虹、星河明居、宏景花園",
    description:
      "覆蓋鑽石山及慈雲山一帶社區，網內設有多所歷史悠久的宗教及資助小學，部分更設有聯繫中學。",
    nearbyNets: ["43", "46", "48", "41"],
  },
  {
    code: "46",
    district: "觀塘區",
    districtSlug: "kwun-tong",
    region: "九龍",
    tone: "sage",
    areaLabel: "九龍灣・牛頭角・啟業",
    estates: "九龍灣、德福花園、淘大花園、麗晶花園、牛頭角、彩盈、佐敦谷",
    description:
      "涵蓋德福花園、淘大花園及九龍灣主要住宅群，網內小學重視 STEM、體藝及英語發展，競爭適中。",
    nearbyNets: ["48", "45", "43", "34"],
  },
  {
    code: "48",
    district: "觀塘區",
    districtSlug: "kwun-tong",
    region: "九龍",
    tone: "sage",
    areaLabel: "觀塘・藍田・油塘",
    estates: "觀塘、藍田、麗港城、匯景花園、油塘、秀茂坪、安達臣",
    description:
      "涵蓋觀塘市中心、麗港城、匯景花園及油塘等大型社區，網內小學數量充裕，提供多元辦學團體及官津選擇。",
    nearbyNets: ["46", "95", "45", "16"],
  },

  // ================= 新界及離島（21 個校網） =================
  {
    code: "62",
    district: "荃灣區",
    districtSlug: "tsuen-wan",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "荃灣・深井",
    estates: "荃灣市中心、荃灣西、愉景新城、麗城花園、綠楊新邨、深井、馬灣",
    description:
      "覆蓋整個荃灣及深井社區，近年荃灣西新屋苑林立，網內擁有多所高人氣資助及官立小學，銜接荃灣區優質中學網。",
    nearbyNets: ["64", "65", "66", "70"],
  },
  {
    code: "64",
    district: "葵青區",
    districtSlug: "kwai-tsing",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "葵涌（石蔭・石籬）",
    estates: "北葵涌、石蔭、石籬、安蔭、梨木樹、大白田",
    description:
      "覆蓋北葵涌社區，網內小學辦學紮實並歸屬葵青升中網，提供官立及多間資助小學選擇。",
    nearbyNets: ["65", "66", "62", "40"],
  },
  {
    code: "65",
    district: "葵青區",
    districtSlug: "kwai-tsing",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "葵芳・荔景・大窩口",
    estates: "葵涌、葵芳、葵興、荔景、大窩口、華景山莊、浩景臺",
    description:
      "涵蓋葵芳、葵興及荔景一帶，交通接駁九龍方便，網內多所傳統資助小學深獲區內家長口碑。",
    nearbyNets: ["64", "66", "62", "40"],
  },
  {
    code: "66",
    district: "葵青區",
    districtSlug: "kwai-tsing",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "青衣",
    estates: "青衣市中心、盈翠半島、灝景灣、翠怡花園、長安、長康、長宏",
    description:
      "覆蓋整個青衣島住宅區，社區配套自給自足，網內設有多所深受家庭歡迎的資助小學，並銜接葵青區名校中學網。",
    nearbyNets: ["65", "64", "62", "98"],
  },
  {
    code: "70",
    district: "屯門區",
    districtSlug: "tuen-mun",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "屯門西",
    estates: "屯門西、蝴蝶灣、邁亞美海灣、悅湖山莊、良景、田景、寶田、兆康",
    description:
      "覆蓋屯門河以西一帶屋苑及社區，網內設有多所千禧校舍資助小學及官立小學，空間寬敞、課外活動多元。",
    nearbyNets: ["71", "72", "62", "73"],
  },
  {
    code: "71",
    district: "屯門區",
    districtSlug: "tuen-mun",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "屯門東",
    estates: "屯門市中心、新墟、置樂、三聖、黃金海岸、掃管笏、藍地、景峰",
    description:
      "覆蓋屯門市中心、黃金海岸及掃管笏等住宅區，網內涵蓋多所歷史悠久且口碑出眾的官津小學。",
    nearbyNets: ["70", "72", "62", "73"],
  },
  {
    code: "72",
    district: "元朗區",
    districtSlug: "yuen-long",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "天水圍・洪水橋・元朗西",
    estates: "天水圍、嘉湖山莊、濕地公園、洪水橋、屏山、流浮山、厦村",
    description:
      "覆蓋天水圍及洪水橋新發展區，校舍普遍新淨寬敞，網內設有多所熱門資助及官立小學，包括著名舊生會及宗教辦學團體學校。",
    nearbyNets: ["73", "74", "70", "71"],
  },
  {
    code: "73",
    district: "元朗區",
    districtSlug: "yuen-long",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "元朗西・朗屏",
    estates: "元朗市西、朗屏、水邊圍、橫洲、大棠、元朗公園一帶",
    description:
      "涵蓋朗屏站及元朗市中心西面住宅，網內擁有多所歷史悠久的傳統資助小學及地區熱門學校。",
    nearbyNets: ["74", "72", "71", "70"],
  },
  {
    code: "74",
    district: "元朗區",
    districtSlug: "yuen-long",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "元朗東・錦田・八鄉",
    estates: "元朗市東、YOHO Town、形點、元朗站、錦上路、錦田、八鄉、新田",
    description:
      "涵蓋元朗站 YOHO 一帶及錦田社區，網內設有多所官立及資助名校，其中不少設有聯繫中學。",
    nearbyNets: ["73", "72", "80", "84"],
  },
  {
    code: "80",
    district: "北區",
    districtSlug: "north",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "上水",
    estates: "上水市中心、上水名都、龍豐花園、天平邨、彩園邨、古洞、松柏朗",
    description:
      "覆蓋上水及古洞北發展區，網內設有多所重視語文與品德培育的資助小學，升中銜接北區熱門中學。",
    nearbyNets: ["81", "83", "84", "74"],
  },
  {
    code: "81",
    district: "北區",
    districtSlug: "north",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "粉嶺",
    estates: "粉嶺市中心、聯和墟、花都廣場、牽晴間、碧湖花園、皇后山、華明",
    description:
      "覆蓋粉嶺、聯和墟及皇后山社區，網內小學選擇豐富，涵蓋多所受區內家長推崇的資助與官立小學。",
    nearbyNets: ["80", "83", "84", "91"],
  },
  {
    code: "83",
    district: "北區",
    districtSlug: "north",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "沙頭角・打鼓嶺",
    estates: "沙頭角、打鼓嶺、坪輋、鹿頸、軍地",
    description:
      "覆蓋新界東北鄉郊社區，校園氛圍親切純樸，著重關愛文化與自然探索體驗。",
    nearbyNets: ["81", "80", "84"],
  },
  {
    code: "84",
    district: "大埔區",
    districtSlug: "tai-po",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "大埔",
    estates: "大埔墟、大埔中心、太和、大埔超級城、白石角、康樂園、比華利山、大尾篤",
    description:
      "覆蓋整個大埔及白石角創科住宅區，網內擁有多所極受歡迎的熱門資助小學及教育大學附屬背景學校。",
    nearbyNets: ["91", "89", "81", "80"],
  },
  {
    code: "88",
    district: "沙田區",
    districtSlug: "sha-tin",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "大圍",
    estates: "大圍、名城、柏傲莊、金獅花園、新翠邨、顯徑、美林、美田、世界花園",
    description:
      "覆蓋大圍站及周邊大型屋苑，交通連接九龍與沙田核心，網內小學受惠於沙田區強勁的升中校網資源。",
    nearbyNets: ["91", "89", "41", "43"],
  },
  {
    code: "89",
    district: "沙田區",
    districtSlug: "sha-tin",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "馬鞍山",
    estates: "馬鞍山市中心、新港城、迎海、銀湖・天峰、烏溪沙、頌安、利安、耀安",
    description:
      "覆蓋馬鞍山及烏溪沙大型臨海屋苑，網內擁有多所高人氣基督教及辦學團體資助小學，校舍設備現代化。",
    nearbyNets: ["91", "88", "84", "95"],
  },
  {
    code: "91",
    district: "沙田區",
    districtSlug: "sha-tin",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "沙田・火炭・第一城",
    estates: "沙田市中心、沙田第一城、火炭、御龍山、沙田圍、水泉澳、禾輋、瀝源",
    description:
      "新界區最具指標性的熱門名校網之一，網內匯聚多所全港知名的聯繫及資助小學，銜接沙田區多所頂尖英文中學。",
    nearbyNets: ["88", "89", "84", "41"],
  },
  {
    code: "95",
    district: "西貢區",
    districtSlug: "sai-kung",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "將軍澳・西貢",
    estates: "將軍澳市中心、坑口、寶琳、調景嶺、日出康城、清水灣、西貢市",
    description:
      "覆蓋將軍澳及西貢大型新社區，網內千禧校舍林立，匯聚多所熱門資助小學及一條龍學校，深受中產家庭追捧。",
    nearbyNets: ["48", "46", "89", "91"],
  },
  {
    code: "96",
    district: "離島區",
    districtSlug: "islands",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "南丫島",
    estates: "南丫島榕樹灣、索罟灣",
    description:
      "覆蓋南丫島社區，採用小班關愛教學，重視多元文化融合及自然生態學習。",
    nearbyNets: ["97", "98", "99", "18"],
  },
  {
    code: "97",
    district: "離島區",
    districtSlug: "islands",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "長洲",
    estates: "長洲市中心、東灣、西灣",
    description:
      "覆蓋長洲社區，網內設有多所歷史悠久的地區官津小學，師生關係緊密、社區支援濃厚。",
    nearbyNets: ["96", "98", "99", "18"],
  },
  {
    code: "98",
    district: "離島區",
    districtSlug: "islands",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "東涌・大嶼山",
    estates: "東涌市中心、映灣園、東堤灣畔、昇薈、東環、滿東邨、梅窩、大澳",
    description:
      "覆蓋東涌新市鎮及大嶼山一帶，校舍新穎、重視國際視野與英語環境，服務機場及大嶼山家庭。",
    nearbyNets: ["99", "66", "62", "97"],
  },
  {
    code: "99",
    district: "離島區",
    districtSlug: "islands",
    region: "新界及離島",
    tone: "ocean",
    areaLabel: "坪洲・愉景灣",
    estates: "愉景灣、坪洲",
    description:
      "覆蓋愉景灣及坪洲社區，國際化居住氛圍濃厚，網內小學重視英語及多元化全人教育。",
    nearbyNets: ["98", "96", "97", "11"],
  },
];

const DISTRICT_BY_SLUG = new Map<string, HkDistrictInfo>(
  HK_DISTRICTS.map((d) => [d.slug, d]),
);
const DISTRICT_BY_NAME = new Map<string, HkDistrictInfo>(
  HK_DISTRICTS.map((d) => [d.name, d]),
);
const NET_BY_CODE = new Map<string, HkSchoolNetInfo>(
  HK_SCHOOL_NETS.map((n) => [n.code, n]),
);

export function getHkDistrictBySlug(slug: string): HkDistrictInfo | null {
  return DISTRICT_BY_SLUG.get(slug.trim().toLowerCase()) ?? null;
}

export function getHkDistrictByName(name?: string | null): HkDistrictInfo | null {
  if (!name) return null;
  return DISTRICT_BY_NAME.get(name.trim()) ?? null;
}

export function getHkSchoolNetByCode(code: string): HkSchoolNetInfo | null {
  const cleaned = code.replace(/校網|網/g, "").trim();
  return NET_BY_CODE.get(cleaned) ?? null;
}

export function getNetsForDistrict(districtName: string): HkSchoolNetInfo[] {
  const district = getHkDistrictByName(districtName);
  if (!district) return [];
  return district.netCodes
    .map((code) => NET_BY_CODE.get(code))
    .filter((item): item is HkSchoolNetInfo => Boolean(item));
}

export function getSiblingDistricts(slug: string): HkDistrictInfo[] {
  const current = getHkDistrictBySlug(slug);
  if (!current) return [];
  return HK_DISTRICTS.filter(
    (d) => d.region === current.region && d.slug !== current.slug,
  );
}

export function getNearbySchoolNets(code: string): HkSchoolNetInfo[] {
  const current = getHkSchoolNetByCode(code);
  if (!current) return [];
  return current.nearbyNets
    .map((c) => NET_BY_CODE.get(c))
    .filter((item): item is HkSchoolNetInfo => Boolean(item));
}
