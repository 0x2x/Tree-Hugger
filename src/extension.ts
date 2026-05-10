import * as vscode from "vscode";
import * as path from "path";

export function activate(context: vscode.ExtensionContext) {
  const cmd = vscode.commands.registerCommand(
    "tree-hugger.createFromTree",
    async () => {
      const editor = vscode.window.activeTextEditor;

      // 1. Get text (selection → full doc → clipboard fallback)
      let text = "";

      if (editor && !editor.selection.isEmpty) {
        text = editor.document.getText(editor.selection);
      } else if (editor) {
        text = editor.document.getText();
      } else {
        text = await vscode.env.clipboard.readText();
      }

      if (!text) {
        vscode.window.showErrorMessage("No tree text found");
        return;
      }

      // Debug helper
      vscode.window.showInformationMessage(
        `Parsing tree (${text.length} chars)`
      );

      // 2. Get base folder (workspace OR picker)
      let basePath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

      if (!basePath) {
        const picked = await vscode.window.showOpenDialog({
          canSelectFolders: true,
          canSelectFiles: false,
          canSelectMany: false,
          openLabel: "Select output folder"
        });

        if (!picked || picked.length === 0) return;
        basePath = picked[0].fsPath;
      }

      // 3. Parse tree
      const lines = text.split("\n");
      const stack: string[] = [];

      for (const line of lines) {
        if (!line.includes("├──") && !line.includes("└──")) continue;

        const depth = (line.match(/│/g) || []).length;
        const name = line.replace(/.*[├└]──\s*/, "").trim();

        if (!name) continue;

        stack[depth] = name;
        stack.length = depth + 1;

        const fullPath = path.join(basePath, ...stack);

        try {
          if (name.includes(".")) {
            // FILE
            await vscode.workspace.fs.writeFile(
              vscode.Uri.file(fullPath),
              new Uint8Array()
            );
          } else {
            // FOLDER
            await vscode.workspace.fs.createDirectory(
              vscode.Uri.file(fullPath)
            );
          }
        } catch (err) {
          console.error("Error creating:", fullPath, err);
        }
      }

      vscode.window.showInformationMessage("Tree created successfully 🚀");
    }
  );

  context.subscriptions.push(cmd);
}

export function deactivate() {}