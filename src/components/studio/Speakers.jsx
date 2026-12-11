"use client";

import SpotifyTrack from "./SpotifyTrack";
import { useEffect, useRef, useState } from "react";

function StudioTrackCard({ mix, playback, glyph, open }) {
  const { playbackTime, status } = mix;
  const [time, setTime] = useState(playbackTime);
  useEffect(() => {
    setTime(playbackTime());
    if (!open || status !== "playing") return;
    const interval = setInterval(() => setTime(playbackTime()), 200);
    return () => clearInterval(interval);
  }, [open, status, playbackTime]);
  const remaining = Math.ceil(time.duration - time.position);
  return (
    <div className="studio-track-card">
      <span className="studio-track-cover" aria-hidden="true"
        style={{ backgroundImage: `url(${mix.songs[mix.songIndex].cover})` }} />
      <div className="studio-track-info">
        <strong>{mix.song}</strong>
        <small>{mix.songs[mix.songIndex].artist || "Studio instrumental"}</small>
        <div className="studio-track-time">
          <input type="range" aria-label={mix.song + " playback position"} min="0"
            max={time.duration} step="0.1" value={time.position}
            disabled={!time.duration || status === "loading"}
            onChange={(event) => {
              const position = Number(event.target.value);
              mix.seek(position);
              setTime({ ...time, position });
            }} />
          <span>−{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</span>
        </div>
      </div>
      <button className="studio-track-play" aria-label={playback} onClick={mix.togglePlayback}>{glyph}</button>
    </div>
  );
}

export default function Speakers({ mix, playback, note }) {
  const remote = useRef(null);
  const [open, setOpen] = useState(false);
  const hasCover = Boolean(mix.songs[mix.songIndex].cover);
  const spotify = mix.songs[mix.songIndex].spotify;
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
            onClick={i ? () => { remote.current.showModal(); setOpen(true); } : mix.togglePlayback}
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
        onClose={() => setOpen(false)}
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
          {hasCover && <StudioTrackCard key={mix.song} mix={mix} playback={playback} glyph={glyph} open={open} />}
          {spotify && <SpotifyTrack key={spotify + mix.spotifyRetry} id={spotify}
            controller={mix.spotifyController} clock={mix.spotifyClock} pending={mix.pendingSpotify} onStatus={mix.setSpotifyStatus} />}
          <div className="speaker-transport">
            <button aria-label="Previous song" onClick={() => mix.skipSong(-1)}>
              ◂◂
            </button>
            {!hasCover && <button aria-label={playback} onClick={mix.togglePlayback}>
              {glyph}
            </button>}
            <button aria-label="Next song" onClick={() => mix.skipSong(1)}>
              ▸▸
            </button>
          </div>
          {!spotify && (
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
          <label className="speaker-window-sound">
            <input type="checkbox" checked={mix.windowSound}
              onChange={event => mix.setWindowSound(event.target.checked)} />
            Ocean &amp; wind
          </label>
        </div>
      </dialog>
    </>
  );
}
