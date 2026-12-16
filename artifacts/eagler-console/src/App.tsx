import { useState } from "react";
import { Home } from "@/pages/Home";
import { BotPage } from "@/pages/BotPage";
import { ConsolePage } from "@/pages/ConsolePage";
import { PingPage } from "@/pages/PingPage";
import { AudioPlayer } from "@/components/AudioPlayer";
import { useBot } from "@/hooks/useBot";

type Page = "home" | "bot" | "console" | "ping";

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const bot = useBot(page === "bot" || page === "console");

  const activePage =
    page === "bot" ? <BotPage bot={bot} onBack={() => setPage("home")} onNavigate={setPage} /> :
    page === "console" ? <ConsolePage bot={bot} onBack={() => setPage("home")} onNavigate={setPage} /> :
    page === "ping" ? <PingPage onBack={() => setPage("home")} /> :
    <Home onNavigate={(nextPage) => setPage(nextPage)} />;

  return (
    <>
      {activePage}
      <AudioPlayer isHome={page === "home"} />
    </>
  );
}
