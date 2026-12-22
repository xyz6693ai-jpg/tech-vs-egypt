// 《金字塔駭客》平衡資料檔（工單14、工單15）：天賦盤＋背包擴充＋公式總表＋怪物弱點表＋出怪表＋王的台詞（總共幾格、幾個看 values.html「總數」，不在這裡手寫）
// 來源：Google 試算表「天賦表」（分頁 天賦表v1、公式總表、怪物弱點表、出怪表、平衡單05調整對照）12/09 平衡單05 版
// 之後要加格子、調數字，只改這個檔案（程式裡不寫死）
'use strict';

/* =====================================================================
 * 一、天賦盤（照「天賦表v1」一格一行）
 * 欄位：編號 | 圈 | 流派/支 | 名稱 | 白話效果 | 價錢（資料晶片） | 連到哪幾格 | 程式Key
 * 程式Key 寫法：key:數字;key:數字（同一個 key 點了幾格就加起來）
 * 工單15：WCAP1～4 價錢照平衡單05（40/160/640/2560）；背包只靠天賦擴格：PACK1（第1圈）、I08（第2圈，原「背包擴充權」改成擴一排）、
 *   PACK3（第3圈）、PACK4（第4圈）各加一整排：5×4→6×4→6×5→7×5→7×6（PACK1/3/4 天賦表上沒有，是工單15 追加的）
 * ===================================================================== */
/* =====================================================================
 * 工單22：編譯系統、編譯邊、同頻（屬性系統改版；數字都是暫定值，平衡單11 會改）
 * 名字之後可能會改：玩家看得到的名字全部在 COMPILE.names（天賦格的名字、說明也從這裡拿）
 * ===================================================================== */
const COMPILE = {
  names: {
    talent: '編譯系統', edge: '編譯邊', sync: '同頻', main: '主屬性',
    boost: { fire: '紅色編譯加速', ice: '藍色編譯加速', poison: '綠色編譯加速', bolt: '黃色編譯加速', curse: '紫色編譯加速' },
    color: { fire: '紅', ice: '藍', poison: '綠', bolt: '黃', curse: '紫' },
  },
  chance: 0.25,      // 點了「編譯系統」後，商店刷出的每把武器帶編譯邊的機率（平衡單11：20%→25%）
  colorW: { fire: 1, ice: 1, poison: 1, bolt: 1, curse: 1 }, // 五色基本權重（一樣）；「X色編譯加速」把那色 ×edgeBias
  boostMul: 4.0,     // 「X色編譯加速」每格讓該色編譯邊機率 ×4（平衡單11：×2.5→×4.0）
  mainMul: 1.0,      // 屬性遺物貼在同色編譯邊上：主屬性，效果全額（只有主屬性出特效、算同頻、弱點抗性、吃屬性天賦）
  // 工單23：「副屬性減半」整套拿掉。不在編譯邊上、或顏色不對的屬性遺物：只加純傷害（沒有特效），1～5 階＝太陽圓盤的一半
  flatDmg: [0.12, 0.30, 0.65, 1.40, 3.00],
};
const SYNC = { // 同頻：主屬性一樣的武器，所佔格數加起來分階
  tiers: [3, 6, 9],          // 幾格進第 1／2／3 階（平衡單11：4/8/12→3/6/9）
  main: [0.10, 0.20, 0.35],  // 主線：那色主屬性武器傷害 +（不動）
  hell: [0.25, 0.55, 1.10],  // 冥界（平衡單11：+25/50/80%→+25/55/110%）
};
const BORN = { mul: 0.5 }; // 工單33：天生屬性的強度＝同屬性、同階的屬性遺物 ×0.5（例如 1 階迫擊砲火 0.2×0.5＝0.1）；同色編譯再加上去的跟一般編譯一樣（遺物數字 ×COMPILE.mainMul）
const FROST_SLOW = { pct: 0.25, time: 2 }; // 工單22：冷凍砲自己的減速（不是冰屬性、不吃冰天賦）：打到的怪慢 25%、2 秒
// 工單50：天賦盤第二版「武器改造」18 格＋破解王留下的 5 格（數字先照工單50，平衡單14 再調）
const WEAPON_MOD = {
  mech: ['drone', 'dog', 'laser', 'drill', 'sat'],       // 無屬性武器（沒有天生屬性的 5 把）
  all: { dmg: 0.06, rate: 0.06 },                          // 主幹 2 格：攻速 +6%、傷害 +6%（平衡單18補：第一格傷害 +6% 換成「自動排最強」）
  drone: { dmg: 0.15, splash: 0.30, wing: 0.5 },           // 無人機：傷害、濺射範圍、★僚機每發是本體的幾成
  dog: { dmg: 0.15, cleave: 0.30, bites: 2, gap: 0.15 },   // 機械狗：傷害、順劈範圍、★每次撲咬咬幾下、兩下隔幾秒
  laser: { dmg: 0.15, rate: 0.15 },                        // 雷射：傷害、攻速、★折射一次（同樣傷害）
  drill: { dmg: 0.15, pop: 0.30, stun: 0.5 },              // 鑽頭：傷害、冒出範圍（鑽的寬度）、★頂飛暈幾秒（王一半）
  sat: { dmg: 0.15, cd: 0.10, every: 3 },                  // 衛星：傷害、冷卻 -、★每幾次轟炸多一道光柱
  boss: { dmg: 0.08, qteTime: 0.4, buffTime: 1, failCut: 0.4 }, // 破解王：對王傷害（每格）、王招限時 +秒、破解成功加成多幾秒、王招失敗懲罰時間 -%
};
// 工單72 §十二（董事長 12/20 定）：所有遺物開局就在商店和補丁池裡，不用解鎖（武器照舊要點天賦解鎖）；原本解鎖遺物的 5 格天賦改成該屬性遺物效果 +RELIC_TAL_UP
const RELIC_ALL_OPEN = true, RELIC_TAL_UP = 0.15;
const CTLX_RULE = { up: 0.15 };       // 工單50：機率操控大天賦 CTLX：刷新商店時每格直接出高一階的機率（董事長之後可能換成「編譯邊一定出」）
const FIRST_CLEAR_CHIPS = [10, 15, 25, 40, 55, 75, 100, 130, 170, 220, 280, 380]; // 工單71（平衡單16）：10/20/35/60/100/160/240/360/520/750/1100/1500（總 4855）→ 總 1500｜ 工單51（平衡單14）：第 1～12 章王第一次打倒給的晶片（原本給「夠點下一圈一格」）
const SHOP_SLOTS = { start: 1, max: 3 }; // 工單50：商店開局 1 格；「商店擴充 I／II」各 +1，最多 3 格

