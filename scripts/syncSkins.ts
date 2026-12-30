import fs from "node:fs";
import path from "node:path";

export interface SkinEntry {
	id: string;
	name: string;
	image: string;
	skills?: Record<string, string[]>;
	die?: string[];
	builtin?: boolean;
}

export interface SkinManifest {
	version: number;
	generatedAt: string;
	maxPerHero: number;
	heroes: Record<string, SkinEntry[]>;
}

const ROOT_DIR = path.resolve(import.meta.dirname, "..");
const CORE_DIR = path.join(ROOT_DIR, "apps", "core");
const IMAGE_SKIN_DIR = path.join(CORE_DIR, "image", "skin");
const AUDIO_SKIN_DIR = path.join(CORE_DIR, "audio", "skin");
const MANIFEST_PATH = path.join(CORE_DIR, "game", "skinManifest.json");

const IMAGE_EXTS = new Set([".webp", ".jpg", ".jpeg", ".png"]);
const AUDIO_EXTS = new Set([".mp3", ".ogg", ".wav"]);

const maxArg = process.argv.find(arg => arg.startsWith("--max="));
const MAX_PER_HERO = maxArg ? Math.max(1, Number.parseInt(maxArg.slice("--max=".length), 10) || 3) : 3;

function toPosix(relPath: string): string {
	return relPath.split(path.sep).join("/");
}

function scanVoiceFolder(heroId: string, skinName: string): { skills: Record<string, string[]>; die: string[] } {
	const skills: Record<string, string[]> = {};
	const die: string[] = [];
	const dir = path.join(AUDIO_SKIN_DIR, heroId, skinName);
	if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
		return { skills, die };
	}

	const files = fs
		.readdirSync(dir, { withFileTypes: true })
		.filter(e => e.isFile() && AUDIO_EXTS.has(path.extname(e.name).toLowerCase()))
		.map(e => e.name)
		.sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: true }));

	for (const file of files) {
		const ext = path.extname(file);
		const stem = file.slice(0, -ext.length);
		const rel = toPosix(path.join("audio", "skin", heroId, skinName, file));

		// 阵亡语音命名规范：die.mp3 / die1.mp3 / <heroId>.mp3 / <heroId>_die.mp3
		if (/^die\d*$/i.test(stem) || stem.toLowerCase() === heroId.toLowerCase() || stem.toLowerCase() === `${heroId.toLowerCase()}_die`) {
			die.push(rel);
			continue;
		}

		// 技能语音命名规范：wusheng1.mp3 / wusheng2.mp3 / sja_wusheng1.mp3 -> 归入基础技能名
		const normalizedSkill = stem.replace(/\d+$/, "").replace(/^sja_/, "");
		if (!normalizedSkill) {
			continue;
		}
		skills[normalizedSkill] ??= [];
		skills[normalizedSkill].push(rel);
	}

	return { skills, die };
}

function main(): void {
	fs.mkdirSync(IMAGE_SKIN_DIR, { recursive: true });
	fs.mkdirSync(AUDIO_SKIN_DIR, { recursive: true });

	const heroes: Record<string, SkinEntry[]> = {};
	let externalSkinCount = 0;
	let audioFileCount = 0;
	let totalImageBytes = 0;
	let totalAudioBytes = 0;
	const oversizedImages: string[] = [];

	// 1. 扫描外部放入的皮肤图与配套语音（image/skin/<heroId>/ + audio/skin/<heroId>/<skinName>/）
	const heroDirs = fs
		.readdirSync(IMAGE_SKIN_DIR, { withFileTypes: true })
		.filter(e => e.isDirectory())
		.map(e => e.name)
		.sort();

	for (const heroId of heroDirs) {
		const dir = path.join(IMAGE_SKIN_DIR, heroId);
		const imageFiles = fs
			.readdirSync(dir, { withFileTypes: true })
			.filter(e => e.isFile() && IMAGE_EXTS.has(path.extname(e.name).toLowerCase()))
			.map(e => e.name)
			.sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: true }))
			.slice(0, MAX_PER_HERO);

		if (!imageFiles.length) {
			continue;
		}

		heroes[heroId] ??= [];
		for (const file of imageFiles) {
			const ext = path.extname(file);
			const skinName = file.slice(0, -ext.length);
			const fullPath = path.join(dir, file);
			const size = fs.statSync(fullPath).size;
			totalImageBytes += size;
			if (size > 350 * 1024) {
				oversizedImages.push(`${heroId}/${file} (${(size / 1024).toFixed(0)} KB)`);
			}

			const { skills, die } = scanVoiceFolder(heroId, skinName);
			const entry: SkinEntry = {
				id: `ext:${heroId}/${skinName}`,
				name: skinName,
				image: toPosix(path.join("image", "skin", heroId, file)),
			};
			if (Object.keys(skills).length > 0) {
				entry.skills = skills;
				for (const list of Object.values(skills)) {
					audioFileCount += list.length;
					for (const rel of list) {
						totalAudioBytes += fs.statSync(path.join(CORE_DIR, rel)).size;
					}
				}
			}
			if (die.length > 0) {
				entry.die = die;
				audioFileCount += die.length;
				for (const rel of die) {
					totalAudioBytes += fs.statSync(path.join(CORE_DIR, rel)).size;
				}
			}

			heroes[heroId].push(entry);
			externalSkinCount++;
		}
	}

	const manifest: SkinManifest = {
		version: 1,
		generatedAt: new Date().toISOString(),
		maxPerHero: MAX_PER_HERO,
		heroes,
	};

	fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, "\t") + "\n", "utf8");
	console.log(`[sync:skins] 清单已更新: ${Object.keys(heroes).length} 位武将（外部皮肤 ${externalSkinCount} 套 / ${(totalImageBytes / 1048576).toFixed(2)} MB，专属语音 ${audioFileCount} 条 / ${(totalAudioBytes / 1048576).toFixed(2)} MB）`);
	if (oversizedImages.length > 0) {
		console.warn(`[sync:skins] 提示：以下 ${oversizedImages.length} 张皮肤大于 350KB，建议转 WebP 减小线上体积:\n  - ${oversizedImages.slice(0, 10).join("\n  - ")}`);
	}
}

main();
