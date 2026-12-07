import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  NativeSelectBase,
  Textarea,
} from '@mesob/ui/components';
import {
  IconArrowUp,
  IconArrowUpRight,
  IconBook2,
  IconFileInvoice,
  IconMessageCircle,
  IconPlugConnected,
  IconPlus,
  IconRefresh,
  IconShieldLock,
  IconWallet,
  IconX,
} from '@tabler/icons-react';
import { useEffect, useId, useRef, useState } from 'react';
import { A } from '../../components/common';
import {
  type AssistantTurn,
  type GuideLocale,
  useKnowledgeAssistant,
} from './use-knowledge-assistant';
import './assistant.css';

const suggestions = [
  {
    icon: IconFileInvoice,
    label: { en: 'Create an invoice', am: 'ደረሰኝ መፍጠር' },
    query: { en: 'invoice', am: 'ደረሰኝ' },
  },
  {
    icon: IconWallet,
    label: { en: 'Record a payment', am: 'ክፍያ መመዝገብ' },
    query: { en: 'payment', am: 'ክፍያ' },
  },
  {
    icon: IconPlugConnected,
    label: { en: 'Connect to MoR', am: 'ከገቢዎች ሚኒስቴር ጋር መገናኘት' },
    query: { en: 'MoR', am: 'MoR' },
  },
  {
    icon: IconShieldLock,
    label: { en: 'Account & access', am: 'መለያ እና መዳረሻ' },
    query: { en: 'account', am: 'መለያ' },
  },
];

function TurnReply({
  turn,
  pending,
  onRetry,
  onStop,
  onNavigate,
}: {
  turn: AssistantTurn;
  pending: boolean;
  onRetry: () => void;
  onStop: () => void;
  onNavigate: () => void;
}) {
  if (turn.state === 'searching') {
    return (
      <div className="ask-hex-searching" role="status">
        <span className="ask-hex-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>Finding an answer in our published guides...</span>
        <Button variant="ghost" size="sm" onClick={onStop}>
          Stop
        </Button>
      </div>
    );
  }

  if (
    turn.state !== 'complete' ||
    !turn.result ||
    turn.result.status === 'empty'
  ) {
    const failed = turn.state === 'error';
    const cancelled = turn.state === 'cancelled';
    return (
      <div className="ask-hex-fallback">
        <p className="ask-hex-reply-heading">
          {failed
            ? 'Ask Hex is temporarily unavailable.'
            : cancelled
              ? 'Request cancelled.'
              : 'No matching published guides yet.'}
        </p>
        <p>
          {failed || cancelled
            ? 'Your question is still here. Try again, or let our support team help.'
            : 'Try a shorter phrase, choose another guide language, or send your question to the team.'}
        </p>
        {(failed || cancelled) && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            disabled={pending}
          >
            <IconRefresh size={15} stroke={1.25} />
            Try again
          </Button>
        )}
      </div>
    );
  }

  const result = turn.result;
  const fallbackMessage =
    result.status === 'guides'
      ? {
          not_configured:
            'AI answers are not enabled yet. These published guides may help.',
          unavailable:
            'AI answers are temporarily unavailable. These published guides may help.',
          limited:
            'AI answers are busy right now. These published guides may help.',
          no_answer:
            'I could not find a supported answer. These related guides may help.',
        }[result.reason]
      : null;
  const resultsUrl = `/knowledge?${new URLSearchParams({ q: turn.query, locale: turn.locale })}`;
  return (
    <>
      {result.status === 'answered' ? (
        <>
          <p className="ask-hex-answer" lang={turn.locale}>
            {result.answer}
          </p>
          <p className="ask-hex-answer-note">
            AI answer. Check the sources below.
          </p>
        </>
      ) : (
        <p className="ask-hex-reply-heading">{fallbackMessage}</p>
      )}
      <div className="ask-hex-sources" lang={turn.locale}>
        {result.sources.map((guide) => (
          <A
            key={guide.id}
            className="ask-hex-source"
            to={`/articles/${encodeURIComponent(guide.slug)}?locale=${turn.locale}`}
            onClick={onNavigate}
          >
            <span className="ask-hex-source-icon">
              <IconBook2 size={17} stroke={1.25} />
            </span>
            <span className="ask-hex-source-copy">
              <strong>{guide.title}</strong>
              <span>{guide.summary}</span>
            </span>
            <IconArrowUpRight size={16} stroke={1.25} />
          </A>
        ))}
      </div>
      <div className="ask-hex-result-actions">
        <a
          className="ask-hex-all-results"
          href={resultsUrl}
          onClick={onNavigate}
        >
          Browse knowledge base <IconArrowUpRight size={14} stroke={1.25} />
        </a>
        {result.status === 'guides' && result.reason !== 'not_configured' && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onRetry}
            disabled={pending}
          >
            <IconRefresh size={14} stroke={1.25} /> Try again
          </Button>
        )}
      </div>
    </>
  );
}