// 工單70 #24：天賦「緊急護盾」（內圈 I05，換掉「開局算力 +18」）：基地血掉到 at 以下時無敵 t 秒，每波一次
const E_SHIELD = { at: 0.3, t: 2.5 };
const TALENT_ROWS = `
T000|0|核心|駭客核心|天賦盤起點，免費且開局已點亮|0|I01/I02/I03/I04/I05/I06/PACK1|
I01|1|內圈/基礎|火力超頻|所有武器攻擊力 +15%|10|I02/PACK1/T000/CUR01|atk:0.15
I02|1|內圈/基礎|射速強化|所有武器攻擊速度 +15%|10|I01/I03/T000/FIR01|rate:0.15
I03|1|內圈/基礎|基地加固|基地最大血量 +30%|10|I02/I04/T000/BLT01/I08|lifePct:0.3
I04|1|內圈/基礎|裝甲護盾|基地受到怪物傷害 -15%|10|I03/I05/T000/I08/I09/W03b|dmgReduce:0.15
I05|1|內圈/基礎|緊急護盾|基地血掉到 ${Math.round(E_SHIELD.at * 100)}% 以下時，無敵 ${E_SHIELD.t} 秒（每波一次）|10|I04/I06/T000/W01a/I12|eShield:1
I06|1|內圈/基礎|資料萃取|晶片掉得更頻繁（多 20%）|10|I05/PACK1/T000/ICE01/CMP1|shardPct:0.2
PACK1|1|內圈/背包|背包擴充 I|背包多開一整排格子（5×4 → 6×4）|10|I06/I01/T000/POI01|packRow:1
I07|2|內圈/解鎖|戰術視野|補丁選項從 2 個解鎖為 3 個|120|I12/I11|pickSlots:1
I08|2|內圈/解鎖|背包擴充 II|背包多開一整排格子（6×4 → 6×5）|120|I03/PACK3/I04/WCAP1|packRow:1
I09|2|內圈/解鎖|備用背包 I|打開暫存區左邊 2×2 共 4 格（開局上鎖；照形狀擺、可以轉；放這裡不上戰場、沒有相鄰加成）|120|I04/SELL1|reservePack:4
I10|2|內圈/解鎖|商店刷新 I|解鎖局內商店刷新功能（每波最多 3 次）|120|I12/I11|rerollUnlock:3
I11|2|內圈/解鎖|商店刷新 II|每波商店刷新上限 +3 次，刷新費 -1 算力|120|I10/LOCK1/I07/LUCK1|rerollMax:3;rerollCut:1
I12|2|內圈/商店|商店擴充 I|局內商店從 ${SHOP_SLOTS.start} 格變 ${SHOP_SLOTS.start + 1} 格|10|I05/I10/I07|shopSlot:1
CMP1|2|內圈/編譯|${COMPILE.names.talent}|解鎖「${COMPILE.names.edge}」：商店刷出的武器有 ${Math.round(COMPILE.chance * 100)}% 機率在外框帶一段${COMPILE.names.edge}（紅、藍、綠、黃、紫）。把同色的屬性遺物貼在${COMPILE.names.edge}上，${COMPILE.names.edge}亮起來，武器變成那個屬性（${COMPILE.names.main}）：打得出燒傷、冰凍、中毒、跳電、詛咒，算弱點抗性、吃屬性天賦。沒貼在${COMPILE.names.edge}上的屬性遺物只加傷害、沒有特效。${COMPILE.names.main}一樣的武器格數加起來，湊到 ${SYNC.tiers.join('／')} 格有「${COMPILE.names.sync}」加傷|120|I06/I13/I15|compile:1
I13|2|內圈/解鎖|暴擊模組|解鎖暴擊系統：基礎暴擊率 +10%、暴傷 ×2.0|120|CMP1/I14|critUnlock:1;crit:0.1
I14|2|內圈/解鎖|精密瞄準|所有武器暴擊率 +5%、暴擊傷害 +25%|120|I13|crit:0.05;critDmg:0.25
I15|2|內圈/解鎖|四階合成|解鎖武器與遺物合成上限 3 階 → 4 階|120|CMP1/I16|maxTierUp:1
I16|2|內圈/解鎖|五階傳說|解鎖武器與遺物合成上限 4 階 → 5 階|120|I15|maxTierUp:1
ICE01|2|冰/主幹|解鎖：冷凍砲|點亮時商店會賣冰屬性武器「冷凍砲」|60|I06/ICE02|unlockItem_frost:1
ICE02|2|冰/主幹|冰遺物強化|冰屬性遺物（孔蘇冰鏡）效果 +${Math.round(RELIC_TAL_UP * 100)}%|120|ICE01/ICE04|relicUp_ice:${RELIC_TAL_UP}
ICE03|4|冰/主幹|${COMPILE.names.boost.ice}|出現冰${COMPILE.names.edge}的機率 ×${COMPILE.boostMul}（要先點「${COMPILE.names.talent}」才有${COMPILE.names.edge}）|1000|ICE04|edgeBias_ice:${COMPILE.boostMul}
ICE04|3|冰/主幹|寒霜強化|強化冰武器自帶寒霜：觸發機率 +10%（基礎15%→25%，每件冰裝另+5%）、減速 25%→35%、時間 1.5→2.0秒、冰屬性傷害 +5%（原第 1 格併過來）|300|ICE02/ICE03/ICE05/ICE06|iceLv1:1;iceProc:0.1;slowUp:0.1;slowTime:0.5;iceDmg:0.05
ICE05|4|冰/主幹|凜風滲透|寒霜觸發機率 +8%|1000|ICE04/ICE07|iceProc:0.08
ICE06|4|冰/主幹|凝霜延時|寒霜減速持續時間 +0.8 秒、減速額外 +5%|1000|ICE04/ICE11|slowTime:0.8;slowUp:0.05
ICE07|5|冰/控場支|極寒冰凍|解鎖冰特效2級：寒霜中的怪被打有 8% 機率整隻冰凍 0.8 秒（王減半）|2400|ICE05/ICE08|iceLv2:1;freezeProc:0.08
ICE08|5|冰/控場支|凍土擴散|冰凍觸發機率 +3%|2400|ICE07/ICE09|freezeProc:0.03
ICE09|6|冰/控場支|永凍枷鎖|冰凍持續時間 +0.35 秒|4800|ICE08/ICE10|freezeTime:0.35
ICE10|6|冰/控場支|絕對零度|被冰凍的怪受到的所有傷害 +22%，且解凍後減速重置|4800|ICE09/C05|frozenDmg:0.22
ICE11|5|冰/碎冰支|碎冰濺射|解鎖冰特效3級：受冰影響的怪死掉時碎開濺射半徑 55（最多 3 隻），造成最大血量 18% 冰傷|2400|ICE06/ICE12|iceLv3:1;iceShatter:0.18;shatterRadius:55;shatterBaseTargets:3
ICE12|5|冰/碎冰支|冰片飛散|碎冰濺射範圍 +30%、最多多打 2 隻怪（3→5隻）|2400|ICE11/ICE13|shatterArea:0.3;shatterTargets:2
ICE13|6|冰/碎冰支|鋒利冰稜|碎冰濺射傷害額外 +40%|4800|ICE12/ICE14|shatterDmg:0.4
ICE14|6|冰/碎冰支|冰爆連鎖|被碎冰打到的怪也會立刻染上寒霜，且冰傷 +10%|4800|ICE13/C01|shatterSlow:1;iceDmg:0.1
POI01|2|毒/主幹|解鎖：蜂群無人機|點亮時商店會賣毒屬性武器「蜂群無人機」|60|PACK1/POI02|unlockItem_swarm:1
POI02|2|毒/主幹|毒遺物強化|毒屬性遺物（眼鏡蛇冠）效果 +${Math.round(RELIC_TAL_UP * 100)}%|120|POI01/POI04|relicUp_poison:${RELIC_TAL_UP}
POI03|4|毒/主幹|${COMPILE.names.boost.poison}|出現毒${COMPILE.names.edge}的機率 ×${COMPILE.boostMul}（要先點「${COMPILE.names.talent}」才有${COMPILE.names.edge}）|1000|POI04|edgeBias_poison:${COMPILE.boostMul}
POI04|3|毒/主幹|劇毒疊層強化|強化毒裝備自帶中毒：觸發機率 +10%（基礎15%→25%，每件毒裝另+5%）、疊層上限 2→4 層、毒屬性傷害 +5%（原第 1 格併過來）|300|POI02/POI03/POI05/POI06|poisonLv1:1;poisonProc:0.1;poisonStack:2;poisonDmg:0.05
POI05|4|毒/主幹|滲透毒針|中毒觸發機率 +8%|1000|POI04/POI07|poisonProc:0.08
POI06|4|毒/主幹|滯留毒液|中毒持續時間 +1.0 秒|1000|POI04/POI11|poisonTime:1
POI07|5|毒/疊毒支|深層猛毒|中毒最大疊層上限 +2 層|2400|POI05/POI08|poisonStack:2
POI08|5|毒/疊毒支|雙倍注射|上毒時有 25% 機率一次疊 2 層|2400|POI07/POI09|doublePoison:0.25
POI09|6|毒/疊毒支|蝕骨腐化|每層中毒使該怪受到的所有傷害 +2.5%|4800|POI08/POI10|poisonVulnPerStack:0.025
POI10|6|毒/疊毒支|蛇王劇毒|中毒疊滿層時，毒傷額外 +35%（對王有效）|4800|POI09/C01|poisonMaxBonus:0.35
POI11|5|毒/毒霧支|毒霧爆散|解鎖毒特效2級：中毒的怪死掉炸開半徑 70 毒霧，把半數毒層傳給旁邊 2 隻怪|2400|POI06/POI12|poisonLv2:1;poisonSpread:2;poisonSpreadRadius:70
POI12|5|毒/毒霧支|瘴氣蔓延|毒霧擴散範圍 +30%（70→91）、多傳 1 隻|2400|POI11/POI13|poisonSpreadArea:0.3;poisonSpread:1
POI13|6|毒/毒霧支|毒沼殘留|解鎖毒特效3級：毒死的怪在地上留 3 秒毒池（半徑 28），走過的怪持續疊毒|4800|POI12/POI14|poisonLv3:1;poisonPuddle:3;puddleRadius:28
POI14|6|毒/毒霧支|腐蝕深潭|毒池傷害 +35%、持續時間 +1.5 秒、且毒傷 +10%|4800|POI13/C02|puddleDmg:0.35;puddleTime:1.5;poisonDmg:0.1
CUR01|2|詛咒/主幹|解鎖：聲波塔|點亮時商店會賣詛咒屬性武器「聲波塔」|60|I01/CUR02|unlockItem_sonic:1
CUR02|2|詛咒/主幹|詛咒遺物強化|詛咒屬性遺物（法老詛咒）效果 +${Math.round(RELIC_TAL_UP * 100)}%|120|CUR01/CUR04|relicUp_curse:${RELIC_TAL_UP}
CUR03|4|詛咒/主幹|${COMPILE.names.boost.curse}|出現詛咒${COMPILE.names.edge}的機率 ×${COMPILE.boostMul}（要先點「${COMPILE.names.talent}」才有${COMPILE.names.edge}）|1000|CUR04|edgeBias_curse:${COMPILE.boostMul}
CUR04|3|詛咒/主幹|法老咒印強化|強化詛咒裝備自帶咒印：觸發機率 +10%（基礎15%→25%，每件咒裝另+5%）、易傷 +15%→+24%、時間 3→4秒、詛咒傷害 +5%、全武器攻擊 +10%（原第 1 格併過來）|300|CUR02/CUR03/CUR05/CUR06|curseLv1:1;curseProc:0.1;curseVuln:0.09;curseTime:1;curseDmg:0.05;atk:0.1
CUR05|4|詛咒/主幹|厄運纏身|詛咒觸發機率 +8%|1000|CUR04/CUR07|curseProc:0.08
CUR06|4|詛咒/主幹|久咒不散|詛咒持續時間 +1.0 秒|1000|CUR04/CUR11|curseTime:1
CUR07|5|詛咒/削弱支|深淵破防|被詛咒的怪受到的傷害額外 +16%|2400|CUR05/CUR08|curseVuln:0.16
CUR08|5|詛咒/削弱支|詛咒爆發|解鎖詛咒特效2級：被詛咒的怪死掉爆開（半徑 70），對周圍最多3隻造成該怪最大血量 2% 詛咒傷（對王×0.25）並傳咒 1 隻|2400|CUR07/CUR09|curseLv2:1;curseBoomHp:0.02;curseSpread:1;curseBoomRadius:70
CUR09|6|詛咒/削弱支|沉重枷鎖|被詛咒的怪移動速度 -15%、攻擊基地傷害 -10%|4800|CUR08/CUR10|curseSlow:0.15;curseWeakenAtk:0.1
CUR10|6|詛咒/削弱支|弒王審判|對被詛咒的王傷害額外 +30%，小怪血低於 12% 直接斬殺|4800|CUR09/C02|curseBoss:0.3;curseExec:0.12
CUR11|5|詛咒/木乃伊支|亡靈喚醒|解鎖詛咒特效3級：被詛咒的怪死掉有 20% 機率變成我方小木乃伊擋路（上限 3 隻、每隻血量 = 4 + 波數×0.3、存活 10 秒）|2400|CUR06/CUR12|curseLv3:1;mummyProc:0.2;mummyCap:3;mummyBaseHp:4;mummyWaveHp:0.3;mummyLifeSec:10
CUR12|5|詛咒/木乃伊支|死靈契約|小木乃伊喚醒機率 +8%（20%→28%）|2400|CUR11/CUR13|mummyProc:0.08
CUR13|6|詛咒/木乃伊支|堅韌繃帶|小木乃伊血量 +50%，每 1.5 秒撲咬靠近敵人造成 0.8× 我方平均武器單發傷（詛咒屬）|4800|CUR12/CUR14|mummyHp:0.5;mummyBite:1;mummyBiteCd:1.5;mummyBiteMul:0.8
CUR14|6|詛咒/木乃伊支|亡靈軍團|小木乃伊同時存在上限 +2 隻（3→5 隻），死掉時爆炸（半徑 50）造成自身最大血量 1.5× 詛咒傷並上咒 3 秒，且詛咒傷 +10%|4800|CUR13/C03|mummyCap:2;mummyBoom:1;mummyBoomRadius:50;mummyBoomHpMul:1.5;curseDmg:0.1
FIR01|2|火/主幹|解鎖：迫擊砲|點亮時商店會賣火屬性武器「迫擊砲」|60|I02/FIR02|unlockItem_mortar:1
FIR02|2|火/主幹|火遺物強化|火屬性遺物（拉神之焰）效果 +${Math.round(RELIC_TAL_UP * 100)}%|120|FIR01/FIR04|relicUp_fire:${RELIC_TAL_UP}
FIR03|4|火/主幹|${COMPILE.names.boost.fire}|出現火${COMPILE.names.edge}的機率 ×${COMPILE.boostMul}（要先點「${COMPILE.names.talent}」才有${COMPILE.names.edge}）|1000|FIR04|edgeBias_fire:${COMPILE.boostMul}
FIR04|3|火/主幹|點燃強化|強化火武器自帶點燃：觸發機率 +10%（基礎15%→25%，每件火裝另+5%）、燃燒時間 2→3 秒、火屬性傷害 +5%（原第 1 格併過來）|300|FIR02/FIR03/FIR05/FIR06|fireLv1:1;fireProc:0.1;burnTime:1;fireDmg:0.05
FIR05|4|火/主幹|助燃火種|點燃觸發機率 +8%|1000|FIR04/FIR07|fireProc:0.08
FIR06|4|火/主幹|延燒不息|燃燒持續時間 +1.0 秒|1000|FIR04/FIR11|burnTime:1
FIR07|5|火/燃燒支|野火蔓延|燃燒會傳給旁邊半徑 55 內 1 隻還沒燒的怪|2400|FIR05/FIR08|burnSpread:1;burnSpreadRadius:55
FIR08|5|火/燃燒支|高溫灼燒|燃燒每秒傷害 +22%|2400|FIR07/FIR09|burnDmg:0.22
FIR09|6|火/燃燒支|烈焰擴散|野火多傳 1 隻、傳染範圍 +30%|4800|FIR08/FIR10|burnSpread:1;burnSpreadArea:0.3
FIR10|6|火/燃燒支|太陽火浪|解鎖火特效3級：每 4 秒向前推出一道全寬火浪（往前推過大半個戰場），對整排怪造成 1.4× 全隊火DPS 傷害並重新點燃 3 秒|4800|FIR09/C03|fireLv3:1;fireWave:1;fireWaveCd:4;fireWaveMul:1.4;fireWaveRange:320
FIR11|5|火/爆炎支|焚屍爆炎|解鎖火特效2級：燃燒中的怪死掉時爆炸（半徑 45），對周圍造成 2× 燃燒秒傷|2400|FIR06/FIR12|fireLv2:1;burnBoom:2;burnBoomRadius:45
FIR12|5|火/爆炎支|爆炎擴大|焚爆範圍 +30%|2400|FIR11/FIR13|burnBoomArea:0.3
FIR13|6|火/爆炎支|白藍高溫|焚爆傷害額外 +30%、火屬性傷害 +10%|4800|FIR12/FIR14|burnBoomDmg:0.3;fireDmg:0.1
FIR14|6|火/爆炎支|隕石天降|每累積燃燒 15 怪秒砸下一顆隕石（半徑 65），造成 2.5× 全隊火DPS 範圍火傷並附帶點燃 3 秒|4800|FIR13/C04|meteor:1;meteorBurnSecs:15;meteorRadius:65;meteorMul:2.5
BLT01|2|雷/主幹|解鎖：特斯拉線圈|點亮時商店會賣雷屬性武器「特斯拉線圈」|60|I03/BLT02|unlockItem_tesla:1
BLT02|2|雷/主幹|雷遺物強化|雷屬性遺物（賽特雷杖）效果 +${Math.round(RELIC_TAL_UP * 100)}%|120|BLT01/BLT04|relicUp_bolt:${RELIC_TAL_UP}
BLT03|4|雷/主幹|${COMPILE.names.boost.bolt}|出現雷${COMPILE.names.edge}的機率 ×${COMPILE.boostMul}（要先點「${COMPILE.names.talent}」才有${COMPILE.names.edge}）|1000|BLT04|edgeBias_bolt:${COMPILE.boostMul}
BLT04|3|雷/主幹|電弧跳躍強化|強化雷武器自帶電弧：觸發機率 +20%（基礎15%→35%，每件雷裝另+5%）、電弧基礎跳數 1→2 隻、雷屬性傷害 +5%、全武器攻擊 +15%（原第 1 格併過來）|300|BLT02/BLT03/BLT05/BLT06|boltLv1:1;boltProc:0.2;boltJump:1;boltDmg:0.05;atk:0.15
BLT05|4|雷/主幹|高壓放電|電弧觸發機率 +8%|1000|BLT04/BLT07|boltProc:0.08
BLT06|4|雷/主幹|長距電弧|電弧跳躍距離 +35%|1000|BLT04/BLT11|boltRange:0.35
BLT07|5|雷/連鎖支|連環閃電|電弧跳躍隻數 +1|2400|BLT05/BLT08|boltJump:1
BLT08|5|雷/連鎖支|高壓傳導|電弧跳躍傷害 +25%|2400|BLT07/BLT09|boltArcDmg:0.25
BLT09|6|雷/連鎖支|極速雷網|電弧跳躍隻數再 +1|4800|BLT08/BLT10|boltJump:1
BLT10|6|雷/連鎖支|連鎖過載|電弧跳滿上限時最後一隻暈眩 0.4 秒，且雷傷 +10%|4800|BLT09/C04|boltStun:0.4;boltDmg:0.1
BLT11|5|雷/雷暴支|天降落雷|解鎖雷特效2級：雷擊時 12% 機率在目標頭頂劈落雷（半徑 45、1.5× 雷傷）|2400|BLT06/BLT12|boltLv2:1;strikeProc:0.12;strikeRadius:45
BLT12|5|雷/雷暴支|雷雲聚集|落雷觸發機率 +4%|2400|BLT11/BLT13|strikeProc:0.04
BLT13|6|雷/雷暴支|轟鳴雷柱|落雷範圍 +30%、傷害 +15%|4800|BLT12/BLT14|strikeArea:0.3;strikeDmg:0.15
BLT14|6|雷/雷暴支|沙暴雷霆|解鎖雷特效3級：每 6 秒降下整片雷暴，劈打場上血最多 3 隻怪（各吃 1.2× 總DPS）|4800|BLT13/C05|boltLv3:1;thunderStorm:1
C01|6|組合/冰毒|霜毒結晶|【需冰+毒裝】中毒且減速/冰凍的怪受冰/毒傷 +40%、毒持續傷 +45%，死亡引爆（半徑 75）60% 剩餘毒傷|4800|ICE14/POI10|combo_ice_poison:1;comboRadius:75
C02|6|組合/毒詛咒|瘟疫咒怨|【需毒+詛咒裝】毒與詛咒互相傳染，每層毒額外增加詛咒易傷 +1.5%（上限12層）|4800|POI14/CUR10|combo_poison_curse:1
C03|6|組合/詛咒火|冥火焚魂|【需詛咒+火裝】被詛咒且燃燒的怪燃燒傷害 +20%，死亡必爆（半徑 55）1.8× 燃燒範圍傷|4800|CUR14/FIR10|combo_curse_fire:1;comboRadius:55
C04|6|組合/火雷|超載電漿|【需火+雷裝】雷擊打中燃燒中的怪觸發超載電漿爆炸（半徑 80、2.6× 無屬性範圍傷）|4800|FIR14/BLT10|combo_fire_bolt:1;comboRadius:80
C05|6|組合/雷冰|極地超導|【需雷+冰裝】電弧打中寒霜/冰凍怪傷害 ×1.20 且額外多跳 1 隻|4800|BLT14/ICE10|combo_bolt_ice:1
W01a|2|破解王/打王|打王傷害 I|對王傷害 +${Math.round(WEAPON_MOD.boss.dmg * 100)}%|120|I05/W02a/W04b|bossDmg:${WEAPON_MOD.boss.dmg}
W01b|2|破解王/王招|破解時間 I|王招限時 +${WEAPON_MOD.boss.qteTime} 秒|120|W02a/W02b|qteTime:${WEAPON_MOD.boss.qteTime}
W02a|2|破解王/打王|打王傷害 II|對王傷害再 +${Math.round(WEAPON_MOD.boss.dmg * 100)}%|120|W01a/W01b|bossDmg:${WEAPON_MOD.boss.dmg}
W02b|3|破解王/王招|破解餘威|破解成功的傷害加成時間 +${WEAPON_MOD.boss.buffTime} 秒|400|W01b/W03a|qteBuffTime:${WEAPON_MOD.boss.buffTime}
W03a|4|破解王/王招|沉著應對|王招失敗的懲罰時間 -${Math.round(WEAPON_MOD.boss.failCut * 100)}%|1000|W02b|qteFailCut:${WEAPON_MOD.boss.failCut}
W03b|2|內圈/自動排|自動排最強 I|「自動排最強」每局免費 +1 次（自動把背包排成傷害最高的樣子）。三格可以疊，最多每局免費 3 次|120|I04/W04a|autoBest:1
W04a|3|武器改造/主幹|機械改造 I|無屬性武器（無人機、機械狗、機械蜘蛛、鑽頭、衛星）攻速 +${Math.round(WEAPON_MOD.all.rate * 100)}%|400|W03b/W05a|wmRate:${WEAPON_MOD.all.rate}
W04b|3|按鍵/Ctrl+C|中斷加速 I|Ctrl+C 冷卻 -3 秒（15 → 12 秒）|400|W01a/W05b/W06b|ctrlcCd:3
W05a|3|武器改造/主幹|機械改造 II|無屬性武器傷害 +${Math.round(WEAPON_MOD.all.dmg * 100)}%|400|W04a/W06a/W08a/W09a/W10b/W11b|wmDmg:${WEAPON_MOD.all.dmg}
W05b|4|按鍵/Ctrl+C|中斷當機|Ctrl+C 打斷成功，王當機 2 秒（不走也不打）|1000|W04b/W07c|ctrlcStun:2
W06a|4|武器改造/無人機|無人機：強化彈藥|無人機傷害 +${Math.round(WEAPON_MOD.drone.dmg * 100)}%|1000|W05a/W07a|wmDmg_drone:${WEAPON_MOD.drone.dmg}
W06b|4|按鍵/Ctrl+Z|倒帶加速|Ctrl+Z 冷卻 -5 秒（40 → 35 秒）|1000|W04b/W09c|ctrlzCd:5
W07a|5|武器改造/無人機|無人機：擴散彈|無人機濺射範圍 +${Math.round(WEAPON_MOD.drone.splash * 100)}%|2400|W06a/W07b|wmSplash_drone:${WEAPON_MOD.drone.splash}
W07b|6|武器改造/無人機|無人機：僚機|每台無人機多帶一台小僚機一起打（僚機每發是本體的 ${Math.round(WEAPON_MOD.drone.wing * 100)}%）|4800|W07a|wmWing_drone:${WEAPON_MOD.drone.wing}
W07c|5|按鍵/Ctrl+C|中斷加速 II|Ctrl+C 冷卻再 -4 秒（12 → 8 秒）|2400|W05b/W12c|ctrlcCd:4
W08a|4|武器改造/機械狗|機械狗：鈦合金牙|機械狗傷害 +${Math.round(WEAPON_MOD.dog.dmg * 100)}%|1000|W05a/W08b|wmDmg_dog:${WEAPON_MOD.dog.dmg}
W08b|5|武器改造/機械狗|機械狗：大口咬|機械狗順劈範圍 +${Math.round(WEAPON_MOD.dog.cleave * 100)}%|2400|W08a/W08c|wmCleave_dog:${WEAPON_MOD.dog.cleave}
W08c|6|武器改造/機械狗|機械狗：連咬|每次撲咬咬 ${WEAPON_MOD.dog.bites} 下|4800|W08b|wmBite_dog:1
W09a|4|武器改造/機械蜘蛛|機械蜘蛛：聚焦鏡|機械蜘蛛傷害 +${Math.round(WEAPON_MOD.laser.dmg * 100)}%|1000|W05a/W09b|wmDmg_laser:${WEAPON_MOD.laser.dmg}
W09b|5|武器改造/機械蜘蛛|機械蜘蛛：快速充能|機械蜘蛛攻速 +${Math.round(WEAPON_MOD.laser.rate * 100)}%|2400|W09a/W10a|wmRate_laser:${WEAPON_MOD.laser.rate}
W09c|5|按鍵/Ctrl+Z|倒帶快充|Ctrl+Z 冷卻再 -4 秒|2400|W06b/W11c|ctrlzCd:4
W10a|6|武器改造/機械蜘蛛|機械蜘蛛：折射|光束打到最後一隻後再折射一次，打向旁邊最近的一隻（同樣傷害，一路上的怪都打到）|4800|W09b|wmRefract_laser:1
W10b|4|武器改造/鑽頭|鑽頭：硬化鑽頭|鑽頭傷害 +${Math.round(WEAPON_MOD.drill.dmg * 100)}%|1000|W05a/W10c|wmDmg_drill:${WEAPON_MOD.drill.dmg}
W10c|5|武器改造/鑽頭|鑽頭：鑽得更寬|從地底冒出的範圍 +${Math.round(WEAPON_MOD.drill.pop * 100)}%|2400|W10b/W11a|wmPop_drill:${WEAPON_MOD.drill.pop}
W11a|6|武器改造/鑽頭|鑽頭：頂飛|冒出時把怪頂飛，暈 ${WEAPON_MOD.drill.stun} 秒（王一半）|4800|W10c|wmStun_drill:${WEAPON_MOD.drill.stun}
W11b|4|武器改造/衛星|衛星：校準|衛星傷害 +${Math.round(WEAPON_MOD.sat.dmg * 100)}%|1000|W05a/W12a|wmDmg_sat:${WEAPON_MOD.sat.dmg}
W11c|6|內圈/自動排|自動排最強 III|「自動排最強」每局免費 +1 次（自動把背包排成傷害最高的樣子）。三格可以疊，最多每局免費 3 次|4800|W09c|autoBest:1
W12a|5|武器改造/衛星|衛星：快速冷卻|衛星冷卻 -${Math.round(WEAPON_MOD.sat.cd * 100)}%|2400|W11b/W12b|wmCd_sat:${WEAPON_MOD.sat.cd}
W12b|6|武器改造/衛星|衛星：雙光柱|每 ${WEAPON_MOD.sat.every} 次轟炸，多打一道光柱給血最多的那隻（同樣傷害）|4800|W12a|wmBeam_sat:1
W12c|6|按鍵/Ctrl+C|中斷當機 II|Ctrl+C 打斷成功，王再多當機 1 秒|4800|W07c|ctrlcStun:1
CTL01|3|機率操控/封鎖|不出冰|商店不賣冰屬性遺物、編譯邊不會是藍色、補丁不出冰選項，其他顏色更容易出|400|CTL02/CTL11|banElem_ice:1
CTL02|3|機率操控/封鎖|不出毒|商店不賣毒屬性遺物、編譯邊不會是綠色、補丁不出毒選項，其他顏色更容易出|400|CTL01/CTL03/CTL12|banElem_poison:1
CTL03|3|機率操控/封鎖|不出詛咒|商店不賣詛咒屬性遺物、編譯邊不會是紫色、補丁不出詛咒選項，其他顏色更容易出|400|CTL02/CTL04/CTL13|banElem_curse:1
CTL04|3|機率操控/封鎖|不出火|商店不賣火屬性遺物、編譯邊不會是紅色、補丁不出火選項，其他顏色更容易出|400|CTL03/CTL05/CTL14|banElem_fire:1
CTL05|3|機率操控/封鎖|不出雷|商店不賣雷屬性遺物、編譯邊不會是黃色、補丁不出雷選項，其他顏色更容易出|400|CTL04/CTLX/CTL15|banElem_bolt:1
CTL06|4|機率操控/加權|冰多出|冰屬性遺物與冷凍砲（天生冰）出現率 ×2.2|1000|CTL07/CTL11|boostElem_ice:2.2
CTL07|4|機率操控/加權|毒多出|毒屬性遺物與蜂群無人機（天生毒）出現率 ×2.2|1000|CTL06/CTL08/CTL12|boostElem_poison:2.2
CTL08|4|機率操控/加權|詛咒多出|詛咒遺物與聲波塔（天生詛咒）出現率 ×2.2|1000|CTL07/CTL09/CTL13|boostElem_curse:2.2
CTL09|4|機率操控/加權|火多出|火屬性遺物與迫擊砲（天生火）出現率 ×2.2|1000|CTL08/CTL10/CTL14|boostElem_fire:2.2
CTL10|4|機率操控/加權|雷多出|雷屬性遺物與特斯拉線圈（天生雷）出現率 ×2.2|1000|CTL09/CTLX/CTL15|boostElem_bolt:2.2
CTL11|3|機率操控/武器|多出機械蜘蛛|「機械蜘蛛」在商店出現機率提高為 2.5 倍|400|PACK3/CTL12/CTL01/CTL06|boostItem_laser:2.5
CTL12|3|機率操控/武器|多出迫擊砲|「迫擊砲」在商店出現機率提高為 2.5 倍|400|CTL11/CTL13/CTL02/CTL07|boostItem_mortar:2.5
CTL13|3|機率操控/武器|多出蜂群|「蜂群無人機」在商店出現機率提高為 2.5 倍|400|CTL12/CTL14/CTL03/CTL08|boostItem_swarm:2.5
CTL14|3|機率操控/武器|多出衛星|「衛星光炮」在商店出現機率提高為 2.5 倍|400|CTL13/CTL15/CTL04/CTL09|boostItem_sat:2.5
CTL15|3|機率操控/武器|多出鑽頭|「電漿鑽頭」在商店出現機率提高為 2.5 倍|400|CTL14/CTLX/CTL05/CTL10|boostItem_drill:2.5
CTLX|5|機率操控/大天賦|越級刷新|刷新商店時，每格有 ${Math.round(CTLX_RULE.up * 100)}% 機率直接出高一階（最高 5 階）|2400|CTL15/CTL05/CTL10|shopTierUp:${CTLX_RULE.up}
WCAP1|2|內圈/武器上限|武器上限 I|背包裡武器總數上限 +1（4→5 把）|120|I08/WCAP2|weaponCap:1
WCAP2|3|內圈/武器上限|武器上限 II|背包裡武器總數上限 +1（5→6 把）；點亮時商店會賣武器「電漿鑽頭」|400|WCAP1/WCAP3|weaponCap:1;unlockItem_drill:1
WCAP3|4|內圈/武器上限|武器上限 III|背包裡武器總數上限 +1（6→7 把）；點亮時商店會賣武器「衛星光炮」|1000|WCAP2/WCAP4|weaponCap:1;unlockItem_sat:1
WCAP4|5|內圈/武器上限|武器上限 IV|背包裡武器總數上限 +1（7→8 把）|2400|WCAP3|weaponCap:1
PACK3|3|內圈/背包|背包擴充 III|背包多開一整排格子（6×5 → 7×5）|400|I08/PACK4/CTL11|packRow:1
PACK4|4|內圈/背包|背包擴充 IV|背包多開一整排格子（7×5 → 7×6）|1000|PACK3|packRow:1
LOCK1|3|內圈/商店|商店擴充 II|局內商店從 ${SHOP_SLOTS.start + 1} 格變 ${SHOP_SLOTS.start + 2} 格（最多 ${SHOP_SLOTS.max} 格）|400|I11/LOCK2|shopSlot:1
LOCK2|4|內圈/鎖定|鎖定次數 I|商店鎖定每局多 1 次（1 → 2 次）|1000|LOCK1/LOCK3|lockN:1
LOCK3|5|內圈/鎖定|鎖定次數 II|商店鎖定每局多 1 次（2 → 3 次）|2400|LOCK2/LOCK4|lockN:1
LOCK4|6|內圈/鎖定|鎖定次數 III|商店鎖定每局多 1 次（3 → 4 次）|4800|LOCK3|lockN:1
LUCK1|3|內圈/高階機率|高階機率 I|商店 4、5 階出現機率提高（tierLuck +0.25）|400|I11/LUCK2|tierLuck:0.25
LUCK2|4|內圈/自動排|自動排最強 II|「自動排最強」每局免費 +1 次（自動把背包排成傷害最高的樣子）。三格可以疊，最多每局免費 3 次|1000|LUCK1/LUCK3|autoBest:1
LUCK3|5|內圈/高階機率|高階機率 II|商店 4、5 階出現機率提高（tierLuck +0.25）|2400|LUCK2/LUCK4|tierLuck:0.25
LUCK4|6|內圈/高階機率|高階機率 III|商店 4、5 階出現機率提高到最高（4 階最高約 2%、5 階最高 0.75%）|4800|LUCK3|tierLuck:0.25
SELL1|2|內圈/備用背包|備用背包 II|暫存區再開 1 直排（2×2 → 2×3）（工單43：原「賣價退款」換掉）|120|I09/SELL2|reservePack:2
SELL2|3|內圈/備用背包|備用背包 III|暫存區再開 1 直排（2×3 → 2×4）（工單43：原「賣價退款」換掉）|300|SELL1/SELL3|reservePack:2
SELL3|4|內圈/備用背包|備用背包 IV|暫存區再開 1 直排（2×4 → 2×5）（工單43：原「賣價退款」換掉）|800|SELL2/SELL4|reservePack:2
SELL4|5|內圈/備用背包|備用背包 V|暫存區再開 2 直排（2×5 → 2×7）（工單43：原「賣價退款」換掉）|1800|SELL3|reservePack:4
`;
// 工單14 留下來的「還沒做」清單：工單15 全部做完了，清空
const TALENT_LATER_KEYS = [];
const TALENT_TODO_KEYS = [];

