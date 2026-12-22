export type RenderQuality = 'cinematic' | 'balanced';

export interface RenderSize {
  width: number;
  height: number;
  scale: number;
}

const QUALITY_LIMITS: Record<RenderQuality, { width: number; height: number; scale: number }> = {
  cinematic: { width: 3840, height: 2160, scale: 2 },
  balanced: { width: 1920, height: 1080, scale: 1.0 },
};

/**
 * Calculates a uniform render scale while respecting both the selected
 * quality target and the active GPU's hard WebGL dimension limit.
 *
 * The returned dimensions are drawing-buffer pixels, not CSS pixels.
 */
export function calculateRenderSize(
  viewportWidth: number,
  viewportHeight: number,
  maxGpuDimension: number,
  quality: RenderQuality,
): RenderSize {
  const width = Math.max(1, Math.floor(Number.isFinite(viewportWidth) ? viewportWidth : 1));
  const height = Math.max(1, Math.floor(Number.isFinite(viewportHeight) ? viewportHeight : 1));
  const gpuLimit = Math.max(
    1,
    Math.floor(Number.isFinite(maxGpuDimension) && maxGpuDimension > 0 ? maxGpuDimension : 1),
  );
  const limits = QUALITY_LIMITS[quality];

  const maxWidth = Math.min(limits.width, gpuLimit);
  const maxHeight = Math.min(limits.height, gpuLimit);
  const scale = Math.min(
    limits.scale,
    maxWidth / width,
    maxHeight / height,
  );

  return {
    width: Math.max(1, Math.min(maxWidth, Math.floor(width * scale))),
    height: Math.max(1, Math.min(maxHeight, Math.floor(height * scale))),
    scale,
  };
}
