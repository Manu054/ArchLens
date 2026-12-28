import { useRef, useLayoutEffect } from "react";
import Editor, { DiffEditor, loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor/esm/vs/editor/editor.api";
import "monaco-editor/esm/vs/basic-languages/python/python.contribution";
import "monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution";
import "monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution";
import Worker from "monaco-editor/esm/vs/editor/editor.worker?worker";
(self as any).MonacoEnvironment = { getWorker: () => new Worker() };
loader.config({ monaco });
export default function Code({
  value,
  original,
  language = "TypeScript",
  line = 1,
}: {
  value: string;
  original?: string;
  language?: string;
  line?: number;
}) {
  const diff = useRef<monaco.editor.IStandaloneDiffEditor | null>(null);
  useLayoutEffect(
    () => () => {
      const d = diff.current;
      if (d) {
        const m = d.getModel();
        d.setModel(null);
        m?.original.dispose();
        m?.modified.dispose();
      }
    },
    [],
  );
  const props = {
    height: "340px",
    theme: document.documentElement.classList.contains("light")
      ? "vs"
      : "vs-dark",
    language: language.toLowerCase(),
    options: {
      automaticLayout: true,
      readOnly: true,
      minimap: { enabled: false },
      fontSize: 12,
      scrollBeyondLastLine: false,
    },
  };
  return original === undefined ? (
    <Editor
      {...props}
      value={value}
      onMount={(e) => {
        e.revealLineInCenter(line);
        e.setPosition({ lineNumber: line, column: 1 });
      }}
    />
  ) : (
    <DiffEditor
      keepCurrentOriginalModel
      keepCurrentModifiedModel
      onMount={(e) => {
        diff.current = e;
      }}
      {...props}
      original={original}
      modified={value}
    />
  );
}
