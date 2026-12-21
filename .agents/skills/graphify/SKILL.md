---
name: graphify
description: 查詢 CVA 專案的官方 Graphify 知識圖譜，並在開發後增量更新。
---

遵循根目錄 AGENTS.md。使用 tools/graphify query、explain、path 查詢後核對原始碼。
使用 tools/graphify update 在本機抽取並更新 JSON、報告及互動 HTML。
完整重建前檢查掃描範圍與敏感資料，再使用 tools/graphify update --force。
不要直接在根目錄執行不受範圍限制的抽取。
