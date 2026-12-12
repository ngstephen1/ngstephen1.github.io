import StudioHome from "@/components/studio/StudioHome";
import { bindPiano } from "@/components/studio/pianoPlaying";
import { DuetAudio } from "@/components/studio/duetAudio";
import { initialChord, tuning } from "@/components/studio/duetMusic";
import { bindGuitarPicking, deskGuitarLayout, locateDeskString } from "@/components/studio/guitarPicking";
import { initialStudioVolume, listenBeforeHydration } from "@/components/studio/studioStartup";

const desk = {
  volume: initialStudioVolume,
  layout: deskGuitarLayout,
  pitches: tuning.map((pitch, string) => pitch + initialChord.shape[string]),
};
const firstInstruments = `(${listenBeforeHydration})(${DuetAudio}, ${bindPiano}, ${bindGuitarPicking}, ${locateDeskString}, ${JSON.stringify(desk)});`;

export default function Home() {
  return (
    <>
      <link rel="preconnect" href="https://open.spotify.com" />
      <link rel="preload" as="script" href="https://open.spotify.com/embed/iframe-api/v1" />
      <StudioHome />
      <script dangerouslySetInnerHTML={{ __html: firstInstruments }} />
    </>
  );
}
