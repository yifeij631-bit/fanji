# 番迹 FANJI · 动漫新番发现站试用品

> 这一季，从哪一部开始？

把新番档期、搜索筛选、萌娘百科速览与正版观看入口，收进同一页。  
**试用品 v0.4.0** · 2019 秋—2027 冬 · 30 个季度 · 去重后 **1765 部作品** · **1476 支预告** · **1304 部标注正版入口**

![番迹首页](docs/screenshots/desktop-home.png)

## 立即体验

- 当前会话的本地地址：<http://127.0.0.1:4173/>
- Windows 下双击 [`start-preview.cmd`](start-preview.cmd)，会用内置 Node 静态服务器打开已构建的试用品（无需 `npm install`）。
- 也可以在本目录运行：

```powershell
$env:npm_config_cache = "$PWD\.npm-cache"   # 缓存也留在项目内，不往用户目录写
npm install
npm run dev       # 开发模式，默认 http://127.0.0.1:4173
npm run demo      # 零依赖启动已构建产物并打开浏览器
```

构建产物在 [`dist/`](dist/)；它是一个纯前端静态站点。不要直接双击 `dist/index.html`（浏览器会阻止 `file://` 下的 ES Module），请用启动器或静态文件服务器。

> 分发包为控制体积只带构建后的 `dist/covers/`，不会再重复放一份到 `public/covers/`。若从 zip 里的源码重新开发/构建，先运行 `npm run data:build` 恢复 `public/covers/`（需要网络与 ffmpeg）。

## 在线版本与自动更新（GitHub Pages）

- **公网地址**：<https://yifeij631-bit.github.io/fanji/>
- **源码仓库**：<https://github.com/yifeij631-bit/fanji>（公开仓库）
- 托管方式是 GitHub Pages，不需要自己的服务器，也没有 ICP 备案。GitHub Pages 走跨境线路，国内不同地区和运营商的可达性、速度可能波动；如果正式面向国内用户需要长期稳定访问，再考虑境内服务器 / 备案 / 自定义域名。
- 数据与自动更新由 [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) 负责：
  - 推送到 `main`、手动触发、或**每周一 02:23（香港时间）**自动运行；GitHub 的定时任务可能有几分钟到几十分钟的延迟。
  - `npm run data:sync` 从 yuc-wiki-data 下载最新 `index.json` 与全部季度 JSON；随后执行 `data:build`、`girigiri:map`、`export:mapping`、`build`。
  - 构建成功后上传 `dist` 到 GitHub Pages；随后把新的 `scripts/source/*.json`、`src/data/catalog.json` 与 `docs/girigiri-mapping.csv` 提交回 `main`。用 GitHub 自带凭证做的提交不会再次触发工作流，因此不会循环构建。
  - GiriGiri 查询缓存保存在 GitHub Actions 的缓存中（`.tmp/girigiri-search-cache.json`），正常定时运行不必重新全量请求；首次运行或缓存失效时，全量映射约需 18 分钟，所以作业上限设为 90 分钟。
  - 也可以在仓库的 **Actions → Deploy Fanji to GitHub Pages → Run workflow** 手动触发一次刷新。
- `src/data/catalog.json` 是网站实际读取的数据，刷新后首页统计、筛选计数、当前季状态、页脚与来源弹窗统计会随数据自动变化。当前季按**香港时区的当天日期**选择（1/4/7/10 月切换）；如果尚未拿到对应季度的数据，会回退到最近的已收录季度。
- README 与 `docs/screenshots/` 是交付时的快照，不参与每次自动重写；自动更新覆盖的是站点数据、GiriGiri 映射 CSV 和源码快照。yuc-wiki-data 不可用、GiriGiri 鉴权/限流或 GitHub runner 故障时，该次工作流会失败，站点继续停留在上一次成功部署的版本。

## 这一版有什么

