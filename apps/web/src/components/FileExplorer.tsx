"use client";

interface FileNode {
  name: string;
  type: "file" | "folder";
  children?: FileNode[];
}

interface Props {
  files: FileNode[];
  activeFile: string;
  onSelect: (filename: string) => void;
}

function FileItem({
  node,
  depth,
  currentPath,
  activeFile,
  onSelect,
}: {
  node: FileNode;
  depth: number;
  currentPath: string;
  activeFile: string;
  onSelect: (f: string) => void;
}) {
  const path = currentPath ? `${currentPath}/${node.name}` : node.name;
  const isActive = path === activeFile;

  return (
    <>
      <button
        onClick={() => node.type === "file" && onSelect(path)}
        className={`w-full text-left px-3 py-1.5 text-sm flex items-center gap-2 hover:bg-gray-800 transition ${
          isActive ? "bg-gray-800 text-white" : "text-gray-400"
        }`}
        style={{ paddingLeft: `${12 + depth * 16}px` }}
      >
        {node.type === "folder" ? (
          <svg className="w-4 h-4 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
            <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
          </svg>
        ) : (
          <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        )}
        {node.name}
      </button>
      {node.children?.map((child) => (
        <FileItem
          key={`${path}/${child.name}`}
          node={child}
          depth={depth + 1}
          currentPath={path}
          activeFile={activeFile}
          onSelect={onSelect}
        />
      ))}
    </>
  );
}

export default function FileExplorer({ files, activeFile, onSelect }: Props) {
  return (
    <div className="h-full bg-[#1e1e1e] border-r border-gray-700 overflow-auto">
      <div className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
        Explorer
      </div>
      {files.map((f) => (
        <FileItem
          key={f.name}
          node={f}
          depth={0}
          currentPath=""
          activeFile={activeFile}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
