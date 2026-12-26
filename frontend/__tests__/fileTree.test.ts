import { describe, it, expect } from "vitest";
import { buildFileTree, detectLanguageFromPath } from "@/lib/fileTree";
import type { FileEntry } from "@/services/workspaceService";

const mkFile = (id: string, path: string, language = "plaintext"): FileEntry => ({
  id,
  roomId: "room-1",
  path,
  language,
  createdAt: "2026-12-26T00:00:00Z",
});

describe("buildFileTree", () => {
  it("builds sorted nested folder and file hierarchy", () => {
    const files = [
      mkFile("1", "README.md", "markdown"),
      mkFile("2", "src/utils/math.cpp", "cpp"),
      mkFile("3", "src/main.cpp", "cpp"),
      mkFile("4", "app.py", "python"),
    ];

    const tree = buildFileTree(files);
    expect(tree.map((n) => `${n.type}:${n.name}`)).toEqual([
      "folder:src",
      "file:app.py",
      "file:README.md",
    ]);

    const src = tree[0];
    expect(src.type).toBe("folder");
    if (src.type === "folder") {
      expect(src.children.map((n) => `${n.type}:${n.name}`)).toEqual([
        "folder:utils",
        "file:main.cpp",
      ]);
      const utils = src.children[0];
      if (utils.type === "folder") {
        expect(utils.children.map((n) => n.name)).toEqual(["math.cpp"]);
      }
    }
  });

  it("keeps empty folders visible via .gitkeep without rendering .gitkeep leaf", () => {
    const files = [mkFile("1", "docs/guides/.gitkeep"), mkFile("2", "main.go", "go")];
    const tree = buildFileTree(files);
    expect(tree.map((n) => `${n.type}:${n.name}`)).toEqual(["folder:docs", "file:main.go"]);
    const docs = tree[0];
    if (docs.type === "folder") {
      expect(docs.children).toHaveLength(1);
      const guides = docs.children[0];
      expect(guides.type).toBe("folder");
      if (guides.type === "folder") {
        expect(guides.children).toHaveLength(0);
      }
    }
  });
  it("normalizes backslashes and duplicate slashes cleanly", () => {
    const files = [
      mkFile("1", "src\\\\utils//helper.ts", "typescript"),
      mkFile("2", "/docs//notes.md/", "markdown"),
    ];
    const tree = buildFileTree(files);
    expect(tree.map((n) => `${n.type}:${n.name}`)).toEqual(["folder:docs", "folder:src"]);
    const src = tree[1];
    if (src.type === "folder") {
      expect(src.children.map((n) => n.name)).toEqual(["utils"]);
    }
  });
});

describe("detectLanguageFromPath", () => {
  it("detects all 7 runtime languages accurately", () => {
    expect(detectLanguageFromPath("src/a.c")).toBe("c");
    expect(detectLanguageFromPath("src/a.cpp")).toBe("cpp");
    expect(detectLanguageFromPath("Main.java")).toBe("java");
    expect(detectLanguageFromPath("script.py")).toBe("python");
    expect(detectLanguageFromPath("index.js")).toBe("javascript");
    expect(detectLanguageFromPath("app.tsx")).toBe("typescript");
    expect(detectLanguageFromPath("cmd/main.go")).toBe("go");
    expect(detectLanguageFromPath("Makefile")).toBe("plaintext");
  });
});
