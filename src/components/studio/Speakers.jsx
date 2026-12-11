"use client";

import { useEffect, useRef } from "react";

export default function Speakers({ mix, playback, note }) {
  const remote = useRef(null);
  useEffect(() => {
    if (mix.video && !remote.current.open) remote.current.showModal();
  }, [mix.video]);
  const playing = mix.status === "playing";
  const glyph = playing ? "Ⅱ" : mix.status === "loading" ? "…" : "▶";
  return (
    <>
      {[0, 1].map((i) => (
        <div
          key={i}
          className={"monitor-face monitor-" + (i ? "right" : "left")}
          data-powered={Boolean(playing || note) && mix.monitors[i]}
        >
          <i className="monitor-trim" aria-hidden="true" />
          {note && mix.monitors[i] && (
            <i
              key={note.id}
              className="monitor-reflection"
              data-role={note.role}
              aria-hidden="true"
            />
          )}
          <button
            className="monitor-hit"
            aria-label={i ? "Open speaker controls" : playback + " on speakers"}
            title={i ? "Speaker controls" : playback}
            onClick={i ? () => remote.current.showModal() : mix.togglePlayback}
          />
          <div className="monitor-panel">
            <i aria-hidden="true" />
            {i ? (
              <>
                <button
                  aria-label="Previous song"
                  title="Previous song"
                  onClick={() => mix.skipSong(-1)}
                >
                  ◂◂
                </button>
                <button
                  aria-label="Next song"
                  title="Next song"
                  onClick={() => mix.skipSong(1)}
                >
                  ▸▸
                </button>
              </>
            ) : (
              <button
                aria-label={playback + " on left cabinet"}
                title={playback}
                onClick={mix.togglePlayback}
              >
                {glyph}
              </button>
            )}
          </div>
        </div>
      ))}
      <dialog
        ref={remote}
        className="speaker-remote"
        aria-label="Speaker controls"
        onClose={mix.closeVideo}
        onClick={(e) => {
          if (e.target === e.currentTarget) remote.current.close();
        }}
      >
        <div className="speaker-deck">
          <button
            className="speaker-close"
            aria-label="Close speaker controls"
            onClick={() => remote.current.close()}
          >
            ×
          </button>
          <small>Studio monitors</small>
          <h2 aria-live="polite">{mix.song}</h2>
          <label className="speaker-playlist">
            Playlist
            <select value={mix.songIndex} onChange={(event) => mix.selectSong(Number(event.target.value))}>
              {mix.songs.map((song, index) => (
                <option key={song.title} value={index}>
                  {song.title}{song.artist && ` — ${song.artist}`}
                </option>
              ))}
            </select>
          </label>
          {mix.video && (
            <div className="speaker-video">
              <iframe key={mix.video} title={mix.song} allow="autoplay; encrypted-media; fullscreen"
                src={`https://www.youtube-nocookie.com/embed/${mix.video}?autoplay=1&playsinline=1`}
                referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
              <a href={`https://www.youtube.com/watch?v=${mix.video}`} target="_blank" rel="noreferrer">Watch on YouTube ↗</a>
            </div>
          )}
          <div className="speaker-transport">
            <button aria-label="Previous song" onClick={() => mix.skipSong(-1)}>
              ◂◂
            </button>
            {!mix.video && <button aria-label={playback} onClick={mix.togglePlayback}>
              {glyph}
            </button>}
            <button aria-label="Next song" onClick={() => mix.skipSong(1)}>
              ▸▸
            </button>
          </div>
          {!mix.songs[mix.songIndex].video && (
            <>
              <label>
                Volume{" "}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(mix.volume * 100)}
                  onChange={(e) => mix.setVolume(Number(e.target.value) / 100)}
                />
              </label>
              <div className="speaker-outputs">
                {["Left", "Right"].map((side, i) => (
                  <button
                    key={side}
                    aria-pressed={mix.monitors[i]}
                    onClick={() => mix.toggleMonitor(i)}
                  >
                    {side} · {mix.monitors[i] ? "on" : "muted"}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
