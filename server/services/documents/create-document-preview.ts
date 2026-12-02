import { PageSizes, PDFDocument, StandardFonts } from 'pdf-lib'

export class DocumentPreviewFontError extends Error {}

export async function createDocumentPreview(heading: string) {
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const titleFont = await pdf.embedFont(StandardFonts.HelveticaBold)
  const margin = 48
  const fontSize = 11
  const lineHeight = 16
  const availableWidth = PageSizes.A4[0] - margin * 2
  pdf.setTitle(`${heading} - Internal preview`)

  function newPage() {
    const page = pdf.addPage(PageSizes.A4)
    page.drawText('SSP Motor Trading (Pvt) Ltd', { x: margin, y: page.getHeight() - 52, size: 16, font: titleFont })
    page.drawText(heading, {
      x: margin, y: page.getHeight() - 76, size: fontSize, font: titleFont,
    })
    page.drawText('Internal preview - for review only', { x: margin, y: page.getHeight() - 96, size: fontSize, font })
    return page
  }

  let page = newPage()
  let y = page.getHeight() - 130
  function write(text: string) {
    const normalized = text.replaceAll('\t', ' ').replace(/\r\n?/g, '\n')
    try {
      font.encodeText(normalized.replaceAll('\n', ''))
    } catch {
      throw new DocumentPreviewFontError('The preview font cannot display some characters in this document')
    }
    for (const paragraph of normalized.split('\n')) {
      let line = ''
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word
        if (font.widthOfTextAtSize(next, fontSize) <= availableWidth) {
          line = next
          continue
        }
        if (line) drawLine(line)
        line = ''
        for (const letter of word) {
          if (font.widthOfTextAtSize(line + letter, fontSize) > availableWidth) {
            drawLine(line)
            line = ''
          }
          line += letter
        }
      }
      drawLine(line)
    }
  }

  function drawLine(line: string) {
    if (y < margin) {
      page = newPage()
      y = page.getHeight() - 130
    }
    if (line) page.drawText(line, { x: margin, y, size: fontSize, font })
    y -= lineHeight
  }

  function wrapCell(value: string, width: number) {
    const lines: string[] = []
    let current = ''
    try {
      font.encodeText(value)
    } catch {
      throw new DocumentPreviewFontError('The preview font cannot display some characters in this document')
    }
    for (const word of value.replace(/\s+/g, ' ').trim().split(' ')) {
      const candidate = current ? `${current} ${word}` : word
      if (font.widthOfTextAtSize(candidate, fontSize) <= width) {
        current = candidate
        continue
      }
      if (current) lines.push(current)
      current = ''
      for (const letter of word) {
        if (font.widthOfTextAtSize(current + letter, fontSize) > width && current) {
          lines.push(current)
          current = ''
        }
        current += letter
      }
    }
    lines.push(current)
    return lines
  }

  function writeTable(headers: [string, string], rows: [string, string][]) {
    const firstWidth = 105
    const secondX = margin + firstWidth + 12
    const secondWidth = availableWidth - firstWidth - 12
    function header() {
      if (y < margin + lineHeight * 3) {
        page = newPage()
        y = page.getHeight() - 130
      }
      page.drawText(headers[0], { x: margin, y, size: fontSize, font: titleFont })
      page.drawText(headers[1], { x: secondX, y, size: fontSize, font: titleFont })
      y -= lineHeight
      page.drawLine({ start: { x: margin, y: y + 5 }, end: { x: margin + availableWidth, y: y + 5 } })
    }
    header()
    for (const [first, second] of rows) {
      const firstLines = wrapCell(first, firstWidth)
      const secondLines = wrapCell(second, secondWidth)
      for (let index = 0; index < Math.max(firstLines.length, secondLines.length); index++) {
        if (y < margin + lineHeight) {
          page = newPage()
          y = page.getHeight() - 130
          header()
        }
        const firstLine = firstLines[index]
        const secondLine = secondLines[index]
        if (firstLine) page.drawText(firstLine, { x: margin, y, size: fontSize, font })
        if (secondLine) page.drawText(secondLine, { x: secondX, y, size: fontSize, font })
        y -= lineHeight
      }
      y -= 5
    }
  }

  return { write, writeTable, save: () => pdf.save() }
}
