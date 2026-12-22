# 遊戲用的字型（工單19，挑款 4 字型 B）

全部是 **SIL Open Font License 1.1（OFL）**：可以免費商用、可以包進遊戲／App 一起發行；不能單獨賣字型檔；包進去要附 OFL.txt（同一個資料夾）。
檔案都是「子集」（只留遊戲標題、數字用到的字），檔名和網頁裡的字型名改成 PHK 開頭（OFL 規定改過的字型不能用「保留名稱」）。

| 檔案 | 用在哪 | 原字型 | 版權 | 授權 |
|---|---|---|---|---|
| phk_title.woff2 | 標題、主畫面大按鈕、戰場大字（第幾波、首領來了） | 昭源甜圓體 Chiron GoRound TC（Black 900） | Copyright 2025 The Chiron GoRound TC Project Authors (https://github.com/chiron-fonts/chiron-go-round-tc) | OFL 1.1 |
| phk_num.woff2 | 數字（算力、晶片、傷害數字） | Russo One（只有數字和幾個符號） | Copyright (c) 2011-2012 Jovanny Lemonad, Reserved Font Name "Russo" | OFL 1.1 |

標題字只切了遊戲標題會出現的字（js 裡 CHAPTERS 的王名、按鈕字、頁面標題）。之後標題加新字要重新切一次，不然那個字會變回系統字。
工單54：加了 29 個字（「補丁」、王的稱號，例如墓穴之主、尼羅河鱷神）；原字型取自 npm 套件 @expo-google-fonts/chiron-goround-tc 的 ChironGoRoundTC_900Black.ttf，名字表沿用舊檔。舊檔在 archive/fonts/phk_title_v053.woff2。
說明文字（天賦卡、設定、教學）照用系統字，比較好讀。