/* 平衡單18補 三：v0.72 的天賦價錢（只列跟現在不一樣的）。舊存檔第一次讀到新天賦盤時，點亮格子「舊價總和 − 新價總和」大於 0 就補成晶片，只補一次（js/talent.js talReprice） */
const TAL_COST_V72 = {
  120: 'W02b',
  900: 'SELL2',
  1400: 'ICE03 POI03 CUR03 FIR03 BLT03 W03a W03b W04a W04b W05a CTL01 CTL02 CTL03 CTL04 CTL05 CTL11 CTL12 CTL13 CTL14 CTL15 WCAP2 PACK3 LOCK1 LUCK1',
  1500: 'SELL3',
  1800: 'ICE04 ICE05 ICE06 POI04 POI05 POI06 CUR04 CUR05 CUR06 FIR04 FIR05 FIR06 BLT04 BLT05 BLT06 W05b W06a W06b W08a W09a W10b W11b CTL06 CTL07 CTL08 CTL09 CTL10 WCAP3 PACK4 LOCK2 LUCK2',
  2800: 'SELL4',
  3200: 'ICE07 ICE08 ICE11 ICE12 POI07 POI08 POI11 POI12 CUR07 CUR08 CUR11 CUR12 FIR07 FIR08 FIR11 FIR12 BLT07 BLT08 BLT11 BLT12 W07a W07c W08b W09b W09c W10c W12a CTLX WCAP4 LOCK3 LUCK3',
  5500: 'ICE09 ICE10 ICE13 ICE14 POI09 POI10 POI13 POI14 CUR09 CUR10 CUR13 CUR14 FIR09 FIR10 FIR13 FIR14 BLT09 BLT10 BLT13 BLT14 C01 C02 C03 C04 C05 W07b W08c W10a W11a W11c W12b W12c LOCK4 LUCK4',
};

