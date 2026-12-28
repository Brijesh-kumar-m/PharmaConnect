import QRCode from "qrcode";
export function qrSVG(text: string) {
  const { size, data } = QRCode.create(text, {
    errorCorrectionLevel: "M",
  }).modules;
  let path = "";
  data.forEach((dark, i) => {
    if (dark)
      path +=
        "M" + ((i % size) + 4) + " " + (Math.floor(i / size) + 4) + "h1v1h-1z";
  });
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    (size + 8) +
    " " +
    (size + 8) +
    '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="' +
    path +
    '"/></svg>'
  );
}
export const qrPNG = (text: string) =>
  QRCode.toDataURL(text, { width: 1024, margin: 4, errorCorrectionLevel: "M" });
