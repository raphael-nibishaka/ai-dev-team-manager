import * as vscode from 'vscode';
import { isTeamAgentItem, TeamTreeProvider } from './teamTreeProvider';
import {
  getCurrentAgent,
  loadWorkflow,
  openCursorWorkflowGuide,
  openWorkflowJson,
  resetWorkflowProgress,
  resolvePromptPath,
  saveWorkflow,
  startNewWorkflow,
} from './teamWorkflow';
import { readPromptFile, type WorkflowFile } from './persistence';

/**
 * AI Dev Team Manager — activation entry.
 * Registers commands, the Explorer tree, and clipboard-first integration with Cursor.
 */

let treeProvider: TeamTreeProvider | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const root =
    vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
  treeProvider = new TeamTreeProvider(root);

  const treeView = vscode.window.createTreeView('aiDevTeamManager.teamView', {
    treeDataProvider: treeProvider,
    showCollapseAll: false,
  });
  context.subscriptions.push(treeView);

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'aiDevTeamManager.startWorkflow',
      async () => {
        const projectPrompt = await vscode.window.showInputBox({
          title: 'AI Dev Team — project prompt',
          prompt:
            'Describe what you want to build (e.g. login + dashboard). Tasks are generated locally.',
          ignoreFocusOut: true,
        });
        if (projectPrompt === undefined) {
          return;
        }
        await startNewWorkflow(projectPrompt);
        treeProvider?.refresh();
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'aiDevTeamManager.openWorkflowFolder',
      openWorkflowJson
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'aiDevTeamManager.openCursorWorkflowGuide',
      openCursorWorkflowGuide
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'aiDevTeamManager.refreshTeamView',
      () => treeProvider?.refresh()
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'aiDevTeamManager.openAgentPrompt',
      async (agentId?: string) => {
        const wf = await loadWorkflow();
        if (!wf) {
          vscode.window.showWarningMessage(
            'AI Dev Team: Start a workflow first.'
          );
          return;
        }
        const id =
          agentId ??
          getCurrentAgent(wf)?.id;
        if (!id) {
          return;
        }
        const state = wf.agents.find((a) => a.id === id);
        if (!state) {
          return;
        }
        const abs = resolvePromptPath(state.promptFileRelative);
        if (!abs) {
          return;
        }
        const uri = vscode.Uri.file(abs);
        const doc = await vscode.workspace.openTextDocument(uri);
        await vscode.window.showTextDocument(doc, { preview: false });
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'aiDevTeamManager.runCurrentAgent',
      async (item?: unknown) => {
        const wf = await loadWorkflow();
        if (!wf) {
          vscode.window.showWarningMessage(
            'AI Dev Team: Start a workflow first.'
          );
          return;
        }
        const agentId = isTeamAgentItem(item)
          ? item.agentState.id
          : getCurrentAgent(wf)?.id;
        if (!agentId) {
          vscode.window.showWarningMessage(
            'AI Dev Team: No current agent in sequence.'
          );
          return;
        }
        await copyAgentPromptToClipboard(wf, agentId, { setRunning: true });
        treeProvider?.refresh();
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'aiDevTeamManager.runNextAgent',
      async () => {
        const wf = await loadWorkflow();
        if (!wf) {
          vscode.window.showWarningMessage(
            'AI Dev Team: Start a workflow first.'
          );
          return;
        }
        if (wf.sequentialIndex >= wf.agents.length - 1) {
          vscode.window.showInformationMessage(
            'AI Dev Team: Already at the last agent. Mark work done or reset if needed.'
          );
          return;
        }
        wf.sequentialIndex += 1;
        await saveWorkflow(wf);
        const next = getCurrentAgent(wf);
        if (next) {
          await copyAgentPromptToClipboard(wf, next.id, { setRunning: true });
        }
        treeProvider?.refresh();
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'aiDevTeamManager.markAgentDone',
      async (item?: unknown) => {
        const wf = await loadWorkflow();
        if (!wf) {
          return;
        }
        const agentId = isTeamAgentItem(item)
          ? item.agentState.id
          : getCurrentAgent(wf)?.id;
        if (!agentId) {
          return;
        }
        const state = wf.agents.find((a) => a.id === agentId);
        if (state) {
          state.status = 'done';
        }
        await saveWorkflow(wf);
        treeProvider?.refresh();
        vscode.window.showInformationMessage(
          `AI Dev Team: ${state?.label ?? agentId} marked done.`
        );
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      'aiDevTeamManager.resetWorkflow',
      async () => {
        await resetWorkflowProgress();
        treeProvider?.refresh();
      }
    )
  );
}

export function deactivate(): void {
  treeProvider = undefined;
}

/**
 * Copy the agent markdown prompt to the clipboard and optionally run a user-configured editor command.
 * Cursor has no stable public API for “inject into chat”; clipboard + open doc is the most portable approach.
 */
async function copyAgentPromptToClipboard(
  wf: WorkflowFile,
  agentId: string,
  opts: { setRunning: boolean }
): Promise<void> {
  const state = wf.agents.find((a) => a.id === agentId);
  if (!state) {
    return;
  }
  const abs = resolvePromptPath(state.promptFileRelative);
  if (!abs) {
    return;
  }
  let text: string;
  try {
    text = await readPromptFile(abs);
  } catch {
    vscode.window.showErrorMessage(
      `AI Dev Team: Could not read prompt file: ${state.promptFileRelative}`
    );
    return;
  }

  await vscode.env.clipboard.writeText(text);

  if (opts.setRunning) {
    state.status = 'running';
    await saveWorkflow(wf);
  }

  const uri = vscode.Uri.file(abs);
  const doc = await vscode.workspace.openTextDocument(uri);
  await vscode.window.showTextDocument(doc, { preview: false });

  const cfg = vscode.workspace.getConfiguration('aiDevTeamManager');
  const post = (cfg.get<string>('postCopyCommand') ?? '').trim();
  if (post) {
    try {
      await vscode.commands.executeCommand(post);
    } catch (e) {
      vscode.window.showWarningMessage(
        `AI Dev Team: postCopyCommand failed (${post}). Check settings.`
      );
    }
  }

  const idx = wf.agents.findIndex((a) => a.id === agentId);
  const session = idx >= 0 ? `${idx + 1}/${wf.agents.length}` : '?';
  vscode.window.showInformationMessage(
    `AI Dev Team: Cursor session ${session} — ${state.label}. Prompt copied; paste into a **new** Composer/Chat thread (⌘/Ctrl+L or ⌘/Ctrl+I) or use @${state.promptFileRelative.replace(/\\/g, '/')}.`
  );
}
