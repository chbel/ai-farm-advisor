import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, Camera, Mic, Send, Sparkles, Square, Volume2, X } from "lucide-react";
import { useLocation, useSearchParams } from "react-router-dom";
import { get, post } from "../api/client";
import type { AdvisorAnswer, ChatTurn, DiseaseAnalysis, Farm, Page } from "../api/types";
import { Markdown } from "../components/Markdown";
import { Badge, ErrorBox, Spinner } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { speakableText, useDictation, useReadAloud } from "../hooks/useSpeech";
import { useI18n } from "../i18n";

interface Message {
  role: "user" | "assistant";
  text: string;
  answer?: AdvisorAnswer;
}

export function AssistantPage() {
  const { t, lang } = useI18n();
  const [params] = useSearchParams();
  const location = useLocation();
  const disease = (location.state as { disease?: DiseaseAnalysis } | null)?.disease ?? null;
  const farms = useAsync(() => get<Page<Farm>>("/farms?limit=50"), []);
  const [farmId, setFarmId] = useState<string>(params.get("farm") ?? "");
  const [messages, setMessages] = useState<Message[]>([]);
  // A question can arrive prefilled, e.g. from an action of the weekly plan.
  const [question, setQuestion] = useState(params.get("q") ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [attached, setAttached] = useState<DiseaseAnalysis | null>(disease);
  const bottom = useRef<HTMLDivElement>(null);
  // Dictated words are appended to whatever is already typed.
  const addDictation = useCallback((text: string) => {
    setQuestion((q) => (q.trim() ? `${q.trim()} ${text}` : text));
  }, []);
  const dictation = useDictation(lang, addDictation);

  useEffect(() => {
    if (!farmId && farms.data?.items.length) setFarmId(String(farms.data.items[0].id));
  }, [farms.data, farmId]);
  // Block body on purpose: recent browsers return a Promise from scrollIntoView, and
  // React would call any returned value as a cleanup function and crash the page.
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function ask(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (q.length < 2 || busy) return;
    const history: ChatTurn[] = messages.slice(-6).map((m) => ({ role: m.role, content: m.text }));
    setMessages((m) => [...m, { role: "user", text: q }]);
    setQuestion("");
    setBusy(true);
    setError(null);
    try {
      const answer = await post<AdvisorAnswer>("/advisor/ask", {
        question: q,
        language: lang,
        farm_id: farmId ? Number(farmId) : null,
        crop: attached?.crop === "tomato" || attached?.crop === "olive" ? attached.crop : null,
        disease_analysis: attached,
        history,
      });
      setMessages((m) => [...m, { role: "assistant", text: answer.answer, answer }]);
      setAttached(null);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page chat-page">
      <div className="page-header">
        <h1>{t("navAssistant")}</h1>
        <label className="inline-label">
          {t("farmContext")}{" "}
          <select value={farmId} onChange={(e) => setFarmId(e.target.value)}>
            <option value="">{t("noFarmContext")}</option>
            {farms.data?.items.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
      </div>

      <div className="chat">
        {messages.length === 0 && (
          <div className="chat-empty">
            <span className="chat-empty-icon"><Bot size={34} aria-hidden /></span>
            <p className="chat-intro">{t("assistantIntro")}</p>
            <p className="suggestions-title"><Sparkles size={16} aria-hidden /> {t("suggestionsTitle")}</p>
            <div className="suggestions">
              {(["suggestion1", "suggestion2", "suggestion3", "suggestion4"] as const).map((key) => (
                <button key={key} type="button" className="chip" onClick={() => setQuestion(t(key))}>{t(key)}</button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (m.role === "user"
          ? <div key={i} className="bubble bubble-user">{m.text}</div>
          : <AnswerBubble key={i} answer={m.answer!} />))}
        {busy && <div className="bubble bubble-assistant"><Spinner label={t("thinking")} /></div>}
        {error ? <ErrorBox error={error} /> : null}
        <div ref={bottom} />
      </div>

      {attached && (
        <div className="attachment">
          <Camera size={16} aria-hidden /> {attached.top_prediction.name_fr} ({Math.round(attached.top_prediction.probability * 100)} %)
          <button className="link" onClick={() => setAttached(null)} aria-label="✕"><X size={16} /></button>
        </div>
      )}
      <form className="chat-input" onSubmit={ask}>
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t("questionPlaceholder")}
          rows={2}
          maxLength={2000}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        {dictation.supported && (
          <button
            type="button"
            className={`btn voice-btn ${dictation.listening ? "listening" : ""}`}
            onClick={dictation.listening ? dictation.stop : dictation.start}
            aria-pressed={dictation.listening}
            title={dictation.listening ? t("voiceStop") : t("voiceStart")}
          >
            <Mic size={18} aria-hidden /> <span className="sr-only-mobile">{dictation.listening ? t("voiceListening") : t("voiceStart")}</span>
          </button>
        )}
        <button className="btn btn-primary" disabled={busy || question.trim().length < 2}>
          <Send size={18} aria-hidden className="flip-rtl" /> <span className="sr-only-mobile">{t("send")}</span>
        </button>
      </form>
    </div>
  );
}

function AnswerBubble({ answer }: { answer: AdvisorAnswer }) {
  const { t, lang } = useI18n();
  const voice = useReadAloud(lang);
  const [open, setOpen] = useState<string | null>(null);
  const tone = { low: "warn", medium: "info", high: "good" } as const;
  const confidenceLabel = { low: t("confidenceLow"), medium: t("confidenceMedium"), high: t("confidenceHigh") };

  return (
    <div className="bubble bubble-assistant">
      {!answer.llm && <p className="muted small">{t("aiUnavailable")}</p>}
      <Markdown text={answer.answer} onCite={(tag) => setOpen(open === tag ? null : tag)} />
      <div className="answer-meta">
        {voice.supported && (
          <button className="btn btn-small btn-ghost" onClick={() => (voice.speaking ? voice.stop() : voice.speak(speakableText(answer.answer)))}>
            {voice.speaking ? <><Square size={14} aria-hidden /> {t("stopReading")}</> : <><Volume2 size={16} aria-hidden /> {t("readAloud")}</>}
          </button>
        )}
        <Badge tone={tone[answer.confidence]}>{t("confidence")}: {confidenceLabel[answer.confidence]}</Badge>
        {answer.data_used.map((d) => <Badge key={d}>{d}</Badge>)}
      </div>
      {answer.citations.length > 0 && (
        <div className="citations">
          <strong>{t("sources")}</strong>
          {answer.citations.map((c) => (
            <details key={c.id} open={open === c.id} onToggle={(e) => e.currentTarget.open && setOpen(c.id)}>
              <summary>
                <span className="cite">{c.id}</span> {c.title} — {c.organization}, {c.year} · {c.location}
              </summary>
              <blockquote>{c.excerpt}</blockquote>
              <p className="muted small">
                {c.license} · <a href={c.url} target="_blank" rel="noreferrer">{c.url}</a>
              </p>
            </details>
          ))}
        </div>
      )}
      {answer.limitations.length > 0 && (
        <details className="limitations">
          <summary className="muted">{t("limitations")} ({answer.limitations.length})</summary>
          <ul className="small">{answer.limitations.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </details>
      )}
      <p className="muted tiny">
        {answer.llm && `${t("answeredBy")} ${answer.llm.model}. `}
        {answer.disclaimer}
      </p>
    </div>
  );
}
