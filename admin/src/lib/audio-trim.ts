import { PlainError } from '@/lib/error-message'

const SILENCE_THRESHOLD = 0.01
const WINDOW_MS = 30
const SAMPLE_RATE = 48_000

/** Mix all channels into a mono WAV of 16 bits. */
function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = 1
  const sampleRate = buffer.sampleRate
  const format = 1
  const bitDepth = 16
  const bytesPerSample = bitDepth / 8
  const blockAlign = numChannels * bytesPerSample
  const dataLen = buffer.length * blockAlign
  const bufferSize = 44 + dataLen
  const arrayBuffer = new ArrayBuffer(bufferSize)
  const view = new DataView(arrayBuffer)
  let offset = 0

  const write = (str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset++, str.charCodeAt(i))
  }
  write('RIFF')
  view.setUint32(offset, bufferSize - 8, true)
  offset += 4
  write('WAVE')
  write('fmt ')
  view.setUint32(offset, 16, true)
  offset += 4
  view.setUint16(offset, format, true)
  offset += 2
  view.setUint16(offset, numChannels, true)
  offset += 2
  view.setUint32(offset, sampleRate, true)
  offset += 4
  view.setUint32(offset, sampleRate * blockAlign, true)
  offset += 4
  view.setUint16(offset, blockAlign, true)
  offset += 2
  view.setUint16(offset, bitDepth, true)
  offset += 2
  write('data')
  view.setUint32(offset, dataLen, true)
  offset += 4

  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c))
  for (let i = 0; i < buffer.length; i++) {
    let s = 0
    for (const channel of channels) s += channel[i]
    s /= channels.length
    const sample = Math.max(-1, Math.min(1, s))
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
    offset += 2
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' })
}

/** Decode at a fixed rate: an AudioContext takes the rate of the sound card, and a WAV at 192 kHz is 4 times larger. */
async function decodeAudio(blob: Blob): Promise<AudioBuffer> {
  const bytes = await blob.arrayBuffer()
  try {
    return await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(bytes)
  } catch (err) {
    console.error(err)
    throw new PlainError(
      'This browser cannot read this audio file. Nothing was saved. Try again in Chrome, or use an MP3, WAV or M4A (AAC) file.'
    )
  }
}

/** Convert any recording that this browser can decode to WAV, which every iPhone plays. */
export async function convertToWav(blob: Blob): Promise<Blob> {
  return audioBufferToWav(await decodeAudio(blob))
}

/**
 * Trim silence from the start and end of a recording. Returns a WAV, or the recording
 * itself when it is too quiet to find where the sound starts.
 */
export async function trimSilence(blob: Blob): Promise<Blob> {
  const audioBuffer = await decodeAudio(blob)

  const channelData = audioBuffer.getChannelData(0)
  const sampleRate = audioBuffer.sampleRate
  const numSamples = channelData.length
  const windowSize = Math.floor((sampleRate * WINDOW_MS) / 1000)
  let startIdx = 0
  let endIdx = numSamples - 1

  for (let i = 0; i < numSamples - windowSize; i += Math.floor(windowSize / 2)) {
    let sum = 0
    for (let j = 0; j < windowSize; j++) sum += channelData[i + j] ** 2
    if (Math.sqrt(sum / windowSize) > SILENCE_THRESHOLD) {
      startIdx = Math.max(0, i - windowSize)
      break
    }
    startIdx = i + windowSize
  }

  for (let i = numSamples - 1; i >= windowSize; i -= Math.floor(windowSize / 2)) {
    let sum = 0
    for (let j = 0; j < windowSize; j++) sum += channelData[Math.max(0, i - j)] ** 2
    if (Math.sqrt(sum / windowSize) > SILENCE_THRESHOLD) {
      endIdx = Math.min(numSamples - 1, i + windowSize)
      break
    }
    endIdx = i - windowSize
  }

  if (startIdx >= endIdx) return blob

  const duration = (endIdx - startIdx) / sampleRate
  const offlineCtx = new OfflineAudioContext(1, Math.ceil(duration * sampleRate), sampleRate)
  const source = offlineCtx.createBufferSource()
  source.buffer = audioBuffer
  source.connect(offlineCtx.destination)
  source.start(0, startIdx / sampleRate, duration)

  const trimmedBuffer = await offlineCtx.startRendering()
  return audioBufferToWav(trimmedBuffer)
}
