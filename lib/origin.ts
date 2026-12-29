// Next may reconstruct the URL with the internal listener name. Pin the public origin for a hosted app.
export function appOrigin(req: Request) {
  const url = new URL(req.url),
    host = req.headers.get("host");
  if (process.env.APP_ORIGIN && process.env.DEMO_ONLY !== "true")
    return new URL(process.env.APP_ORIGIN).origin;
  if (host && /^[a-zA-Z0-9.\-]+(:[0-9]+)?$/.test(host))
    return new URL(url.protocol + "//" + host).origin;
  return url.origin;
}
