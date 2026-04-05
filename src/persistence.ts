import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import type { AgentStatus } from './agents';

/** Serialized workflow; versioned for future migrations */
export interface WorkflowAgentState {
  id: string;
  label: string;
  status: AgentStatus;
  /** Relative to workspace root */
  promptFileRelative: string;
}

export interface WorkflowFile {
  version: 1;
  projectPrompt: string;
  createdAt: string;
  /** Index into agents array for “current” sequential step */
  sequentialIndex: number;
  agents: WorkflowAgentState[];
}

/**
 * Resolve absolute path to the team output root (e.g. `.ai-dev-team`).
 */
export function getOutputRoot(
  workspaceRoot: string,
  subfolder: string
): string {
  return path.join(workspaceRoot, subfolder.replace(/\\/g, '/'));
}

export function workflowJsonPath(root: string): string {
  return path.join(root, 'workflow.json');
}

export function promptsDir(root: string): string {
  return path.join(root, 'prompts');
}

/**
 * Ensure directories exist and return paths.
 */
export function ensureTeamLayout(root: string): { prompts: string } {
  const p = promptsDir(root);
  fs.mkdirSync(p, { recursive: true });
  return { prompts: p };
}

export async function readWorkflow(
  root: string
): Promise<WorkflowFile | undefined> {
  const fp = workflowJsonPath(root);
  try {
    const raw = await fs.promises.readFile(fp, 'utf8');
    const data = JSON.parse(raw) as WorkflowFile;
    if (data?.version !== 1 || !Array.isArray(data.agents)) {
      return undefined;
    }
    return data;
  } catch {
    return undefined;
  }
}

export async function writeWorkflow(
  root: string,
  workflow: WorkflowFile
): Promise<void> {
  const fp = workflowJsonPath(root);
  await fs.promises.writeFile(fp, JSON.stringify(workflow, null, 2), 'utf8');
}

export async function writePromptFile(
  absolutePath: string,
  content: string
): Promise<void> {
  await fs.promises.writeFile(absolutePath, content, 'utf8');
}

/**
 * Read raw prompt markdown for clipboard / display.
 */
export async function readPromptFile(absolutePath: string): Promise<string> {
  return fs.promises.readFile(absolutePath, 'utf8');
}

export function getConfiguredSubfolder(): string {
  const cfg = vscode.workspace.getConfiguration('aiDevTeamManager');
  return (cfg.get<string>('outputSubfolder') ?? '.ai-dev-team').trim() || '.ai-dev-team';
}
