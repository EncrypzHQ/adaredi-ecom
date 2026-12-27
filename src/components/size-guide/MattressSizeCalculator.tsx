"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  MessageCircle,
  Ruler,
  Sparkles,
} from "lucide-react";
import {
  convertFromInches,
  convertToInches,
  type DimensionUnit,
  formatLKR,
  recommendBedSizeFromMattress,
} from "@/lib/commerce";
import type { BedSize, FabricTier } from "@/server/types";

interface MattressSizeCalculatorProps {
  /** Compact mode for embedding inside the Product Detail Size Modal */
  compact?: boolean;
  /** Optional current product fabric tier when embedded on a product page */
  productFabricTier?: FabricTier;
  /** Called when the shopper clicks to apply/select the recommended size */
  onSelectSize?: (size: Exclude<BedSize, "Standard">) => void;
  selectButtonLabel?: (size: Exclude<BedSize, "Standard">) => string;
}

const UNIT_META: Record<
  DimensionUnit,
  {
    label: string;
    short: string;
    step: string;
    placeholders: { length: string; width: string; height: string };
  }
> = {
  in: {
    label: "Inches (in)",
    short: "in",
    step: "0.5",
    placeholders: { length: "72", width: "60", height: "8" },
  },
  cm: {
    label: "Centimeters (cm)",
    short: "cm",
    step: "1",
    placeholders: { length: "183", width: "152", height: "20" },
  },
  ft: {
    label: "Feet (ft)",
    short: "ft",
    step: "0.1",
    placeholders: { length: "6", width: "5", height: "0.67" },
  },
};

