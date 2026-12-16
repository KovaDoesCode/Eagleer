interface WorkspaceTabsProps {
  active: "bot" | "console";
  onNavigate: (page: "bot" | "console") => void;
}

export function WorkspaceTabs({ active, onNavigate }: WorkspaceTabsProps) {
  return (
    <nav className="workspace-tabs" role="tablist" aria-label="Workspace">
      <button
        type="button"
        role="tab"
        aria-selected={active === "bot"}
        className={active === "bot" ? "workspace-tab active" : "workspace-tab"}
        onClick={() => onNavigate("bot")}
      >
        Bot
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={active === "console"}
        className={active === "console" ? "workspace-tab active" : "workspace-tab"}
        onClick={() => onNavigate("console")}
      >
        Console
      </button>
    </nav>
  );
}
