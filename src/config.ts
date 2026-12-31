import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { homedir } from "os";
import { join, dirname } from "path";
import type { ClaudeConfig } from "./types.js";

const CLAUDE_SETTINGS_PATH = join(homedir(), ".claude", "settings.json");
const CLAUDE_LEGACY_CONFIG_PATH = join(homedir(), ".claude.json");
const CLAUDE_EXT_CONFIG_PATH = join(homedir(), ".claude-ext.json");

/**
 * Detect which config file holds MCP servers.
 * Prefers ~/.claude/settings.json (v2.1.61+), falls back to ~/.claude.json (legacy).
 */
function detectConfigPath(): string {
	// If settings.json exists and has mcpServers, use it
	if (existsSync(CLAUDE_SETTINGS_PATH)) {
		try {
			const content = readFileSync(CLAUDE_SETTINGS_PATH, "utf-8");
			const parsed = JSON.parse(content);
			if (parsed.mcpServers) {
				return CLAUDE_SETTINGS_PATH;
			}
		} catch {
			// Fall through
		}
	}

	// If legacy .claude.json has mcpServers, use it
	if (existsSync(CLAUDE_LEGACY_CONFIG_PATH)) {
		try {
			const content = readFileSync(CLAUDE_LEGACY_CONFIG_PATH, "utf-8");
			const parsed = JSON.parse(content);
			if (parsed.mcpServers) {
				return CLAUDE_LEGACY_CONFIG_PATH;
			}
		} catch {
			// Fall through
		}
	}

	// Default to settings.json for new installations
	return CLAUDE_SETTINGS_PATH;
}

let resolvedConfigPath: string | null = null;

export function getConfigPath(): string {
	if (!resolvedConfigPath) {
		resolvedConfigPath = detectConfigPath();
	}
	return resolvedConfigPath;
}

export function getConfigLabel(): string {
	const p = getConfigPath();
	if (p === CLAUDE_SETTINGS_PATH) {
		return "~/.claude/settings.json";
	}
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
