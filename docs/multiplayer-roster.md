# 内置武将与技能索引

[返回联机精简版维护指南](./multiplayer-maintenance.md)

按武将 ID 检索，点击 ID 可查看对应立绘。下表列出武将定义直接携带的技能，衍生技、装备技能和模式临时授技另查源码。调整武将包时同步更新此表。

## 标准（33 个版本）

[武将定义](../apps/core/character/standard/character.js)。适用模式包括身份、国战。

| 武将 | 势力 | 武将 ID 与立绘 | 技能 | 技能 ID |
| --- | --- | --- | --- | --- |
| 曹操 | 魏 | [`caocao`](../apps/core/image/character/caocao.jpg) | 奸雄、护驾 | `jianxiong`、`hujia` |
| 大乔 | 吴 | [`daqiao`](../apps/core/image/character/daqiao.jpg) | 国色、流离 | `guose`、`liuli` |
| 貂蝉 | 群 | [`diaochan`](../apps/core/image/character/diaochan.jpg) | 离间、闭月 | `lijian`、`biyue` |
| 标甘夫人 | 蜀 | [`ganfuren`](../apps/core/image/character/ganfuren.jpg) | 淑慎、神智 | `stdshushen`、`shenzhi` |
| 甘宁 | 吴 | [`ganning`](../apps/core/image/character/ganning.jpg) | 奇袭 | `qixi` |
| 公孙瓒 | 群 | [`gongsunzan`](../apps/core/image/character/gongsunzan.jpg) | 义从 | `reyicong` |
| 关羽 | 蜀 | [`guanyu`](../apps/core/image/character/guanyu.jpg) | 武圣 | `wusheng` |
| 郭嘉 | 魏 | [`guojia`](../apps/core/image/character/guojia.jpg) | 天妒、遗计 | `tiandu`、`yiji` |
| 黄盖 | 吴 | [`huanggai`](../apps/core/image/character/huanggai.jpg) | 苦肉 | `kurou` |
| 黄月英 | 蜀 | [`huangyueying`](../apps/core/image/character/huangyueying.jpg) | 集智、奇才 | `jizhi`、`qicai` |
| 华佗 | 群 | [`huatuo`](../apps/core/image/character/huatuo.jpg) | 青囊、急救 | `qingnang`、`jijiu` |
| 华雄 | 群 | [`huaxiong`](../apps/core/image/character/huaxiong.jpg) | 耀武 | `yaowu` |
| 刘备 | 蜀 | [`liubei`](../apps/core/image/character/liubei.jpg) | 仁德、激将 | `rende`、`jijiang` |
| 陆逊 | 吴 | [`luxun`](../apps/core/image/character/luxun.jpg) | 谦逊、连营 | `qianxun`、`lianying` |
| 吕布 | 群 | [`lvbu`](../apps/core/image/character/lvbu.jpg) | 无双 | `wushuang` |
| 吕蒙 | 吴 | [`lvmeng`](../apps/core/image/character/lvmeng.jpg) | 克己 | `keji` |
| 马超 | 蜀 | [`machao`](../apps/core/image/character/machao.jpg) | 马术、铁骑 | `mashu`、`tieji` |
| 李典 | 魏 | [`old_re_lidian`](../apps/core/image/character/old_re_lidian.jpg) | 恂恂、忘隙 | `xunxun`、`wangxi` |
| 袁术 | 群 | [`re_yuanshu`](../apps/core/image/character/re_yuanshu.jpg) | 妄尊、同疾 | `rewangzun`、`retongji` |
| 司马懿 | 魏 | [`simayi`](../apps/core/image/character/simayi.jpg) | 反馈、鬼才 | `fankui`、`guicai` |
| 标潘凤 | 群 | [`std_panfeng`](../apps/core/image/character/std_panfeng.jpg) | 狂斧 | `stdkuangfu` |
| 标乐进 | 魏 | [`std_yuejin`](../apps/core/image/character/std_yuejin.jpg) | 骁果 | `stdxiaoguo` |
| 孙权 | 吴 | [`sunquan`](../apps/core/image/character/sunquan.jpg) | 制衡、救援 | `zhiheng`、`jiuyuan` |
| 孙尚香 | 吴 | [`sunshangxiang`](../apps/core/image/character/sunshangxiang.jpg) | 枭姬、结姻 | `xiaoji`、`jieyin` |
| 伊籍 | 蜀 | [`xf_yiji`](../apps/core/image/character/xf_yiji.jpg) | 机捷、急援 | `xinfu_jijie`、`xinfu_jiyuan` |
| 夏侯惇 | 魏 | [`xiahoudun`](../apps/core/image/character/xiahoudun.jpg) | 刚烈 | `ganglie` |
| 许褚 | 魏 | [`xuzhu`](../apps/core/image/character/xuzhu.jpg) | 裸衣 | `luoyi` |
| 张飞 | 蜀 | [`zhangfei`](../apps/core/image/character/zhangfei.jpg) | 咆哮 | `paoxiao` |
| 张辽 | 魏 | [`zhangliao`](../apps/core/image/character/zhangliao.jpg) | 突袭 | `tuxi` |
| 赵云 | 蜀 | [`zhaoyun`](../apps/core/image/character/zhaoyun.jpg) | 龙胆 | `longdan` |
| 甄宓 | 魏 | [`zhenji`](../apps/core/image/character/zhenji.jpg) | 洛神、倾国 | `luoshen`、`qingguo` |
| 周瑜 | 吴 | [`zhouyu`](../apps/core/image/character/zhouyu.jpg) | 英姿、反间 | `yingzi`、`fanjian` |
| 诸葛亮 | 蜀 | [`zhugeliang`](../apps/core/image/character/zhugeliang.jpg) | 观星、空城 | `guanxing`、`kongcheng` |

