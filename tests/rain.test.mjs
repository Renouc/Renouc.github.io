import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRainLoop } from '../src/lib/rain.ts';

test('没有 Web Audio 时沿用原生雨声播放器', () => {
  const audio = {};
  assert.equal(
    createRainLoop(audio, () => {}),
    audio
  );
});

test('雨声可重试，缓冲时暂停不抢播，恢复时复用同一个循环声源', async (t) => {
  const started = t.mock.fn();
  const gain = { gain: {}, connect() {} };
  const source = { start: started, connect: () => gain };
  const suspended = t.mock.fn();
  globalThis.AudioContext = class {
    resume() {}
    suspend = suspended;
    createGain = () => gain;
    createBufferSource = () => source;
    decodeAudioData = () => ({
      sampleRate: 4,
      getChannelData: () => new Float32Array([0.3, -0.1, 0.2, 0.1, 0, 0]),
    });
  };
  t.after(() => delete globalThis.AudioContext);
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('rain')
  );
  fetch.mock.mockImplementationOnce(
    async () => new Response(null, { status: 503 })
  );
  const sync = t.mock.fn();
  const player = createRainLoop({ src: '/rain.mp3', volume: 0.56 }, sync);
  assert.equal(fetch.mock.callCount(), 0);
  await assert.rejects(player.play(), /503/);
  player.pause();
  const pending = player.play();
  player.pause();
  await pending;
  assert.equal(player.paused, true);
  assert.equal(started.mock.callCount(), 0);
  await player.play();
  assert.equal(source.loop, true);
  assert.equal(source.loopEnd, 1);
  assert.equal(gain.gain.value, 0.56);
  player.pause();
  await player.play();
  assert.equal(player.paused, false);
  assert.equal(started.mock.callCount(), 1);
  assert.equal(fetch.mock.callCount(), 2);
  assert.ok(suspended.mock.callCount() > 0);
});