/* ---------------- 天賦盤規則（公式總表） ---------------- */
const TALENT_RULES = {
  litStart: 10,        // 開局點亮上限 10 格（不含中心）
  litPerBoss: 6,       // 每首次擊破 1 隻新首領上限 +6
  litMax: 80,          // 最多 80 格
  ringCost: [0, 10, 120, 400, 1000, 2400, 4800], // 平衡單18：第 3～6 圈重排成一階一階｜工單73（平衡單17）：第 4～6 圈 7500/14000/25000→1800/3200/5500；工單51（平衡單14）：[0,10,40,160,640,5120,20480] ｜第 0～6 圈價錢（第 1～4 圈每往外一圈 ×4；工單42 平衡單12：第 5、6 圈再 ×2）；天賦表每格的價錢欄就是這個
};

/* =====================================================================
 * 二、公式總表（27 條）
 * ===================================================================== */
const FORMULA = {
  // 我方傷害
  critCap: 0.9, critMultBase: 2.0, dmgDownFloor: 0.3,
  weak: 1.5,            // 打中弱點 ×1.5
  resistMax: 0.70,      // 最高抗性 70%（平衡單18：85% → 70%，每個流派碰到抗自己的王都打得動）
  // 基地
  startLife: 20,
  healCap: 0.02,        // 每秒回血上限：最大血量 2%
  noShieldWaves: 5,     // （工單70 #24 起不用了：白送的緊急護盾拿掉，改天賦 I05「緊急護盾」，數字在 E_SHIELD）
  shieldShare: 0.5,     // （同上，不用了）
  pickHeal: 0.5,        // 三選一「基地補強」：補一半的血（不加最大血量）
  // 怪物
  monBase: {
    scarab: { hp: 12, atk: 1, hit: 2.0, spd: 60, gold: 0, shard: 0.35 },
    mummy:  { hp: 44, atk: 1, hit: 2.4, spd: 26, gold: 1, shard: 1 },
    jackal: { hp: 21, atk: 1, hit: 1.6, spd: 74, gold: 1, shard: 1 },
    boss:   { hp: 230, atk: 3, hit: 1.5, spd: 16, gold: 12 },
  },
  hpStart: 1.95, // 工單51（平衡單14）：2.65 → 1.95｜第 1 波起始倍率（工單30：2.40→2.65；hpGrowth 第 1～3 章 1.100/1.170/1.150→1.240/1.110/1.080）
  hpGrowth: { 1: 1.18, 2: 1.26, 3: 1.16, 4: 1.11, 5: 1.112, 6: 1.118, 7: 1.106, 8: 1.108, 9: 1.108, 10: 1.098, 11: 1.098, 12: 1.090, endless: 1.195 }, // 平衡單18：第 6～12 章各加一點｜工單71（平衡單16）：第 5～12 章 1.11/1.11/1.09/1.10/1.10/1.09/1.09/1.08 → 1.112/1.112/1.098/1.102/1.102/1.092/1.092/1.084｜ 工單68（平衡單15）：第 4～12 章 1.16/1.15/1.14/1.14/1.13/1.13/1.13/1.12/1.12 → 1.11/1.11/1.11/1.09/1.10/1.10/1.09/1.09/1.08｜工單51（平衡單14）
  bossFirst: { 1: 1.7, 2: 3.2, 3: 2.8, 4: 2.5, 5: 4.4, 6: 10.5, 7: 5.0, 8: 12, 9: 6.4, 10: 5.8, 11: 5.0, 12: 4.0 }, // 平衡單18：第 3～12 章拉高（王戰 10 秒以上）｜工單71（平衡單16）：第 5～12 章 1.8/2.4/1.0/2.0/1.5/2.4/1.1/1.0 → 2.6/3.0/2.5/2.6/3.0/3.0/2.0/1.8｜ 工單68（平衡單15）：第 4～12 章 3.6/3.8/3.5/3.0/2.8/2.4/2.2/2.0/1.8 → 1.3/1.8/2.4/1.0/2.0/1.5/2.4/1.1/1.0｜工單51（平衡單14）｜平衡單10（工單21）；平衡單11（工單23）：第 5／8／9／10／11／12 章調低（第 1 章這次不動）；工單30（平衡 C3）：第 1 章 1.55→2.20、第 4 章 9.5→4.0、第 6 章 14.0→4.5、第 8 章 6.0→3.0
  bossRepeat: 1.35, bossRepeatK: 0.8, // 平衡單18：打過的王血量＝首次 × 0.8（最少 ×1.35），後面的王重打不再 2～4 秒秒掉
  atkPerWave: 0.03, atkPerCh: 0.12, earlyAtkWaves: 5, earlyAtkMul: 1.0, // 工單51（平衡單14）：1.3 → 1.0｜前 5 波怪物攻擊倍率。平衡單10：2.6 → 1.3（新手第 2～4 波暴斃）
  c05Mul: 1.20, // 平衡單06：C05 超導雷弧 ×1.45 → ×1.20
 
  berserkAt: 40, berserkHit: 0.7,  // 單波超過 40 秒狂暴（攻速 ×1.43）
  spdPerWave: 0.02, spdMax: 1.8,
  countBase: 6, countPerWave: 3.5, bossCountShare: 0.6, spanBase: 14, spanPerWave: 0.25, spanMax: 20, // 平衡單13（工單48）：20/0.5/30→14/0.25/20
  // 算力（局內錢）
  startGold: 11,        // 平衡單05：6 → 11（第一波就買得起第二把武器）
  waveBonus: w => Math.round((4 + 2.2 * Math.sqrt(w)) * (w > 20 ? 0.84 : 1)), // 工單71（平衡單16）：第 21 波起再 ×0.84（前 20 波不動）
  killGoldDecay: w => Math.min(1, (w > 20 ? 9.2 : 11) / (w + 6)), // 工單71（平衡單16）：第 21 波起 11 → 9.2｜工單51（平衡單14）：14 → 11
  // 資料晶片（局外錢）
  bossShard: w => (10 + w) * 0.6,
  shardMid: { from: 11, to: 50, mul: 0.4 }, // 平衡單18補：第 11～50 波（中段）晶片只給四成，通關時間拉回 3～5 小時；前 10 波、第 51 波以後和無盡不動
  shardWave: w => Math.pow(1.012, Math.max(0, w - 3)) * (w >= FORMULA.shardMid.from && w <= FORMULA.shardMid.to ? FORMULA.shardMid.mul : 1), // 平衡單18：1.026 → 1.012｜工單51（平衡單14）：1.045 → 1.026
  shardBase: 0.16, // 平衡單18：0.09 → 0.16｜工單51（平衡單14）：0.55 → 0.09
  firstRunFloor: { wave: 2, chips: 10 }, // 第一局打到第 2 波以上倒下，保底 10 晶片（工單30：3→2）
  // 商店
  priceMul: 1.25,
  sellDiv: 2,
  cellPrice: k => Math.round(4 * Math.pow(1.15, k)),
  tierFrom: { 2: 8, 3: 18, 4: 34 }, // 2/3/4 階從第幾波起出現
  pickAtk: 0.11, pickRate: 0.09, pickCrit: 0.06, // 三選一（原版 ×0.62）
  // 局內規則（工單14 定的）
  pickSlots: 2,          // 三選一開局 2 個選項（天賦「戰術視野」→ 3 個）
  maxTier: 3,            // 合成上限開局 3 階（天賦「四階合成」「五階傳說」各 +1）
  weaponCap: 4, weaponCapMax: 8, // 武器數量上限（追加：開局 4 把，點天賦加，最多 8 把）
  elemItemProc: 0.05,    // 每件該屬性裝備 +5% 觸發機率
  // 工單15（平衡單05）：武器和屬性遺物一開局就帶基本效果，基礎觸發 15%；各流派 04 格只負責強化（機率 +10%、效果升級）
  elemBase: { proc: 0.15, slow: 0.25, slowTime: 1.5, poisonStacks: 2, poisonTime: 3, curseVuln: 0.15, curseTime: 3, burnTime: 2, boltJumps: 1 },
  arcBase: 1.30,         // 平衡單18：1.40 → 1.30｜平衡單05「雷弧基礎 1.15→1.40」：電弧跳過去的傷害 ×1.40（施工線的理解，報告有寫）
  // 工單15 相鄰加成：屬性遺物貼在武器上下左右，武器沾上遺物的屬性；沾染效率（不設件數上限）
  adjEff: { same: 1.0, generic: 0.6, other: 0.25 }, // 工單22：舊的相鄰加成（同屬／通用／不同屬），改成編譯邊主屬性 COMPILE.mainMul＋非編譯邊純傷害 COMPILE.flatDmg，留著不用
  // 平衡單05 確認的半徑
  strikeR: 45, poisonSpreadR: 70, shatterR: 55, shatterN: 3, curseBoomR: 70,
  comboR: { C01: 75, C03: 55, C04: 80 }, overloadMul: 2.6, c03Mul: 1.8, c01Left: 0.6,
  curseBoomBoss: 0.25,  // CUR08 詛咒爆發打到王 ×0.25
  curseBoomN: 3,        // 最多炸 3 隻
  fireWaveBurn: 3, meteorBurn: 3, mummyBoomCurse: 3, // 火浪、隕石重新點燃 3 秒；木乃伊死爆上咒 3 秒
};

/* =====================================================================
 * 工單15 追加（董事長 12/09 晚同意）：背包、後備背包、商店、存檔、七日登入、章節、首通、廣告、天賦分頁
 * 數字都是暫定，之後平衡單再調；改數字只改這裡
 * ===================================================================== */
