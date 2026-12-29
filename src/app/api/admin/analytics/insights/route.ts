import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { computeStockInsights, type StockInsightRow } from "@/lib/analytics";

export const dynamic = "force-dynamic";

function buildDeterministicSummary(
  insights: StockInsightRow[],
  coverDays: number,
  hasSampleData: boolean,
): string {
  const withData = insights.filter((i) => i.daysLeft !== null);
  const urgent = withData.filter((i) => (i.daysLeft ?? 999) <= coverDays);

  if (withData.length === 0) {
    return "Not enough usage data yet to estimate stock run-out dates. Accept a few orders first.";
  }

  const parts: string[] = [];
  if (urgent.length === 0) {
    parts.push(`All tracked ingredients have more than ${coverDays} days of stock left.`);
  } else {
    const top = urgent
      .slice(0, 5)
      .map(
        (i) =>
          `${i.name}: ~${i.daysLeft}d left, reorder ${i.reorderQty}${i.unit} for ${coverDays}-day cover`,
      )
      .join("; ");
    parts.push(`Priority reorders (${urgent.length}): ${top}.`);
  }

  if (hasSampleData) {
    parts.push("Note: Calculations include seeded Sample data from the last 7 days.");
  }
  return parts.join(" ");
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    let coverDays = 7;
    try {
      const body = await req.json();
      const parsed = Number(body?.coverDays);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 30) {
        coverDays = Math.round(parsed);
      }
    } catch {
      // default to 7
    }

    const { insights, hasSampleData } = await computeStockInsights(coverDays);
    const fallbackText = buildDeterministicSummary(insights, coverDays, hasSampleData);

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        advice: fallbackText,
        source: "calculated",
        note: "GEMINI_API_KEY is not configured — showing calculated summary.",
        hasSampleData,
      });
    }

    const compactRows = insights.slice(0, 12).map((i) => ({
      name: i.name,
      current: `${i.quantity} ${i.unit}`,
      avgDailyUse: `${i.avgDailyUse} ${i.unit}/day`,
      daysLeft: i.daysLeft !== null ? `${i.daysLeft} days` : "Not enough data",
      reorderForCover: `${i.reorderQty} ${i.unit}`,
      lowAlert: i.isLow,
      sampleData: i.usesSampleData,
    }));

    const prompt = [
      "You are a concise restaurant operations assistant.",
      `Rewrite the pre-calculated stock numbers below as plain, practical reorder advice in 3 to 5 short bullet lines.`,
      `Do NOT invent or change any numbers. If sampleData is true, clearly mention it uses sample data.`,
      `Cover target: ${coverDays} days.`,
      JSON.stringify(compactRows),
    ].join("\n");

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          apiKey,
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 300 },
          }),
        },
      );

      if (!res.ok) {
        return NextResponse.json({
          advice: fallbackText,
          source: "calculated",
          note: "AI service unavailable — showing calculated summary.",
          hasSampleData,
        });
      }

      const data = await res.json();
      const text: string | undefined =
        data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

      if (!text) {
        return NextResponse.json({
          advice: fallbackText,
          source: "calculated",
          note: "AI response empty — showing calculated summary.",
          hasSampleData,
        });
      }

      return NextResponse.json({
        advice: text,
        source: "gemini",
        note: "Generated from server-calculated stock metrics via Gemini.",
        hasSampleData,
      });
    } catch {
      return NextResponse.json({
        advice: fallbackText,
        source: "calculated",
        note: "AI request timed out or failed — showing calculated summary.",
        hasSampleData,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    console.error("POST /api/admin/analytics/insights error:", err);
    return NextResponse.json(
      { error: "Could not compute stock insights." },
      { status: 500 },
    );
  }
}
