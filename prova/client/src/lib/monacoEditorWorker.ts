// The Monaco editor worker is a self-starting side-effect module. Wrapping it
// lets Vite's ?worker transform bundle and inline it (its package exports map
// cannot be combined with a query suffix directly).
import "monaco-editor/editor/editor.worker.js";