// 背包：開局 5×4，最大 7×6；只靠天賦（packRow）一格加一整排，局內不買格子
const PACK_STEPS = [[5, 4], [6, 4], [6, 5], [7, 5], [7, 6]];
// 暫存區（後備背包）：工單41 改成 2 排 × 7 格、照形狀擺（跟主背包一樣自己擺、可以轉）；放這裡的道具不上戰場、不吃相鄰加成
// 開局整塊上鎖（照樣畫出來）；開幾直排看天賦 reservePack 格數 ÷ 2（I09＝4 格＝左邊 2 直排；之後每多一格天賦 +2 格＝往右開一直排，共 5 次開滿，交平衡單12）
const RESERVE = { cols: 7, rows: 2 }; // 工單41：原本 { base: 0, max: 6 }（只數格數）
// 商店 1～5 階出現機率：基礎表（第幾波開始出現、之後每波加多少、最多多少）；天賦 tierLuck 讓 2 階以上 ×(1＋tierLuck)（還沒有格子用，先做好）
const SHOP_TIER = {
  from: { 2: 8, 3: 18, 4: 34, 5: 9999 }, // 五階商店先不賣（只能合成）
  step: { 2: 0.04, 3: 0.02, 4: 0.01, 5: 0.005 },
  cap: { 2: 0.35, 3: 0.3, 4: 0.15, 5: 0.05 },
};
// 商店刷新越刷越貴：同一波第 n 次（n 從 0 算）＝ 1、2、4、7、11…，下一波回到 1
const REROLL_COST = n => 1 + (n * (n + 1)) / 2;
// 七日登入：連續登入每天領一份；中斷不歸零，從領到的那天繼續；領完 7 天從第 1 天再來（暫定值）
// 工單19：第 1～6 天送晶片（數量照舊），第 7 天改送「奇點編譯洗盤券」（拿掉埃及造型）
const LOGIN_CHIPS = [10, 50, 80, 100, 120, 150]; // 工單69：10／15／20／30／40／60 → 10／50／80／100／120／150
const LOGIN_DAY7 = { ticket: 1, name: '奇點編譯洗盤券', short: '洗盤券', note: '主線通關後可用' };
// 廣告（全部玩家自選，不放強制廣告）：先接假的測試廣告
const ADS = {
  seconds: 3,            // 假廣告幾秒
  rewindMain: 1,         // 回溯：主線每局 1 次
  rewindEndless: 1,      // 回溯：無盡模式每局最多 1 次（工單72 §十一：3→1，跟主線一樣）
  rewindHeal: 0.5,       // 回溯：基地補回一半血
  freeRerollPerWave: 1,  // 免費刷新：每波 1 次（不算進越刷越貴）
  adSpeed: 2,            // 看廣告開 2 倍速（這一局）
};
// 天賦分頁：第 1 頁免費；第 2 頁每天看 1 次廣告當天可用，累積滿 30 次永久解鎖；第 3 頁起付費（先接假的測試付款）
const TAL_PAGES = { count: 3, adNeed: 30, price: '測試價 NT$30' };
const NO_ADS_PRICE = '測試價 NT$90';
// 首通獎金：每章第一次破關給 FIRST_CLEAR_CHIPS[章−1] 晶片（工單51；原本給「剛好夠點下一圈一格」）；重複打不給
// 章節檢查點：破過的章可以直接從那章開打；開局算力＝沒點天賦打到那章前應賺的算力總數 × 玩家自己的加金天賦
// 「應賺」照公式總表算：開局算力＋每波過關獎金＋每波殺怪算力期望值（甲蟲 0、胡狼／木乃伊／新怪 1、王 12，乘殺怪衰減）
function checkpointGold(startWave) {
  let g = FORMULA.startGold;
  for (let w = 1; w < startWave; w++) {
    g += FORMULA.waveBonus(w);
    const boss = w % 5 === 0;
    const n = boss ? Math.ceil(Math.round(FORMULA.countBase + w * FORMULA.countPerWave) * FORMULA.bossCountShare) : Math.round(FORMULA.countBase + w * FORMULA.countPerWave);
    const goldShare = w <= 1 ? 0 : w === 2 ? 0.25 : w <= 5 ? 0.45 : 0.55; // 會給算力的怪佔幾成（出怪表比例）
    g += (n * goldShare + (boss ? FORMULA.monBase.boss.gold : 0)) * FORMULA.killGoldDecay(w);
  }
  return Math.round(g);
}

/* =====================================================================
 * 三、章節（怪物弱點表＋出怪表）：每 5 波一隻王，一章 5 波，共 12 章 60 波，之後無盡
 * resist：抗性百分比；weak：弱點屬性；newMon：同章新怪（血量／移速／攻擊，照怪物弱點表的小怪欄）
 * art：王的圖（有現成的就用，沒有的先重複用別章的，lack: true 表示缺圖）
 * newArt：新怪的圖（工單35：美術單05 A135～A143 換掉借用的 m_scarab／m_jackal／m_mummy；第 2、8 章還是借用；工單49：第 2、8 章換成美術單08 的 A167、A168）
 * ===================================================================== */
const CHAPTERS = [
  null,
  { name: '木乃伊王', title: '墓穴之主', scene: '墓穴長廊', weak: 'fire', resist: {}, bossAtk: 3, newMon: null, cut: 2, art: 'b_mummyking' },
  { name: '阿努比斯', title: '亡者審判官', scene: '審判大殿', weak: 'bolt', resist: { curse: 0.30 }, bossAtk: 3, newMon: { name: '胡狼斥候', hp: 16, spd: 62, atk: 1 }, cut: 2, art: 'm_anubis', newArt: 'A167' }, // 工單49：美術單08 新圖（原本借 m_jackal）
  { name: '凱布利', title: '聖甲蟲之神', scene: '蟲巢', weak: 'fire', resist: { poison: 0.40 }, bossAtk: 3, newMon: { name: '工程甲蟲', hp: 12, spd: 52, atk: 1 }, cut: 2, art: 'b_bigscarab', newArt: 'A135' },
  { name: '賽特', title: '沙暴之神', scene: '沙暴廢墟', weak: 'ice', resist: { bolt: 0.35 }, bossAtk: 3, newMon: { name: '沙暴胡狼', hp: 24, spd: 58, atk: 2 }, cut: 2, art: 'b_set', newArt: 'A136' }, // 工單68（平衡單15）：雷抗 0.85 → 0.70
  { name: '甦醒的法老', title: '千年君王', scene: '法老石棺', weak: 'curse', resist: { fire: 0.65, ice: 0.65 }, bossAtk: 3, newMon: { name: '法老近衛', hp: 34, spd: 26, atk: 2 }, cut: 2, art: 'b_pharaoh1', deadArt: 'b_pharaoh2', newArt: 'A137' },
  // 平衡單05：第 6 章起照劇情文件的王順序（歐西里斯、太陽神拉、荷魯斯、索貝克、托特、阿波菲斯、遠古機械神）
  { name: '歐西里斯', title: '冥界之王', scene: '復活聖殿', weak: 'fire', resist: { poison: 0.45 }, bossAtk: 3, newMon: { name: '再生木乃伊', hp: 45, spd: 25, atk: 2 }, cut: 2, art: 'b_osiris', newArt: 'A138' },
  { name: '拉', title: '太陽神', scene: '聚能主爐', weak: 'ice', resist: { fire: 0.55, bolt: 0.35 }, bossAtk: 1.9, /* 工單71（平衡單16）：3→1.9 */ newMon: { name: '日冕無人機', hp: 40, spd: 44, atk: 2 }, cut: 3, art: 'b_ra', newArt: 'A139' },
  // 工單15：Boss01～05 新王圖（Boss01 荷魯斯、Boss02 索貝克、Boss03 托特、Boss04 阿波菲斯、Boss05 遠古機械神）
  { name: '荷魯斯', title: '天空之眼', scene: '天空觀測台', weak: 'bolt', resist: { ice: 0.50, curse: 0.50 }, bossAtk: 1.7, /* 工單71（平衡單16）：3→1.7 */ newMon: { name: '金翼哨兵', hp: 20, spd: 60, atk: 2 }, cut: 3, art: 'b_horus', newArt: 'A168' }, // 工單49：美術單08 新圖（原本借 m_jackal）
  { name: '索貝克', title: '尼羅河鱷神', scene: '地下暗河', weak: 'ice', resist: { fire: 0.70, poison: 0.70 }, bossAtk: 1.6, /* 工單71（平衡單16）：3→1.6 */ newMon: { name: '重裝鱷衛', hp: 42, spd: 24, atk: 3 }, cut: 3, art: 'b_sobek', newArt: 'A140' },
  { name: '托特', title: '智慧之神', scene: '核心資料庫', weak: 'curse', resist: { ice: 0.50, bolt: 0.25 }, bossAtk: 1.5, /* 工單71（平衡單16）：3→1.5 */ newMon: { name: '防火牆機兵', hp: 38, spd: 36, atk: 3 }, cut: 3, art: 'b_thoth', newArt: 'A141' },
  { name: '阿波菲斯', title: '混沌巨蛇', scene: '混沌深淵', weak: 'poison', resist: { bolt: 0.30, curse: 0.50 }, bossAtk: 1.4, /* 工單71（平衡單16）：3→1.4 */ newMon: { name: '混沌蛇衛', hp: 36, spd: 56, atk: 3 }, cut: 3, art: 'b_apophis', newArt: 'A142' },
  { name: '遠古機械神', title: '主系統', scene: '主系統核心', weak: 'bolt', resist: { fire: 0.60, curse: 0.60 }, bossAtk: 1.3, /* 工單71（平衡單16）：3→1.3 */ newMon: { name: '主系統自律兵', hp: 48, spd: 40, atk: 3 }, cut: 3, art: 'b_machinegod', newArt: 'A143', enter: '主系統上線。接管程序開始。' },
];
// 工單54 N1：王的名字統一「稱號＋名字」；地方窄的只寫名字（CHAPTERS[c].name）
function bossFull(c) { const C = CHAPTERS[c]; return C ? (C.title ? `${C.title} ${C.name}` : C.name) : ''; }
const CHAPTER_N = 12, CHAPTER_WAVES = 5;
// 出怪比例（出怪表）
const WAVE_MIX = {
  w1: { scarab: 1 },
  w2: { scarab: 0.75, jackal: 0.25 },
  ch1: { scarab: 0.55, jackal: 0.27, mummy: 0.18 },
  later: { scarab: 0.45, jackal: 0.30, newMon: 0.25 },
};

/* =====================================================================
 * 四、王的台詞（劇情文件「各王台詞」，打倒後跳出來，點一下跳過）
 * 工單15：章節順序已改成跟劇情文件一樣，一章對一隻王；第 10 章托特多《起點》彩蛋兩句
 * ===================================================================== */
const BOSS_LINES = {
  1: [['木乃伊王', '入侵者……偵測到未授權的訊號。'], ['木乃伊王', '啟動……第二道防火牆。'], ['駭客', '防火牆？一個木乃伊在跟我講防火牆？']],
  2: [['阿努比斯', '審判程式……執行失敗。你的心臟無法秤量。'], ['阿努比斯', '你不是亡者。你是……病毒。'], ['駭客', '謝謝，我當成稱讚。']],
  3: [['凱布利', '能源輸送遭受干擾。'], ['凱布利', '充電進度：百分之六十。'], ['駭客', '這隻蟲在幫什麼東西充電？']],
  4: [['賽特', '混亂模組過載。'], ['賽特', '警告！主系統即將甦醒。'], ['駭客', '主系統？這裡還有老大？']],
  5: [['甦醒的法老', '身分驗證失敗，外殼剝離。'], ['甦醒的法老', '我們不是神，我們是守門員。'], ['駭客', '……所以整座金字塔，是一台電腦。']],
  6: [['歐西里斯', '修復程序失敗次數：三千七百二十一。'], ['歐西里斯', '我們一直在等它醒來。'], ['駭客', '修了幾千年還沒修好，你們的工程師呢？']],
  7: [['拉', '能源已充滿：百分之九十九。'], ['拉', '感謝你，帶來最後的電力。'], ['駭客', '等一下……我的武器，一直在幫它充電？']],
  8: [['荷魯斯', '監視紀錄：全球網路掃描完成。'], ['荷魯斯', '它看得見你們的一切。'], ['駭客', '原來那個怪訊號，是它在偷看我們。']],
  9: [['索貝克', '裝甲來源：外星。'], ['索貝克', '人類只是替它蓋房子。'], ['駭客', '所以金字塔，是人類幫外星人蓋的機房？']],
  10: [['托特', '知識庫被讀取，你學得太快。'], ['托特', '你不該讀懂我們的語言。'], ['駭客', '抱歉，我天生就愛讀別人的程式碼。'], ['托特', '這些程式碼……簽名跟你的一模一樣。'], ['駭客', '……？']],
  11: [['阿波菲斯', '混沌，就是主系統本來的面目。'], ['阿波菲斯', '它一醒，就會格式化全世界。'], ['駭客', '那我得在它開機之前，先把它關掉。']],
  12: [['遠古機械神', '核心遭入侵！你是誰？'], ['駭客', '一個不喜歡被偷看的駭客。'], ['系統', '重新開機中……']], // 「新管理員：駭客」放在結局過場
};

/* =====================================================================
 * 五、過場（劇情文件第六節，4 段，每段可跳過）。after：打倒第幾章的王、台詞說完後播；intro：第一次開局播
 * 每段幾行字幕，scene 是簡單畫面（程式畫，之後換插圖）
 * ===================================================================== */
const CUTSCENES = {
  // 工單27：pic＝過場插圖（A121～A124），沒圖就照舊用程式畫的簡單畫面
  intro: { scene: 'signal', pic: 'A121', lines: ['全世界的網路，同時出現一段怪訊號。', '追到源頭——一座金字塔的底下。', '天才駭客背上自己改裝的科技武器，打開終端機。', '駭客：「讓我看看你是誰。」'] },
  ch4: { after: 4, scene: 'boot', pic: 'A122', lines: ['整座金字塔開始震動。', '牆上的象形文字，一行一行亮起來，像螢幕在開機。', '駭客：「它在……開機？」'] },
  ch8: { after: 8, scene: 'watch', pic: 'A123', lines: ['駭客的螢幕突然被反入侵。', '畫面閃過全世界各地的監視畫面。', '駭客：「好，你看我。那我就看回去。」'] },
  ending: { after: 12, scene: 'ending', pic: 'A124', lines: ['遠古機械神倒下。', '重新開機中……'], admin: '新管理員：駭客', egg: '上一位管理員：駭客（登入時間：未來）' },
};

/* =====================================================================
 * 工單16（12/10）追加：數字都是暫定，之後平衡單再調；改數字只改這裡
 * ===================================================================== */
