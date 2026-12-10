// Texturas da arte do destaque: retícula de impressão, guilhoché de credencial, feixes de luz e grão.
// Tudo determinístico (sem Math.random), para o servidor e o navegador desenharem igual.

type HalftoneOptions = {
  columns: number;
  rows: number;
  spacing: number;
  maxRadius: number;
  // Ponto de onde a retícula nasce (0 a 1 da largura/altura) e até onde vai sumindo.
  originX: number;
  originY: number;
  reach: number;
};

// Retícula de verdade: o raio do ponto diminui com a distância da origem, num só <path>.
function halftonePath({
  columns,
  rows,
  spacing,
  maxRadius,
  originX,
  originY,
  reach,
}: HalftoneOptions) {
  const width = (columns - 1) * spacing;
  const height = (rows - 1) * spacing;
  const diagonal = Math.hypot(width, height);
  const segments: string[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = column * spacing + (row % 2 ? spacing / 2 : 0);
      const y = row * spacing;
      const distance = Math.hypot(x - originX * width, y - originY * height) / diagonal;
      const radius = maxRadius * (1 - distance / reach);
      if (radius < 0.35) continue;
      const rounded = Math.round(radius * 100) / 100;
      segments.push(
        `M${x - rounded} ${y}a${rounded} ${rounded} 0 1 0 ${rounded * 2} 0a${rounded} ${rounded} 0 1 0 ${-rounded * 2} 0`,
      );
    }
  }
  return { d: segments.join(''), width: width + spacing, height };
}

export function Halftone({
  className = '',
  columns = 34,
  rows = 22,
  spacing = 10,
  maxRadius = 3.4,
  originX = 0,
  originY = 1,
  reach = 0.75,
}: Partial<HalftoneOptions> & { className?: string }) {
  const shape = halftonePath({ columns, rows, spacing, maxRadius, originX, originY, reach });
  return (
    <svg
      viewBox={`${-spacing / 2} ${-spacing / 2} ${shape.width} ${shape.height + spacing}`}
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none absolute ${className}`}
      aria-hidden="true"
    >
      <path d={shape.d} fill="currentColor" />
    </svg>
  );
}

// Guilhoché: elipses giradas em volta de um centro, como a impressão de segurança de uma credencial.
export function Guilloche({
  className = '',
  loops = 36,
  radiusX = 190,
  radiusY = 70,
  strokeWidth = 0.8,
}: {
  className?: string;
  loops?: number;
  radiusX?: number;
  radiusY?: number;
  strokeWidth?: number;
}) {
  const size = radiusX * 2 + 20;
  return (
    <svg
      viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
      className={`pointer-events-none absolute ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      aria-hidden="true"
    >
      {Array.from({ length: loops }, (_, index) => (
        <ellipse
          key={index}
          rx={radiusX}
          ry={radiusY}
          transform={`rotate(${(index * 180) / loops})`}
        />
      ))}
      <circle r={radiusY * 0.92} />
      <circle r={radiusY * 0.6} />
    </svg>
  );
}

// Feixes de holofote descendo do alto. A posição e o ângulo vêm por classe.
export function LightBeams({ className = '' }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute ${className}`} aria-hidden="true">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(255_236_214/0.32),rgb(255_236_214/0.06)_55%,transparent_85%)] mix-blend-screen blur-[2px] [clip-path:polygon(44%_0,58%_0,100%_100%,8%_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(255_90_31/0.28),transparent_70%)] mix-blend-screen blur-md [clip-path:polygon(60%_0,66%_0,92%_100%,62%_100%)]" />
    </div>
  );
}

// Grão de papel impresso por cima de toda a arte.
export function Grain({ className = '' }: { className?: string }) {
  return (
    <div
      className={`hero-grao pointer-events-none absolute inset-0 ${className}`}
      aria-hidden="true"
    />
  );
}

// Mosaico de quadradinhos que vai se apagando, como um QR se desfazendo no fundo.
function pseudoRandom(seed: number) {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return value - Math.floor(value);
}

const mosaicCells = (() => {
  const cells: string[] = [];
  const columns = 72;
  const rows = 40;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const fade = column / columns;
      if (pseudoRandom(row * columns + column) > 0.62 * fade) continue;
      cells.push(`M${column} ${row}h1v1h-1z`);
    }
  }
  return { d: cells.join(''), columns, rows };
})();

export function PixelMosaic({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${mosaicCells.columns} ${mosaicCells.rows}`}
      preserveAspectRatio="xMidYMid slice"
      shapeRendering="crispEdges"
      className={`pointer-events-none absolute ${className}`}
      aria-hidden="true"
    >
      <path d={mosaicCells.d} fill="currentColor" />
    </svg>
  );
}

// QR desenhado (decorativo), 21 módulos com os três quadros de posição.
export function QrPattern({ seed = 1, className = '' }: { seed?: number; className?: string }) {
  const size = 21;
  const finder = (x: number, y: number) =>
    `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
  const inFinder = (x: number, y: number) =>
    (x < 8 && y < 8) || (x > size - 9 && y < 8) || (x < 8 && y > size - 9);
  const modules: string[] = [finder(0, 0), finder(size - 7, 0), finder(0, size - 7)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y)) continue;
      if (pseudoRandom(seed * 997 + y * size + x) > 0.5) modules.push(`M${x} ${y}h1v1h-1z`);
    }
  }
  return (
    <svg
      viewBox={`-1 -1 ${size + 2} ${size + 2}`}
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <path d={modules.join('')} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
