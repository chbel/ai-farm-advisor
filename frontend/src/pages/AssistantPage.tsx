import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Bot, Camera, Check, MessageSquarePlus, Mic, PanelLeftClose, PanelLeftOpen, Pencil, Search, Send, Sparkles,
  Square, Trash2, Volume2, X,
} from "lucide-react";
import { useLocation, useSearchParams } from "react-router-dom";
import { del, get, patch, post } from "../api/client";
import type {
  AdvisorAnswer, ChatTurn, ConversationDetail, ConversationSummary, DiseaseAnalysis, Farm, Page,
} from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { Markdown } from "../components/Markdown";
import { Badge, ErrorBox, Spinner } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { speakableText, useDictation, useReadAloud } from "../hooks/useSpeech";
import { useI18n } from "../i18n";

interface Message {
  role: "user" | "assistant";
  text: string;
  answer?: AdvisorAnswer;
  /** Just received (not reopened from history): may be read aloud automatically. */
  fresh?: boolean;
}

const isPhone = () => typeof window !== "undefined" && window.matchMedia("(max-width: 959px)").matches;

export function AssistantPage() {
  const { t, lang } = useI18n();
  const { user, updatePreferences } = useAuth();
  const prefs = user!.preferences;
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const disease = (location.state as { disease?: DiseaseAnalysis } | null)?.disease ?? null;
  const farms = useAsync(() => get<Page<Farm>>("/farms?limit=50"), []);
  const chats = useAsync(() => get<ConversationSummary[]>("/advisor/conversations?limit=100"), []);
  const conversationId = Number(params.get("c")) || null;

  const [farmId, setFarmId] = useState<string>(params.get("farm") ?? (prefs.default_farm_id ? String(prefs.default_farm_id) : ""));
  const [messages, setMessages] = useState<Message[]>([]);
  // A question can arrive prefilled, e.g. from an action of the weekly plan.
  const [question, setQuestion] = useState(params.get("q") ?? "");
  const [busy, setBusy] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [attached, setAttached] = useState<DiseaseAnalysis | null>(disease);
  // Panel: follows the saved setting on computers, closed by default on phones.
  const [panelOpen, setPanelOpen] = useState(() => !isPhone() && prefs.show_history_panel);
  const shown = useRef<number | null>(null); // conversation currently displayed
  const bottom = useRef<HTMLDivElement>(null);
  // Dictated words are appended to whatever is already typed.
  const addDictation = useCallback((text: string) => {
    setQuestion((q) => (q.trim() ? `${q.trim()} ${text}` : text));
  }, []);
  const dictation = useDictation(lang, addDictation);

  useEffect(() => {
    if (!farmId && farms.data?.items.length) setFarmId(String(farms.data.items[0].id));
  }, [farms.data, farmId]);

  // Open the conversation named in the URL (?c=ID), unless it is already on screen.
  useEffect(() => {
    if (conversationId === shown.current) return;
    shown.current = conversationId;
    setError(null);
    if (conversationId === null) {
      setMessages([]);
      return;
    }
    setLoadingChat(true);
    get<ConversationDetail>(`/advisor/conversations/${conversationId}`)
      .then((c) => {
        if (shown.current !== c.id) return;
        setMessages(c.messages.map((m) => (m.role === "user" || !m.answer
          ? { role: m.role, text: m.content }
          : { role: "assistant", text: m.content, answer: m.answer })));
        if (c.farm_id) setFarmId(String(c.farm_id));
      })
      .catch((err) => {
        setMessages([]);
        setError(err);
      })
      .finally(() => setLoadingChat(false));
    if (isPhone()) setPanelOpen(false);
  }, [conversationId]);

  // Block body on purpose: recent browsers return a Promise from scrollIntoView, and
  // React would call any returned value as a cleanup function and crash the page.
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  function openChat(id: number | null) {
    if (id === null) {
      shown.current = null;
      setMessages([]);
      setError(null);
    }
    setParams(id === null ? {} : { c: String(id) });
    setQuestion("");
    setAttached(null);
  }

  function togglePanel() {
    const next = !panelOpen;
    setPanelOpen(next);
    // On computers the choice is remembered on the account.
    if (!isPhone()) updatePreferences({ show_history_panel: next }).catch(() => undefined);
  }

  async function ask(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (q.length < 2 || busy) return;
    const save = prefs.save_chat_history;
    // Saved conversations: the server already has the earlier turns.
    const history: ChatTurn[] = save && conversationId
      ? [] : messages.slice(-6).map((m) => ({ role: m.role, content: m.text }));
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
        conversation_id: save ? conversationId : null,
        save_history: save,
      });
      setMessages((m) => [...m, { role: "assistant", text: answer.answer, answer, fresh: true }]);
      setAttached(null);
      if (answer.conversation_id) {
        if (answer.conversation_id !== conversationId) {
          shown.current = answer.conversation_id; // already on screen: no reload
          setParams({ c: String(answer.conversation_id) }, { replace: true });
        }
        chats.reload();
      }
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`assistant ${panelOpen ? "panel-open" : ""}`}>
      {panelOpen && (
        <>
          <div className="history-backdrop" onClick={() => setPanelOpen(false)} aria-hidden />
          <HistoryPanel
            chats={chats.data ?? []}
            loading={chats.loading}
            activeId={conversationId}
            saving={prefs.save_chat_history}
            onOpen={openChat}
            onClose={togglePanel}
            onChanged={(deletedId) => {
              chats.reload();
              if (deletedId !== undefined && deletedId === conversationId) openChat(null);
            }}
          />
        </>
      )}

      <div className="page chat-page">
        <div className="chat-toolbar">
          <button type="button" className="btn btn-ghost btn-icon" onClick={togglePanel}
            title={panelOpen ? t("hideHistory") : t("showHistory")} aria-label={panelOpen ? t("hideHistory") : t("showHistory")}
            aria-expanded={panelOpen}>
            {panelOpen ? <PanelLeftClose size={20} className="flip-rtl" /> : <PanelLeftOpen size={20} className="flip-rtl" />}
          </button>
          <h1>{t("navAssistant")}</h1>
          <button type="button" className="btn btn-small" onClick={() => openChat(null)}>
            <MessageSquarePlus size={16} aria-hidden /> <span className="sr-only-mobile">{t("newChat")}</span>
          </button>
          <label className="inline-label">
            <span className="sr-only-mobile">{t("farmContext")}</span>
            <select value={farmId} onChange={(e) => setFarmId(e.target.value)} aria-label={t("farmContext")}>
              <option value="">{t("noFarmContext")}</option>
              {farms.data?.items.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </label>
        </div>

        <div className="chat">
          {loadingChat && <Spinner />}
          {!loadingChat && messages.length === 0 && (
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
          {messages.map((m, i) => (m.role === "user" || !m.answer
            ? <div key={i} className={`bubble ${m.role === "user" ? "bubble-user" : "bubble-assistant"}`}>{m.text}</div>
            : <AnswerBubble key={i} answer={m.answer} autoSpeak={Boolean(m.fresh) && prefs.auto_read_aloud} />))}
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
    </div>
  );
}

type Group = "today" | "yesterday" | "last7Days" | "older";

function groupOf(iso: string): Group {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(new Date()) - day(new Date(iso))) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : days < 7 ? "last7Days" : "older";
}

