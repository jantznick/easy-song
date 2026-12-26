import { useState, useEffect, useMemo } from 'react';
import type { FC } from 'react';
import { useParams } from 'react-router-dom';
import type { Song } from '../types/song';
import { fetchSongById } from '../utils/api';
import { buildQuiz, buildWordList, MIN_QUIZ_WORDS } from '../utils/words';
import type { QuizQuestion, SongWord } from '../utils/words';
import StatusDisplay from '../components/StatusDisplay';
import AppHeader from '../components/AppHeader';
import TabBar from '../components/TabBar';

const primaryButton = 'px-5 py-3 bg-primary rounded-lg text-white text-base font-medium';

/** The example line with the word itself picked out. */
const Line: FC<{ word: SongWord }> = ({ word }) => (
  <>
    {word.spanish.split(/([a-záéíóúüñ]+)/i).map((part, i) =>
      part.toLowerCase() === word.form ? <strong key={i} className="text-primary font-semibold">{part}</strong> : part,
    )}
  </>
);

const WordCard: FC<{ word: SongWord; last: boolean }> = ({ word, last }) => (
  <li className={`py-4 px-5 ${last ? '' : 'border-b border-border'}`}>
    <div className="flex items-baseline justify-between gap-3">
      <p className="text-base font-semibold text-text-primary">{word.word}</p>
      {word.count > 1 && <span className="text-xs text-text-muted flex-shrink-0">{word.count} times</span>}
    </div>
    <p className="text-base text-text-secondary">{word.meaning}</p>
    <p className="text-sm text-text-primary mt-2"><Line word={word} /></p>
    <p className="text-sm text-text-muted italic">{word.english}</p>
  </li>
);

const Quiz: FC<{ questions: QuizQuestion[]; onAgain: () => void; onClose: () => void }> = ({ questions, onAgain, onClose }) => {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [missed, setMissed] = useState<SongWord[]>([]);

  if (index >= questions.length) {
    const right = questions.length - missed.length;
    return (
      <div>
        <div className="bg-surface border border-border rounded-xl p-6 text-center mb-6">
          <p className="text-2xl font-semibold text-text-primary">{right} of {questions.length} right</p>
          <p className="text-base text-text-secondary mt-2">
            {missed.length === 0 ? 'You got every word!' : 'Here are the words to look at again.'}
          </p>
          <div className="flex justify-center gap-3 mt-5">
            <button onClick={onAgain} className={primaryButton}>New quiz</button>
            <button onClick={onClose} className="px-5 py-3 border border-border rounded-lg text-text-primary text-base font-medium">Word list</button>
          </div>
        </div>
        {missed.length > 0 && (
          <ul className="bg-surface border border-border rounded-xl overflow-hidden">
            {missed.map((word, i) => <WordCard key={word.word} word={word} last={i === missed.length - 1} />)}
          </ul>
        )}
      </div>
    );
  }

  const question = questions[index];
  const pick = (option: string) => {
    if (picked !== null) return;
    setPicked(option);
    if (option !== question.answer) setMissed(prev => [...prev, question.word]);
  };
  const optionClass = (option: string) => {
    if (picked === null) return 'bg-surface border-border text-text-primary';
    if (option === question.answer) return 'bg-green-600 border-green-600 text-white';
    if (option === picked) return 'bg-red-600 border-red-600 text-white';
    return 'bg-surface border-border text-text-muted';
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-text-secondary">Question {index + 1} of {questions.length}</p>
        <button onClick={onClose} className="text-sm font-medium text-primary p-2 -m-2">Stop quiz</button>
      </div>
      <div className="bg-surface border border-border rounded-xl p-5 mb-4">
        <p className="text-sm text-text-secondary mb-2">
          {question.kind === 'meaning' ? 'What does this mean?' : 'Which word is missing?'}
        </p>
        <p className="text-xl font-semibold text-text-primary">{question.prompt}</p>
        <p className="text-sm text-text-muted italic mt-2">{question.hint}</p>
      </div>
      <div className="flex flex-col gap-3">
        {question.options.map(option => (
          <button
            key={option}
            onClick={() => pick(option)}
            disabled={picked !== null}
            className={`w-full text-left px-5 py-4 border rounded-xl text-base font-medium ${optionClass(option)}`}
          >
            {option}
          </button>
        ))}
      </div>
      {picked !== null && (
        <div className="mt-5" role="status">
          <p className="text-base font-semibold text-text-primary">
            {picked === question.answer ? 'Right!' : `The answer is "${question.answer}".`}
          </p>
          <p className="text-sm text-text-secondary mt-1 mb-4">
            {question.word.word}: {question.word.meaning}
          </p>
          <button onClick={() => { setIndex(index + 1); setPicked(null); }} className={`w-full ${primaryButton}`}>
            {index + 1 < questions.length ? 'Next' : 'See how you did'}
          </button>
        </div>
      )}
    </div>
  );
};

// The words worth learning in one song, each with the line it is sung in, and a short quiz on them.
const SongWordsPage: FC = () => {
  const { videoId } = useParams<{ videoId: string }>();
  const [song, setSong] = useState<Song | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<{ id: number; questions: QuizQuestion[] } | null>(null);

  useEffect(() => {
    if (!videoId) return;
    fetchSongById(videoId)
      .then(setSong)
      .catch(e => setError(`Failed to fetch data: ${e instanceof Error ? e.message : 'unknown error'}`));
  }, [videoId]);

  const lines = useMemo(() => song?.sections.flatMap(section => section.lines) ?? [], [song]);
  const words = useMemo(() => buildWordList(lines), [lines]);
  const startQuiz = () => setQuiz(prev => ({ id: (prev?.id ?? 0) + 1, questions: buildQuiz(words) }));

  return (
    <div className="h-dvh flex flex-col bg-background">
      <AppHeader title={song?.title || 'Words'} subtitle={song ? 'Words' : undefined} backTo="/" />
      {error || !song ? (
        <StatusDisplay loading={!song} error={error} loadingText="Loading words..." />
      ) : (
        <div key={quiz ? `quiz-${quiz.id}` : 'list'} className="flex-1 min-h-0 overflow-y-auto px-5 pt-6 pb-8">
          {quiz ? (
            <Quiz questions={quiz.questions} onAgain={startQuiz} onClose={() => setQuiz(null)} />
          ) : words.length < MIN_QUIZ_WORDS ? (
            <div className="bg-surface border border-border rounded-xl p-8 text-center">
              <p className="text-text-secondary mb-2">No word list for this song</p>
              <p className="text-sm text-text-muted">
                {lines.some(line => line.english)
                  ? 'It has too few Spanish words we could match to its translation.'
                  : 'The words show up here once the song has English translations.'}
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4 mb-5">
                <p className="text-base text-text-secondary">{words.length} words from this song</p>
                <button onClick={startQuiz} className={`${primaryButton} flex-shrink-0`}>Start quiz</button>
              </div>
              <ul className="bg-surface border border-border rounded-xl overflow-hidden">
                {words.map((word, i) => <WordCard key={word.word} word={word} last={i === words.length - 1} />)}
              </ul>
            </>
          )}
        </div>
      )}
      {videoId && <TabBar videoId={videoId} />}
    </div>
  );
};

export default SongWordsPage;