export function MattressSizeCalculator({
  compact = false,
  productFabricTier,
  onSelectSize,
  selectButtonLabel,
}: MattressSizeCalculatorProps) {
  const [unit, setUnit] = useState<DimensionUnit>("in");
  const [lengthInput, setLengthInput] = useState<string>("72");
  const [widthInput, setWidthInput] = useState<string>("60");
  const [heightInput, setHeightInput] = useState<string>("8");

  function handleUnitChange(nextUnit: DimensionUnit) {
    if (nextUnit === unit) return;
    const lNum = parseFloat(lengthInput);
    const wNum = parseFloat(widthInput);
    const hNum = parseFloat(heightInput);

    if (Number.isFinite(lNum) && lNum > 0) {
      const inches = convertToInches(lNum, unit);
      setLengthInput(String(convertFromInches(inches, nextUnit)));
    }
    if (Number.isFinite(wNum) && wNum > 0) {
      const inches = convertToInches(wNum, unit);
      setWidthInput(String(convertFromInches(inches, nextUnit)));
    }
    if (Number.isFinite(hNum) && hNum > 0) {
      const inches = convertToInches(hNum, unit);
      setHeightInput(String(convertFromInches(inches, nextUnit)));
    }
    setUnit(nextUnit);
  }

  const recommendation = useMemo(() => {
    const length = parseFloat(lengthInput);
    const width = parseFloat(widthInput);
    const height = parseFloat(heightInput);
    return recommendBedSizeFromMattress({ length, width, height, unit });
  }, [lengthInput, widthInput, heightInput, unit]);

  const unitMeta = UNIT_META[unit];

  return (
    <div
      className={
        compact
          ? "rounded-2xl bg-white border border-sand p-4 sm:p-5 space-y-4"
          : "rounded-[32px] bg-white border border-zinc-200 p-6 sm:p-10 shadow-2xs space-y-6"
      }
    >
      {/* Header + Unit Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
            <Ruler className="w-3.5 h-3.5" />
            Mattress Dimension Calculator
          </span>
          <h3
            className={
              compact
                ? "font-serif text-lg sm:text-xl font-semibold text-ink mt-0.5"
                : "text-2xl sm:text-3xl font-extrabold text-zinc-950 mt-0.5"
            }
          >
            Enter your mattress length, width &amp; height
          </h3>
          {!compact && (
            <p className="text-xs sm:text-sm text-zinc-500 mt-1">
              We calculate top surface + side drops + tuck-in allowance to find
              your best-fitting Adaredi sheet size.
            </p>
          )}
        </div>

        <div className="inline-flex p-1 rounded-full bg-zinc-100 border border-zinc-200 self-start">
          {(["in", "cm", "ft"] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => handleUnitChange(u)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                unit === u
                  ? "bg-zinc-950 text-white"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              {UNIT_META[u].label}
            </button>
          ))}
        </div>
      </div>

      {/* 3 Inputs: Length, Width, Height */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1">
            Mattress Length ({unitMeta.short})
          </label>
          <div className="relative">
            <input
              type="number"
              min="0.1"
              step={unitMeta.step}
              value={lengthInput}
              onChange={(e) => setLengthInput(e.target.value)}
              placeholder={unitMeta.placeholders.length}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50/60 focus:bg-white px-3.5 py-2.5 pr-10 text-sm font-semibold text-zinc-950 focus:outline-none focus:border-emerald-700"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
              {unitMeta.short}
            </span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">
            Head to foot (standard Sri Lanka: 72&quot; / 6 ft)
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1">
            Mattress Width ({unitMeta.short})
          </label>
          <div className="relative">
            <input
              type="number"
              min="0.1"
              step={unitMeta.step}
              value={widthInput}
              onChange={(e) => setWidthInput(e.target.value)}
              placeholder={unitMeta.placeholders.width}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50/60 focus:bg-white px-3.5 py-2.5 pr-10 text-sm font-semibold text-zinc-950 focus:outline-none focus:border-emerald-700"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
              {unitMeta.short}
            </span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">
            Left to right (36&quot; Single to 84&quot; Super King)
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1">
            Mattress Height / Thickness ({unitMeta.short})
          </label>
          <div className="relative">
            <input
              type="number"
              min="0.1"
              step={unitMeta.step}
              value={heightInput}
              onChange={(e) => setHeightInput(e.target.value)}
              placeholder={unitMeta.placeholders.height}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50/60 focus:bg-white px-3.5 py-2.5 pr-10 text-sm font-semibold text-zinc-950 focus:outline-none focus:border-emerald-700"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
              {unitMeta.short}
            </span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1">
            Mattress depth (usually 4&quot; to 14&quot;)
          </p>
        </div>
      </div>

      {/* Recommendation Result */}
      {!recommendation ? (
        <div className="rounded-2xl bg-zinc-50 border border-zinc-200/80 p-4 text-xs text-zinc-500 text-center">
          Enter your mattress length, width, and height above to see your
          recommended Adaredi bedsheet size.
        </div>
      ) : !recommendation.valid ? (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{recommendation.error}</span>
        </div>
      ) : (
        <div
          className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
            recommendation.exceedsMaxWidth ||
            !recommendation.fullyCottonFitsLength
              ? "bg-amber-50/70 border-amber-200"
              : "bg-emerald-50/60 border-emerald-200"
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-800 text-white text-[11px] font-bold uppercase tracking-wider">
                  <Sparkles className="w-3 h-3" />
                  Recommended Size
                </span>
                {recommendation.sizedUpForHeight && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-semibold">
                    Sized up from {recommendation.baseWidthSize} for{" "}
                    {recommendation.heightIn}&quot; thickness
                  </span>
                )}
              </div>

              <h4 className="text-xl sm:text-2xl font-extrabold text-zinc-950">
                {recommendation.recommendedSize}{" "}
                <span className="text-sm font-semibold text-zinc-600">
                  (Official {recommendation.fullyCottonSpec.bedSize} •{" "}
                  {recommendation.sheetWidthIn}&quot; Wide Sheet)
                </span>
              </h4>

              <p className="text-xs text-zinc-600">
                Your mattress: <strong>{recommendation.lengthIn}&quot; L</strong>{" "}
                × <strong>{recommendation.widthIn}&quot; W</strong> ×{" "}
                <strong>{recommendation.heightIn}&quot; H</strong>
                {recommendation.swappedLengthWidth
                  ? " (auto-aligned length & width)"
                  : ""}{" "}
                • Side drop:{" "}
                <strong>{recommendation.sideDropIn}&quot; per side</strong>
                {recommendation.tuckPerSideIn >= 0
                  ? ` (${recommendation.heightIn}" side + ${recommendation.tuckPerSideIn}" under-mattress tuck)`
                  : ""}
              </p>
            </div>

            {onSelectSize && (
              <button
                type="button"
                onClick={() => onSelectSize(recommendation.recommendedSize)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-zinc-950 text-white px-5 py-2.5 text-xs font-bold hover:bg-emerald-900 transition shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {selectButtonLabel
                    ? selectButtonLabel(recommendation.recommendedSize)
                    : `Select ${recommendation.recommendedSize}`}
                </span>
              </button>
            )}
          </div>

          {/* Guidance bullets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-white/90 border border-zinc-200/80 p-3 space-y-1">
              <p className="font-bold text-zinc-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                Sheet Style Advice
              </p>
              <p className="text-zinc-600 leading-relaxed">
                {recommendation.styleNote}
              </p>
            </div>

            <div className="rounded-xl bg-white/90 border border-zinc-200/80 p-3 space-y-1">
              <p className="font-bold text-zinc-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                Sheet Length Fit
              </p>
              <p className="text-zinc-600 leading-relaxed">
                {productFabricTier === "twill-cotton" &&
                !recommendation.twillFitsLength ? (
                  <>
                    Note: Twill Cotton sheets are 90&quot; long, which may leave
                    limited head/foot tuck on a {recommendation.lengthIn}&quot; L
                    × {recommendation.heightIn}&quot; H mattress. Our{" "}
                    <Link
                      href="/collections/fully-cotton"
                      className="font-bold text-emerald-800 underline"
                    >
                      100% Fully Cotton (100&quot; length)
                    </Link>{" "}
                    collection gives extra length coverage.
                  </>
                ) : (
                  recommendation.fabricNote
                )}
              </p>
            </div>
          </div>

          {/* Quick Price Preview (on full Size Guide page) */}
          {!compact && (
            <div className="pt-2 border-t border-emerald-200/70 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4 text-zinc-700">
                <span>
                  <strong>100% Cotton ({recommendation.fullyCottonSpec.sheetSize}):</strong>{" "}
                  Flat {formatLKR(recommendation.fullyCottonSpec.flatPrice)} /
                  Fitted {formatLKR(recommendation.fullyCottonSpec.fittedPrice)}
                </span>
                <span>
                  <strong>Twill Cotton ({recommendation.twillCottonSpec.sheetSize}):</strong>{" "}
                  Flat {formatLKR(recommendation.twillCottonSpec.flatPrice)} /
                  Fitted {formatLKR(recommendation.twillCottonSpec.fittedPrice)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/shop?size=${encodeURIComponent(recommendation.recommendedSize)}`}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-800 text-white px-4 py-1.5 font-bold hover:bg-zinc-950 transition"
                >
                  <span>Shop {recommendation.recommendedSize} Sets</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* Oversized Custom Mattress WhatsApp Help */}
          {(recommendation.exceedsMaxWidth ||
            !recommendation.fullyCottonFitsLength) && (
            <div className="rounded-xl bg-amber-100/80 border border-amber-300 p-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
              <span>
                Your mattress dimensions are larger than standard Sri Lankan
                sizing. Want us to check custom or oversized fit options?
              </span>
              <a
                href={recommendation.whatsappCustomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1F8A4C] hover:bg-[#176B3A] text-white px-3.5 py-1.5 text-[11px] font-bold transition shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Ask Fit on WhatsApp
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
