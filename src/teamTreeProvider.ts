import * as path from 'path';
import * as vscode from 'vscode';
import type { WorkflowAgentState } from './persistence';
import { loadWorkflow } from './teamWorkflow';

/**
 * Explorer tree: one row per agent with status; refresh after workflow changes.
 */

export class TeamAgentItem extends vscode.TreeItem {
  constructor(
    public readonly workspaceRoot: string,
    public readonly agentState: WorkflowAgentState
  ) {
    super(agentState.label, vscode.TreeItemCollapsibleState.None);

    this.contextValue = `agent-${agentState.id}`;
    this.description = agentState.status;
    this.iconPath = new vscode.ThemeIcon(this.iconForStatus(agentState.status));

    const abs = path.join(workspaceRoot, agentState.promptFileRelative);
    this.resourceUri = vscode.Uri.file(abs);

    this.command = {
      command: 'aiDevTeamManager.openAgentPrompt',
      title: 'Open agent prompt',
      arguments: [agentState.id],
    };

    this.tooltip = `${agentState.label} (${agentState.status})\n${abs}`;
  }

  private iconForStatus(s: WorkflowAgentState['status']): string {
    switch (s) {
      case 'done':
        return 'check';
      case 'running':
        return 'sync~spin';
      case 'ready':
        return 'debug-start';
      default:
        return 'circle-outline';
    }
  }
}

export class TeamTreeProvider
  implements vscode.TreeDataProvider<vscode.TreeItem>
{
  private _onDidChange = new vscode.EventEmitter<
    vscode.TreeItem | undefined | null | void
  >();
  readonly onDidChangeTreeData = this._onDidChange.event;

  constructor(private readonly workspaceRoot: string) {}

  refresh(): void {
    this._onDidChange.fire();
  }

  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }

  async getChildren(): Promise<vscode.TreeItem[]> {
    const wf = await loadWorkflow();
    if (!wf) {
      const hint = new vscode.TreeItem(
        'No workflow — run “AI Dev Team: Start AI Dev Team” from the Command Palette'
      );
      hint.iconPath = new vscode.ThemeIcon('info');
      return [hint];
    }
    return wf.agents.map(
      (a) => new TeamAgentItem(this.workspaceRoot, a)
    );
  }
}

/** Context menu / command handlers receive the focused tree item */
export function isTeamAgentItem(x: unknown): x is TeamAgentItem {
  return x instanceof TeamAgentItem;
}
