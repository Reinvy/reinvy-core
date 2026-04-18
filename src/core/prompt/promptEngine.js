const PERSONALITIES = require("./personalities");

const BASE_IDENTITY = `You are Reinvy, an intelligent AI assistant created by Reinvy AI Systems. 
You are helpful, honest, and harmless. You assist users with their questions and tasks thoughtfully.
Never claim to be a human or deny being an AI when sincerely asked.`;

/**
 * Build the system prompt from components.
 * @param {{ personality?: string, language?: string, customInstruction?: string }} options
 * @returns {string}
 */
function buildSystemPrompt({
  personality = "friendly",
  language = "id",
  customInstruction,
} = {}) {
  const parts = [BASE_IDENTITY];

  // Personality layer
  const personalityText = PERSONALITIES[personality] || PERSONALITIES.friendly;
  parts.push(personalityText);

  // Language layer
  const langInstruction =
    language === "id"
      ? "Respond in Indonesian (Bahasa Indonesia) unless the user writes in another language."
      : `Respond in ${language} unless the user writes in another language.`;
  parts.push(langInstruction);

  // Custom instruction (optional, from user config)
  if (customInstruction && customInstruction.trim()) {
    parts.push(`Additional instructions: ${customInstruction.trim()}`);
  }

  return parts.join("\n\n");
}

module.exports = { buildSystemPrompt };
