import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { homedir } from "os";
import { join, dirname } from "path";
import type { ClaudeConfig } from "./types.js";

/**
 * Claude Code stores MCP servers in ~/.claude.json (user/local scope).
 * NOT in ~/.claude/settings.json -- that file is for settings only
 * and mcpServers there are silently ignored by Claude Code.
 * See: https://github.com/anthropics/claude-code/issues/24477
 */
const CLAUDE_CONFIG_PATH = join(homedir(), ".claude.json");
const CLAUDE_EXT_CONFIG_PATH = join(homedir(), ".claude-ext.json");

export function getConfigPath(): string {
	return CLAUDE_CONFIG_PATH;
}

export function getConfigLabel(): string {
	return "~/.claude.json";
}

export function readClaudeConfig(): ClaudeConfig {
	const configPath = getConfigPath();
	return readConfigFile(configPath, getConfigLabel());
}

export function readClaudeExtConfig(): ClaudeConfig {
	return readConfigFile(CLAUDE_EXT_CONFIG_PATH, "~/.claude-ext.json");
}

/**
 * Only a missing file counts as empty. Anything unreadable must throw: callers
 * write the config back, so returning {} here would erase the user's file.
 */
function readConfigFile(path: string, label: string): ClaudeConfig {
	if (!existsSync(path)) {
		return {};
	}

	let config: unknown;
	try {
		config = JSON.parse(readFileSync(path, "utf-8"));
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		throw new Error(`Cannot read ${label}, so nothing was changed: ${reason}`);
	}

	if (typeof config !== "object" || config === null || Array.isArray(config)) {
		throw new Error(
			`Cannot read ${label}, so nothing was changed: expected a JSON object`,
		);
	}
	return config as ClaudeConfig;
}

export function writeClaudeConfig(config: ClaudeConfig): void {
	const configPath = getConfigPath();
	try {
		const dir = dirname(configPath);
		if (!existsSync(dir)) {
			mkdirSync(dir, { recursive: true });
		}
		writeFileSync(configPath, JSON.stringify(config, null, 2));
	} catch (error) {
		console.error(`Failed to write ${getConfigLabel()}:`, error);
		throw error;
	}
}

export function writeClaudeExtConfig(config: ClaudeConfig): void {
	try {
		writeFileSync(CLAUDE_EXT_CONFIG_PATH, JSON.stringify(config, null, 2));
	} catch (error) {
		console.error("Failed to write ~/.claude-ext.json:", error);
		throw error;
	}
}

export function getAllMcpServers(): {
	active: Record<string, any>;
	disabled: Record<string, any>;
} {
	const claudeConfig = readClaudeConfig();
	const claudeExtConfig = readClaudeExtConfig();

	return {
		active: claudeConfig.mcpServers || {},
		disabled: claudeExtConfig.mcpServers || {},
	};
}
