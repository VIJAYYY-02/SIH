import { trpc } from "@/lib/trpc";
import { ArrowRight, CircleAlert, HeartPulse, Loader2, Send, Sparkles, X } from "lucide-react";
import { FormEvent, useState } from "react";
import { getWorkspaceAssistantSourceCopy } from "@shared/aiStatus";

type CaseContext = {
  id: string;
  animal: string;
  species: string;
  urgency: "HIGH" | "MEDIUM" | "LOW";
  status: string;
  location: string;
  symptoms: string;
  assignedVet?: string;
  createdAt: string;
  conditionCategory?: string;
  assessmentSummary?: string;
  treatment?: string;
  vaccine?: string;
  followUp?: string;
};

type ChatMessage = { role: "user" | "assistant"; content: string; source?: "gemini" | "demo-fallback"; fallbackReason?: string };

const quickQuestions = [
  "What is the status of my case?",
  "When is the next vaccination?",
  "Which cases need urgent attention?",
  "Summarize this animal’s health history.",
];

export function CaseAssistantPanel({ open, onClose, cases, activeCaseId }: { open: boolean; onClose: () => void; cases: CaseContext[]; activeCaseId: string }) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: "assistant", content: "Ask about a case, vaccination, follow-up, urgency, treatment record, or case history. I’ll use the current JeevRakshak workspace." }]);
  const chat = trpc.assistant.chat.useMutation();

  if (!open) return null;

  const sendQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || chat.isPending) return;
    setMessages((current) => [...current, { role: "user", content: trimmed }]);
    setInput("");
    try {
      const response = await chat.mutateAsync({ question: trimmed, activeCaseId, cases });
      setMessages((current) => [...current, { role: "assistant", content: response.answer, source: response.source, fallbackReason: response.fallbackReason }]);
    } catch {
      setMessages((current) => [...current, { role: "assistant", content: "I’m unable to reach the workspace assistant right now. Please use the current case details or try again in a moment.", source: "demo-fallback", fallbackReason: "request-failed" }]);
    }
  };

  const submit = (event: FormEvent) => { event.preventDefault(); void sendQuestion(input); };

  return <aside aria-label="JeevRakshak AI assistant" className="fixed inset-y-0 right-0 z-[60] flex w-full max-w-md flex-col border-l border-[#d8e1d6] bg-[#faf7ef] shadow-[-16px_0_45px_rgba(14,43,34,.16)]"><div className="flex items-center justify-between border-b border-[#d8e1d6] p-5"><div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-[#dcebd9] text-[#0d4436]"><HeartPulse className="h-5 w-5" /></div><div><div className="font-editorial text-lg font-bold text-[#0d4436]">JeevRakshak AI</div><div className="font-mono text-[9px] tracking-[.12em] text-[#728073]">CASE WORKSPACE ASSISTANT</div></div></div><button aria-label="Close JeevRakshak AI" onClick={onClose} className="rounded-lg p-2 hover:bg-[#e7eee5]"><X className="h-5 w-5" /></button></div><div className="flex-1 overflow-y-auto p-5"><div className="space-y-3">{messages.map((message, index) => <div key={`${message.role}-${index}`} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}><div className={`max-w-[88%] rounded-2xl p-3 text-sm leading-6 ${message.role === "user" ? "bg-[#0d4436] text-white" : "bg-[#e7eee5] text-[#294d40]"}`}><div className="whitespace-pre-wrap">{message.content}</div>{message.role === "assistant" && message.source && <p className="mt-2 border-t border-[#cbd9c9] pt-2 text-[10px] font-bold text-[#6b7c70]">{getWorkspaceAssistantSourceCopy(message.source)}</p>}</div></div>)}{chat.isPending && <div className="flex justify-start"><div className="flex items-center gap-2 rounded-2xl bg-[#e7eee5] p-3 text-xs font-bold text-[#456052]"><Loader2 className="h-4 w-4 animate-spin" />Checking the current workspace…</div></div>}</div><div className="mt-5"><p className="text-[10px] font-bold tracking-[.14em] text-[#7a897e]">ASK ABOUT CURRENT DEMO DATA</p><div className="mt-3 grid gap-2">{quickQuestions.map((label) => <button key={label} onClick={() => void sendQuestion(label)} disabled={chat.isPending} className="flex items-center justify-between rounded-xl border border-[#d5ded3] bg-white px-4 py-3 text-left text-xs font-bold text-[#294d40] transition hover:border-[#8bab9b] hover:bg-[#f5f9f3] disabled:cursor-not-allowed disabled:opacity-60"><span>{label}</span><ArrowRight className="h-4 w-4" /></button>)}</div></div></div><form onSubmit={submit} className="border-t border-[#d8e1d6] p-5"><label htmlFor="jeevrakshak-ai-question" className="sr-only">Ask JeevRakshak AI about the current workspace</label><div className="flex gap-2"><textarea id="jeevrakshak-ai-question" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void sendQuestion(input); } }} placeholder="Ask about this animal or case…" rows={2} className="min-h-[48px] flex-1 resize-none rounded-xl border border-[#cfd9cf] bg-white px-3 py-2 text-sm text-[#294d40] outline-none placeholder:text-[#809084] focus:ring-2 focus:ring-[#8bae95]" /><button type="submit" aria-label="Send question" disabled={!input.trim() || chat.isPending} className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#0d4436] text-white transition hover:bg-[#174f40] disabled:cursor-not-allowed disabled:opacity-60">{chat.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</button></div><div className="mt-3 flex items-start gap-2 rounded-xl border border-[#e5cf9e] bg-[#fff6dd] p-3 text-[11px] leading-4 text-[#72571c]"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />AI-generated information. Consult a veterinarian for professional advice.</div></form></aside>;
}
