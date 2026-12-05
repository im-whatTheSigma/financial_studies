# 產業研究 Financial Studies

每日更新的產業鏈研究網站：產業鏈 → 零組件 → 公司 → 毛利率 → 論點 → 反方論點。
Astro + GitHub Pages，CI/CD 與 hacking blog 相同。

## 每天發生什麼

| 時間（台灣） | 誰 | 做什麼 |
|---|---|---|
| 07:30 | GitHub Actions `update.yml` | `npm run update` 抓 FinMind / Yahoo 資料、算訊號 → commit `data/market` → 觸發部署 |
| 10:00 | 本機 Claude 排程 `financial-studies-daily-note`（與 blog 審稿同時） | 讀訊號、查新聞，寫 `src/content/log/YYYY-MM-DD.md`、補名詞庫 → push → 部署 |
| 任何 push 到 main | `deploy.yml` | build + 部署到 GitHub Pages |

## 檔案

- `data/industries/*.yaml` — 產業鏈結構、零組件用途、門檻、論點、反方、催化劑（人工 / Claude 策展）
- `data/companies.yaml` — 公司名冊（做什麼）
- `data/glossary.yaml` — 名詞庫
- `data/market/` — 自動產生，不要手改
- `data/portfolio/orders.yaml` — 模擬投組委託簿（NT$500,000，純現股）；`state.json` 由 `npm run portfolio` 重算
- `src/content/ops/` — 模擬投組每日操作想法
- `scripts/fetch.mjs` / `scripts/signals.mjs` — 抓資料 / 算訊號（規則寫在首頁）

## 新增一個產業

1. 在 `data/industries/` 加一個 yaml（照 `ai-server.yaml` 的格式）
2. 新公司加到 `data/companies.yaml`
3. `npm run update && npm run dev`

## 本機

```
npm install
npm run update   # 抓資料（約 3 分鐘）
npm run dev
```

選填：在 GitHub repo 的 Settings → Secrets 加 `FINMIND_TOKEN`（FinMind 免費註冊）提高抓取額度。

> 個人研究筆記，不構成投資建議。
