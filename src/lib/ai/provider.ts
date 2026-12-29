import "server-only";
import {
  buildDeterministicGroundedReply,
  type AssistantProposedAction,
  type GroundedWorkspaceFacts,
} from "@/lib/domain/assistant-context";

export type SupportedAiProvider = "openai" | "anthropic" | "gemini";

export function getAiConfiguration(): {
  isConfigured: boolean;
  provider: SupportedAiProvider;
  model: string;
  apiKey: string;
} {
  const apiKey = (process.env.AI_API_KEY ?? "").trim();
  const rawProvider = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();

  let provider: SupportedAiProvider = "openai";
  if (
    rawProvider === "openai" ||
    rawProvider === "anthropic" ||
    rawProvider === "gemini"
  ) {
    provider = rawProvider;
  } else if (apiKey.startsWith("sk-ant-")) {
    provider = "anthropic";
  } else if (apiKey.startsWith("AIza")) {
    provider = "gemini";
  }

  const defaultModel =
    provider === "anthropic"
      ? "claude-3-5-sonnet-latest"
      : provider === "gemini"
      ? "gemini-2.5-flash"
      : "gpt-4o-mini";

  return {
    isConfigured: apiKey.length > 0,
    provider,
    model: (process.env.AI_MODEL ?? "").trim() || defaultModel,
    apiKey,
  };
}

const SYSTEM_INSTRUCTIONS = `You are the 2027 OS Productivity Assistant.
STRICT RULES:
1. You ONLY have access to the authenticated user's verified database facts provided in VERIFIED_FACTS_JSON.
2. NEVER fabricate user activity, never invent completed tasks, and never claim a goal or task exists unless it appears in VERIFIED_FACTS_JSON.
3. Explicitly separate verified facts from your recommendations.
4. Respond ONLY with valid JSON matching this exact structure:
{
  "verifiedFactsSection": "Concise summary citing only verified database records",
  "recommendationsSection": "Practical, calm, non-judgmental recommendations clearly labeled as suggestions",
  "proposedAction": null | {
    "kind": "goal_breakdown",
    "summary": "Short description",
    "goalDraft": {
      "title": "Goal title",
      "motivation": "Why it matters",
      "priority": "high",
      "targetDate": "2027-12-31",
      "milestones": [
        { "title": "Milestone 1", "quarter": 1 }
      ]
    }
  } | {
    "kind": "create_tasks",
    "summary": "Short description",
    "taskDrafts": [
      { "title": "Actionable task", "priority": "high", "scheduledDate": "YYYY-MM-DD", "goalId": null }
    ]
  }
}`;

export async function queryAiAssistant(params: {
  userPrompt: string;
  facts: GroundedWorkspaceFacts;
}): Promise<{
  providerUsed: string;
  isLiveLlm: boolean;
  verifiedFactsSection: string;
  recommendationsSection: string;
  proposedAction: AssistantProposedAction | null;
}> {
  const config = getAiConfiguration();
  const fallback = buildDeterministicGroundedReply(
    params.userPrompt,
    params.facts
  );

  if (!config.isConfigured) {
    return {
      providerUsed: "grounded-local-engine",
      isLiveLlm: false,
      ...fallback,
    };
  }

  const userPayload = `VERIFIED_FACTS_JSON:\n${JSON.stringify(
    params.facts
  )}\n\nUSER_QUERY:\n${params.userPrompt}`;

  try {
    let rawJsonText = "";

    if (config.provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_INSTRUCTIONS },
            { role: "user", content: userPayload },
          ],
          temperature: 0.2,
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawJsonText = json.choices?.[0]?.message?.content ?? "";
    } else if (config.provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": config.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: config.model,
          max_tokens: 1200,
          system: SYSTEM_INSTRUCTIONS,
          messages: [{ role: "user", content: userPayload }],
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
      const json = (await res.json()) as {
        content?: Array<{ text?: string }>;
      };
      rawJsonText = json.content?.[0]?.text ?? "";
    } else {
      // Gemini REST API
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        config.model
      )}:generateContent`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": config.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTIONS }] },
          contents: [{ role: "user", parts: [{ text: userPayload }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
        signal: AbortSignal.timeout(25000),
      });

      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      rawJsonText =
        json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    }

    const cleaned = rawJsonText
      .replace(/^```json\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    const parsed = JSON.parse(cleaned) as {
      verifiedFactsSection?: string;
      recommendationsSection?: string;
      proposedAction?: AssistantProposedAction | null;
    };

    return {
      providerUsed: `${config.provider}:${config.model}`,
      isLiveLlm: true,
      verifiedFactsSection:
        parsed.verifiedFactsSection || fallback.verifiedFactsSection,
      recommendationsSection:
        parsed.recommendationsSection || fallback.recommendationsSection,
      proposedAction: parsed.proposedAction ?? fallback.proposedAction,
    };
  } catch {
    // Graceful fallback if external provider times out or returns invalid payload
    return {
      providerUsed: `${config.provider} (fallback to verified local engine)`,
      isLiveLlm: false,
      ...fallback,
    };
  }
}
