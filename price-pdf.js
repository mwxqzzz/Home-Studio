let dependencies;

function loadDependencies() {
  dependencies ??= Promise.all([
    import('./assets/vendor/jspdf.umd.min.js').then(() => globalThis.jspdf.jsPDF),
    fetch(new URL('./assets/vendor/NotoSans-Regular.ttf', import.meta.url)).then(async response => {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      }
      return btoa(binary);
    })
  ]).catch(error => {
    dependencies = undefined;
    throw error;
  });
  return dependencies;
}

export async function downloadPricePdf() {
  const [PDF, font] = await loadDependencies();
  const pdf = new PDF({ unit: 'mm', format: 'a4', compress: true, putOnlyUsedFonts: true });
  pdf.addFileToVFS('NotoSans-Regular.ttf', font);
  pdf.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal');
  pdf.setFont('NotoSans');
  pdf.setProperties({ title: 'Прайс-лист Home Studio', author: 'Home Studio' });
  const left = 19;
  const right = 191;
  const bottom = 276;
  let y;

  function header() {
    pdf.setFillColor(248, 237, 233);
    pdf.rect(0, 0, 210, 32, 'F');
    pdf.setTextColor(69, 44, 38);
    pdf.setFontSize(16);
    pdf.text('Home Studio', left, 16);
    pdf.setFontSize(10);
    pdf.text('Прайс-лист', left, 24);
    y = 44;
  }

  function reserve(height) {
    if (y + height <= bottom) return;
    const size = pdf.getFontSize();
    const color = pdf.getTextColor();
    pdf.addPage();
    header();
    pdf.setFontSize(size);
    pdf.setTextColor(color);
  }

  function write(lines, x, lineHeight, align = 'left') {
    for (const line of lines) {
      reserve(lineHeight);
      pdf.text(line, x, y, { align });
      y += lineHeight;
    }
  }

  header();
  for (const group of document.querySelectorAll('.price-sub')) {
    const rows = group.querySelectorAll('li');
    if (!rows.length) continue;
    pdf.setFontSize(13);
    const title = pdf.splitTextToSize(group.querySelector('h3').textContent.trim(), right - left);
    reserve(title.length * 6 + 12);
    pdf.setTextColor(121, 65, 71);
    write(title, left, 6);
    y += 2;
    for (const row of rows) {
      const name = row.querySelector('.price-name').textContent;
      const description = row.querySelector('.price-description')?.textContent ?? '';
      const price = row.querySelector('strong')?.textContent.replaceAll('\u00a0', ' ') ?? '';
      pdf.setFontSize(10);
      const labelLines = pdf.splitTextToSize(name, price ? 120 : right - left);
      const priceLines = price ? pdf.splitTextToSize(price, 45) : [];
      const lineCount = Math.max(labelLines.length, priceLines.length);
      reserve(Math.min(lineCount * 5 + 6, 200));
      for (let index = 0; index < lineCount; index++) {
        reserve(5);
        pdf.setTextColor(54, 39, 35);
        if (labelLines[index]) pdf.text(labelLines[index], left, y);
        if (priceLines[index]) pdf.text(priceLines[index], right, y, { align: 'right' });
        y += 5;
      }
      if (description) {
        pdf.setFontSize(8.5);
        pdf.setTextColor(93, 70, 64);
        write(pdf.splitTextToSize(description, right - left), left, 4.3);
      }
      y += 2;
    }
    y += 5;
  }

  const pages = pdf.getNumberOfPages();
  for (let index = 1; index <= pages; index++) {
    pdf.setPage(index);
    pdf.setFontSize(8);
    pdf.setTextColor(93, 70, 64);
    pdf.text(index + ' / ' + pages, right, 287, { align: 'right' });
  }
  pdf.save('Home-Studio-price-list.pdf');
}
