import { lib, game, ui, get, _status } from "noname";

/**
 * 双将暗三三 · 专属武将技能（分批接入）
 * 文案以腾讯文档「英雄图鉴」为准
 */
lib.dynamicTranslate ??= {};
lib.dynamicTranslate.sja_kunfen = player =>
	player.storage.sja_kunfen
		? "结束阶段，你可以失去1点体力，然后摸两张牌。"
		: "锁定技，结束阶段，你失去1点体力，然后摸两张牌。";

export default {
	/** 观星：结束阶段观星；若全部置于牌堆底，可再发动一次 */
	sja_guanxing: {
		audio: ["guanxing1.mp3", "guanxing2.mp3"],
		trigger: { player: "phaseJieshuBegin" },
		frequent: true,
		preHidden: true,
		async content(event, trigger, player) {
			const doGuanxing = async () => {
				const num = Math.min(5, game.countPlayer());
				const result = await player.chooseToGuanxing(num).set("prompt", "观星：点击或拖动将牌移动到牌堆顶或牌堆底").forResult();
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
		audio: ["kongcheng11.mp3", "kongcheng12.mp3"],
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
		audio: ["kongcheng11.mp3", "kongcheng12.mp3"],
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
		audio: ["luoshen1.mp3", "luoshen2.mp3"],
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
		audio: ["qingguo1.mp3", "qingguo2.mp3"],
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
		audio: ["jieyin1.mp3", "jieyin2.mp3"],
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
		audio: ["xiaoji1.mp3", "xiaoji2.mp3"],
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
		audio: ["paoxiao1.mp3", "paoxiao2.mp3"],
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
		audio: ["jianxiong1.mp3", "jianxiong2.mp3"],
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
		audio: ["hujia1.mp3", "hujia2.mp3"],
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
		audio: ["qixi1.mp3", "qixi2.mp3"],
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
					.set("prompt", `奇袭：请选择一个花色（${get.translation(player)}手牌中数量最多的花色为正确）`)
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
		audio: ["fenwei1.mp3", "fenwei2.mp3"],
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
		audio: ["qianxun1.mp3", "qianxun2.mp3"],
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
		audio: ["lianying1.mp3", "lianying2.mp3"],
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

	/**
	 * 龙胆：闪当杀 / 杀当闪
	 * 覆盖出牌、被杀用闪、决斗打出杀、以及其它要求使用/打出杀或闪的响应
	 */
	sja_longdan: {
		audio: ["longdan_sha1.mp3", "longdan_sha2.mp3"],
		group: ["sja_longdan_sha", "sja_longdan_shan"],
		subSkill: {
			sha: {
				audio: ["longdan_sha1.mp3", "longdan_sha2.mp3"],
				enable: ["chooseToUse", "chooseToRespond"],
				filter(event, player) {
					if (!player.countCards("hs", card => get.name(card) === "shan")) {
						return false;
					}
					return event.filterCard?.(get.autoViewAs({ name: "sha" }, "unsure"), player, event);
				},
				filterCard(card) {
					return get.name(card) === "shan";
				},
				viewAs: { name: "sha" },
				viewAsFilter(player) {
					return player.countCards("hs", card => get.name(card) === "shan") > 0;
				},
				position: "hs",
				prompt: "将一张【闪】当【杀】使用或打出",
				check() {
					return 1;
				},
				ai: {
					respondSha: true,
					skillTagFilter(player, tag, arg) {
						if (!player.countCards("hs", card => get.name(card) === "shan")) {
							return false;
						}
					},
					order() {
						return get.order({ name: "sha" }) + 0.1;
					},
					useful: -1,
					value: -1,
				},
			},
			shan: {
				audio: ["longdan_sha1.mp3", "longdan_sha2.mp3"],
				enable: ["chooseToUse", "chooseToRespond"],
				filter(event, player) {
					if (!player.countCards("hs", card => get.name(card) === "sha")) {
						return false;
					}
					return event.filterCard?.(get.autoViewAs({ name: "shan" }, "unsure"), player, event);
				},
				filterCard(card) {
					return get.name(card) === "sha";
				},
				viewAs: { name: "shan" },
				viewAsFilter(player) {
					return player.countCards("hs", card => get.name(card) === "sha") > 0;
				},
				position: "hs",
				prompt: "将一张【杀】当【闪】使用或打出",
				check() {
					return 1;
				},
				ai: {
					respondShan: true,
					skillTagFilter(player, tag, arg) {
						if (!player.countCards("hs", card => get.name(card) === "sha")) {
							return false;
						}
					},
					order: 4,
					useful: -1,
					value: -1,
				},
			},
		},
	},

	/**
	 * 涯角：回合外使用或打出手牌时，亮出牌堆顶一张牌；
	 * 类别相同可交给一名角色，不同则可弃置
	 */
	sja_yajiao: {
		audio: ["reyajiao1.mp3", "reyajiao2.mp3"],
		trigger: { player: ["useCard", "respond"] },
		filter(event, player) {
			if (player === _status.currentPhase) {
				return false;
			}
			return Array.isArray(event.cards) && event.cards.length > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("sja_yajiao"))
				.set("frequentSkill", "sja_yajiao")
				.forResult();
		},
		async content(event, trigger, player) {
			const cards = get.cards(1);
			if (!cards.length) {
				return;
			}
			const card = cards[0];
			await game.cardsGotoOrdering(card);
			await player.showCards(card, "涯角");
			const same = get.type(card, "trick") === get.type(trigger.card, "trick");
			if (same) {
				const result = await player
					.chooseTarget(`涯角：选择获得${get.translation(card)}的角色`)
					.set("ai", target => {
						const p = get.player();
						const c = get.event().cardx;
						const att = get.attitude(p, target);
						if (c?.name === "du") {
							return -att;
						}
						if (att > 0) {
							return att + Math.max(0, 5 - target.countCards("h"));
						}
						return att;
					})
					.set("cardx", card)
					.forResult();
				if (result?.bool && result.targets?.[0]) {
					await result.targets[0].gain(card, "gain2");
				} else {
					await game.cardsDiscard(card);
				}
			} else {
				const result = await player.chooseBool(`涯角：是否弃置${get.translation(card)}？`).set("choice", true).forResult();
				if (result?.bool) {
					await game.cardsDiscard(card);
				} else {
					await game.cardsGotoPile(card, "insert");
				}
			}
		},
	},

	/** 天妒 */
	sja_tiandu: {
		audio: ["tiandu1.mp3", "tiandu2.mp3"],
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
		audio: ["yiji1.mp3", "yiji2.mp3"],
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
		audio: ["reganglie1.mp3", "reganglie2.mp3"],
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
			const result = await player.judge(card => (get.color(card) === "red" ? 1 : 0)).forResult();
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
		audio: ["qingjian1.mp3", "qingjian2.mp3"],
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
		audio: ["rende1.mp3", "rende2.mp3"],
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
		audio: ["wusheng1.mp3", "wusheng2.mp3"],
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
		audio: ["danji1.mp3", "danji2.mp3"],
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
		audio: false,
		locked: true,
		mod: {
			globalFrom(from, to, distance) {
				return distance - 1;
			},
		},
	},

	/** 怒斩 */
	sja_nuzhan: {
		audio: false,
		forced: true,
		locked: true,
		group: ["sja_nuzhan_trick", "sja_nuzhan_equip"],
		subSkill: {
			trick: {
				trigger: { player: "useCard1" },
				forced: true,
				popup: false,
				filter(event) {
					return event.card?.name === "sha" && event.addCount !== false && event.cards?.length === 1 && get.type(event.cards[0], "trick") === "trick";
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
				audio: false,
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
		audio: ["reyingzi1.mp3", "reyingzi2.mp3"],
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
	 * 反间：出牌阶段限一次，交给一名角色一张牌，令其选择：
	 * 1.弃置与此牌花色相同的所有牌；2.你对其造成1点伤害
	 */
	sja_fanjian: {
		audio: ["fanjian1.mp3", "fanjian2.mp3"],
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.countCards("he") > 0;
		},
		filterCard: true,
		position: "he",
		filterTarget(card, player, target) {
			return player !== target;
		},
		discard: false,
		lose: false,
		delay: false,
		check(card) {
			return 6 - get.value(card);
		},
		async content(event, trigger, player) {
			const card = event.cards[0];
			const target = event.target;
			await player.give(card, target);
			const suit = get.suit(card, false);
			const result = await target
				.chooseControl("弃置同花色", "受到伤害")
				.set("prompt", `反间：弃置所有${get.translation(suit)}牌，或受到${get.translation(player)}造成的1点伤害`)
				.set("ai", () => {
					const t = get.player();
					const p = get.event().sourcex;
					const s = get.event().suitx;
					const cards = t.getCards("he", c => get.suit(c) === s && lib.filter.cardDiscardable(c, t));
					const dmg = get.damageEffect(t, p, t);
					if (dmg >= 0) {
						return "受到伤害";
					}
					const value = cards.reduce((sum, c) => sum + get.value(c), 0);
					if (t.hp <= 1) {
						return "弃置同花色";
					}
					if (value >= 7 || cards.length >= 3) {
						return "受到伤害";
					}
					return "弃置同花色";
				})
				.set("sourcex", player)
				.set("suitx", suit)
				.forResult();
			if (result?.control === "受到伤害") {
				await target.damage();
			} else {
				const toDiscard = target.getCards("he", c => get.suit(c) === suit && lib.filter.cardDiscardable(c, target));
				if (toDiscard.length) {
					await target.discard(toDiscard);
				}
			}
		},
		ai: {
			order: 8,
			result: {
				target(player, target) {
					return get.damageEffect(target, player, target) >= 0 ? 0 : -1.5;
				},
			},
		},
	},

	/** 无双 */
	sja_wushuang: {
		audio: ["wushuang1.mp3", "wushuang2.mp3"],
		forced: true,
		locked: true,
		group: ["sja_wushuang_sha", "sja_wushuang_juedou", "sja_wushuang_extra"],
		subSkill: {
			sha: {
				audio: ["wushuang1.mp3", "wushuang2.mp3"],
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
				audio: ["wushuang1.mp3", "wushuang2.mp3"],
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
		audio: false,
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
		audio: ["fankui1.mp3", "fankui2.mp3"],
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
		audio: ["guicai1.mp3", "guicai2.mp3"],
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
			const result = await player.judge(card => (get.suit(card) === "heart" ? 1.5 : -1.5)).forResult();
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
		audio: ["luoying1.mp3", "luoying2.mp3"],
		group: ["sja_luoying_discard", "sja_luoying_judge"],
		subfrequent: ["judge"],
		subSkill: {
			discard: {
				audio: ["luoying1.mp3", "luoying2.mp3"],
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
					return cards.some(card => card.original !== "j" && get.suit(card, event.player) === "club" && get.position(card, true) === "d");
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
					const cards = cards2.filter(card => card.original !== "j" && get.suit(card, trigger.player) === "club" && get.position(card, true) === "d");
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
				audio: ["luoying1.mp3", "luoying2.mp3"],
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
		audio: ["jiushi11.mp3", "jiushi12.mp3"],
		group: ["sja_jiushi_use", "sja_jiushi_turn"],
		subSkill: {
			use: {
				audio: ["jiushi11.mp3", "jiushi12.mp3"],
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
				audio: ["jiushi11.mp3", "jiushi12.mp3"],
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
		audio: ["tianyi1.mp3", "tianyi2.mp3"],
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
		audio: ["hanzhan1.mp3", "hanzhan2.mp3"],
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
			const targets = player === trigger.player ? (trigger.targets ? trigger.targets.slice(0) : [trigger.target]) : [trigger.player];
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
				audio: ["hanzhan1.mp3", "hanzhan2.mp3"],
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
		audio: ["sanyao1.mp3", "sanyao2.mp3"],
		enable: "phaseUse",
		filter(event, player) {
			return player.countCards("he") > 0 && player.getStorage("sja_sanyao_used").length < 2;
		},
		chooseButton: {
			dialog() {
				const list = ["选择手牌数最多的一名角色", "选择体力值最大的一名角色"];
				const choiceList = ui.create.dialog("散谣：请选择一项", "forcebutton", "hidden");
				choiceList.add([list.map((item, i) => [i, item]), "textbutton"]);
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
					audio: ["sanyao1.mp3", "sanyao2.mp3"],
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
		audio: ["zhiman1.mp3", "zhiman2.mp3"],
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
		audio: ["mingce1.mp3", "mingce2.mp3"],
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
		audio: ["zhichi1.mp3", "zhichi2.mp3"],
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
				audio: ["zhichi1.mp3", "zhichi2.mp3"],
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
		audio: ["qice1.mp3", "qice2.mp3"],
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
					audio: ["qice1.mp3", "qice2.mp3"],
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
		audio: ["zhiyu1.mp3", "zhiyu2.mp3"],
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
		audio: ["quhu1.mp3", "quhu2.mp3"],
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
					if (game.hasPlayer(current => current !== target && current !== player && target.inRange(current) && get.damageEffect(current, target, player) > 0)) {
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
		audio: ["jieming1.mp3", "jieming2.mp3"],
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
		audio: ["liegong1.mp3", "liegong2.mp3"],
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
				return arg?.target && arg?.card?.name === "sha" && get.attitude(player, arg.target) <= 0 && player.countCards("h") >= arg.target.countCards("h");
			},
		},
	},

	/**
	 * 国色：出牌阶段限一次，选择一项：
	 * 1.将一张♦牌当【乐不思蜀】使用；
	 * 2.弃置一张♦牌并弃置场上的一张【乐不思蜀】。
	 * 若如此做，你摸一张牌。
	 */
	sja_guose: {
		audio: ["guose1.mp3", "guose2.mp3"],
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
		selectTarget: 1,
		filterTarget(card, player, target) {
			const diamond = ui.selected.cards[0];
			if (!diamond) {
				return false;
			}
			if (get.position(diamond) !== "s" && lib.filter.cardDiscardable(diamond, player, "sja_guose") && target.hasJudge("lebu")) {
				return true;
			}
			if (player === target) {
				return false;
			}
			if (!game.checkMod(diamond, player, "unchanged", "cardEnabled2", player)) {
				return false;
			}
			return player.canUse({ name: "lebu", cards: [diamond] }, target);
		},
		check(card) {
			return 7 - get.value(card);
		},
		async content(event, trigger, player) {
			const { target, cards } = event;
			if (target.hasJudge("lebu")) {
				await player.discard(cards);
				const lebu = target.getJudge("lebu");
				if (lebu) {
					await target.discard(lebu);
				}
			} else {
				await player.useCard({ name: "lebu" }, cards, target).set("audio", false);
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

	/**
	 * 安娴：
	 * ①使用【杀】造成伤害时可防止，令其弃一张手牌，你摸一张牌；
	 * ②成为其他角色【杀】的目标时可弃一张手牌令此【杀】对你无效，其摸一张牌。
	 */
	sja_anxian: {
		audio: ["anxian1.mp3", "anxian2.mp3"],
		group: ["sja_anxian_source", "sja_anxian_target"],
		subSkill: {
			source: {
				audio: ["anxian1.mp3", "anxian2.mp3"],
				trigger: { source: "damageBegin2" },
				filter(event) {
					return event.card && get.name(event.card) === "sha";
				},
				logTarget: "player",
				async cost(event, trigger, player) {
					event.result = await player
						.chooseBool(get.prompt2("sja_anxian", trigger.player))
						.set("choice", get.damageEffect(trigger.player, player, player) <= 0)
						.forResult();
				},
				async content(event, trigger, player) {
					trigger.cancel();
					if (trigger.player.countCards("h") > 0) {
						await trigger.player.chooseToDiscard("h", true);
					}
					await player.draw();
				},
			},
			target: {
				audio: ["anxian1.mp3", "anxian2.mp3"],
				trigger: { target: "useCardToTargeted" },
				filter(event, player) {
					return event.card && get.name(event.card) === "sha" && event.player !== player && player.countCards("h") > 0;
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseToDiscard("h", get.prompt2("sja_anxian"), "弃置一张手牌，令此【杀】对你无效，然后其摸一张牌")
						.set("ai", card => {
							const p = get.player();
							const source = get.event().getTrigger().player;
							if (get.attitude(p, source) > 0) {
								return 9 - get.value(card);
							}
							if (p.countCards("h", { name: "shan" })) {
								return -1;
							}
							return 7 - get.value(card);
						})
						.forResult();
				},
				async content(event, trigger, player) {
					const evt = trigger.getParent();
					if (evt) {
						if (!Array.isArray(evt.excluded)) {
							evt.excluded = [];
						}
						evt.excluded.add(player);
					}
					await trigger.player.draw();
				},
			},
		},
	},

	/** 离间：弃牌令一名角色对另一男性使用决斗 */
	sja_lijian: {
		audio: ["lijian1.mp3", "lijian2.mp3"],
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
		audio: ["biyue1.mp3", "biyue2.mp3"],
		trigger: { player: "phaseJieshuBegin" },
		frequent: true,
		async content(event, trigger, player) {
			await player.draw(player.countCards("h") ? 1 : 2);
		},
	},

	/** 裸衣：亮顶3；可跳过摸牌获基本/武器/决斗，下回合前杀/决斗伤害+1 */
	sja_luoyi: {
		audio: ["luoyi1.mp3", "luoyi2.mp3"],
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
		audio: ["zhiheng1.mp3", "zhiheng2.mp3"],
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
		audio: ["tieji1.mp3", "tieji2.mp3"],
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
			const result = await player.judge(card => (get.color(card) === "red" ? 2 : -0.5)).forResult();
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
		audio: ["haoshi1.mp3", "haoshi2.mp3"],
		trigger: { player: "phaseDrawBegin2" },
		filter(event) {
			return !event.numFixed;
		},
		preHidden: true,
		check(event, player) {
			return player.countCards("h") + 2 + event.num <= 5 || game.hasPlayer(target => player !== target && !game.hasPlayer(current => current !== player && current !== target && current.countCards("h") < target.countCards("h")) && get.attitude(player, target) > 0);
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
		audio: ["dimeng1.mp3", "dimeng2.mp3"],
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
		audio: ["wansha1.mp3", "wansha2.mp3"],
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
						if (card.name === "tao" && _status.currentPhase?.isIn() && _status.currentPhase.hasSkill("sja_wansha") && _status.currentPhase !== player && !player.isDying()) {
							return false;
						}
					},
					cardEnabled(card, player) {
						if (card.name === "tao" && _status.currentPhase?.isIn() && _status.currentPhase.hasSkill("sja_wansha") && _status.currentPhase !== player && !player.isDying()) {
							return false;
						}
					},
				},
			},
		},
	},

	/** 乱武：限定；其他角色对最近目标出杀否则失体力 */
	sja_luanwu: {
		audio: ["luanwu1.mp3", "luanwu2.mp3"],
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
						if (dist > 1 && game.hasPlayer(current => current !== player && get.distance(player, current) < dist)) {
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
		audio: ["weimu1.mp3", "weimu2.mp3"],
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
		audio: ["qiangxi1.mp3", "qiangxi2.mp3"],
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
		audio: ["olninge1.mp3", "olninge2.mp3"],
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
		audio: ["retuxi1.mp3", "retuxi2.mp3"],
		trigger: { player: "phaseDrawBegin2" },
		filter(event, player) {
			return event.num > 0 && !event.numFixed && game.hasPlayer(target => target.countCards("h") > 0 && player !== target);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt(event.skill), `获得至多${get.cnNumber(trigger.num)}名角色的各一张手牌，然后少摸等量的牌`, [1, trigger.num], (card, player, target) => target.countCards("h") > 0 && player !== target)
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
		audio: ["jizhi1.mp3", "jizhi2.mp3"],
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
		audio: false,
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
		audio: ["yinghun1.mp3", "yinghun2.mp3"],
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
		audio: ["repolu1.mp3"],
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
		audio: ["wulie1.mp3", "wulie2.mp3"],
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
		audio: ["lianhuan1.mp3", "lianhuan2.mp3"],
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
				audio: ["lianhuan1.mp3", "lianhuan2.mp3"],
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
					return event.card.name === "tiesuo" && player.storage.sja_lianhuan && game.hasPlayer(current => !event.targets.includes(current) && player.canUse(event.card, current));
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseTarget({
							prompt: get.prompt("sja_lianhuan_add"),
							prompt2: `为${get.translation(trigger.card)}额外指定任意个目标`,
							selectTarget: [1, Infinity],
							filterTarget: (card, player, target) => !_status.event.sourcex.includes(target) && player.canUse(_status.event.card, target),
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
		audio: ["niepan1.mp3", "niepan2.mp3"],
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
		audio: ["kuanggu1.mp3", "kuanggu2.mp3"],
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
		audio: ["qimou1.mp3", "qimou2.mp3"],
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
		audio: ["xingshang1.mp3", "xingshang2.mp3"],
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
		audio: ["fangzhu1.mp3", "fangzhu2.mp3"],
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
					.set("prompt", `弃置${get.cnNumber(num)}张牌并失去1点体力；或取消，摸${get.cnNumber(num)}张牌并将武将牌翻面`)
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
		audio: ["songwei21.mp3", "songwei22.mp3"],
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
		audio: ["keji1.mp3", "keji2.mp3"],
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
		audio: ["qinxue1.mp3", "qinxue2.mp3"],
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
		audio: ["gongxin1.mp3", "gongxin2.mp3"],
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
		audio: ["shensu11.mp3", "shensu12.mp3"],
		group: ["sja_shensu_judge", "sja_shensu_use", "sja_shensu_discard"],
		subSkill: {
			judge: {
				audio: ["shensu11.mp3", "shensu12.mp3"],
				trigger: { player: "phaseJudgeBefore" },
				async cost(event, trigger, player) {
					event.result = await player
						.chooseTarget(get.prompt("sja_shensu"), "跳过判定阶段和摸牌阶段，视为使用一张无距离限制的【杀】", (card, player, target) => player !== target && player.canUse({ name: "sha" }, target, false))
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
				audio: ["shensu11.mp3", "shensu12.mp3"],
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
				audio: ["shensu11.mp3", "shensu12.mp3"],
				trigger: { player: "phaseDiscardBefore" },
				async cost(event, trigger, player) {
					event.result = await player
						.chooseTarget(get.prompt("sja_shensu"), "跳过弃牌阶段并将武将牌翻面，视为使用一张无距离限制的【杀】", (card, player, target) => player !== target && player.canUse({ name: "sha" }, target, false))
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
		audio: ["huoshou11.mp3", "huoshou12.mp3"],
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
				audio: ["huoshou11.mp3", "huoshou12.mp3"],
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
				audio: ["huoshou11.mp3", "huoshou12.mp3"],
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
		audio: ["zaiqi1.mp3", "zaiqi2.mp3"],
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
			cards = (await player.showCards(cards, `${get.translation(player)}发动了【再起】`, true).forResult()).cards;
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
		audio: ["juxiang11.mp3", "juxiang12.mp3"],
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
				audio: ["juxiang11.mp3", "juxiang12.mp3"],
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
				audio: ["juxiang11.mp3", "juxiang12.mp3"],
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
		audio: ["lieren1.mp3", "lieren2.mp3"],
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
		audio: ["jiang1.mp3", "jiang2.mp3"],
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
		audio: ["hunzi1.mp3", "hunzi2.mp3"],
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
		audio: ["tuntian1.mp3", "tuntian2.mp3"],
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
		audio: ["zaoxian1.mp3", "zaoxian2.mp3"],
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
		audio: ["jixi1.mp3", "jixi2.mp3"],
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
					audio: ["jixi1.mp3", "jixi2.mp3"],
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
		audio: ["leiji1.mp3", "leiji2.mp3"],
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
		audio: ["guidao1.mp3", "guidao2.mp3"],
		trigger: { global: "judge" },
		filter(event, player) {
			return player.countCards("hes", { color: "black" }) > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseCard(`${get.translation(trigger.player)}的${trigger.judgestr || ""}判定为${get.translation(trigger.player.judging[0])}，${get.prompt(event.skill)}`, "hes", card => {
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
				})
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
				const cardx = trigger.player.judging[0];
				if (cardx.clone) {
					cardx.clone.classList.remove("thrownhighlight");
					game.broadcast(card => {
						if (card.clone) {
							card.clone.classList.remove("thrownhighlight");
						}
					}, cardx);
					game.addVideo("deletenode", player, get.cardsInfo([cardx.clone]));
				}
				// 鬼道是“替换”：获得原判定牌（区别于鬼才的“代替”弃置）
				await player.gain(cardx, "gain2");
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
		audio: ["xinjushou1.mp3", "xinjushou2.mp3"],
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
		audio: ["xinjiewei1.mp3", "xinjiewei2.mp3"],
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
				audio: ["xinjiewei1.mp3", "xinjiewei2.mp3"],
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
		audio: ["duanliang11.mp3", "duanliang12.mp3"],
		group: ["sja_duanliang_view", "sja_duanliang_range"],
		ai: { threaten: 1.2 },
		subSkill: {
			view: {
				audio: ["duanliang11.mp3", "duanliang12.mp3"],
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
		audio: ["jiezi1.mp3", "jiezi2.mp3"],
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

	/* ---------- 第10+11批 ---------- */

	/** 乱击：两张同花色手牌当万箭 */
	sja_luanji: {
		audio: ["luanji1.mp3", "luanji2.mp3"],
		enable: "phaseUse",
		position: "hs",
		viewAs: { name: "wanjian" },
		filterCard(card, player) {
			if (ui.selected.cards.length) {
				return get.suit(card) === get.suit(ui.selected.cards[0]);
			}
			return player.hasCard(c => c !== card && get.suit(c) === get.suit(card), "hs");
		},
		selectCard: 2,
		complexCard: true,
		check(card) {
			return 6 - get.value(card);
		},
		ai: {
			basic: { order: 8.5 },
		},
	},

	/** 血裔：锁定，手牌上限+2×其他群势力数（主公技文案，始终生效） */
	sja_xueyi: {
		audio: ["xueyi1.mp3", "xueyi2.mp3"],
		forced: true,
		locked: true,
		mod: {
			maxHandcard(player, num) {
				return num + 2 * game.countPlayer(current => current !== player && current.group === "qun");
			},
		},
	},

	/** 猛进：杀被闪后弃其一张牌 */
	sja_mengjin: {
		audio: ["mengjin1.mp3", "mengjin2.mp3"],
		trigger: { player: "shaMiss" },
		filter(event) {
			return event.target?.countCards("he") > 0;
		},
		check(event, player) {
			return get.attitude(player, event.target) < 0;
		},
		logTarget: "target",
		async content(event, trigger, player) {
			await player.discardPlayerCard("he", trigger.target, true);
		},
	},

	/**
	 * 化身：开局随机获得三张武将牌并亮出一张，获得其中一个技能，
	 * 性别与势力视为与该化身相同；回合开始/结束时可更改亮出的化身
	 */
	sja_huashen: {
		unique: true,
		audio: ["huashen21.mp3", "huashen22.mp3"],
		mark: true,
		trigger: {
			global: ["gameStart", "phaseBefore"],
			player: ["enterGame", "phaseBegin", "phaseEnd"],
		},
		filter(event, player, name) {
			if (event.name === "gameStart" || event.name === "enterGame") {
				return true;
			}
			if (event.name === "phase" && name === "phaseBefore") {
				return game.phaseNumber === 0 && !player.storage.sja_huashen?.current;
			}
			return player.storage.sja_huashen?.character?.length > 0;
		},
		async cost(event, trigger, player) {
			if (trigger.name === "gameStart" || trigger.name === "enterGame" || event.triggername === "phaseBefore") {
				event.result = { bool: true, cost_data: { setup: true } };
				return;
			}
			event.result = await player
				.chooseBool(get.prompt("sja_huashen"), "更改当前亮出的化身牌")
				.set("ai", () => Math.random() < 0.35)
				.forResult();
			if (event.result?.bool) {
				event.result.cost_data = { setup: false };
			}
		},
		async content(event, trigger, player) {
			lib.skill.sja_huashen.init(player, "sja_huashen");
			if (event.cost_data?.setup) {
				if (!player.storage.sja_huashen.character.length) {
					lib.skill.sja_huashen.addHuashens(player, 3);
				}
				if (player.storage.sja_huashen.current) {
					return;
				}
			}
			const storage = player.storage.sja_huashen;
			if (!storage?.character?.length) {
				return;
			}
			const chosen = await player
				.chooseButton(["化身：选择要亮出的武将牌", [storage.character, "character"]], true)
				.set("ai", button => {
					const skills = get.event().player.storage.sja_huashen.map[button.link] || [];
					return skills.reduce((n, sk) => n + (get.skillRank?.(sk, "in") || 1), Math.random());
				})
				.forResult();
			if (!chosen?.bool || !chosen.links?.length) {
				return;
			}
			const name = chosen.links[0];
			const skills = (storage.map[name] || lib.skill.sja_huashen.filterHuashenSkills(name, player)).slice();
			if (!skills.length) {
				game.log(player, "的化身牌", `#g${get.translation(name)}`, "没有可获得的技能");
				return;
			}
			let skill = skills[0];
			if (skills.length > 1) {
				const ctrl = await player
					.chooseControl(skills)
					.set("prompt", `化身：选择获得${get.translation(name)}的一个技能`)
					.set("ai", () => {
						const list = get.event().controls.slice();
						list.sort((a, b) => (get.skillRank?.(b, "in") || 0) - (get.skillRank?.(a, "in") || 0));
						return list[0];
					})
					.forResult();
				if (ctrl?.control && skills.includes(ctrl.control)) {
					skill = ctrl.control;
				}
			}
			const info = get.character(name);
			const old = storage.current;
			if (old !== name) {
				storage.current = name;
				game.broadcastAll(
					(p, character, prev) => {
						if (!Array.isArray(p.tempname)) {
							p.tempname = [];
						}
						if (prev) {
							p.tempname.remove(prev);
						}
						p.tempname.add(character);
						const sex = get.character(character)?.sex || lib.character[character]?.sex;
						if (sex && sex !== "unknown") {
							p.sex = sex;
						}
					},
					player,
					name,
					old
				);
				if (info?.sex && info.sex !== "unknown") {
					game.log(player, "将性别变为了", `#y${get.translation(info.sex)}性`);
				}
				if (info?.group && info.group !== "unknown" && player.group !== info.group) {
					await player.changeGroup(info.group);
				}
			}
			storage.current2 = skill;
			player.flashAvatar("sja_huashen", name);
			player.markSkill("sja_huashen");
			player.syncStorage("sja_huashen");
			player.updateMarks("sja_huashen");
			await player.addAdditionalSkills("sja_huashen", skill);
		},
		init(player, skill) {
			if (!player.storage[skill] || Array.isArray(player.storage[skill]) || typeof player.storage[skill] === "string") {
				player.storage[skill] = {
					character: [],
					map: {},
					current: null,
					current2: null,
				};
			}
		},
		onremove(player, skill) {
			const storage = player.storage[skill];
			if (storage?.character?.length) {
				if (!_status.characterlist) {
					_status.characterlist = [];
				}
				_status.characterlist.addArray(storage.character);
			}
			player.removeAdditionalSkills?.(skill);
			delete player.storage[skill];
		},
		banned: ["sja_zuoci", "zuoci", "re_zuoci", "old_zuoci", "ns_zuoci"],
		bannedSkills: ["sja_huashen", "sja_xinsheng", "huashen", "xinsheng", "rehuashen", "rexinsheng"],
		bannedType: ["Charlotte", "主公技", "觉醒技", "限定技", "隐匿技", "使命技"],
		filterHuashenSkills(name, player) {
			const info = get.character(name);
			const skills = (info?.skills || lib.character[name]?.skills || lib.character[name]?.[3] || []).slice();
			return skills.filter(sk => {
				if (!sk || !lib.skill[sk]) {
					return false;
				}
				if (lib.skill.sja_huashen.bannedSkills.includes(sk)) {
					return false;
				}
				const cats = get.skillCategoriesOf(sk, player) || [];
				return !cats.some(type => lib.skill.sja_huashen.bannedType.includes(type));
			});
		},
		ensureCharacterList() {
			if (!_status.characterlist) {
				_status.characterlist = [];
			}
			if (_status.characterlist.length) {
				return;
			}
			const used = new Set();
			for (const current of game.filterPlayer2?.() || game.players || []) {
				for (const n of get.nameList?.(current) || [current.name1, current.name2, current.name]) {
					if (n) {
						used.add(n);
					}
				}
			}
			const list = [];
			for (const name in lib.character) {
				if (!name.startsWith("sja_")) {
					continue;
				}
				if (used.has(name) || name.includes("zuoci") || lib.skill.sja_huashen.banned.includes(name)) {
					continue;
				}
				if (lib.filter.characterDisabled?.(name) || lib.filter.characterDisabled2?.(name)) {
					continue;
				}
				list.push(name);
			}
			_status.characterlist = list;
		},
		addHuashen(player) {
			lib.skill.sja_huashen.init(player, "sja_huashen");
			lib.skill.sja_huashen.ensureCharacterList();
			const list = _status.characterlist.slice().randomSort();
			for (const name of list) {
				if (!name || typeof name !== "string") {
					continue;
				}
				if (name.includes("zuoci") || lib.skill.sja_huashen.banned.includes(name)) {
					continue;
				}
				if (player.storage.sja_huashen.character.includes(name)) {
					continue;
				}
				if (get.is.double?.(name)) {
					continue;
				}
				const skills = lib.skill.sja_huashen.filterHuashenSkills(name, player);
				if (!skills.length) {
					continue;
				}
				player.storage.sja_huashen.character.push(name);
				player.storage.sja_huashen.map[name] = skills;
				_status.characterlist.remove(name);
				return name;
			}
			return null;
		},
		addHuashens(player, num) {
			const gained = [];
			for (let i = 0; i < num; i++) {
				const name = lib.skill.sja_huashen.addHuashen(player);
				if (name) {
					gained.push(name);
				}
			}
			if (gained.length) {
				player.markSkill("sja_huashen");
				player.syncStorage("sja_huashen");
				player.updateMarks("sja_huashen");
				game.log(player, "获得了", get.cnNumber(gained.length) + "张", "#g化身");
				lib.skill.sja_huashen.drawCharacter(player, gained);
			}
			return gained;
		},
		drawCharacter(player, list) {
			game.broadcastAll(
				(p, names) => {
					if (!p.isUnderControl?.(true)) {
						return;
					}
					const cards = [];
					for (const name of names) {
						const cardname = `huashen_card_${name}`;
						lib.card[cardname] = {
							fullimage: true,
							image: `character:${name}`,
						};
						lib.translate[cardname] = get.rawName2?.(name) || get.translation(name);
						cards.push(game.createCard(cardname, "", ""));
					}
					p.$draw(cards, "nobroadcast");
				},
				player,
				list
			);
		},
		intro: {
			onunmark(storage) {
				if (storage?.character?.length) {
					if (!_status.characterlist) {
						_status.characterlist = [];
					}
					_status.characterlist.addArray(storage.character);
					storage.character = [];
				}
			},
			mark(dialog, storage, player) {
				if (storage?.current) {
					dialog.addSmall([[storage.current], "character"]);
				}
				if (storage?.current2) {
					dialog.add(
						`<div><div class="skill">【${get.translation(
							storage.current2
						)}】</div><div>${get.skillInfoTranslation(storage.current2, player, false)}</div></div>`
					);
				}
				if (storage?.character?.length) {
					if (player.isUnderControl(true)) {
						dialog.addSmall([storage.character, "character"]);
					} else {
						dialog.addText(`共有${get.cnNumber(storage.character.length)}张“化身”`);
					}
				} else {
					return "没有化身";
				}
			},
			content(storage) {
				return `共有${get.cnNumber(storage?.character?.length || 0)}张“化身”`;
			},
			markcount(storage) {
				return storage?.character?.length || 0;
			},
		},
	},

	/** 新生：受到1点伤害后可获得一张新的化身牌 */
	sja_xinsheng: {
		audio: ["xinsheng1.mp3", "xinsheng2.mp3"],
		trigger: { player: "damageEnd" },
		filter(event, player) {
			// 暗将时化身在 hiddenSkills，需带 true 才能判定
			return event.num > 0 && player.hasSkill("sja_huashen", true);
		},
		getIndex(event) {
			return event.num || 1;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("sja_xinsheng"))
				.set("frequentSkill", "sja_xinsheng")
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			lib.skill.sja_huashen.addHuashens(player, 1);
		},
		ai: {
			combo: "sja_huashen",
			maixie: true,
			maixie_hp: true,
		},
	},

	/** 绝策：结束阶段对一名没有手牌的角色造成1伤 */
	sja_juece: {
		audio: ["juece1.mp3", "juece2.mp3"],
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			return game.hasPlayer(current => current.countCards("h") === 0);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), (card, player, target) => target.countCards("h") === 0)
				.set("ai", target => get.damageEffect(target, get.player(), get.player()))
				.forResult();
		},
		async content(event, trigger, player) {
			await event.targets[0].damage();
		},
	},

	/** 灭计：黑色普通锦囊唯一目标时可额外指定一个目标 */
	sja_mieji: {
		audio: ["mieji1.mp3", "mieji2.mp3"],
		trigger: { player: "useCard2" },
		filter(event, player) {
			if (get.type(event.card) !== "trick" || get.color(event.card) !== "black") {
				return false;
			}
			if (!event.targets || event.targets.length !== 1) {
				return false;
			}
			const info = get.info(event.card);
			if (info.allowMultiple === false || info.multitarget) {
				return false;
			}
			return game.hasPlayer(current => !event.targets.includes(current) && lib.filter.targetEnabled2(event.card, player, current) && lib.filter.targetInRange(event.card, player, current));
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt(event.skill), `为${get.translation(trigger.card)}增加一个额外目标`, (_card, player, target) => {
					const { cardx, targets } = get.event();
					if (targets.includes(target)) {
						return false;
					}
					return lib.filter.targetEnabled2(cardx, player, target) && lib.filter.targetInRange(cardx, player, target);
				})
				.set("cardx", trigger.card)
				.set("targets", trigger.targets)
				.set("ai", target => get.effect(target, get.event().cardx, get.player(), get.player()))
				.forResult();
		},
		async content(event, trigger, player) {
			trigger.targets.add(event.targets[0]);
		},
	},

	/** 焚城：限定技，其他角色弃X张（X=装备数且至少1）或受1点火伤 */
	sja_fencheng: {
		audio: ["xinfencheng1.mp3", "xinfencheng2.mp3"],
		skillAnimation: "epic",
		animationColor: "gray",
		enable: "phaseUse",
		limited: true,
		filterTarget(card, player, target) {
			return player !== target;
		},
		selectTarget: -1,
		multitarget: true,
		multiline: true,
		line: "fire",
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			const targets = event.targets.slice().sortBySeat(player);
			for (const target of targets) {
				if (!target.isIn()) {
					continue;
				}
				const num = Math.max(1, target.countCards("e"));
				const res = get.damageEffect(target, player, target, "fire");
				const result = await target
					.chooseToDiscard(`弃置${get.cnNumber(num)}张牌，或受到1点火焰伤害`, num, "he")
					.set("ai", card => {
						if (get.event().res >= 0) {
							return -1;
						}
						if (get.event().num > 2 && get.player().hp > 1) {
							return -1;
						}
						return get.position(card) === "e" ? 10 - get.value(card) : 6 - get.value(card);
					})
					.set("res", res)
					.set("num", num)
					.forResult();
				if (!result?.bool) {
					await target.damage("fire");
				}
			}
		},
		ai: {
			order: 1,
			result: {
				player(player) {
					let num = 0;
					for (const current of game.filterPlayer(c => c !== player)) {
						const att = get.attitude(player, current);
						const n = Math.max(1, current.countCards("e"));
						if (att < 0) {
							num += n;
						} else if (att > 0) {
							num -= n;
						}
					}
					return num - 2;
				},
			},
		},
	},

	/** 悲歌：有角色受杀伤害后弃牌判定 */
	sja_beige: {
		audio: ["beige1.mp3", "beige2.mp3"],
		trigger: { global: "damageEnd" },
		filter(event, player) {
			return event.card?.name === "sha" && event.source?.isIn() && event.player?.isIn() && player.countCards("he") > 0;
		},
		async cost(event, trigger, player) {
			const goon = get.attitude(player, trigger.player) > 0 && get.attitude(player, trigger.source) <= 0;
			event.result = await player
				.chooseToDiscard("he", get.prompt2(event.skill, trigger.player))
				.set("ai", card => (get.event().goon ? 8 - get.value(card) : 0))
				.set("goon", goon)
				.forResult();
		},
		async content(event, trigger, player) {
			const result = await trigger.player.judge().forResult();
			switch (result?.suit) {
				case "heart":
					await trigger.player.recover();
					break;
				case "diamond":
					await trigger.player.draw(2);
					break;
				case "club":
					if (trigger.source?.isIn()) {
						await trigger.source.chooseToDiscard("he", 2, true);
					}
					break;
				case "spade":
					if (trigger.source?.isIn()) {
						await trigger.source.turnOver();
					}
					break;
			}
		},
		ai: { expose: 0.3 },
	},

	/** 断肠：锁定技，死亡时令伤害来源失去所有技能 */
	sja_duanchang: {
		audio: ["duanchang1.mp3", "duanchang2.mp3"],
		trigger: { player: "die" },
		forced: true,
		forceDie: true,
		skillAnimation: true,
		animationColor: "gray",
		filter(event) {
			return event.source?.isIn();
		},
		logTarget: "source",
		async content(event, trigger, player) {
			trigger.source.clearSkills();
		},
		ai: {
			maixie_defend: true,
			threaten(player, target) {
				return target.hp === 1 ? 0.2 : 1.5;
			},
		},
	},

	/** 巧变：弃一张手牌跳过判定/摸牌/出牌/弃牌阶段 */
	sja_qiaobian: {
		audio: ["qiaobian1.mp3", "qiaobian2.mp3"],
		trigger: {
			player: ["phaseJudgeBefore", "phaseDrawBefore", "phaseUseBefore", "phaseDiscardBefore"],
		},
		filter(event, player) {
			return player.countCards("h") > 0;
		},
		async cost(event, trigger, player) {
			const names = { phaseJudge: "判定", phaseDraw: "摸牌", phaseUse: "出牌", phaseDiscard: "弃牌" };
			let str = `弃置一张手牌并跳过${names[trigger.name]}阶段`;
			if (trigger.name === "phaseDraw") {
				str += "，然后可以获得至多两名角色各一张手牌";
			}
			if (trigger.name === "phaseUse") {
				str += "，然后可以移动场上的一张牌";
			}
			let check = false;
			switch (trigger.name) {
				case "phaseJudge":
					check = player.countCards("j") > 0;
					break;
				case "phaseDraw":
					check = game.hasPlayer(c => c !== player && c.countCards("h") && get.attitude(player, c) < 0);
					break;
				case "phaseUse":
					check = player.canMoveCard(true);
					break;
				case "phaseDiscard":
					check = player.needsToDiscard();
					break;
			}
			event.result = await player
				.chooseToDiscard(get.prompt(event.skill), str, "h", lib.filter.cardDiscardable)
				.set("ai", card => (get.event().check ? 7 - get.value(card) : -1))
				.set("check", check)
				.forResult();
		},
		async content(event, trigger, player) {
			trigger.cancel();
			const names = { phaseJudge: "判定", phaseDraw: "摸牌", phaseUse: "出牌", phaseDiscard: "弃牌" };
			game.log(player, "跳过了", `#y${names[trigger.name]}阶段`);
			if (trigger.name === "phaseDraw") {
				const result = await player
					.chooseTarget([1, 2], "获得至多两名角色各一张手牌", (card, player, target) => target !== player && target.countCards("h"))
					.set("ai", target => 1 - get.attitude(get.player(), target))
					.forResult();
				if (result?.bool && result.targets?.length) {
					result.targets.sortBySeat();
					player.line(result.targets, "green");
					await player.gainMultiple(result.targets);
				}
			} else if (trigger.name === "phaseUse" && player.canMoveCard()) {
				await player.moveCard();
			}
		},
		ai: { threaten: 3 },
	},

	/** 双雄：放弃摸牌判定，本回合异色手牌当决斗并获得判定牌 */
	sja_shuangxiong: {
		audio: ["shuangxiong1.mp3", "shuangxiong2.mp3"],
		group: "sja_shuangxiong_judge",
		subSkill: {
			judge: {
				audio: ["shuangxiong1.mp3", "shuangxiong2.mp3"],
				trigger: { player: "phaseDrawBegin1" },
				filter(event) {
					return !event.numFixed;
				},
				check(event, player) {
					return player.countCards("h") > player.hp || player.countCards("h") > 3;
				},
				prompt2: () => "进行一次判定，本回合可以将一张与此牌颜色不同的手牌当作【决斗】使用",
				async content(event, trigger, player) {
					trigger.changeToZero();
					const judge = player.judge();
					judge.callback = async (ev, trig, p) => {
						await p.gain(ev.card, "gain2");
						p.addTempSkill("sja_shuangxiong_view");
						p.markAuto("sja_shuangxiong_view", [ev.judgeResult.color]);
					};
					await judge;
				},
			},
			view: {
				charlotte: true,
				onremove: true,
				audio: ["shuangxiong1.mp3", "shuangxiong2.mp3"],
				enable: "chooseToUse",
				viewAs: { name: "juedou" },
				position: "hs",
				viewAsFilter(player) {
					const colors = player.getStorage("sja_shuangxiong_view");
					return colors?.length && player.hasCard(card => !colors.includes(get.color(card)), "hs");
				},
				filterCard(card, player) {
					const colors = player.getStorage("sja_shuangxiong_view");
					return colors?.length && !colors.includes(get.color(card));
				},
				prompt() {
					const colors = _status.event.player.getStorage("sja_shuangxiong_view");
					return `将一张不为${colors.map(c => get.translation(c)).join("/")}的手牌当【决斗】使用`;
				},
				check(card) {
					const player = _status.event.player;
					return player.getUseValue(get.autoViewAs({ name: "juedou" }, [card])) - player.getUseValue(card, null, true);
				},
				ai: { order: 7 },
			},
		},
	},

	/** 不屈：濒死亮牌堆顶作创；点数重复则弃此创失败，否则回至1；手牌上限=创数 */
	sja_buqu: {
		audio: ["buqu1.mp3", "buqu2.mp3"],
		trigger: { player: "chooseToUseBefore" },
		forced: true,
		filter(event, player) {
			return event.type === "dying" && player.isDying() && event.dying === player && !event.getParent()._sja_buqu;
		},
		marktext: "创",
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
		mod: {
			maxHandcardBase(player, num) {
				const n = player.getExpansions("sja_buqu").length;
				return n > 0 ? n : num;
			},
		},
		async content(event, trigger, player) {
			trigger.getParent()._sja_buqu = true;
			const [card] = get.cards();
			if (!card) {
				return;
			}
			const next = player.addToExpansion(card, "gain2");
			next.gaintag.add("sja_buqu");
			await next;
			const cards = player.getExpansions("sja_buqu");
			const num = get.number(card);
			await player.showCards(cards, "不屈");
			if (cards.some(c => c !== card && get.number(c) === num)) {
				await player.loseToDiscardpile(card);
				return;
			}
			trigger.cancel();
			trigger.result = { bool: true };
			if (player.hp <= 0) {
				await player.recover(1 - player.hp);
			}
		},
		ai: {
			save: true,
			skillTagFilter(player, tag, target) {
				if (player !== target) {
					return false;
				}
			},
		},
	},

	/** 奋激：因弃置失手牌后若其没手牌，可失去1体力令其摸两张 */
	sja_fenji: {
		audio: ["fenji1.mp3", "fenji2.mp3"],
		trigger: { global: ["loseAfter", "loseAsyncAfter"] },
		filter(event, player) {
			if (event.type !== "discard") {
				return false;
			}
			return game.hasPlayer(current => {
				const evt = event.getl(current);
				return evt?.hs?.length > 0 && current.isIn() && !current.countCards("h");
			});
		},
		getIndex(event) {
			return game.filterPlayer(current => {
				const evt = event.getl(current);
				return evt?.hs?.length > 0 && current.isIn() && !current.countCards("h");
			});
		},
		logTarget: (event, player, triggername, target) => target,
		check(event, player, triggername, target) {
			if (get.attitude(player, target) <= 0) {
				return false;
			}
			return 2 * get.effect(target, { name: "draw" }, player, player) + get.effect(player, { name: "losehp" }, player, player) > 0;
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			await player.loseHp();
			if (target?.isIn()) {
				await target.draw(2);
			}
		},
	},

	/**
	 * 困奋：结束阶段失去1点体力并摸两张牌。
	 * 觉醒前锁定技；觉醒后改为可选。
	 */
	sja_kunfen: {
		audio: ["kunfen1.mp3", "kunfen2.mp3"],
		trigger: { player: "phaseJieshuBegin" },
		locked(skill, player) {
			return !player?.storage?.sja_kunfen;
		},
		direct: true,
		async content(event, trigger, player) {
			let result;
			if (player.storage.sja_kunfen) {
				result = await player
					.chooseBool(get.prompt("sja_kunfen"), "失去1点体力，然后摸两张牌")
					.set("ai", () => {
						const p = get.player();
						if (p.hp > 3) {
							return true;
						}
						if (p.hp === 3 && p.countCards("h") < 3) {
							return true;
						}
						if (p.hp === 2 && !p.countCards("h")) {
							return true;
						}
						return false;
					})
					.forResult();
			} else {
				result = { bool: true };
			}
			if (result?.bool) {
				player.logSkill("sja_kunfen");
				await player.loseHp();
				await player.draw(2);
			}
		},
		ai: { threaten: 1.5 },
	},

	/**
	 * 逢亮：觉醒技，进入濒死时减1上限、回复至2体力，
	 * 获得挑衅、修改困奋，并变更为蜀势力
	 */
	sja_fengliang: {
		audio: ["fengliang1.mp3", "fengliang2.mp3"],
		skillAnimation: true,
		animationColor: "thunder",
		juexingji: true,
		derivation: "sja_tiaoxin",
		trigger: { player: "dying" },
		forced: true,
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			await player.loseMaxHp();
			if (player.hp < 2) {
				await player.recover(2 - player.hp);
			}
			player.storage.sja_kunfen = true;
			await player.addSkills("sja_tiaoxin");
			if (player.group !== "shu") {
				await player.changeGroup("shu");
			}
		},
	},

	/**
	 * 挑衅：出牌阶段限一次，令你在其攻击范围内的角色对你用杀；
	 * 除非此杀对你造成伤害，否则弃置其一张牌，并将本阶段可用次数改为两次
	 */
	sja_tiaoxin: {
		audio: ["tiaoxin1.mp3", "tiaoxin2.mp3"],
		enable: "phaseUse",
		usable(skill, player) {
			return 1 + (player.hasSkill(`${skill}_rewrite`, null, null, false) ? 1 : 0);
		},
		filter(event, player) {
			return game.hasPlayer(target => lib.skill.sja_tiaoxin.filterTarget(null, player, target));
		},
		filterTarget(card, player, target) {
			return target !== player && target.inRange(player);
		},
		async content(event, trigger, player) {
			const { target } = event;
			const result = await target
				.chooseToUse(
					function (card, player, event) {
						if (get.name(card) !== "sha") {
							return false;
						}
						return lib.filter.filterCard.apply(this, arguments);
					},
					`挑衅：对${get.translation(player)}使用一张【杀】，或令其弃置你的一张牌`
				)
				.set("targetRequired", true)
				.set("complexSelect", true)
				.set("complexTarget", true)
				.set("filterTarget", function (card, player, target) {
					if (target !== _status.event.sourcex && !ui.selected.targets.includes(_status.event.sourcex)) {
						return false;
					}
					return lib.filter.filterTarget.apply(this, arguments);
				})
				.set("sourcex", player)
				.forResult();
			const damaged = player.hasHistory(
				"damage",
				evt => evt.getParent()?.type === "card" && evt.getParent(4) === event
			);
			if (!result?.bool || !damaged) {
				if (target.countDiscardableCards(player, "he") > 0) {
					await player.discardPlayerCard(target, "he", true).set("boolline", true);
				}
				player.addTempSkill(`${event.name}_rewrite`, "phaseUseEnd");
			}
		},
		ai: {
			order: 4,
			expose: 0.2,
			result: {
				target: -1,
				player(player, target) {
					if (!target.countCards("h")) {
						return 0;
					}
					if (player.hp <= 2) {
						return -2;
					}
					return -0.5;
				},
			},
			threaten: 1.1,
		},
		subSkill: { rewrite: { charlotte: true } },
	},

	/** 无言：锁定技，你使用的锦囊与你成为锦囊目标均不造成伤害 */
	sja_wuyan: {
		audio: ["wuyan1.mp3", "wuyan2.mp3"],
		trigger: { source: "damageBegin2", player: "damageBegin4" },
		forced: true,
		filter(event) {
			return get.type(event.card, "trick") === "trick";
		},
		async content(event, trigger, player) {
			trigger.cancel();
		},
		ai: {
			notrick: true,
			notricksource: true,
			effect: {
				target(card) {
					if (get.type(card) === "trick" && get.tag(card, "damage")) {
						return "zeroplayertarget";
					}
				},
				player(card) {
					if (get.type(card) === "trick" && get.tag(card, "damage")) {
						return "zeroplayertarget";
					}
				},
			},
		},
	},

	/** 举荐：结束阶段弃非基本牌，令一名角色摸X并可回复（X=其已损失体力且至少1） */
	sja_jujian: {
		audio: ["xinjujian1.mp3", "xinjujian2.mp3"],
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			return player.countCards("he", card => get.type(card) !== "basic") > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseCardTarget({
					prompt: get.prompt2(event.skill),
					filterCard(card, player) {
						return get.type(card) !== "basic" && lib.filter.cardDiscardable(card, player);
					},
					position: "he",
					filterTarget: true,
					ai1(card) {
						return 8 - get.value(card);
					},
					ai2(target) {
						const att = get.attitude(get.player(), target);
						const x = Math.max(1, target.getDamagedHp());
						return att * (x + (target.isDamaged() ? 2 : 0));
					},
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			await player.discard(event.cards);
			const x = Math.max(1, target.getDamagedHp());
			await target.draw(x);
			if (target.isDamaged()) {
				await target.recover();
			}
		},
		ai: { expose: 0.2, threaten: 1.2 },
	},

	/* ---------- 刘禅～曹洪缺技能 + 末批武将技能 ---------- */

	/** 享乐：成为杀目标后，来源须弃基本牌否则杀无效 */
	sja_xiangle: {
		audio: ["xiangle1.mp3", "xiangle2.mp3"],
		trigger: { target: "useCardToTargeted" },
		forced: true,
		locked: true,
		filter(event) {
			return event.card?.name === "sha";
		},
		async content(event, trigger, player) {
			const eff = get.effect(player, trigger.card, trigger.player, trigger.player);
			const result = await trigger.player
				.chooseToDiscard(`享乐：弃置一张基本牌，否则【杀】对${get.translation(player)}无效`, card => get.type(card) === "basic")
				.set("ai", card => (_status.event.eff > 0 ? 10 - get.value(card) : 0))
				.set("eff", eff)
				.forResult();
			if (!result?.bool) {
				trigger.getParent().excluded.add(player);
			}
		},
		ai: {
			effect: {
				target(card, player, target) {
					if (card.name === "sha" && get.attitude(player, target) < 0) {
						const bs = player.getCards("h", { type: "basic" }).filter(c => c !== card && !card.cards?.includes(c));
						if (!bs.length) {
							return "zerotarget";
						}
					}
				},
			},
		},
	},

	/** 放权：可跳过出牌阶段；回合结束弃一手牌令他人额外回合 */
	sja_fangquan: {
		audio: ["fangquan1.mp3", "fangquan2.mp3"],
		trigger: { player: "phaseUseBefore" },
		filter(event, player) {
			return !player.hasSkill("sja_fangquan_turn");
		},
		async cost(event, trigger, player) {
			event.result = await player.chooseBool(get.prompt2(event.skill)).forResult();
		},
		async content(event, trigger, player) {
			trigger.cancel();
			player.addTempSkill("sja_fangquan_delay");
		},
		subSkill: {
			delay: {
				trigger: { player: "phaseEnd" },
				charlotte: true,
				forced: true,
				popup: false,
				async content(event, trigger, player) {
					const discard = await player
						.chooseToDiscard("是否弃置一张手牌并令一名其他角色进行一个额外回合？")
						.set("ai", card => 20 - get.value(card))
						.forResult();
					if (!discard?.bool) {
						return;
					}
					const choose = await player
						.chooseTarget(true, "请选择进行额外回合的目标角色", lib.filter.notMe)
						.set("ai", target => {
							const p = get.player();
							if (target.hasJudge("lebu") || get.attitude(p, target) <= 0) {
								return -1;
							}
							return get.threaten(target);
						})
						.forResult();
					if (!choose?.bool || !choose.targets?.length) {
						return;
					}
					const target = choose.targets[0];
					player.logSkill("sja_fangquan", target);
					target.addTempSkill("sja_fangquan_turn", { player: ["phaseAfter", "phaseCancelled"] });
					if (typeof target.insertPhase === "function") {
						target.insertPhase();
					} else {
						target.storage.sja_fangquan_insert = true;
					}
				},
			},
			turn: {
				charlotte: true,
				onremove: true,
			},
		},
	},

	/** 若愚：主公觉醒；体力唯一最少时减上限、回满、摸2、获激将 */
	sja_ruoyu: {
		audio: ["ruoyu1.mp3", "ruoyu2.mp3"],
		skillAnimation: true,
		animationColor: "fire",
		juexingji: true,
		zhuSkill: true,
		derivation: "sja_jijiang",
		trigger: { player: "phaseZhunbeiBegin" },
		forced: true,
		filter(event, player) {
			return !game.hasPlayer(current => current !== player && current.hp <= player.hp);
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			await player.loseMaxHp();
			if (player.isDamaged()) {
				await player.recover(player.maxHp - player.hp);
			}
			await player.draw(2);
			await player.addSkills("sja_jijiang");
		},
	},

	/** 激将：需要杀时令其他蜀势力替你出杀 */
	sja_jijiang: {
		audio: ["jijiang11.mp3", "jijiang12.mp3"],
		zhuSkill: true,
		trigger: { player: ["chooseToRespondBefore", "chooseToUseBefore"] },
		filter(event, player) {
			if (event.responded || player.storage.sja_jijianging) {
				return false;
			}
			if (!event.filterCard({ name: "sha", isCard: true }, player, event)) {
				return false;
			}
			return game.hasPlayer(current => current !== player && current.group === "shu");
		},
		check(event, player) {
			return true;
		},
		async content(event, trigger, player) {
			let current = player.next;
			while (current !== player) {
				if (current.group === "shu") {
					player.storage.sja_jijianging = true;
					const next = current.chooseToRespond({
						prompt: `是否替${get.translation(player)}打出一张杀？`,
						filterCard: get.filter({ name: "sha" }),
						ai() {
							const ev = get.event();
							return get.attitude(ev.player, ev.source) - 2;
						},
					});
					next.set("skillwarn", `替${get.translation(player)}打出一张杀`);
					next.autochoose = lib.filter.autoRespondSha;
					next.set("source", player);
					const bool = !!(await next.forResult()).bool;
					player.storage.sja_jijianging = false;
					if (bool) {
						trigger.result = { bool: true, card: { name: "sha", isCard: true } };
						trigger.responded = true;
						trigger.animate = false;
						return;
					}
				}
				current = current.next;
			}
		},
		ai: {
			respondSha: true,
			skillTagFilter(player) {
				if (player.storage.sja_jijianging) {
					return false;
				}
				return game.hasPlayer(current => current !== player && current.group === "shu");
			},
		},
	},

	/**
	 * 恩怨：
	 * ①其他角色令你回复1点体力后，其摸1张牌；
	 * ②你受到1点伤害后，令伤害来源选择：交一张手牌给你，或失去1点体力
	 */
	sja_enyuan: {
		audio: ["enyuan1.mp3", "enyuan2.mp3", "enyuan3.mp3", "enyuan4.mp3"],
		group: ["sja_enyuan_damage", "sja_enyuan_recover"],
		subSkill: {
			recover: {
				audio: ["enyuan1.mp3", "enyuan2.mp3", "enyuan3.mp3", "enyuan4.mp3"],
				trigger: { player: "recoverEnd" },
				forced: true,
				filter(event, player) {
					return event.num > 0 && event.source?.isIn() && event.source !== player;
				},
				logTarget: "source",
				getIndex: event => event.num,
				async content(event, trigger) {
					await trigger.source.draw();
				},
			},
			damage: {
				audio: ["enyuan1.mp3", "enyuan2.mp3", "enyuan3.mp3", "enyuan4.mp3"],
				trigger: { player: "damageEnd" },
				forced: true,
				filter(event, player) {
					return event.num > 0 && event.source?.isIn() && event.source !== player;
				},
				logTarget: "source",
				getIndex: event => event.num,
				async content(event, trigger, player) {
					const source = trigger.source;
					if (!source.countCards("h")) {
						await source.loseHp();
						return;
					}
					const result = await source
						.chooseCard("h", `恩怨：交给${get.translation(player)}一张手牌，或点「取消」失去1点体力`)
						.set("ai", card => {
							const p = get.player();
							if (get.attitude(p, get.event().fazheng) > 0) {
								return 8 - get.value(card);
							}
							if (get.effect(p, { name: "losehp" }, p, p) >= 0) {
								return 0;
							}
							return 6 - get.value(card);
						})
						.set("fazheng", player)
						.forResult();
					if (result?.bool && result.cards?.length) {
						await source.give(result.cards, player);
					} else {
						await source.loseHp();
					}
				},
			},
		},
	},

	/**
	 * 眩惑：摸牌阶段可改为令一名其他角色摸两张牌，
	 * 然后其选择：1.对其攻击范围内另一名角色使用一张【杀】；2.令你获得其两张牌
	 */
	sja_xuanhuo: {
		audio: ["xuanhuo1.mp3", "xuanhuo2.mp3"],
		trigger: { player: "phaseDrawBegin1" },
		filter(event, player) {
			return !event.numFixed && game.hasPlayer(current => current !== player);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), "令一名其他角色摸两张牌，然后其选择用【杀】或交给你两张牌", lib.filter.notMe)
				.set("ai", target => {
					const p = get.player();
					const att = get.attitude(p, target);
					if (att > 0) {
						return att + (target.countCards("h") < 2 ? 2 : 0);
					}
					return -att + target.countCards("he") / 2;
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			trigger.changeToZero();
			await target.draw(2);
			const shaTargets = game.filterPlayer(
				current => current !== target && target.inRange(current) && target.canUse({ name: "sha" }, current, false)
			);
			const controls = [];
			if (shaTargets.length) {
				controls.push("使用【杀】");
			}
			if (target.countCards("he") > 0) {
				controls.push("交两张牌");
			}
			if (!controls.length) {
				return;
			}
			let choice = controls[0];
			if (controls.length > 1) {
				const ctrl = await target
					.chooseControl(controls)
					.set("prompt", `眩惑：选择一项`)
					.set("ai", () => {
						const { player: t, fazheng, list } = get.event();
						const att = get.attitude(t, fazheng);
						if (att > 0) {
							return "使用【杀】";
						}
						const enemy = list.find(c => get.effect(c, { name: "sha" }, t, t) > 0);
						return enemy ? "使用【杀】" : "交两张牌";
					})
					.set("fazheng", player)
					.set("list", shaTargets)
					.forResult();
				choice = ctrl?.control || controls[0];
			}
			if (choice === "使用【杀】") {
				const use = await target
					.chooseToUse(function (card, playerx, event) {
						if (get.name(card) !== "sha") {
							return false;
						}
						return lib.filter.filterCard.apply(this, arguments);
					}, `对攻击范围内的一名角色使用一张【杀】`)
					.set("filterTarget", function (card, playerx, aim) {
						if (aim === playerx || !playerx.inRange(aim)) {
							return false;
						}
						return lib.filter.filterTarget.apply(this, arguments);
					})
					.set("addCount", false)
					.forResult();
				if (!use?.bool && target.countCards("he") > 0) {
					await player.gainPlayerCard(target, "he", true, Math.min(2, target.countCards("he")));
				}
			} else if (target.countCards("he") > 0) {
				await player.gainPlayerCard(target, "he", true, Math.min(2, target.countCards("he")));
			}
		},
		ai: {
			threaten: 1.2,
		},
	},

	/** 父魂：两张手牌当杀；以此造成伤害后本回合获武圣+咆哮 */
	sja_fuhun: {
		audio: ["fuhun1.mp3", "fuhun2.mp3"],
		enable: ["chooseToUse", "chooseToRespond"],
		filterCard: true,
		selectCard: 2,
		position: "hs",
		viewAs: { name: "sha" },
		prompt: "将两张手牌当【杀】使用或打出",
		viewAsFilter(player) {
			return player.countCards("hs") > 1;
		},
		check(card) {
			return 6 - get.useful(card);
		},
		ai: {
			respondSha: true,
			skillTagFilter(player) {
				if (player.countCards("hs") < 2) {
					return false;
				}
			},
			order: 4,
		},
		group: "sja_fuhun_effect",
		subSkill: {
			effect: {
				audio: ["fuhun1.mp3", "fuhun2.mp3"],
				trigger: { source: "damageSource" },
				forced: true,
				filter(event, player) {
					if (!player.isPhaseUsing()) {
						return false;
					}
					return event.getParent()?.skill === "sja_fuhun";
				},
				async content(event, trigger, player) {
					player.addTempSkill("sja_wusheng");
					player.addTempSkill("sja_paoxiao");
				},
			},
		},
	},

	/**
	 * 巧说：出牌阶段与一名角色拼点；
	 * 赢：本回合下一张基本/普通锦囊可多或少选一个目标；
	 * 没赢：本回合不能使用锦囊
	 */
	sja_qiaoshui: {
		audio: ["qiaoshui1.mp3", "qiaoshui2.mp3"],
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer(current => player.canCompare(current));
		},
		filterTarget(card, player, target) {
			return player.canCompare(target);
		},
		async content(event, trigger, player) {
			const result = await player.chooseToCompare(event.target).forResult();
			player.removeSkill("sja_qiaoshui_win");
			player.removeSkill("sja_qiaoshui_lose");
			player.addTempSkill(result?.bool ? "sja_qiaoshui_win" : "sja_qiaoshui_lose");
		},
		ai: {
			order: 8,
			result: {
				target(player, target) {
					return -get.attitude(player, target) / Math.max(1, target.countCards("h"));
				},
			},
		},
		subSkill: {
			lose: {
				charlotte: true,
				mark: true,
				intro: { content: "本回合不能使用锦囊牌" },
				mod: {
					cardEnabled(card) {
						if (get.type(card) === "trick" || get.type(card) === "delay") {
							return false;
						}
					},
					cardSavable(card) {
						if (get.type(card) === "trick" || get.type(card) === "delay") {
							return false;
						}
					},
				},
			},
			win: {
				audio: ["qiaoshui1.mp3", "qiaoshui2.mp3"],
				trigger: { player: "useCard2" },
				charlotte: true,
				mark: true,
				intro: { content: "使用下一张基本牌或普通锦囊牌时可多或少选择一个目标" },
				filter(event) {
					const type = get.type(event.card);
					return (type === "basic" || type === "trick") && event.targets?.length;
				},
				async cost(event, trigger, player) {
					const info = get.info(trigger.card);
					let canAdd = false;
					let canRemove = false;
					if (!info?.multitarget) {
						canAdd = game.hasPlayer(
							target =>
								!trigger.targets.includes(target) &&
								lib.filter.targetEnabled2(trigger.card, player, target) &&
								lib.filter.targetInRange(trigger.card, player, target)
						);
						canRemove = trigger.targets.length > 1;
					}
					if (!canAdd && !canRemove) {
						player.removeSkill("sja_qiaoshui_win");
						event.result = { bool: false };
						return;
					}
					const list = [];
					if (canAdd) {
						list.push(`为${get.translation(trigger.card)}增加一个目标`);
					}
					if (canRemove) {
						list.push(`为${get.translation(trigger.card)}减少一个目标`);
					}
					const ctrl = await player
						.chooseControlList(get.prompt(event.skill), list)
						.set("ai", () => 0)
						.forResult();
					if (!ctrl || ctrl.control === "cancel2") {
						event.result = { bool: false };
						return;
					}
					const choice = canAdd && canRemove ? ctrl.index : canAdd ? 0 : 1;
					event.result = { bool: true, cost_data: { choice, canAdd, canRemove } };
				},
				async content(event, trigger, player) {
					player.removeSkill("sja_qiaoshui_win");
					const { choice } = event.cost_data || {};
					if (choice === 0) {
						const result = await player
							.chooseTarget(`为${get.translation(trigger.card)}额外指定一名目标`, true, (card, p, target) => {
								const { targets, cardx } = get.event();
								return (
									!targets.includes(target) &&
									lib.filter.targetEnabled2(cardx, p, target) &&
									lib.filter.targetInRange(cardx, p, target)
								);
							})
							.set("targets", trigger.targets)
							.set("cardx", trigger.card)
							.set("ai", target => get.effect(target, get.event().cardx, get.player(), get.player()))
							.forResult();
						if (result?.bool && result.targets?.length) {
							trigger.targets.add(result.targets[0]);
							game.log(result.targets[0], "成为了", trigger.card, "的额外目标");
						}
					} else if (choice === 1) {
						const result = await player
							.chooseTarget(`减少一名${get.translation(trigger.card)}的目标`, true, (card, p, target) => get.event().targets.includes(target))
							.set("targets", trigger.targets)
							.set("ai", target => -get.effect(target, get.event().getTrigger().card, get.event().getTrigger().player, get.player()))
							.forResult();
						if (result?.bool && result.targets?.length) {
							trigger.targets.remove(result.targets[0]);
							game.log(result.targets[0], "被移出了", trigger.card, "的目标");
						}
					}
				},
			},
		},
	},

	/**
	 * 纵适：拼点赢可获得点数较小的拼点牌；没赢可获得自己的拼点牌
	 */
	sja_zongshi: {
		audio: ["qiaoshui1.mp3", "qiaoshui2.mp3"],
		trigger: { player: ["chooseToCompareAfter", "compareMultipleAfter"], target: ["chooseToCompareAfter", "compareMultipleAfter"] },
		filter(event, player) {
			if (event.preserve) {
				return false;
			}
			if (!event.card1 || !event.card2) {
				return false;
			}
			if (event.player !== player && event.target !== player) {
				return false;
			}
			const won = event.player === player ? !!event.bool : !event.bool;
			if (won) {
				const n1 = get.number(event.card1, false);
				const n2 = get.number(event.card2, false);
				const min = Math.min(n1, n2);
				return [event.card1, event.card2].some(card => get.number(card, false) === min && ["o", "d"].includes(get.position(card, true)));
			}
			const myCard = event.player === player ? event.card1 : event.card2;
			return ["o", "d"].includes(get.position(myCard, true));
		},
		async cost(event, trigger, player) {
			const won = trigger.player === player ? !!trigger.bool : !trigger.bool;
			let cards;
			if (won) {
				const n1 = get.number(trigger.card1, false);
				const n2 = get.number(trigger.card2, false);
				const min = Math.min(n1, n2);
				cards = [trigger.card1, trigger.card2].filter(card => get.number(card, false) === min && ["o", "d"].includes(get.position(card, true)));
			} else {
				const myCard = trigger.player === player ? trigger.card1 : trigger.card2;
				cards = ["o", "d"].includes(get.position(myCard, true)) ? [myCard] : [];
			}
			if (!cards.length) {
				event.result = { bool: false };
				return;
			}
			if (cards.length === 1) {
				event.result = await player
					.chooseBool(get.prompt(event.skill), `获得${get.translation(cards[0])}`)
					.set("ai", () => get.value(get.event().cardx) > 0)
					.set("cardx", cards[0])
					.forResult();
				if (event.result?.bool) {
					event.result.cards = cards;
				}
				return;
			}
			event.result = await player
				.chooseCardButton(get.prompt(event.skill), cards)
				.set("ai", button => get.value(button.link))
				.forResult();
			if (event.result?.bool && event.result.links?.length) {
				event.result.cards = event.result.links;
			}
		},
		async content(event, trigger, player) {
			const cards = event.cards?.filter(card => ["o", "d"].includes(get.position(card, true)));
			if (cards?.length) {
				await player.gain(cards, "gain2");
			}
		},
	},

	/** 纵玄：弃置入弃牌堆的牌可置于牌堆顶（保留，供其他武将复用） */
	sja_zongxuan: {
		audio: ["zongxuan1.mp3", "zongxuan2.mp3"],
		trigger: { player: "loseAfter", global: "loseAsyncAfter" },
		filter(event, player) {
			if (event.type !== "discard" || event.getlx === false) {
				return false;
			}
			const evt = event.getl(player);
			return evt?.cards2?.some(card => get.position(card) === "d");
		},
		async content(event, trigger, player) {
			const cards = trigger.getl(player).cards2.filter(card => get.position(card, true) === "d");
			if (!cards.length) {
				return;
			}
			const result = await player
				.chooseToMove("纵玄：将任意张牌置于牌堆顶", true)
				.set("list", [["本次弃置的牌", cards], ["牌堆顶"]])
				.set("filterOk", moved => moved[1].length > 0)
				.set("processAI", list => {
					const cs = list[0][1].slice().sort((a, b) => get.value(b) - get.value(a));
					return [cs.slice(1), cs.slice(0, 1)];
				})
				.forResult();
			if (result?.bool && result.moved?.[1]?.length) {
				const top = result.moved[1].slice().reverse();
				game.log(player, "将", top, "置于牌堆顶");
				await game.cardsGotoPile(top, "insert");
			}
		},
	},

	/** 忠勇：杀结算后可将此杀交给非目标的其他角色 */
	sja_zhongyong: {
		audio: ["zhongyong1.mp3", "zhongyong2.mp3"],
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			return event.card?.name === "sha" && event.cards?.filterInD().length > 0;
		},
		async cost(event, trigger, player) {
			const cards = trigger.cards.filterInD();
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), (card, p, target) => target !== p && !trigger.targets.includes(target))
				.set("ai", target => get.attitude(get.player(), target))
				.forResult();
			if (event.result?.bool) {
				event.result.cost_data = { cards };
			}
		},
		async content(event, trigger, player) {
			const cards = event.cost_data?.cards || trigger.cards.filterInD();
			await event.targets[0].gain(cards, "gain2");
		},
	},

	/** 督粮：获其一张手牌；令其观顶2获基本，或其下摸牌+1 */
	sja_duliang: {
		audio: ["duliang1.mp3", "duliang2.mp3"],
		enable: "phaseUse",
		usable: 1,
		filterTarget(card, player, target) {
			return player !== target && target.countCards("h") > 0;
		},
		async content(event, trigger, player) {
			const target = event.target;
			await player.gainPlayerCard(target, "h", true);
			const name = get.translation(target);
			const result = await player
				.chooseControl()
				.set("choiceList", [`令${name}观看牌堆顶的两张牌，然后获得其中的基本牌`, `令${name}于下个摸牌阶段额外摸一张牌`])
				.set("prompt", "督粮")
				.set("ai", () => (Math.random() < 0.5 ? "选项一" : "选项二"))
				.forResult();
			if (result.control === "选项一") {
				const cards = get.cards(2);
				await target.viewCards("督粮", cards);
				const basics = cards.filter(c => get.type(c) === "basic");
				const rest = cards.filter(c => get.type(c) !== "basic");
				while (rest.length) {
					ui.cardPile.insertBefore(rest.pop(), ui.cardPile.firstChild);
				}
				if (basics.length) {
					await target.gain(basics, "draw");
				}
				game.updateRoundNumber();
			} else {
				target.addSkill("sja_duliang_buff");
				target.addMark("sja_duliang_buff", 1, false);
			}
		},
		ai: {
			order: 4,
			result: { target: -1, player: 0.1 },
		},
		subSkill: {
			buff: {
				trigger: { player: "phaseDrawBegin" },
				charlotte: true,
				forced: true,
				popup: false,
				onremove: true,
				mark: true,
				intro: { content: "下个摸牌阶段额外摸#张牌" },
				async content(event, trigger, player) {
					trigger.num += player.countMark("sja_duliang_buff") || 1;
					player.removeSkill("sja_duliang_buff");
				},
			},
		},
	},

	/** 腹鳞：本回合获得的牌不计入手牌上限 */
	sja_fulin: {
		audio: ["fulin1.mp3", "fulin2.mp3"],
		forced: true,
		locked: true,
		trigger: { player: "phaseDiscardBegin" },
		async content(event, trigger, player) {
			player.addTempSkill("sja_fulin_ignore", "phaseDiscardAfter");
		},
		group: ["sja_fulin_count", "sja_fulin_reset"],
		subSkill: {
			count: {
				trigger: { player: "gainBegin" },
				silent: true,
				forced: true,
				filter(event, player) {
					return _status.currentPhase === player;
				},
				async content(event, trigger, player) {
					trigger.gaintag.add("sja_fulin");
				},
			},
			reset: {
				trigger: { player: ["phaseBefore", "phaseAfter"] },
				silent: true,
				async content(event, trigger, player) {
					player.removeGaintag("sja_fulin");
				},
			},
			ignore: {
				charlotte: true,
				mod: {
					ignoredHandcard(card) {
						if (card.hasGaintag("sja_fulin")) {
							return true;
						}
					},
					cardDiscardable(card, player, name) {
						if (name === "phaseDiscard" && card.hasGaintag("sja_fulin")) {
							return false;
						}
					},
				},
			},
		},
		onremove(player) {
			player.removeGaintag("sja_fulin");
		},
	},

	/** 骁果：其他角色结束阶段弃基本，其弃装备或受你1点伤害 */
	sja_xiaoguo: {
		audio: ["xiaoguo1.mp3", "xiaoguo2.mp3"],
		trigger: { global: "phaseJieshuBegin" },
		filter(event, player) {
			return event.player.isIn() && event.player !== player && player.countCards("h", { type: "basic" }) > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseToDiscard(get.prompt2(event.skill, trigger.player), card => get.type(card) === "basic")
				.set("ai", card => {
					const eff = get.damageEffect(get.event().targetx, get.player(), get.player());
					return eff > 0 ? 6 - get.value(card) : 0;
				})
				.set("targetx", trigger.player)
				.set("logSkill", ["sja_xiaoguo", trigger.player])
				.forResult();
		},
		logTarget: "player",
		async content(event, trigger, player) {
			const result = await trigger.player
				.chooseToDiscard("he", `弃置一张装备牌，或受到${get.translation(player)}造成的1点伤害`, { type: "equip" })
				.set("ai", card => {
					if (get.event().damage > 0) {
						return 0;
					}
					return -get.event().damage - get.value(card);
				})
				.set("damage", get.damageEffect(trigger.player, player, trigger.player))
				.forResult();
			if (!result?.bool) {
				await trigger.player.damage(player);
			}
		},
	},

	/** 恂恂：摸牌阶段可观顶4，2顶2底 */
	sja_xunxun: {
		audio: ["xunxun1.mp3", "xunxun2.mp3"],
		trigger: { player: "phaseDrawBegin1" },
		frequent: true,
		async content(event, trigger, player) {
			const cards = get.cards(4, true);
			await game.cardsGotoOrdering(cards);
			const result = await player
				.chooseToMove("恂恂：将两张牌置于牌堆顶", true)
				.set("list", [["牌堆顶", cards], ["牌堆底"]])
				.set("filterMove", (from, to, moved) => !(to === 1 && moved[1].length >= 2))
				.set("filterOk", moved => moved[1].length === 2)
				.set("processAI", list => {
					const cs = list[0][1].slice().sort((a, b) => get.value(b) - get.value(a));
					return [cs.slice(0, 2), cs.slice(2)];
				})
				.forResult();
			const top = result.moved[0];
			const bottom = result.moved[1];
			top.reverse();
			await game.cardsGotoPile(top.concat(bottom), ["top_cards", top], (ev, card) => (ev.top_cards.includes(card) ? ui.cardPile.firstChild : null));
		},
	},

	/** 忘隙：造成/受到1点伤害后可与对方各摸1 */
	sja_wangxi: {
		audio: ["wangxi1.mp3", "wangxi2.mp3"],
		trigger: { player: "damageEnd", source: "damageSource" },
		getIndex: event => event.num,
		filter(event) {
			return event.num && event.source?.isIn() && event.player?.isIn() && event.source !== event.player;
		},
		check(event, player) {
			const other = event.player === player ? event.source : event.player;
			return get.attitude(player, other) > -3;
		},
		logTarget(event, player) {
			return event.player === player ? event.source : event.player;
		},
		async content(event, trigger, player) {
			await game.asyncDraw([trigger.player, trigger.source].sortBySeat());
		},
	},

	/** 援护：结束阶段将装备置入空栏；武器摸1；防具其回复；坐骑弃其判定区一张 */
	sja_yuanhu: {
		audio: ["yuanhu1.mp3", "yuanhu2.mp3", "yuanhu3.mp3"],
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			return player.countCards("h", { type: "equip" }) > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseCardTarget({
					filterCard(card) {
						return get.type(card) === "equip";
					},
					position: "h",
					filterTarget(card, p, target) {
						return target.canEquip(card) && !target.getEquips(get.subtype(card)).length;
					},
					ai1(card) {
						return 6 - get.value(card);
					},
					ai2(target) {
						return get.attitude(get.player(), target) - 2;
					},
					prompt: get.prompt2(event.skill),
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const card = event.cards[0];
			await target.equip(card);
			if (target !== player) {
				player.$give(card, target, false);
			}
			const subtype = get.subtype(card);
			if (subtype === "equip1") {
				await player.draw();
			} else if (subtype === "equip2") {
				if (target.isDamaged()) {
					await target.recover();
				}
			} else if (subtype === "equip3" || subtype === "equip4" || subtype === "equip6") {
				if (target.countCards("j") > 0) {
					await player.discardPlayerCard(target, "j", true);
				}
			}
		},
	},

	/** 毅重：防具栏空时黑色杀无效 */
	sja_yizhong: {
		audio: ["yizhong1.mp3", "yizhong2.mp3"],
		trigger: { target: "shaBefore" },
		forced: true,
		locked: true,
		filter(event, player) {
			return player.hasEmptySlot(2) && event.card?.name === "sha" && get.color(event.card) === "black";
		},
		async content(event, trigger, player) {
			trigger.cancel();
		},
		ai: {
			effect: {
				target(card, player, target) {
					if (card.name === "sha" && get.color(card) === "black" && target.hasEmptySlot?.(2)) {
						return "zeroplayertarget";
					}
				},
			},
		},
	},

	/** 节钺：结束阶段弃牌令其交“节”或你弃其牌；有节可将红/黑手牌当闪/无懈；准备阶段获节 */
	sja_jieyue: {
		audio: ["jieyue1.mp3", "jieyue2.mp3", "jieyue3.mp3", "jieyue4.mp3"],
		trigger: { player: "phaseJieshuBegin" },
		marktext: "节",
		intro: { content: "expansion", markcount: "expansion" },
		onremove(player, skill) {
			const cards = player.getExpansions(skill);
			if (cards.length) {
				player.loseToDiscardpile(cards);
			}
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseCardTarget({
					filterTarget(card, p, target) {
						return target !== p && target.countCards("he") > 0;
					},
					filterCard: lib.filter.cardDiscardable,
					ai1(card) {
						return 7 - get.useful(card);
					},
					ai2(target) {
						return 1 - get.attitude(get.player(), target);
					},
					prompt: get.prompt2(event.skill),
				})
				.forResult();
		},
		async content(event, trigger, player) {
			await player.discard(event.cards);
			const target = event.targets[0];
			const result = await target
				.chooseCard(`将一张牌置于${get.translation(player)}的武将牌上称为“节”，或令其弃置你的一张牌`, "he")
				.set("ai", card => (card.name === "du" ? 20 : 2 - get.value(card)))
				.forResult();
			if (result?.bool && result.cards?.length) {
				const next = player.addToExpansion(result.cards, target, "give");
				next.gaintag.add("sja_jieyue");
				await next;
			} else if (target.countCards("he")) {
				await player.discardPlayerCard(target, "he", true);
			}
		},
		group: ["sja_jieyue_shan", "sja_jieyue_wuxie", "sja_jieyue_gain"],
		subSkill: {
			shan: {
				audio: ["jieyue1.mp3", "jieyue2.mp3", "jieyue3.mp3", "jieyue4.mp3"],
				enable: ["chooseToRespond", "chooseToUse"],
				filterCard(card) {
					return get.color(card) === "red";
				},
				position: "hs",
				viewAs: { name: "shan" },
				viewAsFilter(player) {
					return player.countExpansions("sja_jieyue") > 0 && player.countCards("hs", { color: "red" }) > 0;
				},
				prompt: "将一张红色手牌当【闪】使用或打出",
				check: () => 1,
				ai: { respondShan: true },
			},
			wuxie: {
				audio: ["jieyue1.mp3", "jieyue2.mp3", "jieyue3.mp3", "jieyue4.mp3"],
				enable: "chooseToUse",
				filterCard(card) {
					return get.color(card) === "black";
				},
				position: "hs",
				viewAs: { name: "wuxie" },
				viewAsFilter(player) {
					return player.countExpansions("sja_jieyue") > 0 && player.countCards("hs", { color: "black" }) > 0;
				},
				prompt: "将一张黑色手牌当【无懈可击】使用",
				check(card) {
					return 8 - get.value(card);
				},
			},
			gain: {
				audio: ["jieyue1.mp3", "jieyue2.mp3", "jieyue3.mp3", "jieyue4.mp3"],
				trigger: { player: "phaseZhunbeiBegin" },
				forced: true,
				filter(event, player) {
					return player.getExpansions("sja_jieyue").length > 0;
				},
				async content(event, trigger, player) {
					await player.gain(player.getExpansions("sja_jieyue"), "gain2");
				},
			},
		},
	},

	/**
	 * 将驰：出牌阶段开始时，你可以选择一项：
	 * 1.摸一张牌，本阶段出【杀】次数减1；
	 * 2.弃置一张牌，本阶段使用【杀】无距离限制且可以多使用1张【杀】。
	 */
	sja_jiangchi: {
		audio: ["jiangchi1.mp3", "jiangchi2.mp3"],
		trigger: { player: "phaseUseBegin" },
		async cost(event, trigger, player) {
			const list = ["摸一张牌，本阶段出【杀】次数减1"];
			if (player.countCards("he", card => lib.filter.cardDiscardable(card, player, "sja_jiangchi"))) {
				list.push("弃置一张牌，本阶段【杀】无距离限制且次数+1");
			}
			const result = await player
				.chooseControl("cancel2")
				.set("prompt", get.prompt("sja_jiangchi"))
				.set("choiceList", list)
				.set("ai", () => {
					const p = get.player();
					const hasSha = p.countCards("hs", card => get.name(card) === "sha" && p.hasValueTarget(card, false));
					if (hasSha && list.length > 1) {
						return 1;
					}
					return 0;
				})
				.forResult();
			event.result = {
				bool: result?.control !== "cancel2",
				cost_data: { index: result?.index ?? 0 },
			};
		},
		async content(event, trigger, player) {
			if (event.cost_data.index === 0) {
				await player.draw();
				player.addTempSkill("sja_jiangchi_less", "phaseUseEnd");
			} else {
				await player.chooseToDiscard("he", true);
				player.addTempSkill("sja_jiangchi_more", "phaseUseEnd");
			}
		},
		subSkill: {
			less: {
				charlotte: true,
				mod: {
					cardUsable(card, player, num) {
						if (card.name === "sha") {
							return num - 1;
						}
					},
				},
			},
			more: {
				charlotte: true,
				mod: {
					cardUsable(card, player, num) {
						if (card.name === "sha") {
							return num + 1;
						}
					},
					targetInRange(card) {
						if (card.name === "sha") {
							return true;
						}
					},
				},
			},
		},
	},

	/** 慷忾：距离1内角色成为杀目标后摸1，可交牌展示；装备则其可使用 */
	sja_kaikang: {
		audio: ["kaikang1.mp3", "kaikang2.mp3"],
		trigger: { global: "useCardToTargeted" },
		filter(event, player) {
			return event.card?.name === "sha" && get.distance(player, event.target) <= 1 && event.target.isIn();
		},
		check(event, player) {
			return get.attitude(player, event.target) >= 0;
		},
		logTarget: "target",
		async content(event, trigger, player) {
			await player.draw();
			if (trigger.target === player || !player.countCards("he")) {
				return;
			}
			const result = await player
				.chooseCard("he", `交给${get.translation(trigger.target)}一张牌`)
				.set("ai", card => (get.type(card) === "equip" ? 0.5 : get.name(card) === "shan" ? 1 : 0))
				.forResult();
			if (!result?.bool || !result.cards?.length) {
				return;
			}
			const card = result.cards[0];
			await player.give(result.cards, trigger.target, "give");
			await game.delay();
			if (trigger.target.getCards("h").includes(card) && get.type(card) === "equip") {
				await trigger.target.chooseUseTarget(card);
			}
		},
	},

	/** 庸肆：摸牌多摸势力数；弃牌阶段弃势力数张 */
	sja_yongsi: {
		audio: ["yongsi1.mp3", "yongsi2.mp3"],
		locked: true,
		group: ["sja_yongsi_draw", "sja_yongsi_discard"],
		subSkill: {
			draw: {
				audio: ["yongsi1.mp3", "yongsi2.mp3"],
				trigger: { player: "phaseDrawBegin2" },
				forced: true,
				filter(event) {
					return !event.numFixed;
				},
				async content(event, trigger, player) {
					trigger.num += game.countGroup();
				},
			},
			discard: {
				audio: ["yongsi1.mp3", "yongsi2.mp3"],
				trigger: { player: "phaseDiscardBegin" },
				forced: true,
				async content(event, trigger, player) {
					const num = game.countGroup();
					if (num > 0 && player.countCards("he") > 0) {
						await player.chooseToDiscard(Math.min(num, player.countCards("he")), "he", true);
					}
				},
			},
		},
	},

	/** 伪帝：出牌阶段限一次，获得其他群势力一张装备区的牌 */
	sja_weidi: {
		audio: ["weidi1.mp3", "weidi2.mp3"],
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer(current => current !== player && current.group === "qun" && current.countCards("e") > 0);
		},
		filterTarget(card, player, target) {
			return target !== player && target.group === "qun" && target.countCards("e") > 0;
		},
		async content(event, trigger, player) {
			await player.gainPlayerCard(event.target, "e", true);
		},
		ai: {
			order: 8,
			result: { target: -1, player: 1 },
		},
	},

	/** 先辅：游戏开始选一名其他角色，其受伤/回复时你同等受伤/回复 */
	sja_xianfu: {
		audio: ["xianfu1.mp3", "xianfu2.mp3", "xianfu3.mp3", "xianfu4.mp3", "xianfu5.mp3", "xianfu6.mp3"],
		locked: true,
		trigger: { global: "phaseBefore", player: "enterGame" },
		filter(event, player) {
			return game.hasPlayer(current => current !== player) && (event.name !== "phase" || game.phaseNumber === 0);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget("请选择【先辅】的目标", true, lib.filter.notMe)
				.set("ai", target => get.attitude(get.player(), target) + 1)
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			player.storage.sja_xianfu = target;
			player.markSkill("sja_xianfu");
			player.addSkill("sja_xianfu_effect");
			target.markSkillCharacter("sja_xianfu", player, "先辅", "当你受到伤害/回复体力后，先辅者受到等量伤害/回复等量体力");
		},
		intro: {
			content: "先辅目标：$",
		},
		subSkill: {
			effect: {
				audio: ["xianfu1.mp3", "xianfu2.mp3", "xianfu3.mp3", "xianfu4.mp3", "xianfu5.mp3", "xianfu6.mp3"],
				charlotte: true,
				trigger: { global: ["damageEnd", "recoverEnd"] },
				forced: true,
				filter(event, player) {
					if (event.player !== player.storage.sja_xianfu || event.num <= 0 || event.player.isDead()) {
						return false;
					}
					if (event.name === "damage") {
						return true;
					}
					return player.isDamaged();
				},
				logTarget: "player",
				async content(event, trigger, player) {
					if (trigger.name === "damage") {
						await player.damage(trigger.num, "nosource");
					} else {
						await player.recover(trigger.num);
					}
				},
				onremove(player) {
					const target = player.storage.sja_xianfu;
					if (target) {
						target.unmarkSkill("sja_xianfu");
					}
					delete player.storage.sja_xianfu;
				},
			},
		},
	},

	/** 筹策：受伤1点判定；黑弃区域牌；红令一名角色摸1（先辅目标摸2） */
	sja_chouce: {
		audio: ["chouce1.mp3", "chouce2.mp3"],
		trigger: { player: "damageEnd" },
		getIndex: event => event.num,
		filter(event) {
			return event.num > 0;
		},
		async content(event, trigger, player) {
			const result = await player.judge().forResult();
			const color = result?.color;
			if (color === "black") {
				if (!game.hasPlayer(current => current.countDiscardableCards(player, "hej"))) {
					return;
				}
				const choose = await player
					.chooseTarget("弃置一名角色区域内的一张牌", (card, p, target) => target.countDiscardableCards(p, "hej"), true)
					.set("ai", target => -get.attitude(get.player(), target))
					.forResult();
				if (choose?.bool && choose.targets?.length) {
					await player.discardPlayerCard(choose.targets[0], "hej", true);
				}
			} else if (color === "red") {
				const next = player.chooseTarget("令一名角色摸一张牌");
				if (player.storage.sja_xianfu) {
					next.set("prompt2", `（若目标为${get.translation(player.storage.sja_xianfu)}则改为摸两张牌）`);
				}
				next.set("ai", target => {
					const p = get.player();
					let att = get.attitude(p, target);
					if (p.storage.sja_xianfu === target) {
						att *= 2;
					}
					return att;
				});
				const choose = await next.forResult();
				if (choose?.bool && choose.targets?.length) {
					const target = choose.targets[0];
					await target.draw(player.storage.sja_xianfu === target ? 2 : 1);
				}
			}
		},
	},

	/** 直谏：出牌阶段将装备置入其他角色装备区并摸1 */
	sja_zhijian: {
		audio: ["zhijian1.mp3", "zhijian2.mp3"],
		enable: "phaseUse",
		filter(event, player) {
			return player.countCards("h", { type: "equip" }) > 0;
		},
		filterCard(card) {
			return get.type(card) === "equip";
		},
		filterTarget(card, player, target) {
			return player !== target && target.canEquip(card);
		},
		discard: false,
		lose: false,
		prepare(cards, player, targets) {
			player.$give(cards, targets[0], false);
		},
		check(card) {
			return 6 - get.value(card);
		},
		async content(event, trigger, player) {
			await event.target.equip(event.cards[0]);
			await player.draw();
		},
		ai: {
			order: 10,
			result: {
				target(player, target) {
					const card = ui.selected.cards[0];
					return card ? get.effect(target, card, target, target) : 0;
				},
			},
		},
	},

	/** 固政：其他角色弃牌阶段结束可令其收回一张，你获得其余 */
	sja_guzheng: {
		audio: ["guzheng1.mp3", "guzheng2.mp3"],
		trigger: { global: "phaseDiscardAfter" },
		filter(event, player) {
			if (event.player === player || !event.player.isIn()) {
				return false;
			}
			return event.player.getHistory("lose", evt => evt.type === "discard" && evt.getParent("phaseDiscard") === event && evt.hs?.someInD?.("d")).length > 0;
		},
		async cost(event, trigger, player) {
			const cards = [];
			const cards2 = [];
			const target = trigger.player;
			game.getGlobalHistory("cardMove", evt => {
				if (evt.name === "cardsDiscard" && evt.getParent("phaseDiscard") === trigger) {
					const moves = evt.cards.filterInD("d");
					cards.addArray(moves);
					cards2.removeArray(moves);
				}
				if (evt.name === "lose") {
					if (evt.type !== "discard" || evt.position !== ui.discardPile || evt.getParent("phaseDiscard") !== trigger) {
						return;
					}
					const moves = evt.cards.filterInD("d");
					cards.addArray(moves);
					if (evt.player === target) {
						cards2.addArray(moves);
					} else {
						cards2.removeArray(moves);
					}
				}
			});
			if (!cards2.length) {
				return;
			}
			if (cards.length === 1) {
				event.result = await player
					.chooseBool()
					.set("createDialog", [get.prompt(event.skill, target), cards])
					.set("ai", () => get.attitude(get.player(), get.event().targetx) > 0)
					.set("targetx", target)
					.forResult();
				event.result.cost_data = { cards, give: cards[0] };
			} else {
				event.result = await player
					.chooseButton([get.prompt(event.skill, target), cards], true)
					.set("ai", button => get.value(button.link))
					.forResult();
				if (event.result?.bool) {
					event.result.cost_data = { cards, give: event.result.links[0] };
				}
			}
		},
		logTarget: "player",
		async content(event, trigger, player) {
			const { cards, give } = event.cost_data;
			await trigger.player.gain(give, "gain2");
			const rest = cards.filter(c => c !== give && get.position(c, true) === "d");
			if (rest.length) {
				const take = await player
					.chooseBool(`是否获得剩余的${get.translation(rest)}？`)
					.set("ai", () => true)
					.forResult();
				if (take?.bool) {
					await player.gain(rest, "gain2");
				}
			}
		},
	},

	/** 尚义：观看并弃置其一张黑色手牌 */
	sja_shangyi: {
		audio: ["shangyi1.mp3", "shangyi2.mp3"],
		enable: "phaseUse",
		usable: 1,
		filterTarget(card, player, target) {
			return player !== target && target.countCards("h") > 0;
		},
		async content(event, trigger, player) {
			const result = await player
				.chooseCardButton(event.target, event.target.getCards("h"))
				.set("filterButton", button => get.color(button.link) === "black")
				.forResult();
			if (result?.bool && result.links?.length) {
				await event.target.discard(result.links[0]);
			}
		},
		ai: {
			order: 11,
			result: { target: (p, t) => -t.countCards("h") },
		},
	},

	/**
	 * 俭衣：锁定技，其他角色回合结束时，
	 * 若本回合有武器/防具被弃置且仍在弃牌堆，你选择一张获得
	 */
	sja_jianyi: {
		audio: ["jianyi1.mp3", "jianyi2.mp3"],
		trigger: { global: "phaseEnd" },
		forced: true,
		locked: true,
		filter(event, player) {
			if (event.player === player) {
				return false;
			}
			return lib.skill.sja_jianyi.getCards().length > 0;
		},
		getCards() {
			const cards = [];
			const isTarget = card => {
				const subtypes = get.subtypes(card, false);
				return subtypes.includes("equip1") || subtypes.includes("equip2");
			};
			game.getGlobalHistory("cardMove", evt => {
				if (evt.name === "lose") {
					if (evt.type !== "discard" || evt.position !== ui.discardPile) {
						return;
					}
					cards.addArray(evt.cards.filter(card => isTarget(card) && get.position(card, true) === "d"));
					return;
				}
				if (evt.name === "loseAsync" && evt.type === "discard") {
					const moved = evt.cards?.filter(card => isTarget(card) && get.position(card, true) === "d");
					if (moved?.length) {
						cards.addArray(moved);
					}
				}
			});
			return cards;
		},
		async content(event, trigger, player) {
			const cards = lib.skill.sja_jianyi.getCards();
			if (!cards.length) {
				return;
			}
			const result = await player
				.chooseButton(["俭衣：选择一张获得之", cards], true)
				.set("ai", button => get.value(button.link, get.player()))
				.forResult();
			if (result?.bool && result.links?.length) {
				await player.gain(result.links, "gain2");
			}
		},
	},

	/** 安恤：令手牌多的交给手牌少的一张；若相等你摸1或回复 */
	sja_anxu: {
		audio: ["anxu1.mp3", "anxu2.mp3"],
		enable: "phaseUse",
		usable: 1,
		multitarget: true,
		filterTarget(card, player, target) {
			if (player === target) {
				return false;
			}
			const num = target.countCards("h");
			if (ui.selected.targets.length) {
				return num < ui.selected.targets[0].countCards("h");
			}
			return game.hasPlayer(current => current !== player && current.countCards("h") < num);
		},
		selectTarget: 2,
		async content(event, trigger, player) {
			const [a, b] = event.targets;
			const giver = a.countCards("h") > b.countCards("h") ? a : b;
			const gainner = giver === a ? b : a;
			const result = await giver.chooseCard(`选择一张手牌交给${get.translation(gainner)}`, true).forResult();
			if (result?.cards?.length) {
				await giver.give(result.cards, gainner);
			}
			if (gainner.countCards("h") === giver.countCards("h")) {
				await player.chooseDrawRecover(true);
			}
		},
		ai: {
			order: 10,
			result: {
				target(player, target) {
					if (!ui.selected.targets.length) {
						return get.attitude(player, target) > 0 ? -1 : 0;
					}
					return 1;
				},
			},
		},
	},

	/** 追忆：死亡时可令非击杀者摸3并回复 */
	sja_zhuiyi: {
		audio: ["zhuiyi1.mp3", "zhuiyi2.mp3"],
		trigger: { player: "die" },
		forceDie: true,
		skillAnimation: true,
		animationColor: "wood",
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), (card, p, target) => p !== target && trigger.source !== target)
				.set("forceDie", true)
				.set("ai", target => get.attitude(get.player(), target))
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			await target.draw(3);
			if (target.isDamaged()) {
				await target.recover();
			}
		},
	},

	/** 弓骑：弃一张牌至回合结束攻击范围无限；若弃装备可弃他人一张 */
	sja_gongqi: {
		audio: ["gongji1.mp3", "gongji2.mp3"],
		enable: "phaseUse",
		usable: 1,
		position: "he",
		filterCard: true,
		check(card) {
			return get.type(card) === "equip" ? 8 - get.value(card) : 4 - get.value(card);
		},
		async content(event, trigger, player) {
			player.addTempSkill("sja_gongqi_range");
			if (get.type(event.cards[0]) !== "equip") {
				return;
			}
			const result = await player
				.chooseTarget("是否弃置一名角色的一张牌？", (card, p, target) => p !== target && target.countCards("he") > 0)
				.set("ai", target => -get.attitude(get.player(), target))
				.forResult();
			if (result?.bool && result.targets?.length) {
				await player.discardPlayerCard(result.targets[0], "he", true);
			}
		},
		ai: { order: 9, result: { player: 1 } },
		subSkill: {
			range: {
				charlotte: true,
				mod: {
					attackRangeBase() {
						return Infinity;
					},
				},
			},
		},
	},

	/** 解烦：限定；令攻击范围内含目标者弃武器或令目标摸1 */
	sja_jiefan: {
		audio: ["jiefan1.mp3", "jiefan2.mp3"],
		limited: true,
		skillAnimation: true,
		animationColor: "wood",
		enable: "phaseUse",
		filterTarget: true,
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			const target = event.target;
			const players = game.filterPlayer(current => current !== target && current.inRange(target)).sortBySeat(target);
			for (const current of players) {
				player.line(current, "green");
				let shouldDraw = true;
				if (current.countCards("he") && target.isIn()) {
					const result = await current
						.chooseToDiscard(`弃置一张武器牌或令${get.translation(target)}摸一张牌`, card => get.subtype(card) === "equip1", "he")
						.set("ai", card => (get.attitude(get.player(), get.event().targetx) < 0 ? 7 - get.value(card) : -1))
						.set("targetx", target)
						.forResult();
					shouldDraw = !result?.bool;
				}
				if (shouldDraw && target.isIn()) {
					await target.draw();
				}
			}
		},
		ai: {
			order: 5,
			result: {
				target(player, target) {
					return game.countPlayer(c => c !== target && c.inRange(target));
				},
			},
		},
	},

	/** 慎行：弃两张摸一张 */
	sja_shenxing: {
		audio: ["shenxing1.mp3", "shenxing2.mp3"],
		enable: "phaseUse",
		position: "he",
		filterCard: lib.filter.cardDiscardable,
		selectCard: 2,
		prompt: "弃置两张牌并摸一张牌",
		check(card) {
			return 4 - get.value(card);
		},
		async content(event, trigger, player) {
			await player.draw();
		},
		ai: { order: 9, result: { player: 1 } },
	},

	/** 秉壹：结束阶段展示手牌，若颜色相同可令至多X名各摸1 */
	sja_bingyi: {
		audio: ["bingyi1.mp3", "bingyi2.mp3"],
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			return player.countCards("h") > 0;
		},
		async cost(event, trigger, player) {
			const cards = player.getCards("h");
			const same = cards.every(c => get.color(c) === get.color(cards[0]));
			if (same) {
				event.result = await player
					.chooseTarget(get.prompt("sja_bingyi"), `展示所有手牌，并令至多${get.cnNumber(cards.length)}名角色各摸一张牌`, [1, cards.length])
					.set("ai", target => get.attitude(get.player(), target))
					.forResult();
			} else {
				event.result = await player
					.chooseBool(get.prompt("sja_bingyi"), "展示所有手牌")
					.set("ai", () => false)
					.forResult();
			}
		},
		async content(event, trigger, player) {
			await player.showHandcards(`${get.translation(player)}发动了【秉壹】`);
			if (event.targets?.length) {
				await game.asyncDraw(event.targets.sortBySeat());
			}
		},
	},

	/** 义从：体力>2距离-1；≤2时别人至你+1 */
	sja_yicong: {
		audio: ["yicong1.mp3", "yicong2.mp3"],
		locked: true,
		mod: {
			globalFrom(from, to, current) {
				if (from.hp > 2) {
					return current - 1;
				}
			},
			globalTo(from, to, current) {
				if (to.hp <= 2) {
					return current + 1;
				}
			},
		},
	},

	/** 趫猛：黑色杀造成伤害后可弃其装备；坐骑则获得 */
	sja_qiaomeng: {
		audio: ["qiaomeng1.mp3", "qiaomeng2.mp3"],
		trigger: { source: "damageSource" },
		filter(event, player) {
			return event.card?.name === "sha" && get.color(event.card) === "black" && event.player.countDiscardableCards(player, "e") > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player.discardPlayerCard(get.prompt(event.skill, trigger.player), "e", trigger.player).set("logSkill", ["sja_qiaomeng", trigger.player]).forResult();
		},
		async content(event, trigger, player) {
			const card = event.cards?.[0];
			if (card && get.position(card) === "d") {
				const subtype = get.subtype(card);
				if (subtype === "equip3" || subtype === "equip4" || subtype === "equip6") {
					await player.gain(card, "gain2");
				}
			}
		},
	},
};