| 能力 | 试用品里的实现 |
|---|---|
| 搜索 | 番名、日文原名、声优、制作人员、类型、题材标签、原作，输入即筛；支持 `/` 快捷键聚焦搜索 |
| 筛选 | **年份（2019—2027 / 全部）**、**季度（冬 / 春 / 夏 / 秋 / 全部）**、类型、版本、原作、放送日、有预告、有正版入口。年份与季度可自由组合 |
| 排序 | 推荐顺序、最新开播、放送时间、名称 A–Z、有预告优先、有正版入口优先 |
| 放送表 | 周一至周日七列周表、今日高亮、网络/待定区；窄屏可横向滑动。默认为当前季（2026 秋） |
| 追番 | 封面/详情内收藏；「我的追番」可按**没开始看 / 未看完 / 已看完**筛选，卡片下方直接切换状态；「未看完」可选看到第几集；`localStorage` 本机持久化，旧收藏自动迁移 |
| 作品详情 | 封面、日文名、档期、题材、制作人员、声优、正版平台、动画官网与百科链接 |
| 百科速览 | 打开详情时按需请求萌娘百科公开 API；有 12 秒总超时、7 天本机缓存、旧缓存回退与站内搜索回退 |
| 播放 | 桌面端内嵌官方预告片（Bilibili BV / av 或 YouTube）；窄屏打开对应视频页；正片直达正版平台 |
| 空结果与回退 | 年份+季度组合为空时，可一键放宽到全部年份 / 季度；重置筛选会回到当前季 |
| 适配 | 1440 桌面、平板与 390 手机；移动端底部固定导航、两层播放器回退 |

![片库与筛选](docs/screenshots/desktop-catalog.png)

<p>
  <img src="docs/screenshots/desktop-schedule.png" width="49%" alt="每周放送表">
  <img src="docs/screenshots/desktop-detail.png" width="49%" alt="作品详情抽屉">
</p>
<p>
  <img src="docs/screenshots/desktop-player.png" width="49%" alt="桌面端官方预告播放器">
  <img src="docs/screenshots/desktop-sources.png" width="49%" alt="三站来源与边界说明">
</p>
<p>
  <img src="docs/screenshots/mobile-hero.png" width="31%" alt="手机端首页焦点">
  <img src="docs/screenshots/mobile-detail.png" width="31%" alt="手机端作品详情">
  <img src="docs/screenshots/mobile-player.png" width="31%" alt="手机端预告入口">
</p>

更多截图在 [`docs/screenshots/`](docs/screenshots/)。

## v0.4.0：我的追番 · 观看状态与集数进度

「我的追番」现在是一个带进度的片单，而不只是收藏夹：

- 顶部新增状态筛选：**全部 / 未看完 / 没开始看 / 已看完**，每个选项带当前数量；切换状态只影响追番列表，不会改动收藏。
- 每张追番卡片下方、以及详情抽屉中，都可以直接切换观看状态。新加入追番的作品默认是「没开始看」。
- 选择「未看完」会展开**看到第几集**：
  - 条目集数已知（例如「全 24 话」「P1=13 话」）时，用下拉框选择 `1 — 总集数`；选到最后一集会自动归入「已看完」。
  - 当前在播、数据源未标注总集数的条目（例如《药屋少女的呢喃 第3期》）可手动填写集数，范围为 1–9999，状态保持「未看完」。
  - 只有一个已标注集数的条目，「未看完」按钮会禁用，直接用「已看完」即可。
- 状态筛选下没有条目时，空状态会提示并给出「查看全部追番」按钮；追番完全清空时仍回到原来的引导。
- 观看记录保存在 localStorage 的 `fanji:follows:v2`：`{ status, progress, updatedAt }`。v0.3 的 `fanji:bookmarks:v1` 收藏 ID 数组会在首次打开时自动迁移为「没开始看」，不会丢原有收藏；迁移后删除旧键。
- 示例：《药屋少女的呢喃 第3期》可填「看到第 8 集」；《我家的弟弟们 真是让您费心了》标为「全 24 话」，进度可选 1–24，选到 24 后状态自动变为「已看完」。

![我的追番：四种状态筛选与分集进度](docs/screenshots/desktop-library.png)

<p>
  <img src="docs/screenshots/mobile-library.png" width="40%" alt="手机端我的追番：按未看完筛选并填写集数进度">
</p>

截图中的 4 部追番是为演示状态临时构造的本机数据，不随分发包保存。

## v0.3.0：从三季扩到 2019—2027 全部季度

- 数据源当前提供 **30 个季度**（`2019-10` 到 `2027-01`），原始快照 **1849 条**。按标题合并了 `continuing: true` 的跨季续播副本：有完整首播条目的保留首播季，没有首播锚点的保留最早季，共去掉 **84 条重复**，得到 **1765 条去重番剧**与 1765 张本地 WebP 封面。
- 2026 秋当前季：**75 部**作品、**65 支官方预告**、58 部有正版平台入口；此前页面的 80 部里有 5 条是跨季续播副本。
- 筛选从“单个季度标签”改造成两行：**季度**（全部 / 冬季·1 月 / 春季·4 月 / 夏季·7 月 / 秋季·10 月）与**年份**（全部 / 2027…2019）。年份与季度是两个独立维度，计数随其他筛选实时更新；默认仍是当前季 **2026 秋**。
- 年份和季度组合没有结果时，空状态会给出「在全部年份 / 季度查看 N 部」，点击后保留其他筛选、只放宽这两个维度；「重置筛选」回到默认当前季。
- 历史封面采用 480×600 WebP（先前 241 张仍为 600×750），全库 1765 张约 103 MB。2020-01《异种族风俗娘评鉴指南》的原始封面主机不可达，用 AniList 的同类封面回退补齐。
- 预告链接解析扩展为：1287 条 Bilibili BV、187 条 Bilibili av、2 条 YouTube；B 站番剧页 / ss 链接（46 条）不纳入内嵌播放。

