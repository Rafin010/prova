// Monaco is bundled locally (no CDN) so the editor works fully offline.
// editor.main registers all languages lazily; only the Python monarch
// tokenizer is ever pulled in by this app.
import * as monaco from "monaco-editor";
import EditorWorker from "./monacoEditorWorker?worker";
import { loader } from "@monaco-editor/react";

self.MonacoEnvironment = {
  getWorker: () => new EditorWorker(),
};

loader.config({ monaco });

// prova-light: flat, indigo-accented light theme matching the Prova design system.
monaco.editor.defineTheme("prova-light", {
  base: "vs",
  inherit: true,
  rules: [
    { token: "comment", foreground: "8A8B96", fontStyle: "italic" },
    { token: "keyword", foreground: "3B3BBF" },
    { token: "string", foreground: "1F7A4D" },
    { token: "string.escape", foreground: "1F7A4D" },
    { token: "number", foreground: "B45309" },
    { token: "number.hex", foreground: "B45309" },
    { token: "type", foreground: "17171C" },
    { token: "type.identifier", foreground: "17171C" },
    { token: "identifier", foreground: "17171C" },
    { token: "delimiter", foreground: "44454E" },
    { token: "operator", foreground: "44454E" },
    { token: "keyword.flow", foreground: "3B3BBF" },
    { token: "predefined", foreground: "2F6FED" },
  ],
  colors: {
    "editor.background": "#FFFFFF",
    "editor.foreground": "#17171C",
    "editorLineNumber.foreground": "#B9BAC4",
    "editorLineNumber.activeForeground": "#17171C",
    "editor.selectionBackground": "#3B3BBF22",
    "editor.inactiveSelectionBackground": "#3B3BBF11",
    "editorCursor.foreground": "#3B3BBF",
    "editorIndentGuide.background1": "#ECECF1",
    "editorIndentGuide.activeBackground1": "#B9BAC4",
    "editorBracketMatch.border": "#3B3BBF",
    "editorBracketMatch.background": "#3B3BBF0F",
    "editorBracketHighlight.foreground1": "#3B3BBF",
    "editorBracketHighlight.foreground2": "#1F7A4D",
    "editorBracketHighlight.foreground3": "#B45309",
    "editor.lineHighlightBackground": "#F6F6F9",
    "editor.lineHighlightBorder": "#00000000",
    "editorError.foreground": "#D64545",
    "editorWarning.foreground": "#D9930D",
    "editorWidget.background": "#FFFFFF",
    "editorWidget.border": "#E6E6EE",
    "editorSuggestWidget.background": "#FFFFFF",
    "editorSuggestWidget.border": "#E6E6EE",
    "editorSuggestWidget.foreground": "#44454E",
    "editorSuggestWidget.selectedBackground": "#ECEBFB",
    "editorSuggestWidget.selectedForeground": "#17171C",
    "editorSuggestWidget.highlightForeground": "#3B3BBF",
    "editorSuggestWidget.focusHighlightForeground": "#3B3BBF",
    "editorSuggestWidget.statusBarBackground": "#FBFBFD",
    "list.activeSelectionBackground": "#ECEBFB",
    "list.activeSelectionForeground": "#17171C",
    "list.focusBackground": "#ECEBFB",
    "list.focusForeground": "#17171C",
    "list.hoverBackground": "#F6F6F9",
    "list.hoverForeground": "#17171C",
    "list.highlightForeground": "#3B3BBF",
    "list.focusHighlightForeground": "#3B3BBF",
    "widget.borderRadius": "10px",
    "editorHoverWidget.background": "#FFFFFF",
    "editorHoverWidget.border": "#E6E6EE",
    "editorFindWidget.background": "#FFFFFF",
    "editorFindMatchHighlight": "#3B3BBF2E",
    "editorOverviewRuler.errorForeground": "#D64545",
    "editorOverviewRuler.warningForeground": "#D9930D",
    "minimap.background": "#FBFBFD",
    "scrollbarSlider.background": "#B9BAC42E",
    "scrollbarSlider.hoverBackground": "#B9BAC452",
    "scrollbarSlider.activeBackground": "#3B3BBF42",
  },
});

// --- Autocomplete: keywords, builtins with signatures, snippets, context identifiers ---

const KEYWORDS: Array<[string, string]> = [
  ["def", "Define a function"],
  ["class", "Define a class"],
  ["return", "Return a value from a function"],
  ["if", "If statement"],
  ["elif", "Else if branch"],
  ["else", "Else branch"],
  ["for", "For loop"],
  ["while", "While loop"],
  ["import", "Import a module"],
  ["from", "Import names from a module"],
  ["as", "Alias an import or exception"],
  ["with", "Context manager (auto-closing)"],
  ["try", "Try block for error handling"],
  ["except", "Handle an exception"],
  ["finally", "Run regardless of exceptions"],
  ["raise", "Raise an exception"],
  ["lambda", "Small anonymous function"],
  ["pass", "Do nothing placeholder"],
  ["break", "Exit the loop"],
  ["continue", "Next loop iteration"],
  ["in", "Membership test or loop part"],
  ["not", "Logical not"],
  ["and", "Logical and"],
  ["or", "Logical or"],
  ["is", "Identity test"],
  ["None", "The null value"],
  ["True", "Boolean true"],
  ["False", "Boolean false"],
];

