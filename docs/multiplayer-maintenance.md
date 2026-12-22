# 联机精简版维护指南

本分支保留联机大厅和三种玩法。维护武将时先在 [武将与技能索引](./multiplayer-roster.md) 按 ID 查找版本。标准曹操 `caocao` 与暗三三曹操 `sja_caocao` 使用不同的技能和立绘，统计时各计一个版本。

| 入口 | 模式 ID | 内置武将范围 | 选将要点 |
| --- | --- | --- | --- |
| 联机大厅 | `connect` | 无独立将池 | 建房、加入房间，选择以下玩法 |
| 身份 | `identity` | 默认标准 33 个、暗三三 76 个 | 房间可调整武将包，禁将等设置会缩小候选范围 |
| 国战 | `guozhan` | 标准与暗三三共 109 个 | 同势力组合，保留暗置、明置流程 |
| 双将暗三三 | `shuangjiang` | 仅 76 个 `sja_*` | 固定 6 人，双将可跨势力 |

## 这次改了什么

- 下线 `boss`、`brawl`、`chess`、`realtime`、`stone`、`tafang`、斗地主 `doudizhu`、单挑 `single` 和对决 `versus`。移除模式入口、专属脚本、布局和媒体。身份模式内的 3v3v2 仍然可用。
- 移除 25 个旧武将包目录和两种模式里的旧武将资料。保留共用的技能、标记、卡牌和音频依赖。清理旧君主替换、晋势力相关选项、群狼和旧国战皮肤入口。
- 启动时过滤已移除的模式与武将包，处理无效的直启、房主重连和再战记录。失效的联机头像回退到曹操。大厅过滤已下线模式的旧房间，保留历史战绩。旧录像、旧存档和引用已删武将的扩展可能无法完整恢复。
- 调整身份 3v3v2 的 AI 选将。主公强化选项 `specific` 在反贼至少三人时统一授予「天命」，四象强化仍可选。九变卡牌跨模式使用时补齐「图穷」距离规则，「分道」限国战。「咄咄逼人」在没有换副将流程的身份局仍结算伤害。卡牌显式设置 `audio: false` 时跳过播放。

### 部署体积

以下是同一开发环境按根目录 `dist/` 内所有文件的字节数求和得到的快照，测量时间在补充本指南之前。1 MiB 等于 1,048,576 字节。构建环境、文档和后续资源变动都会影响结果。

| 阶段 | 部署目录大小 |
| --- | ---: |
| 精简前 | 1,455.48 MiB |
| 移除模式后 | 1,411.17 MiB |
| 精简武将后 | 440.35 MiB |

武将这一轮减少约 970.83 MiB，全部改动累计减少约 1,015.14 MiB（69.75%）。源码、Git 历史和依赖目录另计。历史提交仍保留原始资源，因此完整克隆占用不会按相同比例缩小。

## 本地开发和部署

在仓库根目录按 [启动说明](./how-to-start.md) 准备 Node.js 和 pnpm。使用根 `package.json` 指定的 pnpm 版本。首次安装执行 `pnpm install`，然后在两个终端分别运行下面的命令。

```sh
# 终端一，启动网页开发环境和本地文件服务
pnpm dev
```

```sh
# 终端二，启动 WebSocket 房间服务
pnpm -F @noname/server dev --port 8082
```

用两个独立浏览器配置文件打开开发服务器打印的网页地址。在联机大厅连接 `127.0.0.1:8082`，分别建房和加入。跨设备测试改用开发机可达的地址。网页端口、本地文件服务端口和房间端口各自独立，房间服务默认端口见 [cli.ts](../packages/server/src/cli.ts)。

- 执行 `pnpm build` 并检查核心构建日志和根目录 `dist/index.html`。可执行 `pnpm serve` 预览构建产物。仅预览网页时不会自动启动房间服务。
- [构建脚本](../scripts/build.ts) 将 `apps/core/dist/`、音频、图片、扩展及文档合并到根目录 `dist/`。发布时将完整的根目录 `dist/` 放入新的静态目录，验证后切换站点，保留上一个版本供回滚。叠加复制会让已删除资源留在服务器上。
- 协调房主和访客切换到相同版本。若仍看到旧入口，先确认网页实际加载的脚本版本、站点缓存和 Service Worker，再检查本地配置。独立导出的 HTML 图册是生成时的快照，替换资源后需重新生成。

## 按工作内容查代码

下表及后文的项目内路径均以 `apps/core/` 为起点。

