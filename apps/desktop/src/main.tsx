import React from "react";
import ReactDOM from "react-dom/client";
import { isTauri } from "@tauri-apps/api/core";
import App from "./App";
import { WindowTitleBar } from "@/components/ui/window-title-bar";
import { WorkspaceToasts } from "@/components/ui/workspace-toasts";
import "katex/dist/katex.min.css";
import "./App.css";

const desktop = isTauri();

if (desktop) {
  document.documentElement.classList.add("desktop-webview");
  document.addEventListener("wheel", (event) => {
    if (event.ctrlKey || event.metaKey) event.preventDefault();
  }, { passive: false });
  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && ["+", "=", "-", "0"].includes(event.key)) {
      event.preventDefault();
    }
  });
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <div className={`flex h-dvh flex-col bg-background font-sans ${desktop ? '[--window-titlebar-height:2.25rem]' : ''}`}>
      {desktop && <WindowTitleBar />}
      <App />
    </div>
    <WorkspaceToasts />
  </React.StrictMode>,
);
