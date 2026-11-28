import { Loader2, Mic, MicOff, Send, Sparkles, Volume2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { AiLabBudgetSummary, ClipRecord, ComputeTier } from "../../../shared/types";
import { useAiLabChatMutation, useVoiceProducerMutation } from "../../api/mediaLab";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  meta?: string;
}

export function ChatVoiceSubView({
  clips,
  selectedClipId,
  budget,
}: {
  clips: ClipRecord[];
  selectedClipId: string;
  budget?: AiLabBudgetSummary;
}) {
  const activeClip = clips.find((c) => c.id === selectedClipId) || clips[0];
  const [tier, setTier] = useState<ComputeTier>("cloud-budget");
  const [useSearch, setUseSearch] = useState(true);
  const [chatInput, setChatInput] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: "init",
      role: "assistant",
      text: "Multimodal Studio Producer online. Routed through Phase 2 Hybrid AI Router + SelfMem Playbook winners.",
      meta: "SelfMem Grounded",
    },
  ]);

  const [voiceProfile, setVoiceProfile] = useState("Zephyr");
  const [voicePrompt, setVoicePrompt] = useState("How should I tighten the 0-3s hook on my active clip?");
  const [listening, setListening] = useState(false);
  const [voiceTurns, setVoiceTurns] = useState<Array<{ id: string; speaker: string; text: string }>>([]);

  const chatMut = useAiLabChatMutation();
  const voiceMut = useVoiceProducerMutation();

  async function handleChat(e: FormEvent) {
    e.preventDefault();
    const msg = chatInput.trim();
    if (!msg || chatMut.isPending) return;
    setChatInput("");
    setTurns((p) => [...p, { id: `u_${Date.now()}`, role: "user", text: msg }]);
    const res = await chatMut.mutateAsync({
      message: msg,
      useSearch,
      niche: String(activeClip?.niche || "tech-ai"),
      clipId: activeClip?.id,
      preferredTier: tier,
    });
    setTurns((p) => [
      ...p,
      {
        id: `a_${Date.now()}`,
        role: "assistant",
        text: res.reply,
        meta: `${res.provider} · ${res.model} · $${res.estCostUsd.toFixed(4)} · ${res.rulesApplied.length} SelfMem rules`,
      },
    ]);
  }

  async function handleVoiceAsk(spoken?: string) {
    const prompt = (spoken ?? voicePrompt).trim();
    if (!prompt) return;
    setVoiceTurns((p) => [...p, { id: `vu_${Date.now()}`, speaker: "You", text: prompt }]);
    const res = await voiceMut.mutateAsync({
      prompt,
      voiceProfile,
      clipId: activeClip?.id,
    });
    setVoiceTurns((p) => [
      ...p,
      {
        id: `va_${Date.now()}`,
        speaker: `Producer (${res.voiceProfile})`,
        text: `${res.reply} | Hook cue: "${res.hookCue}"`,
      },
    ]);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utter = new SpeechSynthesisUtterance(res.reply);
      window.speechSynthesis.speak(utter);
    }
  }

  function handleBrowserMic() {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      void handleVoiceAsk();
      return;
    }
    const rec = new Rec();
    rec.lang = "en-US";
    setListening(true);
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || "";
      if (text) {
        setVoicePrompt(text);
        void handleVoiceAsk(text);
      }
    };
    rec.onend = () => setListening(false);
    rec.start();
  }

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
      <section className="xl:col-span-7 space-y-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4">
        <StudioSectionHeader
          zone="action"
          title="Tool 1 · Multimodal Chat + Search Grounding"
          detail={`Est. $${budget?.pricing.chatUsd.toFixed(3) ?? "0.002"}/turn cloud · $0 LM Studio`}
          rightSlot={
            <div className="flex items-center gap-2">
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as ComputeTier)}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[11px] font-mono"
              >
                <option value="windows-pc-local">LM Studio ($0)</option>
                <option value="cloud-budget">Flash-Lite ($0.002)</option>
                <option value="cloud-standard">Gemini Standard ($0.012)</option>
                <option value="manual-free">Deterministic ($0)</option>
              </select>
              <label className="inline-flex items-center gap-1 text-[11px] font-mono">
                <input
                  type="checkbox"
                  checked={useSearch}
                  onChange={(e) => setUseSearch(e.target.checked)}
                  className="accent-[#E1392B]"
                />
                <span>Search</span>
              </label>
            </div>
          }
        />

        <div className="h-80 overflow-y-auto space-y-2.5 p-2 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B]">
          {turns.map((t) => (
            <div
              key={t.id}
              className={`p-3 rounded-xs text-xs ${
                t.role === "user"
                  ? "bg-[#E1392B]/15 border border-[#E1392B]/30 ml-8"
                  : "bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] mr-8"
              }`}
            >
              <div className="whitespace-pre-wrap">{t.text}</div>
              {t.meta && (
                <div className="mt-1 font-mono text-[10px] text-slate-500">{t.meta}</div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={(e) => void handleChat(e)} className="flex gap-2">
          <input
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Ask for hook rewrites, retention fixes, or affiliate CTAs..."
            className="flex-1 h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
          />
          <button
            type="submit"
            disabled={chatMut.isPending}
            className="h-9 px-3.5 rounded-xs bg-[#E1392B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            {chatMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Send</span>
          </button>
        </form>
      </section>

      <section className="xl:col-span-5 space-y-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4">
        <StudioSectionHeader
          zone="action"
          title="Tool 2 · Live Voice Producer"
          detail={budget?.hasGeminiKey ? "Gemini Live Hook + Web Speech $0" : "$0 Browser Web Speech Fallback"}
          rightSlot={
            <select
              value={voiceProfile}
              onChange={(e) => setVoiceProfile(e.target.value)}
              className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[11px] font-mono"
            >
              {["Zephyr", "Kore", "Puck", "Charon", "Fenrir"].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          }
        />

        <div className="space-y-2">
          <textarea
            rows={3}
            value={voicePrompt}
            onChange={(e) => setVoicePrompt(e.target.value)}
            className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleBrowserMic}
              className={`h-8 px-3 rounded-xs text-xs font-semibold inline-flex items-center gap-1.5 ${
                listening ? "bg-[#E1392B] text-white" : "border border-[#CDD5E0] dark:border-[#252C3B]"
              }`}
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#E1392B]" />}
              <span>{listening ? "Listening..." : "Mic ($0 Web Speech)"}</span>
            </button>
            <button
              type="button"
              disabled={voiceMut.isPending}
              onClick={() => void handleVoiceAsk()}
              className="h-8 px-3 rounded-xs bg-[#10B981] text-[#0B0E14] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {voiceMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>Coach &amp; Speak Cue</span>
            </button>
          </div>
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto pt-2 border-t border-[#CDD5E0] dark:border-[#252C3B]">
          {voiceTurns.map((v) => (
            <div key={v.id} className="p-2.5 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] text-xs">
              <div className="font-mono text-[10px] text-[#E1392B] font-semibold">{v.speaker}</div>
              <div className="mt-0.5">{v.text}</div>
            </div>
          ))}
          {voiceTurns.length === 0 && (
            <div className="text-xs text-slate-500 flex items-center gap-1.5 py-4 justify-center">
              <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Tap Coach &amp; Speak Cue for instant director feedback.</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
