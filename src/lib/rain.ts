// 雨声只在首次点播时解码。独立的音频上下文可暂停并保留循环进度。
export function createRainLoop(
  audio: HTMLAudioElement,
  sync: (buffering: boolean) => void
) {
  if (typeof AudioContext === 'undefined') return audio;

  let context: AudioContext;
  let prepared: Promise<AudioBufferSourceNode> | undefined;
  let started = false;
  let paused = true;
  let request = 0;

  async function prepare() {
    const response = await fetch(audio.src);
    if (!response.ok) throw new Error(`Rain HTTP ${response.status}`);
    const buffer = await context.decodeAudioData(await response.arrayBuffer());
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    // 部分解码器会在 MP3 末尾补零，循环时跳过这段静音。
    const samples = buffer.getChannelData(0);
    let end = samples.length;
    while (end && Math.abs(samples[end - 1]) < 0.00001) end--;
    source.loopEnd = end / buffer.sampleRate;

    const gain = context.createGain();
    gain.gain.value = audio.volume;
    source.connect(gain).connect(context.destination);
    return source;
  }

  return {
    get paused() {
      return paused;
    },
    async play() {
      const id = ++request;
      context ??= new AudioContext();
      paused = false;
      sync(!started);
      try {
        // 在点击回调内恢复上下文，不等网络请求结束。
        const resumed = context.resume();
        prepared ??= prepare().catch((error) => {
          prepared = undefined;
          throw error;
        });
        const [source] = await Promise.all([prepared, resumed]);
        if (id !== request || started) return;
        source.start();
        started = true;
        sync(false);
      } catch (error) {
        if (id === request) throw error;
      }
    },
    pause() {
      if (paused) return;
      request++;
      paused = true;
      void context.suspend();
      sync(false);
    },
  };
}