## 双将暗三三（76 个版本）

[武将定义](../apps/core/mode/shuangjiang/src/character/sja.js)。适用模式包括身份、国战、双将暗三三。

| 武将 | 势力 | 武将 ID 与立绘 | 技能 | 技能 ID |
| --- | --- | --- | --- | --- |
| 曹昂 | 魏 | [`sja_caoang`](../apps/core/image/character/sja_caoang.png) | 慷忾 | `sja_kaikang` |
| 曹操 | 魏 | [`sja_caocao`](../apps/core/image/character/sja_caocao.png) | 奸雄、护驾 | `sja_jianxiong`、`sja_hujia` |
| 曹洪 | 魏 | [`sja_caohong`](../apps/core/image/character/sja_caohong.png) | 援护 | `sja_yuanhu` |
| 曹丕 | 魏 | [`sja_caopi`](../apps/core/image/character/sja_caopi.png) | 行殇、放逐、颂威 | `sja_xingshang`、`sja_fangzhu`、`sja_songwei` |
| 曹仁 | 魏 | [`sja_caoren`](../apps/core/image/character/sja_caoren.png) | 据守、解围 | `sja_jushou`、`sja_jiewei` |
| 曹彰 | 魏 | [`sja_caozhang`](../apps/core/image/character/sja_caozhang.png) | 将驰 | `sja_jiangchi` |
| 曹植 | 魏 | [`sja_caozhi`](../apps/core/image/character/sja_caozhi.png) | 落英、酒诗 | `sja_luoying`、`sja_jiushi` |
| 邓艾 | 魏 | [`sja_dengai`](../apps/core/image/character/sja_dengai.png) | 屯田、凿险 | `sja_tuntian`、`sja_zaoxian` |
| 典韦 | 魏 | [`sja_dianwei`](../apps/core/image/character/sja_dianwei.png) | 强袭、狞恶 | `sja_qiangxi`、`sja_ninge` |
| 郭嘉 | 魏 | [`sja_guojia`](../apps/core/image/character/sja_guojia.png) | 天妒、遗计 | `sja_tiandu`、`sja_yiji` |
| 李典 | 魏 | [`sja_lidian`](../apps/core/image/character/sja_lidian.png) | 恂恂、忘隙 | `sja_xunxun`、`sja_wangxi` |
| 司马懿 | 魏 | [`sja_simayi`](../apps/core/image/character/sja_simayi.png) | 反饋、鬼才、诈病 | `sja_fankui`、`sja_guicai`、`sja_zhabing` |
| 夏侯惇 | 魏 | [`sja_xiahoudun`](../apps/core/image/character/sja_xiahoudun.png) | 刚烈、清俭 | `sja_ganglie`、`sja_qingjian` |
| 夏侯渊 | 魏 | [`sja_xiahouyuan`](../apps/core/image/character/sja_xiahouyuan.png) | 神速 | `sja_shensu` |
| 戏志才 | 魏 | [`sja_xizhicai`](../apps/core/image/character/sja_xizhicai.png) | 天妒、先辅、筹策 | `sja_tiandu`、`sja_xianfu`、`sja_chouce` |
| 许褚 | 魏 | [`sja_xuchu`](../apps/core/image/character/sja_xuchu.png) | 裸衣 | `sja_luoyi` |
| 徐晃 | 魏 | [`sja_xuhuang`](../apps/core/image/character/sja_xuhuang.png) | 断粮、截辎 | `sja_duanliang`、`sja_jiezi` |
| 荀攸 | 魏 | [`sja_xunyou`](../apps/core/image/character/sja_xunyou.png) | 奇策、智愚 | `sja_qice`、`sja_zhiyu` |
| 荀彧 | 魏 | [`sja_xunyu`](../apps/core/image/character/sja_xunyu.png) | 驱虎、节命 | `sja_quhu`、`sja_jieming` |
| 乐进 | 魏 | [`sja_yuejin`](../apps/core/image/character/sja_yuejin.png) | 骁果 | `sja_xiaoguo` |
| 于禁 | 魏 | [`sja_yujin`](../apps/core/image/character/sja_yujin.png) | 毅重、节钺 | `sja_yizhong`、`sja_jieyue` |
| 张郃 | 魏 | [`sja_zhanghe`](../apps/core/image/character/sja_zhanghe.png) | 巧变 | `sja_qiaobian` |
| 张辽 | 魏 | [`sja_zhangliao`](../apps/core/image/character/sja_zhangliao.png) | 突袭 | `sja_tuxi` |
| 甄姬 | 魏 | [`sja_zhenji`](../apps/core/image/character/sja_zhenji.png) | 洛神、傾國 | `sja_luoshen`、`sja_qingguo` |
| 法正 | 蜀 | [`sja_fazheng`](../apps/core/image/character/sja_fazheng.png) | 恩怨、眩惑 | `sja_enyuan`、`sja_xuanhuo` |
| 关平 | 蜀 | [`sja_guanping`](../apps/core/image/character/sja_guanping.png) | 龙吟 | `sja_longyin` |
| 关羽 | 蜀 | [`sja_guanyu`](../apps/core/image/character/sja_guanyu.png) | 武圣、单骑 | `sja_wusheng`、`sja_danji` |
| 关兴张苞 | 蜀 | [`sja_guanzhang`](../apps/core/image/character/sja_guanzhang.png) | 父魂 | `sja_fuhun` |
| 黄月英 | 蜀 | [`sja_huangyueying`](../apps/core/image/character/sja_huangyueying.png) | 集智、奇才 | `sja_jizhi`、`sja_qicai` |
| 黄忠 | 蜀 | [`sja_huangzhong`](../apps/core/image/character/sja_huangzhong.png) | 烈弓 | `sja_liegong` |
| 姜维 | 蜀 | [`sja_jiangwei`](../apps/core/image/character/sja_jiangwei.png) | 挑衅、志继 | `sja_tiaoxin`、`sja_zhiji` |
| 简雍 | 蜀 | [`sja_jianyong`](../apps/core/image/character/sja_jianyong.png) | 巧说、纵玄 | `sja_qiaoshui`、`sja_zongxuan` |
| 刘备 | 蜀 | [`sja_liubei`](../apps/core/image/character/sja_liubei.png) | 仁德 | `sja_rende` |
| 刘禅 | 蜀 | [`sja_liushan`](../apps/core/image/character/sja_liushan.png) | 享乐、放权、若愚 | `sja_xiangle`、`sja_fangquan`、`sja_ruoyu` |
| 李严 | 蜀 | [`sja_liyan`](../apps/core/image/character/sja_liyan.png) | 督粮、腹鳞 | `sja_duliang`、`sja_fulin` |
| 马超 | 蜀 | [`sja_machao`](../apps/core/image/character/sja_machao.png) | 马术、铁骑 | `sja_mashu`、`sja_tieji` |
| 马谡 | 蜀 | [`sja_masu`](../apps/core/image/character/sja_masu.png) | 散谣、制蛮 | `sja_sanyao`、`sja_zhiman` |
| 孟获 | 蜀 | [`sja_menghuo`](../apps/core/image/character/sja_menghuo.png) | 祸首、再起 | `sja_huoshou`、`sja_zaiqi` |
| 庞统 | 蜀 | [`sja_pangtong`](../apps/core/image/character/sja_pangtong.png) | 连环、涅槃 | `sja_lianhuan`、`sja_niepan` |
| 魏延 | 蜀 | [`sja_weiyan`](../apps/core/image/character/sja_weiyan.png) | 狂骨、奇谋 | `sja_kuanggu`、`sja_qimou` |
| 徐庶 | 蜀 | [`sja_xushu`](../apps/core/image/character/sja_xushu.png) | 无言、举荐 | `sja_wuyan`、`sja_jujian` |
| 张飞 | 蜀 | [`sja_zhangfei`](../apps/core/image/character/sja_zhangfei.png) | 咆哮 | `sja_paoxiao` |
| 赵云 | 蜀 | [`sja_zhaoyun`](../apps/core/image/character/sja_zhaoyun.png) | 龙胆、涯角 | `sja_longdan`、`sja_yajiao` |
| 周仓 | 蜀 | [`sja_zhoucang`](../apps/core/image/character/sja_zhoucang.png) | 忠勇 | `sja_zhongyong` |
| 诸葛亮 | 蜀 | [`sja_zhugeliang`](../apps/core/image/character/sja_zhugeliang.png) | 观星、空城 | `sja_guanxing`、`sja_kongcheng` |
| 步练师 | 吴 | [`sja_bulianshi`](../apps/core/image/character/sja_bulianshi.png) | 安恤、追忆 | `sja_anxu`、`sja_zhuiyi` |
| 大乔 | 吴 | [`sja_daqiao`](../apps/core/image/character/sja_daqiao.png) | 国色、流离、安娴 | `sja_guose`、`sja_liuli`、`sja_anxian` |
| 张昭张纮 | 吴 | [`sja_erzhang`](../apps/core/image/character/sja_erzhang.png) | 直谏、固政 | `sja_zhijian`、`sja_guzheng` |
| 甘宁 | 吴 | [`sja_ganning`](../apps/core/image/character/sja_ganning.png) | 奇袭、奋威 | `sja_qixi`、`sja_fenwei` |
| 顾雍 | 吴 | [`sja_guyong`](../apps/core/image/character/sja_guyong.png) | 慎行、秉壹 | `sja_shenxing`、`sja_bingyi` |
| 韩当 | 吴 | [`sja_handang`](../apps/core/image/character/sja_handang.png) | 弓骑、解烦 | `sja_gongqi`、`sja_jiefan` |
| 蒋钦 | 吴 | [`sja_jiangqin`](../apps/core/image/character/sja_jiangqin.png) | 尚义、鸟翔 | `sja_shangyi`、`sja_niaoxiang` |
| 鲁肃 | 吴 | [`sja_lusu`](../apps/core/image/character/sja_lusu.png) | 好施、缔盟 | `sja_haoshi`、`sja_dimeng` |
| 陆逊 | 吴 | [`sja_luxun`](../apps/core/image/character/sja_luxun.png) | 谦逊、连营 | `sja_qianxun`、`sja_lianying` |
| 吕蒙 | 吴 | [`sja_lvmeng`](../apps/core/image/character/sja_lvmeng.png) | 克己、勤学 | `sja_keji`、`sja_qinxue` |
| 孙策 | 吴 | [`sja_sunce`](../apps/core/image/character/sja_sunce.png) | 激昂、魂姿 | `sja_jiang`、`sja_hunzi` |
| 孙坚 | 吴 | [`sja_sunjian`](../apps/core/image/character/sja_sunjian.png) | 英魂、破虏、武烈 | `sja_yinghun`、`sja_polu`、`sja_wulie` |
| 孙权 | 吴 | [`sja_sunquan`](../apps/core/image/character/sja_sunquan.png) | 制衡 | `sja_zhiheng` |
| 孙尚香 | 吴 | [`sja_sunshangxiang`](../apps/core/image/character/sja_sunshangxiang.png) | 结姻、枭姬 | `sja_jieyin`、`sja_xiaoji` |
| 太史慈 | 吴 | [`sja_taishici`](../apps/core/image/character/sja_taishici.png) | 天义、酣战 | `sja_tianyi`、`sja_hanzhan` |
| 周泰 | 吴 | [`sja_zhoutai`](../apps/core/image/character/sja_zhoutai.png) | 不屈、奋激 | `sja_buqu`、`sja_fenji` |
| 周瑜 | 吴 | [`sja_zhouyu`](../apps/core/image/character/sja_zhouyu.png) | 英姿、反间 | `sja_yingzi`、`sja_fanjian` |
| 蔡文姬 | 群 | [`sja_caiwenji`](../apps/core/image/character/sja_caiwenji.png) | 悲歌、断肠 | `sja_beige`、`sja_duanchang` |
| 陈宫 | 群 | [`sja_chengong`](../apps/core/image/character/sja_chengong.png) | 明策、智迟 | `sja_mingce`、`sja_zhichi` |
| 貂蝉 | 群 | [`sja_diaochan`](../apps/core/image/character/sja_diaochan.png) | 离间、闭月 | `sja_lijian`、`sja_biyue` |
| 公孙瓒 | 群 | [`sja_gongsunzan`](../apps/core/image/character/sja_gongsunzan.png) | 义从、趫猛 | `sja_yicong`、`sja_qiaomeng` |
| 贾诩 | 群 | [`sja_jiaxu`](../apps/core/image/character/sja_jiaxu.png) | 完杀、乱武、帷幕 | `sja_wansha`、`sja_luanwu`、`sja_weimu` |
| 李儒 | 群 | [`sja_liru`](../apps/core/image/character/sja_liru.png) | 绝策、灭计、焚城 | `sja_juece`、`sja_mieji`、`sja_fencheng` |
| 吕布 | 群 | [`sja_lvbu`](../apps/core/image/character/sja_lvbu.png) | 无双、轻狡 | `sja_wushuang`、`sja_qingjiao` |
| 庞德 | 群 | [`sja_pangde`](../apps/core/image/character/sja_pangde.png) | 马术、猛进 | `sja_mashu`、`sja_mengjin` |
| 颜良文丑 | 群 | [`sja_yanwen`](../apps/core/image/character/sja_yanwen.png) | 双雄 | `sja_shuangxiong` |
| 袁绍 | 群 | [`sja_yuanshao`](../apps/core/image/character/sja_yuanshao.png) | 乱击、血裔 | `sja_luanji`、`sja_xueyi` |
| 袁术 | 群 | [`sja_yuanshu`](../apps/core/image/character/sja_yuanshu.png) | 庸肆、伪帝 | `sja_yongsi`、`sja_weidi` |
| 张角 | 群 | [`sja_zhangjiao`](../apps/core/image/character/sja_zhangjiao.png) | 雷击、鬼道 | `sja_leiji`、`sja_guidao` |
| 祝融 | 群 | [`sja_zhurong`](../apps/core/image/character/sja_zhurong.png) | 巨象、烈刃 | `sja_juxiang`、`sja_lieren` |
| 左慈 | 群 | [`sja_zuoci`](../apps/core/image/character/sja_zuoci.png) | 化身、新生 | `sja_huashen`、`sja_xinsheng` |
