/**
 * Shared client-side HTML5 Canvas video exporter:
 * - Probes WebCodecs H.264 profiles and muxes MP4 via `mp4-muxer`
 * - Gracefully falls back to `MediaRecorder` (.webm) when WebCodecs is unavailable
 * - Provides safe Blob download helper with deferred object URL revocation
 */

import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

export function isWebCodecsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof VideoEncoder !== 'undefined' &&
    typeof VideoFrame !== 'undefined'
  );
}

export async function findSupportedAvcCodec(
  width: number,
  height: number,
  bitrate: number,
  fps: number
): Promise<string | null> {
  if (!isWebCodecsSupported()) return null;
  const candidates = ['avc1.4d002a', 'avc1.640028', 'avc1.42001f', 'avc1.42E01E'];
  for (const codec of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
      });
      if (support.supported) return codec;
    } catch {
      // Try next profile
    }
  }
  return null;
}

export interface CanvasVideoExportConfig {
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  bitrate: number;
  preferAlphaWebm?: boolean;
  renderFrame: (ctx: CanvasRenderingContext2D, timeSec: number) => void;
  onProgress: (frame: number, totalFrames: number) => void;
}

export async function exportCanvasVideo({
  width,
  height,
  fps,
  durationSec,
  bitrate,
  preferAlphaWebm = false,
  renderFrame,
  onProgress,
}: CanvasVideoExportConfig): Promise<{ blob: Blob; ext: 'mp4' | 'webm'; mimeType: string }> {
  const totalFrames = Math.max(1, Math.round(durationSec * fps));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize offscreen 2D canvas.');
  }

  const avcCodec = preferAlphaWebm
    ? null
    : await findSupportedAvcCodec(width, height, bitrate, fps);

  if (avcCodec) {
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width,
        height,
        frameRate: fps,
      },
      fastStart: 'in-memory',
    });

    let encoderError: Error | null = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => {
        muxer.addVideoChunk(chunk, meta);
      },
      error: (err) => {
        encoderError = err instanceof Error ? err : new Error(String(err));
      },
    });

    encoder.configure({
      codec: avcCodec,
      width,
      height,
      bitrate,
      framerate: fps,
    });

    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let i = 0; i < totalFrames; i += 1) {
      if (encoderError) throw encoderError;
      renderFrame(ctx, i / fps);

      const frame = new VideoFrame(canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();

      onProgress(i + 1, totalFrames);
      if (i % 4 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    await encoder.flush();
    encoder.close();
    muxer.finalize();

    return {
      blob: new Blob([target.buffer], { type: 'video/mp4' }),
      ext: 'mp4',
      mimeType: 'video/mp4',
    };
  }

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Neither WebCodecs nor MediaRecorder is supported in this browser.');
  }

  const stream = canvas.captureStream(fps);
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start();
  const intervalMs = 1000 / fps;
  for (let i = 0; i < totalFrames; i += 1) {
    renderFrame(ctx, i / fps);
    onProgress(i + 1, totalFrames);
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  recorder.stop();
  const blob = await donePromise;
  return { blob, ext: 'webm', mimeType };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
