import { lib, game, ui, get, _status } from "noname";

/**
 * 双将暗三三 · 专属武将技能（分批接入）
 * 文案以腾讯文档「英雄图鉴」为准
 */
export default {
	/** 观星：结束阶段观星；若全部置于牌堆底，可再发动一次 */
	sja_guanxing: {
		audio: "guanxing",
		trigger: { player: "phaseJieshuBegin" },
		frequent: true,
		preHidden: true,
		async content(event, trigger, player) {
			const doGuanxing = async () => {
				const num = Math.min(5, game.countPlayer());
				const result = await player
					.chooseToGuanxing(num)
					.set("prompt", "观星：点击或拖动将牌移动到牌堆顶或牌堆底")
					.forResult();
				return result;
			};
			const first = await doGuanxing();
			const allBottom = !first?.bool || !first.moved?.[0]?.length;
			if (allBottom) {
				const again = await player
					.chooseBool({
						prompt: "是否再次发动【观星】？",
					})
					.set("frequentSkill", "sja_guanxing")
					.forResult();
				if (again?.bool) {
					await doGuanxing();
				}
			}
		},
		ai: {
			threaten: 1.2,
			guanxing: true,
		},
	},

	/** 空城：无手牌时不能成为杀/决斗目标 */
	sja_kongcheng: {
		audio: "kongcheng",
		locked: true,
		mod: {
			targetEnabled(card, player, target) {
				if (!target.hasCards("h")) {
					if (card.name === "sha" || card.name === "juedou") {
						return false;
					}
				}
			},
		},
		group: "sja_kongcheng_log",
		ai: {
			noh: true,
			skillTagFilter(player, tag) {
				if (tag === "noh" && player.countCards("h") !== 1) {
					return false;
				}
			},
		},
	},
	sja_kongcheng_log: {
		audio: "kongcheng",
		trigger: { player: "loseEnd" },
		forced: true,
		firstDo: true,
		sourceSkill: "sja_kongcheng",
		filter(event, player) {
			if (player.hasCards("h")) {
				return false;
			}
			return event.cards?.some(card => card.original === "h");
		},
		async content() {},
	},

	/**
	 * 洛神：准备阶段判定；黑获得并可重复；红获得后结束
	 */
	sja_luoshen: {
		audio: "luoshen",
		trigger: { player: "phaseZhunbeiBegin" },
		frequent: true,
		preHidden: true,
		async content(event, trigger, player) {
			while (true) {
				const judgeEvent = player.judge({
					judge(card) {
						return get.color(card) === "black" ? 1.5 : -1.5;
					},
					judge2(result) {
						return result.bool;
					},
				});
				judgeEvent.set("callback", async ev => {
					if (get.position(ev.card, true) === "o") {
						ev.getParent().orderingCards?.remove?.(ev.card);
					}
				});
				const result = await judgeEvent.forResult();
				if (!result?.card) {
					break;
				}
				if (get.position(result.card, true) === "o") {
					await player.gain({
						cards: [result.card],
						animate: "gain2",
					});
				}
				if (result.color !== "black") {
					break;
				}
				const again = await player
					.chooseBool({
						prompt: "是否再次发动【洛神】？",
					})
					.set("frequentSkill", "sja_luoshen")
					.forResult();
				if (!again?.bool) {
					break;
				}
			}
		},
	},

	/** 傾國：黑色手牌当闪 */
	sja_qingguo: {
		audio: "qingguo",
		enable: ["chooseToRespond", "chooseToUse"],
		filterCard(card) {
			return get.color(card) === "black";
		},
		viewAs: { name: "shan" },
		viewAsFilter(player) {
			return player.hasCards("hs", { color: "black" });
		},
		position: "hs",
		prompt: "将一张黑色手牌当【闪】使用或打出",
		check() {
			return 1;
		},
		ai: {
			order: 3,
			respondShan: true,
			skillTagFilter(player) {
				if (!player.hasCards("hs", { color: "black" })) {
					return false;
				}
			},
			effect: {
				target(card, player, target, current) {
					if (get.tag(card, "respondShan") && current < 0) {
						return 0.6;
					}
				},
			},
		},
	},

	/** 结姻 */
	sja_jieyin: {
		audio: "jieyin",
		enable: "phaseUse",
		filterCard: true,
		usable: 1,
		selectCard: 2,
		position: "h",
		check(card) {
			const player = get.owner(card);
			if (!player) {
				return 0;
			}
			if (player.countCards("h") > player.hp) {
				return 8 - get.value(card);
			}
			if (player.hp < player.maxHp) {
				return 6 - get.value(card);
			}
			return 4 - get.value(card);
		},
		filterTarget(card, player, target) {
			return target !== player && target.hasSex("male") && target.isDamaged();
		},
		async content(event, trigger, player) {
			await player.recover();
			await event.target.recover();
		},
		ai: {
			order: 5.5,
			result: {
				player(player) {
					if (player.hp < player.maxHp) {
						return 4;
					}
					if (player.countCards("h") > player.hp) {
						return 0;
					}
					return -1;
				},
				target: 4,
			},
			threaten: 2,
		},
	},

	/** 枭姬 */
	sja_xiaoji: {
		audio: "xiaoji",
		trigger: {
			player: "loseAfter",
			global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
		},
		frequent: true,
		getIndex(event, player) {
			const evt = event.getl(player);
			if (evt?.player === player && evt.es?.length) {
				// 制衡：仅前两张装备区的牌能触发枭姬
				if (event.getParent("sja_zhiheng")) {
					return Math.min(2, evt.es.length);
				}
				return evt.es.length;
			}
			return false;
		},
		async content(event, trigger, player) {
			await player.draw(2);
		},
		ai: {
			noe: true,
			reverseEquip: true,
			effect: {
				target(card, player, target, current) {
					if (get.type(card) === "equip" && !get.cardtag(card, "gifts")) {
						return [1, 3];
					}
				},
			},
		},
	},

	/** 咆哮：杀无限次；本回合第二张杀摸一张 */
	sja_paoxiao: {
		audio: "paoxiao",
		forced: true,
		locked: true,
		mod: {
			cardUsable(card, player, num) {
				if (card.name === "sha") {
					return Infinity;
				}
			},
		},
		trigger: { player: "useCard" },
		filter(event, player) {
			return event.card?.name === "sha" && player.countUsed("sha", true) === 2 && event.getParent()?.type === "phase";
		},
		async content(event, trigger, player) {
			await player.draw();
		},
	},

	/** 奸雄：受伤后获得伤害牌并摸一张 */
	sja_jianxiong: {
		audio: "jianxiong",
		preHidden: true,
		trigger: { player: "damageEnd" },
		filter(event, player) {
			return event.num > 0;
		},
		async content(event, trigger, player) {
			if (get.itemtype(trigger.cards) === "cards" && get.position(trigger.cards[0], true) === "o") {
				await player.gain({
					cards: trigger.cards,
					animate: "gain2",
				});
			}
			await player.draw();
		},
		ai: {
			maixie: true,
			maixie_hp: true,
			effect: {
				target(card, player, target) {
					if (player.hasSkillTag("jueqing", false, target)) {
						return [1, -1];
					}
					if (get.tag(card, "damage")) {
						return [1, 0.55];
					}
				},
			},
		},
	},

	/** 护驾：令其他魏势力角色替你出闪（非主公技） */
	sja_hujia: {
		audio: "hujia",
		trigger: { player: ["chooseToRespondBefore", "chooseToUseBefore"] },
		filter(event, player) {
			if (event.responded || player.storage.sja_hujiaing) {
				return false;
			}
			if (!event.filterCard({ name: "shan", isCard: true }, player, event)) {
				return false;
			}
			return game.hasPlayer(current => current !== player && current.group === "wei");
		},
		check(event, player) {
			if (get.damageEffect(player, event.player, player) >= 0) {
				return false;
			}
			return true;
		},
		async content(event, trigger, player) {
			let current = player.next;
			while (current !== player) {
				if (current.group === "wei") {
					player.storage.sja_hujiaing = true;
					const next = current.chooseToRespond({
						prompt: `是否替${get.translation(player)}打出一张闪？`,
						filterCard: get.filter({ name: "shan" }),
						ai() {
							const ev = get.event();
							return get.attitude(ev.player, ev.source) - 2;
						},
					});
					next.set("skillwarn", `替${get.translation(player)}打出一张闪`);
					next.autochoose = lib.filter.autoRespondShan;
					next.set("source", player);
					const bool = !!(await next.forResult()).bool;
					player.storage.sja_hujiaing = false;
					if (bool) {
						trigger.result = { bool: true, card: { name: "shan", isCard: true } };
						trigger.responded = true;
						trigger.animate = false;
						return;
					}
				}
				current = current.next;
			}
		},
		ai: {
			respondShan: true,
			skillTagFilter(player) {
				if (player.storage.sja_hujiaing) {
					return false;
				}
				return game.hasPlayer(current => current !== player && current.group === "wei");
			},
		},
	},

	/* ---------- 第2批 ---------- */

	/**
	 * 奇袭：令目标猜花色；猜错可重选；最后展示手牌并按其错误次数弃其区域牌
	 */
	sja_qixi: {
		audio: "qixi",
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.countCards("h") > 0 && game.hasPlayer(current => current !== player);
		},
		filterTarget(card, player, target) {
			return target !== player;
		},
		async content(event, trigger, player) {
			const target = event.target;
			const suits = ["heart", "diamond", "club", "spade"];
			const remain = suits.slice();
			let wrong = 0;
			const countOf = suit => player.countCards("h", { suit });
			const maxCount = Math.max(...suits.map(countOf));

			while (remain.length) {
				const result = await target
					.chooseControl(remain)
					.set(
						"prompt",
						`奇袭：请选择一个花色（${get.translation(player)}手牌中数量最多的花色为正确）`
					)
					.set("ai", () => {
						const list = get.event().controls;
						return list.randomGet();
					})
					.forResult();
				const suit = result?.control;
				if (!suit || !remain.includes(suit)) {
					break;
				}
				remain.remove(suit);
				if (countOf(suit) < maxCount) {
					wrong++;
					if (!remain.length) {
						break;
					}
					const again = await player
						.chooseBool({
							prompt: `${get.translation(target)}猜错了，是否令其重新选择花色？`,
						})
						.set("choice", true)
						.forResult();
					if (!again?.bool) {
						break;
					}
					continue;
				}
				break;
			}

			await player.showCards(player.getCards("h"), `${get.translation(player)}发动了【奇袭】`);
			const num = Math.min(wrong, target.countDiscardableCards(player, "hej"));
			if (num > 0) {
				await player.discardPlayerCard(target, "hej", num, true);
			}
		},
		ai: {
			order: 7,
			result: {
				target: -1.5,
			},
		},
	},

	/** 奋威：限定技，多目标锦囊对任意目标无效 */
	sja_fenwei: {
		audio: "fenwei",
		limited: true,
		skillAnimation: true,
		animationColor: "wood",
		trigger: { global: "useCardToPlayered" },
		filter(event, player) {
			if (event.getParent().triggeredTargets3.length > 1) {
				return false;
			}
			if (get.type(event.card) !== "trick") {
				return false;
			}
			if (get.info(event.card).multitarget) {
				return false;
			}
			return event.targets.length >= 2;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt(event.skill), `令${get.translation(trigger.card)}对任意名角色无效`, [1, trigger.targets.length], (card, player, target) => {
					return get.event().targets.includes(target);
				})
				.set("ai", target => {
					const p = get.player();
					const trig = get.event().getTrigger();
					return -get.effect(target, trig.card, trig.player, p);
				})
				.set("targets", trigger.targets)
				.forResult();
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			trigger.getParent().excluded.addArray(event.targets);
			await game.delayx();
		},
	},

	/** 谦逊 */
	sja_qianxun: {
		audio: "qianxun",
		locked: true,
		mod: {
			targetEnabled(card, player, target) {
				if (card.name === "shunshou" || card.name === "lebu") {
					return false;
				}
			},
		},
	},

	/** 连营：失去全部手牌后，令至多X人各摸一张（仁德不触发） */
	sja_lianying: {
		audio: "lianying",
		trigger: {
			player: "loseAfter",
			global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
		},
		filter(event, player) {
			if (player.hasCards("h")) {
				return false;
			}
			if (event.getParent?.("rende") || event.getParent?.("sja_rende")) {
				return false;
			}
			const evt = event.getl(player);
			return evt?.player === player && evt.hs?.length > 0;
		},
		async cost(event, trigger, player) {
			const num = trigger.getl(player).hs.length;
			event.result = await player
				.chooseTarget(get.prompt(event.skill), `令至多${num}名角色各摸一张牌`, [1, num])
				.set("ai", target => get.attitude(get.player(), target))
				.forResult();
		},
		async content(event, trigger, player) {
			for (const target of event.targets) {
				await target.draw();
			}
		},
		ai: {
			threaten: 0.8,
			noh: true,
			skillTagFilter(player, tag) {
				if (tag === "noh" && player.countCards("h") !== 1) {
					return false;
				}
			},
		},
	},

	/** 龙胆 */
	sja_longdan: {
		audio: "longdan_sha",
		group: ["sja_longdan_sha", "sja_longdan_shan"],
		subSkill: {
			sha: {
				audio: "longdan_sha",
				enable: ["chooseToUse", "chooseToRespond"],
				filterCard: { name: "shan" },
				viewAs: { name: "sha" },
				viewAsFilter(player) {
					return player.hasCards("hs", "shan");
				},
				position: "hs",
				prompt: "将一张【闪】当【杀】使用或打出",
				check() {
					return 1;
				},
				ai: {
					respondSha: true,
					skillTagFilter(player) {
						if (!player.hasCards("hs", "shan")) {
							return false;
						}
					},
					order: 3,
				},
			},
			shan: {
				audio: "longdan_sha",
				enable: ["chooseToUse", "chooseToRespond"],
				filterCard: { name: "sha" },
				viewAs: { name: "shan" },
				viewAsFilter(player) {
					return player.hasCards("hs", "sha");
				},
				position: "hs",
				prompt: "将一张【杀】当【闪】使用或打出",
				check() {
					return 1;
				},
				ai: {
					respondShan: true,
					skillTagFilter(player) {
						if (!player.hasCards("hs", "sha")) {
							return false;
						}
					},
					order: 4,
				},
			},
		},
	},

	/** 涯角：回合外使用/打出手牌后亮牌堆顶 */
	sja_yajiao: {
		audio: "reyajiao",
		trigger: { player: ["respond", "useCard"] },
		frequent: true,
		filter(event, player) {
			return player !== _status.currentPhase && get.itemtype(event.cards) === "cards";
		},
		async content(event, trigger, player) {
			const card = get.cards()[0];
			if (!card) {
				return;
			}
			await game.cardsGotoOrdering(card);
			await player.showCards(card, "涯角");
			const same = get.type2(card) === get.type2(trigger.card);
			if (same) {
				const choice = await player
					.chooseControl("交给角色", "置于牌堆顶", "cancel2")
					.set("prompt", `涯角：类别相同，如何处理${get.translation(card)}？`)
					.set("ai", () => "交给角色")
					.forResult();
				if (choice?.control === "交给角色") {
					const result = await player
						.chooseTarget(`选择获得${get.translation(card)}的角色`, true)
						.set("ai", target => get.attitude(get.player(), target))
						.forResult();
					if (result?.targets?.[0]) {
						await result.targets[0].gain(card, "gain2");
					}
				} else if (choice?.control === "置于牌堆顶") {
					ui.cardPile.insertBefore(card, ui.cardPile.firstChild);
					game.updateRoundNumber?.();
				} else {
					ui.cardPile.insertBefore(card, ui.cardPile.firstChild);
					game.updateRoundNumber?.();
				}
			} else {
				const choice = await player
					.chooseControl("置于牌堆顶", "弃置")
					.set("prompt", `涯角：类别不同，如何处理${get.translation(card)}？`)
					.set("ai", () => "弃置")
					.forResult();
				if (choice?.control === "弃置") {
					await game.cardsDiscard(card);
				} else {
					ui.cardPile.insertBefore(card, ui.cardPile.firstChild);
					game.updateRoundNumber?.();
				}
			}
		},
	},

	/** 天妒 */
	sja_tiandu: {
		audio: "tiandu",
		trigger: { player: "judgeEnd" },
		preHidden: true,
		frequent(event) {
			return event.result.card?.name !== "du";
		},
		filter(event) {
			return get.position(event.result.card, true) === "o";
		},
		async content(event, trigger, player) {
			await player.gain({
				cards: [trigger.result.card],
				animate: "gain2",
			});
		},
	},

	/** 遗计：受伤后观看牌堆顶两张并分配 */
	sja_yiji: {
		audio: "yiji",
		trigger: { player: "damageEnd" },
		frequent: true,
		filter(event) {
			return event.num > 0;
		},
		getIndex(event) {
			return event.num;
		},
		async content(event, trigger, player) {
			const cards = get.cards(2);
			await game.cardsGotoOrdering(cards);
			if (!cards.length) {
				return;
			}
			const remain = cards.slice();
			while (remain.length) {
				const pick =
					remain.length === 1
						? { bool: true, links: remain.slice() }
						: await player
								.chooseCardButton({
									prompt: "遗计：请选择要分配的牌",
									cards: remain,
									select: [1, remain.length],
									forced: true,
								})
								.forResult();
				if (!pick?.links?.length) {
					break;
				}
				remain.removeArray(pick.links);
				const result = await player
					.chooseTarget(`选择一名角色获得${get.translation(pick.links)}`, true)
					.set("ai", target => get.attitude(get.player(), target))
					.forResult();
				if (result?.targets?.[0]) {
					await result.targets[0].gain(pick.links, "gain2");
				}
			}
		},
	},

	/** 刚烈：受伤后判定，红造成伤害，黑弃其一张牌 */
	sja_ganglie: {
		audio: "reganglie",
		trigger: { player: "damageEnd" },
		getIndex(event) {
			return event.num;
		},
		filter(event) {
			return event.num > 0;
		},
		check(event, player) {
			if (!event.source?.isIn()) {
				return Math.random() < 0.5;
			}
			return get.attitude(player, event.source) <= 0;
		},
		logTarget: "source",
		async content(event, trigger, player) {
			const source = trigger.source;
			const result = await player
				.judge(card => (get.color(card) === "red" ? 1 : 0))
				.forResult();
			if (!source?.isIn()) {
				return;
			}
			if (result?.color === "red") {
				await source.damage();
			} else if (result?.color === "black" && source.countDiscardableCards(player, "he")) {
				await player.discardPlayerCard(source, "he", true);
			}
		},
		ai: {
			maixie_defend: true,
			expose: 0.4,
		},
	},

	/** 清俭：摸牌阶段外获得牌后交给其他角色，当前回合角色手牌上限+类别数 */
	sja_qingjian: {
		audio: "qingjian",
		trigger: { player: "gainAfter" },
		usable: 1,
		filter(event, player) {
			const evt = event.getParent("phaseDraw");
			if (evt?.player === player) {
				return false;
			}
			return event.getg(player).length > 0;
		},
		async cost(event, trigger, player) {
			const cards = trigger.getg(player);
			event.result = await player
				.chooseCardTarget({
					prompt: get.prompt2(event.skill),
					filterCard(card) {
						return get.event().cards.includes(card);
					},
					selectCard: [1, cards.length],
					filterTarget(card, player, target) {
						return target !== player;
					},
					ai1(card) {
						if (card.name === "du") {
							return 20;
						}
						return 6 - get.value(card);
					},
					ai2(target) {
						return get.attitude(get.player(), target);
					},
				})
				.set("cards", cards)
				.forResult();
			if (event.result?.bool) {
				event.result.cards = event.result.cards || event.result.links;
			}
		},
		async content(event, trigger, player) {
			const { targets, cards } = event;
			const target = targets[0];
			await player.showCards(cards, "清俭");
			await target.gain(cards, player, "give");
			const types = [];
			for (const card of cards) {
				types.add(get.type2(card));
			}
			const current = _status.currentPhase;
			if (current?.isIn() && types.length) {
				current.addTempSkill("sja_qingjian_hand");
				current.addMark("sja_qingjian_hand", types.length, false);
			}
		},
		subSkill: {
			hand: {
				charlotte: true,
				onremove: true,
				marktext: "俭",
				intro: {
					content: "本回合手牌上限+#",
				},
				mod: {
					maxHandcard(player, num) {
						return num + (player.countMark("sja_qingjian_hand") || 0);
					},
				},
			},
		},
	},

	/* ---------- 第3批 ---------- */

	/** 仁德：交任意手牌；本阶段给出第二张时回复 */
	sja_rende: {
		audio: "rende",
		enable: "phaseUse",
		filterCard: true,
		selectCard: [1, Infinity],
		allowChooseAll: true,
		discard: false,
		lose: false,
		delay: 0,
		filterTarget(card, player, target) {
			return player !== target;
		},
		check(card) {
			if (ui.selected.cards.length > 1) {
				return 0;
			}
			return 8 - get.value(card);
		},
		async content(event, trigger, player) {
			const given = player.countMark("sja_rende_count") || 0;
			await player.give(event.cards, event.target);
			player.addTempSkill("sja_rende_count", "phaseUseAfter");
			player.addMark("sja_rende_count", event.cards.length, false);
			if (given < 2 && given + event.cards.length >= 2) {
				await player.recover();
			}
		},
		ai: {
			order: 8,
			result: {
				target: 1,
			},
		},
		subSkill: {
			count: {
				charlotte: true,
				onremove: true,
			},
		},
	},

	/** 武圣 */
	sja_wusheng: {
		audio: "wusheng",
		enable: ["chooseToRespond", "chooseToUse"],
		filterCard(card) {
			return get.color(card) === "red";
		},
		position: "hes",
		viewAs: { name: "sha" },
		viewAsFilter(player) {
			return player.hasCards("hes", { color: "red" });
		},
		prompt: "将一张红色牌当【杀】使用或打出",
		check(card) {
			return 5 - get.value(card);
		},
		ai: {
			respondSha: true,
			skillTagFilter(player) {
				if (!player.hasCards("hes", { color: "red" })) {
					return false;
				}
			},
		},
	},

	/** 单骑：觉醒技 */
	sja_danji: {
		audio: "danji",
		skillAnimation: true,
		animationColor: "water",
		trigger: { player: "phaseZhunbeiBegin" },
		forced: true,
		juexingji: true,
		derivation: ["sja_mashu", "sja_nuzhan"],
		filter(event, player) {
			return player.countCards("h") > player.hp;
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			await player.loseMaxHp();
			await player.addSkills(["sja_mashu", "sja_nuzhan"]);
		},
	},

	/** 马术 */
	sja_mashu: {
		audio: "mashu",
		locked: true,
		mod: {
			globalFrom(from, to, distance) {
				return distance - 1;
			},
		},
	},

	/** 怒斩 */
	sja_nuzhan: {
		audio: "nuzhan",
		forced: true,
		locked: true,
		group: ["sja_nuzhan_trick", "sja_nuzhan_equip"],
		subSkill: {
			trick: {
				trigger: { player: "useCard1" },
				forced: true,
				popup: false,
				filter(event) {
					return (
						event.card?.name === "sha" &&
						event.addCount !== false &&
						event.cards?.length === 1 &&
						get.type(event.cards[0], "trick") === "trick"
					);
				},
				async content(event, trigger, player) {
					trigger.addCount = false;
					const stat = player.stat[player.stat.length - 1]?.card;
					if (stat?.sha > 0) {
						stat.sha--;
					}
				},
			},
			equip: {
				audio: "nuzhan",
				trigger: { player: "useCard1" },
				forced: true,
				popup: false,
				filter(event) {
					return event.card?.name === "sha" && event.cards?.length === 1 && get.type(event.cards[0]) === "equip";
				},
				async content(event, trigger) {
					trigger.baseDamage++;
				},
			},
		},
	},

	/** 英姿 */
	sja_yingzi: {
		audio: "reyingzi",
		forced: true,
		locked: true,
		trigger: { player: "phaseDrawBegin2" },
		filter(event) {
			return !event.numFixed;
		},
		async content(event, trigger) {
			trigger.num++;
		},
		mod: {
			maxHandcardBase(player) {
				return player.maxHp;
			},
		},
		ai: { threaten: 1.5 },
	},

	/**
	 * 反间：盖置手牌，目标选花色；对则拿走；错则你选展示弃同花色或造成伤害
	 */
	sja_fanjian: {
		audio: "fanjian",
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.countCards("h") > 0;
		},
		filterCard: true,
		filterTarget(card, player, target) {
			return player !== target;
		},
		discard: false,
		lose: false,
		delay: false,
		check(card) {
			return 7 - get.value(card);
		},
		async content(event, trigger, player) {
			const card = event.cards[0];
			const target = event.target;
			const guess = await target
				.chooseControl("heart", "diamond", "club", "spade")
				.set("prompt", `反间：猜测${get.translation(player)}盖置牌的花色`)
				.set("ai", () => ["heart", "diamond", "club", "spade"].randomGet())
				.forResult();
			const suit = guess?.control;
			await player.showCards(card, "反间");
			if (suit && get.suit(card) === suit) {
				await target.gain(card, player, "give");
				return;
			}
			const choice = await player
				.chooseControl("展示弃牌", "造成伤害")
				.set("prompt", `反间猜错：选择一项对${get.translation(target)}执行`)
				.set("ai", () => {
					const p = get.player();
					const t = get.event().target;
					if (get.damageEffect(t, p, p) > 0) {
						return "造成伤害";
					}
					return "展示弃牌";
				})
				.set("target", target)
				.forResult();
			if (choice?.control === "造成伤害") {
				await target.damage();
			} else {
				await target.showHandcards();
				const toDiscard = target.getCards("he", c => get.suit(c) === get.suit(card) && lib.filter.cardDiscardable(c, target));
				if (toDiscard.length) {
					await target.discard(toDiscard);
				}
			}
		},
		ai: {
			order: 8,
			result: { target: -1.5 },
		},
	},

	/** 无双 */
	sja_wushuang: {
		audio: "wushuang",
		forced: true,
		locked: true,
		group: ["sja_wushuang_sha", "sja_wushuang_juedou", "sja_wushuang_extra"],
		subSkill: {
			sha: {
				audio: "wushuang",
				trigger: { player: "useCardToPlayered" },
				forced: true,
				filter(event) {
					return event.card.name === "sha" && !event.getParent()?.directHit?.includes(event.target);
				},
				logTarget: "target",
				async content(event, trigger) {
					const id = trigger.target.playerid;
					const map = trigger.getParent()?.customArgs;
					if (id == null || !map) {
						return;
					}
					map[id] ??= {};
					map[id].shanRequired = typeof map[id].shanRequired === "number" ? map[id].shanRequired + 1 : 2;
				},
			},
			juedou: {
				audio: "wushuang",
				trigger: { player: "useCardToPlayered", target: "useCardToTargeted" },
				forced: true,
				filter(event) {
					return event.card.name === "juedou";
				},
				logTarget(trigger, player) {
					return player === trigger.player ? trigger.target : trigger.player;
				},
				async content(event, trigger, player) {
					const id = (player === trigger.player ? trigger.target : trigger.player).playerid;
					const idt = trigger.target.playerid;
					const map = trigger.getParent()?.customArgs;
					if (id == null || idt == null || !map) {
						return;
					}
					map[idt] ??= {};
					map[idt].shaReq ??= {};
					map[idt].shaReq[id] = (map[idt].shaReq[id] || 1) + 1;
				},
			},
			extra: {
				mod: {
					selectTarget(card, player, range) {
						if (card.name !== "juedou" || get.itemtype(card) !== "card") {
							return;
						}
						if (range[1] === -1) {
							return;
						}
						range[1] += 2;
					},
				},
			},
		},
	},

	/** 轻狡：结束阶段，若本回合对其他群势力造成过伤害则摸一张 */
	sja_qingjiao: {
		audio: "stdqingjiao",
		forced: true,
		locked: true,
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			return player.hasHistory("sourceDamage", evt => evt.player !== player && evt.player?.group === "qun");
		},
		async content(event, trigger, player) {
			await player.draw();
		},
	},

	/** 反馈 */
	sja_fankui: {
		audio: "fankui",
		trigger: { player: "damageEnd" },
		logTarget: "source",
		getIndex(event) {
			return event.num;
		},
		filter(event, player) {
			return event.num > 0 && event.source?.hasGainableCards(player, event.source !== player ? "he" : "e");
		},
		async content(event, trigger, player) {
			await player.gainPlayerCard({
				target: trigger.source,
				position: trigger.source !== player ? "he" : "e",
				forced: true,
			});
		},
		ai: { maixie_defend: true },
	},

	/** 鬼才 */
	sja_guicai: {
		audio: "guicai",
		trigger: { global: "judge" },
		popup: false,
		filter(event, player) {
			return player.countCards("hes") > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseCard({
					prompt: `${get.translation(trigger.player)}的${trigger.judgestr || ""}判定为${get.translation(trigger.player.judging[0])}，${get.prompt(event.skill)}`,
					filterCard(card) {
						const p = get.player();
						const mod2 = game.checkMod(card, p, "unchanged", "cardEnabled2", p);
						if (mod2 !== "unchanged") {
							return !!mod2;
						}
						const mod = game.checkMod(card, p, "unchanged", "cardRespondable", p);
						if (mod !== "unchanged") {
							return !!mod;
						}
						return true;
					},
					position: "hes",
					ai(card) {
						const trigger = get.event().getTrigger();
						const p = get.player();
						const judging = trigger.player.judging[0];
						const result = trigger.judge(card) - trigger.judge(judging);
						const attitude = get.attitude(p, trigger.player);
						if (attitude === 0 || result === 0) {
							return 0;
						}
						return (attitude > 0 ? result : -result) - get.value(card) / 4;
					},
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const next = player.respond({
				cards: event.cards,
				skill: event.name,
				highlight: true,
				noOrdering: true,
			});
			await next;
			const { cards } = next;
			if (cards?.length) {
				if (trigger.player.judging[0].clone) {
					trigger.player.judging[0].clone.classList.remove("thrownhighlight");
				}
				await game.cardsDiscard(trigger.player.judging[0]);
				trigger.player.judging[0] = cards[0];
				trigger.orderingCards.addArray(cards);
				game.log(trigger.player, "的判定牌改为", cards);
				await game.delay(2);
			}
		},
		ai: {
			rejudge: true,
			tag: { rejudge: 1 },
		},
	},

	/** 诈病：弃一张手牌，令其他角色对你造成伤害，判定为♥则回复 */
	sja_zhabing: {
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.countCards("h") > 0 && game.hasPlayer(current => current !== player);
		},
		filterCard: true,
		position: "h",
		filterTarget(card, player, target) {
			return target !== player;
		},
		check(card) {
			return 6 - get.value(card);
		},
		async content(event, trigger, player) {
			const target = event.target;
			await player.damage(target);
			const result = await player
				.judge(card => (get.suit(card) === "heart" ? 1.5 : -1.5))
				.forResult();
			if (result?.suit === "heart") {
				await player.recover();
			}
		},
		ai: {
			order: 1,
			result: {
				player(player, target) {
					if (player.hp <= 1) {
						return -2;
					}
					return 0;
				},
				target: 0,
			},
		},
	},

	/* ---------- 第4批 ---------- */

	/** 落英：其他角色弃置/判定的♣入弃牌堆时可获得 */
	sja_luoying: {
		audio: "luoying",
		group: ["sja_luoying_discard", "sja_luoying_judge"],
		subfrequent: ["judge"],
		subSkill: {
			discard: {
				audio: "luoying",
				trigger: { global: "loseAfter" },
				filter(event, player) {
					if (event.type !== "discard" || event.getlx === false) {
						return false;
					}
					const cards = event.cards.slice(0);
					const evt = event.getl(player);
					if (evt?.cards) {
						cards.removeArray(evt.cards);
					}
					return cards.some(
						card => card.original !== "j" && get.suit(card, event.player) === "club" && get.position(card, true) === "d"
					);
				},
				async cost(event, trigger, player) {
					if (trigger.delay === false) {
						await game.delay();
					}
					const cards2 = trigger.cards.slice(0);
					const evt = trigger.getl(player);
					if (evt?.cards) {
						cards2.removeArray(evt.cards);
					}
					const cards = cards2.filter(
						card => card.original !== "j" && get.suit(card, trigger.player) === "club" && get.position(card, true) === "d"
					);
					if (!cards.length) {
						return;
					}
					event.result = await player
						.chooseButton({
							createDialog: ["落英：选择要获得的牌", cards],
							selectButton: [1, cards.length],
							ai(button) {
								return get.value(button.link, _status.event.player, "raw");
							},
						})
						.forResult();
					event.result.cards = event.result.links;
				},
				async content(event, trigger, player) {
					await player.gain({
						cards: event.cards,
						animate: "gain2",
						log: true,
					});
				},
			},
			judge: {
				audio: "luoying",
				trigger: { global: "cardsDiscardAfter" },
				filter(event, player) {
					const evt = event.getParent()?.relatedEvent;
					if (!evt || evt.name !== "judge" || evt.player === player) {
						return false;
					}
					if (get.position(event.cards[0], true) !== "d") {
						return false;
					}
					return get.suit(event.cards[0]) === "club";
				},
				async cost(event, trigger, player) {
					const result = await player
						.chooseButton({
							createDialog: ["落英：选择要获得的牌", trigger.cards],
							selectButton: [1, trigger.cards.length],
							ai(button) {
								return get.value(button.link, _status.event.player, "raw");
							},
						})
						.forResult();
					event.result = {
						bool: result.bool,
						cards: result.links,
					};
				},
				async content(event, trigger, player) {
					await player.gain({
						cards: event.cards,
						animate: "gain2",
						log: true,
					});
				},
			},
		},
	},

	/** 酒诗：翻面视为用酒；受伤后若背面向上可翻回 */
	sja_jiushi: {
		audio: "jiushi1",
		group: ["sja_jiushi_use", "sja_jiushi_turn"],
		subSkill: {
			use: {
				audio: "jiushi1",
				enable: "chooseToUse",
				hiddenCard(player, name) {
					return name === "jiu" && !player.isTurnedOver();
				},
				filter(event, player) {
					if (player.isTurnedOver()) {
						return false;
					}
					return event.filterCard({ name: "jiu", isCard: true }, player, event);
				},
				async content(event, trigger, player) {
					if (_status.event.getParent(2).type === "dying") {
						event.dying = player;
						event.type = "dying";
					}
					await player.turnOver();
					await player.useCard({ name: "jiu", isCard: true }, player);
				},
				ai: {
					save: true,
					skillTagFilter(player) {
						return !player.isTurnedOver() && _status.event?.dying === player;
					},
					order: 5,
					result: {
						player(player) {
							if (_status.event.parent?.name === "phaseUse") {
								if (player.countCards("h", "jiu") > 0) {
									return 0;
								}
								if (!player.countCards("h", "sha")) {
									return 0;
								}
								return 1;
							}
							if (player === _status.event.dying || player.isTurnedOver()) {
								return 3;
							}
							return 0;
						},
					},
				},
			},
			turn: {
				audio: "jiushi1",
				trigger: { player: "damageEnd" },
				filter(event) {
					return !!event.checkJiushi;
				},
				check(event, player) {
					return player.isTurnedOver();
				},
				prompt: "是否发动【酒诗】，将武将牌翻面？",
				async content(event, trigger, player) {
					await player.turnOver();
				},
			},
		},
	},

	/** 天义：拼点；赢则杀增强，没赢则本回合不能出杀 */
	sja_tianyi: {
		audio: "tianyi",
		enable: "phaseUse",
		usable: 1,
		filterTarget(card, player, target) {
			return player.canCompare(target);
		},
		filter(event, player) {
			return player.countCards("h") > 0;
		},
		async content(event, trigger, player) {
			const { bool } = await player.chooseToCompare(event.target).forResult();
			if (bool) {
				player.addTempSkill("sja_tianyi_win");
			} else {
				player.addTempSkill("sja_tianyi_lose");
			}
		},
		ai: {
			order(name, player) {
				if (player.countCards("h", "sha") === 0) {
					return 1;
				}
				const cards = player.getCards("h");
				for (const card of cards) {
					if (card.name !== "sha" && get.number(card) > 11 && get.value(card) < 7) {
						return 9;
					}
				}
				return get.order({ name: "sha" }) - 1;
			},
			result: {
				player(player) {
					if (player.countCards("h", "sha") > 0) {
						return 0.6;
					}
					const num = player.countCards("h");
					if (num > player.hp) {
						return 0;
					}
					if (num === 1) {
						return -2;
					}
					return -0.7;
				},
				target(player, target) {
					const num = target.countCards("h");
					if (num === 1) {
						return -1;
					}
					return -0.5;
				},
			},
			threaten: 1.3,
		},
		subSkill: {
			win: {
				charlotte: true,
				mod: {
					targetInRange(card) {
						if (card.name === "sha") {
							return true;
						}
					},
					selectTarget(card, player, range) {
						if (card.name === "sha" && range[1] !== -1) {
							range[1]++;
						}
					},
					cardUsable(card, player, num) {
						if (card.name === "sha") {
							return num + 1;
						}
					},
				},
			},
			lose: {
				charlotte: true,
				mod: {
					cardEnabled(card) {
						if (card.name === "sha") {
							return false;
						}
					},
				},
			},
		},
	},

	/** 酣战：拼点前指定对方拼点牌；拼点后可获最大点数【杀】 */
	sja_hanzhan: {
		audio: "hanzhan",
		trigger: { global: "chooseToCompareBegin" },
		filter(event, player) {
			if (player === event.player) {
				return true;
			}
			if (event.targets) {
				return event.targets.includes(player);
			}
			return player === event.target;
		},
		logTarget(event, player) {
			if (player !== event.player) {
				return event.player;
			}
			return event.targets || event.target;
		},
		async cost(event, trigger, player) {
			const targets =
				player === trigger.player
					? trigger.targets
						? trigger.targets.slice(0)
						: [trigger.target]
					: [trigger.player];
			const target = targets.find(t => t?.countCards("h"));
			if (!target) {
				return;
			}
			const result = await player
				.chooseCardButton(target.getCards("h"), get.prompt(event.skill, target))
				.set("prompt2", "令其用你选择的手牌拼点")
				.set("ai", button => {
					const p = get.player();
					const t = get.event().target;
					const num = get.number(button.link);
					if (get.attitude(p, t) > 0) {
						return num;
					}
					return 14 - num;
				})
				.set("target", target)
				.forResult();
			if (result?.bool && result.links?.length) {
				event.result = {
					bool: true,
					targets: [target],
					cards: result.links,
				};
			}
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const card = event.cards[0];
			if (!trigger.fixedResult) {
				trigger.fixedResult = {};
			}
			trigger.fixedResult[target.playerid] = card;
			game.log(player, "令", target, "用", card, "拼点");
		},
		group: "sja_hanzhan_gain",
		subfrequent: ["gain"],
		subSkill: {
			gain: {
				audio: "hanzhan",
				trigger: { global: "chooseToCompareAfter" },
				filter(event, player) {
					if (event.preserve) {
						return false;
					}
					if (player !== event.player && player !== event.target && (!event.targets || !event.targets.includes(player))) {
						return false;
					}
					for (const entry of event.lose_list || []) {
						const item = entry[1];
						const list = Array.isArray(item) ? item : [item];
						for (const card of list) {
							if (get.name(card, entry[0]) === "sha" && get.position(card, true) === "o") {
								return true;
							}
						}
					}
					return false;
				},
				frequent: true,
				prompt2(event) {
					const cards = [];
					let max = 0;
					for (const entry of event.lose_list || []) {
						const item = entry[1];
						const list = Array.isArray(item) ? item : [item];
						for (const card of list) {
							if (get.name(card, entry[0]) === "sha" && get.position(card, true) === "o") {
								const num = get.number(card, entry[0]);
								if (num > max) {
									cards.length = 0;
									max = num;
								}
								if (num === max) {
									cards.push(card);
								}
							}
						}
					}
					return `获得${get.translation(cards)}`;
				},
				async content(event, trigger, player) {
					const cards = [];
					let max = 0;
					for (const entry of trigger.lose_list || []) {
						const item = entry[1];
						const list = Array.isArray(item) ? item : [item];
						for (const card of list) {
							if (get.name(card, entry[0]) === "sha" && get.position(card, true) === "o") {
								const num = get.number(card, entry[0]);
								if (num > max) {
									cards.length = 0;
									max = num;
								}
								if (num === max) {
									cards.add(card);
								}
							}
						}
					}
					if (cards.length) {
						await player.gain(cards, "gain2");
					}
				},
			},
		},
	},

	/** 散谣：出牌阶段各限一次，弃牌对体力/手牌最大者造成伤害 */
	sja_sanyao: {
		audio: "sanyao",
		enable: "phaseUse",
		filter(event, player) {
			return player.countCards("he") > 0 && player.getStorage("sja_sanyao_used").length < 2;
		},
		chooseButton: {
			dialog() {
				const list = ["选择手牌数最多的一名角色", "选择体力值最大的一名角色"];
				const choiceList = ui.create.dialog("散谣：请选择一项", "forcebutton", "hidden");
				choiceList.add([
					list.map((item, i) => [i, item]),
					"textbutton",
				]);
				return choiceList;
			},
			filter(button, player) {
				return !player.getStorage("sja_sanyao_used").includes(button.link);
			},
			check(button) {
				const player = _status.event.player;
				const filters = [
					target => {
						const num = target.countCards("h");
						return !game.hasPlayer(current => current !== target && current.countCards("h") > num) && get.effect(target, "sanyao", player, player) > 0;
					},
					target => {
						return !game.hasPlayer(current => current !== target && current.hp > target.hp) && get.effect(target, "sanyao", player, player) > 0;
					},
				];
				return game.hasPlayer(filters[button.link]) ? 1 + button.link : 0;
			},
			backup(links) {
				return {
					audio: "sanyao",
					filterTarget: [
						(card, player, target) => {
							const num = target.countCards("h");
							return !game.hasPlayer(current => current !== target && current.countCards("h") > num);
						},
						(card, player, target) => !game.hasPlayer(current => current !== target && current.hp > target.hp),
					][links[0]],
					index: links[0],
					filterCard: true,
					check(card) {
						return 7 - get.value(card);
					},
					position: "he",
					async content(event, trigger, player) {
						player.addTempSkill("sja_sanyao_used", "phaseUseAfter");
						player.markAuto("sja_sanyao_used", lib.skill[event.name].index);
						await event.target.damage("nocard");
					},
					ai: {
						result: {
							target(player, target) {
								return get.damageEffect(target, player);
							},
						},
						order: 7,
					},
				};
			},
			prompt() {
				return "请选择【散谣】的目标";
			},
		},
		ai: {
			order: 7,
			result: { player: 1 },
		},
		subSkill: {
			used: {
				charlotte: true,
				onremove: true,
			},
		},
	},

	/** 制蛮：造成伤害时可防止并获得其区域内一张牌 */
	sja_zhiman: {
		audio: "zhiman",
		trigger: { source: "damageBegin2" },
		filter(event, player) {
			return player !== event.player;
		},
		logTarget: "player",
		check(event, player) {
			if (get.damageEffect(event.player, player, player) < 0) {
				return true;
			}
			const att = get.attitude(player, event.player);
			if (att > 0 && event.player.countCards("j")) {
				return true;
			}
			if (event.num > 1 && att < 0) {
				return false;
			}
			return event.player.countGainableCards(player, "ej") > 0 && att < 0;
		},
		async content(event, trigger, player) {
			if (trigger.player.countGainableCards(player, "ej")) {
				await player.gainPlayerCard(trigger.player, "ej", true);
			}
			trigger.cancel();
		},
	},

	/** 明策：交装备/杀，目标选摸牌或出杀 */
	sja_mingce: {
		audio: "mingce",
		enable: "phaseUse",
		usable: 1,
		position: "he",
		filterCard(card) {
			return get.name(card) === "sha" || get.type(card) === "equip";
		},
		filter(event, player) {
			return player.countCards("h", "sha") > 0 || player.countCards("he", { type: "equip" }) > 0;
		},
		check(card) {
			return 8 - get.value(card);
		},
		selectTarget: 2,
		multitarget: true,
		discard: false,
		lose: false,
		targetprompt: ["得到牌", "出杀目标"],
		filterTarget(card, player, target) {
			if (ui.selected.targets.length === 0) {
				return player !== target;
			}
			return ui.selected.targets[0].inRange(target);
		},
		delay: false,
		async content(event, trigger, player) {
			const { cards, targets } = event;
			await player.give(cards, targets[0], true);
			let result;
			if (!lib.filter.filterTarget({ name: "sha", isCard: true }, targets[0], targets[1])) {
				result = { control: "draw_card" };
			} else {
				result = await targets[0]
					.chooseControl({
						prompt: `对${get.translation(targets[1])}使用一张杀，或摸一张牌`,
						controls: ["draw_card", "出杀"],
						ai() {
							const { player: p, target } = get.event();
							if (get.effect(target, { name: "sha" }, p, p) > 0) {
								return 1;
							}
							return 0;
						},
					})
					.set("target", targets[1])
					.forResult();
			}
			if (result.control === "draw_card") {
				await targets[0].draw();
			} else {
				await targets[0].useCard({
					card: get.autoViewAs({ name: "sha", isCard: true }),
					targets: [targets[1]],
				});
			}
		},
		ai: {
			result: {
				player(player) {
					return game.hasPlayer(current => current !== player && get.attitude(player, current) > 1) ? 1 : 0;
				},
				target(player, target) {
					if (ui.selected.targets.length) {
						return -0.1;
					}
					return 1;
				},
			},
			order: 8.5,
			expose: 0.2,
		},
	},

	/** 智迟：回合外受伤后本回合杀/普通锦囊无效 */
	sja_zhichi: {
		audio: "zhichi",
		trigger: { player: "damageEnd" },
		forced: true,
		filter(event, player) {
			return _status.currentPhase !== player;
		},
		async content(event, trigger, player) {
			player.addTempSkill("sja_zhichi_block", ["phaseAfter", "phaseBefore"]);
		},
		subSkill: {
			block: {
				audio: "zhichi",
				trigger: { target: "useCardToBefore" },
				forced: true,
				charlotte: true,
				priority: 15,
				filter(event) {
					return get.type(event.card) === "trick" || event.card.name === "sha";
				},
				async content(event, trigger, player) {
					game.log(player, "发动了智迟，", trigger.card, "对", trigger.target, "失效");
					trigger.cancel();
				},
				mark: true,
				intro: {
					content: "杀或普通锦囊牌对你无效",
				},
				ai: {
					effect: {
						target(card) {
							if (get.type(card) === "trick" || card.name === "sha") {
								return "zeroplayertarget";
							}
						},
					},
				},
			},
		},
	},

	/** 奇策：全部手牌当任意普通锦囊 */
	sja_qice: {
		audio: "qice",
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			const hs = player.getCards("h");
			if (!hs.length) {
				return false;
			}
			if (
				hs.some(card => {
					const mod2 = game.checkMod(card, player, "unchanged", "cardEnabled2", player);
					return mod2 === false;
				})
			) {
				return false;
			}
			return lib.inpile.some(name => {
				if (get.type(name) !== "trick") {
					return false;
				}
				const card = get.autoViewAs({ name }, hs);
				return event.filterCard(card, player, event);
			});
		},
		chooseButton: {
			dialog() {
				const list = [];
				for (const name of lib.inpile) {
					if (get.type(name) === "trick") {
						list.push(["锦囊", "", name]);
					}
				}
				return ui.create.dialog(get.translation("sja_qice"), [list, "vcard"]);
			},
			filter(button, player) {
				const event = _status.event.getParent();
				const card = get.autoViewAs({ name: button.link[2] }, player.getCards("h"));
				return event.filterCard(card, player, event);
			},
			check(button) {
				const player = _status.event.player;
				if (button.link[2] === "wuzhong") {
					return 1;
				}
				if (button.link[2] === "juedou") {
					return game.hasPlayer(current => current.hp === 1 && get.damageEffect(current, player, player) > 0) ? 2 : -1;
				}
				return 0;
			},
			backup(links) {
				return {
					audio: "qice",
					filterCard: true,
					selectCard: -1,
					position: "h",
					popname: true,
					viewAs: { name: links[0][2] },
				};
			},
			prompt(links) {
				return `将全部手牌当作${get.translation(links[0][2])}使用`;
			},
		},
		ai: {
			order: 1,
			result: {
				player(player) {
					const cards = player.getCards("h");
					if (cards.length >= 3 && player.hp >= 3) {
						return 0;
					}
					let num = 0;
					for (const card of cards) {
						num += Math.max(0, get.value(card, player, "raw"));
					}
					num /= cards.length || 1;
					num *= Math.min(cards.length, player.hp);
					return 12 - num;
				},
			},
			threaten: 1.6,
		},
	},

	/** 智愚：受伤摸牌展示；同色则来源弃手牌 */
	sja_zhiyu: {
		audio: "zhiyu",
		trigger: { player: "damageEnd" },
		frequent: true,
		preHidden: true,
		async content(event, trigger, player) {
			await player.draw();
			if (!player.hasCard(() => true, "h")) {
				return;
			}
			await player.showHandcards();
			if (!trigger.source) {
				return;
			}
			const cards = player.getCards("h");
			const color = get.color(cards[0], player);
			if (cards.some(card => get.color(card, player) !== color)) {
				return;
			}
			await trigger.source.chooseToDiscard({ forced: true });
		},
		ai: {
			maixie_defend: true,
			threaten: 0.9,
		},
	},

	/* ---------- 第5批 ---------- */

	/** 驱虎：与体力更大者拼点 */
	sja_quhu: {
		audio: "quhu",
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			if (player.countCards("h") === 0) {
				return false;
			}
			return game.hasPlayer(current => current.hp > player.hp && player.canCompare(current));
		},
		filterTarget(card, player, target) {
			return target.hp > player.hp && player.canCompare(target);
		},
		async content(event, trigger, player) {
			const target = event.target;
			const { bool } = await player.chooseToCompare(target).forResult();
			if (!bool) {
				await player.damage(target);
				return;
			}
			if (!game.hasPlayer(current => current !== target && target.inRange(current))) {
				return;
			}
			const result = await player
				.chooseTarget((card, player, aim) => {
					const source = _status.event.source;
					return aim !== source && source.inRange(aim);
				}, true)
				.set("ai", aim => get.damageEffect(aim, _status.event.source, get.player()))
				.set("source", target)
				.forResult();
			if (!result?.bool || !result.targets?.length) {
				return;
			}
			target.line(result.targets[0], "green");
			await result.targets[0].damage(target);
		},
		ai: {
			order: 0.5,
			result: {
				target(player, target) {
					const att = get.attitude(player, target);
					if (
						game.hasPlayer(
							current => current !== target && current !== player && target.inRange(current) && get.damageEffect(current, target, player) > 0
						)
					) {
						return att > 0 ? att / 2 : att;
					}
					return 0;
				},
			},
			expose: 0.2,
		},
	},

	/** 节命：受伤令一名角色摸至体力上限 */
	sja_jieming: {
		audio: "jieming",
		trigger: { player: "damageEnd" },
		getIndex(event) {
			return event.num;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt2(event.skill))
				.set("ai", target => {
					let att = get.attitude(get.player(), target);
					if (target.hasSkillTag("nogain")) {
						att /= 6;
					}
					if (att > 2) {
						return Math.max(0, target.maxHp - target.countCards("h"));
					}
					return att / 3;
				})
				.forResult();
		},
		async content(event, trigger, player) {
			for (const target of event.targets) {
				await target.drawTo(target.maxHp);
			}
		},
		ai: {
			maixie: true,
			maixie_hp: true,
		},
	},

	/** 烈弓：指定杀目标后择一强化 */
	sja_liegong: {
		audio: "liegong",
		trigger: { player: "useCardToTargeted" },
		logTarget: "target",
		filter(event, player) {
			if (event.card.name !== "sha") {
				return false;
			}
			return event.target.countCards("h") <= player.countCards("h") || event.target.hp >= player.hp;
		},
		check(event, player) {
			return get.attitude(player, event.target) <= 0;
		},
		async content(event, trigger, player) {
			const canHit = trigger.target.countCards("h") <= player.countCards("h");
			const canDmg = trigger.target.hp >= player.hp;
			let choice = null;
			if (canHit && canDmg) {
				const result = await player
					.chooseControl("不可抵消", "伤害+1")
					.set("prompt", `烈弓：对${get.translation(trigger.target)}执行一项`)
					.set("ai", () => 0)
					.set("target", trigger.target)
					.forResult();
				choice = result?.control === "伤害+1" ? "dmg" : "hit";
			} else if (canHit) {
				choice = "hit";
			} else if (canDmg) {
				choice = "dmg";
			}
			if (choice === "hit") {
				trigger.getParent().directHit.push(trigger.target);
			} else if (choice === "dmg") {
				const id = trigger.target.playerid;
				const map = trigger.getParent().customArgs;
				if (!map[id]) {
					map[id] = {};
				}
				if (typeof map[id].extraDamage !== "number") {
					map[id].extraDamage = 0;
				}
				map[id].extraDamage++;
			}
		},
		ai: {
			threaten: 0.5,
			directHit_ai: true,
			skillTagFilter(player, tag, arg) {
				return (
					arg?.target &&
					arg?.card?.name === "sha" &&
					get.attitude(player, arg.target) <= 0 &&
					player.countCards("h") >= arg.target.countCards("h")
				);
			},
		},
	},

	/** 国色：♦当乐或不乐后摸牌 */
	sja_guose: {
		audio: "guose",
		enable: "phaseUse",
		usable: 1,
		discard: false,
		lose: false,
		delay: false,
		filter(event, player) {
			return player.countCards("hes", { suit: "diamond" }) > 0;
		},
		position: "hes",
		filterCard: { suit: "diamond" },
		filterTarget(card, player, target) {
			if (
				get.position(ui.selected.cards[0]) !== "s" &&
				lib.filter.cardDiscardable(ui.selected.cards[0], player, "sja_guose") &&
				target.hasJudge("lebu")
			) {
				return true;
			}
			if (player === target) {
				return false;
			}
			if (!game.checkMod(ui.selected.cards[0], player, "unchanged", "cardEnabled2", player)) {
				return false;
			}
			return player.canUse({ name: "lebu", cards: ui.selected.cards }, target);
		},
		check(card) {
			return 7 - get.value(card);
		},
		async content(event, trigger, player) {
			const { target, cards } = event;
			if (target.hasJudge("lebu")) {
				await player.discard(cards);
				await target.discard(target.getJudge("lebu"));
			} else {
				await player.useCard({ name: "lebu" }, target, cards).set("audio", false);
			}
			await player.draw();
		},
		ai: {
			result: {
				target(player, target) {
					if (target.hasJudge("lebu")) {
						return -get.effect(target, { name: "lebu" }, player, target);
					}
					return get.effect(target, { name: "lebu" }, player, target);
				},
			},
			order: 9,
		},
	},

	/** 流离：转移杀 */
	sja_liuli: {
		audio: "liuli",
		trigger: { target: "useCardToTarget" },
		preHidden: true,
		filter(event, player) {
			if (event.card.name !== "sha" || !player.hasCards("he")) {
				return false;
			}
			return game.hasPlayer(
				current =>
					player.inRange(current) &&
					current !== event.player &&
					current !== player &&
					!!lib.filter.targetEnabled(event.card, event.player, current)
			);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseCardTarget({
					filterTarget(card, player, target) {
						const trigger = _status.event;
						return (
							player.inRange(target) &&
							target !== trigger.source &&
							!!lib.filter.targetEnabled(trigger.card, trigger.source, target)
						);
					},
					filterCard: lib.filter.cardDiscardable,
					position: "he",
					ai1: card => get.unuseful(card) + 9,
					ai2: target => -get.attitude(get.player(), target),
					prompt: get.prompt(event.skill),
					prompt2: "弃置一张牌，将此【杀】转移给攻击范围内的一名其他角色",
					source: trigger.player,
					card: trigger.card,
				})
				.setHiddenSkill("sja_liuli")
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const evt = trigger.getParent();
			if (!evt) {
				return;
			}
			evt.triggeredTargets2.remove(player);
			evt.targets.remove(player);
			evt.targets.push(target);
			await player.discard({ cards: event.cards });
		},
	},

	/** 安娴：杀伤害可防并弃摸；成为杀目标可弃牌无效 */
	sja_anxian: {
		audio: "anxian",
		group: ["sja_anxian_source", "sja_anxian_target"],
		subSkill: {
			source: {
				audio: "anxian",
				trigger: { source: "damageBegin2" },
				filter(event) {
					return event.card?.name === "sha";
				},
				check(event, player) {
					return get.damageEffect(event.player, player, player) <= 0;
				},
				async content(event, trigger, player) {
					if (trigger.player.hasCards("h")) {
						await trigger.player.chooseToDiscard({ forced: true });
					}
					const drawEvent = player.draw();
					trigger.cancel();
					await drawEvent;
				},
			},
			target: {
				audio: "anxian",
				trigger: { target: "useCardToTargeted" },
				filter(event, player) {
					return event.card.name === "sha" && event.player !== player && player.hasCards("h");
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseToDiscard({
							prompt: get.prompt2("sja_anxian"),
							ai(card) {
								if (get.attitude(player, trigger.player) > 0) {
									return 9 - get.value(card);
								}
								if (player.hasCards("h", { name: "shan" })) {
									return -1;
								}
								return 7 - get.value(card);
							},
						})
						.forResult();
				},
				async content(event, trigger, player) {
					trigger.getParent()?.excluded.push(player);
					await trigger.player.draw();
				},
			},
		},
	},

	/** 离间：弃牌令一名角色对另一男性使用决斗 */
	sja_lijian: {
		audio: "lijian",
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer(current => current !== player && current.hasSex("male"));
		},
		check(card) {
			return 10 - get.value(card);
		},
		filterCard: true,
		position: "he",
		filterTarget(card, player, target) {
			if (player === target) {
				return false;
			}
			if (ui.selected.targets.length === 0) {
				return true;
			}
			const source = ui.selected.targets[0];
			return target.hasSex("male") && source.canUse({ name: "juedou" }, target);
		},
		targetprompt: ["出决斗", "决斗目标"],
		selectTarget: 2,
		multitarget: true,
		async content(event, trigger, player) {
			const next = event.targets[0]
				.useCard({
					card: get.autoViewAs({ name: "juedou", isCard: true }),
					targets: [event.targets[1]],
					nowuxie: true,
					noai: true,
				})
				.set("animate", false);
			await game.delay(0.5);
			await next;
		},
		ai: {
			order: 8,
			result: {
				target(player, target) {
					if (ui.selected.targets.length === 0) {
						return get.attitude(player, target) > 0 ? 1 : -1;
					}
					return get.effect(target, { name: "juedou" }, ui.selected.targets[0], target);
				},
			},
			expose: 0.4,
			threaten: 3,
		},
	},

	/** 闭月：结束阶段摸1，无手牌摸2 */
	sja_biyue: {
		audio: "biyue",
		trigger: { player: "phaseJieshuBegin" },
		frequent: true,
		async content(event, trigger, player) {
			await player.draw(player.countCards("h") ? 1 : 2);
		},
	},

	/** 裸衣：亮顶3；可跳过摸牌获基本/武器/决斗，下回合前杀/决斗伤害+1 */
	sja_luoyi: {
		audio: "luoyi",
		trigger: { player: "phaseDrawBegin1" },
		forced: true,
		locked: false,
		filter(event) {
			return !event.numFixed;
		},
		async content(event, trigger, player) {
			const cards = get.cards(3, true);
			await player.showCards(cards, "裸衣", true);
			const cardsx = cards.filter(c => {
				const type = get.type(c);
				return type === "basic" || c.name === "juedou" || (type === "equip" && get.subtype(c) === "equip1");
			});
			const prompt = `是否放弃摸牌${cardsx.length ? `，改为获得${get.translation(cardsx)}` : ""}？`;
			const result = await player
				.chooseBool(prompt)
				.set("choice", cardsx.length >= trigger.num)
				.forResult();
			if (!result?.bool) {
				return;
			}
			if (cardsx.length) {
				await player.gain(cardsx, "gain2");
			}
			player.addTempSkill("sja_luoyi_buff", { player: "phaseBeforeStart" });
			trigger.changeToZero();
		},
		subSkill: {
			buff: {
				trigger: { source: "damageBegin1" },
				filter(event) {
					return event.card && (event.card.name === "sha" || event.card.name === "juedou") && event.notLink();
				},
				forced: true,
				charlotte: true,
				async content(event, trigger) {
					trigger.num++;
				},
				ai: {
					damageBonus: true,
					skillTagFilter(player, tag, arg) {
						if (tag === "damageBonus") {
							return arg?.card && (arg.card.name === "sha" || arg.card.name === "juedou");
						}
					},
				},
			},
		},
	},

	/* ---------- 第6批 ---------- */

	/** 制衡：弃任意牌摸等量；与枭姬交互见 sja_xiaoji */
	sja_zhiheng: {
		audio: "zhiheng",
		enable: "phaseUse",
		usable: 1,
		position: "he",
		filterCard: true,
		selectCard: [1, Infinity],
		allowChooseAll: true,
		prompt: "弃置任意张牌并摸等量的牌",
		check(card) {
			return 6 - get.value(card);
		},
		async content(event, trigger, player) {
			await player.draw(event.cards.length);
		},
		ai: {
			order: 1,
			result: { player: 1 },
			threaten: 1.5,
		},
	},

	/** 铁骑：判定；红则不可闪，黑则弃其一张 */
	sja_tieji: {
		audio: "tieji",
		trigger: { player: "useCardToPlayered" },
		filter(event) {
			return event.card.name === "sha";
		},
		logTarget: "target",
		check(event, player) {
			return get.attitude(player, event.target) <= 0;
		},
		preHidden: true,
		async content(event, trigger, player) {
			const result = await player
				.judge(card => (get.color(card) === "red" ? 2 : -0.5))
				.forResult();
			if (result?.color === "red") {
				trigger.getParent()?.directHit.add(trigger.target);
			} else if (result?.color === "black" && trigger.target.countDiscardableCards(player, "he")) {
				await player.discardPlayerCard(trigger.target, "he", true);
			}
		},
		ai: {
			directHit_ai: true,
			skillTagFilter(player, tag, arg) {
				if (get.attitude(player, arg.target) > 0 || arg.card?.name !== "sha") {
					return false;
				}
			},
		},
	},

	/** 好施：多摸2；手牌>5则交出半数给最少者 */
	sja_haoshi: {
		audio: "haoshi",
		trigger: { player: "phaseDrawBegin2" },
		filter(event) {
			return !event.numFixed;
		},
		preHidden: true,
		check(event, player) {
			return (
				player.countCards("h") + 2 + event.num <= 5 ||
				game.hasPlayer(
					target =>
						player !== target &&
						!game.hasPlayer(current => current !== player && current !== target && current.countCards("h") < target.countCards("h")) &&
						get.attitude(player, target) > 0
				)
			);
		},
		async content(event, trigger, player) {
			trigger.num += 2;
			player.addSkill("sja_haoshi_give");
		},
		ai: { threaten: 2 },
		subSkill: {
			give: {
				trigger: { player: "phaseDrawEnd" },
				forced: true,
				popup: false,
				charlotte: true,
				async content(event, trigger, player) {
					player.removeSkill("sja_haoshi_give");
					if (player.countCards("h") <= 5) {
						return;
					}
					const result = await player
						.chooseCardTarget({
							selectCard: Math.floor(player.countCards("h") / 2),
							filterTarget(card, player, target) {
								return target.isMinHandcard();
							},
							prompt: "将一半的手牌交给场上手牌数最少的一名角色",
							forced: true,
							ai2(target) {
								return get.attitude(get.player(), target);
							},
						})
						.forResult();
					if (result?.targets?.[0] && result.cards?.length) {
						await player.give(result.cards, result.targets[0]);
					}
				},
			},
		},
	},

	/** 缔盟：弃X交换两名其他角色手牌 */
	sja_dimeng: {
		audio: "dimeng",
		enable: "phaseUse",
		usable: 1,
		position: "he",
		filterCard() {
			const targets = ui.selected.targets;
			if (targets.length === 2) {
				if (Math.abs(targets[0].countCards("h") - targets[1].countCards("h")) <= ui.selected.cards.length) {
					return false;
				}
			}
			return true;
		},
		selectCard: [0, Infinity],
		selectTarget: 2,
		complexCard: true,
		complexTarget: true,
		filterTarget(card, player, target) {
			if (player === target) {
				return false;
			}
			const targets = ui.selected.targets;
			if (!targets?.length) {
				return true;
			}
			if (targets.concat([target]).every(t => !t.countCards("h"))) {
				return false;
			}
			return Math.abs(targets[0].countCards("h") - target.countCards("h")) === ui.selected.cards.length;
		},
		multitarget: true,
		multiline: true,
		async content(event) {
			await event.targets[0].swapHandcards(event.targets[1]);
		},
		check(card) {
			if (ui.selected.targets.length < 2) {
				return 0;
			}
			return 8 - get.value(card);
		},
		ai: {
			order: 6,
			threaten: 3,
			expose: 0.9,
			result: {
				target(player, target) {
					if (ui.selected.targets.length === 0) {
						return get.attitude(player, target) > 0 ? 1 : -1;
					}
					return -get.attitude(player, target);
				},
			},
		},
	},

	/** 完杀：回合内濒死仅你与濒死者可用桃 */
	sja_wansha: {
		locked: true,
		audio: "wansha",
		global: "sja_wansha_block",
		trigger: { global: "dying" },
		priority: 15,
		forced: true,
		preHidden: true,
		filter(event, player) {
			return _status.currentPhase === player && event.player !== player;
		},
		async content() {},
		subSkill: {
			block: {
				charlotte: true,
				mod: {
					cardSavable(card, player) {
						if (
							card.name === "tao" &&
							_status.currentPhase?.isIn() &&
							_status.currentPhase.hasSkill("sja_wansha") &&
							_status.currentPhase !== player &&
							!player.isDying()
						) {
							return false;
						}
					},
					cardEnabled(card, player) {
						if (
							card.name === "tao" &&
							_status.currentPhase?.isIn() &&
							_status.currentPhase.hasSkill("sja_wansha") &&
							_status.currentPhase !== player &&
							!player.isDying()
						) {
							return false;
						}
					},
				},
			},
		},
	},

	/** 乱武：限定；其他角色对最近目标出杀否则失体力 */
	sja_luanwu: {
		audio: "luanwu",
		enable: "phaseUse",
		filter(event, player) {
			return game.hasPlayer(current => player !== current);
		},
		limited: true,
		skillAnimation: "epic",
		animationColor: "thunder",
		filterTarget: lib.filter.notMe,
		selectTarget: -1,
		multiline: true,
		async contentBefore(event, trigger, player) {
			player.awakenSkill(event.skill);
		},
		async content(event, trigger, player) {
			const { target } = event;
			const result = await target
				.chooseToUse(
					"乱武：使用一张【杀】或失去1点体力",
					function (card) {
						if (get.name(card) !== "sha") {
							return false;
						}
						return lib.filter.filterCard.apply(this, arguments);
					},
					function (card, player, aim) {
						if (player === aim) {
							return false;
						}
						const dist = get.distance(player, aim);
						if (
							dist > 1 &&
							game.hasPlayer(current => current !== player && get.distance(player, current) < dist)
						) {
							return false;
						}
						return lib.filter.filterTarget.apply(this, arguments);
					}
				)
				.set("ai2", function () {
					return get.effect_use.apply(this, arguments) - get.event().effect;
				})
				.set("effect", get.effect(target, { name: "losehp" }, target, target))
				.set("addCount", false)
				.forResult();
			if (!result?.bool) {
				await target.loseHp();
			}
		},
		ai: {
			order: 1,
			result: {
				player(player) {
					return -game.countPlayer() / 3;
				},
			},
		},
	},

	/** 帷幕：不能成为黑色锦囊目标 */
	sja_weimu: {
		audio: "weimu",
		forced: true,
		locked: true,
		mod: {
			targetEnabled(card) {
				if ((get.type(card) === "trick" || get.type(card) === "delay") && get.color(card) === "black") {
					return false;
				}
			},
		},
	},

	/** 强袭：失1体力或弃武器，对攻击范围内造成1伤 */
	sja_qiangxi: {
		audio: "qiangxi",
		enable: "phaseUse",
		usable: 1,
		filterCard(card) {
			return get.subtype(card) === "equip1";
		},
		selectCard: [0, 1],
		filterTarget(card, player, target) {
			return player !== target && player.inRange(target);
		},
		position: "he",
		check(card) {
			return 10 - get.value(card);
		},
		async content(event, trigger, player) {
			if (!event.cards.length) {
				await player.loseHp();
			}
			await event.target.damage("nocard");
		},
		ai: {
			damage: true,
			order: 8,
			result: {
				player(player) {
					if (ui.selected.cards.length) {
						return 0;
					}
					if (player.hp <= 2) {
						return -10;
					}
					return -2;
				},
				target(player, target) {
					return get.damageEffect(target, player);
				},
			},
			threaten: 1.3,
		},
	},

	/** 狞恶：每回合第二次受伤后，若目标/来源为你则摸牌并弃其场上牌 */
	sja_ninge: {
		audio: "olninge",
		trigger: { global: "damageEnd" },
		forced: true,
		logTarget: "player",
		filter(event, player) {
			if (player !== event.player && player !== event.source) {
				return false;
			}
			return event.player.getHistory("damage").indexOf(event) === 1;
		},
		async content(event, trigger, player) {
			await player.draw();
			if (trigger.player.countDiscardableCards(player, "ej")) {
				await player.discardPlayerCard(trigger.player, true, "ej");
			}
		},
	},

	/* ---------- 第7批 ---------- */

	/** 突袭：少摸任意张，获得等量其他角色各一张手牌 */
	sja_tuxi: {
		audio: "retuxi",
		trigger: { player: "phaseDrawBegin2" },
		filter(event, player) {
			return (
				event.num > 0 &&
				!event.numFixed &&
				game.hasPlayer(target => target.countCards("h") > 0 && player !== target)
			);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(
					get.prompt(event.skill),
					`获得至多${get.cnNumber(trigger.num)}名角色的各一张手牌，然后少摸等量的牌`,
					[1, trigger.num],
					(card, player, target) => target.countCards("h") > 0 && player !== target
				)
				.set("ai", target => 1 - get.attitude(get.player(), target))
				.forResult();
		},
		async content(event, trigger, player) {
			const targets = event.targets.sortBySeat();
			await player.gainMultiple(targets);
			trigger.num -= targets.length;
			if (trigger.num <= 0) {
				await game.delay();
			}
		},
		ai: { threaten: 1.6, expose: 0.2 },
	},

	/** 集智：用锦囊摸牌；摸到基本可弃并手牌上限+1 */
	sja_jizhi: {
		audio: "jizhi",
		trigger: { player: "useCard" },
		frequent: true,
		filter(event) {
			return get.type(event.card, "trick") === "trick" && event.card.isCard;
		},
		init(player) {
			player.storage.sja_jizhi = 0;
		},
		async content(event, trigger, player) {
			const result = await player.draw("nodelay").forResult();
			const card = result?.cards?.[0];
			if (!card || get.type(card) !== "basic") {
				return;
			}
			const result2 = await player
				.chooseBool(`是否弃置${get.translation(card)}并令本回合手牌上限+1？`)
				.set("ai", () => _status.currentPhase === get.player() && get.player().needsToDiscard(-3) && get.event().value < 6)
				.set("value", get.value(card, player))
				.forResult();
			if (result2?.bool) {
				await player.discard(card);
				player.storage.sja_jizhi = (player.storage.sja_jizhi || 0) + 1;
				if (_status.currentPhase === player) {
					player.markSkill("sja_jizhi");
				}
			}
		},
		mod: {
			maxHandcard(player, num) {
				return num + (player.storage.sja_jizhi || 0);
			},
		},
		intro: { content: "本回合手牌上限+#" },
		group: "sja_jizhi_clear",
		ai: { threaten: 1.4, noautowuxie: true },
		subSkill: {
			clear: {
				trigger: { global: "phaseAfter" },
				silent: true,
				async content(event, trigger, player) {
					player.storage.sja_jizhi = 0;
					player.unmarkSkill("sja_jizhi");
				},
			},
		},
	},

	/** 奇才：锦囊无限距离；防具不可被其他角色弃置 */
	sja_qicai: {
		audio: "qicai",
		forced: true,
		locked: true,
		mod: {
			targetInRange(card) {
				const type = get.type(card);
				if (type === "trick" || type === "delay") {
					return true;
				}
			},
			canBeDiscarded(card, player, target) {
				if (get.position(card) === "e" && get.subtypes(card).includes("equip2") && player !== target) {
					return false;
				}
			},
		},
	},

	/** 英魂：已受伤时令其他角色摸弃；破虏使X+1 */
	sja_yinghun: {
		audio: "yinghun",
		trigger: { player: "phaseZhunbeiBegin" },
		filter(event, player) {
			return player.getDamagedHp() > 0;
		},
		preHidden: true,
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), (card, player, target) => player !== target)
				.set("ai", target => {
					const p = get.player();
					if (p.getDamagedHp() === 1 && target.countCards("he") === 0) {
						return 0;
					}
					return get.attitude(p, target) > 0 ? 10 + get.attitude(p, target) : 1;
				})
				.forResult();
		},
		async content(event, trigger, player) {
			let num = player.getDamagedHp();
			if (player.hasSkill("sja_polu")) {
				num += 1;
			}
			const target = event.targets[0];
			let drawMore = num === 1;
			if (!drawMore) {
				const str1 = `摸${get.cnNumber(num, true)}弃一`;
				const str2 = `摸一弃${get.cnNumber(num, true)}`;
				const result = await player
					.chooseControl(str1, str2)
					.set("ai", () => (get.attitude(get.player(), get.event().target) > 0 ? 0 : 1))
					.set("target", target)
					.forResult();
				drawMore = result?.control === str1;
			}
			if (drawMore) {
				if (num > 0) {
					await target.draw(num);
				}
				await target.chooseToDiscard(true, "he");
			} else {
				await target.draw();
				if (num > 0) {
					await target.chooseToDiscard(num, true, "he", "allowChooseAll");
				}
			}
		},
		ai: { maixie: true },
	},

	/** 破虏：击杀或死亡令任意角色摸X；并令英魂X+1 */
	sja_polu: {
		audio: "repolu",
		trigger: {
			source: "dieAfter",
			player: "die",
		},
		forceDie: true,
		filter(event, player, name) {
			return name === "die" || player.isIn();
		},
		async cost(event, trigger, player) {
			const num = (player.storage.sja_polu || 0) + 1;
			event.result = await player
				.chooseTarget([1, Infinity], get.prompt(event.skill), `令任意名角色摸${get.cnNumber(num)}张牌`)
				.set("forceDie", true)
				.set("ai", target => get.attitude(get.player(), target))
				.forResult();
		},
		async content(event, trigger, player) {
			player.storage.sja_polu = (player.storage.sja_polu || 0) + 1;
			const targets = event.targets.sortBySeat();
			await game.asyncDraw(targets, player.storage.sja_polu);
			await game.delay();
		},
	},

	/** 武烈：失去体力给目标防下一次伤害 */
	sja_wulie: {
		audio: "wulie",
		trigger: { player: "phaseJieshuBegin" },
		limited: true,
		skillAnimation: true,
		animationColor: "wood",
		filter(event, player) {
			return player.hp > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget([1, player.hp], get.prompt2(event.skill))
				.set("ai", target => {
					const p = get.player();
					if (p.hp - ui.selected.targets.length > 1) {
						return get.attitude(p, target);
					}
					return 0;
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const targets = event.targets.sortBySeat();
			player.awakenSkill(event.name);
			await player.loseHp(targets.length);
			for (const target of targets) {
				target.addSkill("sja_wulie_mark");
				target.addMark("sja_wulie_mark");
			}
		},
		subSkill: {
			mark: {
				marktext: "烈",
				intro: { name2: "烈", content: "mark" },
				trigger: { player: "damageBegin3" },
				forced: true,
				charlotte: true,
				async content(event, trigger, player) {
					trigger.cancel();
					player.removeMark("sja_wulie_mark", 1);
					if (!player.countMark("sja_wulie_mark")) {
						player.removeSkill("sja_wulie_mark");
					}
				},
			},
		},
	},

	/** 连环：♣当铁索（阶段限一次）或重铸；未横置目标随机弃手牌；升级可加目标 */
	sja_lianhuan: {
		audio: "lianhuan",
		enable: "phaseUse",
		filter(event, player) {
			return player.hasCards("hs", card => get.suit(card) === "club");
		},
		filterCard(card, player) {
			return get.suit(card) === "club" && (!player.hasSkill("sja_lianhuan_used") || player.canRecast(card));
		},
		selectCard: 1,
		position: "hs",
		filterTarget(card, player, target) {
			if (player.hasSkill("sja_lianhuan_used")) {
				return false;
			}
			if (!ui.selected.cards.length) {
				return false;
			}
			return player.canUse(get.autoViewAs({ name: "tiesuo" }, ui.selected.cards), target);
		},
		selectTarget() {
			const player = get.player();
			if (player.hasSkill("sja_lianhuan_used")) {
				return 0;
			}
			const card = get.card();
			if (card === undefined) {
				return 0;
			}
			const range = [0, 2];
			game.checkMod(card, player, range, "selectTarget", player);
			return range;
		},
		filterOk() {
			const card = ui.selected.cards[0];
			if (!card) {
				return false;
			}
			if (get.position(card) === "s" && !ui.selected.targets.length) {
				return false;
			}
			return true;
		},
		check(card) {
			return 6 - get.value(card);
		},
		prompt() {
			const player = _status.event.player;
			const use = !player.hasSkill("sja_lianhuan_used");
			return `重铸一张♣手牌${use ? "；或将一张♣手牌当【铁索连环】使用" : ""}`;
		},
		derivation: "sja_lianhuan_lv2",
		multitarget: true,
		multiline: true,
		discard: false,
		lose: false,
		delay: false,
		viewAs: { name: "tiesuo" },
		group: ["sja_lianhuan_discard", "sja_lianhuan_add"],
		async precontent(event, trigger, player) {
			const result = event.result;
			if (!result?.targets?.length) {
				delete result.card;
				return;
			}
			player.addTempSkill("sja_lianhuan_used", "phaseUseAfter");
		},
		async content(event, trigger, player) {
			await player.recast(event.cards);
		},
		ai: {
			order: 7,
			result: {
				player: 1,
				target(player, target) {
					if (player.hasSkill("sja_lianhuan_used")) {
						return 0;
					}
					return lib.card.tiesuo.ai.result.target(player, target);
				},
			},
		},
		subSkill: {
			used: { charlotte: true },
			discard: {
				audio: "lianhuan",
				trigger: { player: "useCardToPlayered" },
				forced: true,
				locked: false,
				popup: false,
				filter(event) {
					return event.card.name === "tiesuo" && !event.target.isLinked();
				},
				async content(event, trigger, player) {
					const target = trigger.target;
					const cards = target.getCards("h", card => lib.filter.cardDiscardable(card, player, "sja_lianhuan"));
					if (!cards.length) {
						return;
					}
					player.logSkill("sja_lianhuan_discard", target);
					player.line(target);
					await target.discard({ cards: [cards.randomGet()] });
				},
			},
			add: {
				trigger: { player: "useCard2" },
				filter(event, player) {
					return (
						event.card.name === "tiesuo" &&
						player.storage.sja_lianhuan &&
						game.hasPlayer(current => !event.targets.includes(current) && player.canUse(event.card, current))
					);
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseTarget({
							prompt: get.prompt("sja_lianhuan_add"),
							prompt2: `为${get.translation(trigger.card)}额外指定任意个目标`,
							selectTarget: [1, Infinity],
							filterTarget: (card, player, target) =>
								!_status.event.sourcex.includes(target) && player.canUse(_status.event.card, target),
							ai: target => get.effect(target, _status.event.card, _status.event.player, _status.event.player),
						})
						.set("sourcex", trigger.targets)
						.set("card", trigger.card)
						.forResult();
				},
				async content(event, trigger, player) {
					trigger.targets.addArray(event.targets);
				},
			},
		},
	},

	/** 涅槃：濒死弃牌复原摸2回2，升级连环 */
	sja_niepan: {
		audio: "niepan",
		enable: "chooseToUse",
		mark: true,
		skillAnimation: true,
		limited: true,
		animationColor: "orange",
		filter(event, player) {
			return event.type === "dying" && player === event.dying;
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			await player.discard({ cards: player.getCards("hej") });
			await player.turnOver(false);
			await player.link(false);
			await player.draw(2);
			if (player.hp < 2) {
				await player.recover(2 - player.hp);
			}
			player.storage.sja_lianhuan = true;
			game.log(player, "修改了", "#g【连环】");
		},
		ai: {
			order: 1,
			save: true,
			skillTagFilter(player, tag, target) {
				if (player !== target || player.storage.sja_niepan) {
					return false;
				}
			},
		},
	},

	/** 狂骨：对距离≤1造成伤害；满血摸牌否则回复 */
	sja_kuanggu: {
		audio: "kuanggu",
		trigger: { source: "damageSource" },
		filter(event) {
			return event.checkKuanggu && event.num > 0;
		},
		getIndex(event) {
			return event.num;
		},
		preHidden: true,
		async cost(event, trigger, player) {
			const prompt = player.isHealthy() ? "是否发动【狂骨】摸一张牌？" : "是否发动【狂骨】回复1点体力？";
			event.result = await player
				.chooseBool(prompt)
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			if (player.isHealthy()) {
				await player.draw();
			} else {
				await player.recover();
			}
		},
	},

	/** 奇谋：失去任意体力，本回合距离-X且杀次数+X */
	sja_qimou: {
		audio: "qimou",
		limited: true,
		enable: "phaseUse",
		skillAnimation: true,
		animationColor: "orange",
		filter(event, player) {
			return player.hp > 0;
		},
		async content(event, trigger, player) {
			const map = {};
			const list = [];
			for (let i = 1; i <= player.hp; i++) {
				const cn = get.cnNumber(i, true);
				map[cn] = i;
				list.push(cn);
			}
			player.awakenSkill(event.name);
			const result = await player
				.chooseControl(list)
				.set("prompt", "失去任意点体力")
				.set("ai", () => get.cnNumber(Math.min(2, get.player().hp - 1) || 1, true))
				.forResult();
			const num = map[result.control] || 1;
			player.storage.sja_qimou_buff = num;
			player.addTempSkill("sja_qimou_buff");
			await player.loseHp(num);
		},
		ai: {
			order: 2,
			result: {
				player(player) {
					if (player.hp <= 1 || !player.countCards("h", "sha")) {
						return 0;
					}
					return 1;
				},
			},
		},
		subSkill: {
			buff: {
				onremove: true,
				charlotte: true,
				mod: {
					cardUsable(card, player, num) {
						if (card.name === "sha" && typeof player.storage.sja_qimou_buff === "number") {
							return num + player.storage.sja_qimou_buff;
						}
					},
					globalFrom(from, to, distance) {
						if (typeof from.storage.sja_qimou_buff === "number") {
							return distance - from.storage.sja_qimou_buff;
						}
					},
				},
			},
		},
	},

	/* ---------- 第8批 ---------- */

	/** 行殇：其他角色死亡时获其牌或回复 */
	sja_xingshang: {
		audio: "xingshang",
		trigger: { global: "die" },
		filter(event, player) {
			return player.isDamaged() || event.player.countCards("hej") > 0;
		},
		async cost(event, trigger, player) {
			const choice = [];
			if (trigger.player.countCards("hej")) {
				choice.push("获得牌");
			}
			if (player.isDamaged()) {
				choice.push("回复体力");
			}
			choice.push("cancel2");
			const result = await player
				.chooseControl(choice)
				.set("prompt", get.prompt2(event.skill))
				.set("ai", () => 0)
				.forResult();
			if (result?.control && result.control !== "cancel2") {
				event.result = { bool: true, control: result.control };
			}
		},
		async content(event, trigger, player) {
			if (event.control === "获得牌") {
				await player.gain(trigger.player.getCards("hej"), trigger.player, "giveAuto", "bySelf");
			} else {
				await player.recover();
			}
		},
	},

	/** 放逐：令其他角色弃X失体力或摸X翻面 */
	sja_fangzhu: {
		audio: "fangzhu",
		trigger: { player: "damageEnd" },
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), (card, player, target) => player !== target)
				.set("ai", target => {
					if (target.hasSkillTag("noturn")) {
						return 0;
					}
					const att = get.attitude(get.player(), target);
					if (att > 0) {
						return target.isTurnedOver() ? 10 : -1;
					}
					return target.isTurnedOver() ? -1 : 1;
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const num = player.getDamagedHp();
			let discarded = false;
			if (num > 0 && target.countCards("he")) {
				const result = await target
					.chooseToDiscard("he", num)
					.set(
						"prompt",
						`弃置${get.cnNumber(num)}张牌并失去1点体力；或取消，摸${get.cnNumber(num)}张牌并将武将牌翻面`
					)
					.set("ai", card => {
						const p = get.player();
						if (p.isTurnedOver() || get.event().num > 2) {
							return -1;
						}
						return 5 - get.value(card);
					})
					.set("num", num)
					.forResult();
				discarded = !!result?.bool;
			}
			if (discarded) {
				await target.loseHp();
			} else {
				if (num > 0) {
					await target.draw(num);
				}
				await target.turnOver();
			}
		},
		ai: { maixie: true, maixie_hp: true },
	},

	/** 颂威：每回合一次，其他魏势力黑色判定生效后摸牌 */
	sja_songwei: {
		audio: "songwei",
		trigger: { global: "judgeEnd" },
		usable: 1,
		forced: true,
		filter(event, player) {
			if (event.player === player || event.player.group !== "wei") {
				return false;
			}
			return event.result?.color === "black";
		},
		async content(event, trigger, player) {
			await player.draw();
		},
	},

	/** 克己：出牌阶段未用过不同色牌则本回合手牌上限+4 */
	sja_keji: {
		audio: "keji",
		forced: true,
		locked: true,
		mod: {
			maxHandcard(player, num) {
				const history = player.getHistory("useCard", evt => evt.getParent("phaseUse")?.player === player);
				const colors = [];
				for (const evt of history) {
					const color = get.color(evt.card);
					if (color === "none") {
						continue;
					}
					colors.add(color);
				}
				if (colors.length < 2) {
					return num + 4;
				}
			},
		},
	},

	/** 勤学：手牌比体力多≥3则减上限并获攻心 */
	sja_qinxue: {
		audio: "qinxue",
		skillAnimation: true,
		animationColor: "wood",
		juexingji: true,
		derivation: "sja_gongxin",
		trigger: { player: "phaseZhunbeiBegin" },
		forced: true,
		filter(event, player) {
			return player.countCards("h") >= player.hp + 3;
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			await player.loseMaxHp();
			await player.addSkills("sja_gongxin");
		},
	},

	/** 攻心：看手牌，展示♥弃置或置顶 */
	sja_gongxin: {
		audio: "gongxin",
		enable: "phaseUse",
		usable: 1,
		filterTarget(card, player, target) {
			return target !== player && target.countCards("h") > 0;
		},
		async content(event, trigger, player) {
			const target = event.target;
			const cards = target.getCards("h");
			const result = await player
				.chooseButton(["攻心：选择一张♥牌", cards])
				.set("filterButton", button => get.suit(button.link) === "heart")
				.set("ai", button => get.value(button.link))
				.forResult();
			if (!result?.bool || !result.links?.length) {
				return;
			}
			const card = result.links[0];
			await player.showCards(card, "攻心");
			const choice = await player
				.chooseControl("弃置", "置于牌堆顶")
				.set("ai", () => 0)
				.forResult();
			if (choice?.control === "置于牌堆顶") {
				await target.lose(card, ui.cardPile, "visible", "insert");
			} else {
				await target.discard(card);
			}
		},
		ai: {
			order: 10,
			result: {
				target(player, target) {
					return -target.countCards("h");
				},
			},
			expose: 0.4,
		},
	},

	/** 神速：三项跳过并各视为出杀 */
	sja_shensu: {
		audio: "shensu1",
		group: ["sja_shensu_judge", "sja_shensu_use", "sja_shensu_discard"],
		subSkill: {
			judge: {
				audio: "shensu1",
				trigger: { player: "phaseJudgeBefore" },
				async cost(event, trigger, player) {
					event.result = await player
						.chooseTarget(
							get.prompt("sja_shensu"),
							"跳过判定阶段和摸牌阶段，视为使用一张无距离限制的【杀】",
							(card, player, target) => player !== target && player.canUse({ name: "sha" }, target, false)
						)
						.set("ai", target => get.effect(target, { name: "sha" }, get.player(), get.player()))
						.forResult();
				},
				async content(event, trigger, player) {
					trigger.cancel();
					player.skip("phaseDraw");
					await player.useCard({ name: "sha", isCard: true }, event.targets[0], false);
				},
			},
			use: {
				audio: "shensu1",
				trigger: { player: "phaseUseBefore" },
				filter(event, player) {
					return player.countCards("he", card => get.type(card) === "equip") > 0;
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseCardTarget({
							prompt: get.prompt("sja_shensu"),
							prompt2: "弃置一张装备牌并跳过出牌阶段，视为使用一张无距离限制的【杀】",
							filterCard(card, player) {
								return get.type(card) === "equip" && lib.filter.cardDiscardable(card, player);
							},
							position: "he",
							filterTarget(card, player, target) {
								return player !== target && player.canUse({ name: "sha" }, target, false);
							},
							ai1(card) {
								return 6 - get.value(card);
							},
							ai2(target) {
								return get.effect(target, { name: "sha" }, get.player(), get.player());
							},
						})
						.forResult();
				},
				async content(event, trigger, player) {
					trigger.cancel();
					await player.discard(event.cards[0]);
					await player.useCard({ name: "sha", isCard: true }, event.targets[0], false);
				},
			},
			discard: {
				audio: "shensu1",
				trigger: { player: "phaseDiscardBefore" },
				async cost(event, trigger, player) {
					event.result = await player
						.chooseTarget(
							get.prompt("sja_shensu"),
							"跳过弃牌阶段并将武将牌翻面，视为使用一张无距离限制的【杀】",
							(card, player, target) => player !== target && player.canUse({ name: "sha" }, target, false)
						)
						.set("ai", target => {
							const p = get.player();
							if (!p.needsToDiscard() && !p.isTurnedOver()) {
								return 0;
							}
							return get.effect(target, { name: "sha" }, p, p);
						})
						.forResult();
				},
				async content(event, trigger, player) {
					trigger.cancel();
					await player.turnOver();
					await player.useCard({ name: "sha", isCard: true }, event.targets[0], false);
				},
			},
		},
	},

	/** 祸首：南蛮无效；其他南蛮你为伤害来源 */
	sja_huoshou: {
		audio: "huoshou1",
		locked: true,
		group: ["sja_huoshou_immune", "sja_huoshou_source"],
		ai: {
			effect: {
				target(card) {
					if (card.name === "nanman") {
						return "zeroplayertarget";
					}
				},
			},
		},
		subSkill: {
			immune: {
				audio: "huoshou1",
				trigger: { target: "useCardToBefore" },
				forced: true,
				priority: 15,
				filter(event) {
					return event.card.name === "nanman";
				},
				async content(event, trigger) {
					trigger.cancel();
				},
			},
			source: {
				audio: "huoshou1",
				trigger: { global: "useCard" },
				forced: true,
				filter(event, player) {
					return event.card?.name === "nanman" && event.player !== player;
				},
				async content(event, trigger, player) {
					trigger.customArgs.default.customSource = player;
				},
			},
		},
	},

	/** 再起：亮X+1张，♥回体力，其余获得 */
	sja_zaiqi: {
		audio: "zaiqi",
		trigger: { player: "phaseDrawBegin1" },
		filter(event, player) {
			return !event.numFixed && player.isDamaged();
		},
		check(event, player) {
			return player.getDamagedHp() >= 2;
		},
		async content(event, trigger, player) {
			trigger.changeToZero();
			let cards = get.cards(player.getDamagedHp() + 1, true);
			cards = (
				await player
					.showCards(cards, `${get.translation(player)}发动了【再起】`, true)
					.forResult()
			).cards;
			let num = 0;
			for (let i = 0; i < cards.length; i++) {
				if (get.suit(cards[i]) === "heart") {
					num++;
					cards.splice(i--, 1);
				}
			}
			if (num) {
				await player.recover(num);
			}
			if (cards.length) {
				await player.gain(cards, "gain2");
			}
		},
	},

	/** 巨象：南蛮无效；其他南蛮结算后获得 */
	sja_juxiang: {
		audio: "juxiang1",
		locked: true,
		group: ["sja_juxiang_immune", "sja_juxiang_gain"],
		ai: {
			effect: {
				target(card) {
					if (card.name === "nanman") {
						return [0, 1, 0, 0];
					}
				},
			},
		},
		subSkill: {
			immune: {
				audio: "juxiang1",
				trigger: { target: "useCardToBefore" },
				forced: true,
				priority: 15,
				filter(event) {
					return event.card.name === "nanman";
				},
				async content(event, trigger) {
					trigger.cancel();
				},
			},
			gain: {
				audio: "juxiang1",
				trigger: { global: "useCardAfter" },
				forced: true,
				filter(event, player) {
					return event.card.name === "nanman" && event.player !== player && event.cards.someInD();
				},
				async content(event, trigger, player) {
					await player.gain(trigger.cards.filterInD(), "gain2");
				},
			},
		},
	},

	/** 烈刃：杀指定目标后拼点；赢获牌，没赢互换拼点牌 */
	sja_lieren: {
		audio: "lieren",
		trigger: { player: "useCardToPlayered" },
		filter(event, player) {
			return event.card.name === "sha" && player.canCompare(event.target);
		},
		check(event, player) {
			return get.attitude(player, event.target) < 0;
		},
		async content(event, trigger, player) {
			const result = await player.chooseToCompare(trigger.target).set("clear", false).forResult();
			if (result.bool) {
				if (trigger.target.countGainableCards(player, "he")) {
					await player.gainPlayerCard(trigger.target, true, "he");
				}
				ui.clear();
			} else {
				const card1 = result.player;
				const card2 = result.target;
				if (get.position(card1) === "d") {
					await trigger.target.gain(card1, "gain2");
				}
				if (get.position(card2) === "d") {
					await player.gain(card2, "gain2");
				}
			}
		},
	},

	/* ---------- 第9批 ---------- */

	/** 激昂：决斗/红杀指定或成为目标后摸牌 */
	sja_jiang: {
		audio: "jiang",
		trigger: {
			player: "useCardToPlayered",
			target: "useCardToTargeted",
		},
		filter(event, player) {
			if (!(event.card.name === "juedou" || (event.card.name === "sha" && get.color(event.card) === "red"))) {
				return false;
			}
			return player === event.target || event.getParent().triggeredTargets3.length === 1;
		},
		frequent: true,
		async content(event, trigger, player) {
			await player.draw();
		},
	},

	/** 魂姿：体力≤2减上限，获英姿英魂 */
	sja_hunzi: {
		audio: "hunzi",
		skillAnimation: true,
		animationColor: "wood",
		juexingji: true,
		derivation: ["sja_yingzi", "sja_yinghun"],
		trigger: { player: "phaseZhunbeiBegin" },
		forced: true,
		filter(event, player) {
			return player.hp <= 2;
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			await player.loseMaxHp();
			await player.addSkills(["sja_yingzi", "sja_yinghun"]);
		},
	},

	/** 屯田：回合外失牌判定，非♥置为田；距离-田数 */
	sja_tuntian: {
		audio: "tuntian",
		trigger: {
			player: "loseAfter",
			global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
		},
		frequent: true,
		filter(event, player) {
			if (player === _status.currentPhase) {
				return false;
			}
			if (event.name === "gain" && event.player === player) {
				return false;
			}
			const evt = event.getl(player);
			return evt?.cards2?.length > 0;
		},
		marktext: "田",
		intro: {
			content: "expansion",
			markcount: "expansion",
		},
		onremove(player, skill) {
			const cards = player.getExpansions(skill);
			if (cards.length) {
				player.loseToDiscardpile(cards);
			}
		},
		group: "sja_tuntian_dist",
		async content(event, trigger, player) {
			const judge = player.judge(card => (get.suit(card) === "heart" ? -1 : 1));
			judge.judge2 = result => result.bool;
			judge.callback = async (ev, trig, p) => {
				if (!ev.judgeResult.bool) {
					return;
				}
				const next = p.addToExpansion(ev.judgeResult.card, "gain2");
				next.gaintag.add("sja_tuntian");
				await next;
			};
			await judge;
		},
		subSkill: {
			dist: {
				locked: false,
				mod: {
					globalFrom(from, to, distance) {
						return distance - from.getExpansions("sja_tuntian").length;
					},
				},
			},
		},
	},

	/** 凿险：田≥3减上限获急袭 */
	sja_zaoxian: {
		audio: "zaoxian",
		skillAnimation: true,
		animationColor: "thunder",
		juexingji: true,
		derivation: "sja_jixi",
		trigger: { player: "phaseZhunbeiBegin" },
		forced: true,
		filter(event, player) {
			return player.getExpansions("sja_tuntian").length >= 3;
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			await player.loseMaxHp();
			await player.addSkills("sja_jixi");
		},
		ai: { combo: "sja_tuntian" },
	},

	/** 急袭：田当顺手 */
	sja_jixi: {
		audio: "jixi",
		enable: "phaseUse",
		filter(event, player) {
			return player.getExpansions("sja_tuntian").length > 0 && event.filterCard({ name: "shunshou" }, player, event);
		},
		chooseButton: {
			dialog(event, player) {
				return ui.create.dialog("急袭", player.getExpansions("sja_tuntian"), "hidden");
			},
			filter(button, player) {
				const card = button.link;
				if (!game.checkMod(card, player, "unchanged", "cardEnabled2", player)) {
					return false;
				}
				const evt = _status.event.getParent();
				return evt.filterCard(get.autoViewAs({ name: "shunshou" }, [card]), player, evt);
			},
			backup(links) {
				return {
					audio: "jixi",
					selectCard: -1,
					position: "x",
					filterCard: card => card === lib.skill.sja_jixi_backup.card,
					viewAs: { name: "shunshou" },
					card: links[0],
				};
			},
			prompt(links) {
				return `选择顺手牵羊（${get.translation(links[0])}）的目标`;
			},
		},
		subSkill: { backup: {} },
		ai: {
			order: 10,
			result: {
				player(player) {
					return player.getExpansions("sja_tuntian").length - 1;
				},
			},
			combo: "sja_tuntian",
		},
	},

	/** 雷击：用/打出闪后判定；♠2雷伤，♣回体力并1伤 */
	sja_leiji: {
		audio: "leiji",
		trigger: { player: ["useCard", "respond"] },
		filter(event) {
			return event.card.name === "shan";
		},
		line: "thunder",
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), (card, player, target) => target !== player)
				.set("ai", target => get.damageEffect(target, get.player(), get.player(), "thunder"))
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const result = await target
				.judge(card => {
					const suit = get.suit(card);
					if (suit === "spade") {
						return -4;
					}
					if (suit === "club") {
						return -2;
					}
					return 0;
				})
				.forResult();
			if (result?.suit === "spade") {
				await target.damage(2, "thunder");
			} else if (result?.suit === "club") {
				await player.recover();
				await target.damage();
			}
		},
		ai: { useShan: true },
	},

	/** 鬼道：黑色牌改判定 */
	sja_guidao: {
		audio: "guidao",
		trigger: { global: "judge" },
		filter(event, player) {
			return player.countCards("hes", { color: "black" }) > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseCard(
					`${get.translation(trigger.player)}的${trigger.judgestr || ""}判定为${get.translation(trigger.player.judging[0])}，${get.prompt(event.skill)}`,
					"hes",
					card => {
						if (get.color(card) !== "black") {
							return false;
						}
						const p = get.player();
						const mod2 = game.checkMod(card, p, "unchanged", "cardEnabled2", p);
						if (mod2 !== "unchanged") {
							return !!mod2;
						}
						const mod = game.checkMod(card, p, "unchanged", "cardRespondable", p);
						if (mod !== "unchanged") {
							return !!mod;
						}
						return true;
					}
				)
				.set("ai", card => {
					const trigger = get.event().getTrigger();
					const p = get.player();
					const judging = trigger.player.judging[0];
					const result = trigger.judge(card) - trigger.judge(judging);
					const attitude = get.attitude(p, trigger.player);
					if (attitude === 0 || result === 0) {
						return 0;
					}
					return (attitude > 0 ? result : -result) - get.value(card) / 2;
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const next = player.respond({
				cards: event.cards,
				skill: event.name,
				highlight: true,
				noOrdering: true,
			});
			await next;
			const { cards } = next;
			if (cards?.length) {
				if (trigger.player.judging[0].clone) {
					trigger.player.judging[0].clone.classList.remove("thrownhighlight");
				}
				await game.cardsDiscard(trigger.player.judging[0]);
				trigger.player.judging[0] = cards[0];
				trigger.orderingCards.addArray(cards);
				game.log(trigger.player, "的判定牌改为", cards);
				await game.delay(2);
			}
		},
		ai: {
			rejudge: true,
			tag: { rejudge: 1 },
		},
	},

	/** 据守：结束阶段翻面摸4弃1，装备则使用 */
	sja_jushou: {
		audio: "xinjushou",
		trigger: { player: "phaseJieshuBegin" },
		async content(event, trigger, player) {
			await player.turnOver();
			await player.draw(4);
			const result = await player
				.chooseCard("h", true, "弃置一张手牌，若以此法弃置的是装备牌，则你改为使用之")
				.set("ai", card => (get.type(card) === "equip" ? 5 - get.value(card) : -get.value(card)))
				.set("filterCard", lib.filter.cardDiscardable)
				.forResult();
			if (result?.bool && result.cards?.length) {
				const card = result.cards[0];
				if (get.type(card) === "equip" && player.hasUseTarget(card)) {
					await player.chooseUseTarget(card, true, "nopopup");
				} else {
					await player.discard(card);
				}
			}
		},
	},

	/** 解围：装备当无懈；翻至正面可弃牌移场上牌（双将含孙尚香时不可移） */
	sja_jiewei: {
		audio: "jiewei",
		enable: "chooseToUse",
		filterCard: true,
		position: "e",
		viewAs: { name: "wuxie" },
		filter(event, player) {
			return player.countCards("e") > 0;
		},
		viewAsFilter(player) {
			return player.countCards("e") > 0;
		},
		prompt: "将一张装备区内的牌当无懈可击使用",
		check(card) {
			return 8 - get.equipValue(card);
		},
		group: "sja_jiewei_move",
		subSkill: {
			move: {
				audio: "jiewei",
				trigger: { player: "turnOverEnd" },
				filter(event, player) {
					if (player.isTurnedOver() || !player.canMoveCard()) {
						return false;
					}
					const names = [player.name, player.name1, player.name2].filter(Boolean);
					if (names.some(n => String(n).includes("sunshangxiang"))) {
						return false;
					}
					return true;
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseToDiscard("he", get.prompt("sja_jiewei"), "弃置一张牌并移动场上的一张牌", lib.filter.cardDiscardable)
						.set("ai", card => (get.event().check ? 7 - get.value(card) : 0))
						.set("check", player.canMoveCard(true))
						.forResult();
				},
				async content(event, trigger, player) {
					await player.moveCard(true);
				},
			},
		},
	},

	/** 断粮：黑色非锦囊当兵粮；距离2可用 */
	sja_duanliang: {
		audio: "duanliang1",
		group: ["sja_duanliang_view", "sja_duanliang_range"],
		ai: { threaten: 1.2 },
		subSkill: {
			view: {
				audio: "duanliang1",
				enable: "chooseToUse",
				filterCard(card) {
					return get.color(card) === "black" && get.type(card) !== "trick" && get.type(card) !== "delay";
				},
				filter(event, player) {
					return player.countCards("hes", card => get.color(card) === "black" && get.type(card) !== "trick" && get.type(card) !== "delay");
				},
				position: "hes",
				viewAs: { name: "bingliang" },
				prompt: "将一张黑色非锦囊牌当兵粮寸断使用",
				check(card) {
					return 6 - get.value(card);
				},
				ai: { order: 9 },
			},
			range: {
				mod: {
					targetInRange(card, player, target) {
						if (card.name === "bingliang" && get.distance(player, target) <= 2) {
							return true;
						}
					},
				},
			},
		},
	},

	/** 截辎：其他角色非因兵粮跳过摸牌后摸一张 */
	sja_jiezi: {
		audio: "jiezi",
		trigger: { global: ["phaseDrawSkipped", "phaseDrawCancelled"] },
		forced: true,
		filter(event, player) {
			if (event.player === player) {
				return false;
			}
			// 因兵粮寸断/断粮跳过则不触发
			if (event.getParent?.("bingliang") || event.getParent?.("sja_duanliang_view")) {
				return false;
			}
			if (event.relatedCard?.name === "bingliang" || event.card?.name === "bingliang") {
				return false;
			}
			return true;
		},
		async content(event, trigger, player) {
			await player.draw();
		},
	},
};
