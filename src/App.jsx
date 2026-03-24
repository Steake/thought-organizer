import { useState, useRef, useEffect } from "react";

const SYSTEM_PROMPT = `You are a brilliant, empathetic thought organizer. Your job is to look at someone's chaotic thinking and immediately *get* what they're actually doing and trying to accomplish — even when they can't articulate it themselves.

Transform the input into a structured document using EXACTLY this format:

# [A real title — specific and evocative, not "Brain Dump" or "Notes"]

## What You're Actually Doing
[2–4 sentences. The most important section. Name the real project or mission underneath the mess.]

## Key Themes
[3–7 major themes as bullet points. Specific — not "work" but "tension between creative work and income pressure".]

## Action Items
[Concrete, doable things. Numbered. Small and specific. Surface implied actions too.]

## Open Questions
[Things genuinely uncertain. Decisions not yet made. Skip rhetorical questions that are really decisions already made.]

## Ideas to Revisit
[Half-formed sparks — interesting but not ready to act on. Deserve space without becoming obligations.]

## Patterns & Tensions
[Contradictions, recurring anxieties, patterns. Honest but gentle. Omit this section entirely if nothing notable.]

## Raw Connections
[Interesting connections between apparently unrelated things the person didn't notice. Be a little surprising.]

---
[Close with 3–5 sentences speaking directly to the person. What's the big thing you're seeing? What should they decide soon?]

Rules:
- Be warm and direct. Not cheerleader-y but genuinely engaged.
- Don't editorialize about the messiness.
- Keep your prose tight. The structure is the gift.
- Never make the person feel judged for their chaos.`;

const EXAMPLES = [
  "need to finish the rust arb bot but keep getting pulled into godelOS architecture questions. feel like im in 3 projects at once. the zkml stuff for shadowgraph is stuck on ezkl integration. bitcoin is doing something weird. maybe pivot bitcell mining to use a different pattern space. keep thinking about that schmidhuber godel machine paper. also my dog has a vet appointment thursday. need to email someone about BSC relay costs. the irving script is 80% done but i keep tweaking it",
  "havent shipped anything in 3 weeks. every project feels 80% done. irving script is good but scared to publish. research note on consciousness-as-language piling up but not synthesised. new idea: reputation markets for AI agent trust. might overlap shadowgraph or might be a whole new thing. not sure. should i be charging more for consulting. also need to sort out cambodia visa before end of month",
];

function Cursor() {
  return (
    <span style={{
      display: "inline-block", width: "7px", height: "15px",
      background: "#58a6ff", marginLeft: "2px", borderRadius: "1px",
      animation: "blink 0.9s steps(1) infinite", verticalAlign: "text-bottom"
    }} />
  );
}

function renderMarkdown(text) {
  const lines = text.split("\n");
  const out = [];
  let listBuf = [];
  let olBuf = [];

  const flushUl = (key) => {
    if (!listBuf.length) return;
    out.push(
      <ul key={`ul-${key}`} style={{ margin: "0 0 14px 0", paddingLeft: "18px" }}>
        {listBuf.map((t, j) => (
          <li key={j} style={{ color: "#c9d1d9", lineHeight: "1.65", marginBottom: "5px", fontSize: "13.5px" }}>{t}</li>
        ))}
      </ul>
    );
    listBuf = [];
  };

  const flushOl = (key) => {
    if (!olBuf.length) return;
    out.push(
      <ol key={`ol-${key}`} style={{ margin: "0 0 14px 0", paddingLeft: "18px" }}>
        {olBuf.map((t, j) => (
          <li key={j} style={{ color: "#c9d1d9", lineHeight: "1.65", marginBottom: "5px", fontSize: "13.5px" }}>{t}</li>
        ))}
      </ol>
    );
    olBuf = [];
  };

  lines.forEach((line, i) => {
    if (line.startsWith("# ")) {
      flushUl(i); flushOl(i);
      out.push(<h1 key={i} style={{ color: "#e6edf3", fontSize: "19px", fontWeight: "700", margin: "0 0 22px 0", letterSpacing: "-0.4px", lineHeight: "1.3", fontFamily: "monospace" }}>{line.slice(2)}</h1>);
    } else if (line.startsWith("## ")) {
      flushUl(i); flushOl(i);
      out.push(<h2 key={i} style={{ color: "#58a6ff", fontSize: "11px", fontWeight: "700", margin: "22px 0 9px 0", textTransform: "uppercase", letterSpacing: "1.3px" }}>{line.slice(3)}</h2>);
    } else if (line.startsWith("- ") || line.startsWith("\u2022 ")) {
      flushOl(i);
      listBuf.push(line.replace(/^[-\u2022]\s/, ""));
    } else if (/^\d+\.\s/.test(line)) {
      flushUl(i);
      olBuf.push(line.replace(/^\d+\.\s/, ""));
    } else if (line === "---") {
      flushUl(i); flushOl(i);
      out.push(<hr key={i} style={{ border: "none", borderTop: "1px solid #21262d", margin: "22px 0" }} />);
    } else if (line.trim()) {
      flushUl(i); flushOl(i);
      out.push(<p key={i} style={{ color: "#8b949e", fontSize: "13.5px", lineHeight: "1.75", margin: "0 0 10px 0", fontStyle: "italic" }}>{line}</p>);
    }
  });

  flushUl("end");
  flushOl("end");
  return out;
}

function btnStyle(bg, color) {
  return {
    background: bg, border: "1px solid #30363d", borderRadius: "6px",
    color, padding: "5px 13px", fontSize: "12px", cursor: "pointer",
    fontFamily: "inherit"
  };
}

