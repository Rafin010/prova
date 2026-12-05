import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Editor, { type Monaco } from "@monaco-editor/react";
import type { editor as MonacoEditorNamespace } from "monaco-editor";
import {
  Play,
  Loader2,
  RotateCcw,
  Eraser,
  FileCode2,
  Save,
  CircleAlert,
  TriangleAlert,
  Check,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { api } from "../lib/api";
import type { CodeDiagnostic } from "../lib/types";
import { cx } from "../lib/utils";
import { registerPythonCompletions } from "../lib/monacoSetup";

export interface ProvaCodeEditorProps {
  initialCode: string;
  taskId?: string;
  onRun?: (code: string) => void;
  running?: boolean;
  readOnly?: boolean;
  height?: number;
  /** Bump to restore the editor contents to initialCode. */
  resetKey?: number;
  /** Code restored by the Reset button (defaults to initialCode). */
  resetCode?: string;
  onCodeChange?: (code: string) => void;
  /** Runtime failure from the sandbox, placed as a marker on the failing line. */
  runtimeError?: { line: number; message: string } | null;
  /** Programming language for highlighting (the sandbox executes Python). */
  language?: string;
  /** Part 2.3 editor preferences from the active student profile. */
  editorFontSize?: number;
  editorMinimap?: boolean;
  editorWordWrap?: boolean;
  /** Set by the Student IDE: label of the Reset button and its confirm copy. */
  resetLabel?: string;
  resetTooltip?: string;
  /** Called when the student presses Ctrl+S or clicks Save draft. */
  onSaveDraft?: (code: string) => Promise<void> | void;
  /** External "draft saved at" timestamp; shows a subtle indicator. */
  draftSavedAt?: number | null;
  /** Run button label (teacher evaluates, student runs). */
  runLabel?: string;
  /** Extra shortcut: Ctrl+Shift+Enter triggers Run Tests. */
  onRunTests?: (code: string) => void;
  /** Live problem list for an outer Problems panel (Student IDE). */
  onDiagnostics?: (problems: CodeDiagnostic[]) => void;
}

const MIN_HEIGHT = 240;
const MAX_HEIGHT = 720;
const DEFAULT_HEIGHT = 380;

// Live client-side hint: unbalanced brackets and unclosed quotes, flagged
// within ~100 ms. Replaced by the server's authoritative results.
function findUnbalanced(code: string): { line: number; open: string } | null {
  let s = code.replace(/#[^\n]*/g, "");
  s = s.replace(/\\./g, "\u0000");
  s = s
    .replace(/'''[\s\S]*?'''/g, "''")
    .replace(/"""[\s\S]*?"""/g, '""')
    .replace(/'[^'\n]*'/g, "''")
    .replace(/"[^"\n]*"/g, '""');
  const closers: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
  const stack: Array<{ ch: string; line: number }> = [];
  let line = 1;
  for (const c of s) {
    if (c === "\n") {
      line++;
      continue;
    }
    if (c === "(" || c === "[" || c === "{") {
      stack.push({ ch: c, line });
    } else if (c === ")" || c === "]" || c === "}") {
      const top = stack.pop();
      if (!top || top.ch !== closers[c]) {
        return { line, open: c };
      }
    }
  }
  if (stack.length > 0) {
    const top = stack[stack.length - 1];
    return { line: top.line, open: top.ch };
  }
  return null;
}

function localDiag(unbalanced: { line: number; open: string }): CodeDiagnostic {
  const closing = unbalanced.open in { ")": 1, "]": 1, "}": 1 };
  const message = closing
    ? `Unexpected '${unbalanced.open}' - no matching opening bracket before it [unbalanced brackets]`
    : `Unclosed '${unbalanced.open}' - add the matching closing bracket [unbalanced brackets]`;
  return {
    line: unbalanced.line,
    column: 1,
    endLine: unbalanced.line,
    endColumn: 2,
    message,
    severity: "warning",
  };
}

export function ProvaCodeEditor({
  initialCode,
  taskId,
  onRun,
  running = false,
  readOnly = false,
  height,
  resetKey = 0,
  resetCode,
  onCodeChange,
  runtimeError = null,
  language = "python",
  editorFontSize = 13.5,
  editorMinimap = true,
  editorWordWrap = false,
  resetLabel,
  resetTooltip,
  onSaveDraft,
  draftSavedAt = null,
  runLabel,
  onRunTests,
  onDiagnostics,
}: ProvaCodeEditorProps) {
  const [code, setCode] = useState(initialCode);
  const [ready, setReady] = useState(false);
  const [serverDiags, setServerDiags] = useState<CodeDiagnostic[]>([]);
  const [localDiags, setLocalDiags] = useState<CodeDiagnostic[]>([]);
  const [checkUnavailable, setCheckUnavailable] = useState(false);
  const [checking, setChecking] = useState(false);
  const [problemsOpen, setProblemsOpen] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });
  const [paneHeight, setPaneHeight] = useState(height ?? DEFAULT_HEIGHT);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [lastRunCode, setLastRunCode] = useState(initialCode);
  const [runtime, setRuntime] = useState(runtimeError);

  const editorRef = useRef<MonacoEditorNamespace.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const latestCodeRef = useRef(code);
  const runRef = useRef(onRun);
  const runningRef = useRef(running);
  const clearTimer = useRef<number | null>(null);

  latestCodeRef.current = code;
  runRef.current = onRun;
  runningRef.current = running;

  useEffect(() => {
    setRuntime(runtimeError);
  }, [runtimeError]);

  // Reset to initialCode when the parent bumps resetKey.
  const prevResetKey = useRef(resetKey);
  useEffect(() => {
    if (prevResetKey.current === resetKey) return;
    prevResetKey.current = resetKey;
    const editor = editorRef.current;
    editor?.setValue(initialCode);
    setCode(initialCode);
    setLastRunCode(initialCode);
    setRuntime(null);
  }, [resetKey, initialCode]);

  const handleChange = useCallback(
    (value: string | undefined) => {
      const next = value ?? "";
      setCode(next);
      latestCodeRef.current = next;
      onCodeChange?.(next);
    },
    [onCodeChange]
  );

  const runNow = useCallback(() => {
    if (runningRef.current) return;
    const current = latestCodeRef.current;
    if (!current.trim()) return;
    setLastRunCode(current);
    runRef.current?.(current);
  }, []);

  const runTestsNow = useCallback(() => {
    if (runningRef.current) return;
    const current = latestCodeRef.current;
    if (!current.trim()) return;
    onRunTests?.(current);
  }, [onRunTests]);

  // Ctrl+S saves the draft; never opens the browser save dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        const current = latestCodeRef.current;
        if (onSaveDraft) void onSaveDraft(current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSaveDraft]);

  // Reset with typed confirmation when required (Student IDE): the first click
  // reveals an inline confirm field; typing RESET and confirming restores.
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");

  const applyReset = useCallback(() => {
    const editor = editorRef.current;
    const restore = resetCode ?? initialCode;
    editor?.setValue(restore);
    setCode(restore);
    latestCodeRef.current = restore;
    setLastRunCode(restore);
    setRuntime(null);
    setResetConfirmOpen(false);
    setResetConfirmText("");
    onCodeChange?.(restore);
  }, [initialCode, resetCode, onCodeChange]);

  const onResetClick = useCallback(() => {
    if (resetConfirmText === "RESET" || !resetLabel) {
      applyReset();
      return;
    }
    setResetConfirmOpen(true);
  }, [applyReset, resetConfirmText, resetLabel]);

  const handleClear = useCallback(() => {
    const current = latestCodeRef.current;
    if (!current) return;
    if (!clearConfirm) {
      setClearConfirm(true);
      if (clearTimer.current) window.clearTimeout(clearTimer.current);
      clearTimer.current = window.setTimeout(() => setClearConfirm(false), 3000);
      return;
    }
    if (clearTimer.current) window.clearTimeout(clearTimer.current);
    setClearConfirm(false);
    const editor = editorRef.current;
    editor?.setValue("");
    setCode("");
    latestCodeRef.current = "";
    setRuntime(null);
    onCodeChange?.("");
  }, [clearConfirm, onCodeChange]);

  // Local bracket check, ~100 ms.
  useEffect(() => {
    const t = window.setTimeout(() => {
      const u = findUnbalanced(latestCodeRef.current);
      setLocalDiags(u ? [localDiag(u)] : []);
    }, 100);
    return () => window.clearTimeout(t);
  }, [code]);

  // Server check, debounced 600 ms. Never blocks typing.
  useEffect(() => {
    if (!code.trim()) {
      setServerDiags([]);
      setChecking(false);
      return;
    }
    setChecking(true);
    const t = window.setTimeout(async () => {
      const snapshot = latestCodeRef.current;
      try {
        const res = await api.codeCheck(snapshot);
        if (latestCodeRef.current !== snapshot) return;
        setServerDiags(res.diagnostics);
        setLocalDiags([]); // server results are authoritative
        setCheckUnavailable(false);
      } catch {
        if (latestCodeRef.current !== snapshot) return;
        setCheckUnavailable(true);
      } finally {
        if (latestCodeRef.current === snapshot) setChecking(false);
      }
    }, 600);
    return () => window.clearTimeout(t);
  }, [code]);

  // Clear a stale runtime marker as soon as the code is edited.
  useEffect(() => {
    if (runtime) setRuntime(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // Push diagnostics into Monaco markers (red squiggles for errors).
  useEffect(() => {
    const monaco = monacoRef.current;
    const model = editorRef.current?.getModel();
    if (!ready || !monaco || !model) return;
    const toMarker = (d: CodeDiagnostic): MonacoEditorNamespace.IMarkerData => ({
      startLineNumber: d.line,
      startColumn: d.column,
      endLineNumber: d.endLine,
      endColumn: d.endColumn,
      message: d.message,
      severity:
        d.severity === "error"
          ? monaco.MarkerSeverity.Error
          : monaco.MarkerSeverity.Warning,
    });
    monaco.editor.setModelMarkers(model, "prova-server", serverDiags.map(toMarker));
    monaco.editor.setModelMarkers(model, "prova-local", localDiags.map(toMarker));
    monaco.editor.setModelMarkers(
      model,
      "prova-runtime",
      runtime ? [toMarker({ ...runtime, column: 1, endLine: runtime.line, endColumn: 2, severity: "error" })] : []
    );
  }, [ready, serverDiags, localDiags, runtime]);

  const problems = useMemo(
    () => [...serverDiags, ...localDiags, ...(runtime ? [{ ...runtime, column: 1, endLine: runtime.line, endColumn: 2, severity: "error" as const }] : [])],
    [serverDiags, localDiags, runtime]
  );

  // outer Problems panel mirror (Student IDE bottom panel)
  useEffect(() => {
    onDiagnostics?.(problems);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problems]);
  const sortedProblems = useMemo(
    () => [...problems].sort((a, b) => a.line - b.line || a.column - b.column),
    [problems]
  );
  const errorCount = problems.filter((p) => p.severity === "error").length;
  const warningCount = problems.filter((p) => p.severity === "warning").length;

  const jumpTo = useCallback((d: CodeDiagnostic) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.revealLineInCenter(d.line);
    editor.setPosition({ lineNumber: d.line, column: d.column });
    editor.focus();
    const collection = editor.createDecorationsCollection([
      {
        range: {
          startLineNumber: d.line,
          startColumn: 1,
          endLineNumber: d.line,
          endColumn: 1,
        },
        options: { isWholeLine: true, className: "prova-flash-line" },
      },
    ]);
    window.setTimeout(() => collection.clear(), 320);
  }, []);

  const scrollToProblems = useCallback(() => {
    setProblemsOpen(true);
    document.getElementById(`prova-problems-${taskId ?? "editor"}`)?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [taskId]);

  const beforeMount = useCallback((monaco: Monaco) => {
    monacoRef.current = monaco;
    registerPythonCompletions();
  }, []);

  const handleMount = useCallback(
    (editor: MonacoEditorNamespace.IStandaloneCodeEditor, monaco: Monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;

      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => runNow());
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => runTestsNow());

      // Enter: accept the visible suggestion (VS Code behaviour); otherwise
      // split a bracket pair onto two indented lines; otherwise insert a
      // newline with the current indent plus one level after a colon.
      editor.addCommand(monaco.KeyCode.Enter, () => {
        if (document.querySelector(".suggest-widget.visible")) {
          editor.trigger("prova", "acceptSelectedSuggestion", null);
          return;
        }
        const pos = editor.getPosition();
        const model = editor.getModel();
        if (!pos || !model) return;
        const line = model.getLineContent(pos.lineNumber);
        const prev = pos.column >= 2 ? line[pos.column - 2] : "";
        const next = pos.column - 1 < line.length ? line[pos.column - 1] : "";
        const partner: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
        if (prev && partner[prev] && partner[prev] === next) {
          const indent = line.match(/^\s*/)?.[0] ?? "";
          editor.executeEdits("prova", [
            {
              range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
              text: `\n${indent}    \n${indent}`,
            },
          ]);
          editor.setPosition({
            lineNumber: pos.lineNumber + 1,
            column: indent.length + 5,
          });
          return;
        }
        const before = line.slice(0, pos.column - 1);
        const after = line.slice(pos.column - 1);
        const indent = before.match(/^\s*/)?.[0] ?? "";
        const codePart = before.replace(/#.*$/, "").trimEnd();
        let nextIndent = indent;
        if (/:\s*$/.test(codePart)) nextIndent = indent + "    ";
        editor.executeEdits("prova", [
          {
            range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, line.length + 1),
            text: `\n${nextIndent}${after}`,
          },
        ]);
        editor.setPosition({ lineNumber: pos.lineNumber + 1, column: nextIndent.length + 1 });
      });

      // Backspace at an indent boundary removes a full 4-space level.
      editor.addCommand(monaco.KeyCode.Backspace, () => {
        const pos = editor.getPosition();
        const model = editor.getModel();
        const sel = editor.getSelection();
        if (!pos || !model) return;
        if (sel && !sel.isEmpty()) {
          editor.trigger("prova", "deleteLeft", null);
          return;
        }
        const line = model.getLineContent(pos.lineNumber);
        const before = line.slice(0, pos.column - 1);
        if (/^ +$/.test(before) && before.length > 0) {
          const remove = before.length % 4 === 0 ? 4 : before.length % 4;
          editor.executeEdits("prova", [
            {
              range: new monaco.Range(pos.lineNumber, pos.column - remove, pos.lineNumber, pos.column),
              text: "",
            },
          ]);
          return;
        }
        editor.trigger("prova", "deleteLeft", null);
      });

      // Ctrl+/ toggles line comments.
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Slash, () => {
        editor.getAction("editor.action.commentLine")?.run();
      });

      editor.onDidChangeCursorPosition((e) => {
        setCursor({ line: e.position.lineNumber, column: e.position.column });
      });

      // outer Problems panel click -> jump to the exact position
      const jump = (e: Event) => {
        const detail = (e as CustomEvent<{ line: number; column?: number }>).detail;
        if (!detail) return;
        editor.revealLineInCenter(detail.line);
        editor.setPosition({ lineNumber: detail.line, column: detail.column ?? 1 });
        editor.focus();
      };
      window.addEventListener("prova-jump-to", jump);
      editor.onDidDispose(() => window.removeEventListener("prova-jump-to", jump));

      // Dev-only hook for tests/debugging
      if (import.meta.env.DEV) {
        (window as unknown as { __provaEditor?: unknown }).__provaEditor = editor;
      }

      setReady(true);
    },
    [runNow, runTestsNow]
  );

  // Resizable editor height via the drag grip.
  const dragState = useRef<{ startY: number; startH: number } | null>(null);
  const onGripDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      dragState.current = { startY: e.clientY, startH: paneHeight };
      const move = (ev: PointerEvent) => {
        if (!dragState.current) return;
        const next = dragState.current.startH + (ev.clientY - dragState.current.startY);
        setPaneHeight(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, next)));
      };
      const up = () => {
        dragState.current = null;
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    },
    [paneHeight]
  );

  const lineCount = code ? code.split("\n").length : 1;
  const wordCount = code.trim() ? code.trim().split(/\s+/).length : 0;
  const unsaved = code !== lastRunCode;
  const hasRun = lastRunCode !== initialCode || code !== initialCode;

  return (
    <div className="flex min-w-0 flex-col">
      {/* Zone 1 - header bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <span className="flex items-center gap-1.5 rounded-control border border-line bg-canvas px-2 py-1 font-mono text-[12.5px] text-body">
          <FileCode2 size={13} className="text-muted" />
          solution.py
          {hasRun && unsaved && (
            <span
              className="ml-0.5 h-1.5 w-1.5 rounded-full bg-warning"
              title="Unsaved changes since last run"
            />
          )}
        </span>
        {draftSavedAt != null && (
          <span className="text-[11.5px] text-success" title="Draft saved for this profile">
            Draft saved {new Date(draftSavedAt).toLocaleTimeString()}
          </span>
        )}

        <button
          type="button"
          onClick={scrollToProblems}
          className={cx(
            "flex items-center gap-1.5 rounded-control px-2 py-1 text-[12.5px] font-medium transition-colors duration-[120ms]",
            errorCount + warningCount > 0
              ? "text-body hover:bg-canvas"
              : "text-muted hover:bg-canvas"
          )}
          title="Show problems"
        >
          {errorCount + warningCount > 0 ? (
            <>
              {errorCount > 0 && (
                <span className="flex items-center gap-1 text-danger">
                  <CircleAlert size={13} />
                  {errorCount}
                </span>
              )}
              {warningCount > 0 && (
                <span className="flex items-center gap-1 text-warning">
                  <TriangleAlert size={13} />
                  {warningCount}
                </span>
              )}
            </>
          ) : (
            <span className="flex items-center gap-1">
              <Check size={13} className="text-success" />
              No problems
            </span>
          )}
        </button>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden font-mono text-[11.5px] text-muted md:inline">
            {lineCount} lines - {wordCount} words
          </span>
          <button
            type="button"
            onClick={onResetClick}
            disabled={readOnly}
            className="btn-ghost px-2.5 py-1.5 text-[12.5px]"
            title={resetTooltip ?? "Restore the reference solution"}
          >
            <RotateCcw size={13} /> {resetLabel ?? "Reset code"}
          </button>
          {onSaveDraft && (
            <button
              type="button"
              onClick={() => void onSaveDraft(latestCodeRef.current)}
              className="btn-ghost px-2.5 py-1.5 text-[12.5px]"
              title="Save draft (Ctrl+S)"
            >
              <Save size={13} /> Save draft
            </button>
          )}
          <button
            type="button"
            onClick={handleClear}
            disabled={readOnly || (!code && !clearConfirm)}
            className={cx(
              "btn-ghost px-2.5 py-1.5 text-[12.5px]",
              clearConfirm && "text-danger"
            )}
          >
            <Eraser size={13} /> {clearConfirm ? "Confirm clear?" : "Clear"}
          </button>
          <button
            type="button"
            onClick={runNow}
            disabled={running || !code.trim()}
            className="btn-primary px-3 py-1.5 text-[12.5px]"
          >
            {running ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
            {running ? "Running..." : (runLabel ?? "Run Evaluation")}
          </button>
        </div>
      </div>

      {/* reset typed confirmation (Student IDE) */}
      {resetConfirmOpen && resetLabel && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-warning/8 px-3 py-2">
          <span className="text-[12px] text-body">Type RESET to restore the starter code:</span>
          <input
            value={resetConfirmText}
            onChange={(e) => setResetConfirmText(e.target.value)}
            aria-label="Type RESET to confirm"
            className="input h-8 w-28 py-1 font-mono text-[12px]"
            autoFocus
          />
          <button
            type="button"
            onClick={applyReset}
            disabled={resetConfirmText !== "RESET"}
            className="btn-primary px-2.5 py-1 text-[12px] disabled:opacity-50"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              setResetConfirmOpen(false);
              setResetConfirmText("");
            }}
            className="btn-ghost px-2 py-1 text-[12px]"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Zone 2 - the editor */}
      <div className="relative">
        <Editor
          language={language}
          theme="prova-light"
          defaultValue={initialCode}
          onChange={handleChange}
          beforeMount={beforeMount}
          onMount={handleMount}
          height={paneHeight}
          loading={
            <span className="flex items-center gap-2 text-[13px] text-muted">
              <Loader2 size={14} className="animate-spin" /> Loading editor...
            </span>
          }
          options={{
            readOnly,
            fontFamily: "'JetBrains Mono', ui-monospace, monospace",
            fontSize: editorFontSize,
            lineHeight: Math.round(editorFontSize * 1.65),
            fontLigatures: false,
            minimap: { enabled: editorMinimap, size: "proportional", maxColumn: 40, renderCharacters: false },
            folding: true,
            bracketPairColorization: { enabled: true },
            smoothScrolling: true,
            scrollBeyondLastLine: false,
            padding: { top: 12, bottom: 12 },
            tabSize: 4,
            insertSpaces: true,
            autoIndent: "full",
            autoClosingBrackets: "always",
            autoClosingQuotes: "always",
            autoSurround: "languageDefined",
            matchBrackets: "always",
            renderLineHighlight: "line",
            cursorBlinking: "smooth",
            quickSuggestions: { other: true, comments: false, strings: false },
            suggestOnTriggerCharacters: true,
            acceptSuggestionOnEnter: "on",
            acceptSuggestionOnCommitCharacter: false,
            suggest: { showStatusBar: true, showIcons: true, insertMode: "insert" },
            wordBasedSuggestions: "off",
            wordWrap: editorWordWrap ? "on" : "off",
            lineNumbersMinChars: 3,
            glyphMargin: false,
            automaticLayout: true,
            scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8, useShadows: false },
            overviewRulerBorder: false,
            suggestFontSize: 13,
            suggestLineHeight: 24,
          }}
        />
        {/* resize grip */}
        <div
          onPointerDown={onGripDown}
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize editor height"
          className="group flex h-1.5 cursor-row-resize items-center justify-center border-y border-line bg-canvas/40 transition-colors duration-[120ms] hover:bg-primary/10"
        >
          <span className="h-0.5 w-8 rounded-full bg-line group-hover:bg-primary/40" />
        </div>
      </div>

      {/* Zone 3 - problems panel */}
      <div id={`prova-problems-${taskId ?? "editor"}`} className="border-t border-line">
        <button
          type="button"
          onClick={() => setProblemsOpen((p) => !p)}
          aria-expanded={problemsOpen}
          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12.5px] font-medium text-body transition-colors duration-[120ms] hover:bg-canvas/60"
        >
          Problems
          <span className="font-mono text-[11.5px] text-muted">
            {problems.length > 0 ? `(${problems.length})` : ""}
          </span>
          <span className="ml-auto text-muted">
            {problemsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </span>
        </button>
        {problemsOpen && (
          <div className="max-h-44 overflow-y-auto border-t border-line">
            {sortedProblems.length === 0 ? (
              <p className="px-3 py-2.5 text-[12.5px] text-muted">No problems found.</p>
            ) : (
              sortedProblems.map((d, i) => (
                <button
                  key={`${d.line}-${d.column}-${i}`}
                  type="button"
                  onClick={() => jumpTo(d)}
                  className="flex w-full items-center gap-2 border-b border-line/60 px-3 py-1.5 text-left transition-colors duration-[120ms] last:border-b-0 hover:bg-canvas/60"
                >
                  {d.severity === "error" ? (
                    <CircleAlert size={13} className="shrink-0 text-danger" />
                  ) : (
                    <TriangleAlert size={13} className="shrink-0 text-warning" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-body">{d.message}</span>
                  <span className="shrink-0 font-mono text-[11.5px] text-muted">
                    Ln {d.line}, Col {d.column}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Zone 4 - status bar */}
      <div className="flex h-7 items-center gap-3 border-t border-line bg-canvas/40 px-3 text-[11.5px] text-muted">
        <span className="flex items-center gap-1" title={`${errorCount} errors`}>
          <CircleAlert size={12} className={errorCount > 0 ? "text-danger" : ""} />
          {errorCount}
        </span>
        <span className="flex items-center gap-1" title={`${warningCount} warnings`}>
          <TriangleAlert size={12} className={warningCount > 0 ? "text-warning" : ""} />
          {warningCount}
        </span>
        {checking ? (
          <span className="flex items-center gap-1 text-body">
            <Loader2 size={11} className="animate-spin" /> Checking...
          </span>
        ) : checkUnavailable ? (
          <span className="text-warning">Live checking unavailable</span>
        ) : (
          <span />
        )}
        <span className="ml-auto flex items-center gap-3 font-mono">
          <span>
            Ln {cursor.line}, Col {cursor.column}
          </span>
          <span>Spaces: 4</span>
          <span>Python</span>
        </span>
      </div>
    </div>
  );
}
