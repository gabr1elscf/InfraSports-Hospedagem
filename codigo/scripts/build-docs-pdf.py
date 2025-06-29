"""Generate the current documentation from its maintained Markdown sources.

Requires only ReportLab; see requirements-docs.txt. Run from any directory.
"""

from html import escape
from pathlib import Path
import re

import reportlab
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, PageBreak, Preformatted, Table, TableStyle,
    Image, KeepTogether,
)

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / 'output/pdf/infrasports-documentacao.pdf'
SOURCES = [
    'docs/README.md', 'codigo/README.md', 'docs/arquitetura.md',
    'docs/guia-de-uso.md', 'docs/identidade-visual.md', 'docs/api.md',
    'docs/dados.md', 'docs/testes.md',
]
GREEN = colors.HexColor('#17362e')
ORANGE = colors.HexColor('#e86531')
PALE = colors.HexColor('#f5f5ef')
fonts = Path(reportlab.__file__).parent / 'fonts'
pdfmetrics.registerFont(TTFont('Infra', str(fonts / 'Vera.ttf')))
pdfmetrics.registerFont(TTFont('InfraBold', str(fonts / 'VeraBd.ttf')))
pdfmetrics.registerFontFamily('Infra', normal='Infra', bold='InfraBold')
styles = getSampleStyleSheet()
styles.add(ParagraphStyle('BodyInfra', fontName='Infra', fontSize=8.8, leading=13,
                          spaceAfter=8, textColor=GREEN))
styles.add(ParagraphStyle('TitleInfra', fontName='InfraBold', fontSize=24,
                          leading=30, spaceAfter=18, textColor=GREEN))
styles.add(ParagraphStyle('HeadingInfra', fontName='InfraBold', fontSize=13,
                          leading=18, spaceBefore=12, spaceAfter=8,
                          textColor=GREEN, keepWithNext=True))
styles.add(ParagraphStyle('CellInfra', parent=styles['BodyInfra'], fontSize=8,
                          leading=11, spaceAfter=0, wordWrap='CJK'))
styles.add(ParagraphStyle('CodeInfra', fontName='Courier', fontSize=7,
                          leading=10, spaceAfter=10, backColor=PALE,
                          borderPadding=8))


def inline(text):
    """Keep link labels and URLs readable in an offline document."""
    text = text.replace('—', '-').replace('–', '-')
    text = re.sub(r'\[([^]]+)\]\(([^)]+)\)', lambda m: m[1] + ' (' + m[2] + ')', text)
    return escape(text).replace('`', '')


def markdown(source, directory):
    lines = source.splitlines()
    result, paragraph = [], []

    def flush():
        if paragraph:
            result.append(Paragraph(inline(' '.join(paragraph)), styles['BodyInfra']))
            paragraph.clear()

    index = 0
    while index < len(lines):
        line = lines[index]
        image = re.fullmatch(r'!\[([^]]*)\]\(([^)]+)\)', line)
        if image:
            flush()
            figure = Image(str(directory / image[2]))
            scale = min(475 / figure.imageWidth, 510 / figure.imageHeight)
            figure.drawWidth = figure.imageWidth * scale
            figure.drawHeight = figure.imageHeight * scale
            result.extend([figure, Spacer(1, 10)])
        elif line.startswith('```'):
            flush()
            code = []
            index += 1
            while index < len(lines) and not lines[index].startswith('```'):
                code.append(lines[index])
                index += 1
            result.append(Preformatted('\n'.join(code), styles['CodeInfra'], maxLineLength=94))
        elif line.startswith('|'):
            flush()
            rows = []
            while index < len(lines) and lines[index].startswith('|'):
                cells = [cell.strip() for cell in lines[index].strip('|').split('|')]
                if not all(re.fullmatch(r':?-+:?', cell) for cell in cells):
                    rows.append([Paragraph(inline(cell), styles['CellInfra']) for cell in cells])
                index += 1
            if result and isinstance(result[-1], Paragraph):
                result[-1].keepWithNext = False
            widths = {2: [140, 335], 4: [48, 130, 42, 255]}
            table = Table(rows, colWidths=widths.get(len(rows[0])), repeatRows=1,
                          hAlign=TA_LEFT)
            table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#e6eee7')),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('LINEBELOW', (0, 0), (-1, 0), 1, ORANGE),
                ('LINEBELOW', (0, 1), (-1, -1), .3, colors.HexColor('#d9dfd6')),
                ('LEFTPADDING', (0, 0), (-1, -1), 7),
                ('RIGHTPADDING', (0, 0), (-1, -1), 7),
                ('TOPPADDING', (0, 0), (-1, -1), 7),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
            ]))
            result.extend([table, Spacer(1, 10)])
            continue
        elif line.startswith('#'):
            flush()
            level = len(line) - len(line.lstrip('#'))
            result.append(Paragraph(inline(line.lstrip('# ')),
                                    styles['TitleInfra' if level == 1 else 'HeadingInfra']))
        elif line.startswith('- '):
            flush()
            result.append(Paragraph('- ' + inline(line[2:]), styles['BodyInfra']))
        elif not line.strip():
            flush()
        else:
            paragraph.append(line.strip())
        index += 1
    flush()
    grouped = []
    index = 0
    while index < len(result):
        block = result[index]
        if (isinstance(block, Paragraph) and block.style.name == 'HeadingInfra'
                and index + 1 < len(result) and isinstance(result[index + 1], Paragraph)):
            block.keepWithNext = False
            grouped.append(KeepTogether([block, result[index + 1]]))
            index += 2
        elif isinstance(block, Paragraph) and block.style.name == 'BodyInfra':
            grouped.append(KeepTogether([block]))
            index += 1
        else:
            grouped.append(block)
            index += 1
    return grouped


def frame(canvas, document):
    canvas.saveState()
    width, height = A4
    canvas.setFillColor(GREEN)
    canvas.rect(0, height - 10, width, 10, fill=1, stroke=0)
    canvas.setFont('InfraBold', 8)
    canvas.drawString(60, height - 35, 'InfraSports / Documentação do sistema')
    canvas.setStrokeColor(ORANGE)
    canvas.line(60, 43, width - 60, 43)
    canvas.setFont('Infra', 7)
    canvas.drawString(60, 29, 'Fonte: documentação Markdown do repositório')
    canvas.drawRightString(width - 60, 29, str(document.page))
    canvas.restoreState()


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    story = [Spacer(1, 75), Paragraph('InfraSports', styles['TitleInfra']),
             Paragraph('Cidade, movimento e comunidade', styles['HeadingInfra']),
             Paragraph('Documentação consolidada da implementação atual: produto, instalação, '
                       'arquitetura, uso, identidade visual, API, dados e testes.', styles['BodyInfra']),
             Spacer(1, 25)]
    for number, source in enumerate(SOURCES, 1):
        title = (ROOT / source).read_text(encoding='utf-8').splitlines()[0].lstrip('# ')
        story.append(Paragraph(f'{number:02d} / {escape(title)}', styles['BodyInfra']))
    for source in SOURCES:
        story.append(PageBreak())
        story.extend(markdown((ROOT / source).read_text(encoding='utf-8'), (ROOT / source).parent))
    SimpleDocTemplate(str(OUTPUT), pagesize=A4, rightMargin=60, leftMargin=60,
                      topMargin=65, bottomMargin=60, title='InfraSports - Documentação',
                      author='Equipe InfraSports').build(story, onFirstPage=frame, onLaterPages=frame)
    print(OUTPUT)


if __name__ == '__main__':
    main()