// 主線通關：成績單的稱號（名字暫定）、管理員權限動畫的字
const CLEAR_TITLE = '金字塔系統管理員';
const ADMIN_ANIM = {
  head: '管理員權限已取得',
  lines: [{ txt: '已連線：無盡冥界', open: true }, { txt: '已連線：奇點編譯', open: false }], // open:false＝還沒做，那一行顯示上鎖
  lineGap: 0.9,   // 每一行打字間隔幾秒
};
// 終極天賦：每條分支最後一顆，主線通關才點得到（其他格子都不鎖）
const ULT_TALENTS = ['ICE10', 'ICE14', 'POI10', 'POI14', 'CUR10', 'CUR14', 'FIR10', 'FIR14', 'BLT10', 'BLT14'];
// 工單43（平衡單12 #9 #11）：武器、遺物改成天賦永久解鎖。開局就有的 6 件；其他要點天賦格（效果 key：unlockItem_道具id）
// 工單47：安卡改吸血：旁邊連著的武器打出的傷害，pct[階−1] 變成主角回血；每秒最多回最大血量的 capPerSec（數字先溫和，平衡線之後調）
// show＝回血跳字幾秒跳一次（累積起來一起跳，不會一直洗畫面）
const ANKH_LEECH = { pct: [0.015, 0.025, 0.035, 0.05, 0.07], capPerSec: 0.022, show: 1 }; // 工單51（平衡單14）：pct [0.01,0.015,0.02,0.03,0.04]、capPerSec 0.015 → 現值
const ITEM_START = ['drone', 'dog', 'laser', 'sun', 'jar', 'ankh'];
// 工單43（平衡單12 #5 第四段表、#12 第七段表）：天賦按王分段開放。打倒第幾章的王，這些格子才點得到（看得到、但上鎖）
// 表上沒寫到的格子照圈數：第 1 圈 0、第 2 圈 1、第 3 圈 3、第 4 圈 4、第 5 圈 6、第 6 圈 8
// 工單44（平衡單12 第五段）：四把單體武器改打一群；數字先照報告，之後平衡單13 再調
const WEAPON_AREA = {
  frost: { r: 110, half: 28, back: 16 },   // 冷凍砲：冰彈打到最前面那隻，從那裡往後（往右）開扇形冰錐：半徑、左右各幾度、尖端往回退幾像素；扇形內全部吃傷＋減速
  drone: { r: 28, mul: 0.5 },              // 無人機：命中點濺射半徑、旁邊的吃幾成
  dog: { r: 38, mul: 0.6, stun: 0.3 },     // 機械狗：撲咬順劈半徑、旁邊的吃幾成、暈幾秒（王一半）
  swarm: { r: 26, mul: 0.55, poison: 0.15 }, // 工單51（平衡單14）：mul 0.7 → 0.55｜蜂群：每隻小蜂命中爆小毒圈：半徑、旁邊的吃幾成；圈裡每隻疊一層毒（每秒 這發傷害×poison）
};
// 工單44：五把天生屬性武器的被動（董事長 12/16：天賦盤上沒有的效果；屬性效果歸天賦，被動管「這把怎麼打」）
// 工單66 B3：say 改成從上面的數字讀（get say），改數字字就跟著變
const PV_PCT = v => `${Math.round(v * 100)}%`;
const WEAPON_PASSIVE = {
  mortar: { fireT: 2, rK: 0.7, burn: 0.2, get say() { return `落地處留一灘火 ${this.fireT} 秒，怪走過去會燒`; } },          // 地上火：幾秒、多大（×爆炸半徑）、燒傷每秒（×這發傷害）
  frost: { crit: 0.1, time: 3, get say() { return `被它打到的怪，其他武器打牠暴擊率 +${PV_PCT(this.crit)}（${this.time} 秒）`; } },
  tesla: { firstMax: 7, get say() { return `每波第一擊，必定跳滿 ${this.firstMax} 隻`; } }, // 工單56 E1：說明改短                         // 第一擊跳幾隻（＝5 階的跳數）
  swarm: { bees: 1, get say() { return `中毒的怪死掉放出 ${this.bees} 隻小蜂`; } },
  sonic: { push: 46, boss: 0.15, get say() { return `每次發波把前排的怪往後推一點（王只推 ${PV_PCT(this.boss)}）`; } },            // 推多遠、王只推幾成
};
// 工單45（董事長 12/16）：停用。天賦只靠晶片＋相鄰＋點亮上限開，不管打倒第幾章王；下面的分段資料留著不刪（off: true 就不鎖）
const TAL_GATE = {
  off: true,
  ring: [0, 0, 1, 3, 4, 6, 8],
  ch: {
    0: 'I01 I02 I03 I04 I05 I06 PACK1',
    1: 'I07 I08 I09 I10 I11 I12 W01a W01b W02a W02b WCAP1',
    2: 'CMP1 I13 I14 I15 W03a W03b SELL1 ICE01 POI01 CUR01 FIR01 BLT01', // 工單44：五屬 01（解鎖屬性武器）從第 3 章挪到第 2 章
    3: 'ICE02 ICE03 POI02 POI03 CUR02 CUR03 FIR02 FIR03 BLT02 BLT03 CTL01 CTL02 CTL03 CTL04 CTL05 CTL11 CTL12 CTL13 CTL14 CTL15 W04a W04b WCAP2 LOCK1 LUCK1',
    4: 'I16 ICE04 ICE05 ICE06 POI04 POI05 POI06 CUR04 CUR05 CUR06 FIR04 FIR05 FIR06 BLT04 BLT05 BLT06 CTL06 CTL07 CTL08 CTL09 CTL10 W05a W05b W06a W06b PACK3 WCAP3 SELL2',
    6: 'CTLX ICE07 ICE08 ICE11 ICE12 POI07 POI08 POI11 POI12 CUR07 CUR08 CUR11 CUR12 FIR07 FIR08 FIR11 FIR12 BLT07 BLT08 BLT11 BLT12 W07a W07b W07c W08a W08b W08c W09a W09b W09c PACK4 WCAP4 LUCK3 SELL3',
    8: 'ICE09 ICE10 ICE13 ICE14 POI09 POI10 POI13 POI14 CUR09 CUR10 CUR13 CUR14 FIR09 FIR10 FIR13 FIR14 BLT09 BLT10 BLT13 BLT14 C01 C02 C03 C04 C05 W10a W10b W10c W11a W11b W11c W12a W12b W12c LOCK4 LUCK4 SELL4',
  },
};
// 商店鎖定：每格各自鎖、可以鎖好幾格；每鎖一格付一次算力。開局貴，天賦點越多越便宜
// 價錢 = max(min, round(base × (1 − perTalent × 已點亮天賦格數)))
const SHOP_LOCK = { start: 1, max: 4 }; // 工單17：改成次數。鎖不用錢；沒點天賦每局 1 次，天賦「鎖定次數 +1」3 格，最多 4 次（工單50：原 LOCK1 換成商店擴充 II，5→4）
// 工單46：暱稱（預設 prefix＋4 位數字，最多 max 個字）
const NICK = { prefix: '駭客', max: 8 };
// 駭客外觀：預設 A103；工單46（決定總表 12/12）：七日登入第 3 天送 A106 睡衣宅宅、第 7 天送 A104 埃及祭司；A105 賽博龐克不送
const SKINS = {
  A103: { name: '駭客', img: 'A103', open: true },
  A104: { name: '埃及祭司', img: 'A104', from: 'login7' },
  A106: { name: '睡衣宅宅', img: 'A106', from: 'login3' },
};
// 工單46：七日登入哪天送造型（第幾天: 造型）。那天不送晶片；已經有這款的，那天改送原本的晶片（LOGIN_CHIPS 不動）
const LOGIN_SKIN = { 3: 'A106', 7: 'A104' };
// 戰場背景（工單16）：第 1～5 章 A29～A33（bg1～bg5），6～7 章 A109、8～9 章 A110、10～11 章 A111、12 章 A112；無盡冥界 A107
const CHAPTER_BG = [null, 'bg1', 'bg2', 'bg3', 'bg4', 'bg5', 'A109', 'A109', 'A110', 'A110', 'A111', 'A111', 'A112'];
const ENDLESS_BG = 'A107';
// 升階圖換新版（工單16 第七項）：1～5 階五張都齊的才換（檔名「原編號-階數」）
const TIER_ART = { drone: 'A05a', dog: 'A94', ra: 'A39', cobra: 'A41', sonic: 'A08', drill: 'A153', swarm: 'A154', laser: 'A152', mortar: 'A05e', tesla: 'A96', sat: 'A98', frost: 'A07' }; // 工單27：聲波塔、電漿鑽頭換新升階圖；工單35：蜂群 A97-01～05、鑽頭 1 階換正式圖；工單49：雷射 A152、鑽頭 A153、蜂群 A154（美術單07）；工單58：迫擊砲 A05e、特斯拉 A96、衛星 A98、冷凍砲 A07（美術單09）

/* =====================================================================
 * 工單17：新小怪 N01～N12（平衡單06 報告＋試算表「平衡單06新小怪」分頁）
 * hp 血量、atk 攻擊、hit 幾秒打一次、spd 走路速度、gold 算力、shard 晶片（都跟舊怪一樣再乘波數成長）
 * armor 固定護甲減傷（燒、毒的持續傷害不吃護甲；所有減傷加起來最多 ARMOR_CAP）
 * weak 弱點（×1.5）、resist 抗性；新怪的弱點和抗性跟著怪走，不看章節
 * size、fit：畫多大（h＝圖高是 size 的幾倍；foot＝腳底在路線下面 size 的幾倍）
 * ===================================================================== */