按年份统计（去重后）：2019 年 52、2020 年 169、2021 年 212、2022 年 211、2023 年 249、2024 年 249、2025 年 253、2026 年 296、2027 年 74。

## 筛选结构：参考 GiriGiri，播放不接片源

GiriGiri 公开浏览页把筛选拆成：内容分类、年份、季度、类型、版本、原作，以及「最新 / 最热 / 评分」排序。本试用品采用其中在现有数据里有支撑的字段：

| 字段 | 实现 |
|---|---|
| 年份 / 季度 | 年份 2019—2027；季度 1/4/7/10 月（冬/春/夏/秋）；支持全部并叠加筛选 |
| 类型 | 按公开的 24 类词表归一：喜剧、爱情、恐怖、动作、科幻、剧情、战争、奇幻、冒险、悬疑、校园、后宫、热血、运动、职场、百合、乙女、机甲、日常、魔法少女、异世界、爱抖露、音乐、萌。由 yuc.wiki 更细的标签映射而来 |
| 版本 | TV 番 / 泡面番 / 其他形态（动态漫、轻动画、限制级等）；旧季中少量「韩番 / 法国番 / 僧侣档」归入其他形态 |
| 原作 | 原创 / 漫画改 / 小说改 / 游戏改 / 其他 |
| 排序 | 新增「最新开播」；`最热` 与 `评分` 缺少热度和评分字段，没有伪造 |
| 未做的分类 | 美番 / 真人番剧 / 剧场版 / BD副音轨 / 演唱会等没有对应片库数据，未做空壳分类 |

「细分题材」整行筛选已按你的要求移除；原始 `#题材` 标签仍用于卡片/详情展示和搜索框匹配。类型映射不是官方映射，未能从标签归类的作品不会出现在「类型」筛选下。

## 三个网址分别怎么处理

