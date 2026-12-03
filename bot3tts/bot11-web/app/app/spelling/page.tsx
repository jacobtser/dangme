"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import GameShell, { ScoreBar, SignInPrompt, Spinner } from "@/components/GameShell";
import { Button, Card, ErrorCard, cn } from "@/components/ui";
import { AuthError, hangmanGuess, hangmanQuestion, pronounce, recordSession, spellingCheck, spellingQuestion, type HangmanQuestion, type SpellingQuestion } from "@/lib/api";

const LETTERS = "abcdefghijklmnoprstuvwyz???".split("");

function SpellingBeeInner() {
  const params = useSearchParams();
  const initialMode = params.get("mode") === "hangman" ? "hangman" : "listen";
  const [mode, setMode] = useState<"listen" | "hangman">(initialMode);

  const [sq, setSq] = useState<SpellingQuestion | null>(null);
  const [answer, setAnswer] = useState("");
  const [meaningShown, setMeaningShown] = useState(false);
  const [listenPhase, setListenPhase] = useState<"loading"|"playing"|"answered"|"signedout"|"error">("loading");
  const [listenResult, setListenResult] = useState<null | boolean>(null);
  const [listenScore, setListenScore] = useState(0);
  const [listenStreak, setListenStreak] = useState(0);
  const [listenError, setListenError] = useState<unknown>(null);

  const [hq, setHq] = useState<HangmanQuestion | null>(null);
  const [display, setDisplay] = useState("");
  const [tried, setTried] = useState<string[]>([]);
  const [wrong, setWrong] = useState(0);
  const [letterInput, setLetterInput] = useState("");
  const [showHint, setShowHint] = useState(false);
  const [hangmanPhase, setHangmanPhase] = useState<"loading"|"playing"|"won"|"lost"|"signedout"|"error">("loading");
  const [hangmanError, setHangmanError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const loadListen = useCallback(async () => {
    setListenPhase("loading"); setListenResult(null); setAnswer(""); setMeaningShown(false);
    try {
      const q = await spellingQuestion("medium", 1);
      if (!q.success) throw new Error(q.error || "No question");
      setSq(q);
      setListenPhase("playing");
      try { const url = await pronounce(q.word); await new Audio(url).play(); } catch {}
    } catch (e) {
      if (e instanceof AuthError) setListenPhase("signedout");
      else { setListenError(e); setListenPhase("error"); }
    }
  }, []);

  const loadHangman = useCallback(async () => {
    setHangmanPhase("loading"); setTried([]); setWrong(0); setLetterInput(""); setShowHint(false);
    try {
      const q = await hangmanQuestion("medium");
      setHq(q); setDisplay(q.display); setHangmanPhase("playing");
    } catch (e) {
      if (e instanceof AuthError) setHangmanPhase("signedout");
      else { setHangmanError(e); setHangmanPhase("error"); }
    }
  }, []);

  useEffect(() => { if (mode === "listen") loadListen(); else loadHangman(); }, [mode, loadListen, loadHangman]);

  async function playWord() {
    if (!sq) return;
    try { const url = await pronounce(sq.word); await new Audio(url).play(); } catch {}
  }

  async function submitListen() {
    if (!sq || listenPhase !== "playing") return;
    const res = await spellingCheck(answer, sq.word);
    const ok = !!res.is_correct;
    setListenResult(ok);
    setListenPhase("answered");
    const penalty = meaningShown ? 1 : 0;
    const pts = ok ? Math.max(1, 3 - penalty) : 0;
    if (ok) { setListenScore(s => s + pts); setListenStreak(s => s + 1); }
    else setListenStreak(0);
    recordSession("spelling", pts, 1, ok ? 1 : 0).catch(() => {});
  }

  async function guessLetter(raw: string) {
    const letter = (raw || "").trim().toLowerCase();
    if (!hq || busy || hangmanPhase !== "playing" || letter.length !== 1) return;
    if (tried.includes(letter)) return;
    setBusy(true); setTried(t => [...t, letter]); setLetterInput("");
    try {
      const res = await hangmanGuess(hq.word, letter, display);
      if (res.is_correct_guess) {
        setDisplay(res.display);
        if (!res.display.includes("_")) { setHangmanPhase("won"); recordSession("hangman", 20, hq.word.length, hq.word.length).catch(() => {}); }
      } else {
        const w = wrong + 1; setWrong(w);
        if (w >= hq.max_wrong) { setDisplay(hq.word); setHangmanPhase("lost"); recordSession("hangman", 0, hq.word.length, 0).catch(() => {}); }
      }
    } catch (e) { setHangmanError(e); setHangmanPhase("error"); }
    finally { setBusy(false); }
  }

  return (
    <GameShell title="Spelling Bee" subtitle="Listen, learn phonics, and spell Dangme words. Use Hangman mode for letter-by-letter practice.">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-line bg-surface p-1">
          {([["listen","Listen & Spell"],["hangman","Hangman"]] as const).map(([k,label]) => (
            <button key={k} type="button" onClick={() => setMode(k)} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold transition", mode===k ? "bg-accent text-on-accent" : "text-muted hover:text-fg")}>{label}</button>
          ))}
        </div>
      </div>

      {mode === "listen" ? (
        <>
          <ScoreBar items={[{label:"Score", value: listenScore}, {label:"Streak", value: listenStreak}]} />
          {listenPhase === "loading" && <Spinner label="Loading a word..." />}
          {listenPhase === "signedout" && <SignInPrompt message="Sign in to play Spelling Bee." />}
          {listenPhase === "error" && <ErrorCard error={listenError} onRetry={loadListen} title="Could not load a word" />}
          {sq && (listenPhase === "playing" || listenPhase === "answered") && (
            <Card className="p-5 sm:p-8">
              <p className="text-sm text-muted">Listen to the word and spell it in Dangme. Accents and tone marks count.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={playWord}>Play word</Button>
                <Button variant="ghost" onClick={() => { setMeaningShown(true); setListenScore(s => Math.max(0, s-1)); }} disabled={meaningShown}>
                  {meaningShown ? `Meaning: ${sq.english}` : "Show English meaning (-1 point)"}
                </Button>
              </div>
              {sq.phonics?.length ? (
                <div className="mt-4 rounded-xl border border-line bg-elevated/60 px-4 py-3 text-xs text-muted">
                  <span className="font-semibold text-fg">Phonics: </span>{sq.phonics.join(" ? ")}
                </div>
              ) : null}
              <div className="mt-5">
                <input value={answer} onChange={(e) => setAnswer(e.target.value)} disabled={listenPhase === "answered"} className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-base text-fg outline-none focus:border-accent" placeholder="Type the Dangme word" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
              </div>
              {listenPhase === "playing" ? (
                <div className="mt-4"><Button onClick={submitListen} disabled={!answer.trim()}>Submit spelling</Button></div>
              ) : (
                <div className={cn("mt-4 rounded-2xl px-4 py-3", listenResult ? "bg-kente-500/10 text-kente-500" : "bg-danger-500/10 text-danger-500")}>
                  <p className="font-semibold">{listenResult ? "Correct." : `Correct spelling: ${sq.word}`}</p>
                  <p className="mt-1 text-sm text-muted">Meaning: {sq.english}</p>
                  <div className="mt-3"><Button onClick={loadListen}>Next word</Button></div>
                </div>
              )}
            </Card>
          )}
        </>
      ) : (
        <>
          {hangmanPhase === "loading" && <Spinner label="Choosing a word..." />}
          {hangmanPhase === "signedout" && <SignInPrompt message="Sign in to play Hangman." />}
          {hangmanPhase === "error" && <ErrorCard error={hangmanError} onRetry={loadHangman} title="Could not start Hangman" />}
          {hq && (hangmanPhase === "playing" || hangmanPhase === "won" || hangmanPhase === "lost") && (
            <Card className="p-5 sm:p-8">
              <ScoreBar items={[{label:"Lives left", value: Math.max(0, hq.max_wrong - wrong)}, {label:"Letters used", value: tried.length}]} />
              <p className="mt-4 break-words text-center text-2xl font-semibold text-accent sm:text-4xl">{display}</p>
              <div className="mt-3 text-center text-sm text-muted">
                {showHint ? <>Meaning: <span className="font-semibold text-fg">{hq.hint}</span></> : (
                  <button type="button" onClick={() => setShowHint(true)} className="rounded-full bg-elevated px-3 py-1.5 font-medium text-muted hover:text-accent">Show hint</button>
                )}
              </div>
              <div className="mt-5 flex flex-wrap justify-center gap-1.5">
                {LETTERS.map((l) => {
                  const used = tried.includes(l);
                  return <button key={l} type="button" onClick={() => guessLetter(l)} disabled={used || hangmanPhase !== "playing" || busy} className={cn("grid h-10 w-9 place-items-center rounded-lg border text-sm font-semibold uppercase transition", used ? "border-line bg-elevated text-subtle/50" : "border-line bg-surface text-fg hover:border-accent")}>{l}</button>;
                })}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <input value={letterInput} onChange={(e)=>setLetterInput(e.target.value.slice(0,2))} disabled={hangmanPhase!=="playing"||busy} className="w-28 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-fg outline-none focus:border-accent" placeholder="Letter" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
                <Button variant="secondary" onClick={() => guessLetter(letterInput)} disabled={hangmanPhase!=="playing"||busy || !letterInput.trim()}>Submit letter</Button>
              </div>
              {hangmanPhase !== "playing" && (
                <div className={cn("mt-6 rounded-2xl px-4 py-3", hangmanPhase === "won" ? "bg-kente-500/10 text-kente-500" : "bg-danger-500/10 text-danger-500")}>
                  <p className="font-semibold">{hangmanPhase === "won" ? "Correct." : `Out of tries. The word was ${hq.word}.`}</p>
                  <div className="mt-3"><Button onClick={loadHangman}>Next word</Button></div>
                </div>
              )}
            </Card>
          )}
        </>
      )}
    </GameShell>
  );
}

export default function SpellingBeePage() {
  return <Suspense fallback={<div className="p-6 text-sm text-muted">Loading...</div>}><SpellingBeeInner /></Suspense>;
}
