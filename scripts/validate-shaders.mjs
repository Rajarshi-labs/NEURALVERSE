import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = process.cwd();
const temporaryDirectory = mkdtempSync(join(tmpdir(), 'neuralverse-glsl-'));
const tick = String.fromCharCode(96);

const threeVertexPreamble = `precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;
`;

function extractNamedShader(file, name) {
  const source = readFileSync(resolve(root, file), 'utf8');
  const marker = `const ${name} = ${tick}`;
  const start = source.indexOf(marker);
  if (start < 0) throw new Error(`Shader ${name} was not found in ${file}`);
  const contentStart = start + marker.length;
  const end = source.indexOf(`${tick};`, contentStart);
  if (end < 0) throw new Error(`Shader ${name} has no closing template delimiter`);
  return source.slice(contentStart, end);
}

function extractInlineShaders(file) {
  const source = readFileSync(resolve(root, file), 'utf8');
  const collect = (label) => {
    const values = [];
    const marker = `${label}: ${tick}`;
    let cursor = 0;
    while (true) {
      const start = source.indexOf(marker, cursor);
      if (start < 0) break;
      const contentStart = start + marker.length;
      const end = source.indexOf(tick, contentStart);
      if (end < 0) throw new Error(`Unterminated inline ${label} shader in ${file}`);
      values.push(source.slice(contentStart, end));
      cursor = end + 1;
    }
    return values;
  };

  const vertices = collect('vertexShader');
  const fragments = collect('fragmentShader');
  if (vertices.length !== fragments.length || vertices.length === 0) {
    throw new Error(`Expected paired inline vertex/fragment shaders in ${file}`);
  }
  return vertices.map((vertex, index) => ({
    name: `SpacetimeExperience inline pass ${index + 1}`,
    vertex,
    fragment: fragments[index],
    version: 100,
    preamble: threeVertexPreamble,
    fragmentPreamble: 'precision highp float;\n',
  }));
}

const namedPrograms = [
  {
    name: 'Hypersphere volume',
    file: 'src/spacetime/TesseractWorld.ts',
    vertex: 'sphereVertexShader',
    fragment: 'sphereFragmentShader',
    version: 100,
    preamble: threeVertexPreamble,
  },
  {
    name: 'Hypersphere aura',
    file: 'src/spacetime/TesseractWorld.ts',
    vertex: 'auraVertexShader',
    fragment: 'auraFragmentShader',
    version: 100,
    preamble: threeVertexPreamble,
  },
  {
    name: 'Procedural nebula',
    file: 'src/spacetime/TesseractWorld.ts',
    vertex: 'nebulaVertexShader',
    fragment: 'nebulaFragmentShader',
    version: 100,
    preamble: threeVertexPreamble,
  },
  {
    name: 'Volumetric light shaft',
    file: 'src/spacetime/TesseractWorld.ts',
    vertex: 'beamVertexShader',
    fragment: 'beamFragmentShader',
    version: 100,
    preamble: threeVertexPreamble,
  },
  {
    name: 'Schwarzschild reference ray tracer',
    file: 'src/spacetime/SchwarzschildShader.ts',
    vertex: 'schwarzschildVertexShader',
    fragment: 'schwarzschildFragmentShader',
    version: 300,
    preamble: '',
  },
  {
    name: 'Kerr relativistic ray tracer',
    file: 'src/spacetime/KerrShader.ts',
    vertex: 'kerrVertexShader',
    fragment: 'kerrFragmentShader',
    version: 300,
    preamble: '',
  },
];

const programs = namedPrograms.map((program) => ({
  name: program.name,
  vertex: extractNamedShader(program.file, program.vertex),
  fragment: extractNamedShader(program.file, program.fragment),
  version: program.version,
  preamble: program.preamble,
})).concat(extractInlineShaders('src/spacetime/SpacetimeExperience.tsx'));

let failures = 0;
try {
  for (const [index, program] of programs.entries()) {
    const versionHeader = program.version === 300 ? '#version 300 es\n' : '#version 100\n';
    const vertexPath = join(temporaryDirectory, `program-${index}.vert`);
    const fragmentPath = join(temporaryDirectory, `program-${index}.frag`);
    writeFileSync(vertexPath, versionHeader + program.preamble + program.vertex);
    writeFileSync(fragmentPath, versionHeader + (program.fragmentPreamble ?? '') + program.fragment);

    try {
      const output = execFileSync('glslangValidator', ['-l', vertexPath, fragmentPath], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      process.stdout.write(`✓ ${program.name}\n`);
      if (output.trim()) process.stdout.write(output);
    } catch (error) {
      failures += 1;
      process.stderr.write(`✗ ${program.name}\n`);
      process.stderr.write(error.stdout?.toString() ?? '');
      process.stderr.write(error.stderr?.toString() ?? error.message);
    }
  }
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}

if (failures > 0) {
  process.stderr.write(`\n${failures} GLSL program(s) failed validation.\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`\nValidated ${programs.length} GLSL program pairs.\n`);
}
