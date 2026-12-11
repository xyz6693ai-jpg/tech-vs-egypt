// 工單19：Google 試算表「天賦表」→ 分頁「天賦表v1」的快照（給 values.html「跟天賦表比對」用，只用來對帳，遊戲不讀）
// 抓的時間：2026-12-10　欄位：編號|圈|名稱|價錢|程式Key
// 試算表改了要重新抓這份（施工線做），不要手改
'use strict';
const TALENT_SHEET = { src: '試算表「天賦表」／分頁「天賦表v1」', at: '2026-12-10', rows: `
T000|0|駭客核心|0|
I01|1|火力超頻|10|atk:0.15
I02|1|射速強化|10|rate:0.15
I03|1|基地加固|10|lifePct:0.3
I04|1|裝甲護盾|10|dmgReduce:0.15
I05|1|開局算力|10|startGold:18
I06|1|資料萃取|10|shardPct:0.2
I07|2|戰術視野|40|pickSlots:1
I08|2|背包擴充權|40|packExpand:1
I09|2|備用背包|40|reservePack:4
I10|2|商店刷新 I|40|rerollUnlock:3
I11|2|商店刷新 II|40|rerollMax:3;rerollCut:1
I12|2|擴充攤位|40|shopSlot:1
I13|2|暴擊模組|40|critUnlock:1;crit:0.1
I14|2|精密瞄準|40|crit:0.05;critDmg:0.25
I15|2|四階合成|40|maxTierUp:1
I16|2|五階傳說|40|maxTierUp:1
ICE01|3|寒氣微流|160|iceDmg:0.05
ICE02|3|霜晶回收|160|iceGold:0.15
ICE03|3|寒流導向|160|pickBias_ice:2.5
ICE04|4|寒霜強化|640|iceLv1:1;iceProc:0.1;slowUp:0.1;slowTime:0.5
ICE05|4|凜風滲透|640|iceProc:0.04
ICE06|4|凝霜延時|640|slowTime:0.8;slowUp:0.05
ICE07|5|極寒冰凍|2560|iceLv2:1;freezeProc:0.08
ICE08|5|凍土擴散|2560|freezeProc:0.03
ICE09|6|永凍枷鎖|10240|freezeTime:0.35
ICE10|6|絕對零度|10240|frozenDmg:0.22
ICE11|5|碎冰濺射|2560|iceLv3:1;iceShatter:0.18;shatterRadius:55;shatterBaseTargets:3
ICE12|5|冰片飛散|2560|shatterArea:0.3;shatterTargets:2
ICE13|6|鋒利冰稜|10240|shatterDmg:0.4
ICE14|6|冰爆連鎖|10240|shatterSlow:1;iceDmg:0.1
POI01|3|毒牙初現|160|poisonDmg:0.05
POI02|3|毒液提煉|160|poisonGold:0.15
POI03|3|劇毒導向|160|pickBias_poison:2.5
POI04|4|劇毒疊層強化|640|poisonLv1:1;poisonProc:0.1;poisonStack:2
POI05|4|滲透毒針|640|poisonProc:0.04
POI06|4|滯留毒液|640|poisonTime:1
POI07|5|深層猛毒|2560|poisonStack:2
POI08|5|雙倍注射|2560|doublePoison:0.25
POI09|6|蝕骨腐化|10240|poisonVulnPerStack:0.025
POI10|6|蛇王劇毒|10240|poisonMaxBonus:0.35
POI11|5|毒霧爆散|2560|poisonLv2:1;poisonSpread:2;poisonSpreadRadius:70
POI12|5|瘴氣蔓延|2560|poisonSpreadArea:0.3;poisonSpread:1
POI13|6|毒沼殘留|10240|poisonLv3:1;poisonPuddle:3;puddleRadius:28
POI14|6|腐蝕深潭|10240|puddleDmg:0.35;puddleTime:1.5;poisonDmg:0.1
CUR01|3|咒印微光|160|curseDmg:0.05;atk:0.1
CUR02|3|魂火萃取|160|curseShard:0.15
CUR03|3|咒術導向|160|pickBias_curse:2.5
CUR04|4|法老咒印強化|640|curseLv1:1;curseProc:0.1;curseVuln:0.09;curseTime:1
CUR05|4|厄運纏身|640|curseProc:0.04
CUR06|4|久咒不散|640|curseTime:1
CUR07|5|深淵破防|2560|curseVuln:0.16
CUR08|5|詛咒爆發|2560|curseLv2:1;curseBoomHp:0.02;curseSpread:1;curseBoomRadius:70
CUR09|6|沉重枷鎖|10240|curseSlow:0.15;curseWeakenAtk:0.1
CUR10|6|弒王審判|10240|curseBoss:0.3;curseExec:0.12
CUR11|5|亡靈喚醒|2560|curseLv3:1;mummyProc:0.2;mummyCap:3;mummyBaseHp:4;mummyWaveHp:0.3;mummyLifeSec:10
CUR12|5|死靈契約|2560|mummyProc:0.08
CUR13|6|堅韌繃帶|10240|mummyHp:0.5;mummyBite:1;mummyBiteCd:1.5;mummyBiteMul:0.8
CUR14|6|亡靈軍團|10240|mummyCap:2;mummyBoom:1;mummyBoomRadius:50;mummyBoomHpMul:1.5;curseDmg:0.1
FIR01|3|火星點點|160|fireDmg:0.05
FIR02|3|餘燼回收|160|fireGold:0.15
FIR03|3|烈焰導向|160|pickBias_fire:2.5
FIR04|4|點燃強化|640|fireLv1:1;fireProc:0.1;burnTime:1
FIR05|4|助燃火種|640|fireProc:0.04
FIR06|4|延燒不息|640|burnTime:1
FIR07|5|野火蔓延|2560|burnSpread:1;burnSpreadRadius:55
FIR08|5|高溫灼燒|2560|burnDmg:0.22
FIR09|6|烈焰擴散|10240|burnSpread:1;burnSpreadArea:0.3
FIR10|6|太陽火浪|10240|fireLv3:1;fireWave:1;fireWaveCd:4;fireWaveMul:1.4;fireWaveRange:320
FIR11|5|焚屍爆炎|2560|fireLv2:1;burnBoom:2;burnBoomRadius:45
FIR12|5|爆炎擴大|2560|burnBoomArea:0.3
FIR13|6|白藍高溫|10240|burnBoomDmg:0.3;fireDmg:0.1
FIR14|6|隕石天降|10240|meteor:1;meteorBurnSecs:15;meteorRadius:65;meteorMul:2.5
BLT01|3|微弱靜電|160|boltDmg:0.05
BLT02|3|電能回收|160|boltGold:0.15
BLT03|3|雷霆導向|160|pickBias_bolt:2.5
BLT04|4|電弧跳躍強化|640|boltLv1:1;boltProc:0.1;boltJump:1
BLT05|4|高壓放電|640|boltProc:0.04
BLT06|4|長距電弧|640|boltRange:0.35
BLT07|5|連環閃電|2560|boltJump:1
BLT08|5|高壓傳導|2560|boltArcDmg:0.33
BLT09|6|極速雷網|10240|boltJump:1
BLT10|6|連鎖過載|10240|boltStun:0.4;boltDmg:0.1
BLT11|5|天降落雷|2560|boltLv2:1;strikeProc:0.12;strikeRadius:45
BLT12|5|雷雲聚集|2560|strikeProc:0.04
BLT13|6|轟鳴雷柱|10240|strikeArea:0.3;strikeDmg:0.25
BLT14|6|沙暴雷霆|10240|boltLv3:1;thunderStorm:1
C01|6|霜毒結晶|10240|combo_ice_poison:1;comboRadius:75
C02|6|瘟疫咒怨|10240|combo_poison_curse:1
C03|6|冥火焚魂|10240|combo_curse_fire:1;comboRadius:55
C04|6|超載電漿|10240|combo_fire_bolt:1;comboRadius:80
C05|6|極地超導|10240|combo_bolt_ice:1
W01a|2|破解：木乃伊王 I|40|bossHpCut_1:0.12
W01b|2|破解：木乃伊王 II|40|bossHpCut_1:0.12
W02a|2|破解：阿努比斯 I|40|chResistCut_2:0.35
W02b|2|破解：阿努比斯 II|40|chResistCut_2:0.35
W03a|3|破解：巨型聖甲蟲 I|160|chResistCut_3:0.35
W03b|3|破解：巨型聖甲蟲 II|160|chResistCut_3:0.35
W04a|3|破解：賽特 I|160|chResistCut_4:0.35
W04b|3|破解：賽特 II|160|chResistCut_4:0.35
W05a|4|破解：甦醒的法老 I|640|chResistCut_5:0.35
W05b|4|破解：甦醒的法老 II|640|chResistCut_5:0.35
W06a|4|破解：歐西里斯 I|640|chResistCut_6:0.35
W06b|4|破解：歐西里斯 II|640|chResistCut_6:0.35
W07a|5|破解：太陽神拉 I|2560|chResistCut_7:0.25
W07b|5|破解：太陽神拉 II|2560|chResistCut_7:0.25
W07c|5|破解：太陽神拉 III|2560|chResistCut_7:0.25
W08a|5|破解：荷魯斯 I|2560|chResistCut_8:0.25
W08b|5|破解：荷魯斯 II|2560|chResistCut_8:0.25
W08c|5|破解：荷魯斯 III|2560|chResistCut_8:0.25
W09a|5|破解：索貝克 I|2560|chResistCut_9:0.25
W09b|5|破解：索貝克 II|2560|chResistCut_9:0.25
W09c|5|破解：索貝克 III|2560|chResistCut_9:0.25
W10a|6|破解：托特 I|10240|chResistCut_10:0.25
W10b|6|破解：托特 II|10240|chResistCut_10:0.25
W10c|6|破解：托特 III|10240|chResistCut_10:0.25
W11a|6|破解：阿波菲斯 I|10240|chResistCut_11:0.25
W11b|6|破解：阿波菲斯 II|10240|chResistCut_11:0.25
W11c|6|破解：阿波菲斯 III|10240|chResistCut_11:0.25
W12a|6|破解：遠古機械神 I|10240|chResistCut_12:0.25
W12b|6|破解：遠古機械神 II|10240|chResistCut_12:0.25
W12c|6|破解：遠古機械神 III|10240|chResistCut_12:0.25
CTL01|3|封鎖寒冰池|160|banElem_ice:1
CTL02|3|封鎖劇毒池|160|banElem_poison:1
CTL03|3|封鎖詛咒池|160|banElem_curse:1
CTL04|3|封鎖火焰池|160|banElem_fire:1
CTL05|3|封鎖雷電池|160|banElem_bolt:1
CTL06|4|寒冰專精池|640|boostElem_ice:2.2
CTL07|4|劇毒專精池|640|boostElem_poison:2.2
CTL08|4|詛咒專精池|640|boostElem_curse:2.2
CTL09|4|火焰專精池|640|boostElem_fire:2.2
CTL10|4|雷電專精池|640|boostElem_bolt:2.2
CTL11|3|雷射訂單|160|boostItem_laser:2.5
CTL12|3|迫擊砲訂單|160|boostItem_mortar:2.5
CTL13|3|蜂群訂單|160|boostItem_swarm:2.5
CTL14|3|衛星訂單|160|boostItem_sat:2.5
CTL15|3|鑽頭訂單|160|boostItem_drill:2.5
WCAP1|2|武器上限 I|40|weaponCap:1
WCAP2|3|武器上限 II|160|weaponCap:1
WCAP3|4|武器上限 III|640|weaponCap:1
WCAP4|5|武器上限 IV|2560|weaponCap:1
` };
