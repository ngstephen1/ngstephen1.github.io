import StudioHome from "@/components/studio/StudioHome";
import {
  createPianoOscillator,
  initialStudioVolume,
  listenBeforeHydration,
} from "@/components/studio/pianoStartup";

const firstPianoClick = `(${listenBeforeHydration})(${createPianoOscillator}, ${initialStudioVolume});`;

export default function Home() {
  return (
    <>
      <StudioHome />
      <script dangerouslySetInnerHTML={{ __html: firstPianoClick }} />
    </>
  );
}
