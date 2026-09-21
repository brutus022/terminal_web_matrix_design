'use client'
import React, { useCallback, useEffect, useRef, useState } from "react";

// ---- Static content for pseudo-subpages (rendered inside terminal) ----
const WELCOME = [
  "Welcome to brutus022 terminal 👋",
  "Type 'help' to see available commands.",
  "You can also open pseudo-pages with #/about, #/projects, #/contact, #/skills, #/faq",
];

const PAGES: Record<string, string[]> = {
  home: [
    "brutus022 — terminal homepage",
    "Use commands to explore: about, projects, skills, contact, faq",
  ],
  about: [
    "ABOUT",
    "Minimalist terminal-style site (React + Tailwind).",
    "Emulates a CLI: input, history, simple commands, themes.",
  ],
  projects: [
    "PROJECTS",
    "- BrickScreener: Next.js, Postgres, Python",
    "- DNS Logger: Raspberry Pi, dnsmasq, Flask",
    "- Price Agent: AI, Python, web scraping",
    "- Omnydesk: AI Warehouse management, competitor insights, Google Ads AI agent",
  ],
  skills: [
    "SKILLS",
    "- JavaScript/TypeScript, React/Next.js",
    "- Python (scraping, APIs, automation)",
    "- Postgres, Supabase, Docker basics",
  ],
  contact: [
    "CONTACT",
    "Email: hello@example.com",
    "X/Twitter: @example",
    "GitHub: github.com/example",
  ],
  faq: [
    "FAQ",
    "Q: Where are the pages?",
    "A: Everything renders inside this terminal (no page reload).",
    "Tip: Use #/about or run 'page about'.",
  ],
};

// Map section -> color classes matching Command Matrix
const PAGE_COLORS: Record<string, { text: string; border: string }> = {
  about: { text: "text-green-400", border: "border-green-400" },
  projects: { text: "text-emerald-400", border: "border-emerald-400" },
  skills: { text: "text-cyan-400", border: "border-cyan-400" },
  contact: { text: "text-rose-400", border: "border-rose-400" },
  faq: { text: "text-amber-400", border: "border-amber-400" },
  home: { text: "text-[rgb(255,81,38)]", border: "border-[rgb(255,81,38)]" },
};

const FILES = ["README.md", "portfolio.txt", "contact.card", "stack.json"];

const THEMES: Record<string, string> = {
  green: "text-[rgb(255,81,38)]",
  amber: "text-[rgb(255,81,38)]",
  cyan: "text-[rgb(255,81,38)]",
  rose: "text-[rgb(255,81,38)]",
};

type BootInfo = {
  now: string;
  timezone: string;
  lang: string;
  ua: string;
  screen: string;
  ip?: string;
  city?: string;
  country?: string;
  loc?: string; // lat,lon
};

