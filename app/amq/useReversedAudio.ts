import { useCallback, useEffect, useRef, useState } from "react";
import { audioEnvelope, reverseChannels } from "../lib/openingQuiz";

type Timing = { elapsed: number; duration: number; playing: boolean };
const initial: Timing = { elapsed: 0, duration: 0, playing: false };

export function useReversedAudio() {
  const context = useRef<AudioContext | null>(null);
  const source = useRef<AudioBufferSourceNode | null>(null);
  const buffer = useRef<AudioBuffer | null>(null);
  const startedAt = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const [time, setTime] = useState<Timing>(initial);
  const [bars, setBars] = useState<number[]>([]);

  function unlock() {
    // Start/resume within the user gesture, before any network or file reads.
    if (!context.current || context.current.state === "closed") context.current = new AudioContext();
    const ctx = context.current;
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    return ctx;
  }

  const stop = useCallback(() => {
    window.clearInterval(timer.current);
    const node = source.current;
    if (!node) return;
    source.current = null;
    // stop() also emits "ended". A paused or replaced source must never
    // advance the current clip or clear the next clip's clock.
    node.onended = null;
    node.stop();
    node.disconnect();
  }, []);

  useEffect(() => () => {
    stop();
    buffer.current = null;
    void context.current?.close();
    context.current = null;
  }, [stop]);

  function clear() {
    stop();
    buffer.current = null;
    setBars([]);
    setTime(initial);
  }

  function play(offset: number) {
    const track = buffer.current;
    if (!track) return;
    stop();
    const ctx = unlock();
    const elapsed = offset >= track.duration ? 0 : Math.max(0, offset);
    const node = ctx.createBufferSource();
    node.buffer = track;
    node.connect(ctx.destination);
    startedAt.current = ctx.currentTime - elapsed;
    source.current = node;
    node.onended = () => {
      if (source.current !== node) return;
      window.clearInterval(timer.current);
      source.current = null;
      node.disconnect();
      setTime({ playing: false, duration: track.duration, elapsed: track.duration });
    };
    node.start(0, elapsed);
    setTime({ playing: true, duration: track.duration, elapsed });
    timer.current = window.setInterval(() => {
      if (source.current !== node) return;
      if (ctx.state !== "running") {
        stop();
        setTime(t => ({ ...t, playing: false }));
        return;
      }
      const position = Math.min(track.duration, ctx.currentTime - startedAt.current);
      setTime(t => ({ ...t, elapsed: position }));
    }, 200);
  }

  function pause() {
    if (!source.current || !context.current) return;
    const elapsed = Math.max(0, context.current.currentTime - startedAt.current);
    stop();
    setTime(t => ({ ...t, playing: false, elapsed: Math.min(t.duration, elapsed) }));
  }

  function load(track: AudioBuffer) {
    stop();
    reverseChannels(track);
    buffer.current = track;
    setBars(audioEnvelope(track.getChannelData(0)));
    setTime({ elapsed: 0, duration: track.duration, playing: false });
  }

  function reveal() {
    stop();
    if (!buffer.current) return;
    reverseChannels(buffer.current);
    setBars(prev => [...prev].reverse());
    setTime(t => ({ ...t, elapsed: 0, playing: false }));
  }

  function seek(elapsed: number) {
    if (time.playing && elapsed < time.duration) play(elapsed);
    else {
      stop();
      setTime(t => ({ ...t, playing: false, elapsed }));
    }
  }

  return { ...time, bars, unlock, clear, load, play, pause, reveal, seek };
}
