"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { kintsugiBeats } from "./kintsugiBeats";
import { monitorOutput } from "./monitorOutput";
import { initialStudioVolume } from "./studioStartup";

export const tracks = ["Drums", "Bass", "Keys", "Guitar"];
const initialChannels = () => tracks.map(() => true);
// Studio mixes use synchronized stems. Released recordings use their official players.
const catalogue = [
  { title: "If December Never Ends", artist: "Anson Seabra", spotify: "2WcHt4exAsZfGOFo58kc4f", tempo: 75 },
  { title: "Kintsugi Hearts Dream", artist: "Stephen Nguyen", cover: "/search-img/ai-mv-bts.png", audio: "/studio/kintsugi-hearts-dream.mp3", tempo: 70.8, beatTimes: kintsugiBeats },
  { title: "After Hours", cover: "/studio/producer-desk-sunset.webp", directory: "/studio/after-hours", tempo: 84 },
  { title: "Last Christmas", artist: "Wham!", spotify: "2yVRURlW6lq9HZOq6ON5vI", tempo: 108 },
  { title: "All I Want for Christmas Is You", artist: "Mariah Carey", spotify: "0bYg9bo50gSsH3LtXe2SQn", tempo: 150 },
  { title: "Santa Tell Me", artist: "Ariana Grande", spotify: "7KDbvrIytRaZmIE8KCj0Ul", tempo: 96 },
  { title: "Kintsugi Hearts Dream (studio stems)", directory: "/studio", tempo: 70.8, beatOffset: 0.07 },
];

