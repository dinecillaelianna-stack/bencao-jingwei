# 本草经纬 · 本地中医药知识图谱

## [要使用就下载这个 → 本草经纬 v1.1.0 离线网页（HTML，约 752 KB）](https://github.com/dinecillaelianna-stack/bencao-jingwei/releases/download/v1.1.0/bencao-jingwei.html)

只需下载 **bencao-jingwei.html**，双击即可在浏览器里打开，推荐使用 Chrome 或 Edge。无需安装、启动服务或下载源码。内置图谱和沙盒可离线使用，打开外部文献链接需要联网。

[备用下载入口](dist/index.html) · 在文件页点击右上角的 **Download raw file**，保存为 `index.html` 后双击打开。

**项目持续更新** · [本次更新说明](releases/v1.1.0.md) · [所有版本](https://github.com/dinecillaelianna-stack/bencao-jingwei/releases)

从一味黄芪出发，能查到哪些经典方？沿着图谱上的连线，可以查看当归补血汤的组成，再追溯到《内外伤辨惑论》。本草经纬把药性、配伍关系和经典方剂放在一张交互图谱中，支持按性味、归经和典籍检索，也能在配伍沙盒中查看禁忌提示和理论推演依据。

当前版本收录 **654 条药材记录、100 首经典方剂**。后续将持续补充资料来源、完善配伍规则和交互体验。

**本系统仅用于中医药知识图谱学习、检索与理论推演，猜想结果未经临床验证，严禁作为实际用药或处方依据。**

## v1.1.0 更新 · 五行导图与方证溯源

新增树状五行导图、616 条药材档案和 67 条饮片标准索引。100 首经典方可按证候检索，其中 15 首摘录了明确脉象。

- 在左侧展开木、火、土、金、水或未定，选择药名。主属并列的药材出现在各自分支，合计可能大于药名总数。点分支标题查看全部，点加减号展开或折叠。上方路径可返回，右上角可转入关系网络。
- 从黄芪打开「同方共现」中的当归，可查到 6 首同方。计数限于当前方库的同名组成，含制法另见、或用项，同一首只计一次。点击「当归补血汤」核对目录第 51 项。配伍记录与五行生克分开展示，只有主属唯一才显示生克方向，五行生克不能证明用药安全或药效。
- 在搜索栏输入「无汗 脉浮紧」，用空格检索同一段的证候与脉象。经典方库可筛选有脉象摘词的条目。输入「炒苦杏仁」可单独查看饮片标准，索引不会给炮制品套用原药属性。
- 本版未覆盖全部在售中药、地方标准、条内饮片及配方颗粒。增补的 67 条为[2025 年](https://mpa.jl.gov.cn/zxfw_84842/gsgg/ypzcgsgg/202607/t20260727_9670879.html)与[2026 年第 1 批](https://mpa.jl.gov.cn/zxfw_84842/gsgg/ypzcgsgg/202607/t20260727_9670881.html)国家中药饮片炮制规范目录记录，涉及 53 个现有药材索引，不重复计入药名数。code 是批件号，date 照录目录实施日期。“未到实施日”按本机日期提示，不表示市场流通或现行有效状态。

### 新增字段和出处

| 数据 | 核对范围 |
|---|---|
| `data/profiles.json` | 616 条药材档案，其中 615 条含基原，596 条含部位或形态，477 条含炮制关键词，610 条含主治摘词。自动提取自现有 OpenPhar 转录快照，未逐字人工校勘。主治仅摘首个匹配分句中至多六个词组。炮制词无操作顺序含义。 |
| `data/patterns.json` | [第一批经典名方目录](https://zyj.beijing.gov.cn/sy/wxxw/201912/t20191219_1320497.html) 100 首的证候检索词。15 首摘到明确脉象，12 首按不同条文或语义片段分开。未摘录不代表原书没有，词条可能省略前后条件。检索不用于患者诊断或处方推荐。 |
| `data/standards.json` | 仅用于饮片名与批件号检索。品名、关联药名、批件号、目录实施日期、批次、原表链接分别用 name、herb、code、date、batch、url。 |
| `src/tree.ts`、`src/tree.css` | 分类目录、按条检索、药材与方剂分支、连接线、窄屏排版。 |

使用 Python 3.10 以上版本可选复核。重建档案需要与基础库相同的药典 JSON-LD 快照，后两项检查默认直连官方网页，日常使用、离线构建与测试不需要下载。

```sh
python tools/profiles.py /path/to/chp-2025.jsonld
python tools/patterns.py --check
python tools/standards.py --check
```

### 扩充档案和方证

先导入对应 herbs 或 formulas，随后导入 profiles 或 patterns。两者支持 JSON 数组与 CSV，先加 `--dry-run` 检查，正式合并时去掉该参数。

```sh
npm run import -- profiles my-profiles.csv --dry-run
npm run import -- patterns my-patterns.json --dry-run
npm run check
```

- profiles 以 name 对应已有药名，source 与该药来源链接一致。origin、part、processing、caution 用字符串，indications 用字符串数组或竖线分隔。缺项保留空。
- patterns 以 id 对应方剂，source、url 与方剂的 locator、url 一致。symptoms、pulse 按原文摘词，缺失用空数组。若有多段，passages 为包含 label、symptoms、pulse 的数组，顶层两个词表必须分别是各段去重并集。CSV 中 passages 使用带引号的 JSON，含多段时推荐使用 JSON 文件。

## 打开应用

- 直接双击 [dist/index.html](dist/index.html)。此文件可单独复制，用现代浏览器打开，无需联网、安装依赖或启动数据库。只有主动点击出处链接才会访问相应网站。
- 开发或扩充数据时用 Node.js 22.18 及以上版本，推荐 Node.js 24。请在本文件所在目录执行。

```sh
npm install && npm run dev
```

Windows PowerShell 5.1 可分行运行 `npm.cmd install` 和 `npm.cmd run dev`。默认访问 http://127.0.0.1:5173/ ，端口被占时自动顺延，以终端打印的地址为准。用 Ctrl+C 停止。项目使用严格 TypeScript、原生 SVG 和 Node.js，只有构建需要随包提供的 TypeScript 5.9.3。本项目的 `.npmrc` 默认离线。服务仅监听本机，修改后需重新构建并刷新网页。

## 浏览和核对

1. 按 `/` 聚焦搜索，输入药名、别名、方名、典籍、归经或关系类型。用空格连接条件。左侧支持交叉筛选。点击节点聚焦，点击连线查来源，拖动平移，滚轮缩放。小屏通过顶部「筛选」「详情」打开面板。
2. 「单显」五行基底可查看分组，配伍视图可切换十八反、十九畏、制衡等类别。画布按焦点和分页取子图，完整列表在详情和总录中。一个药对有多重记录时，默认优先绘制风险边。主动按关系筛选后仍可在详情核对冲突。
3. 查看经典方库时可按典籍筛选。点击方名后可追溯书名、目录编号、原文链接及组成。「待核实」说明缺少已确认的标注。君臣佐使来自现代方解，保留各来源解释的差异。
4. 在底部配伍沙盒选 2–4 味。检测同方、药对、风险和属性差异。妊娠情境只开放检索。未命中强规则不能推断可以合用。点击生成后可逐项查看依据和偏性，点击「在图中查看」以紫色虚线单独查看该组合。

## 数据范围与出处

| 部分 | 首版收录情况 | 证据边界 |
|---|---|---|
| 药材与饮片 | [2025 年版一部目录](https://yjj.sh.gov.cn/cmsres/ea/ea63e7bf35fd4b099e928dd0e7e8c1d3/3ac2b15595d8f9a2a80aeac63947ac38.pdf)中 616 个单列品名，另有 38 个仅作索引的古名、辅料及规则词 | 603 项有四气、味、归经和功效摘要，13 项至少缺一类。单列目录覆盖不等于所有条内饮片规格或正文已校核。 |
| 属性 | [OpenPhar 公开转录](https://www.openphar.org/pharmacopoeia/chp/) 与 [药典查询](https://2025.chp.org.cn/) 分开标明 | B 级为转录或补录，C 级为索引。未逐条核准正文，未标明毒性不能解释为无毒。大黄的性味归经、功效和注意参考[香港理工大学](https://herbaltcm.sn.polyu.edu.hk/sc/herbal/rhubarb)，苦杏仁功效参考[香港浸会大学](https://sys01.lib.hkbu.edu.hk/cmed/mmid/detail.php?pid=B00216)。 |
| 关系 | 4,443 条显式或展开边，含 10 条正向配伍。101 个妊娠警示，93 个毒性或重点排除项 | [深圳市地方标准 DB4403/T 142—2021 附录 C、D、E](https://wjw.sz.gov.cn/attachment/0/758/758943/8615641.pdf#page=13)、条目注意事项、[相须相使等资料](https://www.yantai.gov.cn/art/2022/2/22/art_95351_3054789.html)与项目保守扩展。大量边来自毒性标识两两展开，各边没有逐一进行临床研究。 |
| 方剂 | [国家中医药管理局《古代经典名方目录（第一批）》](https://zyj.beijing.gov.cn/sy/wxxw/201912/t20191219_1320497.html) 100 首，732 条组成关联 | 含原载药名、异名索引及可能在制法中出现的辅料、或用项。按条号和方名链接定位出处原文，不复制处方剂量。28 首有篇目，13 首有角色来源，其他相应字段标作待核实。病机、功效为学习编注，需另行复核。 |

**缺项**　广枣、小叶莲、天山雪莲、毛诃子、冬葵果、亚乎奴、草乌叶、黑种草子、裸花紫珠、藏菖蒲、翼首草缺归经。虫白蜡、颠茄草未从当前来源提取到可用的中医性味归经与功效摘要。地黄原条区分鲜、生，本版功效只摘首项。古今药名、相关品种与炮制品的归并只适用于检索、风险排除和查重。

## 三层模型

1. **药性基底**　药名为唯一键。去重后的味、归经各一票。木对应酸与肝胆，火对应苦与心小肠，土对应甘与脾胃，金对应辛与肺大肠，水对应咸与肾膀胱。淡、涩、心包、三焦不投票。最高票均列主属，次高的不同票数均列次属。无票保留未定，并列时仅绘图按木火土金水排序。详情展示每票来源。比例为票数占比。主功效通常以第一项作检索分类。升降浮沉按[理论资料](https://mpa.xizang.gov.cn/yp/ypkp/202008/t20200826_171324.html)及摘要关键词粗分升浮、沉降、兼见、待核实，具体规则见 [model.ts](src/model.ts)。这些推导字段均由代码计算。
2. **配伍关系**　所有关系有两端、类型、严重度、机理和出处。传统反畏、项目保守扩展、同组风险、条目中可解析的不宜同用以及毒性叠加双向拦截。妊娠作为情境条件。寒热、升降、燥润、补泻和单一主属的五行相克按需计算为属性对照，不自动认定临床禁忌。
3. **方源和猜想**　方剂引用统一药名，保留原名、组成类型、角色和原书。先对选择整体核查风险，再只允许基础资料足够、主属唯一、无已知风险提示且满足偏性过滤的候选进入推演。二味可以再扩展一味，三至四味从选择中取二元或三元子集。任意两味一旦同组、已知同方或已收录关系即排除。以五行相生和共同归经或寒温方向差异生成推导链。最多显示五条，允许零结果，显示顺序不代表可信度或临床优劣。**基于当前语料未见记载**仅指这份本地语料。所有输出标注**未验证理论猜想**。

## 目录

| 路径 | 内容 |
|---|---|
| `data/official.json`、`herbs.json`、`sources.json` | 目录顺序、基础药材、来源链接 |
| `data/rules.json`、`pairs.json`、`formulas.json` | 反畏、妊娠、排除表、相关品种与异名、配伍边及名方 |
| `data/extensions.json`、`examples/` | 独立扩展库和可预检的导入样例 |
| `src/model.ts`、`engine.ts` | 数据 Schema、五行、配伍索引、查重与推理 |
| `src/app.ts`、`graph.ts`、`index.html`、`style.css` | 交互界面、SVG 布局与样式 |
| `tools/`、`tests/` | 采集后提取、合并、校验、构建、本机服务、自动化测试 |
| `vendor/`、`dist/index.html` | 离线编译器安装包、可独立打开的页面 |

## 导入和合并

在本文件所在目录运行。文件使用 UTF-8，支持带 BOM 的 CSV、引号、跨行字段和 JSON 对象数组。先导入药名，再导入引用这些药名的方剂和关系。外部药典数据、SymMap、TCMSP、HERB 等各有不同的标识和权限，须先转换列名、核对基原、炮制、版本、引用权和来源 URL，保留外部 ID 对照。脚本不登录网站，不自动下载或猜测原始字段对应关系。

```sh
npm run import -- herbs examples/herbs.csv --dry-run
npm run import -- formulas examples/formulas.json --dry-run
npm run import -- pairs examples/pairs.csv --dry-run
```

将样例文件名换成自己的文件。核对预检统计后去掉 `--dry-run` 即写入。已有扩展记录的更新需加 `--replace` 并提供整条内容。再次运行 `npm run check`，然后刷新已打开的服务页面或重新打开单文件。新导入药材默认只供检索和检查，不能自动进入猜想池。新方剂与药对会立即参与下次构建后的查重。

| 类型 | 字段和合并键 |
|---|---|
| [herbs](examples/herbs.csv) | 必填 `name, standard, source, evidence_level`，以规范化药名识别。可填 `aliases, latin, qi, flavor, channels, nature, action, category, toxicity, notes`。四气为寒热温凉平或待核实。多值字段写 JSON 数组，CSV 用竖线或顿号分隔。 |
| [formulas](examples/formulas.json) | 必填 `id, name, book, locator, url, evidence_level` 和 `herbs` 药名列表或 `members` 成员数组。以字母开头的唯一 id 识别，可用下划线、短横线、数字。成员支持 `herb, original, kind, role`。已标角色必须给方级 `roleURL`。可加 `chapter, mechanism, effect`。 |
| [pairs](examples/pairs.csv) | 必填 `source_herb, target_herb, relation_type, severity, mechanism, citation`。严重度限禁忌、慎用、协同、制衡。键为无序两端药名与关系类型。来源使用 HTTP(S) 链接。 |

脚本拒绝歧义别名、悬空引用、非法链接、重复键及禁忌降级。种子只读，`--replace` 仅适用于扩展记录。全量校验通过后，先备份为 `data/extensions.json.<时间戳>.bak`，再以临时文件原子替换。需恢复时保留当前版本副本，将对应备份复制为 `data/extensions.json` 并运行检查。每次仅运行一个导入任务。

## 验证与重建

```sh
npm run validate
npm run typecheck
npm test
npm run build
npm run check
```

`check` 合并类型检查、测试和构建。构建会重新校验数据。首版测试包含 318 个独立正反向反畏基准用例、逐组展开、同方子集与异名、风险优先显示、导入冲突、异常引用和来源格式。对当前 240 个候选穷举 2,303,960 个二味与三味组合。数量随数据和规则变化。这些检查只验证已编码规则，不核验链接长期可用性、临床安全或药效。

常规构建无需原始大文件。可选的 `node tools/seed.mjs /path/to/chp-2025.jsonld` 从已授权的 [OpenPhar 快照](https://www.openphar.org/pharmacopoeia/chp/) 重建基础数据，会覆盖 `data/herbs.json`。脚本检查 Git blob SHA-1 `5de143e7737bf38a088b83da740709dc00cd081a`、版本、品名和顺序，其他版本须另行比对。公开可浏览不代表可任意再发布，外发或商用前请逐项确认数据许可。
