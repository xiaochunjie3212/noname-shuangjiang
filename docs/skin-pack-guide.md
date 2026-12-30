# 皮肤与专属语音放置指南（76 双将联机版）

本项目已内置轻量级**联机同步换肤 + 皮肤专属语音 + 立绘微动态**系统，标准武将（如 `guanyu`）与双将暗三三（如 `sja_guanyu`）自动共享同一份基础武将 ID 的皮肤与语音。

## 1. 目录放法（每人推荐放 3 套）

### 皮肤图片（推荐 WebP，宽 500px，单张 50~90 KB）
```text
apps/core/image/skin/
├── guanyu/
│   ├── 武圣降临.webp
│   ├── 单刀赴会.webp
│   └── 义绝千里.webp
├── caocao/
│   ├── 魏武挥鞭.webp
│   ├── 雄吞天下.webp
│   └── 沧海横流.webp
└── ...（其余双将基础 ID，去掉 sja_ 前缀）
```

### 配套皮肤语音（可选，按同名皮肤文件夹对应）
```text
apps/core/audio/skin/
├── guanyu/
│   └── 武圣降临/
│       ├── wusheng1.mp3    # 技能语音（自动同时匹配 guanyu 的 wusheng 与 sja_guanyu 的 sja_wusheng）
│       ├── wusheng2.mp3
│       ├── danji1.mp3
│       └── die.mp3         # 阵亡语音
└── caocao/
    └── 魏武挥鞭/
        ├── jianxiong1.mp3
        ├── jianxiong2.mp3
        └── die.mp3
```

## 2. 生效方式（零改代码）

把皮肤图和语音放进上面目录后，在仓库根目录执行：

```sh
pnpm sync:skins   # 自动扫描生成 apps/core/game/skinManifest.json（默认每人最多收录 3 套）
pnpm build        # 构建会自动先跑 sync:skins，再将皮肤图片与语音打包进 dist/
```

## 3. 线上联机与外链 CDN

- **联机同步**：对局中点击任意武将资料卡切换己方皮肤后，会自动通过联机消息广播给房主与所有访客，房间内全员实时同步看到新皮肤并听到皮肤专属语音。
- **可选外链 CDN / OSS**：如果后期皮肤+语音较多，不想随 `dist/` 一起打包，可以把 `image/skin/` 和 `audio/skin/` 上传至对象存储，并在 `apps/core/game/config.json` 中设置 `"skin_base_url": "https://你的CDN域名/"`（末尾带 `/`），客户端会自动走 CDN 加载。