export default function useStudioMix() {
  const [songs, setSongs] = useState(catalogue);
  const [windowSound, setWindowSoundState] = useState(true);
  useEffect(() => {
    try { setWindowSoundState(localStorage.getItem("studio-window-sound") !== "off"); } catch {}
  }, []);
  function setWindowSound(on) {
    setWindowSoundState(on);
    try { localStorage.setItem("studio-window-sound", on ? "on" : "off"); } catch {}
  }
  const pendingSpotify = useRef(null);
  const [spotifyRetry, setSpotifyRetry] = useState(0);
  useLayoutEffect(() => {
    const order = [...catalogue];
    // The speaker opens with Anson Seabra. Shuffle only the remaining tracks.
    for (let i = order.length - 1; i > 1; i--) {
      const j = 1 + Math.floor(Math.random() * i);
      [order[i], order[j]] = [order[j], order[i]];
    }
    try {
      const key = "studio-playlist-order";
      const signature = () => JSON.stringify(order.map(song => song.title));
      if (sessionStorage.getItem(key) === signature()) {
        [order[1], order[2]] = [order[2], order[1]];
      }
      sessionStorage.setItem(key, signature());
    } catch { /* Storage is optional for shuffling. */ }
    setSongs(order);
  }, []);
  const engine = useRef(null);
  const selection = useRef(0);
  const [songIndex, setSongIndex] = useState(0);
  const spotifyController = useRef(null);
  const spotifyClock = useRef(null);
  const spotifyId = songs[songIndex].spotify;
  const [status, setStatus] = useState("paused");
  useEffect(() => {
    if (status !== "loading" || !songs[songIndex].spotify) return;
    const timeout = setTimeout(() => {
      pendingSpotify.current = null;
      spotifyController.current?.pause();
      setStatus("error");
    }, 12000);
    return () => clearTimeout(timeout);
  }, [status, songs, songIndex]);
  const [channels, setChannels] = useState(initialChannels);
  const [audibleChannels, setAudibleChannels] = useState(initialChannels);
  const [volume, setVolumeState] = useState(initialStudioVolume);
  const settings = useRef({ volume: initialStudioVolume, channels: initialChannels() });
  const [monitors, setMonitors] = useState([true, true]);
  const [levels, setLevels] = useState([1, 1, 1, 1, 0.5, 0.5, 0.5]);
  const consoleState = useRef({ monitors, levels });
  const toggleMonitor = (index) => {
    const next = consoleState.current.monitors.map((on, i) =>
      i === index ? !on : on,
    );
    consoleState.current.monitors = next;
    setMonitors(next);
    const session = engine.current;
    if (session)
      session.outputs[index].gain.setTargetAtTime(
        Number(next[index]),
        session.ctx.currentTime,
        0.012,
      );
  };
  const adjustLevel = (index, value) => {
    const next = consoleState.current.levels.slice();
    next[index] = value;
    consoleState.current.levels = next;
    setLevels(next);
    const session = engine.current;
    if (session) {
      const param =
        index < 4 ? session.faders[index].gain : session.eq[index - 4].gain;
      param.setTargetAtTime(
        index < 4 ? value : (value - 0.5) * 20,
        session.ctx.currentTime,
        0.02,
      );
    }
  };
  const active = useRef(true);

  const stop = useCallback((session) => {
    session.lightTimers.forEach(clearTimeout);
    if (!session.sources.length) return;
    session.offset =
      (session.offset +
        Math.max(0, session.ctx.currentTime - session.started)) %
      session.duration;
    session.sources.forEach((source) => {
      source.stop();
      source.disconnect();
    });
    session.sources = [];
  }, []);

  useEffect(() => {
    active.current = true;
    const leave = () => {
      pendingSpotify.current = null;
      spotifyController.current?.pause();
      const session = engine.current;
      if (!session) return;
      session.revision++;
      session.starting = false;
      stop(session);
      if (active.current) {
        setAudibleChannels(settings.current.channels.slice());
        setStatus("paused");
      }
    };
    window.addEventListener("pagehide", leave);
    return () => {
      active.current = false;
      window.removeEventListener("pagehide", leave);
      const session = engine.current;
      if (session) {
        session.revision++;
        session.abort.abort();
        stop(session);
        session.ctx.close().catch(() => {});
        engine.current = null;
      }
    };
  }, [stop]);

  const getSession = useCallback((firstClickOutput) => {
    if (engine.current) return engine.current;
    const Audio = window.AudioContext || window.webkitAudioContext;
    const ctx = firstClickOutput?.ctx ?? new Audio({ latencyHint: "interactive" });
    const master = firstClickOutput?.master ?? ctx.createGain();
    if (firstClickOutput) master.disconnect(ctx.destination);
    master.gain.value = settings.current.volume;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    master.connect(analyser);
    const outputs = monitorOutput(ctx, analyser, consoleState.current.monitors);
    const eq = ["lowshelf", "peaking", "highshelf"].map((type, i) => {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = [180, 1300, 4500][i];
      filter.gain.value = (consoleState.current.levels[i + 4] - 0.5) * 20;
      return filter;
    });
    eq[0].connect(eq[1]);
    eq[1].connect(eq[2]);
    eq[2].connect(master);
    const backing = ctx.createGain();
    backing.connect(eq[0]);
    const faders = tracks.map((_, i) => {
      const g = ctx.createGain();
      g.gain.value = consoleState.current.levels[i];
      g.connect(backing);
      return g;
    });
    const gains = tracks.map((_, i) => {
      const gain = ctx.createGain();
      gain.connect(faders[i]);
      return gain;
    });
    const session = {
      ctx,
      master,
      backing,
      gains,
      sources: [],
      cache: new Map(),
      analyser,
      eq,
      faders,
      outputs,
      spectrum: new Uint8Array(analyser.frequencyBinCount),
      lightTimers: [],
      offset: 0,
      revision: 0,
      abort: new AbortController(),
      starting: false,
    };
    engine.current = session;
    return session;
  }, []);

  const grid = useCallback(() => {
    const session = engine.current;
    if (!session?.sources.length) return null;
    return {
      beat: 60 / session.tempo,
      origin: session.started - session.offset,
    };
  }, []);

  const play = useCallback(
    async (skip = 0, seekTo) => {
      if (skip) {
        selection.current =
          (selection.current + skip + songs.length) % songs.length;
        setSongIndex(selection.current);
      }
      const song = songs[selection.current];
      let session = engine.current;
      if (skip || !song.spotify) pendingSpotify.current = null;
      if (song.spotify) {
        const player = !skip && spotifyController.current;
        if (!skip && (pendingSpotify.current === song.spotify || status === "playing")) {
          pendingSpotify.current = null;
          if (player) player.pause();
          setStatus("paused");
          return;
        }
        pendingSpotify.current = song.spotify;
        if (!skip && status === "error") setSpotifyRetry(n => n + 1);
        else if (player) player.resume();
        if (session) {
          session.revision++;
          session.starting = false;
          stop(session);
          session.offset = 0;
        }
        setStatus("loading");
        return;
      }

      let revision;
      try {
        session = getSession();
        revision = ++session.revision;
        if (seekTo != null) {
          const wasPlaying = session.sources.length > 0;
          stop(session);
          session.offset = Math.min(Math.max(0, seekTo), session.duration - 0.001);
          if (!wasPlaying) return;
        } else if (skip) {
          stop(session);
          session.offset = 0;
        } else if (session.sources.length || session.starting) {
          session.starting = false;
          stop(session);
          setAudibleChannels(settings.current.channels.slice());
          setStatus("paused");
          return;
        }
        session.starting = true;
        setStatus("loading");
        await session.ctx.resume();
        if (!active.current || session.revision !== revision) return;
        if (!session.cache.has(song)) {
          session.cache.set(
            song,
            Promise.all(
              (song.audio ? [song.audio] : tracks.map(name => song.directory + "/" + name.toLowerCase() + ".mp3")).map(async (url) => {
                const response = await fetch(
                  url,
                  {
                    signal: session.abort.signal,
                  },
                );
                if (!response.ok) throw new Error("Unable to load the mix");
                return session.ctx.decodeAudioData(
                  await response.arrayBuffer(),
                );
              }),
            ).catch((error) => {
              session.cache.delete(song);
              throw error;
            }),
          );
        }
        if (!active.current || session.revision !== revision) return;
        const buffers = await session.cache.get(song);
        if (!active.current || session.revision !== revision) return;
        setAudibleChannels(settings.current.channels.slice());
        session.duration = Math.min(
          ...buffers.map((buffer) => buffer.duration),
        );
        session.tempo = song.tempo;
        session.started = session.ctx.currentTime + 0.025;
        session.sources = buffers.map((buffer, index) => {
          const source = session.ctx.createBufferSource();
          source.buffer = buffer;
          source.loop = true;
          source.loopEnd = session.duration;
          source.connect(song.audio ? session.backing : session.gains[index]);
          const gain = session.gains[index].gain;
          gain.cancelScheduledValues(0);
          gain.setValueAtTime(
            Number(settings.current.channels[index]),
            session.started,
          );
          source.start(session.started, session.offset);
          return source;
        });
        session.backing.gain.cancelScheduledValues(0);
        session.backing.gain.setValueAtTime(0, session.started);
        session.backing.gain.linearRampToValueAtTime(1, session.started + 0.09);
        session.starting = false;
        setStatus("playing");
      } catch {
        if (
          active.current &&
          engine.current === session &&
          (!session || session.revision === revision)
        ) {
          if (session) session.starting = false;
          setStatus("error");
        }
      }
    },
    [stop, getSession, songs, status],
  );

  const toggleChannel = useCallback((index) => {
    const next = settings.current.channels.slice();
    next[index] = !next[index];
    settings.current.channels = next;
    setChannels(next);
    const session = engine.current;
    if (!session?.sources.length) {
      setAudibleChannels(next);
      return;
    }
    const now = session.ctx.currentTime;
    const beat = 60 / songs[selection.current].tempo;
    const elapsed = Math.max(0, now - session.started + session.offset);
    const when = now + ((beat - (elapsed % beat)) % beat);
    const gain = session.gains[index].gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(Number(next[index]), when, 0.012);
    clearTimeout(session.lightTimers[index]);
    session.lightTimers[index] = setTimeout(
      () => {
        if (!active.current) return;
        setAudibleChannels((current) =>
          current.map((value, i) => (i === index ? next[i] : value)),
        );
      },
      (when - now) * 1000,
    );
  }, [songs]);

  const setVolume = useCallback((value) => {
    const level = Math.max(0, Math.min(1, value));
    settings.current.volume = level;
    setVolumeState(level);
    const session = engine.current;
    if (session)
      session.master.gain.setTargetAtTime(
        level,
        session.ctx.currentTime,
        0.025,
      );
  }, []);

  const bassEnergy = useCallback(() => {
    const session = engine.current;
    if (!session) return 0;
    session.analyser.getByteFrequencyData(session.spectrum);
    return (session.spectrum[0] + session.spectrum[1]) / 510;
  }, []);

  const playbackTime = useCallback(() => {
    if (spotifyId) {
      const clock = spotifyClock.current;
      if (clock?.id !== spotifyId) return { position: 0, duration: 0 };
      const position = Math.min(performance.now() - clock.origin, clock.duration);
      return { position: position / 1000, duration: clock.duration / 1000 };
    }
    const session = engine.current;
    if (!session?.duration || session.starting) return { position: 0, duration: 0 };
    const elapsed = session.sources.length ? Math.max(0, session.ctx.currentTime - session.started) : 0;
    return { position: (session.offset + elapsed) % session.duration, duration: session.duration };
  }, [spotifyId]);
  const togglePlayback = useCallback(() => play(), [play]);
  const hasOutput = volume > 0 && monitors.some(Boolean);
  const hasBacking = !songs[songIndex].directory || audibleChannels.some((on, i) => on && levels[i] > 0);
  return {
    windowSound,
    setWindowSound,
    status,
    speakerPlaying: status === "playing" && (Boolean(spotifyId) || (hasOutput && hasBacking)),
    channels,
    audibleChannels,
    bassEnergy,
    getSession,
    grid,
    monitors,
    toggleMonitor,
    levels,
    adjustLevel,
    volume,
    setVolume,
    toggleChannel,
    songs,
    songIndex,
    playbackTime,
    seek: (position) => play(0, position),
    pendingSpotify,
    spotifyRetry,
    spotifyController,
    spotifyClock,
    setSpotifyStatus: setStatus,
    selectSong: (index) => play(index - selection.current),
    playStems: () => {
      if (!songs[selection.current].directory) {
        const stems = songs.findIndex((song) => song.directory === "/studio");
        play(stems - selection.current);
      } else if (status === "paused") play();
    },
    song: songs[songIndex].title,
    skipSong: play,
    togglePlayback,
  };
}
