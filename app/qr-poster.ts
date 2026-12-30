import QRCode from "qrcode";

// Draw at whole pixels per module. Keep the four-module quiet zone completely white.
export async function posterPNG(
  name: string,
  title: string,
  url: string,
  color: string,
  caption: string,
) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const wrap = (text: string, size: number) => {
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    const lines: string[] = [];
    let line = "";
    for (const { segment } of new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    }).segment(text)) {
      if (ctx.measureText(line + segment).width > 1420) {
        lines.push(line.trim());
        line = "";
      }
      line += segment;
    }
    lines.push(line.trim());
    return lines;
  };
  const names = wrap(name, name.length > 55 ? 52 : 76);
  const labels = wrap(title, 62);
  const details = wrap(caption, 41);
  canvas.width = 1600;
  canvas.height =
    1570 + names.length * 100 + labels.length * 86 + details.length * 60;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, 28);
  ctx.fillRect(0, canvas.height - 28, canvas.width, 28);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let y = 100;
  const drawLines = (
    lines: string[],
    size: number,
    step: number,
    ink: string,
  ) => {
    ctx.fillStyle = ink;
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    for (const line of lines) {
      ctx.fillText(line, 800, y + step / 2);
      y += step;
    }
  };
  drawLines(names, name.length > 55 ? 52 : 76, 100, "#0b3139");
  y += 16;
  drawLines(labels, 62, 86, color);
  const { size, data } = QRCode.create(url, {
    errorCorrectionLevel: "M",
  }).modules;
  const unit = Math.floor(1320 / (size + 8));
  const start = Math.floor(800 - (unit * size) / 2);
  ctx.fillStyle = "#000";
  data.forEach((black, i) => {
    if (black)
      ctx.fillRect(
        start + (i % size) * unit,
        y + start - 116 + Math.floor(i / size) * unit,
        unit,
        unit,
      );
  });
  y += 1364;
  drawLines(details, 41, 60, "#203e46");
  return canvas.toDataURL("image/png");
}
