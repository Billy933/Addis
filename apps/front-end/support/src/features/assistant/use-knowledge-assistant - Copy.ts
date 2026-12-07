import {
  type AssistantRequest,
  type AssistantResponse,
  assistantResponseSchema,
} from '@hex-support/contracts';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api-client';

export type GuideLocale = AssistantRequest['locale'];
export type AssistantTurn = {
  id: number;
  question: string;
  query: string;
  locale: GuideLocale;
  state: 'searching' | 'complete' | 'error' | 'cancelled';
  result: AssistantResponse | null;
};

type AnswerInput = AssistantRequest & {
  id: number;
  signal: AbortSignal;
};

export function useKnowledgeAssistant() {
  const [locale, setLocale] = useState<GuideLocale>('en');
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const sequence = useRef(0);
  const request = useRef<AbortController | null>(null);
  const search = useMutation({
    mutationFn: async ({ question, locale, history, signal }: AnswerInput) => {
      const data = await api<unknown>('/public/assistant/answers', {
        method: 'POST',
        body: JSON.stringify({ question, locale, history }),
        signal,
      });
      return assistantResponseSchema.parse(data);
    },
    onSuccess: (result, input) => {
      setTurns((previous) =>
        previous.map((turn) =>
          turn.id === input.id ? { ...turn, state: 'complete', result } : turn,
        ),
      );
    },
    onError: (_error, input) => {
      setTurns((previous) =>
        previous.map((turn) =>
          turn.id === input.id
            ? { ...turn, state: input.signal.aborted ? 'cancelled' : 'error' }
            : turn,
        ),
      );
    },
    onSettled: () => {
      request.current = null;
    },
  });

  useEffect(() => () => request.current?.abort(), []);

  function ask(value = question, query = value, guideLocale = locale) {
    const trimmed = value.trim();
    if (trimmed.length < 3 || trimmed.length > 200 || request.current) {
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    const id = ++sequence.current;
    const history = turns
      .filter(
        (turn) => turn.state === 'complete' && turn.locale === guideLocale,
      )
      .slice(-4)
      .map((turn) => turn.question);
    setQuestion('');
    setTurns((previous) => [
      ...previous,
      {
        id,
        question: trimmed,
        query: query.trim(),
        locale: guideLocale,
        state: 'searching',
        result: null,
      },
    ]);
    search.mutate({
      id,
      question: trimmed,
      locale: guideLocale,
      history,
      signal: controller.signal,
    });
  }

  function reset() {
    if (request.current) {
      return;
    }
    setTurns([]);
    setQuestion('');
    search.reset();
  }

  return {
    locale,
    setLocale,
    question,
    setQuestion,
    turns,
    pending: search.isPending,
    ask,
    reset,
    stop: () => request.current?.abort(),
  };
}
