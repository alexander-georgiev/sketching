import { primitives, type Drawing, type Primitive } from '../model/drawing'

export function DrawingSvg({ drawing, label }: { drawing: Drawing; label: string }) {
  return (
    <svg
      viewBox={`0 0 ${drawing.width} ${drawing.height}`}
      role="img"
      aria-label={label}
      fontFamily="Arial, Helvetica, sans-serif"
      className="block w-full min-w-[1000px] bg-white"
    >
      {primitives(drawing.shapes).map((shape, index) => (
        <PrimitiveSvg key={index} shape={shape} />
      ))}
    </svg>
  )
}

function PrimitiveSvg({ shape }: { shape: Primitive }) {
  switch (shape.type) {
    case 'line': {
      const { type: _, color, ...line } = shape
      return <line {...line} stroke={color} />
    }
    case 'rect': {
      const { type: _, color, ...rect } = shape
      return <rect {...rect} stroke={color} />
    }
    case 'circle': {
      const { type: _, x, y, radius, color, ...circle } = shape
      return <circle {...circle} cx={x} cy={y} r={radius} stroke={color} />
    }
    case 'text': {
      const { x, y, text, size, anchor, vertical, bold, color } = shape
      return (
        <text
          x={x}
          y={y}
          fontSize={size}
          textAnchor={anchor}
          fontWeight={bold ? 'bold' : undefined}
          fill={color}
          transform={vertical ? `rotate(-90 ${x} ${y})` : undefined}
        >
          {text}
        </text>
      )
    }
  }
}
