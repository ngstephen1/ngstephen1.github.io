// Preserve the stereo image while letting either physical monitor be muted.
export function monitorOutput(ctx, source, enabled) {
  const split = ctx.createChannelSplitter(2);
  const merge = ctx.createChannelMerger(2);
  source.channelCount = 2;
  source.channelCountMode = "explicit";
  source.connect(split);
  const gains = enabled.map((on, i) => {
    const gain = ctx.createGain();
    gain.gain.value = Number(on);
    split.connect(gain, i);
    gain.connect(merge, 0, i);
    return gain;
  });
  merge.connect(ctx.destination);
  return gains;
}
