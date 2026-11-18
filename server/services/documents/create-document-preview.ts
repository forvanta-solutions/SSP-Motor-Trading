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

  return { write, save: () => pdf.save() }
}