/** Saved conversations, grouped by date, with search, rename and delete. */
function HistoryPanel({ chats, loading, activeId, saving, onOpen, onClose, onChanged }: {
  chats: ConversationSummary[];
  loading: boolean;
  activeId: number | null;
  saving: boolean;
  onOpen: (id: number | null) => void;
  onClose: () => void;
  onChanged: (deletedId?: number) => void;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [title, setTitle] = useState("");

  const groups = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const out: Record<Group, ConversationSummary[]> = { today: [], yesterday: [], last7Days: [], older: [] };
    for (const c of chats) {
      if (!needle || c.title.toLowerCase().includes(needle)) out[groupOf(c.updated_at)].push(c);
    }
    return out;
  }, [chats, filter]);
  const visible = Object.values(groups).some((g) => g.length > 0);

  async function rename(id: number) {
    const value = title.trim();
    setEditing(null);
    if (!value) return;
    await patch(`/advisor/conversations/${id}`, { title: value }).catch(() => undefined);
    onChanged();
  }

  async function remove(id: number) {
    if (!window.confirm(t("confirmDeleteChat"))) return;
    await del(`/advisor/conversations/${id}`).catch(() => undefined);
    onChanged(id);
  }

  return (
    <aside className="history" aria-label={t("chatHistory")}>
      <div className="history-head">
        <strong>{t("chatHistory")}</strong>
        <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label={t("hideHistory")} title={t("hideHistory")}>
          <PanelLeftClose size={18} className="flip-rtl" />
        </button>
      </div>
      <button type="button" className="btn btn-primary btn-block" onClick={() => onOpen(null)}>
        <MessageSquarePlus size={18} aria-hidden /> {t("newChat")}
      </button>
      <label className="history-search">
        <Search size={16} aria-hidden />
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("searchChats")} aria-label={t("searchChats")} />
      </label>
      {!saving && <p className="history-note">{t("historyOff")}</p>}
      <div className="history-list">
        {loading && chats.length === 0 && <Spinner />}
        {!loading && chats.length === 0 && <p className="muted small">{t("noChats")}</p>}
        {chats.length > 0 && !visible && <p className="muted small">{t("noChatsFound")}</p>}
        {(Object.keys(groups) as Group[]).filter((g) => groups[g].length > 0).map((g) => (
          <section key={g}>
            <h3>{t(g)}</h3>
            <ul>
              {groups[g].map((c) => (
                <li key={c.id} className={c.id === activeId ? "active" : ""}>
                  {editing === c.id ? (
                    <form className="history-rename" onSubmit={(e) => { e.preventDefault(); rename(c.id); }}>
                      <input autoFocus value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)}
                        onKeyDown={(e) => e.key === "Escape" && setEditing(null)} aria-label={t("rename")} />
                      <button type="submit" className="icon-action" aria-label={t("save")}><Check size={16} /></button>
                    </form>
                  ) : (
                    <>
                      <button type="button" className="history-item" onClick={() => onOpen(c.id)} title={c.title}>
                        {c.title}
                      </button>
                      <span className="history-actions">
                        <button type="button" className="icon-action" aria-label={t("rename")} title={t("rename")}
                          onClick={() => { setEditing(c.id); setTitle(c.title); }}><Pencil size={15} /></button>
                        <button type="button" className="icon-action danger" aria-label={t("delete")} title={t("delete")}
                          onClick={() => remove(c.id)}><Trash2 size={15} /></button>
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}

function AnswerBubble({ answer, autoSpeak = false }: { answer: AdvisorAnswer; autoSpeak?: boolean }) {
  const { t, lang } = useI18n();
  const voice = useReadAloud(lang);
  const spoken = useRef(false);
  useEffect(() => {
    if (autoSpeak && voice.supported && !spoken.current) {
      spoken.current = true;
      voice.speak(speakableText(answer.answer));
    }
  }, [autoSpeak, voice, answer.answer]);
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
