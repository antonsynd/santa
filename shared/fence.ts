/** Parts of three.js that load files, play sound or lead to the browser's own objects. Elf-made effects never see them. */
export const HIDDEN = /Loader$|LoadingManager$|Audio|Renderer$|^(VideoTexture|VideoFrameTexture|HTMLTexture|ImageUtils|Cache|PropertyBinding|PropertyMixer|AnimationMixer|AnimationObjectGroup|createCanvasElement|createElementNS)$/;
