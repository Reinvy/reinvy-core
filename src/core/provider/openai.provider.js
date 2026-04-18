// TODO: Implement native OpenAI provider (Phase 4 roadmap)
// This uses the official OpenAI API directly instead of OpenRouter

async function complete() {
  throw new Error(
    "OpenAI native provider is not yet implemented. Use provider=openrouter.",
  );
}

module.exports = { complete };