| 站点 | 当前处理 | 用在哪里 |
|---|---|---|
| `yuc.wiki`（長門番堂） | **已接入** | 30 个季度的档期、制作与声优、官方 PV 链接、正版平台入口；数据来自公开的规整档案项目 [yuc-wiki-data](https://github.com/ACGMN-I-Project/yuc-wiki-data)，本地快照日期为 2026-12-21 |
| `zh.moegirl.org.cn` | **已接入 · 实时** | 打开详情时调用公开 API `opensearch` 与 `extracts` 获取条目摘要和直达链接；有 12 秒总超时、7 天本机缓存、旧缓存回退与“去萌娘百科搜索”回退 |
| `ani.girigirilove.com` | **筛选分类参考 + 普通外链，片源未接入** | 参考公开分类页的年份、季度、类型、版本、原作字段；构建时用公开搜索元数据为外链匹配站内标题。没有接入其详情、视频解析或播放 |

当前版本的「播放」仍是：

1. **桌面端**内嵌来源收录的官方预告片（Bilibili / YouTube iframe），可直接在本页播放；
2. **窄屏**打开对应平台的视频页；
3. **正片**通过 yuc.wiki 标注的正版平台入口前往，地区版权与实际可看性以平台为准；
4. 不提供未授权视频解析、下载、盗链或绕过地区限制；
5. **第三方外链**：详情里的「前往 GiriGiri」只是新窗口跳转，不是本站播放器，也不是正版观看入口的替代品。外站内容与可用性由其自身负责。

### GiriGiri 外链：改用站内搜得到的标题

直接拿 yuc 的番名拼搜索 URL 会搜不到，所以 v0.2.2 起逐条用 GiriGiri 公开搜索接口匹配标题、年份、季度与声优重合，再验证最终查询确实有结果。241 部时的旧示例仍适用：药屋少女的呢喃 第3期 →「药屋少女的呢喃 第三季」；青春之箱 第2期 →「青之箱 第二季」；赛博朋克 边缘行者2 →「赛博朋克：边缘行者 第二季」；顶点武装 →「至高之力」。

当前 1765 部中：**1189 个精确标题匹配**、**127 个相关关键词搜索**、**449 个暂无可跳转条目**。精确匹配使用 GiriGiri 返回的原始标题作 `q`；相关搜索会明确写「暂无完全对应的条目」；`null` 的作品不显示按钮，避免跳到空结果。所有有效映射都用相同 `q` 重新请求验证过，共 **1316 条**。完整对照见 [`docs/girigiri-mapping.csv`](docs/girigiri-mapping.csv)。

外链是普通 `<a target="_blank" rel="noopener noreferrer nofollow">`，不读取外站页面、不内嵌 iframe、不解析视频地址、不批量导入外站目录。映射只保存 `{ kind, query, matchedTitle }`，不保存海报、简介、集数、播放线路或视频地址。GiriGiri 未声明开放数据许可；这些标题仅作外链查询用的事实性引用。

应用右下角的「数据说明」弹窗完整展示了这份边界。你之前要求「把 GiriGiri 接为播放源」的请求没有执行：它自述内容来自网络与公开资源，并非版权方运营平台，也没有可核验授权；播放仍只走官方预告与正版平台。若它由你运营或你能提供可核验授权 / 官方接口，可补充范围和接口文档后再评估播放适配。

## 数据与构建

### 数据文件

- 规范后的数据在 [`src/data/catalog.json`](src/data/catalog.json)：1765 部、30 个季度元数据、1476 条可嵌入预告、1304 部有正版入口。每个条目含 `year`、`season`、`format`、`genres`、`premiereDate`、`pv`、`girigiri` 等字段。
- 封面在 `public/covers/`（1765 张 WebP）；`dist/covers/` 是构建副本。
- 快照在 [`scripts/source/`](scripts/source/)：`yuc-index.json` 与 30 个 `seasons-YYYY-MM.json`，归档构建时间 2026-12-21。
- 构建读取本地快照，不需要在线请求。完整重建顺序：

```powershell
npm run data:build      # 30 季规范化、跨季去重、下载缺失封面并转 WebP；会重置 girigiri 为 null
npm run girigiri:map    # 重新匹配并验证 GiriGiri 搜索标题
```

  `prepare-data.mjs` 还会合并 `continuing: true` 的跨季副本、删除被合并条目的封面、把 480×600 的历史封面和 600×750 的旧封面统一放入 `public/covers/`。默认 ffmpeg 路径是工作区的 `tools/ffmpeg/bin/ffmpeg.exe`，也可用 `FFMPEG_PATH` 指定。`map-girigiri.mjs` 使用公开搜索的标题、年份、季度、声优等目录元数据（`Vod/get_list`），不请求详情与播放；缓存和报告只写 `.tmp/`，不进入分发包。

### 数据来源与许可

- 档期数据：[`長門番堂 / yuc.wiki`](https://yuc.wiki/)，作者 **長門有C**，采用 **CC BY-NC-SA 4.0**。本试用品对字段做清洗、归一化、去重并附加编辑精选说明；派生数据继续按同一许可分发。
- 完整声明见 [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md)，上游数据许可原文见 [`licenses/yuc-wiki-data-LICENCE.txt`](licenses/yuc-wiki-data-LICENCE.txt)。
- 封面、预告、百科摘要的版权归原权利方及贡献者所有；2020-01 有一张封面用 AniList 同类图作离线回退（见声明）。

## 项目结构

```text
fanji/
├─ src/
│  ├─ App.tsx                     # 状态、筛选、追番记录、弹层编排
│  ├─ components/                # Header / Hero / 筛选 / 卡片 / FollowControls / LibraryBar / 放送表 / 抽屉 / 播放器 / 来源
│  ├─ hooks/useDialog.ts         # Esc、焦点陷阱与回收、滚动锁
│  ├─ lib/anime.ts               # 搜索匹配、分面计数、排序、平台映射、嵌入地址
│  ├─ lib/wiki.ts                # 萌娘百科查询、超时、缓存与回退
│  ├─ data/catalog.json          # 1765 部作品（构建读取）
│  ├─ data/editorial.ts          # 本周焦点文案与快捷筛选
│  └─ styles.css                 # 版式、颜色、响应式与动效
├─ scripts/
│  ├─ sync-source.mjs            # GitHub Actions 用：从 yuc-wiki-data 同步快照
│  ├─ prepare-data.mjs           # yuc 30 季 → 规范化目录 + 去重 + 封面
│  ├─ map-girigiri.mjs           # GiriGiri 站内标题映射（仅目录元数据）
│  ├─ export-mapping.mjs         # 导出 docs/girigiri-mapping.csv
│  ├─ verify.mjs                 # Playwright 浏览器验证
│  ├─ capture.mjs                # 重新生成 README 截图
│  ├─ open-preview.mjs           # 零依赖静态服务器 + 打开浏览器
│  └─ source/                    # yuc-wiki-data 30 季快照
├─ .github/workflows/deploy-pages.yml  # 构建、自动刷新数据并发布 GitHub Pages
├─ public/covers/                # 本地 WebP 封面（工作目录用；zip 中只带 dist/covers）
├─ docs/screenshots/             # 交付截图
├─ docs/girigiri-mapping.csv     # 1765 行外链标题对照
├─ dist/                         # 已构建的静态站点
├─ start-preview.cmd             # Windows 启动器
├─ THIRD-PARTY-NOTICES.md
└─ licenses/
```

## 验证

```powershell
$env:VERIFY_NETWORK='1'; npm run verify   # 必测 UI；VERIFY_NETWORK=1 时萌娘百科与 B 站播放也作为硬断言
```

本次交付运行结果：**29 项通过，0 项失败**。覆盖 30 季 / 1765 部统计、GiriGiri 映射数据、跨年搜索、年份 + 季度组合与空结果放宽、类型 / 版本 / 原作筛选、声优搜索、排序、追番旧数据迁移、三种观看状态切换、状态筛选计数、未标注集数的手填进度、已知集数下拉选择与选到最后一集自动「已看完」、本机持久化、放送表、详情抽屉、萌娘百科摘要、外链标题与属性、桌面端预告实际播放、来源说明、键盘快捷键，以及 390px 手机布局、移动端进度编辑与移动端状态切换。

本次最终回归时，萌娘百科 API 从本机浏览器的连接被重置，详情抽屉按设计显示了重试与站外搜索回退；因此该次回归使用可降级模式（未设置 `VERIFY_NETWORK=1`），29 项检查仍全部通过。B 站官方预告仍在 Chrome 中实际播放，进度走到约 2.1 秒 / 总时长 105 秒。`VERIFY_NETWORK=1` 会把萌娘百科和 B 站实时加载作为硬断言；外部站点状态恢复后可用它做完整联网回归。另实际打开 GiriGiri 的《药屋少女的呢喃 第三季》搜索页，显示「搜索結果 · 共 1 部」。外链映射脚本对所有有效查询逐条回查，结果全部非空。

重新截取 README 截图（需要预览服务在运行）：

```powershell
npm run capture
```

## 已知边界与下一版建议

- **数据快照**：冻结在 yuc-wiki-data 2026-12-21 的 30 个季度；不会自动同步新番或新季度。1765 部为按标题去重后的数量；同一标题的不同季度版本（如部分跨季/重制条目）可能合并。
- **筛选范围**：类型词表 24 类，未命中标签的作品不出现在类型筛选下；`最热`、`评分`、`美番`、`真人番剧`、`剧场版`、`BD副音轨`、`演唱会` 等无字段或数据支撑，未加入。
- **外链范围**：1316 部有可用 GiriGiri 搜索词，其中 127 部是相关作品搜索、不代表该站收录了目标季度；其余 449 部不显示跳转按钮。外站结果由其自身负责。
- **播放范围**：1476 条可嵌入预告来自 Bilibili BV/av 与 YouTube；B 站番剧页、ss 链接、无 PV 条目没有内嵌预告。预告并非正片，正片入口来自 yuc 快照，地区版权以平台为准。
- **追番进度**：状态与看到第几集只保存在当前浏览器的 `localStorage`（`fanji:follows:v2`），不跨设备同步，清除浏览器数据会丢失；v0.3 的旧收藏会在首次打开时自动迁移为「没开始看」。进度依赖 yuc 条目的 `episodes` 集数标注：有「N 话」时可下拉选择到总集数，未标注（包括多数在播新番、`年番` 等）时使用 1–9999 的手填数字。「未看完」至少填 1 集；选到最后一集自动变成「已看完」。
- **快照重建**：`npm run data:build` 会重置 GiriGiri 映射，必须接着执行 `npm run girigiri:map`；`docs/girigiri-mapping.csv` 与 README 里的映射计数也需要同步更新。

## 许可

本试用品代码用于此次产品原型验证。第三方数据与内容按 [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md) 中的各自许可使用；发布或商用前请重新核对所有素材与平台条款。
*** End Patch
