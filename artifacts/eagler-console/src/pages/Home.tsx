import { useState } from "react";

const SPLASHES = [
  "Join the discord.",
  "Dream_XD made ts",
  "Technoblade never dies!",
  "TCP go brrrrr!",
  "WebSocket magic!",
  "TCP and EXS Support!",
  "I hate packet translation",
  "Made by ur goat!",
  "EaglerXServer go brr!",
  "Fuck you Rylan...",
  "Tuff Client is ass",
  "Don't EVER use EaglerXBungee.",
  "Fuck You ZoopleMC",
  "Eve shut the FUCK up",
  "Eaglercraft is the best!",
  "Epstien Jew Client",
  "90 percent bug free!",
  "90 percent of this is me vibe coding",
  "FUCK",
  "Do Not Distribute!",
  "I do not like this client",
  "Why does ben still have v1 :sob:",
  "Chud",
  "I lost sleep over this",
  "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "I hate my life",
  "Minecraft Hitler",
  "I am a potato (Potato)",
  "I AM NOT A FEMBOY",
  "I am NOT a Potato (ALoaf (on a 3ds)",
  "Now with skins!",
  "._.",
  "Jesus is Lord",
  "do NOT type 'access Dream_XD' in console...",

];

const SPLASH = SPLASHES[Math.floor(Math.random() * SPLASHES.length)];

interface HomeProps {
  onNavigate: (page: "bot" | "console" | "ping") => void;
}

function NavBtn({
  onClick,
  accent = "#38bdf8",
  children,
}: {
  onClick: () => void;
  accent?: string;
  children: React.ReactNode;
}) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: "100%",
        maxWidth: 380,
        padding: "14px 20px",
        background: hov ? `${accent}1c` : "rgba(255,255,255,0.05)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: `1px solid ${hov ? `${accent}60` : "rgba(255,255,255,0.10)"}`,
        borderTop: `1px solid ${hov ? `${accent}44` : "rgba(255,255,255,0.16)"}`,
        borderRadius: 6,
        color: hov ? accent : "#cbd5e1",
        fontFamily: "'Press Start 2P', monospace",
        fontSize: 10,
        textShadow: hov ? `0 0 18px ${accent}, 0 0 40px ${accent}88` : "none",
        letterSpacing: 1,
        cursor: "pointer",
        boxShadow: hov
          ? `0 0 0 1px ${accent}22, 0 8px 40px rgba(0,0,0,0.7), 0 0 30px ${accent}22`
          : "0 4px 24px rgba(0,0,0,0.6)",
        transition: "all 0.15s ease",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        outline: "none",
      }}
    >
      {children}
    </button>
  );
}

function SmallBtn({
  onClick,
  accent = "#38bdf8",
  children,
}: {
  onClick: () => void;
  accent?: string;
  children: React.ReactNode;
}) {
  const [hov, setHov] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        flex: 1,
        padding: "11px 12px",
        background: hov ? `${accent}1a` : "rgba(255,255,255,0.04)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: `1px solid ${hov ? `${accent}50` : "rgba(255,255,255,0.08)"}`,
        borderRadius: 6,
        color: hov ? accent : "#64748b",
        fontFamily: "'Press Start 2P', monospace",
        fontSize: 8,
        textShadow: hov ? `0 0 12px ${accent}` : "none",
        letterSpacing: 1,
        cursor: "pointer",
        boxShadow: hov ? `0 0 24px ${accent}1a` : "none",
        transition: "all 0.15s ease",
        outline: "none",
      }}
    >
      {children}
    </button>
  );
}