export default function TerminalSite() {
  const [lines, setLines] = useState<React.ReactNode[]>([]);
  const [input, setInput] = useState("");
  const [accent, setAccent] = useState<keyof typeof THEMES>("green");
  const [mode, setMode] = useState<"dark" | "light">("dark");
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  // BOOT state + typewriter
  const [booting, setBooting] = useState(true);
  const [boot, setBoot] = useState<BootInfo>(() => ({
    now: new Date().toLocaleString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    lang: typeof navigator !== 'undefined' ? navigator.language : "",
    ua: typeof navigator !== 'undefined' ? navigator.userAgent : "",
    screen: typeof window !== 'undefined' ? `${window.screen.width}x${window.screen.height}` : "",
  }));
  const [bootPrinted, setBootPrinted] = useState<string[]>([]);
  const [bootTyping, setBootTyping] = useState<string>("");
  const bootQueueRef = useRef<string[]>([]);
  const bootTypingRef = useRef(false);
  const bootSessionRef = useRef(0); // abort guard for typewriter

  // Output typewriter for command results
  const [outTyping, setOutTyping] = useState<string>("");
  const outQueueRef = useRef<string[]>([]);
  const outTypingRef = useRef(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // ---- Helpers ----
  function push(output: React.ReactNode | React.ReactNode[]) {
    // Unified push that typewrites strings and immediately appends ReactNodes
    if (Array.isArray(output)) {
      for (const item of output) push(item as any);
      return;
    }
    if (typeof output === "string") {
      enqueueOutLines(output);
      return;
    }
    setLines((prev) => prev.concat(output as any));
  }
  function clear() {
    setLines([]);
  }
  function showPage(name: string) {
    const key = name.toLowerCase();
    const page = PAGES[key as keyof typeof PAGES];
    if (!page) {
      push([
        <div className="text-red-400">Unknown page: {name}</div>,
        <div>Try <span className="text-[rgb(255,81,38)]">nav</span></div>,
      ]);
      return;
    }
    const style = PAGE_COLORS[key] || { text: THEMES[accent], border: "border-neutral-700" };
    // Colored section header (element), content typed below (strings)
    push([
      <div className={`mt-2 mb-2 pl-3 border-l-2 ${style.border}`}>
        <div className={`text-xs font-semibold ${style.text}`}>SECTION — {key.toUpperCase()}</div>
      </div>
    ]);
    push(page);
  }

  // ---- Gather boot info (IP / geo / permissions) ----
  useEffect(() => {
    if (!booting) return; // run only when entering boot screen

    // Reset boot info (to show resolving/estimating again)
    setBoot({
      now: new Date().toLocaleString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      lang: typeof navigator !== 'undefined' ? navigator.language : "",
      ua: typeof navigator !== 'undefined' ? navigator.userAgent : "",
      screen: typeof window !== 'undefined' ? `${window.screen.width}x${window.screen.height}` : "",
      ip: undefined,
      city: undefined,
      country: undefined,
      loc: undefined,
    });

    // Public IP
    fetch("https://api.ipify.org?format=json")
      .then((r) => r.json())
      .then((d) => setBoot((b) => ({ ...b, ip: d.ip })))
      .catch(() => {/* ignore */});

    // IP-based geolocation (city, country, lat/lon)
    fetch("https://ipapi.co/json/")
      .then((r) => r.json())
      .then((d) => setBoot((b) => ({
        ...b,
        city: d.city,
        country: d.country_name || d.country,
        loc: d.latitude && d.longitude ? `${d.latitude},${d.longitude}` : (d.loc || undefined),
      })))
      .catch(() => {/* ignore */});

    // Optional precise geolocation (asks for permission)
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude.toFixed(5);
          const lon = pos.coords.longitude.toFixed(5);
          setBoot((b) => ({ ...b, loc: `${lat},${lon}` }));
        },
        () => {/* denied or error - keep IP-based */},
        { enableHighAccuracy: false, timeout: 3000 }
      );
    }
  }, [booting]);

  // --- Boot typewriter helpers ---
  const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

  const typeNextBootLine = useCallback(async () => {
    if (bootTypingRef.current) return;
    const localSid = bootSessionRef.current; // capture session id
    const next = bootQueueRef.current.shift();
    if (!next || localSid !== bootSessionRef.current) return;
    bootTypingRef.current = true;
    let acc = "";
    for (let i = 0; i < next.length; i++) {
      if (localSid !== bootSessionRef.current) { bootTypingRef.current = false; return; }
      acc += next[i];
      setBootTyping(acc);
      await sleep(8 + Math.random() * 18);
    }
    if (localSid !== bootSessionRef.current) { bootTypingRef.current = false; return; }
    setBootPrinted((p) => [...p, next]);
    setBootTyping("");
    bootTypingRef.current = false;
    await sleep(80);
    if (bootQueueRef.current.length && localSid === bootSessionRef.current) typeNextBootLine();
  }, []);

  const enqueueBootLines = useCallback((...lines: string[]) => {
    bootQueueRef.current.push(...lines);
    if (!bootTypingRef.current) typeNextBootLine();
  }, [typeNextBootLine]);

  // ---- Command output typewriter ----
  const typeNextOutLine = useCallback(async () => {
    if (outTypingRef.current) return;
    const next = outQueueRef.current.shift();
    if (!next) return;
    outTypingRef.current = true;
    let acc = "";
    for (let i = 0; i < next.length; i++) {
      acc += next[i];
      setOutTyping(acc);
      await sleep(6 + Math.random() * 14);
    }
    setLines((prev) => prev.concat(next));
    setOutTyping("");
    outTypingRef.current = false;
    await sleep(60);
    if (outQueueRef.current.length) typeNextOutLine();
  }, []);

  const enqueueOutLines = useCallback((...lines: string[]) => {
    outQueueRef.current.push(...lines);
    if (!outTypingRef.current) typeNextOutLine();
  }, [typeNextOutLine]);

  // Build initial boot sequence
  useEffect(() => {
    if (!booting) return;
    // New session & reset
    bootSessionRef.current += 1;
    setBootPrinted([]);
    setBootTyping("");
    bootQueueRef.current = [];
    bootTypingRef.current = false;

    const seq: string[] = [
      "BRUTUS_OS v1.0 initializing...",
      `date        · ${boot.now}`,
      `timezone    · ${boot.timezone || 'n/a'}`,
      `lang        · ${boot.lang || 'n/a'}`,
      `screen      · ${boot.screen || 'n/a'}`,
      `ip          · resolving…`,
      `location    · estimating…`,
    ];
    enqueueBootLines(...seq);
  }, [booting, boot.lang, boot.now, boot.screen, boot.timezone, enqueueBootLines]);

  // When IP or geo resolves, append lines (with typing effect)
  useEffect(() => {
    if (booting && boot.ip) enqueueBootLines(`ip          · ${boot.ip}`);
  }, [boot.ip, booting, enqueueBootLines]);
  useEffect(() => {
    if (booting && (boot.city || boot.loc)) {
      const loc = boot.city && boot.country ? `${boot.city}, ${boot.country}` : (boot.loc || 'n/a');
      enqueueBootLines(`location    · ${loc}`);
    }
  }, [boot.city, boot.country, boot.loc, booting, enqueueBootLines]);

  // After a short delay, show prompt to continue
  useEffect(() => {
    if (!booting) return;
    const t = setTimeout(() => enqueueBootLines("Ready.", "Press Enter or click Start terminal."), 1200);
    return () => clearTimeout(t);
  }, [booting, enqueueBootLines]);

  // Allow Enter to start terminal
  useEffect(() => {
    if (!booting) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter') setBooting(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [booting]);

  // ---- Init terminal after boot ----
  useEffect(() => {
    if (booting) return;
    setLines((prev) => [...prev, ...WELCOME]);

    routeFromURL("replace");

    const onHash = () => routeFromURL("push");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [booting]);

  // Focus input when not booting
  useEffect(() => {
    if (!booting) inputRef.current?.focus();
  }, [inputRef, booting]);

  // Auto-scroll terminal
  useEffect(() => {
    containerRef.current?.scrollTo({ top: containerRef.current.scrollHeight });
  }, [lines]);

  function routeFromURL(mode: "push" | "replace") {
    try {
      const hash = (location.hash || "").replace(/^#\/?/, ""); // e.g. "about"
      const params = new URLSearchParams(location.search);
      const cmdParam = params.get("cmd");

      if (cmdParam) {
        run(cmdParam);
        return;
      }
      if (hash) {
        push([`> page ${hash}`]);
        showPage(hash);
        return;
      }
    } catch {
      // no-op
    }
  }

  // ---- Command dispatcher ----
  function run(cmdRaw: string) {
    const cmd = cmdRaw.trim();
    if (!cmd) return;

    push([`> ${cmd}`]);

    const [base, ...args] = cmd.split(/\s+/);
    switch (base.toLowerCase()) {
      case "help":
        push(getHelpBlock(
          THEMES[accent],
          mode === "dark" ? "text-neutral-500" : "text-neutral-600",
          mode === "dark" ? "text-neutral-300" : "text-neutral-700"
        ));
        break;
      case "about":
      case "projects":
      case "contact":
      case "skills":
      case "faq":
        showPage(base.toLowerCase());
        break;
      case "page": {
        const name = args[0];
        if (!name) { push([`Usage: page <${Object.keys(PAGES).join("|")}>`]); break; }
        location.hash = `/${name}`;
        break;
      }
      case "nav":
        push([`Pages: ${Object.keys(PAGES).join(", ")}`]);
        push([`Use: page <name>  or  #/<name>`]);
        break;
      case "echo":
        push([args.join(" ")]);
        break;
      case "theme": {
        const next = (args[0] || "").toLowerCase();
        if (next in THEMES) {
          setAccent(next as keyof typeof THEMES);
          push([`Theme set to ${next}.`]);
        } else {
          push([`Unknown theme. Available: ${Object.keys(THEMES).join(", ")}`]);
        }
        break;
      }
      case "ls":
        push(FILES.join("  "));
        break;
      case "open": {
        const url = args[0];
        if (!url) { push(["Usage: open <url>"]); break; }
        try {
          const normalized = url.match(/^https?:\/\//) ? url : `https://${url}`;
          window.open(normalized, "_blank", "noopener,noreferrer");
          push([`Opening ${normalized}...`]);
        } catch {
          push(["Failed to open URL."]);
        }
        break;
      }
      case "clear":
        clear();
        break;
      case "reboot": {
        // Feedback + hard reset
        push(<div className="text-purple-400">rebooting…</div>);
        setLines([]);
        setHistory([]);
        setHistoryIndex(-1);
        setInput("");
        // Reset URL to avoid auto-opening a hash page after reboot
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', window.location.pathname);
        }
        // Start a new boot typewriter session and show boot screen
        bootSessionRef.current += 1;
        setTimeout(() => setBooting(true), 0);
        break;
      }
      case "date":
        push([new Date().toString()]);
        break;
      default:
        push([
          <div className="text-red-400"> error command not found</div>,
          <div>Try <span className="text-[rgb(255,81,38)]">help</span></div>
        ]);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      run(input);
      setHistory((h) => [input, ...h]);
      setHistoryIndex(-1);
      setInput("");
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHistoryIndex((idx) => {
        const next = Math.min(idx + 1, history.length - 1);
        setInput(history[next] ?? input);
        return next;
      });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setHistoryIndex((idx) => {
        const next = Math.max(idx - 1, -1);
        setInput(next === -1 ? "" : history[next]);
        return next;
      });
    }
  }

  // When booting, show BOOT screen with typewriter
  if (booting) {
    return (
      <div className="min-h-[100svh] bg-black text-neutral-200 font-mono flex items-center justify-center px-3 py-4 sm:px-4">
        <div className="w-full max-w-4xl border border-neutral-800 rounded-2xl bg-neutral-950 shadow-xl p-4 sm:p-6 md:p-8">
          <div className="mb-4">
            <pre className={`text-sm md:text-base leading-5 whitespace-pre-wrap ${THEMES[accent]}`}>
{`print(f"Brand {360}")`}
            </pre>
          </div>

          <div className="text-xs text-[rgb(255,81,38)] mb-2">BOOT SEQUENCE — brutus022</div>

          <div className="bg-black/30 rounded p-3 border border-neutral-800 text-xs sm:text-sm leading-6 h-56 overflow-y-auto">
            {bootPrinted.map((l, i) => (
              <div key={i} className="whitespace-pre-wrap">{l}</div>
            ))}
            {bootTyping && (
              <div className="whitespace-pre-wrap">
                {bootTyping}
                <span className="inline-block w-2 h-4 align-middle bg-[rgb(255,81,38)] animate-pulse ml-1"/>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-neutral-400">
            <button
              className="px-3 py-1 rounded bg-neutral-800 border border-neutral-700 hover:bg-neutral-700 transition"
              onClick={() => setBooting(false)}
              aria-label="Start terminal"
            >Start terminal</button>
            <span>or press <span className="text-[rgb(255,81,38)]">Enter</span></span>
          </div>
        </div>
      </div>
    );
  }

  const accentClass = THEMES[accent];

  const isDark = mode === "dark";
  const mainBg = isDark ? "bg-black" : "bg-white";
  const mainText = isDark ? "text-neutral-200" : "text-neutral-800";
  const cardBg = isDark ? "bg-neutral-950" : "bg-white";
  const borderCol = isDark ? "border-neutral-800" : "border-neutral-300";
  const shadow = isDark ? "shadow-inner" : "shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.03)]";

  return (
    <div className={`min-h-screen ${mainBg} ${mainText} font-mono`}>
      {/* Full-width container */}
      <div className="w-full min-h-[100svh] px-3 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-4 sm:pt-6">
        {/* ASCII Logo above terminal */}
        <div className="mb-4">
          <pre className={`${accentClass} text-sm md:text-base leading-5 whitespace-pre-wrap`}>
{`print(f"Brand {360}")`}
          </pre>
        </div>

        {/* Header */}
        <header className="mb-3 flex flex-col items-stretch gap-2 sm:mb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className={`text-sm ${accentClass}`}>brutus022</div>
          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <button className={`min-h-11 py-2 sm:min-h-0 sm:py-0 ${isDark ? "hover:underline" : "hover:text-neutral-900 underline"} ${accentClass}`} onClick={() => run("help")}>help</button>
            <button className={`min-h-11 py-2 sm:min-h-0 sm:py-0 ${isDark ? "hover:underline" : "hover:text-neutral-900 underline"} ${accentClass}`} onClick={() => (location.hash = "/about")}>about</button>
            <button className={`min-h-11 py-2 sm:min-h-0 sm:py-0 ${isDark ? "hover:underline" : "hover:text-neutral-900 underline"} ${accentClass}`} onClick={() => (location.hash = "/projects")}>projects</button>
            <button className={`min-h-11 py-2 sm:min-h-0 sm:py-0 ${isDark ? "hover:underline" : "hover:text-neutral-900 underline"} ${accentClass}`} onClick={() => (location.hash = "/skills")}>skills</button>
            <button className={`min-h-11 py-2 sm:min-h-0 sm:py-0 ${isDark ? "hover:underline" : "hover:text-neutral-900 underline"} ${accentClass}`} onClick={() => (location.hash = "/contact")}>contact</button>
            <button className={`min-h-11 px-2 py-2 sm:min-h-0 sm:py-0 ${isDark ? "text-neutral-300" : "text-neutral-700 border border-neutral-300 rounded px-2 sm:py-0.5 bg-white/80 hover:bg-white"}`} onClick={() => setMode(isDark ? "light" : "dark")} aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}>
              {isDark ? "light" : "dark"}
            </button>
          </nav>
        </header>

        {/* Terminal card now full width */}
        <div
          ref={containerRef}
          className={`w-full rounded-none border ${borderCol} ${cardBg} ${shadow} p-3 sm:p-4 h-[calc(100svh-12rem)] min-h-64 max-h-[80rem] overflow-y-auto overscroll-contain select-text`}
          onClick={() => inputRef.current?.focus()}
        >
          <div className="space-y-1 text-xs leading-6 sm:text-sm">
            {lines.map((l, i) => (
              <div key={i} className="break-words">
                {renderAnyLine(l, accentClass)}
              </div>
            ))}
            {outTyping && (
              <div className="break-words">
                {renderAnyLine(outTyping, accentClass)}
                <span className={`inline-block w-2 h-4 align-middle ${accentClass} animate-pulse ml-1`}> {" "}</span>
              </div>
            )}
          </div>

          <div className={`sticky bottom-[-0.75rem] mt-2 flex min-h-11 items-center text-sm pb-[env(safe-area-inset-bottom)] ${cardBg}`}>
            <span className={`${accentClass}`}>$</span>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              className="ml-2 bg-transparent outline-none flex-1 caret-current"
              placeholder="type a command and press Enter..."
              aria-label="Terminal command"
              enterKeyHint="send"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
            <span className={`ml-2 w-2 h-5 ${accentClass} animate-pulse`}> {" "}</span>
          </div>
        </div>

        <footer className={`mt-3 break-words text-[11px] leading-5 sm:mt-4 sm:text-xs ${isDark ? "text-neutral-500" : "text-neutral-600"}`}>
          Try: <code className="mx-1">help</code>
          · Pages: <code className="mx-1">nav</code> · Go to: <code className="mx-1">page about</code>
          · Deep link: <code className="mx-1">#/about</code> · Run from URL: <code className="mx-1">?cmd=help</code>
        </footer>
      </div>
    </div>
  );
}

function getHelpBlock(accentClass: string, dashColor: string = "text-neutral-500", descColor: string = "text-neutral-300") {
  const Row = (cmd: string, desc: string, color: string) => (
    <div className="flex text-sm leading-6">
      <span className={`w-28 ${color} whitespace-pre`}>{cmd}</span>
      <span className={`px-2 ${dashColor}`}>-</span>
      <span className={`${descColor}`}>{desc}</span>
    </div>
  );
  return (
    <div className="my-2">
      <div className={`mb-1 text-xs ${accentClass}`}>COMMAND MATRIX</div>
      {Row("about", "display user profile.", "text-green-400")}
      {Row("projects", "showcase notable projects.", "text-emerald-400")}
      {Row("skills", "list technical proficiencies.", "text-cyan-400")}
      {Row("contact", "view contact information.", "text-rose-400")}
      {Row("clear", "clear terminal output.", "text-amber-400")}
      {Row("reboot", "show boot screen.", "text-purple-400")}
    </div>
  );
}

function renderAnyLine(line: React.ReactNode, accentClass: string) {
  if (typeof line === "string") return renderStyledLine(line, accentClass);
  return line;
}

function renderStyledLine(line: string, accentClass: string) {
  if (line.startsWith("> ")) {
    const cmdText = line.slice(2);
    return (
      <>
        <span className={accentClass}>&gt;</span> <span className="font-semibold">{cmdText}</span>
      </>
    );
  }
  if (line.startsWith("# ")) {
    const heading = line.slice(2);
    return <span className="font-semibold"># {heading}</span>;
  }
  return line;
}
