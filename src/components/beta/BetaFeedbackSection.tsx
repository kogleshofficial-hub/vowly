"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Check, MessageSquareText, Send, Star } from "lucide-react";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useVowlyStore } from "@/context/VowlyStoreContext";
import { createClient } from "@/lib/supabase/client";

import { BETA_FEEDBACK_ENABLED } from "@/lib/betaFeedback";

type ReviewCategory = "Praise" | "Bug Report" | "Feature Idea";

type BetaReview = {
  id: string;
  user_id: string;
  rating: number;
  category: ReviewCategory;
  message: string;
  created_at: string;
  username: string;
  avatar_url: string | null;
};

const CATEGORIES: ReviewCategory[] = [
  "Praise",
  "Feature Idea",
  "Bug Report",
];

function categoryClasses(category: ReviewCategory) {
  if (category === "Bug Report") {
    return "border-rose-400/20 bg-rose-400/[0.06] text-rose-300";
  }
  if (category === "Feature Idea") {
    return "border-sky-400/20 bg-sky-400/[0.06] text-sky-300";
  }
  return "border-lime/20 bg-lime/[0.06] text-lime";
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-MY", {
    day: "numeric",
    month: "short",
  }).format(date);
}

export function BetaFeedbackSection({
  variant = "widget",
}: {
  variant?: "widget" | "settings";
}) {
  const { userId } = useVowlyStore();
  const [rating, setRating] = useState(5);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const [category, setCategory] = useState<ReviewCategory>("Praise");
  const [message, setMessage] = useState("");
  const [reviews, setReviews] = useState<BetaReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [posting, setPosting] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!BETA_FEEDBACK_ENABLED || !userId) return;

    let active = true;
    const db = createClient();

    async function refreshReviews() {
      try {
        const { data, error: requestError } = await db.rpc("get_beta_review_feed");
        if (requestError) throw requestError;
        if (active) {
          setReviews((data ?? []) as unknown as BetaReview[]);
          setError("");
        }
      } catch {
        if (active) setError("The feedback wall could not be loaded.");
      } finally {
        if (active) setLoadingReviews(false);
      }
    }

    void refreshReviews();

    const channelTopic = "beta-reviews-wall-" + userId + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
    const channel = db
      .channel(channelTopic)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "beta_reviews",
        },
        () => {
          void refreshReviews();
        },
      )
      .subscribe();

    return () => {
      active = false;
      void db.removeChannel(channel);
    };
  }, [userId]);

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedMessage = message.trim();

    if (!userId || trimmedMessage.length === 0) {
      setError("Write a short note before posting.");
      return;
    }
    if (trimmedMessage.length > 240) {
      setError("Keep your review to 240 characters or fewer.");
      return;
    }

    setPosting(true);
    setError("");
    setNotice("");

    try {
      const db = createClient();
      const { error: insertError } = await db
        .from("beta_reviews")
        .insert({
          user_id: userId,
          rating,
          category,
          message: trimmedMessage,
        });

      if (insertError) throw insertError;

      setMessage("");
      setRating(5);
      setCategory("Praise");
      setNotice("Thanks. Your feedback has been posted.");
      const { data, error: refreshError } = await db.rpc("get_beta_review_feed");
      if (!refreshError) {
        setReviews((data ?? []) as unknown as BetaReview[]);
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Your review could not be posted. Please try again.",
      );
    } finally {
      setPosting(false);
    }
  }

  if (!BETA_FEEDBACK_ENABLED) return null;

  const isSettings = variant === "settings";

  return (
    <section
      aria-label="Early beta feedback"
      className="rounded-2xl border border-white/[0.08] bg-[#111114] p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[9px] font-bold tracking-[.18em] text-lime">
            {isSettings ? "YOUR VOICE" : "EARLY BETA"}
          </p>
          <h2 className="mt-1 text-sm font-bold text-zinc-100">
            {isSettings ? "Beta Feedback" : "Early Beta · Leave Feedback"}
          </h2>
          <p className="mt-1 text-[11px] leading-5 text-zinc-500">
            {isSettings
              ? "Help shape the next version of VOWLY."
              : "Tell us what works and what needs attention."}
          </p>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-lime/15 bg-lime/[0.06] text-lime">
          <MessageSquareText size={15} />
        </span>
      </div>

      <form onSubmit={submitReview} className="mt-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[10px] font-semibold text-zinc-400">
            Your rating
          </span>
          <div className="flex items-center gap-1" role="group" aria-label="Rate VOWLY">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-label={value + " out of 5 stars"}
                aria-pressed={rating === value}
                onClick={() => setRating(value)}
                className="rounded-md p-1 transition hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
              >
                <Star
                  size={17}
                  className={value <= rating ? "fill-lime text-lime" : "text-zinc-700"}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Feedback category">
          {CATEGORIES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={category === value}
              onClick={() => setCategory(value)}
              className={
                "rounded-full border px-2.5 py-1.5 text-[10px] font-semibold transition " +
                (category === value
                  ? categoryClasses(value)
                  : "border-white/[0.08] bg-black/10 text-zinc-500 hover:border-white/20 hover:text-zinc-300")
              }
            >
              {value}
            </button>
          ))}
        </div>

        <label className="mt-3 block">
          <span className="sr-only">Your feedback</span>
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value.slice(0, 240))}
            maxLength={240}
            rows={3}
            placeholder="What do you love or what should we fix next?"
            className="w-full resize-none rounded-xl border border-white/[0.08] bg-[#09090B] px-3 py-2.5 text-xs leading-5 text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-lime/40"
          />
        </label>

        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-[9px] tabular-nums text-zinc-600">
            {message.length}/240
          </span>
          <button
            type="submit"
            disabled={posting || message.trim().length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-lime px-3.5 py-2.5 text-[11px] font-extrabold text-ink transition hover:bg-lime/90 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {posting ? "Posting..." : "Post Review"}
            {posting ? <Check size={13} /> : <Send size={13} />}
          </button>
        </div>
      </form>

      {(notice || error) && (
        <p
          role={error ? "alert" : "status"}
          className={
            "mt-3 rounded-lg border px-3 py-2 text-[10px] leading-4 " +
            (error
              ? "border-rose-400/20 bg-rose-400/[0.05] text-rose-300"
              : "border-lime/15 bg-lime/[0.05] text-lime")
          }
        >
          {error || notice}
        </p>
      )}

      <div className="mt-4 border-t border-white/[0.07] pt-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[9px] font-bold tracking-[.16em] text-zinc-500">
            COMMUNITY FEEDBACK
          </p>
          <span className="text-[9px] text-zinc-600">Latest 5</span>
        </div>

        <div className="mt-3 space-y-3">
          {loadingReviews ? (
            <p className="text-[10px] text-zinc-600">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <p className="rounded-xl border border-white/[0.06] bg-black/10 px-3 py-3 text-[10px] leading-5 text-zinc-600">
              No featured reviews yet. Leave the first note.
            </p>
          ) : (
            reviews.map((review) => (
              <article key={review.id} className="min-w-0">
                <div className="flex items-center gap-2">
                  <UserAvatar
                    name={review.username}
                    username={review.username}
                    avatarUrl={review.avatar_url}
                    currentUser={review.user_id === userId}
                    size={28}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[10px] font-semibold text-zinc-300">
                      @{review.username}
                    </p>
                    <p className="text-[9px] text-zinc-600">
                      {mounted ? formatDate(review.created_at) : " "}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5" aria-label={review.rating + " out of 5 stars"}>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <Star
                        key={value}
                        size={10}
                        className={value <= review.rating ? "fill-lime text-lime" : "text-zinc-800"}
                      />
                    ))}
                  </div>
                </div>
                <div className="ml-9 mt-1.5">
                  <span
                    className={
                      "inline-flex rounded-full border px-2 py-0.5 text-[9px] font-semibold " +
                      categoryClasses(review.category)
                    }
                  >
                    {review.category}
                  </span>
                  <p className="mt-1.5 break-words text-[11px] leading-5 text-zinc-400">
                    {review.message}
                  </p>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