const BUILTINS: Array<[string, string, string]> = [
  ["print", "print(*values, sep=' ', end='\\n')", "Print values to the output"],
  ["len", "len(obj)", "Length of a sequence or collection"],
  ["range", "range(start, stop, step)", "Sequence of integers"],
  ["input", "input(prompt='')", "Read one line from stdin"],
  ["int", "int(value)", "Convert to integer"],
  ["str", "str(value)", "Convert to string"],
  ["float", "float(value)", "Convert to float"],
  ["list", "list(iterable)", "Create a list"],
  ["dict", "dict(pairs)", "Create a dictionary"],
  ["set", "set(iterable)", "Create a set"],
  ["tuple", "tuple(iterable)", "Create a tuple"],
  ["sorted", "sorted(iterable, key=None, reverse=False)", "Sorted copy of a sequence"],
  ["sum", "sum(iterable, start=0)", "Sum of numbers"],
  ["min", "min(*args, key=None)", "Smallest value"],
  ["max", "max(*args, key=None)", "Largest value"],
  ["abs", "abs(x)", "Absolute value"],
  ["enumerate", "enumerate(iterable, start=0)", "Index and value pairs"],
  ["zip", "zip(*iterables)", "Iterables zipped together"],
  ["map", "map(func, iterable)", "Apply a function to every item"],
  ["filter", "filter(func, iterable)", "Keep items where func is true"],
  ["isinstance", "isinstance(obj, classinfo)", "Type check"],
  ["type", "type(obj)", "Type of an object"],
  ["open", "open(file, mode='r')", "Open a file"],
  ["reversed", "reversed(seq)", "Reversed iterator"],
  ["round", "round(n, ndigits=None)", "Round a number"],
  ["any", "any(iterable)", "True if any item is true"],
  ["all", "all(iterable)", "True if every item is true"],
];

const SNIPPETS: Array<{ label: string; detail: string; body: string }> = [
  {
    label: "def function",
    detail: "Function skeleton",
    body: "def ${1:name}(${2:args}):\n    ${3:pass}",
  },
  {
    label: "for loop",
    detail: "For loop over a range",
    body: "for ${1:i} in range(${2:10}):\n    ${3:pass}",
  },
  {
    label: "for enumerate",
    detail: "For loop with index and item",
    body: "for ${1:i}, ${2:item} in enumerate(${3:items}):\n    ${4:pass}",
  },
  {
    label: "if main guard",
    detail: "if __name__ == \"__main__\" block",
    body: "if __name__ == \"__main__\":\n    ${1:main()}",
  },
  {
    label: "read ints from input",
    detail: "Read one line of integers",
    body: "${1:values} = list(map(int, input().split()))",
  },
  {
    label: "read int from input",
    detail: "Read a single integer",
    body: "${1:n} = int(input())",
  },
  {
    label: "read ints into list",
    detail: "Read one line of integers into a list",
    body: "${1:values} = [int(x) for x in input().split()]",
  },
  {
    label: "try except",
    detail: "Try and except block",
    body: "try:\n    ${1:pass}\nexcept ${2:Exception} as ${3:e}:\n    ${4:print(e)}",
  },
  {
    label: "class skeleton",
    detail: "Class with __init__",
    body: "class ${1:Name}:\n    def __init__(self${2:, args}):\n        ${3:pass}",
  },
  {
    label: "list comprehension",
    detail: "List comprehension",
    body: "${1:result} = [${2:x} for ${2:x} in ${3:items}]",
  },
];

let providerRegistered = false;

export function registerPythonCompletions(): void {
  if (providerRegistered) return;
  providerRegistered = true;

  monaco.languages.registerCompletionItemProvider("python", {
    triggerCharacters: [".", "(", "["],
    provideCompletionItems(model, position) {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const prefix = word.word.toLowerCase();
      const suggestions: monaco.languages.CompletionItem[] = [];

      for (const [kw, doc] of KEYWORDS) {
        suggestions.push({
          label: kw,
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: kw,
          range,
          detail: doc,
          sortText: `2_${kw}`,
        });
      }
      for (const [name, sig, doc] of BUILTINS) {
        suggestions.push({
          label: name,
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: name,
          range,
          detail: sig,
          documentation: doc,
          sortText: `1_${name}`,
        });
      }
      for (const snip of SNIPPETS) {
        suggestions.push({
          label: snip.label,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: snip.body,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range,
          detail: snip.detail,
          sortText: `0_${snip.label}`,
        });
      }

      // Identifiers already used in this file become variable suggestions.
      const source = model.getValue();
      const seen = new Set<string>();
      const idents = source.match(/[A-Za-z_]\w*/g) ?? [];
      for (const id of idents) {
        if (seen.has(id) || id.toLowerCase() === prefix) continue;
        if (KEYWORDS.some(([kw]) => kw === id)) continue;
        if (BUILTINS.some(([b]) => b === id)) continue;
        seen.add(id);
        suggestions.push({
          label: id,
          kind: monaco.languages.CompletionItemKind.Variable,
          insertText: id,
          range,
          detail: "Used in this file",
          sortText: `3_${id}`,
        });
      }

      return { suggestions };
    },
  });
}

// Note: the built-in Python language configuration already indents after
// colons (onEnterRules) and auto-closes brackets and quotes, so no custom
// setLanguageConfiguration is needed here.
