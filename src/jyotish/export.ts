/** Downloads for the chart sheet: the SVG as drawn, or a PNG rendered from it at twice the size. */

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  // Long enough for the download to start everywhere.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function serialise(svg: SVGSVGElement): Blob {
  const text = new XMLSerializer().serializeToString(svg)
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${text}`], { type: 'image/svg+xml;charset=utf-8' })
}

export function downloadSvg(svg: SVGSVGElement, filename: string) {
  save(serialise(svg), `${filename}.svg`)
}

export async function downloadPng(svg: SVGSVGElement, filename: string, scale = 2): Promise<void> {
  const url = URL.createObjectURL(serialise(svg))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = svg.viewBox.baseVal.width * scale
    canvas.height = svg.viewBox.baseVal.height * scale
    const context = canvas.getContext('2d')
    if (!context) throw new Error('no 2D canvas')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('the browser would not make a PNG')
    save(blob, `${filename}.png`)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** "baba-birth-chart-1990-05-17", or "chart-1990-05-17" with no title. */
export function fileStem(title: string, isoDate: string, kind: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
  return [slug || 'chart', kind, isoDate].join('-')
}