const ARMOR_CAP = 0.5;
const NEW_MON = {
  N05: { name: '金甲聖甲蟲', hp: 20, atk: 1.0, hit: 2.0, spd: 42, gold: 1, shard: 0.9, armor: 0.25, weak: 'fire', resist: { poison: 0.30 }, size: 15, fit: { h: 2.1, foot: 0.85 }, skill: '護甲 25%（燒、毒無視護甲）' },
  N11: { name: '噬魂蟲巢', hp: 48, atk: 1.0, hit: 2.5, spd: 20, gold: 1.1, shard: 1, armor: 0, weak: 'bolt', resist: { ice: 0.25 }, size: 20, fit: { h: 2.0, foot: 0.8 }, stay: 190, jit: 40, skill: '每 7 秒孵 2 隻噬魂小蟲（最多 3 次）' }, // 工單60 B4：血 32→48（總控定）、直接從沙裡升起不走；工單53 M2：不走路（stay＝停在防火牆右邊幾像素、jit 前後錯開）；不會走到門口咬人，孵化次數 2→3 補回來
  N07: { name: '沙暴巨蛇', hp: 24, atk: 1.2, hit: 1.8, spd: 48, gold: 1, shard: 1, armor: 0, weak: 'ice', resist: { bolt: 0.50 }, size: 18, fit: { h: 2.6, foot: 0.9 }, skill: '每 8 秒沙暴：最前排武器攻速 -20%' },
  N06: { name: '雷紋胡狼', hp: 18, atk: 1.1, hit: 1.5, spd: 66, gold: 1, shard: 0.9, armor: 0, weak: 'curse', resist: { bolt: 0.50 }, size: 16, fit: { h: 3.0, foot: 1.0 }, skill: '每 6 秒衝刺（最多 2 次，冰住或變慢會打斷）' },
  N10: { name: '詛咒石棺', hp: 36, atk: 1.2, hit: 2.4, spd: 20, gold: 1.1, shard: 1, armor: 0.15, weak: 'curse', resist: { fire: 0.45 }, size: 18, fit: { h: 3.2, foot: 1.0 }, skill: '每 7 秒替旁邊 2 隻怪加 10% 減傷' },
  N03: { name: '石像守衛', hp: 38, atk: 1.4, hit: 2.6, spd: 18, gold: 1.1, shard: 1, armor: 0.25, weak: 'poison', resist: { ice: 0.35 }, size: 20, fit: { h: 3.0, foot: 1.0 }, skill: '護甲 25%；殘血一次護盾' },
  N04: { name: '冥火木乃伊', hp: 30, atk: 1.3, hit: 2.0, spd: 28, gold: 1, shard: 1, armor: 0, weak: 'ice', resist: { fire: 0.45 }, size: 18, fit: { h: 2.75, foot: 1.0 }, skill: '死在基地旁邊會燒基地' },
  N08: { name: '冥界黑貓', hp: 18, atk: 1.4, hit: 1.4, spd: 64, gold: 1, shard: 1, armor: 0, weak: 'poison', resist: { curse: 0.30 }, size: 15, fit: { h: 2.5, foot: 1.0 }, skill: '20% 機率閃避' },
  N09: { name: '黃金飛鷹', hp: 20, atk: 1.4, hit: 1.5, spd: 68, gold: 1.1, shard: 1, armor: 0, weak: 'curse', resist: { ice: 0.45 }, size: 16, fit: { h: 2.7, foot: 1.0 }, skill: '進場俯衝加速；近戰武器傷害 -20%' },
  N12: { name: '尼羅河巨鱷', hp: 38, atk: 1.6, hit: 2.2, spd: 24, gold: 1.1, shard: 1.1, armor: 0.15, weak: 'fire', resist: { poison: 0.30 }, size: 18, fit: { h: 1.8, foot: 0.85 }, skill: '每 6 秒回血 6%（最多 3 次；燒、毒時減半）' },
  N02: { name: '青金石眼鏡蛇', hp: 26, atk: 1.5, hit: 1.7, spd: 44, gold: 1.1, shard: 1.1, armor: 0, weak: 'curse', resist: { bolt: 0.50 }, size: 17, fit: { h: 2.9, foot: 1.0 }, skill: '每 8 秒毒霧：全部武器傷害 -12%' },
  N01: { name: '黑曜石巨蠍', hp: 40, atk: 1.8, hit: 2.1, spd: 26, gold: 1.2, shard: 1.1, armor: 0.20, weak: 'poison', resist: { curse: 0.30 }, size: 19, fit: { h: 2.4, foot: 0.9 }, skill: '護甲 20%；每第 3 下重擊 ×1.5' },
  bug: { name: '噬魂小蟲', hp: 5, atk: 0.5, hit: 1.8, spd: 56, gold: 0, shard: 0, armor: 0, weak: 'bolt', resist: {}, size: 8, fit: { h: 1.75, foot: 0.8 }, art: 'm_scarab', summon: true, skill: '蟲巢孵的，不給獎勵' },
};
// 技能數字（平衡單06；N08 閃避率董事長改回機率閃避 20%，暫定）
const MON_SKILL = {
  hatch: { every: 7, n: 2, max: 3 },                 // N11｜工單53 M2：蟲巢不走路了，最多孵 2→3 次
  sand: { every: 8, time: 2.5, rateDown: 0.20 },     // N07：最前排武器攻速 -20%（不疊加）
  dash: { every: 6, time: 1.5, spdUp: 0.40, max: 2 },// N06
  aura: { every: 7, time: 3, r: 60, n: 2, dr: 0.10 },// N10
  shield: { at: 0.5, hp: 0.15 },                     // N03
  deathBurn: { x: 140, mul: 0.8 },                   // N04
  evade: 0.20,                                       // N08（暫定）
  dive: { time: 3, spdUp: 0.25, meleeDown: 0.20 },   // N09
  heal: { every: 6, pct: 0.06, max: 3, dotHalf: 0.5 },// N12
  fog: { every: 8, time: 2.5, dmgDown: 0.12 },       // N02：全部武器傷害 -12%（不疊加）
  smash: { every: 3, mul: 1.5 },                     // N01
  missGap: 1,                                        // MISS 字：同一隻怪一秒最多跳一次
};
// 每章出怪比例（出怪表＋平衡單06）：[怪, 權重, 從第幾波開始]。還沒開始的怪，比例照比例分給其他怪
// 「前章怪」的細分表上沒寫，先照：前一章主角多、越早的越少，舊怪第 6 章 8%、第 8 章 4%、第 10 章起不出
const MON_MIX = {
  1: null, // 第 1 章：W1 純甲蟲、W2 甲75 木25、W3～5 甲72 木28（MON_MIX_CH1）
  2: [['scarab', 40, 6], ['jackal', 40, 6], ['mummy', 20, 6]],
  3: [['N05', 32, 11], ['N11', 26, 12], ['scarab', 16.8, 0], ['jackal', 16.8, 0], ['mummy', 8.4, 0]],
  4: [['N07', 30, 16], ['N06', 28, 17], ['N05', 10, 0], ['N11', 8, 0], ['scarab', 10, 0], ['jackal', 10, 0], ['mummy', 4, 0]],
  5: [['N10', 28, 21], ['N03', 30, 22], ['N07', 9, 0], ['N06', 9, 0], ['N05', 6, 0], ['N11', 6, 0], ['scarab', 5, 0], ['jackal', 5, 0], ['mummy', 2, 0]],
  6: [['N04', 32, 26], ['N08', 28, 27], ['N10', 8, 0], ['N03', 8, 0], ['N07', 6, 0], ['N06', 6, 0], ['N05', 2, 0], ['N11', 2, 0], ['scarab', 3, 0], ['jackal', 3, 0], ['mummy', 2, 0]],
  8: [['N09', 30, 36], ['N12', 30, 37], ['N04', 8, 0], ['N08', 8, 0], ['N10', 5, 0], ['N03', 5, 0], ['N07', 4, 0], ['N06', 4, 0], ['N05', 1, 0], ['N11', 1, 0], ['scarab', 2, 0], ['jackal', 1, 0], ['mummy', 1, 0]],
  10: [['N02', 30, 46], ['N01', 30, 47], ['N09', 8, 0], ['N12', 8, 0], ['N04', 5, 0], ['N08', 5, 0], ['N10', 4, 0], ['N03', 4, 0], ['N07', 2, 0], ['N06', 2, 0], ['N05', 1, 0], ['N11', 1, 0]],
  12: [['N01', 7, 0], ['N02', 7, 0], ['N03', 7, 0], ['N04', 7, 0], ['N05', 7, 0], ['N06', 7, 0], ['N07', 7, 0], ['N08', 7, 0], ['N09', 7, 0], ['N10', 7, 0], ['N11', 7, 0], ['N12', 7, 0], ['scarab', 6, 0], ['jackal', 6, 0], ['mummy', 4, 0]],
};
MON_MIX[7] = MON_MIX[6]; MON_MIX[9] = MON_MIX[8]; MON_MIX[11] = MON_MIX[10];
// 工單46：遠程怪（站在後面射主角，不排隊、不被防火牆擋）。工單47：血量、攻擊都 ×1.5（R1 16→24、0.6→0.9；R2 22→33、0.8→1.2）
// stand＝停在防火牆右邊幾像素（再前後隨機錯開 jit）；every＝幾秒射一發；first＝站好後幾秒射第一發（砲口先亮）；atk 跟其他怪一樣照波數成長
// from＝第幾章起混進出怪表；w＝權重（同章其他怪加起來約 100，所以 w 5 ≈ 5%）；shot＝子彈飛多快、顏色
const MON_RANGED = {
  R1: { name: '日冕砲台', art: 'A139', hp: 24, atk: 0.9, every: 3.2, first: 0.6, spd: 40, gold: 1, shard: 1, armor: 0, weak: 'ice', resist: { fire: 0.30 }, size: 16, stand: 170, jit: 30, from: 3, w: 5, shotCol: '#ffb43a', skill: '停在遠處，每 3.2 秒射一發太陽彈' },
  R2: { name: '機兵射手', art: 'A141', hp: 33, atk: 1.2, every: 3.8, first: 0.6, spd: 34, gold: 1.1, shard: 1, armor: 0.10, weak: 'bolt', resist: { ice: 0.30 }, size: 18, stand: 145, jit: 30, from: 6, w: 4, shotCol: '#7fe8ff', skill: '停在遠處，每 3.8 秒射一發電漿彈；護甲 10%' },
  shotSpd: 230,
};
const MON_MIX_CH1 = { w1: { scarab: 1 }, w2: { scarab: 0.75, mummy: 0.25 }, rest: { scarab: 0.72, mummy: 0.28 } };

/* =====================================================================
 * 工單18：算力掉落（挑款 1B 青色小方塊）
 * ===================================================================== */
const GOLD_CUBE = { max: 4, flyT: 0.45, cap: 48 }; // 一次最多飛幾顆、飛幾秒、畫面上最多同時幾顆（只管畫面，不動算力數字）

/* =====================================================================
 * 工單20（12/11）：12 隻王的技能（決定總表「王1～王12」＋平衡單09 追加報告）
 * every：幾秒蓄力一次（從上一招結束算）；charge：蓄力幾秒（頭上蓄力條）；ctrlC：false＝不能用 Ctrl+C 打斷
 * 打斷後「剩下的蓄力時間」補回冷卻（平衡單09 抓到的 bug：不補的話王反而提早出下一招）
 * tease：王關前一波的預告台詞（施工線暫寫，總控可改）；open：王進場開場台詞（決定總表）
 * ===================================================================== */
const BOSS_SKILL = {
  1: { skill: '喚醒', kind: 'summon', atHp: 0.5, charge: 2, n: 3, hpPct: 0.08, say: '血掉到一半，叫出 3 隻小木乃伊（只叫一次）',
       omen: '繃帶飄起、眼睛發紅光', tease: '墓穴深處……有東西在動。', open: '偵測到……入侵者。啟動……防禦程式。' },
  2: { skill: '審判天秤', kind: 'freezeTop', every: 10, charge: 2, time: 3, say: '每 10 秒把傷害最高的武器定住 3 秒',
       omen: '頭上浮出金色天秤、晃一晃', tease: '天秤已經準備好了。', open: '審判程式……載入中。請把心臟……放上天秤。' },
  3: { skill: '縮殼', kind: 'shell', every: 12, charge: 2, time: 3, single: 0.30, say: '每 12 秒縮殼 3 秒：單發只打進三成，燃燒、爆炸等範圍和持續傷害照打',
       omen: '殼閃金光', tease: '能源輸送線路……偵測到干擾。', open: '能源輸送中。偵測到干擾源一名，開始排除。' },
  4: { skill: '沙牆', kind: 'wall', every: 25, charge: 2, hpPct: 0.05, say: '每 25 秒立一道沙牆（血量＝王的 5%），打破才打得到本體；機械蜘蛛、電漿鑽頭直接穿過',
       omen: '地上捲起一圈沙', tease: '沙暴越來越大了。', open: '混亂模組啟動。這裡的沙，會埋掉所有訊號。' },
  5: { skill: '黃金外殼／核心暴走', kind: 'pharaoh', p1: { taken: 0.78, curse: 1.25 }, p2At: 0.5, // 平衡單10：taken 0.70→0.78、p2.taken 1.30→1.40、rate 2→1.6、beam 1.2→1.3
       p2: { taken: 1.40, rate: 1.6, every: 10, charge: 2, beam: 1.3, stop: 0.8 },
       say: '第一段黃金外殼：受傷 -22%（詛咒反而 ×1.25）；血一半外殼裂開進「核心暴走」：受傷 +40%、攻速 1.6 倍、每 10 秒蓄力光束（1.3 倍攻擊）射基地，打中全部武器當機 0.8 秒',
       omen: '外殼裂縫一條條亮起；暴走後胸口光越來越亮', tease: '石棺裡的心跳……越來越快。', open: '身分驗證中。請出示王族的血統。' },
  6: { skill: '修復程序', kind: 'revive', every: 12, charge: 2, n: 3, hp: 0.5, recent: 10, say: '每 12 秒蓄力，把剛死的小怪救起來（最多 3 隻、回一半血、不掉東西）',
       omen: '倒下的小怪冒綠光', tease: '倒下的守衛……還在呼吸。', open: '修復程序啟動。倒下的，都會再站起來。' },
  7: { skill: '吸能', kind: 'absorb', every: 14, charge: 3, beam: [1.2, 2.2], heal: [0.03, 0.08], full: 0.10,
       say: '每 14 秒蓄力 3 秒：這段時間打他沒傷害、反而幫他充電；蓄滿射烈日光束打基地（充越多越痛，1.2～2.2 倍攻擊），他也回 3%～8% 血',
       omen: '頭頂太陽圓盤越來越亮', tease: '聚能主爐的溫度……正在上升。', open: '能源收集中。你的攻擊，正是我的養分。' },
  8: { skill: '全知之眼', kind: 'eye', every: 14, charge: 2, resist: 0.5, time: 5, say: '每 14 秒掃描背包，對你現在傷害最高的屬性抗性 50%（5 秒）',
       omen: '額頭的眼睛射出掃描光線', tease: '天空的眼睛……已經對準你了。', open: '掃描中。你的每一件武器，我都看見了。' },
  9: { skill: '巨顎咬合', kind: 'bite', every: 15, charge: 2, time: 4, armor: 250, say: '被動「外星裝甲」：每下直接傷害先扣 250（最低 1）；每 15 秒咬住最前排一把武器 4 秒',
       omen: '嘴張開、牙齒發金光', tease: '暗河底下……有很硬的東西。', open: '裝甲強度：最高。你的小玩具，刮不動我。' },
  10: { skill: '刪除權限', kind: 'delete', every: 18, charge: 2, time: 5, shield: { every: 20, pct: 0.10, curse: 1.6, other: 0.45, maxStacks: 3 }, // 平衡單10：最多 3 層（30% 王血）
       say: '被動「知識護盾」：每 20 秒長一層護盾（王最大血 10%，最多 3 層），詛咒打盾 ×2、其他屬性 ×0.35；每 18 秒停掉你輸出最高的道具 5 秒（看輸出統計）',
       omen: '手上的書翻開，被鎖定的道具被藍色掃描線框住', tease: '資料庫正在讀取你的背包。', open: '正在讀取你的背包……最強的那個，找到了。' },
  11: { skill: '混亂指令', kind: 'swap', every: [16, 14, 12], charge: 2, time: 6, seg: 3, segUp: 0.15,
       say: '被動「蛇身分段」：血條分三段，每打掉一段移速、攻速 +15%、蓄力間隔 16→14→12 秒；招式：兩件道具互換位置 6 秒（時間到自動換回）',
       omen: '兩件道具出現紫色交叉箭頭', tease: '秩序……正在崩壞。', open: '秩序：已刪除。你的背包，現在歸我排。' },
  12: { skill: '系統管理員／全盤格式化', kind: 'god', phases: 3, p1: 9, p2: 10,
       format: { charge: 25, ctrlC: false, breakPct: 0.14, stop: 3, every: 20 },
       say: '第一段用索貝克咬合、第二段用托特刪除權限；第三段大招「全盤格式化」：蓄力 25 秒不能 Ctrl+C，蓄力時打掉王最大血 14% 就中斷，蓄滿整個背包停 3 秒',
       omen: '畫面一圈圈變紅、倒數越跳越大，胸口核心越轉越亮', tease: '主系統……開機倒數。', open: '偵測到入侵者。權限等級：最高。開始清除。' },
};

/* =====================================================================
 * 工單36（12/16）：王招（照「王招定案規格 12隻」）：王關裡王會放「王招」，玩家在背包上用手指破解
 * 做進遊戲的王（有這一筆的章）不再放上面 BOSS_SKILL 的舊招式；還沒做的章照舊
 * 改數字只改這兩張表：BOSS_QTE_RULE（共用）、BOSS_QTE（每隻一筆：招名、操作、限時、懲罰）
 * ===================================================================== */
/* =====================================================================
 * 工單60：戰鬥（王出場位置、怪要走到哪才能被打、擊退霸體、噬魂蟲巢）
 * ===================================================================== */