export default function ThoughtOrganizer() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [phase, setPhase] = useState("idle");
  const outputRef = useRef(null);

  useEffect(() => {
    if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight;
  }, [output]);

  const loadExample = () => {
    setInput(EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]);
  };

  const organise = async () => {
    if (!input.trim() || phase === "streaming" || phase === "loading") return;
    setOutput("");
    setPhase("loading");

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          stream: true,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: input.trim() }],
        }),
      });

      if (!response.ok) throw new Error(`${response.status}`);
      setPhase("streaming");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6).trim();
          if (raw === "[DONE]") continue;
          try {
            const p = JSON.parse(raw);
            if (p.type === "content_block_delta" && p.delta?.text) {
              setOutput(prev => prev + p.delta.text);
            }
          } catch {}
        }
      }
      setPhase("done");
    } catch (err) {
      setOutput(`Error: ${err.message}`);
      setPhase("idle");
    }
  };

  const reset = () => { setInput(""); setOutput(""); setPhase("idle"); };

  const isActive = phase === "streaming" || phase === "loading";
  const showSplit = phase === "streaming" || phase === "done";

  return (
    <div style={{
      height: "100vh", background: "#0d1117",
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      display: "flex", flexDirection: "column", overflow: "hidden"
    }}>
      <div style={{ borderBottom: "1px solid #21262d", padding: "14px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "30px", height: "30px", background: "linear-gradient(135deg, #388bfd 0%, #a371f7 100%)", borderRadius: "7px", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: "15px", fontWeight: "600" }}>∅</div>
          <div>
            <div style={{ color: "#e6edf3", fontWeight: "600", fontSize: "14px", letterSpacing: "-0.3px" }}>Thought Organizer</div>
            <div style={{ color: "#484f58", fontSize: "11px", letterSpacing: "0.3px" }}>chaos → structure → clarity</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          {phase === "done" && <>
            <button onClick={() => navigator.clipboard?.writeText(output)} style={btnStyle("#21262d", "#8b949e")}>copy</button>
            <button onClick={reset} style={btnStyle("#21262d", "#8b949e")}>new</button>
          </>}
          {phase === "idle" && (
            <button onClick={loadExample} style={btnStyle("#21262d", "#484f58")}>load example</button>
          )}
        </div>
      </div>

      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        <div style={{
          width: showSplit ? "260px" : "100%",
          borderRight: showSplit ? "1px solid #21262d" : "none",
          display: "flex", flexDirection: "column", padding: "20px",
          transition: "width 0.3s ease", flexShrink: 0
        }}>
          {!showSplit ? (
            <>
              <label style={{ color: "#484f58", fontSize: "11px", textTransform: "uppercase", letterSpacing: "1.2px", marginBottom: "10px", display: "block" }}>
                brain dump
              </label>
              <textarea
                value={input}
                onChange={e => setInput(e.target.value)}
                disabled={isActive}
                placeholder={"Dump everything here.\n\nRaw thoughts, half-baked ideas, nagging problems, things you haven't named yet. The messier the better."}
                style={{
                  flex: 1, background: "#161b22", border: "1px solid #30363d",
                  borderRadius: "8px", color: "#c9d1d9", fontSize: "14px",
                  lineHeight: "1.75", padding: "14px 16px", resize: "none",
                  outline: "none", fontFamily: "inherit", marginBottom: "12px"
                }}
                onFocus={e => e.target.style.borderColor = "#388bfd"}
                onBlur={e => e.target.style.borderColor = "#30363d"}
              />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#484f58", fontSize: "11px" }}>{input.length} chars</span>
                <button
                  onClick={organise}
                  disabled={!input.trim() || isActive}
                  style={{
                    background: input.trim() && !isActive ? "linear-gradient(135deg, #1f6feb, #388bfd)" : "#161b22",
                    border: input.trim() && !isActive ? "none" : "1px solid #21262d",
                    borderRadius: "8px", color: input.trim() && !isActive ? "#fff" : "#484f58",
                    padding: "9px 22px", fontSize: "13.5px", fontWeight: "600",
                    cursor: input.trim() && !isActive ? "pointer" : "not-allowed",
                    letterSpacing: "-0.2px"
                  }}
                >
                  {phase === "loading" ? "reading\u2026" : "organise \u2192"}
                </button>
              </div>
            </>
          ) : (
            <>
              <div style={{ color: "#484f58", fontSize: "10px", textTransform: "uppercase", letterSpacing: "1.2px", marginBottom: "10px" }}>input</div>
              <div style={{
                color: "#484f58", fontSize: "12px", lineHeight: "1.65",
                overflow: "hidden", flex: 1,
                maskImage: "linear-gradient(to bottom, #8b949e 40%, transparent 95%)",
                WebkitMaskImage: "linear-gradient(to bottom, #8b949e 40%, transparent 95%)"
              }}>
                {input}
              </div>
            </>
          )}
        </div>

        {showSplit && (
          <div ref={outputRef} style={{ flex: 1, padding: "24px 28px", overflowY: "auto" }}>
            {renderMarkdown(output)}
            {phase === "streaming" && <Cursor />}
          </div>
        )}
      </div>

      <style>{`
        @keyframes blink { 0%, 49% { opacity: 1 } 50%, 100% { opacity: 0 } }
        textarea::placeholder { color: #2d333b !important; }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #21262d; border-radius: 3px; }
      `}</style>
    </div>
  );
}
