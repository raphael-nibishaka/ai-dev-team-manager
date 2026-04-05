import * as path from 'path';
import * as vscode from 'vscode';
import { DEFAULT_AGENTS, type AgentStatus } from './agents';
import { buildAgentPrompt, buildCursorTeamWorkflowGuide } from './promptBuilder';
import {
  ensureTeamLayout,
  getConfiguredSubfolder,
  getOutputRoot,
  readWorkflow,
  writePromptFile,
  writeWorkflow,
  type WorkflowFile,
  type WorkflowAgentState,
} from './persistence';

/**
 * Orchestrates creating/updating workflow and prompt files from a user project prompt.
 */

function workspaceFolder(): vscode.WorkspaceFolder | undefined {
  return vscode.workspace.workspaceFolders?.[0];
}

/**
 * Generate all agent prompts and workflow.json from the given project prompt.
 */
export async function startNewWorkflow(
  projectPrompt: string
): Promise<WorkflowFile | undefined> {
  const folder = workspaceFolder();
  if (!folder) {
    vscode.window.showErrorMessage(
      'AI Dev Team: Open a folder workspace first.'
    );
    return undefined;
  }

  const sub = getConfiguredSubfolder();
  const root = getOutputRoot(folder.uri.fsPath, sub);
  ensureTeamLayout(root);

  const agents: WorkflowAgentState[] = [];

  for (const def of DEFAULT_AGENTS) {
    const rel = path
      .join(sub, 'prompts', `${def.id}.md`)
      .split(path.sep)
      .join('/');
    const abs = path.join(folder.uri.fsPath, rel);
    const md = buildAgentPrompt(def, projectPrompt);
    await writePromptFile(abs, md);

    agents.push({
      id: def.id,
      label: def.label,
      status: 'ready' as AgentStatus,
      promptFileRelative: rel,
    });
  }

  const workflow: WorkflowFile = {
    version: 1,
    projectPrompt,
    createdAt: new Date().toISOString(),
    sequentialIndex: 0,
    agents,
  };

  await writeWorkflow(root, workflow);

  const guide = buildCursorTeamWorkflowGuide(projectPrompt, agents);
  const guideAbs = path.join(root, 'CURSOR_WORKFLOW.md');
  await writePromptFile(guideAbs, guide);

  const openChoice = await vscode.window.showInformationMessage(
    `AI Dev Team: Split into ${agents.length} Cursor-ready roles under ${sub}/. Run each role in its own Composer/Chat session (see CURSOR_WORKFLOW.md).`,
    'Open Cursor guide'
  );
  if (openChoice === 'Open Cursor guide') {
    const uri = vscode.Uri.file(guideAbs);
    const doc = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(doc, { preview: false });
  }

  return workflow;
}

export async function loadWorkflow(): Promise<WorkflowFile | undefined> {
  const folder = workspaceFolder();
  if (!folder) {
    return undefined;
  }
  const root = getOutputRoot(folder.uri.fsPath, getConfiguredSubfolder());
  return readWorkflow(root);
}

export async function saveWorkflow(workflow: WorkflowFile): Promise<void> {
  const folder = workspaceFolder();
  if (!folder) {
    return;
  }
  const root = getOutputRoot(folder.uri.fsPath, getConfiguredSubfolder());
  await writeWorkflow(root, workflow);
}

/**
 * Absolute path to a prompt file from workflow-relative path.
 */
export function resolvePromptPath(
  promptFileRelative: string
): string | undefined {
  const folder = workspaceFolder();
  if (!folder) {
    return undefined;
  }
  return path.join(folder.uri.fsPath, promptFileRelative);
}

export function getCurrentAgent(
  workflow: WorkflowFile
): WorkflowAgentState | undefined {
  const i = workflow.sequentialIndex;
  if (i < 0 || i >= workflow.agents.length) {
    return undefined;
  }
  return workflow.agents[i];
}

/**
 * Open workflow.json so the user lands in the team output area (reliable across VS Code builds).
 */
/**
 * Open CURSOR_WORKFLOW.md — how to run multiple Cursor sessions as a dev team.
 */
export async function openCursorWorkflowGuide(): Promise<void> {
  const folder = workspaceFolder();
  if (!folder) {
    vscode.window.showErrorMessage('AI Dev Team: Open a folder workspace first.');
    return;
  }
  const root = getOutputRoot(folder.uri.fsPath, getConfiguredSubfolder());
  const uri = vscode.Uri.file(path.join(root, 'CURSOR_WORKFLOW.md'));
  try {
    const doc = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(doc, { preview: false });
  } catch {
    vscode.window.showWarningMessage(
      'AI Dev Team: No CURSOR_WORKFLOW.md yet. Run “Start AI Dev Team” first.'
    );
  }
}

export async function openWorkflowJson(): Promise<void> {
  const folder = workspaceFolder();
  if (!folder) {
    vscode.window.showErrorMessage('AI Dev Team: Open a folder workspace first.');
    return;
  }
  const root = getOutputRoot(folder.uri.fsPath, getConfiguredSubfolder());
  const uri = vscode.Uri.file(path.join(root, 'workflow.json'));
  try {
    const doc = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(doc, { preview: false });
  } catch {
    vscode.window.showWarningMessage(
      'AI Dev Team: No workflow yet. Run “Start AI Dev Team” first.'
    );
  }
}

/** Reset sequential pointer and clear done/running flags (keeps generated markdown). */
export async function resetWorkflowProgress(): Promise<void> {
  const wf = await loadWorkflow();
  if (!wf) {
    vscode.window.showWarningMessage('AI Dev Team: Nothing to reset.');
    return;
  }
  wf.sequentialIndex = 0;
  for (const a of wf.agents) {
    if (a.status === 'done' || a.status === 'running') {
      a.status = 'ready';
    }
  }
  await saveWorkflow(wf);
  vscode.window.showInformationMessage('AI Dev Team: Workflow progress reset.');
}
