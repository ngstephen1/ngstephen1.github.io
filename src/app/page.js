import StudioHome from "@/components/studio/StudioHome";
import { DuetAudio } from "@/components/studio/duetAudio";
import { initialChord, tuning } from "@/components/studio/duetMusic";
import { bindGuitarPicking, deskGuitarLayout, locateDeskString } from "@/components/studio/guitarPicking";
import { initialStudioVolume, listenBeforeHydration } from "@/components/studio/studioStartup";

const desk = {
  volume: initialStudioVolume,
  layout: deskGuitarLayout,
  pitches: tuning.map((pitch, string) => pitch + initialChord.shape[string]),
};
const firstInstruments = `(${listenBeforeHydration})(${DuetAudio}, ${bindGuitarPicking}, ${locateDeskString}, ${JSON.stringify(desk)});`;

export default function Home() {
  return (
    <>
      <StudioHome />
      <script dangerouslySetInnerHTML={{ __html: firstInstruments }} />
    </>
  );
}
