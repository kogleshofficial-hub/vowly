export type PixelQualityResult = {
  passed: boolean;
  message?: string;
  width: number;
  height: number;
  averageLuminance: number;
  luminanceVariance: number;
  edgeEnergy: number;
  darkPixelRatio: number;
  brightPixelRatio: number;
  qualityScore: number;
};

export type ProofFrameResult = {
  blob: Blob;
  proofHash: string;
  capturedAt: string;
  width: number;
  height: number;
  averageLuminance: number;
  luminanceVariance: number;
  edgeEnergy: number;
  qualityScore: number;
};

export class SmartVerifyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SmartVerifyError";
  }
}

// Shared pure function: used in the browser Canvas path and again after the
// server decodes the uploaded JPEG. It checks image quality, not habit truth.
export function analyzePixelBuffer(
  rgba: ArrayLike<number>,
  width: number,
  height: number
): PixelQualityResult {
  const coveredOrBlankMessage = "Lens covered or too dark. Take a clear photo of your habit.";

  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    return {
      passed: false,
      message: "The camera frame has invalid dimensions. Try again.",
      width,
      height,
      averageLuminance: 0,
      luminanceVariance: 0,
      edgeEnergy: 0,
      darkPixelRatio: 1,
      brightPixelRatio: 0,
      qualityScore: 0
    };
  }

  if (rgba.length < width * height * 4) {
    return {
      passed: false,
      message: "The camera frame could not be read. Try again.",
      width,
      height,
      averageLuminance: 0,
      luminanceVariance: 0,
      edgeEnergy: 0,
      darkPixelRatio: 1,
      brightPixelRatio: 0,
      qualityScore: 0
    };
  }

  const stride = Math.max(1, Math.ceil(Math.max(width, height) / 256));
  const columns = Math.ceil(width / stride);
  const rows = Math.ceil(height / stride);
  const luminanceGrid = new Float32Array(columns * rows);

  let sampleCount = 0;
  let sum = 0;
  let sumSquares = 0;
  let darkCount = 0;
  let brightCount = 0;
  let minimum = 255;
  let maximum = 0;

  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      const offset = (y * width + x) * 4;
      const red = Number(rgba[offset] ?? 0);
      const green = Number(rgba[offset + 1] ?? 0);
      const blue = Number(rgba[offset + 2] ?? 0);
      const value = 0.2126 * red + 0.7152 * green + 0.0722 * blue;

      const gridX = Math.floor(x / stride);
      const gridY = Math.floor(y / stride);
      luminanceGrid[gridY * columns + gridX] = value;

      sampleCount += 1;
      sum += value;
      sumSquares += value * value;
      minimum = Math.min(minimum, value);
      maximum = Math.max(maximum, value);
      if (value < 12) darkCount += 1;
      if (value > 248) brightCount += 1;
    }
  }

  const averageLuminance = sum / sampleCount;
  const luminanceVariance = Math.max(0, sumSquares / sampleCount - averageLuminance ** 2);
  const darkPixelRatio = darkCount / sampleCount;
  const brightPixelRatio = brightCount / sampleCount;

  let edgeTotal = 0;
  let edgeCount = 0;

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const current = luminanceGrid[y * columns + x];
      if (x > 0) {
        edgeTotal += Math.abs(current - luminanceGrid[y * columns + x - 1]);
        edgeCount += 1;
      }
      if (y > 0) {
        edgeTotal += Math.abs(current - luminanceGrid[(y - 1) * columns + x]);
        edgeCount += 1;
      }
    }
  }

  const edgeEnergy = edgeCount > 0 ? edgeTotal / edgeCount : 0;
  const varianceScore = Math.min(55, (Math.sqrt(luminanceVariance) / 24) * 55);
  const edgeScore = Math.min(45, (edgeEnergy / 18) * 45);
  const qualityScore = Math.max(0, Math.min(100, varianceScore + edgeScore));

  let message: string | undefined;

  if (averageLuminance < 18 || darkPixelRatio > 0.92) {
    message = coveredOrBlankMessage;
  } else if (luminanceVariance < 36 || maximum - minimum < 18 || edgeEnergy < 0.45) {
    message = coveredOrBlankMessage;
  } else if (averageLuminance > 245 || brightPixelRatio > 0.92) {
    message = "The frame is overexposed. Move away from direct light and try again.";
  }

  return {
    passed: message === undefined,
    message,
    width,
    height,
    averageLuminance: Number(averageLuminance.toFixed(2)),
    luminanceVariance: Number(luminanceVariance.toFixed(2)),
    edgeEnergy: Number(edgeEnergy.toFixed(2)),
    darkPixelRatio: Number(darkPixelRatio.toFixed(4)),
    brightPixelRatio: Number(brightPixelRatio.toFixed(4)),
    qualityScore: Number(qualityScore.toFixed(2))
  };
}

export async function inspectLiveCameraFrame(video: HTMLVideoElement): Promise<ProofFrameResult> {
  const width = video.videoWidth;
  const height = video.videoHeight;

  if (!width || !height || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    throw new SmartVerifyError("Camera is still starting. Wait for the live preview, then try again.");
  }
  if (width < 240 || height < 240) {
    throw new SmartVerifyError("The camera image is too small. Use a higher-resolution camera.");
  }

  // Analyze a small canvas to keep getImageData fast on mobile devices.
  const analysisCanvas = document.createElement("canvas");
  analysisCanvas.width = 128;
  analysisCanvas.height = 128;
  const analysisContext = analysisCanvas.getContext("2d", { willReadFrequently: true });
  if (!analysisContext) {
    throw new SmartVerifyError("This browser could not inspect the camera frame.");
  }

  analysisContext.drawImage(video, 0, 0, analysisCanvas.width, analysisCanvas.height);
  const sampledPixels = analysisContext.getImageData(0, 0, analysisCanvas.width, analysisCanvas.height);
  const quality = analyzePixelBuffer(sampledPixels.data, analysisCanvas.width, analysisCanvas.height);

  if (!quality.passed) {
    throw new SmartVerifyError(quality.message ?? "The camera image did not pass the quality check. Retake it.");
  }

  // Preserve the original camera resolution for upload after the quality gate.
  const captureCanvas = document.createElement("canvas");
  captureCanvas.width = width;
  captureCanvas.height = height;
  const captureContext = captureCanvas.getContext("2d");
  if (!captureContext) {
    throw new SmartVerifyError("This browser could not capture the camera frame.");
  }
  captureContext.drawImage(video, 0, 0, width, height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    captureCanvas.toBlob(
      (value) => value
        ? resolve(value)
        : reject(new SmartVerifyError("Could not encode the camera frame.")),
      "image/jpeg",
      0.84
    );
  });

  if (blob.size < 1024 || blob.size > 5 * 1024 * 1024) {
    throw new SmartVerifyError("The image size is invalid. Retake the photo.");
  }

  if (!globalThis.crypto?.subtle) {
    throw new SmartVerifyError("Secure proof hashing is unavailable. Open VOWLY over HTTPS and try again.");
  }

  const imageBytes = await blob.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest("SHA-256", imageBytes);
  const proofHash = Array.from(
    new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, "0")
  ).join("");

  return {
    blob,
    proofHash,
    capturedAt: new Date().toISOString(),
    width,
    height,
    averageLuminance: quality.averageLuminance,
    luminanceVariance: quality.luminanceVariance,
    edgeEnergy: quality.edgeEnergy,
    qualityScore: quality.qualityScore
  };
}
