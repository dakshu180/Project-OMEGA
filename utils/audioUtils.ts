
import { Blob as GenAIBlob } from "@google/genai";

export function base64ToBytes(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  // 1. Sanitize inputs
  if (numChannels < 1) numChannels = 1;
  if (!data || data.byteLength === 0) {
    // Return a silent 1-sample buffer to avoid errors
    return ctx.createBuffer(numChannels, 1, sampleRate);
  }

  // 2. Alignment and Int16 conversion
  // We need to ensure the byte buffer is compatible with Int16Array (even byte offset and even length).
  // The safest way (and fast enough for chunks) is to copy to a new aligned buffer if there's any doubt.
  let dataInt16: Int16Array;
  
  try {
    if (data.byteOffset % 2 !== 0 || data.byteLength % 2 !== 0) {
      const len = data.byteLength - (data.byteLength % 2);
      const aligned = new Uint8Array(len);
      aligned.set(data.subarray(0, len));
      dataInt16 = new Int16Array(aligned.buffer);
    } else {
      dataInt16 = new Int16Array(data.buffer, data.byteOffset, data.byteLength / 2);
    }
  } catch (e) {
    // Fallback if view creation fails
    return ctx.createBuffer(numChannels, 1, sampleRate);
  }

  // 3. Calculate frame count
  const frameCount = Math.floor(dataInt16.length / numChannels);
  
  // CreateBuffer throws IndexSizeError if length is 0
  if (frameCount === 0) {
    return ctx.createBuffer(numChannels, 1, sampleRate);
  }

  // 4. Create AudioBuffer
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  // 5. Copy data to channels
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      // Interleaved data: [L, R, L, R...] for stereo
      const srcIndex = i * numChannels + channel;
      if (srcIndex < dataInt16.length) {
          // Convert Int16 to Float32 (-1.0 to 1.0)
          channelData[i] = dataInt16[srcIndex] / 32768.0;
      }
    }
  }

  return buffer;
}

export function createPCM16Blob(data: Float32Array): GenAIBlob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    const s = Math.max(-1, Math.min(1, data[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  return {
    data: bytesToBase64(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64data = reader.result as string;
      resolve(base64data.split(',')[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