export function AskHex() {
  const [open, setOpen] = useState(false);
  const {
    locale,
    setLocale,
    question,
    setQuestion,
    turns,
    pending,
    ask,
    reset,
    stop,
  } = useKnowledgeAssistant();
  const languageId = useId();
  const composer = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const latestTurn = turns.at(-1);
  const latestQuestion = latestTurn?.question;
  const supportUrl = latestQuestion
    ? `/tickets/new?${new URLSearchParams({ subject: latestQuestion })}`
    : '/tickets/new';

  useEffect(() => {
    if (open && latestTurn && transcript.current) {
      transcript.current.scrollTop = transcript.current.scrollHeight;
    }
  }, [open, latestTurn]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button className="floating-chat ask-hex-launcher" />}
      >
        <IconMessageCircle size={20} stroke={1.25} />
        Ask Hex
        <span className="ask-hex-launcher-label">Find your next step</span>
      </DialogTrigger>
      <DialogContent
        className="ask-hex-panel"
        overlayClassName="ask-hex-overlay"
        portalClassName="ask-hex-viewport"
        viewportCentered
        initialFocus={composer}
        showCloseButton={false}
      >
        <header className="ask-hex-header">
          <div className="ask-hex-mark">
            <img src="/brand/logo-mark.svg" alt="" width={26} height={26} />
          </div>
          <div className="ask-hex-heading">
            <DialogTitle>Ask Hex</DialogTitle>
            <DialogDescription>
              Answers from published Hex guides.
            </DialogDescription>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Start a new conversation"
            disabled={!turns.length || pending}
            onClick={() => {
              reset();
              composer.current?.focus();
            }}
          >
            <IconPlus size={19} stroke={1.25} />
          </Button>
          <DialogClose
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close Ask Hex"
              />
            }
          >
            <IconX size={19} stroke={1.25} />
          </DialogClose>
        </header>

        <div className="ask-hex-toolbar">
          <span>
            <IconBook2 size={14} stroke={1.25} /> Hex knowledge
          </span>
          <label htmlFor={languageId}>Guide language</label>
          <NativeSelectBase
            id={languageId}
            value={locale}
            disabled={pending}
            onChange={(event) => setLocale(event.target.value as GuideLocale)}
          >
            <option value="en">English</option>
            <option value="am">አማርኛ</option>
          </NativeSelectBase>
        </div>

        <div
          ref={transcript}
          className="ask-hex-transcript"
          role="log"
          aria-label="Ask Hex conversation"
          aria-live="polite"
        >
          {!turns.length ? (
            <div className="ask-hex-welcome">
              <span className="ask-hex-eyebrow">A LITTLE GUIDANCE</span>
              <h2>
                What can we help
                <br />
                you solve?
              </h2>
              <p>
                Ask a question or pick a topic. We’ll use published Hex guides
                to help you find the next step.
              </p>
              <div className="ask-hex-suggestions" lang={locale}>
                {suggestions.map(({ icon: Icon, label, query }) => (
                  <Button
                    key={query.en}
                    variant="outline"
                    className="ask-hex-suggestion"
                    onClick={() => ask(label[locale], query[locale])}
                  >
                    <Icon size={18} stroke={1.25} />
                    <span>{label[locale]}</span>
                    <IconArrowUpRight size={14} stroke={1.25} />
                  </Button>
                ))}
              </div>
              <div className="ask-hex-welcome-note">
                <IconMessageCircle size={17} stroke={1.25} />
                <p>Need a person? You can contact our team at any time.</p>
              </div>
            </div>
          ) : (
            turns.map((turn) => (
              <section className="ask-hex-turn" key={turn.id}>
                <div className="ask-hex-question">
                  <span className="sr-only">You asked: </span>
                  {turn.question}
                </div>
                <div className="ask-hex-reply">
                  <span className="ask-hex-avatar" aria-hidden="true">
                    <img
                      src="/brand/logo-mark.svg"
                      alt=""
                      width={17}
                      height={17}
                    />
                  </span>
                  <div className="ask-hex-reply-content">
                    <span className="ask-hex-author">Ask Hex</span>
                    <TurnReply
                      turn={turn}
                      pending={pending}
                      onRetry={() =>
                        ask(turn.question, turn.query, turn.locale)
                      }
                      onStop={stop}
                      onNavigate={() => setOpen(false)}
                    />
                  </div>
                </div>
              </section>
            ))
          )}
        </div>

        <div className="ask-hex-handoff">
          <span>
            {turns.length
              ? 'Still need a hand?'
              : 'Prefer to talk to the team?'}
          </span>
          <A
            to={supportUrl}
            className="ask-hex-contact"
            onClick={() => setOpen(false)}
          >
            Contact support <IconArrowUpRight size={14} stroke={1.25} />
          </A>
        </div>
        <form
          className="ask-hex-composer"
          onSubmit={(event) => {
            event.preventDefault();
            ask();
          }}
        >
          <label className="sr-only" htmlFor={`${languageId}-question`}>
            Your question
          </label>
          <div className="ask-hex-input-wrap">
            <Textarea
              id={`${languageId}-question`}
              ref={composer}
              value={question}
              disabled={pending}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter' &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  ask();
                }
              }}
              placeholder={
                locale === 'am'
                  ? 'ጥያቄዎን እዚህ ይጻፉ...'
                  : 'Ask about invoices, payments, or setup...'
              }
              rows={2}
              maxLength={200}
              className="ask-hex-input"
            />
            <Button
              type="submit"
              size="icon-sm"
              disabled={pending || question.trim().length < 3}
              aria-label="Send question"
              className="ask-hex-send"
            >
              <IconArrowUp size={20} stroke={1.25} />
            </Button>
          </div>
          <div className="ask-hex-composer-hint">
            <span>Enter to send · Shift + Enter for a new line</span>
            <span>{question.length}/200</span>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
