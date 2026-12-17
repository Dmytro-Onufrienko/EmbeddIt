"use client";

/**
 * The AI tutor drawer on lesson and task pages: toggled by its button or Alt+Shift+A, closed by Escape. Answers stream
 * in; the conversation lives only while the page is open. A failing chat shows a short message and touches nothing else.
 */
import { Fragment, useEffect, useRef, useState } from "react";
import { askChat, ChatError } from "../../lib/api/client";
import { useLocale, useMessages } from "../../lib/i18n/client";
import styles from "./chat.module.css";
import { chatContext, clearChatContext } from "./context";

type Message = { role: "user" | "assistant"; content: string };

export const ChatDrawer = ({ page }: { page: { kind: "lesson" | "task"; slug: string } }) => {
  const t = useMessages().chat;
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);

  const send = async (question: string) => {
    if (busy || !question.trim()) return;
    const history = messages.filter((m) => m.content);
    setMessages([...history, { role: "user", content: question }, { role: "assistant", content: "" }]);
    setDraft("");
    setNotice(null);
    setBusy(true);
    try {
      const reader = (await askChat({ locale, page, ...chatContext(), history, question })).getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        setMessages((all) => [...all.slice(0, -1), { role: "assistant", content: all.at(-1)!.content + value }]);
      }
    } catch (error) {
      setMessages((all) => (all.at(-1)?.content ? all : all.slice(0, -1)));
      const status = error instanceof ChatError ? error.status : 0;
      setNotice(status === 401 ? t.signIn : status === 429 ? t.limit : t.unavailable);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === "KeyA") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearChatContext();
    };
  }, []);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [messages, notice]);

  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };

  return (
    <>
      <button ref={toggle} type="button" className={styles.toggle} aria-expanded={open} aria-controls="chat" title={`${t.open} (Alt+Shift+A)`} onClick={() => setOpen(!open)}>
        {t.button}
      </button>
      {open && (
        <aside id="chat" role="dialog" aria-label={t.title} className={styles.drawer} onKeyDown={(e) => e.key === "Escape" && close()}>
          <header className={styles.header}>
            <h2>{t.title}</h2>
            <button type="button" onClick={close}>
              {t.close}
            </button>
          </header>
          <div ref={log} aria-live="polite" className={styles.log}>
            {messages.length === 0 && !notice && <p className="muted">{t.empty}</p>}
            {messages.map((m, i) =>
              m.role === "user" ? (
                <p key={i} className={styles.question}>
                  {m.content}
                </p>
              ) : (
                <Answer key={i} text={m.content || (busy ? t.thinking : "")} />
              ),
            )}
            {notice && (
              <p className={styles.notice} data-testid="chat-notice">
                {notice}
              </p>
            )}
          </div>
          <form
            className={styles.form}
            onSubmit={(e) => {
              e.preventDefault();
              void send(draft);
            }}
          >
            <textarea
              ref={input}
              value={draft}
              rows={3}
              aria-label={t.placeholder}
              placeholder={t.placeholder}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(draft);
                }
              }}
            />
            <div className={styles.row}>
              <span className="muted">{t.note}</span>
              <button type="submit" className="primary" disabled={busy}>
                {t.send}
              </button>
            </div>
          </form>
        </aside>
      )}
    </>
  );
};

/** Plain text with ``` code blocks; no Markdown renderer for model output (nothing it writes becomes HTML). */
const Answer = ({ text }: { text: string }) => {
  return (
    <div className={styles.answer} data-testid="chat-answer">
      {text.split(/```[\w+-]*\n?/).map((part, i) =>
        i % 2 ? <pre key={i}>{part.replace(/\n$/, "")}</pre> : <Fragment key={i}>{part.trim() && <p>{part.trim()}</p>}</Fragment>,
      )}
    </div>
  );
};
