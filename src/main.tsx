import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { WorkspaceToasts } from "@/components/ui/workspace-toasts";
import "katex/dist/katex.min.css";
import "./App.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
    <WorkspaceToasts />
  </React.StrictMode>,
);