| 要改的内容 | 从这里读起 |
| --- | --- |
| 入口、包、资源清单 | `game/config.json` 的 `all.sgsmodes`、`all.stockmode`，`game/package.js`，`game/asset.json` |
| 启动迁移与菜单 | `noname/init/index.ts` 的 `loadConfig`、`boot`，`noname/library/index.js`，`noname/ui/create/menu/` |
| 身份规则和主公强化 | `mode/identity.js` |
| 标准武将 | `character/standard/` 下的 `character.js`、`skill.js`、`translate.js`、`voices.js`、`sort.js` |
| 暗三三武将 | `mode/shuangjiang/src/character/sja.js`、`skill/character/sja_chars.js` 和同一 `src/` 下 `translate/` 内的对应文件。`character/sja/index.js` 复用这些定义注册通用包 |
| 国战和暗三三将池 | `mode/guozhan/src/character/index.js` 和 `mode/shuangjiang/src/character/index.js`。两者都用 `mode_guozhan` 作为模式包键，分别在各自 `src/main.js` 的 `startBefore` 和 `onreinit` 处理中使用 |
| 暗三三发将和选将 | `mode/shuangjiang/src/flow/draft.js` 及 `src/patch/content.js`、`src/patch/game.js`。修改时同时检查本地与联机路径 |
| 组合和评级 | `character/perfectPairs.js`、`character/replace.js`、`character/rank.js` 和各模式的 `src/info/rank.js` |

### 修改武将或资源

1. 确认版本 ID。新增或删除武将时同步调整定义、技能、名称、技能说明、分类和评级，再更新索引。暗三三技能和武将共用同一份源码，避免在通用包入口复制实现。计算将池时排除 `gz_shibing*` 内部占位。
2. 换立绘时优先保留原文件名和格式。标准版使用 `image/character/<id>.jpg`，暗三三使用 `image/character/sja_<名称拼音>.png`，以索引中的完整 ID 和定义里的 `img` 为准。改路径时还要检查国战聚合代码中的显式路径、资源清单和大小写。`noname/get/index.js` 与 `noname/init/polyfill.ts` 处理国战前缀时只应去掉 `gz_`，保留 `sja_` 等其他前缀。
3. 改语音时逐一检查武将 `dieAudios`、技能 `audio` 和台词。多个版本可能共享同一文件。移除被引用的武将或技能时，可把仍需使用的语音直接指向已有文件名，如 `dieAudios: ["zhugeliang.mp3"]`。参见 [音频指南](./audio-guide.md)。新增、改名和删除媒体时同步修改 `game/asset.json`。
4. 精简后 `image/character/` 共 109 张立绘和 6 张公共图片。保留 `hidden_image`、三种 `default_silhouette_*`、`shibing1` 和 `shibing2`。`audio/die/` 有 83 个文件，`audio/skill/` 有 379 个文件。应根据解析后的引用判断能否删除文件。

在已加载对应包的游戏调试环境中，可用以下示例核对一个版本。再到房主和访客的网络面板核对实际请求，确保明置前后都能加载正确图片。

```js
const id = "sja_caocao";
const skill = "sja_jianxiong";
console.log(lib.character[id], lib.skill[skill], lib.translate[skill + "_info"]);
console.log(get.Audio.die({ player: id }).fileList);
console.log(get.Audio.skill({ skill, player: id }).fileList);
const portrait = document.createElement("div");
portrait.setBackground(id, "character");
console.log(portrait.style.backgroundImage);
```

### 删除技能前检查间接引用

- 追踪 `inherit`、`group`、`global`、`derivation`、`subSkill` 和动态授予的技能。标准将仍使用恂恂、忘隙、神智、义从等从旧包迁入的实现。活动卡牌 `card/huodong.js` 仍调用 `olzhouxi`。
- 国战九变的「天禄」按魏、蜀、吴、群分别授予建安、授钺、嘉禾、弘法。相关技能、标记和衍生逻辑位于 `mode/guozhan/src/skill/character/equipment.js`。同时检查两种模式下的 `src/skill/character/rest.js` 和 `src/card/index.js`，以及复用国战定义的 `card/jiubian.js`。
- 删除包前检查模式设置、联机注册、旧配置迁移和卡牌动态取技。武将 ID 从选将界面消失后，仍可能有装备、翻译或音频引用它。

## 提交前回归

```sh
pnpm lint
pnpm -F noname build:types
pnpm -F noname lint:prettier
pnpm build
```

核心包默认检查范围有限。对改动的业务脚本另跑 `pnpm exec eslint <文件路径>` 和 `pnpm exec prettier --check <文件路径>`，从仓库根目录传入实际脚本路径。类型和格式检查已有存量问题，比较相同环境下的基线与新增诊断。

| 测试 | 预期结果 |
| --- | --- |
| 全新配置和带旧模式、旧头像的配置各启动一次 | 只显示四个内置入口，失效头像回退，旧模式无法直启或重连 |
| 身份标准、3v3v2、忠胆英杰、谋攻 | 两端可进房、选将、发牌并进入首回合。切换武将包时检查候选范围和 AI 补位 |
| 国战普通、应变、旧版、九变 | 双将同势力，暗置和明置状态一致。九变另查天禄授技、距离规则与装备移除 |
| 双将暗三三 | 6 人开局，候选均为 `sja_*`，允许跨势力，两端显示相同的主副将 |
| 资源与兼容性 | 核对 109 个版本的立绘、技能定义、说明和配置语音。检查两端控制台及网络面板，区分新增缺失与既有问题 |

本次已用两个本地 Chrome 客户端验证上述九种玩法组合到首回合，并对部分组合继续多回合运行。未穷举所有技能组合或完整真人对局。已知 `game/asset.json` 中的 `image/card/huhaibi.jpg` 缺少源文件，联调也曾出现个别卡牌音频请求异常，排查时应逐项复核。
