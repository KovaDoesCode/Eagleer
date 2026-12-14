import { useState } from "react";
import { Home } from "@/pages/Home";
import { ConsolePage } from "@/pages/ConsolePage";
import { PingPage } from "@/pages/PingPage";

type Page = "home" | "console" | "ping";

export default function App() {
  const [page, setPage] = useState<Page>("home");

  if (page === "console") return <ConsolePage onBack={() => setPage("home")} />;
  if (page === "ping")    return <PingPage    onBack={() => setPage("home")} />;
  return <Home onNavigate={(p) => setPage(p)} />;
}
