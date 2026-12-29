import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { Failure, type FileVault } from "./service";
async function bucket() {
  const token = (await cookies()).get("pc_auth")?.value;
  if (
    !token ||
    !process.env.SUPABASE_PUBLISHABLE_KEY ||
    !process.env.SUPABASE_URL
  )
    throw new Failure(
      "Configure private storage before uploading documents.",
      503,
    );
  const client = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    {
      global: { headers: { Authorization: "Bearer " + token } },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    },
  );
  return client.storage.from("pharmacy-licences");
}
export const vault: FileVault = {
  async upload(path, content) {
    const [header, payload] = content.split(",");
    const contentType = header.slice(5).split(";")[0];
    const { error } = await (
      await bucket()
    ).upload(path, Buffer.from(payload, "base64"), {
      contentType,
      upsert: false,
      cacheControl: "0",
    });
    if (error) throw new Failure("Could not store the document.", 503);
  },
  async sign(path, downloadName) {
    const { data, error } = await (
      await bucket()
    ).createSignedUrl(path, 60, {
      download: downloadName,
    });
    if (error || !data?.signedUrl)
      throw new Failure("Could not sign the document link.", 503);
    return data.signedUrl;
  },
  async remove(path) {
    const { error } = await (await bucket()).remove([path]);
    if (error) throw new Failure("Could not remove old document.", 503);
  },
};
