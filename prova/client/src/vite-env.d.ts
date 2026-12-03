/// <reference types="vite/client" />

declare module "monaco-editor/editor/editor.worker.js" {
  const EditorWorker: abstract new () => Worker;
  export default EditorWorker;
}
