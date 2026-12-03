export type ProofFrameResult = {
  blob: Blob;
  proofHash: string;
  capturedAt: string;
  width: number;
  height: number;
  averageLuminance: number;
  luminanceVariance: number;
};

export class ProofFrameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProofFrameError";
  }
}

function luminance(red: number, green: number, blue: number): number {
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export async function inspectProofFrame(video: HTMLVideoElement): Promise<ProofFrameResult> {
  const width = video.videoWidth;
  const height = video.videoHeight;

  if (!width || !height || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    throw new ProofFrameError("Camera is still starting. Wait for the live preview, then try again.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    throw new ProofFrameError("This browser could not inspect the camera frame.");
  }

  context.drawImage(video, 0, 0, width, height);
  const frame = context.getImageData(0, 0, width, height);
  const pixels = frame.data;
  const totalPixels = width * height;
  const sampleStep = Math.max(1, Math.floor(totalPixels / 50000));
  let samples = 0;
  let sum = 0;
  let sumSquares = 0;
  let darkSamples = 0;
  let brightSamples = 0;

  for (let pixel = 0; pixel < totalPixels; pixel += sampleStep) {
    const offset = pixel * 4;
    const value = luminance(pixels[offset], pixels[offset + 1], pixels[offset + 2]);
    samples += 1;
    sum += value;
    sumSquares += value * value;
    if (value < 12) darkSamples += 1;
    if (value > 248) brightSamples += 1;
  }

  const averageLuminance = sum / samples;
  const luminanceVariance = Math.max(0, sumSquares / samples - averageLuminance ** 2);
  const darkRatio = darkSamples / samples;
  const brightRatio = brightSamples / samples;

  if (averageLuminance < 18 || darkRatio > 0.92) {
    throw new ProofFrameError("Camera lens appears covered. Take a clear live photo of your habit.");
  }

  if (averageLuminance > 245 || brightRatio > 0.92) {
    throw new ProofFrameError("The frame is overexposed. Move away from direct light and try again.");
  }

  if (luminanceVariance < 36) {
    throw new ProofFrameError("The image looks blank or too uniform. Include clear details from your habit.");
  }

  if (width < 240 || height < 240) {
    throw new ProofFrameError("The camera image is too small. Use a higher-resolution camera.");
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (value) => value ? resolve(value) : reject(new ProofFrameError("Could not encode the camera frame.")),
      "image/jpeg",
      0.84
    );
  });

  if (blob.size < 1024 || blob.size > 5 * 1024 * 1024) {
    throw new ProofFrameError("The image size is invalid. Retake the photo.");
  }

  if (!globalThis.crypto?.subtle) {
    throw new ProofFrameError("Secure proof hashing is unavailable. Open VOWLY over HTTPS and try again.");
  }

  const bytes = await blob.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  const proofHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");

  return {
    blob,
    proofHash,
    capturedAt: new Date().toISOString(),
    width,
    height,
    averageLuminance: Number(averageLuminance.toFixed(2)),
    luminanceVariance: Number(luminanceVariance.toFixed(2))
  };
}
