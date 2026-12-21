# 開發流程

1. 每次開發先在專案根目錄執行 `tools/graphify query "符號或主題"`，搭配
   `graphify-out/GRAPH_REPORT.md`、`tools/graphify explain score` 或
   `tools/graphify path Results score` 定位原始碼。首次執行會以 Python 3.12、
   venv 和 pip 從 PyPI 安裝鎖定版本的官方 Graphify（graphifyy）。
   若無法連線，先查版本內的 graph.json 並說明限制。
2. 修改前必須開啟實際原始碼，核對定義、呼叫端和測試。圖譜可能過時，
   INFERRED 關聯須另行驗證。查不到時再搜尋原始碼。
3. 修改完成後，先將新原始碼加入 Git，再執行 `tools/graphify update` 增量更新。
   檢查圖譜差異及查詢結果，將變動的 graph.json 和 GRAPH_REPORT.md 隨程式提交。
   確認刪除或改名合理後才用 `tools/graphify update --force` 完整重建。
   更新失敗須修復或明確告知，不可宣稱圖譜已同步。

只使用專案入口更新圖譜。範圍為 Git 追蹤的應用程式、測試、README 和指定設定檔。
新增來源類型、文件或入口變動時，核對 tools/update_graph.py 的範圍及語意關聯。
掃描前排除密鑰、個資、實際杯測資料與備份，勿提交外部依賴、快取、虛擬環境、
建置產物或可重新產生的 graph.html。不得將專案內容傳給外部模型。