const FIGHT60 = {
  bossAfter: [2, 3],  // 王關：王排在前 2～3 隻小怪後面出場（隨機 2 或 3）
  hitLine: 0.88,      // 工單61 G1：怪要走到戰場寬度的 88%（從左邊算）才能被打；右邊還沒走進來的打不到（工單60 是 77%）
  outSpd: 2,          // 工單61 G2：怪在紅線右邊（還打不到）那段走 2 倍快，少等一點
  inSpd: 0.85,        // 工單61 G2：過了紅線之後走 0.85 倍：能被打的距離從 291 點縮成 244 點（0.84），走慢一點補回來，能被打的秒數跟 v0.59 一樣
  kbImmune: 1,        // 擊退霸體：被擊退一次後幾秒內不會再被擊退（傷害照吃）
  hiveRise: 1.5,      // 噬魂蟲巢從沙裡升起的動畫幾秒（只是動畫，血量、孵化照舊）
};
const BOSS_QTE_RULE = {
  hpAt: [0.75, 0.5, 0.25], // 王血掉到這幾個比例一定放一招
  gap: [12, 20],           // 中間每 12～20 秒隨機再放一招（從上一招結束算）
  scan: 1.0,               // 放招前「掃描鎖定」框往內縮幾秒
  grace: 0.15,             // 縮到底那一下按 Ctrl+C，前後各寬容幾秒
  alert: 0.55,             // 放招時紅色驚嘆號、紅邊停留幾秒
  slowT: 0.5, slowK: 0.25, // 放招時慢動作幾秒、戰場跑幾倍速
  demo: 1.8,               // 第一次遇到：手指示範一次要幾秒（示範完才開始倒數）
  bonus: 0.5, bonusT: 3,   // 破解成功：全部武器傷害 +50%、持續 3 秒（預覽頁的數字，之後交平衡）
};
const BOSS_QTE = {
  1: { name: '裹布封印', op: '劃', limit: 5, pen: 0, startR: 64, offR: 70, cut: 0.85, bothEnds: true, // 工單61 F14：起點可按範圍 42→64、兩頭都能開始、偏離容許 44→70、劃到 85% 就斷（原 93%）、放手／偏離不歸零
       say: '沿著發紅光的繃帶，一筆劃到底（兩條都要）', fail: '全部武器　停火到時間到（繃帶自己鬆開）',
       rule: 'X 形繃帶封住背包：封住時全部武器停火，兩條都劃斷才復火' },
  2: { name: '審判天秤', op: '拖', limit: 4.5, pen: 6, lowStop: 5, wrongSpeed: 0.5, say: '按住下面三樣裡跟空盤上發亮影子一樣的那個，拖到空盤上放手', // 工單71 三-3：舊「看天秤上亮的是哪一個，把對的拖上空盤」
       fail: '傷害最高的武器　掉一階 6 秒（已經 1 階就停火 5 秒）',
       rule: '空盤亮出羽毛、心臟或聖甲蟲的影子，按住下面一樣的那個拖上空盤；拖錯天秤更歪、倒數變快（每錯一次倒數 +50% 速度）' },
  3: { name: '滾動', op: '點', limit: 4.5, n: 3, half: 0.5, say: '點掉三隻在背包上亂跑的蟲', fail: '蟲盯上的武器　被滾到別格',
       rule: '甲蟲跑的時候，牠盯上的武器傷害減半' },
  4: { name: '沙暴掩埋', op: '擦', limit: 5.5, pen: 5, piles: [3, 4], say: '在每堆沙上來回擦乾淨', fail: '沒擦完的那幾把　再停火 5 秒',
       rule: '被沙埋住的武器停火，擦乾淨就復火' },
  // 工單37：第 5～8 隻（限時接著往下縮：5 章 4 秒 → 8 章 3 秒；歐西里斯固定 3 秒）
  5: { name: '王權徵收', op: '點', limit: 4, n: 2, taps: 10, back: 0.1, weak: 0.7, pen: 8, say: '連點背包，把兩條金鎖鏈往回扯（點滿就扯斷）', fail: '拖到底的武器　被沒收 8 秒（格子變空）',
       rule: '金鎖鏈纏住你最強的兩把武器往法老那邊拖；拖越遠越弱（拖到底只剩三成），拖到底或時間到就沒收' },
  6: { name: '死亡與重生', op: '描', limit: 3, need: 0.9, pen: 8, say: '按住手指沿安卡上發亮的虛線描（上面的圈、中間直線、橫線都要描），描到九成就復活', // 工單71 三-3：舊 op「塗」、say「順著安卡塗金，塗滿九成就復活」
       fail: '傷害最高的武器　停火 8 秒',
       rule: '你最強的那把武器死掉（停火），手指沿安卡虛線描到 90% 就復活' },
  7: { name: '過熱', op: '拖', limit: 3.5, n: 3, pen: 6, say: '三個月亮各自拖去遮形狀一樣的太陽', fail: '沒遮住的太陽旁邊那幾把　停火 6 秒',
       rule: '三顆太陽烤著三把武器（停火）；月亮配錯不算，碰到對的太陽就算遮住' },
  8: { name: '奪目', op: '點', limit: 3, n: 6, real: 3, wrongCost: 0.8, miss: 0.5, pen: 6, say: '只點真的鷹羽（看羽毛的頭），點錯扣時間', fail: '真羽插住的那幾把　亂瞄準 6 秒（一半打空）',
       rule: '6 根羽毛飄在 6 格上，3 真 3 假，差在羽毛頭；點錯扣 0.8 秒；不標紅光' },
  // 工單38：第 9～12 隻（限時接著往下縮：9 章 3 秒 → 10 章 2.8 秒；阿波菲斯固定 4 秒；時間之神要按中 3 次，總共 6 秒）
  9: { name: '水閘', op: '按', limit: 3, hold: 2, drain: 1.5, rows: 2, rise: [0.8, 1], slow: 0.5, pen: 8, say: '長按拉桿 2 秒關水閘（放手會退回去）', fail: '被水淹的那幾排　攻速減半 8 秒',
       rule: '水從背包最下面一排一排往上淹，拖越久淹越高（限時的 80% 淹滿第一排、時間到淹滿第二排，最多兩排）；關上時已經淹滿的排，那排的武器攻速減半 8 秒' },
  10: { name: '真名', op: '點', limit: 2.8, tiles: 6, same: 2, diff: 2, flip: 0.6, wrongCost: 0.5, pen: 8, say: '點背包上跟旁邊「真名」牌符號一模一樣的 2 格石板。點完牌子變粉紅、換新符號，改點跟新符號不一樣的 2 格', // 工單71 三-3：舊「先點和真名一樣的；規則改了就點不一樣的」
       fail: '全部武器　屬性變成托特抗的那種 8 秒',
       rule: '6 格上有象形文字。第一段點 2 個跟上面「真名」一樣的；點完畫面一閃、框變色、大字「規則改了：點不同的」（這 0.6 秒倒數暫停），第二段點 2 個跟新真名不一樣的；點錯扣 0.5 秒' },
  11: { name: '混沌纏繞', op: '劃', limit: 4, pen: 7, startR: 52, offR: 48, done: 0.88, // 工單61 F14：照繃帶的比例放寬（起點 34→52、偏離 30→48、劃到 96%→88% 就算）
        say: '從蛇尾一筆劃到蛇頭，中間不能放手', fail: '傷害最高的武器　停火 7 秒',
       rule: '混沌巨蛇盤在背包上；從蛇尾的圓圈開始，沿著蛇身一筆劃到蛇頭（放手或偏出蛇身就從蛇尾重來）；沒有雜訊干擾' },
  12: { name: '時間倒轉', op: '點', limit: 6, hits: 3, spin: [1.6, 1.25, 0.95], zone: [64, 46, 32], back: 6, say: '指針轉進金色區那一下點，連中 3 次', fail: '王的血　倒回 6 秒前',
       rule: '時鐘指針倒著轉；轉進金色區那一瞬間點才算，連續點中 3 次；每中一次區域換位置、變小（64°→46°→32°），指針變快（一圈 1.6→1.25→0.95 秒）；點錯一次從第 1 次重來' },
};
// 第 12 章第三段「全盤格式化」中斷後幾秒再蓄力（format.every）：決定總表沒寫，施工線暫定 20 秒

/* =====================================================================
 * 工單20：駭客的三個按鍵（戰鬥中按；手機是三顆鍵帽按鈕，電腦鍵盤也能按）
 * cd：基礎冷卻秒數；unlock：打贏第幾章的王才有（0＝開局就有）
 * Ctrl+C 12 秒是平衡單09 暫定；Ctrl+Z、Backspace 的秒數決定總表和平衡單都還沒定，施工線先暫定（之後交平衡線）
 * 升級：天賦盤「原地換格」（工單21／平衡單10）：程式 Key ctrlcCd／ctrlzCd／bkspCd 冷卻少幾秒、ctrlcStun 打斷成功王當機幾秒
 *   換掉削弱支 7 格重複的「破解 II／III」：W04b(3圈 C-2)、W05b(4圈 當機+2)、W06b(4圈 Z-5)、W07c(5圈 C-2)、W09c(5圈 B-4)、W11c(6圈 Z-5)、W12c(6圈 B-4)
 *   Ctrl+Z 40、Backspace 25、格式化中斷後 20 秒：平衡單10 確認維持
 * ===================================================================== */
const HOTKEYS = {
  c: { name: 'Ctrl+C', say: '中斷：王放招前掃描框縮到底那一下按，打斷王招（舊招式：打斷蓄力）', cd: 15, min: 5, unlock: 0, key: 'ctrlcCd' }, // 工單36：基礎 12→15 秒、最低 5 秒
  z: { name: 'Ctrl+Z', say: '倒帶 10 秒：活著的怪退回 10 秒前的位置、基地血回到 10 秒前（打死的、撿到的都保留）', cd: 40, unlock: 3, back: 10, key: 'ctrlzCd' },
  // 工單70 #23：拿掉 Backspace（原 b: 把場上的怪往回拖 2 秒的路，冷卻 25 秒、第 6 章解鎖）
};
const HOTKEY_UPG = { ctrlcCd: 0, ctrlzCd: 0, bkspCd: 0, ctrlcStun: 0, cdMin: 4 }; // 額外加成（作弊面板測試用，平常 0；升級在天賦盤），冷卻最少 4 秒

/* =====================================================================
 * 工單20：單屬性共鳴（平衡單07 追加，董事長同意）：背包裡同一種屬性的道具 ≥ 3 件，那個屬性的武器傷害加成
 * ===================================================================== */
const RESONANCE = { need: 3, main: 0.30, hell: 0.80 }; // 工單22：舊規則，已被「同頻」SYNC 取代，留著不用

/* =====================================================================
 * 工單20：平衡單07、08 的數字
 * ===================================================================== */
// 商店 1～5 階機率（平衡單07「五、」）：2、3 階照波數開；4、5 階要點天賦 LUCK（tierLuck）才慢慢打開
//   2 階：第 6 波 8%，之後每波 +0.6%，最多 36%；3 階：第 18 波 3%，每波 +0.4%，最多 12%
//   4 階：第 20 波起，滿 luck 時第 20 波 0.6%、每波 +0.06%，最多 2.5%；沒 luck 是滿 luck 的 1/4（工單71 平衡單16）
//   5 階：第 45 波起，0.2%、每波 +0.0333%，最多 1%，再 × luck（沒點 LUCK 就是 0）
const SHOP_TIER07 = {
  t2: { from: 6, at: 0.08, step: 0.006, cap: 0.36 }, // 平衡單18：from 8 → 6
  t3: { from: 18, at: 0.03, step: 0.004, cap: 0.12 }, // 平衡單18補：cap 改回 0.12（總控定）｜平衡單18：cap 0.12 → 0.15｜工單71（平衡單16）：cap 0.19 → 0.12
  t4: { from: 20, ref: 20, /* 工單70 #6：16→20 */ at: 0.006, step: 0.0006, cap: 0.025, noLuck: 0.25 }, // 工單71（平衡單16）：ref 18→20、at 0.008→0.006、step 0.0008→0.0006、cap 0.04→0.025
  t5: { from: 45, at: 0.002, step: 0.000333, cap: 0.01 }, // 工單71（平衡單16）：from 36 → 45
};
const TIER_PRICE = [1, 2.2, 4.8, 9.5, 16]; // 工單51（平衡單14）：[1,2,4,7.5,12] → 現值｜平衡單07：商店 1～5 階價錢倍率（原本 ×2^(階−1)，5 階＝16 倍 → 12 倍）
const REROLL07 = r => 3 + r * (r + 2); // 平衡單18：3＋r(r＋2)（3／6／11／18／27／38）｜工單71（平衡單16）：2＋r(r＋1) → 3＋2r(r＋1)（3／7／15／27／43／63）｜ 工單51（平衡單14）：3＋2r(r＋1)（3／7／15／27…）→ 2＋r(r＋1)（2／4／8／14／22…）｜第 r 次刷新從 0 算（點 I11 再 -1）
const SELL_REFUND = { base: 0.30, max: 0.50 }; // 平衡單07：賣價退三成，天賦 SELL1～4 各 +5%，最高五成
const BEETLE_GOLD = [0.2, 0.45, 0.9, 1.8, 3.6]; // 平衡單07：聖甲蟲遺物（殺一隻多拿算力）原 1/2.2/4.6/9.5/20
// 無盡冥界、奇點編譯（平衡單08）
const HELL = {
  startGold: 3200,                     // 冥界開局算力
  lockCode: { from: 10, base: 0.15, per: 0.015, max: 0.95 }, // 鎖定碼：第 10 層起每打倒一隻王判定一次，機率 min(95%, 15% + 1.5%×(層−10))
  // 工單42（平衡單12 #7）：W61 不是血量斷崖，是開局錢花不掉、又沒有前 60 波三選一的加成
  startRerollBonus: 24,                // 開局那一波商店刷新上限多 24 次
  startTierOdds: [0.05, 0.20, 0.40, 0.28, 0.07], // 開局那一波商店 1～5 階機率（只有那一波，之後照一般表）
  startBonus: { dmg: 1.5, rate: 1.1 }, // 開局送的本局加成（補前 60 波三選一）：傷害 +150%、攻速 +110%
  hpMul: 0.23,                         // 平衡單18：0.28 → 0.23｜無盡（第 61 波起）怪物血量 ×0.23，王也算
};
const SINGULARITY = { washCost: 2500, freeAdPerDay: 1, lockMax: 10 }; // 奇點編譯洗盤固定價；工單42：主線通關後，天賦盤洗點最貴就是這個價（奇點編譯模式本身還沒做）
// 工單42（平衡單12 #6）：天賦洗點前 3 次免費，第 4 次起 500、1000、1500…（每次多 500），最多 5000；主線通關後最多 2500（SINGULARITY.washCost），也可用洗盤券
const TAL_WASH = { free: 3, step: 500, max: 5000 };
