"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { matchesOpening, shuffleOpenings, trackFromFilename, type Opening } from "../lib/openingQuiz";
import { useReversedAudio } from "./useReversedAudio";
import { openings } from "./openings";
import styles from "./quiz.module.css";

function clock(value: number) {
  return Math.floor(value / 60) + ":" + String(Math.floor(value % 60)).padStart(2, "0");
}

type Result = "correct" | "miss" | "revealed" | null;
const emptyScore = { solved: 0, played: 0, streak: 0 };

export default function AMQPage() {
  const player = useReversedAudio();
  const [tracks, setTracks] = useState<File[]>([]);
  const [song, setSong] = useState<Opening | null>(null);
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  const [guess, setGuess] = useState("");
  const [hint, setHint] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [score, setScore] = useState(emptyScore);
  const queue = useRef<Opening[]>([]);
  const request = useRef<AbortController | null>(null);
  const previous = useRef("");
  const local = tracks.length > 0;
  const revealed = result === "correct" || result === "revealed";
  const position = player.duration ? player.elapsed / player.duration : 0;

  useEffect(() => () => request.current?.abort(), []);

  function cancel() {
    request.current?.abort();
    request.current = null;
    player.clear();
    setLoading("");
    setSong(null);
    setError("");
    setGuess("");
    setResult(null);
    setHint(false);
  }

  function changeLibrary(files: File[]) {
    cancel();
    queue.current = [];
    previous.current = "";
    setTracks(files);
    setScore(emptyScore);
  }

  async function newRound() {
    if (request.current) return;
    cancel();
    const controller = new AbortController();
    request.current = controller;
    const pool = local ? tracks.map((f, i) => trackFromFilename(f.name, i)) : openings;
    const tried = new Set<string>();
    try {
      const ctx = player.unlock();
      const attempts = Math.min(pool.length, 3);
      for (let i = 0; i < attempts; i++) {
        if (!queue.current.length) {
          queue.current = shuffleOpenings(pool.filter(item => !tried.has(item.file)), previous.current);
        }
        const pick = queue.current.shift()!;
        tried.add(pick.file);
        try {
          setLoading(i ? "Trying another opening…" : local ? "Reading your track…" : "Loading an opening…");
          let bytes: ArrayBuffer;
          if (local) {
            const file = tracks[Number(pick.file)];
            if (file.size > 24 * 1024 * 1024) throw new Error("File too large");
            bytes = await file.arrayBuffer();
          } else {
            const res = await fetch("/api/animethemes/proxy?slug=" + encodeURIComponent(pick.slug), {
              signal: AbortSignal.any([controller.signal, AbortSignal.timeout(16000)]),
            });
            if (res.status === 429) break;
            if (!res.ok) throw new Error("Stream unavailable");
            bytes = await res.arrayBuffer();
          }
          if (controller.signal.aborted) return;
          setLoading("Reversing the opening…");
          const track = await ctx.decodeAudioData(bytes);
          if (controller.signal.aborted) return;
          if (!(track.duration > 0)) throw new Error("Empty track");
          previous.current = pick.file;
          player.load(track);
          setSong(pick);
          player.play(0);
          return;
        } catch {
          if (controller.signal.aborted) return;
        }
      }
      setError(local
        ? "Couldn’t play those files. Try an MP3, M4A or WAV under 24 MB."
        : "The stream couldn’t play in this browser. Try again or choose music from your device.");
    } catch {
      setError("Audio isn’t available here. Try opening the quiz in a browser with sound enabled.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading("");
      }
    }
  }

  function finish(solved: boolean) {
    if (!song || revealed) return;
    player.reveal();
    setResult(solved ? "correct" : "revealed");
    setScore(prev => ({
      played: prev.played + 1,
      solved: prev.solved + Number(solved),
      streak: solved ? prev.streak + 1 : 0,
    }));
  }

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <nav>
          <Link href="/play">← Clear &amp; Sweet</Link>
          <span>Music quiz</span>
        </nav>
        <header>
          <p className={styles.kicker}>Round {score.played + Number(!revealed)} · {local ? "Your music" : "Anime openings"}</p>
          <h1>Opening in reverse</h1>
          <p>Listen backwards. Name the anime in English or Japanese.</p>
        </header>

        <section className={styles.player} aria-label="Opening player">
          <div className={styles.counters}>
            <span>{revealed ? "▶ Forward" : "◀◀ Reverse"}</span>
            <span>{score.solved} / {score.played} solved</span>
            <span>Streak {score.streak}</span>
          </div>
          <div className={styles.wave} aria-hidden="true">
            {(player.bars.length ? player.bars : Array.from({ length: 80 }, (_, i) =>
              10 + Math.abs(52 * Math.sin(i * .185) * Math.cos(i * .56) + 21 * Math.sin(i)))).map((height, i) => (
              <span key={i} style={{ height: height + "%" }} data-played={i / 80 < position} />
            ))}
          </div>
          {song && (
            <>
              <input aria-label="Playback position" type="range" min={0} max={player.duration}
                step="0.1" value={player.elapsed} onChange={e => player.seek(Number(e.target.value))} />
              <div className={styles.row}>
                <button className={styles.primary} onClick={() => player.playing ? player.pause() : player.play(player.elapsed)}>
                  {player.playing ? "Pause" : position === 1 ? "Replay" : position > 0 ? "Resume" : revealed ? "Play forwards" : "Play"}
                </button>
                <button className={styles.ghost} onClick={() => player.play(0)}>From start</button>
                <span className={styles.time}>{clock(player.elapsed)} / {clock(player.duration)}</span>
              </div>
            </>
          )}

          {!song && (
            <div className={styles.row}>
              {loading ? (
                <><span role="status">{loading}</span><button className={styles.ghost} onClick={cancel}>Cancel</button></>
              ) : (
                <>
                  <button className={styles.primary} onClick={newRound}>{error ? "Try again" : "Start quiz"}</button>
                  <span>{local ? tracks.length + " local tracks" : openings.length + " openings"} · Shuffled</span>
                </>
              )}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </section>

        {song && !revealed && (
          <form className={styles.answer} onSubmit={event => {
            event.preventDefault();
            if (!guess.trim()) return;
            if (matchesOpening(guess, song)) finish(true);
            else setResult("miss");
          }}>
            <label htmlFor="quiz-answer">Which anime is it?</label>
            <div className={styles.row}>
              <input type="text" id="quiz-answer" placeholder="Anime title" autoComplete="off"
                value={guess} maxLength={180} onChange={event => { setGuess(event.target.value); setResult(null); }} />
              <button className={styles.inkButton} disabled={!guess.trim()}>Check answer</button>
            </div>
            <p role="status">{result === "miss" && "Try another title. "}{hint && song.hint}</p>
            <div className={styles.row}>
              {song.hint && <button type="button" className={styles.textButton} onClick={() => setHint(!hint)}>{hint ? "Hide hint" : "Genre hint"}</button>}
              <button type="button" className={styles.textButton} onClick={() => finish(false)}>Reveal answer</button>
            </div>
          </form>
        )}

        {song && revealed && (
          <section className={styles.answer} aria-live="polite">
            <p className={styles.kicker}>{result === "correct" ? "Correct!" : "The answer"}</p>
            <h2>{song.title}</h2>
            {song.song && <p>“{song.song}”</p>}
            <div className={styles.row}>
              <button className={styles.inkButton} onClick={newRound}>Next opening →</button>
              {song.sourceSlug && <a href={"https://animethemes.moe/anime/" + song.sourceSlug} target="_blank" rel="noreferrer">View credits ↗</a>}
            </div>
          </section>
        )}

        <footer>
          {local ? (
            <button className={styles.textButton} onClick={() => changeLibrary([])}>Back to the opening collection</button>
          ) : (
            <details>
              <summary>Use your own music</summary>
              <p>Choose audio files named <strong>Anime title – Song title</strong>. The first part is the answer. Your files stay on this device. Changing collections resets the score.</p>
              <input type="file" accept="audio/*" multiple aria-label="Choose local tracks" onChange={e => {
                const files = Array.from(e.target.files ?? []);
                if (files.length) changeLibrary(files);
              }} />
            </details>
          )}
          <p>Openings from <a href="https://animethemes.moe/" target="_blank" rel="noreferrer">AnimeThemes</a></p>
        </footer>
      </div>
    </main>
  );
}
