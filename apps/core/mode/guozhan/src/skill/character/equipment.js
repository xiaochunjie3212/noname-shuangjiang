import { lib, game, ui, get, ai, _status } from "noname";

// 九变牌堆中的天禄会根据势力授予技能，相关标记和衍生技需独立于原武将包加载。
export default {
	fengyin_main: {
		init(player, skill) {
			player.addSkillBlocker(skill);
		},
		onremove(player, skill) {
			player.removeSkillBlocker(skill);
		},
		charlotte: true,
		skillBlocker(skill, player) {
			return lib.character[player.name1][3].includes(skill) && !lib.skill[skill].charlotte && !get.is.locked(skill, player);
		},
		mark: true,
		marktext: "主",
		intro: {
			content(storage, player, skill) {
				const list = player.getSkills(null, null, false).filter(i => {
					return lib.skill.fengyin_main.skillBlocker(i, player);
				});
				if (list.length) {
					return `失效技能：${get.translation(list)}`;
				}
				return "无失效技能";
			},
		},
	},
	fengyin_vice: {
		init(player, skill) {
			player.addSkillBlocker(skill);
		},
		onremove(player, skill) {
			player.removeSkillBlocker(skill);
		},
		charlotte: true,
		skillBlocker(skill, player) {
			return lib.character[player.name2][3].includes(skill) && !lib.skill[skill].charlotte && !get.is.locked(skill, player);
		},
		mark: true,
		marktext: "副",
		intro: {
			content(storage, player, skill) {
				const list = player.getSkills(null, null, false).filter(i => {
					return lib.skill.fengyin_vice.skillBlocker(i, player);
				});
				if (list.length) {
					return `失效技能：${get.translation(list)}`;
				}
				return "无失效技能";
			},
		},
	},
	g_jianan: {
		trigger: {
			player: ["phaseZhunbeiBegin", "phaseBefore", "dieBegin"],
		},
		audio: ["wuziliangjiangdao1.mp3", "wuziliangjiangdao2.mp3"],
		forceaudio: true,
		filter(event, player, name) {
			if (name !== "phaseZhunbeiBegin") {
				return player.storage.tianlu_skill === "jianan";
			}
			return this.filter2.apply(this, arguments);
		},
		filter2(event, player) {
			if (!get.zhu(player, "jianan")) {
				return false;
			}
			if (!player.hasCards("he")) {
				return false;
			}
			return !player.isUnseen();
		},
		direct: true,
		async content(event, trigger, player) {
			if (event.triggername !== "phaseZhunbeiBegin") {
				await event.trigger("jiananUpdate");
				return;
			}
			const skills = ["new_retuxi", "qiaobian", "gz_xiaoguo", "gz_jieyue", "gz_duanliang"];
			game.countPlayer(current => {
				if (current.hasSkill("new_retuxi")) {
					skills.remove("new_retuxi");
				}
				if (current.hasSkill("qiaobian")) {
					skills.remove("qiaobian");
				}
				if (current.hasSkill("gz_xiaoguo")) {
					skills.remove("gz_xiaoguo");
				}
				if (current.hasSkill("gz_jieyue")) {
					skills.remove("gz_jieyue");
				}
				if (current.hasSkill("gz_duanliang")) {
					skills.remove("gz_duanliang");
				}
			});
			if (!skills.length) {
				return;
			}
			const str = skills.map(skill => `【${get.translation(skill)}】`).join("、");
			let next = player.chooseToDiscard({
				position: "he",
				prompt: "是否发动【五子良将纛】？",
				prompt2: get.translation(`弃置一张牌并暗置一张武将牌，获得以下技能中的一个直到下回合开始：${str}`),
				ai: card => {
					const skills = _status.event.skills;
					const player = _status.event.player;
					let rank = 0;
					if (skills.includes("new_retuxi") && game.countPlayer(current => get.attitude(player, current) < 0 && current.hasGainableCards(player, "h")) > 1) {
						rank = 4;
					}
					if (skills.includes("gz_jieyue") && player.countCards("h", card => get.value(card) < 7) > 1) {
						rank = 5;
					}
					if (skills.includes("qiaobian") && player.countCards("h") > 4) {
						rank = 6;
					}
					if ((get.guozhanRank(player.name1, player) < rank && !player.isUnseen(0)) || (get.guozhanRank(player.name2, player) < rank && !player.isUnseen(1))) {
						return rank + 1 - get.value(card);
					}
					return -1;
				},
			});
			next.logSkill = "g_jianan";
			next.skills = skills;
			const discardResult = await next.forResult();
			if (!discardResult.bool) {
				return;
			}
			const list = ["主将", "副将"];
			if (player.isUnseen(0) || get.is.jun(player)) {
				list.remove("主将");
			}
			if (player.isUnseen(1)) {
				list.remove("副将");
			}
			if (list.length) {
				const control =
					list.length === 1
						? list[0]
						: (
								await player
									.chooseControl({
										controls: list,
										prompt: "请选择暗置一张武将牌",
										ai: () => (get.guozhanRank(player.name1, player) < get.guozhanRank(player.name2, player) ? "主将" : "副将"),
									})
									.forResult()
							).control;
				if (!control) {
					return;
				}
				await player.hideCharacter(control === "主将" ? 0 : 1);
			}
			const { control: link } = await player
				.chooseControl({
					controls: skills,
					prompt: "选择获得其中的一个技能直到君主的回合开始",
					ai: () => {
						if (skills.includes("qiaobian") && player.countCards("h") > 3) {
							return "qiaobian";
						}
						if (skills.includes("gz_jieyue") && player.hasCards("h", card => get.value(card) < 7)) {
							return "gz_jieyue";
						}
						if (skills.includes("new_retuxi")) {
							return "new_retuxi";
						}
						return skills.randomGet();
					},
				})
				.forResult();
			player.addTempSkill(link, { global: "jiananUpdate" });
			player.addTempSkill("jianan_eff", { global: "jiananUpdate" });
			game.log(player, "获得了技能", `#g【${get.translation(link)}】`);
		},
	},
	gz_duanliang: {
		locked: false,
		audio: ["duanliang11.mp3", "duanliang12.mp3"], // 未来可期未来改
		enable: "chooseToUse",
		/**
		 * @param {Card} card
		 * @returns {boolean}
		 */
		filterCard(card) {
			if (get.type(card) != "basic" && get.type(card) != "equip") {
				return false;
			}
			return get.color(card) == "black";
		},
		/**
		 * @param {GameEvent} _event
		 * @param {PlayerGuozhan} player
		 * @returns {boolean}
		 */
		filter(_event, player) {
			if (player.hasSkill("gz_duanliang_off")) {
				return false;
			}
			return player.countCards("hes", { type: ["basic", "equip"], color: "black" }) > 0;
		},
		position: "hes",
		viewAs: {
			name: "bingliang",
		},
		onuse(result, player) {
			if (get.distance(player, result.targets[0]) > 2) {
				player.addTempSkill("gz_duanliang_off");
			}
		},
		prompt: "将一黑色的基本牌或装备牌当兵粮寸断使用",
		check(card) {
			return 6 - get.value(card);
		},
		mod: {
			targetInRange(card, player, target) {
				if (card.name == "bingliang") {
					return true;
				}
			},
		},
		ai: {
			order: 9,
			basic: {
				order: 1,
				useful: 1,
				value: 4,
			},
			result: {
				target(player, target) {
					if (target.hasJudge("caomu")) {
						return 0;
					}
					return -1.5 / Math.sqrt(target.countCards("h") + 1);
				},
			},
			tag: {
				skip: "phaseDraw",
			},
		},
		subSkill: {
			off: {
				sub: true,
			},
		},
	},
	gz_duoshi: {
		audio: ["duoshi1.mp3", "duoshi2.mp3"],
		trigger: { player: "phaseUseBegin" },
		filter(event, player) {
			return player.hasUseTarget(new lib.element.VCard({ name: "yiyi", isCard: true }));
		},
		direct: true,
		preHidden: true,
		async content(event, trigger, player) {
			await player
				.chooseUseTarget(get.prompt2(event.name), new lib.element.VCard({ name: "yiyi", isCard: true }), false)
				.set("hiddenSkill", event.name)
				.set("logSkill", event.name);
		},
	},
	gz_jieyue: {
		audio: ["jieyue1.mp3", "jieyue2.mp3"],
		trigger: {
			player: "phaseZhunbeiBegin",
		},
		filter(event, player) {
			return (
				player.countCards("h") > 0 &&
				game.hasPlayer(function (current) {
					return current != player && current.identity != "wei";
				})
			);
		},
		preHidden: true,
		async cost(event, _trigger, player) {
			event.result = await player
				.chooseCardTarget({
					prompt: get.prompt2("gz_jieyue"),
					position: "h",
					filterCard: true,
					filterTarget(card, player, target) {
						return target.identity != "wei" && target != player;
					},
					ai1(card, player, target) {
						if (get.attitude(player, target) > 0) {
							return 11 - get.value(card);
						}
						return 7 - get.value(card);
					},
					ai2(target) {
						var att = get.attitude(get.event().player, target);
						if (att < 0) {
							return -att;
						}
						return 1;
					},
				})
				.setHiddenSkill("gz_jieyue")
				.forResult();
		},
		logTarget: "targets",
		async content(event, _trigger, player) {
			const { targets, cards } = event;
			const target = targets[0];

			await player.give(cards, target);

			const junlingResult = await player.chooseJunlingFor(target).forResult();
			const { junling, targets: junlingTargets } = junlingResult;

			const choiceList = [];
			choiceList.push(`执行该军令，然后${get.translation(player)}摸一张牌`);
			choiceList.push(`令${get.translation(player)}摸牌阶段额外摸三张牌`);

			const chooseJunlingResult = await target.chooseJunlingControl(player, junling, junlingTargets).set("prompt", "节钺").set("choiceList", choiceList).set("ai", chooseJunlingCheck).forResult();

			if (chooseJunlingResult.index == 0) {
				await target.carryOutJunling(player, junling, junlingTargets);
				await player.draw();
			} else {
				player.addTempSkill("gz_jieyue_eff");
			}

			return;

			function chooseJunlingCheck() {
				if (get.attitude(target, player) > 0) {
					return get.junlingEffect(player, junling, target, junlingTargets, target) > 1 ? 0 : 1;
				}
				return get.junlingEffect(player, junling, target, junlingTargets, target) >= -1 ? 0 : 1;
			}
		},
		ai: {
			threaten: 2,
		},
		subSkill: {
			eff: {
				trigger: {
					player: "phaseDrawBegin2",
				},
				filter(event, _player) {
					return !event.numFixed;
				},
				charlotte: true,
				silent: true,
				async content(_event, trigger, _player) {
					trigger.num += 3;
				},
				sub: true,
			},
		},
	},
	gz_liegong: {
		audio: ["liegong1.mp3", "liegong2.mp3"],
		trigger: {
			player: "useCardToPlayered",
		},
		locked: false,
		filter(event, player) {
			return event.card.name == "sha" && player.hp <= event.target.hp;
		},
		preHidden: true,
		async cost(event, trigger, player) {
			const target = get.translation(trigger.target);
			const card = get.translation(trigger.card);

			const next = player.chooseControl("cancel2");

			next.set("prompt", get.prompt("gz_liegong", trigger.target));
			next.set("choiceList", [`令${card}对${target}的伤害+1`, `令${target}不能响应${card}`]);
			next.set("ai", check);
			next.setHiddenSkill("gz_liegong");

			const result = await next.forResult();

			event.result = {
				bool: result.control != "cancel2",
				targets: [trigger.target],
				cost_data: {
					index: result.index,
					control: result.control,
				},
			};

			return;

			function check() {
				const player = get.player();
				const target = get.event().getTrigger().target;

				if (get.attitude(player, target) > 0) {
					return 2;
				}

				return target.mayHaveShan(player, "use") ? 1 : 0;
			}
		},
		logTarget: "targets",
		async content(event, trigger, player) {
			const [target] = event.targets;

			const { index } = event.cost_data;

			if (index == 1) {
				game.log(trigger.card, "不可被", target, "响应");
				// @ts-expect-error 类型系统未来可期
				trigger.directHit.add(target);
			} else {
				game.log(trigger.card, "对", target, "的伤害+1");
				// @ts-expect-error 类型系统未来可期
				const map = trigger.getParent()?.customArgs;
				const id = target.playerid;
				map[id] ??= {};
				map[id].extraDamage ??= 0;
				map[id].extraDamage++;
			}
		},
		mod: {
			targetInRange(card, player, target) {
				if (card.name == "sha" && target.countCards("h") < player.countCards("h")) {
					return true;
				}
			},
			attackRange(player, distance) {
				if (get.zhu(player, "shouyue")) {
					return distance + 1;
				}
			},
		},
	},
	gz_longdan: {
		audio: ["longdan_sha1.mp3", "longdan_sha2.mp3"],
		group: ["gz_longdan_sha", "gz_longdan_shan", "gz_longdan_draw", "gz_longdan_shamiss", "gz_longdan_shanafter"],
		subSkill: {
			shanafter: {
				sub: true,
				audio: ["longdan_sha1.mp3", "longdan_sha2.mp3"],
				trigger: {
					player: "useCard",
				},
				//priority:1,
				filter(event, _player) {
					// @ts-expect-error 类型系统未来可期
					return event.skill == "gz_longdan_shan" && event.getParent(2)?.name == "sha";
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseTarget("是否发动【龙胆】令一名其他角色回复1点体力？", function (card, player, target) {
							return target != _status.event?.source && target != player && target.isDamaged();
						})
						.set("ai", function (target) {
							return get.attitude(_status.event?.player, target);
						})
						// @ts-expect-error 类型系统未来可期
						.set("source", trigger.getParent(2)?.player)
						.forResult();
				},
				logTarget: "targets",
				async content(event, _trigger, _player) {
					await event.targets[0].recover();
				},
			},
			shamiss: {
				sub: true,
				audio: ["longdan_sha1.mp3", "longdan_sha2.mp3"],
				trigger: {
					player: "shaMiss",
				},
				filter(event, player) {
					return event.skill == "gz_longdan_sha";
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseTarget("是否发动【龙胆】对一名其他角色造成1点伤害？", function (card, player, target) {
							return target != _status.event?.target && target != player;
						})
						.set("ai", function (target) {
							return -get.attitude(_status.event?.player, target);
						})
						.set("target", trigger.target)
						.forResult();
				},
				logTarget: "targets",
				async content(event, _trigger, _player) {
					await event.targets[0].damage();
				},
			},
			draw: {
				trigger: {
					player: ["useCard", "respond"],
				},
				audio: ["longdan_sha1.mp3", "longdan_sha2.mp3"],
				forced: true,
				locked: false,
				filter(event, player) {
					if (!get.zhu(player, "shouyue")) {
						return false;
					}
					return event.skill == "gz_longdan_sha" || event.skill == "gz_longdan_shan";
				},
				async content(_event, _trigger, player) {
					player.draw();
					//player.storage.fanghun2++;
				},
				sub: true,
			},
			sha: {
				audio: ["longdan_sha1.mp3", "longdan_sha2.mp3"],
				enable: ["chooseToUse", "chooseToRespond"],
				filterCard: {
					name: "shan",
				},
				viewAs: {
					name: "sha",
				},
				position: "hs",
				viewAsFilter(player) {
					if (!player.countCards("hs", "shan")) {
						return false;
					}
				},
				prompt: "将一张闪当杀使用或打出",
				check() {
					return 1;
				},
				ai: {
					effect: {
						target(card, player, target, current) {
							if (get.tag(card, "respondSha") && current < 0) {
								return 0.6;
							}
						},
					},
					respondSha: true,
					skillTagFilter(player) {
						if (!player.countCards("hs", "shan")) {
							return false;
						}
					},
					order() {
						return get.order({ name: "sha" }) + 0.1;
					},
				},
				sub: true,
			},
			shan: {
				audio: ["longdan_sha1.mp3", "longdan_sha2.mp3"],
				enable: ["chooseToRespond", "chooseToUse"],
				filterCard: {
					name: "sha",
				},
				viewAs: {
					name: "shan",
				},
				position: "hs",
				prompt: "将一张杀当闪使用或打出",
				check() {
					return 1;
				},
				viewAsFilter(player) {
					if (!player.countCards("hs", "sha")) {
						return false;
					}
				},
				ai: {
					respondShan: true,
					skillTagFilter(player) {
						if (!player.countCards("hs", "sha")) {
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
				sub: true,
			},
		},
	},
	gz_paoxiao: {
		audio: ["paoxiao1.mp3", "paoxiao2.mp3"],
		trigger: {
			player: "useCard",
		},
		filter(event, player) {
			// @ts-expect-error 类型系统未来可期
			if (_status.currentPhase != player) {
				return false;
			}
			if (event.card.name != "sha") {
				return false;
			}
			const history = player.getHistory("useCard", evt => {
				return evt.card.name == "sha";
			});
			return history && history.indexOf(event) == 1;
		},
		forced: true,
		preHidden: true,
		async content(_event, _trigger, player) {
			await player.draw();
		},
		mod: {
			cardUsable(card, player, num) {
				if (card.name == "sha") {
					return Infinity;
				}
			},
		},
		ai: {
			unequip: true,
			skillTagFilter(player, tag, arg) {
				if (!get.zhu(player, "shouyue")) {
					return false;
				}
				if (arg && arg.name == "sha") {
					return true;
				}
				return false;
			},
		},
	},
	gz_tieji: {
		audio: ["retieji1.mp3", "retieji2.mp3"],
		trigger: {
			player: "useCardToPlayered",
		},
		check(event, player) {
			return get.attitude(player, event.target) < 0;
		},
		filter(event) {
			return event.card.name == "sha";
		},
		logTarget: "target",
		async content(_event, trigger, player) {
			const { target } = trigger;

			/** @type {string[]} */
			const addingSkills = [];
			const targetMainShowing = !target.isUnseen(0);
			const targetViceShowing = !target.isUnseen(1);
			if (get.zhu(player, "shouyue")) {
				if (targetMainShowing) {
					addingSkills.push("fengyin_main");
				}
				if (targetViceShowing) {
					addingSkills.push("fengyin_vice");
				}
			} else {
				const controls = [];
				if (targetMainShowing && !target.hasSkill("fengyin_main")) {
					controls.push("主将");
				}
				if (targetViceShowing && !target.hasSkill("fengyin_vice")) {
					controls.push("副将");
				}

				/** @type {?Partial<Result>} */
				let result = null;

				if (controls.length == 1) {
					result = { control: controls[0] };
				} else if (controls.length > 1) {
					result = await player
						.chooseControl(controls)
						.set("ai", () => {
							let choice = "主将";
							const skills = lib.character[target.name2][3];
							for (const skill of skills) {
								const info = get.info(skill);
								if (info?.ai?.maixie) {
									choice = "副将";
									break;
								}
							}
							return choice;
						})
						.set("prompt", `请选择一个武将牌，令${get.translation(target)}该武将牌上的非锁定技全部失效。`)
						.forResult();
				}

				if (result?.control) {
					const map = {
						主将: "fengyin_main",
						副将: "fengyin_vice",
					};

					addingSkills.push(map[result.control]);
				}
			}

			addingSkills.forEach(skill => {
				target.addTempSkill(skill);
			});

			const result = await player.judge(() => 0).forResult();

			// @ts-expect-error 类型系统未来可期
			const suit = get.suit(result.card);
			const num = target.countCards("h", "shan");
			const result2 = await target
				.chooseToDiscard("请弃置一张" + get.translation(suit) + "牌，否则不能使用闪抵消此杀", "he", function (card) {
					// @ts-expect-error 类型系统未来可期
					return get.suit(card) == get.event().suit;
				})
				.set("ai", card => {
					const num = get.event().num;
					if (num == 0) {
						return 0;
					}
					if (card.name == "shan") {
						return num > 1 ? 2 : 0;
					}
					return 8 - get.value(card);
				})
				.set("num", num)
				.set("suit", suit)
				.forResult();

			if (result2 && !result2.bool) {
				// @ts-expect-error 类型系统未来可期
				trigger.getParent().directHit.add(trigger.target);
			}
		},
	},
	gz_wusheng: {
		audio: ["wusheng1.mp3", "wusheng2.mp3"],
		enable: ["chooseToRespond", "chooseToUse"],
		filterCard(card, player) {
			if (get.zhu(player, "shouyue")) {
				return true;
			}
			return get.color(card) == "red";
		},
		locked: false,
		position: "hes",
		viewAs: {
			name: "sha",
		},
		viewAsFilter(player) {
			if (get.zhu(player, "shouyue")) {
				if (!player.countCards("hes")) {
					return false;
				}
			} else {
				if (!player.countCards("hes", { color: "red" })) {
					return false;
				}
			}
		},
		prompt: "将一张红色牌当杀使用或打出",
		check(card) {
			const val = get.value(card);
			const event = get.event();
			if (event.name == "chooseToRespond") {
				return 1 / Math.max(0.1, val);
			}
			return 5 - val;
		},
		mod: {
			targetInRange(card) {
				if (get.suit(card) == "diamond" && card.name == "sha") {
					return true;
				}
			},
		},
		ai: {
			respondSha: true,
			skillTagFilter(player) {
				if (get.zhu(player, "shouyue")) {
					if (!player.countCards("hes")) {
						return false;
					}
				} else {
					if (!player.countCards("hes", { color: "red" })) {
						return false;
					}
				}
			},
		},
	},
	gz_xiaoguo: {
		audio: ["xiaoguo1.mp3", "xiaoguo2.mp3"],
		trigger: {
			global: "phaseZhunbeiBegin",
		},
		filter(event, player) {
			return (
				event.player != player &&
				player.countCards("h", card => {
					if (_status.connectMode) {
						return true;
					}
					// @ts-expect-error 类型系统未来可期
					return get.type(card) == "basic" && lib.filter.cardDiscardable(card, player);
				}) > 0
			);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseToDiscard(
					get.prompt2("gz_xiaoguo", trigger.player),
					(card, player) => {
						return get.type(card) == "basic";
					},
					[1, Infinity]
				)
				.set("complexSelect", true)
				.set("ai", card => {
					const player = get.event().player,
						target = get.event().getTrigger().player;
					const effect = get.damageEffect(target, player, player);
					const cards = target.getCards("e", card => get.attitude(player, target) * get.value(card, target) < 0);
					if (effect <= 0 && !cards.length) {
						return 0;
					}
					if (ui.selected.cards.length > cards.length - (effect <= 0 ? 1 : 0)) {
						return 0;
					}
					return 1 / (get.value(card) || 0.5);
				})
				.set("logSkill", ["gz_xiaoguo", trigger.player])
				.setHiddenSkill("gz_xiaoguo")
				.forResult();
		},
		popup: false,
		preHidden: true,
		async content(event, trigger, player) {
			const num = trigger.player.countCards("e");
			const num2 = event.cards.length;
			await player.discardPlayerCard(trigger.player, "e", num2, true, "allowChooseAll");
			if (num2 > num) {
				await trigger.player.damage();
			}
		},
	},
	haoshi: {
		audio: 2,
		trigger: { player: "phaseDrawBegin2" },
		filter(event, player) {
			return !event.numFixed;
		},
		preHidden: true,
		check(event, player) {
			return (
				player.countCards("h") + 2 + event.num <= 5 ||
				game.hasPlayer(function (target) {
					return (
						player !== target &&
						!game.hasPlayer(function (current) {
							return current !== player && current !== target && current.countCards("h") < target.countCards("h");
						}) &&
						get.attitude(player, target) > 0
					);
				})
			);
		},
		async content(event, trigger, player) {
			trigger.num += 2;
			player.addSkill("haoshi2");
		},
		ai: {
			threaten: 2,
			noh: true,
			skillTagFilter(player, tag) {
				if (tag == "noh") {
					if (player.countCards("h") != 2) {
						return false;
					}
				}
			},
		},
	},
	haoshi2: {
		trigger: { player: "phaseDrawEnd" },
		forced: true,
		popup: false,
		audio: false,
		sourceSkill: "haoshi",
		async content(event, trigger, player) {
			player.removeSkill("haoshi2");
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
						return get.attitude(_status.event.player, target);
					},
				})
				.forResult();
			if (result.targets && result.targets[0]) {
				await player.give(result.cards, result.targets[0]);
			}
		},
	},
	hongfa: {
		audio: 3,
		locked: false,
		derivation: "huangjintianbingfu",
		unique: true,
		forceunique: true,
		lordSkill: true,
		trigger: { player: "phaseZhunbeiBegin" },
		forced: true,
		init(player) {
			player.markSkill("huangjintianbingfu");
		},
		filter(event, player) {
			return player.getExpansions("huangjintianbingfu").length === 0 && get.population("qun") > 0;
		},
		async content(event, trigger, player) {
			const cards = get.cards(get.population("qun"));
			await player.addToExpansion({ cards, animate: "gain2", gaintag: ["huangjintianbingfu"] });
		},
		ai: {
			threaten: 2,
		},
		group: "hongfa_hp",
		global: ["huangjintianbingfu", "hongfa_use", "hongfa_respond"],
		subSkill: {
			hp: {
				audio: "huangjintianbingfu3.mp3",
				trigger: { player: "loseHpBefore" },
				filter(event, player) {
					return player.getExpansions("huangjintianbingfu").length > 0;
				},
				async cost(event, trigger, player) {
					const result = await player
						.chooseCardButton({
							prompt: get.prompt("hongfa"),
							cards: player.getExpansions("huangjintianbingfu"),
							ai: () => 1,
						})
						.forResult();
					event.result = { bool: result.bool, cards: result.links };
				},
				async content(event, trigger, player) {
					const next = player.loseToDiscardpile({ cards: event.cards });
					trigger.cancel();
					await next;
				},
			},
		},
	},
	hongfa_respond: {
		audio: ["huangjintianbingfu1.mp3", "huangjintianbingfu2.mp3"],
		forceaudio: true,
		trigger: { player: "chooseToRespondBegin" },
		direct: true,
		filter(event, player) {
			if (event.responded) {
				return false;
			}
			if (!event.filterCard({ name: "sha" })) {
				return false;
			}
			const zhu = get.zhu(player, "hongfa");
			if (zhu && zhu.getExpansions("huangjintianbingfu").length > 0) {
				return true;
			}
			return false;
		},
		async content(event, trigger, player) {
			const zhu = get.zhu(player, "hongfa");
			const result = await player
				.chooseCardButton({
					prompt: get.prompt("huangjintianbingfu"),
					cards: zhu.getExpansions("huangjintianbingfu"),
					ai: () => (_status.event.goon ? 1 : 0),
				})
				.set("goon", !player.hasCards("h", "sha"))
				.forResult();
			if (!result.bool) {
				return;
			}
			const card = result.links[0];
			trigger.untrigger();
			trigger.responded = true;
			trigger.result = { bool: true, card: { name: "sha" }, cards: [card] };
			player.logSkill("hongfa_respond", get.zhu(player, "hongfa"));
		},
	},
	hongfa_use: {
		audio: ["huangjintianbingfu1.mp3", "huangjintianbingfu2.mp3"],
		forceaudio: true,
		enable: "chooseToUse",
		filter(event, player) {
			if (!event.filterCard({ name: "sha" }, player)) {
				return false;
			}
			const zhu = get.zhu(player, "hongfa");
			if (zhu && zhu.getExpansions("huangjintianbingfu").length > 0) {
				return true;
			}
			return false;
		},
		chooseButton: {
			dialog(event, player) {
				const zhu = get.zhu(player, "hongfa");
				return ui.create.dialog("黄巾天兵符", zhu.getExpansions("huangjintianbingfu"), "hidden");
			},
			backup(links, player) {
				return {
					filterCard() {
						return false;
					},
					selectCard: -1,
					viewAs: { name: "sha", cards: links },
					cards: links,
					async precontent(event, trigger, player) {
						const cards = lib.skill.hongfa_use_backup.cards;
						event.result.cards = cards;
						player.logSkill("hongfa_use", event.result.targets);
					},
				};
			},
			prompt(links, player) {
				return "选择杀的目标";
			},
		},
		ai: {
			respondSha: true,
			skillTagFilter(player) {
				const zhu = get.zhu(player, "hongfa");
				if (zhu && zhu.getExpansions("huangjintianbingfu").length > 0) {
					return true;
				}
				return false;
			},
			order() {
				return get.order({ name: "sha" }) - 0.1;
			},
			result: {
				player(player) {
					if (player.hasCards("h", "sha")) {
						return 0;
					}
					return 1;
				},
			},
		},
	},
	huangjintianbingfu: {
		audio: 3,
		unique: true,
		forceunique: true,
		nopop: true,
		mark: true,
		onremove(player, skill) {
			const cards = player.getExpansions(skill);
			if (cards.length) {
				player.loseToDiscardpile({ cards });
			}
		},
		intro: {
			content: "expansion",
			markcount: "expansion",
			mark(dialog, storage, player) {
				const content = player.getExpansions("huangjintianbingfu");
				if (content && content.length) {
					dialog.addSmall(content);
				}
				dialog.addText('<ul style="margin-top:5px;padding-left:22px;"><li>锁定技，当你计算群势力角色数时，每一张“天兵”均可视为一名群势力角色。<li>每当你失去体力时，你可改为将一张“天兵”置入弃牌堆。<li>与你势力相同的角色可将一张“天兵”当【杀】使用或打出。', false);
			},
		},
	},
	jiahe: {
		audio: true,
		unique: true,
		forceunique: true,
		lordSkill: true,
		mark: true,
		derivation: ["yuanjiangfenghuotu", "jiahe_reyingzi", "jiahe_haoshi", "jiahe_shelie", "jiahe_duoshi"],
		global: ["yuanjiangfenghuotu", "jiahe_damage", "jiahe_put", "jiahe_skill"],
		init(player) {
			player.markSkill("yuanjiangfenghuotu");
		},
	},
	jiahe_damage: {
		audio: ["yuanjiangfenghuotu3.mp3", "yuanjiangfenghuotu4.mp3"],
		forceaudio: true,
		ai: {
			threaten: 2,
		},
		trigger: { player: "damageEnd" },
		forced: true,
		filter(event, player) {
			return event.card && (event.card.name === "sha" || get.type(event.card, "trick") === "trick") && player.getExpansions("yuanjiangfenghuotu").length > 0;
		},
		async content(event, trigger, player) {
			const result = await player
				.chooseCardButton({
					prompt: "将一张“烽火”置入弃牌堆",
					cards: player.getExpansions("yuanjiangfenghuotu"),
					forced: true,
				})
				.forResult();
			if (result.bool) {
				await player.loseToDiscardpile({ cards: [result.links[0]] });
			}
		},
	},
	jiahe_duoshi: {
		audio: 2,
		inherit: "gz_duoshi",
	},
	jiahe_haoshi: {
		audio: 2,
		inherit: "haoshi",
	},
	jiahe_put: {
		enable: "phaseUse",
		audio: ["yuanjiangfenghuotu1.mp3", "yuanjiangfenghuotu2.mp3"],
		forceaudio: true,
		filter(event, player) {
			const zhu = get.zhu(player, "jiahe");
			if (zhu) {
				return player.hasCards("he", { type: "equip" });
			}
			return false;
		},
		filterCard: { type: "equip" },
		position: "he",
		usable: 1,
		check(card) {
			const zhu = get.zhu(_status.event.player, "jiahe");
			if (!zhu) {
				return 0;
			}
			const num = 7 - get.value(card);
			if (get.position(card) === "h") {
				if (zhu.getExpansions("huangjintianbingfu").length >= 5) {
					return num - 3;
				}
				return num + 3;
			} else {
				const player = _status.event.player;
				const zhu = get.zhu(player, "jiahe");
				if (
					player.hasCards("h", card => {
						return get.type(card) === "equip" && get.subtype(card) === "sub" && player.hasValueTarget(card);
					})
				) {
					return num + 4;
				}
				if (zhu.getExpansions("yuanjiangfenghuotu").length >= 5 && !player.hasSkillTag("noe")) {
					return num - 5;
				}
			}
			return num;
		},
		discard: false,
		lose: false,
		delay: false,
		prepare(cards, player) {
			const zhu = get.zhu(player, "jiahe");
			player.line(zhu);
		},
		async content(event, trigger, player) {
			const zhu = get.zhu(player, "jiahe");
			const next = zhu.addToExpansion({ cards: event.cards, source: player, animate: "give" });
			next.gaintag.add("yuanjiangfenghuotu");
			await next;
		},
		ai: {
			order(item, player) {
				if (
					player.hasSkillTag("noe") ||
					!player.hasCards("h", card => {
						return get.type(card) === "equip" && !player.canEquip(card) && player.hasValueTarget(card);
					})
				) {
					return 1;
				}
				return 10;
			},
			result: {
				player: 1,
			},
		},
	},
	jiahe_reyingzi: {
		audio: 2,
		inherit: "reyingzi",
	},
	jiahe_shelie: {
		audio: 2,
		inherit: "shelie",
	},
	jiahe_skill: {
		trigger: { player: "phaseZhunbeiBegin" },
		direct: true,
		audio: ["yuanjiangfenghuotu1.mp3", "yuanjiangfenghuotu2.mp3"],
		forceaudio: true,
		filter(event, player) {
			const zhu = get.zhu(player, "jiahe");
			if (zhu && zhu.getExpansions("yuanjiangfenghuotu").length) {
				return true;
			}
			return false;
		},
		async content(event, trigger, player) {
			const zhu = get.zhu(player, "jiahe");
			const num = zhu.getExpansions("yuanjiangfenghuotu").length;
			const skillMap = {
				reyingzi: "jiahe_reyingzi",
				haoshi: "jiahe_haoshi",
				shelie: "jiahe_shelie",
				gz_duoshi: "jiahe_duoshi",
			};
			let done = false;
			while (true) {
				const controls = [];
				if (num >= 1 && !(player.hasSkill("reyingzi") || player.hasSkill("jiahe_reyingzi"))) {
					controls.push("reyingzi");
				}
				if (num >= 2 && !(player.hasSkill("haoshi") || player.hasSkill("jiahe_haoshi"))) {
					controls.push("haoshi");
				}
				if (num >= 3 && !(player.hasSkill("shelie") || player.hasSkill("jiahe_shelie"))) {
					controls.push("shelie");
				}
				if (num >= 4 && !(player.hasSkill("gz_duoshi") || player.hasSkill("jiahe_duoshi"))) {
					controls.push("gz_duoshi");
				}
				if (!controls.length) {
					return;
				}
				let prompt2 = "你可以获得下列一项技能直到回合结束";
				if (controls.length >= 5) {
					prompt2 += done ? " (2/2)" : " (1/2)";
				}
				controls.push("cancel2");
				const choose = player.chooseControl({
					controls,
					prompt: get.translation("yuanjiangfenghuotu"),
					prompt2,
					ai(_event, player) {
						const controls = _status.event.controls;
						if (controls.includes("haoshi")) {
							const handSize = player.countCards("h");
							if (player.hasSkill("reyingzi") ? handSize === 0 : handSize <= 1) {
								return "haoshi";
							}
						}
						for (const skill of ["shelie", "reyingzi", "gz_duoshi"]) {
							if (controls.includes(skill)) {
								return skill;
							}
						}
						return controls.randomGet();
					},
				});
				choose.set("centerprompt2", true);
				const result = await choose.forResult();
				if (result.control === "cancel2") {
					return;
				}
				const addition = player.addTempSkills(skillMap[result.control]);

				if (!done) {
					player.logSkill("jiahe_put");
				}
				await addition;
				// game.log(player,'获得了技能','【'+get.translation(skill)+'】');
				if (num >= 5 && !done) {
					done = true;
					continue;
				}
				return;
			}
		},
	},
	jianan: {
		audio: 1,
		unique: true,
		forceunique: true,
		derivation: ["wuziliangjiangdao", "new_retuxi", "qiaobian", "gz_xiaoguo", "gz_jieyue", "gz_duanliang"],
		lordSkill: true,
		global: ["wuziliangjiangdao", "g_jianan"],
		init(player) {
			player.markSkill("wuziliangjiangdao");
		},
	},
	jianan_eff: {
		ai: { nomingzhi: true },
	},
	new_retuxi: {
		audio: ["retuxi1.mp3", "retuxi2.mp3"],
		trigger: {
			player: "phaseDrawBegin2",
		},
		direct: true,
		preHidden: true,
		filter(event, player) {
			return (
				event.num > 0 &&
				!event.numFixed &&
				game.hasPlayer(function (target) {
					return target.countCards("h") > 0 && player != target;
				})
			);
		},
		async content(event, trigger, player) {
			let result;

			// step 0
			let num = get.copy(trigger.num);
			if (get.mode() == "guozhan" && num > 2) {
				num = 2;
			}
			result = await player
				.chooseTarget(get.prompt("new_retuxi"), "获得至多" + get.translation(num) + "名角色的各一张手牌，然后少摸等量的牌", [1, num], (card, player, target) => target.countCards("h") > 0 && player != target)
				.set("ai", target => {
					let att = get.attitude(_status.event.player, target);
					if (target.hasSkill("tuntian")) {
						return att / 10;
					}
					return 1 - att;
				})
				.setHiddenSkill("new_retuxi")
				.forResult();

			// step 1
			if (result.bool) {
				result.targets.sortBySeat();
				player.logSkill("new_retuxi", result.targets);
				await player.gainMultiple(result.targets);
				trigger.num -= result.targets.length;
			} else {
				return;
			}

			// step 2
			if (trigger.num <= 0) {
				await game.delay();
			}
		},
		ai: {
			threaten: 1.6,
			expose: 0.2,
		},
	},
	qiaobian: {
		audio: 2,
		trigger: {
			player: ["phaseJudgeBefore", "phaseDrawBefore", "phaseUseBefore", "phaseDiscardBefore"],
		},
		filter(event, player) {
			return player.countCards("h") > 0;
		},
		preHidden: true,
		async cost(event, trigger, player) {
			let check,
				str = "弃置一张手牌并跳过";
			str += ["判定", "摸牌", "出牌", "弃牌"][lib.skill.qiaobian.trigger.player.indexOf(event.triggername)];
			str += "阶段";
			if (trigger.name == "phaseDraw") {
				str += "，然后可以获得至多两名角色各一张手牌";
			}
			if (trigger.name == "phaseUse") {
				str += "，然后可以移动场上的一张牌";
			}
			switch (trigger.name) {
				case "phaseJudge":
					check = player.countCards("j");
					break;
				case "phaseDraw": {
					let i,
						num = 0,
						num2 = 0;
					const players = game.filterPlayer();
					for (i = 0; i < players.length; i++) {
						if (player != players[i] && players[i].countCards("h")) {
							const att = get.attitude(player, players[i]);
							if (att <= 0) {
								num++;
							}
							if (att < 0) {
								num2++;
							}
						}
					}
					check = num >= 2 && num2 > 0;
					break;
				}
				case "phaseUse":
					if (!player.canMoveCard(true)) {
						check = false;
					} else {
						check = game.hasPlayer(function (current) {
							return get.attitude(player, current) > 0 && current.countCards("j");
						});
						if (!check) {
							if (player.countCards("h") > player.hp + 1) {
								check = false;
							} else if (player.countCards("h", { name: "wuzhong" })) {
								check = false;
							} else {
								check = true;
							}
						}
					}
					break;
				case "phaseDiscard":
					check = player.needsToDiscard();
					break;
			}
			event.result = await player
				.chooseToDiscard(get.prompt(event.skill), str, lib.filter.cardDiscardable)
				.set("ai", card => {
					if (!_status.event.check) {
						return -1;
					}
					return 7 - get.value(card);
				})
				.set("check", check)
				.setHiddenSkill(event.skill)
				.forResult();
		},
		async content(event, trigger, player) {
			trigger.cancel();
			game.log(player, "跳过了", "#y" + ["判定", "摸牌", "出牌", "弃牌"][lib.skill.qiaobian.trigger.player.indexOf(event.triggername)] + "阶段");
			if (trigger.name == "phaseUse") {
				if (player.canMoveCard()) {
					await player.moveCard();
				}
			} else if (trigger.name == "phaseDraw") {
				const result = await player
					.chooseTarget([1, 2], "获得至多两名角色各一张手牌", function (card, player, target) {
						return target != player && target.countCards("h");
					})
					.set("ai", function (target) {
						return 1 - get.attitude(_status.event.player, target);
					})
					.forResult();
				if (!result.bool) {
					return;
				}
				result.targets.sortBySeat();
				player.line(result.targets, "green");
				if (!result.targets.length) {
					return;
				}
				await player.gainMultiple(result.targets);
				await game.delay();
			}
		},
		ai: { threaten: 3 },
	},
	reyingzi: {
		audio: 2,
		trigger: { player: "phaseDrawBegin2" },
		forced: true,
		preHidden: true,
		filter(event, player) {
			return !event.numFixed;
		},
		async content(event, trigger, player) {
			trigger.num++;
		},
		ai: {
			threaten: 1.5,
		},
		mod: {
			maxHandcardBase(player, num) {
				return player.maxHp;
			},
		},
	},
	shelie: {
		audio: 2,
		trigger: { player: "phaseDrawBegin1" },
		frequent: true,
		filter(event, player) {
			return !event.numFixed;
		},
		async content(event, trigger, player) {
			trigger.changeToZero();
			const cards = get.cards(5, true);
			await player.showCards(cards, `${get.translation(player)}发动了【${get.translation(event.name)}】`, true).set("clearArena", false);
			const list = cards.map(card => get.suit(card)).unique();
			const result = await player
				.chooseCardButton(`涉猎：获取花色各不相同的牌`, cards, list.length, true)
				.set("filterButton", function (button) {
					for (let i = 0; i < ui.selected.buttons.length; i++) {
						if (get.suit(ui.selected.buttons[i].link) == get.suit(button.link)) {
							return false;
						}
					}
					return true;
				})
				.set("ai", function (button) {
					return get.value(button.link, _status.event.player);
				})
				.forResult();
			game.broadcastAll(ui.clear);
			if (result?.links?.length) {
				await player.gain(result.links, "gain2");
			}
		},
		ai: {
			threaten: 1.2,
		},
	},
	shouyue: {
		audio: true,
		unique: true,
		forceunique: true,
		global: "wuhujiangdaqi",
		derivation: ["wuhujiangdaqi", "gz_wusheng", "gz_paoxiao", "gz_longdan", "gz_tieji", "gz_liegong"],
		mark: true,
		lordSkill: true,
		init(player) {
			player.markSkill("wuhujiangdaqi");
		},
	},
	wuhujiangdaqi: {
		unique: true,
		forceunique: true,
		nopop: true,
		mark: true,
		intro: {
			content: '@<div style="margin-top:-5px"><div class="skill">【武圣】</div><div class="skillinfo">将“红色牌”改为“任意牌”</div><div class="skill">【咆哮】</div><div class="skillinfo">增加描述“你使用的【杀】无视其他角色的防具”</div><div class="skill">【龙胆】</div><div class="skillinfo">增加描述“你每发动一次‘龙胆’便摸一张牌”</div><div class="skill">【铁骑】</div><div class="skillinfo">将“一张明置的武将牌”改为“所有明置的武将牌”</div><div class="skill">【烈弓】</div><div class="skillinfo">增加描述“你的攻击范围+1”</div></div>',
		},
	},
	wuziliangjiangdao: {
		audio: 2,
		nopop: true,
		unique: true,
		forceunique: true,
		mark: true,
		intro: {
			content() {
				return get.translation("wuziliangjiangdao_info");
			},
		},
	},
	yuanjiangfenghuotu: {
		audio: 4,
		unique: true,
		forceunique: true,
		nopop: true,
		mark: true,
		onremove(player, skill) {
			const cards = player.getExpansions(skill);
			if (cards.length) {
				player.loseToDiscardpile({ cards });
			}
		},
		intro: {
			content: "expansion",
			markcount: "expansion",
			mark(dialog, storage, player) {
				const content = player.getExpansions("yuanjiangfenghuotu");
				if (content && content.length) {
					dialog.addSmall(content);
				}
				dialog.addText('<ul style="margin-top:5px;padding-left:22px;"><li>每名吴势力角色的出牌阶段限一次，该角色可以将一张装备牌置于“缘江烽火图”上，称之为“烽火”。<li>根据“烽火”的数量，所有吴势力角色可于其准备阶段选择并获得其中一个技能直到回合结束：一张及以上~英姿；两张及以上~好施；三张及以上~涉猎；四张及以上~度势；五张及以上~可额外选择一项。<li>锁定技，当你受到【杀】或锦囊牌造成的伤害后，你将一张“烽火”置入弃牌堆。', false);
			},
		},
	},
};
