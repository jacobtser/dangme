"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GameShell, { ScoreBar } from "@/components/GameShell";
import { Button, Card, ErrorCard, Loader, cn } from "@/components/ui";
import {
  AuthError,
  crosswordCheck,
  crosswordGenerate,
  crosswordHint,
  recordSession,
  type CrosswordPuzzle,
} from "@/lib/api";

type Direction = "across" | "down";

function emptyGrid(puzzle: CrosswordPuzzle): string[][] {
  return puzzle.grid.map((row) => row.map((cell) => (cell === "#" ? "#" : "")));
}

export default function CrosswordPage() {
  const [difficulty, setDifficulty] = useState("easy");
  const [puzzle, setPuzzle] = useState<CrosswordPuzzle | null>(null);
  const [letters, setLetters] = useState<string[][]>([]);
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);
  const [direction, setDirection] = useState<Direction>("across");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "bad" | "info"; text: string } | null>(null);
  const [checked, setChecked] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const inputs = useRef<Map<string, HTMLInputElement>>(new Map());

  const solution = useMemo(() => {
    if (!puzzle) return [] as string[][];
    const grid = puzzle.grid.map((row) => row.map(() => ""));
    for (const word of puzzle.words) {
      for (let index = 0; index < word.word.length; index += 1) {
        const row = word.direction === "across" ? word.row : word.row + index;
        const col = word.direction === "across" ? word.col + index : word.col;
        grid[row][col] = word.word[index];
      }
    }
    return grid;
  }, [puzzle]);

  const load = useCallback(
    async (level = difficulty) => {
      setLoading(true);
      setError(null);
      setMessage(null);
      setChecked(false);
      setRevealed(false);
      setSelected(null);
      try {
        const result = await crosswordGenerate(level);
        if (!result.success) throw new Error(result.error || "Could not generate a crossword.");
        setPuzzle(result);
        setLetters(emptyGrid(result));
        const first = result.words[0];
        if (first) {
          setDirection(first.direction);
          setSelected({ row: first.row, col: first.col });
        }
      } catch (e) {
        if (e instanceof AuthError) setSignedOut(true);
        else setError(e);
      } finally {
        setLoading(false);
      }
    },
    [difficulty],
  );

  useEffect(() => {
    void load("easy");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cellKey = (row: number, col: number) => `${row}-${col}`;

  function focusCell(row: number, col: number) {
    if (!puzzle) return;
    if (row < 0 || col < 0 || row >= puzzle.size || col >= puzzle.size) return;
    if (puzzle.grid[row][col] === "#") return;
    setSelected({ row, col });
    requestAnimationFrame(() => inputs.current.get(cellKey(row, col))?.focus());
  }

  function step(delta: number) {
    if (!selected) return;
    let row = selected.row;
    let col = selected.col;
    for (let guard = 0; guard < 64; guard += 1) {
      if (direction === "across") col += delta;
      else row += delta;
      if (!puzzle || row < 0 || col < 0 || row >= puzzle.size || col >= puzzle.size) return;
      if (puzzle.grid[row][col] !== "#") {
        focusCell(row, col);
        return;
      }
    }
  }

  function setCell(row: number, col: number, value: string) {
    if (!puzzle || revealed) return;
    const clean = value.normalize("NFC").slice(-1);
    setLetters((current) => {
      const next = current.map((line) => [...line]);
      next[row][col] = clean;
      return next;
    });
    setChecked(false);
    if (clean) step(1);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>, row: number, col: number) {
    if (event.key === "Backspace") {
      event.preventDefault();
      if (letters[row]?.[col]) {
        setCell(row, col, "");
      } else {
        step(-1);
      }
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setDirection("across");
      focusCell(row, col + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setDirection("across");
      focusCell(row, col - 1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setDirection("down");
      focusCell(row + 1, col);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setDirection("down");
      focusCell(row - 1, col);
    } else if (event.key === "Enter") {
      event.preventDefault();
      void check();
    }
  }

  async function check() {
    if (!puzzle || checked) return;
    setLoading(true);
    try {
      const result = await crosswordCheck(puzzle.puzzle_id, letters);
      setChecked(true);
      setMessage({
        tone: result.percentage === 100 ? "ok" : "info",
        text: `${result.message} · ${result.score} points`,
      });
      if (result.percentage === 100) {
        recordSession("crossword", result.score, 1, 1);
      }
    } catch (e) {
      setMessage({ tone: "bad", text: e instanceof Error ? e.message : "Could not check the puzzle." });
    } finally {
      setLoading(false);
    }
  }

  async function hint() {
    if (!puzzle || !selected) {
      setMessage({ tone: "info", text: "Select a square first." });
      return;
    }
    try {
      const result = await crosswordHint(puzzle.puzzle_id, selected.row, selected.col);
      if (!result.success || !result.letter) throw new Error("No hint for that square.");
      setCell(selected.row, selected.col, result.letter);
      setMessage({
        tone: "info",
        text: `${result.clue ? `${result.clue}: ` : ""}${result.letter}`,
      });
      focusCell(selected.row, selected.col);
    } catch (e) {
      setMessage({ tone: "bad", text: e instanceof Error ? e.message : "Could not get a hint." });
    }
  }

  function reveal() {
    if (!puzzle) return;
    setLetters(solution.map((row) => [...row]));
    setRevealed(true);
    setChecked(true);
    setMessage({ tone: "info", text: "Answers revealed — try a new puzzle to score." });
  }

  function reset() {
    if (!puzzle) return;
    setLetters(emptyGrid(puzzle));
    setChecked(false);
    setRevealed(false);
    setMessage(null);
  }

  const across = puzzle?.words.filter((word) => word.direction === "across") ?? [];
  const down = puzzle?.words.filter((word) => word.direction === "down") ?? [];
  const filled = letters.flat().filter((letter) => letter && letter !== "#").length;
  const cells = puzzle ? solution.flat().filter((letter) => letter !== "").length : 0;

  return (
    <GameShell title="Crossword" subtitle="Fill the grid from the English clues." emoji="🧩">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          value={difficulty}
          onChange={(event) => setDifficulty(event.target.value)}
          className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-fg outline-none focus:border-accent"
        >
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
        <Button variant="secondary" onClick={() => void load(difficulty)} disabled={loading}>
          New puzzle
        </Button>
        <Button variant="secondary" onClick={() => setDirection((value) => (value === "across" ? "down" : "across"))}>
          Direction: {direction}
        </Button>
        <Button variant="ghost" onClick={hint} disabled={!puzzle || loading}>Hint</Button>
        <Button variant="ghost" onClick={reveal} disabled={!puzzle || revealed}>Reveal</Button>
        <Button variant="ghost" onClick={reset} disabled={!puzzle || revealed}>Reset</Button>
      </div>

      {loading && !puzzle && <div className="flex justify-center py-16"><Loader label="Building a puzzle…" size="lg" inline={false} /></div>}
      {signedOut && (
        <Card className="p-10 text-center">
          <p className="text-muted">Sign in to play the crossword.</p>
          <div className="mt-5 flex justify-center"><Button onClick={() => (window.location.href = "/login")}>Sign in</Button></div>
        </Card>
      )}
      {error ? <ErrorCard error={error} onRetry={() => void load(difficulty)} title="Could not generate a crossword" /> : null}

      {puzzle && (
        <>
          <ScoreBar
            items={[
              { label: "Words", value: puzzle.word_count },
              { label: "Letters", value: `${filled}/${cells}` },
              { label: "Difficulty", value: puzzle.difficulty },
            ]}
          />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <Card className="overflow-x-auto p-4 sm:p-6">
              <div
                className="mx-auto grid w-full max-w-lg gap-1"
                style={{ gridTemplateColumns: `repeat(${puzzle.size}, minmax(0, 1fr))` }}
              >
                {puzzle.grid.map((row, rowIndex) =>
                  row.map((cell, colIndex) => {
                    if (cell === "#") {
                      return <div key={cellKey(rowIndex, colIndex)} className="aspect-square rounded-md bg-elevated" />;
                    }
                    const isSelected = selected?.row === rowIndex && selected?.col === colIndex;
                    const value = letters[rowIndex]?.[colIndex] || "";
                    const clueNum = puzzle.words.find(
                      (word) => word.row === rowIndex && word.col === colIndex,
                    )?.clue_num;
                    return (
                      <div key={cellKey(rowIndex, colIndex)} className="relative">
                        {clueNum && (
                          <span className="pointer-events-none absolute left-1 top-0.5 z-10 text-[9px] font-bold text-subtle">
                            {clueNum}
                          </span>
                        )}
                        <input
                          ref={(node) => {
                            if (node) inputs.current.set(cellKey(rowIndex, colIndex), node);
                            else inputs.current.delete(cellKey(rowIndex, colIndex));
                          }}
                          value={value}
                          onChange={(event) => setCell(rowIndex, colIndex, event.target.value)}
                          onFocus={() => setSelected({ row: rowIndex, col: colIndex })}
                          onKeyDown={(event) => onKeyDown(event, rowIndex, colIndex)}
                          maxLength={1}
                          autoComplete="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                          aria-label={`Row ${rowIndex + 1}, column ${colIndex + 1}`}
                          className={cn(
                            "aspect-square w-full rounded-md border text-center text-base font-bold uppercase text-fg outline-none transition-colors sm:text-lg",
                            isSelected
                              ? "border-accent bg-accent-soft"
                              : "border-line bg-surface focus:border-accent",
                            checked && !revealed && value && value.toUpperCase() !== solution[rowIndex][colIndex].toUpperCase()
                              ? "border-danger-500 text-danger-600"
                              : "",
                          )}
                        />
                      </div>
                    );
                  }),
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                <Button onClick={() => void check()} disabled={loading || revealed}>Check answers</Button>
                {message && (
                  <p className={cn("text-sm font-semibold", message.tone === "ok" ? "text-kente-600" : message.tone === "bad" ? "text-danger-600" : "text-muted")}>
                    {message.text}
                  </p>
                )}
              </div>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {[
                { title: "Across", words: across },
                { title: "Down", words: down },
              ].map((group) => (
                <Card key={group.title} className="p-5">
                  <h2 className="text-sm font-bold uppercase tracking-widest text-subtle">{group.title}</h2>
                  <ul className="mt-3 space-y-2">
                    {group.words.map((word) => (
                      <li key={`${word.clue_num}-${word.direction}`}>
                        <button
                          type="button"
                          onClick={() => {
                            setDirection(word.direction);
                            focusCell(word.row, word.col);
                          }}
                          className="flex w-full items-start gap-2 rounded-xl px-2 py-1.5 text-left text-sm text-fg transition-colors hover:bg-elevated"
                        >
                          <span className="font-bold text-accent">{word.clue_num}.</span>
                          <span className="min-w-0 flex-1">
                            {word.clue} <span className="text-subtle">({word.length})</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </Card>
              ))}
            </div>
          </div>
        </>
      )}
    </GameShell>
  );
}
