export type GraphicsCapabilities = {
  webgl2: boolean;
  webgpu: boolean;
  maxTextureSize: number;
  maxRenderbufferSize: number;
  maxVertexAttributes: number;
  maxPointSize: number;
};

type NavigatorWithGPU = Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } };

/** A non-invasive capability probe. It does not expose unmasked GPU vendor strings. */
export async function probeGraphicsCapabilities(): Promise<GraphicsCapabilities> {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
  const webgpu = Boolean((navigator as NavigatorWithGPU).gpu);
  if (!gl) {
    return { webgl2: false, webgpu, maxTextureSize: 0, maxRenderbufferSize: 0, maxVertexAttributes: 0, maxPointSize: 0 };
  }
  const pointRange = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array;
  const result = {
    webgl2: true,
    webgpu,
    maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
    maxVertexAttributes: gl.getParameter(gl.MAX_VERTEX_ATTRIBS) as number,
    maxPointSize: pointRange[1] ?? 1,
  };
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return result;
}