export function Home({ onNavigate }: HomeProps) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        position: "relative",
        overflow: "hidden",
        userSelect: "none",
      }}
    >
      {/* ── Retro-futuristic background ── */}
      <div className="retro-bg">
        <div className="retro-stars" />
        <div className="retro-sun-wrap"><div className="retro-sun" /></div>
        <div className="retro-horizon" />
        <div className="retro-grid-wrap"><div className="retro-grid" /></div>
      </div>

      {/* Dark overlay to keep content readable */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 1,
          pointerEvents: "none",
          background:
            "radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0.65) 100%)",
        }}
      />

      {/* Scanlines */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 2,
          pointerEvents: "none",
          opacity: 0.04,
          backgroundImage:
            "repeating-linear-gradient(0deg, transparent, transparent 2px, #fff 2px, #fff 3px)",
          backgroundSize: "100% 3px",
        }}
      />

      {/* Content */}
      <div
        style={{
          position: "relative",
          zIndex: 10,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: "100%",
          minHeight: "100vh",
          padding: "48px 16px 32px",
        }}
      >
        {/* Logo block */}
        <div style={{ textAlign: "center", marginBottom: 40, position: "relative" }}>
          {/* Splash text */}
          <div
            style={{
              position: "absolute",
              top: -14,
              right: -40,
              fontFamily: "'Press Start 2P', monospace",
              fontSize: 7,
              color: "#fbbf24",
              textShadow: "0 0 14px #fbbf24, 0 0 28px #fbbf2466",
              transform: "rotate(12deg)",
              whiteSpace: "nowrap",
              letterSpacing: 0.5,
            }}
          >
            {SPLASH}
          </div>

          {/* EAGLERCRAFT */}
          <div
            style={{
              fontFamily: "'Press Start 2P', monospace",
              fontSize: 38,
              color: "#ffffff",
              textShadow:
                "0 0 40px rgba(255,255,255,0.30), 0 0 80px rgba(255,0,255,0.20), 3px 3px 0 #000, 0 0 120px rgba(0,200,255,0.15)",
              letterSpacing: 2,
              lineHeight: 1,
              marginBottom: 10,
            }}
          >
            EAGLEER
          </div>

          {/* CONSOLE */}
          <div
            style={{
              fontFamily: "'Press Start 2P', monospace",
              fontSize: 14,
              color: "#e040fb",
              textShadow: "0 0 16px #e040fb, 0 0 40px #e040fb88, 0 0 80px #e040fb44",
              letterSpacing: 4,
            }}
          >
            V3
          </div>

          {/* Divider */}
          <div
            style={{
              margin: "16px auto 0",
              width: 260,
              height: 1,
              background:
                "linear-gradient(90deg, transparent, rgba(224,64,251,0.5) 25%, rgba(0,255,255,0.5) 75%, transparent)",
              boxShadow: "0 0 10px #e040fb66, 0 0 20px #00ffff44",
            }}
          />
        </div>

        {/* Subtitle */}
        <div
          style={{
            fontFamily: "monospace",
            fontSize: 11,
            color: "#475569",
            letterSpacing: 2,
            marginBottom: 40,
            textTransform: "uppercase",
          }}
        >
          Headless Client &nbsp;·&nbsp; Made by Dream_XD
        </div>

        {/* Nav buttons */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 10,
            width: "100%",
          }}
        >
          <NavBtn onClick={() => onNavigate("bot")} accent="#4ade80">
            <span style={{ fontSize: 12 }}>▶</span>
            Bot Control
          </NavBtn>

          <NavBtn onClick={() => onNavigate("console")} accent="#38bdf8">
            <span style={{ fontSize: 12 }}>⌘</span>
            Console
          </NavBtn>

          <NavBtn onClick={() => onNavigate("ping")} accent="#38bdf8">
            <span style={{ fontSize: 12 }}>◈</span>
            Server Checker (not spoofed)
          </NavBtn>

          <div style={{ display: "flex", gap: 10, width: "100%", maxWidth: 380 }}>
            <SmallBtn
              onClick={() => window.open("https://discord.gg/ubtmfcf2uC", "_blank")}
              accent="#818cf8"
            >
              Eagleer Community
            </SmallBtn>
            <SmallBtn
              onClick={() => { if (confirm("Close the console?")) window.close(); }}
              accent="#f87171"
            >
              Quit
            </SmallBtn>
          </div>
        </div>

        {/* Info cards */}
        <div
          style={{
            display: "flex",
            gap: 10,
            marginTop: 48,
            flexWrap: "wrap",
            justifyContent: "center",
          }}
        >
          {[
            { label: "Engine", value: "mineflayer", accent: "#4ade80" },
            { label: "Protocol", value: "WebSocket", accent: "#38bdf8" },
            { label: "Mode", value: "Eaglercraft", accent: "#e040fb" },
            { label: "Author", value: "Dream_XD", accent: "#fbbf24" },
          ].map(({ label, value, accent }) => (
            <div
              key={label}
              style={{
                background: "rgba(255,255,255,0.03)",
                backdropFilter: "blur(14px)",
                WebkitBackdropFilter: "blur(14px)",
                border: `1px solid ${accent}22`,
                borderTop: `1px solid ${accent}33`,
                borderRadius: 6,
                padding: "8px 18px",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  fontFamily: "monospace",
                  fontSize: 9,
                  color: "#334155",
                  textTransform: "uppercase",
                  letterSpacing: 1,
                  marginBottom: 4,
                }}
              >
                {label}
              </div>
              <div
                style={{
                  fontFamily: "'Press Start 2P', monospace",
                  fontSize: 8,
                  color: accent,
                  textShadow: `0 0 10px ${accent}`,
                }}
              >
                {value}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div style={{ marginTop: "auto", paddingTop: 40, textAlign: "center" }}>
          <div
            style={{
              fontFamily: "monospace",
              fontSize: 9,
              color: "#1e293b",
              lineHeight: 2,
              letterSpacing: 1,
              textTransform: "uppercase",
            }}
          >
            <div>Not an official Minecraft/Microsoft product.</div>
            <div>Not approved by or associated with Mojang/Microsoft.</div>
            <div style={{ marginTop: 6, color: "#0f172a" }}>
              Eagleer V3 © 2026 · Dream_XD
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
