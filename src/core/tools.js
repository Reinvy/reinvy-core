const { ValidationError, ProviderError } = require("../utils/errors");
const { getClient } = require("./provider/providerLayer");
const config = require("../config/config");
const { toFile } = require("openai");

// Fixed endpoint. No arbitrary user URLs are fetched.
async function lookup(text) {
  if (process.env.WEB_SEARCH !== "enabled")
    throw new ValidationError("Web search disabled");
  if (!text || text.length > 250) throw new ValidationError("Invalid query");
  const url = new URL("https://id.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: text,
    srlimit: "5",
    format: "json",
  });
  try {
    const res = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(6000),
      headers: {
        "User-Agent": "Reinvy/1.1 (https://github.com/Reinvy/reinvy-core)",
      },
    });
    if (!res.ok) throw Error();
    return (await res.json()).query.search.map((r) => ({
      title: r.title,
      text: r.snippet.replace(/<[^>]+>/g, ""),
      url: "https://id.wikipedia.org/?curid=" + r.pageid,
    }));
  } catch {
    throw new ProviderError("Search unavailable");
  }
}

async function audio(action, text, data) {
  if (config.PROVIDER !== "openai" || process.env.ENABLE_AUDIO !== "true")
    throw new ValidationError("Audio disabled");
  if (action === "speech" && (!text || text.length > 500))
    throw new ValidationError("Use 1–500 characters");
  if (
    action === "transcribe" &&
    (!data || !data.startsWith("data:audio/mpeg;base64,"))
  )
    throw new ValidationError("MP3 required");
  try {
    if (action === "speech") {
      const res = await getClient().audio.speech.create({
        input: text,
        model: "tts-1",
        voice: "alloy",
      });
      return {
        audio:
          "data:audio/mpeg;base64," +
          Buffer.from(await res.arrayBuffer()).toString("base64"),
      };
    }
    const file = await toFile(
      Buffer.from(data.split(",")[1], "base64"),
      "audio.mp3",
      { type: "audio/mpeg" },
    );
    return await getClient().audio.transcriptions.create({
      model: "whisper-1",
      file,
    });
  } catch {
    throw new ProviderError("Audio processing failed");
  }
}
module.exports = { lookup, audio };
